import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import axios from 'axios';
import { OrderStatus, NexusLabelStatus, type NexusOrder, type NexusOrderItem, NexusPushStatus, ShippingType } from 'shared';
import { Logger } from 'winston';

import { FileRepository } from '@/modules/file/file.repository';
import type { OrderDocument } from '@/modules/order/order.entity';
import { OrderRepository } from '@/modules/order/order.repository';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';
import { LineItemRepository } from '@/modules/order-item/order-item.repository';
import type { SupplierGroupDocument } from '@/modules/supplier-catalog/supplier-catalog.entity';
import { SupplierGroupRepository } from '@/modules/supplier-catalog/supplier-catalog.repository';
import type { ImageDocument } from '@/modules/upload/image.entity';
import { ImageRepository } from '@/modules/upload/image.repository';
import { UploadService } from '@/modules/upload/upload.service';
import type { UserDocument } from '@/modules/user/user.entity';
import { parseUrls } from '@/utils/parse-urls';

import { NEXUS_PLATFORM_OTHER, NexusApiError, NexusApiService } from './nexus-api.service';
import type { NexusOrderDocument } from './nexus-order.entity';
import { NexusOrderRepository } from './nexus-order.repository';

// Ảnh material Nexus tối đa 20MB — lớn hơn thì gửi thẳng link ảnh gốc.
const MATERIAL_MAX_BYTES = 20 * 1024 * 1024;
const PUSH_CONCURRENCY = 2;
// Bản ghi kẹt ở Pushing quá 30 phút (vd server khởi động lại giữa lượt đẩy) thì cho đẩy lại.
const PUSHING_STALE_MS = 30 * 60 * 1000;
// status đơn Nexus: 6 đã gửi hàng, 7 đã hủy — không cần đồng bộ nữa.
const NEXUS_FINAL_STATUSES = [6, 7];
const NEXUS_STATUS_UNPAID = 2;
const NEXUS_STATUS_CANCELED = 7;
const NEXUS_PAY_STATUS_PAID = 3;
const NEXUS_PLACEHOLDER_PHONE = '0000000000';

const BLOCKED_ORDER_STATUSES = new Set<string>([OrderStatus.Canceled, OrderStatus.Refunded]);

// Mặt in HasaPrint -> view Nexus (1 = A/mặt trước, 2 = B/mặt sau). Các mặt khác Nexus chưa hỗ trợ.
const SIDE_VIEWS = [
  { side: 'Front', field: 'frontArtworkId', viewId: 1 },
  { side: 'Back', field: 'backArtworkId', viewId: 2 },
] as const;
const UNSUPPORTED_SIDES = [
  { side: 'Left', field: 'leftArtworkId' },
  { side: 'Right', field: 'rightArtworkId' },
  { side: 'Collar', field: 'collarArtworkId' },
] as const;

interface IPlanView {
  viewId: number;
  side: string;
  imageId: string;
  printReadyImageId?: string;
}

interface IPlanItem {
  item: NexusOrderItem;
  views: IPlanView[];
}

interface IPushPlan {
  order: OrderDocument;
  items: IPlanItem[];
}

interface ISkipped {
  orderId: string;
  code: string;
  reason: string;
}

type NexusOrderRecord = NexusOrderDocument & { createdAt?: Date; updatedAt?: Date };

const iso = (value?: Date) => (value ? new Date(value).toISOString() : undefined);

// Mã gửi Nexus chỉ đổi khi đơn Nexus trước đã hủy (mã cũ đã bị dùng); đẩy lại sau lỗi thì giữ mã cũ.
function nextAttempt(record?: NexusOrderRecord): number {
  if (!record) {
    return 1;
  }

  return record.pushStatus === NexusPushStatus.Canceled ? record.attempt + 1 : record.attempt || 1;
}

// Ảnh Google Drive lưu link hoặc file id (33 ký tự).
function driveIdOf(image: { url?: string; isGoogleDrive?: boolean }): string | undefined {
  if (!image.isGoogleDrive) {
    return undefined;
  }

  const rawUrl = String(image.url ?? '');

  return rawUrl.length === 33 ? rawUrl : UploadService.getGDriveFileId(rawUrl);
}

// Đẩy đơn ship-by-label sang nhà máy Nexus: dựng sản phẩm có design (material + quickCreate) rồi tạo đơn.
// Thanh toán chỉ khi admin bấm (orderPay trừ số dư ví Nexus), sau đó tự tải label + tracking lên đơn Nexus.
const NEXUS_LABEL_UPLOAD_ATTEMPTS = 5;
const NEXUS_LABEL_RETRY_DELAY_MS = 60_000;

@Injectable()
export class NexusService {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly nexusApi: NexusApiService,
    private readonly nexusOrderRepository: NexusOrderRepository,
    private readonly orderRepository: OrderRepository,
    private readonly lineItemRepository: LineItemRepository,
    private readonly imageRepository: ImageRepository,
    private readonly fileRepository: FileRepository,
    private readonly supplierGroupRepository: SupplierGroupRepository,
    private readonly uploadService: UploadService,
  ) {}

  async getOrders(orderIds: string[]): Promise<NexusOrder[]> {
    const records = await this.nexusOrderRepository.findAll<NexusOrderRecord>({ orderId: { $in: orderIds } });

    return records.map((record) => this.toDto(record));
  }

  // ===== Đẩy đơn =====

  async pushOrders(orderIds: string[], user: UserDocument): Promise<{ queued: number; skipped: ISkipped[] }> {
    this.nexusApi.assertConfigured();

    const orders = await this.orderRepository.findAll<OrderDocument>({ _id: { $in: orderIds } });
    const records = await this.nexusOrderRepository.findAll<NexusOrderRecord>({ orderId: { $in: orderIds } });
    const recordMap = new Map(records.map((record) => [record.orderId, record]));
    const skipped: ISkipped[] = [];
    const plans: IPushPlan[] = [];

    for (const orderId of orderIds) {
      const order = orders.find((item) => item._id === orderId);

      if (!order) {
        skipped.push({ orderId, code: '', reason: 'Order not found' });
        continue;
      }

      const record = recordMap.get(orderId);

      const pushingStale =
        record?.pushStatus === NexusPushStatus.Pushing &&
        Date.now() - new Date(record.updatedAt ?? 0).getTime() > PUSHING_STALE_MS;

      if (
        record?.pushStatus === NexusPushStatus.Pushed ||
        (record?.pushStatus === NexusPushStatus.Pushing && !pushingStale)
      ) {
        skipped.push({ orderId, code: order.code, reason: 'Already pushed to Nexus' });
        continue;
      }

      try {
        // eslint-disable-next-line no-await-in-loop
        plans.push(await this.buildPlan(order));
      } catch (error) {
        skipped.push({ orderId, code: order.code, reason: (error as Error).message });
      }
    }

    for (const plan of plans) {
      const record = recordMap.get(plan.order._id);
      const attempt = nextAttempt(record);
      const baseThirdId = plan.order.externalId?.trim() || plan.order.code;
      const fields = {
        orderCode: plan.order.code,
        thirdOrderId: attempt > 1 ? `${baseThirdId}-${attempt}` : baseThirdId,
        attempt,
        pushStatus: NexusPushStatus.Pushing,
        isPaid: false,
        labelStatus: NexusLabelStatus.None,
        items: plan.items.map((item) => item.item),
        pushedById: user._id,
      };

      if (record) {
        // eslint-disable-next-line no-await-in-loop
        await this.nexusOrderRepository.updateOne(
          { _id: record._id },
          {
            ...fields,
            $unset: {
              error: 1,
              nexusOrderId: 1,
              nexusStatus: 1,
              nexusStatusText: 1,
              totalAmount: 1,
              paidAt: 1,
              rawResponse: 1,
            },
          },
        );
      } else {
        // eslint-disable-next-line no-await-in-loop
        await this.nexusOrderRepository.create({ orderId: plan.order._id, ...fields });
      }
    }

    if (plans.length > 0) {
      void this.runPushQueue(plans);
    }

    return { queued: plans.length, skipped };
  }

  // Kiểm tra đơn + map từng item sang phôi Nexus. Lỗi (message) = lý do bỏ qua đơn.
  private async buildPlan(order: OrderDocument): Promise<IPushPlan> {
    if (BLOCKED_ORDER_STATUSES.has(order.status)) {
      throw new Error(`Order is ${order.status}`);
    }

    if (order.shippingType !== ShippingType.Label) {
      throw new Error('Only ship-by-label orders can be pushed to Nexus');
    }

    const label = await this.resolveLabel(order);

    if (!label.url) {
      throw new Error('Order has no shipping label');
    }

    if (!label.trackingNumber) {
      throw new Error('Order has no tracking number');
    }

    const lineItems = await this.lineItemRepository.findAll<LineItemDocument>({ orderId: order._id });

    if (lineItems.length === 0) {
      throw new Error('Order has no items');
    }

    const skus = lineItems.map((item) => item.variantSku).filter(Boolean) as string[];
    const groups = await this.supplierGroupRepository.findAll<SupplierGroupDocument>(
      { 'skuMap.sku': { $in: skus } },
      { select: ['skuMap'] },
    );
    const skuEntries = groups.flatMap((group) => group.skuMap ?? []);
    const items: IPlanItem[] = [];

    for (const lineItem of lineItems) {
      const sku = lineItem.variantSku || '';
      // Bản in 1 mặt và 2 mặt là 2 phôi Nexus khác nhau nhưng chung SKU HasaPrint → chọn theo số mặt có design.
      const printSide = `${SIDE_VIEWS.filter((side) => lineItem[side.field]).length} side`;
      const candidates = skuEntries.filter((candidate) => candidate.sku === sku);
      const entry = candidates.find((candidate) => candidate.printSide === printSide) ?? candidates.at(-1);

      if (!entry || !entry.sourceId || !entry.colorId || !entry.sizeId) {
        throw new Error(`SKU ${sku || '(empty)'} is not an Nexus product`);
      }

      const unsupported = UNSUPPORTED_SIDES.find((side) => lineItem[side.field]);

      if (unsupported) {
        throw new Error(`SKU ${sku}: Nexus only supports front/back designs (has ${unsupported.side})`);
      }

      const views: IPlanView[] = SIDE_VIEWS.filter((side) => lineItem[side.field]).map((side) => ({
        viewId: side.viewId,
        side: side.side,
        imageId: lineItem[side.field] as string,
        printReadyImageId: lineItem.printReadyImageIds?.[side.side],
      }));

      if (views.length === 0) {
        throw new Error(`SKU ${sku} has no design`);
      }

      // eslint-disable-next-line no-await-in-loop
      const basicProduct = await this.nexusApi.getBasicProduct(entry.sourceId);
      const viewIds = new Set((basicProduct.views ?? []).map((view) => view.id));
      const missing = views.find((view) => !viewIds.has(view.viewId));

      if (missing) {
        throw new Error(`SKU ${sku}: product has no ${missing.side} print area`);
      }

      items.push({
        item: {
          lineItemId: lineItem._id,
          sku,
          basicProductId: entry.sourceId,
          colorId: entry.colorId,
          sizeId: entry.sizeId,
          quantity: lineItem.quantity,
          views: views.map((view) => view.viewId),
        },
        views,
      });
    }

    return { order, items };
  }

  private async runPushQueue(plans: IPushPlan[]): Promise<void> {
    const queue = [...plans];

    const worker = async () => {
      for (let plan = queue.shift(); plan; plan = queue.shift()) {
        // eslint-disable-next-line no-await-in-loop
        await this.executePush(plan);
      }
    };

    await Promise.all(Array.from({ length: PUSH_CONCURRENCY }, () => worker()));
  }

  private async executePush(plan: IPushPlan): Promise<void> {
    const { order } = plan;

    try {
      const config = this.nexusApi.assertConfigured();
      const record = await this.nexusOrderRepository.findOne<NexusOrderRecord>({ orderId: order._id });
      const items: NexusOrderItem[] = [];

      for (const [index, planItem] of plan.items.entries()) {
        const designViews: Array<{ viewId: number; imageSrc: string }> = [];

        for (const view of planItem.views) {
          // eslint-disable-next-line no-await-in-loop
          const imageSrc = await this.uploadDesign(view, `${order.code}_${index + 1}_${view.side.toUpperCase()}`);

          designViews.push({ viewId: view.viewId, imageSrc });
        }

        // eslint-disable-next-line no-await-in-loop
        const { productId } = await this.nexusApi.quickCreateProduct({
          basicProductId: planItem.item.basicProductId,
          colorId: planItem.item.colorId,
          sizeId: planItem.item.sizeId,
          name: `${order.code} ${planItem.item.sku}`,
          views: designViews,
        });

        items.push({ ...planItem.item, productId });
      }

      const storeId = config.storeId ?? (await this.nexusApi.getFirstStoreId());
      const label = await this.resolveLabel(order);
      const { id, raw } = await this.nexusApi.createOrder({
        third_order_id: record?.thirdOrderId || order.externalId?.trim() || order.code,
        platform: NEXUS_PLATFORM_OTHER,
        store_id: storeId,
        logistics_id: config.logisticsId,
        remark: order.code,
        address: this.mapAddress(order),
        items: items.map((item) => ({
          third_product_id: item.sku,
          product_id: item.productId,
          num: item.quantity,
          size_id: item.sizeId,
          color_id: item.colorId,
        })),
      });

      await this.nexusOrderRepository.updateOne(
        { orderId: order._id },
        {
          pushStatus: NexusPushStatus.Pushed,
          nexusOrderId: id,
          nexusStatus: NEXUS_STATUS_UNPAID,
          items,
          trackingNumber: label.trackingNumber,
          pushedAt: new Date(),
          rawResponse: raw,
        },
      );
      this.logger.info(`[Nexus] pushed order ${order.code} -> Nexus order ${id}`);
    } catch (error) {
      await this.markFailed(order._id, error);
    }
  }

  // Tải design lên kho material Nexus (ưu tiên bản in print-ready local) — trả link ảnh dùng cho quickCreate.
  private async uploadDesign(view: IPlanView, name: string): Promise<string> {
    const image = await this.imageRepository.findOneById<ImageDocument>(view.imageId);

    if (!image) {
      throw new Error(`Design image ${view.imageId} not found`);
    }

    const printReady = view.printReadyImageId
      ? await this.imageRepository.findOneById<ImageDocument>(view.printReadyImageId)
      : null;
    let buffer: Buffer | null = null;

    if (printReady?.localPath) {
      buffer = await this.uploadService.readPrintReadyFile(printReady.localPath).catch(() => null);
    }

    if (!buffer || buffer.length > MATERIAL_MAX_BYTES) {
      buffer = await this.downloadImage(image);
    }

    if (buffer.length > MATERIAL_MAX_BYTES) {
      return this.publicImageUrl(image);
    }

    const { imageUrl } = await this.nexusApi.uploadMaterial(buffer, name);

    return imageUrl;
  }

  private publicImageUrl(image: { url?: string; isGoogleDrive?: boolean }): string {
    const driveId = driveIdOf(image);

    if (driveId) {
      return `${process.env.GDRIVE_CDN_URL}/original/${driveId}`;
    }

    const resolved = { url: String(image.url ?? '') };

    parseUrls(resolved as never);

    return resolved.url;
  }

  private async downloadImage(image: { url?: string; isGoogleDrive?: boolean }): Promise<Buffer> {
    const options = { responseType: 'arraybuffer' as const, timeout: 120_000, maxContentLength: 200 * 1024 * 1024 };
    const driveId = driveIdOf(image);

    if (driveId) {
      try {
        const { data } = await axios.get(
          `https://drive.usercontent.google.com/download?id=${driveId}&export=download&confirm=t`,
          options,
        );

        return Buffer.from(data as ArrayBuffer);
      } catch {
        // Google Drive chặn tải trực tiếp -> qua CDN proxy
      }
    }

    const { data } = await axios.get(this.publicImageUrl(image), options);

    return Buffer.from(data as ArrayBuffer);
  }

  private async resolveLabel(order: OrderDocument): Promise<{ url?: string; trackingNumber?: string }> {
    let url = order.tracking?.shippingLabelUrl;
    let trackingNumber = order.tracking?.trackingNumber;

    if (order.labelFileId) {
      const file = await this.fileRepository.findOneById(order.labelFileId);

      if (file) {
        parseUrls(file);
        url = file.url || url;
        trackingNumber = trackingNumber || (file.meta?.trackingNumber as string | undefined);
      }
    }

    return { url, trackingNumber };
  }

  private mapAddress(order: OrderDocument): Record<string, string> {
    const address = order.shippingAddress;

    if (!address) {
      throw new Error('Order has no shipping address');
    }

    const country = String(address.country || '').trim();
    const countryCode = /^(united states|usa|u\.s\.a\.?)$/i.test(country) ? 'US' : country.toUpperCase();
    // Nexus bắt buộc số điện thoại; đơn TikTok/label thường không có -> số giả (đơn ship by label đã in sẵn label).
    const phone = (address.phone || '').trim() || NEXUS_PLACEHOLDER_PHONE;

    return {
      firstname: address.firstName || '',
      lastname: address.lastName || '',
      country: countryCode,
      province: address.region || '',
      city: address.city || '',
      postcode: address.zip || '',
      mobile_phone: phone,
      telephone: phone,
      address: [address.addressLine1, address.addressLine2].filter(Boolean).join(', '),
    };
  }

  // ===== Thanh toán + label =====

  // Thanh toán các đơn đã đẩy (trừ số dư ví Nexus) rồi tải label lên nền. Đơn đã thanh toán nhưng label lỗi/chưa
  // tải thì chỉ tải lại label, không thanh toán lại.
  async payOrders(
    orderIds: string[],
  ): Promise<{ paid: number; totalAmount: number; balance?: number; skipped: ISkipped[] }> {
    this.nexusApi.assertConfigured();

    const records = await this.nexusOrderRepository.findAll<NexusOrderRecord>({ orderId: { $in: orderIds } });
    const recordMap = new Map(records.map((record) => [record.orderId, record]));
    const skipped: ISkipped[] = [];
    const toPay: NexusOrderRecord[] = [];
    const labelOnly: NexusOrderRecord[] = [];

    for (const orderId of orderIds) {
      const record = recordMap.get(orderId);

      if (!record || record.pushStatus !== NexusPushStatus.Pushed || !record.nexusOrderId) {
        skipped.push({ orderId, code: record?.orderCode ?? '', reason: 'Not pushed to Nexus yet' });
      } else if (!record.isPaid) {
        toPay.push(record);
      } else if (record.labelStatus === NexusLabelStatus.Uploaded || record.labelStatus === NexusLabelStatus.Uploading) {
        skipped.push({ orderId, code: record.orderCode, reason: 'Already paid' });
      } else {
        labelOnly.push(record);
      }
    }

    let totalAmount = 0;
    let balance: number | undefined;

    if (toPay.length > 0) {
      try {
        const result = await this.nexusApi.payOrders(toPay.map((record) => record.nexusOrderId as number));

        totalAmount = result.totalAmount;
        balance = result.balance;
      } catch (error) {
        throw new BadRequestException(`Nexus payment failed: ${(error as Error).message}`);
      }

      await this.nexusOrderRepository.updateMany(
        { _id: { $in: toPay.map((record) => record._id) } },
        { isPaid: true, paidAt: new Date() },
      );
    }

    const labelQueue = [...toPay, ...labelOnly];

    if (labelQueue.length > 0) {
      void this.runLabelQueue(labelQueue);
    }

    return { paid: toPay.length, totalAmount, balance, skipped };
  }

  private async runLabelQueue(records: NexusOrderRecord[]): Promise<void> {
    for (const record of records) {
      // eslint-disable-next-line no-await-in-loop
      await this.uploadLabel(record);
    }
  }

  // Ngay sau khi thanh toán, Nexus cần vài phút mới tạo xong bản ghi vận chuyển của đơn; trước đó gửi label bị
  // từ chối. Nexus từ chối thì chờ rồi thử lại.
  private async uploadLabelWithRetry(nexusOrderId: number, pdf: Buffer, trackingNumber: string): Promise<string> {
    for (let attempt = 1; ; attempt++) {
      try {
        // eslint-disable-next-line no-await-in-loop
        return await this.nexusApi.uploadLabel(nexusOrderId, pdf, trackingNumber);
      } catch (error) {
        if (!(error instanceof NexusApiError) || attempt >= NEXUS_LABEL_UPLOAD_ATTEMPTS) {
          throw error;
        }

        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => setTimeout(resolve, NEXUS_LABEL_RETRY_DELAY_MS));
      }
    }
  }

  private async uploadLabel(record: NexusOrderRecord): Promise<void> {
    await this.nexusOrderRepository.updateOne({ _id: record._id }, { labelStatus: NexusLabelStatus.Uploading });

    try {
      const order = await this.orderRepository.findOneById<OrderDocument>(record.orderId);

      if (!order) {
        throw new Error('Order not found');
      }

      const label = await this.resolveLabel(order);

      if (!label.url || !label.trackingNumber) {
        throw new Error('Order has no shipping label or tracking number');
      }

      const { data } = await axios.get(label.url, { responseType: 'arraybuffer', timeout: 120_000 });
      const raw = await this.uploadLabelWithRetry(
        record.nexusOrderId as number,
        Buffer.from(data as ArrayBuffer),
        label.trackingNumber,
      );

      await this.nexusOrderRepository.updateOne(
        { _id: record._id },
        {
          labelStatus: NexusLabelStatus.Uploaded,
          trackingNumber: label.trackingNumber,
          rawResponse: raw,
          $unset: { error: 1 },
        },
      );
    } catch (error) {
      await this.nexusOrderRepository.updateOne(
        { _id: record._id },
        {
          labelStatus: NexusLabelStatus.Failed,
          error: `Label upload failed: ${(error as Error).message}`,
          rawResponse: error instanceof NexusApiError ? error.raw : undefined,
        },
      );
    }
  }

  // ===== Hủy + đồng bộ =====

  // Hủy đơn bên Nexus (chỉ đơn chưa thanh toán) — sau đó đẩy lại được, mã gửi Nexus thêm hậu tố mới.
  async cancelOrders(orderIds: string[]): Promise<{ canceled: number; skipped: ISkipped[] }> {
    this.nexusApi.assertConfigured();

    const records = await this.nexusOrderRepository.findAll<NexusOrderRecord>({ orderId: { $in: orderIds } });
    const recordMap = new Map(records.map((record) => [record.orderId, record]));
    const skipped: ISkipped[] = [];
    let canceled = 0;

    for (const orderId of orderIds) {
      const record = recordMap.get(orderId);

      if (!record || record.pushStatus === NexusPushStatus.Canceled) {
        skipped.push({ orderId, code: record?.orderCode ?? '', reason: 'Not pushed to Nexus' });
        continue;
      }

      if (record.pushStatus === NexusPushStatus.Pushing) {
        skipped.push({ orderId, code: record.orderCode, reason: 'Push is still running' });
        continue;
      }

      if (record.isPaid) {
        skipped.push({ orderId, code: record.orderCode, reason: 'Paid orders must be canceled on Nexus' });
        continue;
      }

      try {
        if (record.nexusOrderId) {
          // eslint-disable-next-line no-await-in-loop
          await this.nexusApi.cancelOrder(record.nexusOrderId);
        }

        // eslint-disable-next-line no-await-in-loop
        await this.nexusOrderRepository.updateOne(
          { _id: record._id },
          { pushStatus: NexusPushStatus.Canceled, nexusStatus: NEXUS_STATUS_CANCELED, $unset: { error: 1 } },
        );
        canceled += 1;
      } catch (error) {
        skipped.push({ orderId, code: record.orderCode, reason: (error as Error).message });
      }
    }

    return { canceled, skipped };
  }

  // Kéo trạng thái đơn từ Nexus về (status, thanh toán, số tiền). orderIds rỗng = mọi đơn đã đẩy chưa xong.
  async syncOrders(orderIds?: string[]): Promise<NexusOrder[]> {
    if (!this.nexusApi.config.appKey) {
      return [];
    }

    const records = await this.nexusOrderRepository.findAll<NexusOrderRecord>({
      ...(orderIds ? { orderId: { $in: orderIds } } : { nexusStatus: { $nin: NEXUS_FINAL_STATUSES } }),
      pushStatus: NexusPushStatus.Pushed,
      nexusOrderId: { $exists: true },
    });

    for (const record of records) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const detail = await this.nexusApi.getOrder(record.nexusOrderId as number);
        const canceled = detail.status === NEXUS_STATUS_CANCELED;

        // eslint-disable-next-line no-await-in-loop
        await this.nexusOrderRepository.updateOne(
          { _id: record._id },
          {
            nexusStatus: detail.status,
            nexusStatusText: detail.status_text,
            isPaid: record.isPaid || detail.pay_status === NEXUS_PAY_STATUS_PAID,
            totalAmount: detail.total_amount === undefined ? record.totalAmount : Number(detail.total_amount),
            syncedAt: new Date(),
            ...(canceled ? { pushStatus: NexusPushStatus.Canceled } : {}),
          },
        );
      } catch (error) {
        this.logger.info({ message: `[Nexus] sync ${record.orderCode} failed: ${(error as Error).message}` });
      }
    }

    return orderIds ? this.getOrders(orderIds) : [];
  }

  private async markFailed(orderId: string, error: unknown): Promise<void> {
    const message = (error as Error).message || String(error);

    this.logger.info({ message: `[Nexus] push order ${orderId} failed: ${message}` });
    await this.nexusOrderRepository.updateOne(
      { orderId },
      {
        pushStatus: NexusPushStatus.Failed,
        error: message,
        rawResponse: error instanceof NexusApiError ? error.raw : undefined,
      },
    );
  }

  private toDto(record: NexusOrderRecord): NexusOrder {
    return {
      _id: record._id,
      orderId: record.orderId,
      orderCode: record.orderCode,
      thirdOrderId: record.thirdOrderId,
      pushStatus: record.pushStatus,
      nexusOrderId: record.nexusOrderId,
      nexusStatus: record.nexusStatus,
      nexusStatusText: record.nexusStatusText,
      isPaid: Boolean(record.isPaid),
      totalAmount: record.totalAmount,
      labelStatus: record.labelStatus ?? NexusLabelStatus.None,
      trackingNumber: record.trackingNumber,
      items: record.items ?? [],
      error: record.error,
      pushedAt: iso(record.pushedAt),
      paidAt: iso(record.paidAt),
      syncedAt: iso(record.syncedAt),
      updatedAt: iso(record.updatedAt),
    };
  }
}

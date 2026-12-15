import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import axios from 'axios';
import { OrderStatus, S2bLabelStatus, type S2bOrder, type S2bOrderItem, S2bPushStatus, ShippingType } from 'shared';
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

import { S2B_PLATFORM_OTHER, S2bApiError, S2bApiService } from './s2b-api.service';
import type { S2bOrderDocument } from './s2b-order.entity';
import { S2bOrderRepository } from './s2b-order.repository';

// Ảnh material S2B tối đa 20MB — lớn hơn thì gửi thẳng link ảnh gốc.
const MATERIAL_MAX_BYTES = 20 * 1024 * 1024;
const PUSH_CONCURRENCY = 2;
// Bản ghi kẹt ở Pushing quá 30 phút (vd server khởi động lại giữa lượt đẩy) thì cho đẩy lại.
const PUSHING_STALE_MS = 30 * 60 * 1000;
// status đơn S2B: 6 đã gửi hàng, 7 đã hủy — không cần đồng bộ nữa.
const S2B_FINAL_STATUSES = [6, 7];
const S2B_STATUS_UNPAID = 2;
const S2B_STATUS_CANCELED = 7;
const S2B_PAY_STATUS_PAID = 3;
const S2B_PLACEHOLDER_PHONE = '0000000000';

const BLOCKED_ORDER_STATUSES = new Set<string>([OrderStatus.Canceled, OrderStatus.Refunded]);

// Mặt in HasaPrint -> view S2B (1 = A/mặt trước, 2 = B/mặt sau). Các mặt khác S2B chưa hỗ trợ.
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
  item: S2bOrderItem;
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

type S2bOrderRecord = S2bOrderDocument & { createdAt?: Date; updatedAt?: Date };

const iso = (value?: Date) => (value ? new Date(value).toISOString() : undefined);

// Mã gửi S2B chỉ đổi khi đơn S2B trước đã hủy (mã cũ đã bị dùng); đẩy lại sau lỗi thì giữ mã cũ.
function nextAttempt(record?: S2bOrderRecord): number {
  if (!record) {
    return 1;
  }

  return record.pushStatus === S2bPushStatus.Canceled ? record.attempt + 1 : record.attempt || 1;
}

// Ảnh Google Drive lưu link hoặc file id (33 ký tự).
function driveIdOf(image: { url?: string; isGoogleDrive?: boolean }): string | undefined {
  if (!image.isGoogleDrive) {
    return undefined;
  }

  const rawUrl = String(image.url ?? '');

  return rawUrl.length === 33 ? rawUrl : UploadService.getGDriveFileId(rawUrl);
}

// Đẩy đơn ship-by-label sang nhà máy S2B: dựng sản phẩm có design (material + quickCreate) rồi tạo đơn.
// Thanh toán chỉ khi admin bấm (orderPay trừ số dư ví S2B), sau đó tự tải label + tracking lên đơn S2B.
@Injectable()
export class S2bService {
  constructor(
    @Inject('winston') private readonly logger: Logger,
    private readonly s2bApi: S2bApiService,
    private readonly s2bOrderRepository: S2bOrderRepository,
    private readonly orderRepository: OrderRepository,
    private readonly lineItemRepository: LineItemRepository,
    private readonly imageRepository: ImageRepository,
    private readonly fileRepository: FileRepository,
    private readonly supplierGroupRepository: SupplierGroupRepository,
    private readonly uploadService: UploadService,
  ) {}

  async getOrders(orderIds: string[]): Promise<S2bOrder[]> {
    const records = await this.s2bOrderRepository.findAll<S2bOrderRecord>({ orderId: { $in: orderIds } });

    return records.map((record) => this.toDto(record));
  }

  // ===== Đẩy đơn =====

  async pushOrders(orderIds: string[], user: UserDocument): Promise<{ queued: number; skipped: ISkipped[] }> {
    this.s2bApi.assertConfigured();

    const orders = await this.orderRepository.findAll<OrderDocument>({ _id: { $in: orderIds } });
    const records = await this.s2bOrderRepository.findAll<S2bOrderRecord>({ orderId: { $in: orderIds } });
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
        record?.pushStatus === S2bPushStatus.Pushing &&
        Date.now() - new Date(record.updatedAt ?? 0).getTime() > PUSHING_STALE_MS;

      if (
        record?.pushStatus === S2bPushStatus.Pushed ||
        (record?.pushStatus === S2bPushStatus.Pushing && !pushingStale)
      ) {
        skipped.push({ orderId, code: order.code, reason: 'Already pushed to S2B' });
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
      const fields = {
        orderCode: plan.order.code,
        thirdOrderId: attempt > 1 ? `${plan.order.code}-${attempt}` : plan.order.code,
        attempt,
        pushStatus: S2bPushStatus.Pushing,
        isPaid: false,
        labelStatus: S2bLabelStatus.None,
        items: plan.items.map((item) => item.item),
        pushedById: user._id,
      };

      if (record) {
        // eslint-disable-next-line no-await-in-loop
        await this.s2bOrderRepository.updateOne(
          { _id: record._id },
          {
            ...fields,
            $unset: {
              error: 1,
              s2bOrderId: 1,
              s2bStatus: 1,
              s2bStatusText: 1,
              totalAmount: 1,
              paidAt: 1,
              rawResponse: 1,
            },
          },
        );
      } else {
        // eslint-disable-next-line no-await-in-loop
        await this.s2bOrderRepository.create({ orderId: plan.order._id, ...fields });
      }
    }

    if (plans.length > 0) {
      void this.runPushQueue(plans);
    }

    return { queued: plans.length, skipped };
  }

  // Kiểm tra đơn + map từng item sang phôi S2B. Lỗi (message) = lý do bỏ qua đơn.
  private async buildPlan(order: OrderDocument): Promise<IPushPlan> {
    if (BLOCKED_ORDER_STATUSES.has(order.status)) {
      throw new Error(`Order is ${order.status}`);
    }

    if (order.shippingType !== ShippingType.Label) {
      throw new Error('Only ship-by-label orders can be pushed to S2B');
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
    const skuMap = new Map(groups.flatMap((group) => (group.skuMap ?? []).map((entry) => [entry.sku, entry] as const)));
    const items: IPlanItem[] = [];

    for (const lineItem of lineItems) {
      const sku = lineItem.variantSku || '';
      const entry = skuMap.get(sku);

      if (!entry || !entry.sourceId || !entry.colorId || !entry.sizeId) {
        throw new Error(`SKU ${sku || '(empty)'} is not an S2B product`);
      }

      const unsupported = UNSUPPORTED_SIDES.find((side) => lineItem[side.field]);

      if (unsupported) {
        throw new Error(`SKU ${sku}: S2B only supports front/back designs (has ${unsupported.side})`);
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
      const basicProduct = await this.s2bApi.getBasicProduct(entry.sourceId);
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
      const config = this.s2bApi.assertConfigured();
      const record = await this.s2bOrderRepository.findOne<S2bOrderRecord>({ orderId: order._id });
      const items: S2bOrderItem[] = [];

      for (const [index, planItem] of plan.items.entries()) {
        const designViews: Array<{ viewId: number; imageSrc: string }> = [];

        for (const view of planItem.views) {
          // eslint-disable-next-line no-await-in-loop
          const imageSrc = await this.uploadDesign(view, `${order.code}_${index + 1}_${view.side.toUpperCase()}`);

          designViews.push({ viewId: view.viewId, imageSrc });
        }

        // eslint-disable-next-line no-await-in-loop
        const { productId } = await this.s2bApi.quickCreateProduct({
          basicProductId: planItem.item.basicProductId,
          colorId: planItem.item.colorId,
          sizeId: planItem.item.sizeId,
          name: `${order.code} ${planItem.item.sku}`,
          views: designViews,
        });

        items.push({ ...planItem.item, productId });
      }

      const storeId = config.storeId ?? (await this.s2bApi.getFirstStoreId());
      const label = await this.resolveLabel(order);
      const { id, raw } = await this.s2bApi.createOrder({
        third_order_id: record?.thirdOrderId || order.code,
        platform: S2B_PLATFORM_OTHER,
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

      await this.s2bOrderRepository.updateOne(
        { orderId: order._id },
        {
          pushStatus: S2bPushStatus.Pushed,
          s2bOrderId: id,
          s2bStatus: S2B_STATUS_UNPAID,
          items,
          trackingNumber: label.trackingNumber,
          pushedAt: new Date(),
          rawResponse: raw,
        },
      );
      this.logger.info(`[S2B] pushed order ${order.code} -> S2B order ${id}`);
    } catch (error) {
      await this.markFailed(order._id, error);
    }
  }

  // Tải design lên kho material S2B (ưu tiên bản in print-ready local) — trả link ảnh dùng cho quickCreate.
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

    const { imageUrl } = await this.s2bApi.uploadMaterial(buffer, name);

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
    // S2B bắt buộc số điện thoại; đơn TikTok/label thường không có -> số giả (đơn ship by label đã in sẵn label).
    const phone = (address.phone || '').trim() || S2B_PLACEHOLDER_PHONE;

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

  // Thanh toán các đơn đã đẩy (trừ số dư ví S2B) rồi tải label lên nền. Đơn đã thanh toán nhưng label lỗi/chưa
  // tải thì chỉ tải lại label, không thanh toán lại.
  async payOrders(
    orderIds: string[],
  ): Promise<{ paid: number; totalAmount: number; balance?: number; skipped: ISkipped[] }> {
    this.s2bApi.assertConfigured();

    const records = await this.s2bOrderRepository.findAll<S2bOrderRecord>({ orderId: { $in: orderIds } });
    const recordMap = new Map(records.map((record) => [record.orderId, record]));
    const skipped: ISkipped[] = [];
    const toPay: S2bOrderRecord[] = [];
    const labelOnly: S2bOrderRecord[] = [];

    for (const orderId of orderIds) {
      const record = recordMap.get(orderId);

      if (!record || record.pushStatus !== S2bPushStatus.Pushed || !record.s2bOrderId) {
        skipped.push({ orderId, code: record?.orderCode ?? '', reason: 'Not pushed to S2B yet' });
      } else if (!record.isPaid) {
        toPay.push(record);
      } else if (record.labelStatus === S2bLabelStatus.Uploaded || record.labelStatus === S2bLabelStatus.Uploading) {
        skipped.push({ orderId, code: record.orderCode, reason: 'Already paid' });
      } else {
        labelOnly.push(record);
      }
    }

    let totalAmount = 0;
    let balance: number | undefined;

    if (toPay.length > 0) {
      try {
        const result = await this.s2bApi.payOrders(toPay.map((record) => record.s2bOrderId as number));

        totalAmount = result.totalAmount;
        balance = result.balance;
      } catch (error) {
        throw new BadRequestException(`S2B payment failed: ${(error as Error).message}`);
      }

      await this.s2bOrderRepository.updateMany(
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

  private async runLabelQueue(records: S2bOrderRecord[]): Promise<void> {
    for (const record of records) {
      // eslint-disable-next-line no-await-in-loop
      await this.uploadLabel(record);
    }
  }

  private async uploadLabel(record: S2bOrderRecord): Promise<void> {
    await this.s2bOrderRepository.updateOne({ _id: record._id }, { labelStatus: S2bLabelStatus.Uploading });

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
      const raw = await this.s2bApi.uploadLabel(
        record.s2bOrderId as number,
        Buffer.from(data as ArrayBuffer),
        label.trackingNumber,
      );

      await this.s2bOrderRepository.updateOne(
        { _id: record._id },
        {
          labelStatus: S2bLabelStatus.Uploaded,
          trackingNumber: label.trackingNumber,
          rawResponse: raw,
          $unset: { error: 1 },
        },
      );
    } catch (error) {
      await this.s2bOrderRepository.updateOne(
        { _id: record._id },
        {
          labelStatus: S2bLabelStatus.Failed,
          error: `Label upload failed: ${(error as Error).message}`,
          rawResponse: error instanceof S2bApiError ? error.raw : undefined,
        },
      );
    }
  }

  // ===== Hủy + đồng bộ =====

  // Hủy đơn bên S2B (chỉ đơn chưa thanh toán) — sau đó đẩy lại được, mã gửi S2B thêm hậu tố mới.
  async cancelOrders(orderIds: string[]): Promise<{ canceled: number; skipped: ISkipped[] }> {
    this.s2bApi.assertConfigured();

    const records = await this.s2bOrderRepository.findAll<S2bOrderRecord>({ orderId: { $in: orderIds } });
    const recordMap = new Map(records.map((record) => [record.orderId, record]));
    const skipped: ISkipped[] = [];
    let canceled = 0;

    for (const orderId of orderIds) {
      const record = recordMap.get(orderId);

      if (!record || record.pushStatus === S2bPushStatus.Canceled) {
        skipped.push({ orderId, code: record?.orderCode ?? '', reason: 'Not pushed to S2B' });
        continue;
      }

      if (record.pushStatus === S2bPushStatus.Pushing) {
        skipped.push({ orderId, code: record.orderCode, reason: 'Push is still running' });
        continue;
      }

      if (record.isPaid) {
        skipped.push({ orderId, code: record.orderCode, reason: 'Paid orders must be canceled on S2B' });
        continue;
      }

      try {
        if (record.s2bOrderId) {
          // eslint-disable-next-line no-await-in-loop
          await this.s2bApi.cancelOrder(record.s2bOrderId);
        }

        // eslint-disable-next-line no-await-in-loop
        await this.s2bOrderRepository.updateOne(
          { _id: record._id },
          { pushStatus: S2bPushStatus.Canceled, s2bStatus: S2B_STATUS_CANCELED, $unset: { error: 1 } },
        );
        canceled += 1;
      } catch (error) {
        skipped.push({ orderId, code: record.orderCode, reason: (error as Error).message });
      }
    }

    return { canceled, skipped };
  }

  // Kéo trạng thái đơn từ S2B về (status, thanh toán, số tiền). orderIds rỗng = mọi đơn đã đẩy chưa xong.
  async syncOrders(orderIds?: string[]): Promise<S2bOrder[]> {
    if (!this.s2bApi.config.appKey) {
      return [];
    }

    const records = await this.s2bOrderRepository.findAll<S2bOrderRecord>({
      ...(orderIds ? { orderId: { $in: orderIds } } : { s2bStatus: { $nin: S2B_FINAL_STATUSES } }),
      pushStatus: S2bPushStatus.Pushed,
      s2bOrderId: { $exists: true },
    });

    for (const record of records) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const detail = await this.s2bApi.getOrder(record.s2bOrderId as number);
        const canceled = detail.status === S2B_STATUS_CANCELED;

        // eslint-disable-next-line no-await-in-loop
        await this.s2bOrderRepository.updateOne(
          { _id: record._id },
          {
            s2bStatus: detail.status,
            s2bStatusText: detail.status_text,
            isPaid: record.isPaid || detail.pay_status === S2B_PAY_STATUS_PAID,
            totalAmount: detail.total_amount === undefined ? record.totalAmount : Number(detail.total_amount),
            syncedAt: new Date(),
            ...(canceled ? { pushStatus: S2bPushStatus.Canceled } : {}),
          },
        );
      } catch (error) {
        this.logger.error(`[S2B] sync ${record.orderCode} failed: ${(error as Error).message}`);
      }
    }

    return orderIds ? this.getOrders(orderIds) : [];
  }

  private async markFailed(orderId: string, error: unknown): Promise<void> {
    const message = (error as Error).message || String(error);

    this.logger.error(`[S2B] push order ${orderId} failed: ${message}`);
    await this.s2bOrderRepository.updateOne(
      { orderId },
      {
        pushStatus: S2bPushStatus.Failed,
        error: message,
        rawResponse: error instanceof S2bApiError ? error.raw : undefined,
      },
    );
  }

  private toDto(record: S2bOrderRecord): S2bOrder {
    return {
      _id: record._id,
      orderId: record.orderId,
      orderCode: record.orderCode,
      thirdOrderId: record.thirdOrderId,
      pushStatus: record.pushStatus,
      s2bOrderId: record.s2bOrderId,
      s2bStatus: record.s2bStatus,
      s2bStatusText: record.s2bStatusText,
      isPaid: Boolean(record.isPaid),
      totalAmount: record.totalAmount,
      labelStatus: record.labelStatus ?? S2bLabelStatus.None,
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

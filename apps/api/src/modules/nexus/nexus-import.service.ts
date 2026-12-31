import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { csvFormat } from 'd3-dsv';
import { type ExcelImportOrder, ORDER_IMPORT_HEADERS, type NexusImportIssue, type NexusImportRow } from 'shared';
import { Logger } from 'winston';

import { OrderRepository } from '@/modules/order/order.repository';
import { OrderService } from '@/modules/order/order.service';
import { SupplierGroupRepository } from '@/modules/supplier-catalog/supplier-catalog.repository';
import type { UserDocument } from '@/modules/user/user.entity';

import { type INexusBasicProduct, NexusApiService } from './nexus-api.service';
import { NexusProductCodeRepository } from './nexus-product-code.repository';

const MAX_ROWS = 200;
// Mã phôi đã tra được lưu ở nexusProductCodes; quá số ngày này thì hỏi lại Nexus (phôi có thể bị gỡ / đổi item).
const CODE_CACHE_DAYS = Number(process.env.NEXUS_CODE_CACHE_DAYS) || 365;
const MIN_COLUMNS = 10;

// Chưa đọc được địa chỉ từ label (label TikTok là ảnh) — dòng không có cột địa chỉ dùng địa chỉ giữ chỗ;
// hàng vẫn đi theo label đã mua. Bổ sung cột 11–18 để dùng địa chỉ thật.
const PLACEHOLDER_ADDRESS: NexusImportRow['address'] = {
  firstName: 'TikTok',
  lastName: 'Customer',
  addressLine1: 'Ship by label',
  city: 'Los Angeles',
  region: 'CA',
  zip: '90001',
};

const isUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);
const numbersOf = (value: string) => (value.match(/\d+(?:\.\d+)?/g) ?? []).map(Number).sort((a, b) => a - b);
const isAnyColor = (value: string) => !value || /^all( colou?rs?)?$/i.test(value.trim());
const nameOf = (option?: { name?: string; en_name?: string }) => option?.en_name || option?.name || '';

// Size áo quần "XL" / "XXL" / "2XL" → "1XL" / "2XL" / "2XL"; không phải size chữ → undefined.
function letterSizeOf(value: string): string | undefined {
  const match = /^(?:(\d+)X|(X*))([LMS])$/i.exec(value.trim());

  return match ? `${match[1] ?? match[2].length}X${match[3].toUpperCase()}` : undefined;
}

// Size dán vào ("40*30 IN") khớp size Nexus ("30x40 Inch") khi cùng bộ số, không tính thứ tự.
// Size Nexus không có số ("One Size" — vd cốc 40oz) khớp mọi size.
function sizeMatches(input: string, nexusSize: string): boolean {
  const letterSize = letterSizeOf(nexusSize);

  if (letterSize) {
    return letterSizeOf(input) === letterSize;
  }

  const a = numbersOf(input);
  const b = numbersOf(nexusSize);

  if (b.length === 0) {
    return true;
  }

  return a.length > 0 && a.length === b.length && a.every((value, index) => value === b[index]);
}

function colorMatches(input: string, nexusColor: string): boolean {
  return isAnyColor(input) || nexusColor.toLowerCase() === input.trim().toLowerCase();
}

// Import đơn ship-by-label dán từ bảng tính (chỉ SuperAdmin): mã phôi Nexus → SKU HasaPrint qua skuMap của
// Supplier Catalog, rồi tạo đơn bằng luồng import thường (tải design/mockup/label như import CSV).
@Injectable()
export class NexusImportService {
  constructor(
    private readonly nexusApiService: NexusApiService,
    private readonly orderService: OrderService,
    private readonly orderRepository: OrderRepository,
    private readonly supplierGroupRepository: SupplierGroupRepository,
    private readonly nexusProductCodeRepository: NexusProductCodeRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  async check(text: string, user: UserDocument): Promise<NexusImportRow[]> {
    const rows = this.parse(text);

    await this.resolveProducts(rows);
    await this.checkDuplicates(rows, user);
    this.checkOrderConsistency(rows);

    return rows;
  }

  async import(text: string, user: UserDocument): Promise<{ rows: NexusImportRow[]; imported: number }> {
    const rows = await this.check(text, user);
    const failedIds = new Set(rows.filter((row) => row.errors.length > 0).map((row) => row.externalId));
    const ready = rows.filter((row) => !failedIds.has(row.externalId));

    for (const row of rows) {
      if (row.errors.length === 0 && failedIds.has(row.externalId)) {
        row.errors.push({ code: 'orderHasErrors' });
      }
    }

    if (ready.length === 0) {
      return { rows, imported: 0 };
    }

    const csv = csvFormat(ready.map((row) => this.toImportRecord(row)));
    const results = new Map(
      (await this.orderService.importOrders({ fileContent: csv }, user)).map((item) => [item.externalId, item]),
    );
    const createdIds = new Set<string>();

    for (const row of ready) {
      const result = results.get(row.externalId);

      row.imported = Boolean(result?.orderCode);
      row.orderCode = result?.orderCode;
      row.result = result?.success ? undefined : result?.errors.join('; ') || 'no result';

      if (row.imported) {
        createdIds.add(row.externalId);
      }
    }

    this.logger.info({
      message: JSON.stringify({ action: 'nexusImport', userId: user._id, rows: rows.length, imported: createdIds.size }),
    });

    return { rows, imported: createdIds.size };
  }

  private parse(text: string): NexusImportRow[] {
    const lines = text
      .split(/\r?\n/)
      .map((line, index) => ({ line: index + 1, cells: line.split('\t').map((cell) => cell.trim()) }))
      .filter(({ cells }) => cells.some(Boolean));

    if (lines.length === 0) {
      throw new BadRequestException('No rows to import');
    }

    if (lines.length > MAX_ROWS) {
      throw new BadRequestException(`At most ${MAX_ROWS} rows per import`);
    }

    return lines.map(({ line, cells }) => this.parseRow(line, cells));
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private parseRow(line: number, cells: string[]): NexusImportRow {
    const cell = (index: number) => cells[index] ?? '';
    const errors: NexusImportIssue[] = [];
    const warnings: NexusImportIssue[] = [];
    const column7 = cell(6);
    const quantity = Number(cell(2));

    const row: NexusImportRow = {
      line,
      externalId: cell(0),
      nexusCode: cell(1).toUpperCase(),
      quantity: Number.isInteger(quantity) ? quantity : 0,
      size: cell(3),
      color: cell(4),
      frontUrl: cell(5) || undefined,
      backUrl: isUrl(column7) ? column7 : undefined,
      reference: column7 && !isUrl(column7) ? column7 : undefined,
      mockupUrl: cell(7) || undefined,
      trackingNumber: cell(8).replaceAll(/\s/g, '') || undefined,
      labelUrl: cell(9) || undefined,
      address: PLACEHOLDER_ADDRESS,
      addressPlaceholder: true,
      errors,
      warnings,
    };

    if (cells.length < MIN_COLUMNS) {
      errors.push({ code: 'columns', params: { count: cells.length, min: MIN_COLUMNS } });
    }

    if (!/^[\w-]{3,64}$/.test(row.externalId)) {
      errors.push({ code: 'externalId' });
    }

    if (!/^[\dA-Z]{4,10}$/.test(row.nexusCode)) {
      errors.push({ code: 'codeInvalid' });
    }

    if (row.quantity < 1 || row.quantity > 100) {
      errors.push({ code: 'quantity' });
    }

    if (!row.frontUrl && !row.backUrl) {
      errors.push({ code: 'designMissing' });
    }

    for (const url of [row.frontUrl, row.mockupUrl, row.labelUrl]) {
      if (url && !isUrl(url)) {
        errors.push({ code: 'urlInvalid', params: { url: url.slice(0, 60) } });
      }
    }

    if (!row.labelUrl) {
      errors.push({ code: 'labelMissing' });
    }

    if (!row.trackingNumber) {
      errors.push({ code: 'trackingMissing' });
    }

    // Cột 11–18 (tuỳ chọn): First name, Last name, Address 1, Address 2, City, State, ZIP, Phone
    const [firstName, lastName, addressLine1, addressLine2, city, region, zip, phone] = cells.slice(10, 18);

    if ([firstName, addressLine1, city, region, zip].some(Boolean)) {
      if ([firstName, addressLine1, city, region, zip].every(Boolean)) {
        row.address = {
          firstName,
          lastName: lastName || undefined,
          addressLine1,
          addressLine2: addressLine2 || undefined,
          city,
          region: region.toUpperCase(),
          zip,
          phone: phone || undefined,
        };
        row.addressPlaceholder = false;
      } else {
        errors.push({ code: 'addressIncomplete' });
      }
    } else {
      warnings.push({ code: 'addressPlaceholder' });
    }

    return row;
  }

  private async resolveProducts(rows: NexusImportRow[]): Promise<void> {
    const codes = [...new Set(rows.filter((row) => row.errors.length === 0).map((row) => row.nexusCode))];
    const products = new Map<string, INexusBasicProduct | null>();

    for (const code of codes) {
      // eslint-disable-next-line no-await-in-loop
      products.set(code, await this.lookupCode(code));
    }

    const sourceIds = [...products.values()].filter(Boolean).map((product) => product!.id);
    const groups =
      sourceIds.length > 0
        ? await this.supplierGroupRepository.findAll({ 'skuMap.sourceId': { $in: sourceIds } }, { select: ['skuMap'] })
        : [];
    const entries = groups.flatMap((group) => group.skuMap ?? []);

    for (const row of rows) {
      const product = products.get(row.nexusCode);

      if (row.errors.length > 0 || product === undefined) {
        continue;
      }

      if (product) {
        this.resolveRow(row, product, entries);
      } else {
        row.errors.push({ code: 'codeNotFound', params: { code: row.nexusCode } });
      }
    }
  }

  // Mã phôi → chi tiết phôi: đọc bản đã lưu, chỉ gọi Open API khi chưa có / quá hạn. Nexus lỗi mà còn bản cũ thì dùng bản cũ;
  // Nexus báo không còn phôi thì xoá bản lưu.
  private async lookupCode(code: string): Promise<INexusBasicProduct | null> {
    const saved = await this.nexusProductCodeRepository.findOne({ code });

    // Bản lưu trước khi có designWidth (undefined) coi như cũ để tra lại một lần lấy kích thước design.
    if (
      saved &&
      saved.product.designWidth !== undefined &&
      Date.now() - new Date(saved.checkedAt).getTime() < CODE_CACHE_DAYS * 86_400_000
    ) {
      return saved.product;
    }

    let product: INexusBasicProduct | null;

    try {
      product = await this.nexusApiService.findBasicProductByCode(code);
    } catch (error) {
      if (saved) {
        return saved.product;
      }

      throw new BadRequestException(`Nexus lookup failed: ${(error as Error).message}`);
    }

    if (!product) {
      if (saved) {
        await this.nexusProductCodeRepository.permanentlyDeleteMany({ code });
      }

      return null;
    }

    const data = {
      basicProductId: product.id,
      product: {
        id: product.id,
        code: product.code,
        name: product.name,
        en_name: product.en_name,
        views: product.views,
        colors: product.colors,
        sizes: product.sizes,
        items: product.items,
        designWidth: product.designWidth ?? null,
        designHeight: product.designHeight ?? null,
      },
      checkedAt: new Date(),
    };

    await (saved
      ? this.nexusProductCodeRepository.findOneAndUpdate({ code }, { $set: data })
      : this.nexusProductCodeRepository.create({ code, ...data }));

    return product;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private resolveRow(
    row: NexusImportRow,
    product: INexusBasicProduct,
    entries: Array<{ sku: string; sourceId: number; colorId: number; sizeId: number }>,
  ): void {
    const items = product.items ?? [];
    const sizeName = (sizeId: number) => nameOf(product.sizes?.find((size) => size.id === sizeId));
    const colorName = (colorId: number) => nameOf(product.colors?.find((color) => color.id === colorId));
    const referenceCode = row.reference?.split('-').pop()?.toUpperCase();

    row.basicProductId = product.id;
    row.productName = product.en_name || product.name;
    row.designPixels =
      product.designWidth && product.designHeight ? `${product.designWidth}x${product.designHeight}` : undefined;

    // Mã item Nexus ở cuối SKU người bán (vd 8QKNMD-JEHKW7) xác định đúng màu + size; không có thì dò theo size/màu.
    let item = referenceCode ? items.find((candidate) => candidate.code?.toUpperCase() === referenceCode) : undefined;

    if (!item) {
      const matches = items.filter(
        (candidate) =>
          (row.size === '' || sizeMatches(row.size, sizeName(candidate.size_id))) &&
          colorMatches(row.color, colorName(candidate.color_id)),
      );

      if (matches.length === 1) {
        item = matches[0];
      } else if (items.length === 1) {
        item = items[0];
      }
    }

    if (!item) {
      row.errors.push({ code: 'variantAmbiguous', params: { size: row.size, color: row.color } });

      return;
    }

    row.itemCode = item.code;
    row.nexusSize = sizeName(item.size_id);
    row.nexusColor = colorName(item.color_id);

    if (row.size !== '' && !sizeMatches(row.size, row.nexusSize)) {
      row.warnings.push({ code: 'sizeMismatch', params: { size: row.size, nexusSize: row.nexusSize } });
    }

    if (row.backUrl && !(product.views ?? []).some((view) => view.id === 2)) {
      row.errors.push({ code: 'noBackView' });
    }

    const entry = entries.find(
      (candidate) =>
        candidate.sourceId === product.id && candidate.colorId === item.color_id && candidate.sizeId === item.size_id,
    );

    if (entry) {
      row.sku = entry.sku;
    } else {
      row.errors.push({ code: 'notInCatalog', params: { code: row.nexusCode } });
    }
  }

  private async checkDuplicates(rows: NexusImportRow[], user: UserDocument): Promise<void> {
    const externalIds = [...new Set(rows.map((row) => row.externalId).filter(Boolean))];

    if (externalIds.length === 0) {
      return;
    }

    const existing = await this.orderRepository.findAll(
      { externalId: { $in: externalIds }, userId: user._id },
      { select: ['externalId', 'code'] },
    );
    const codes = new Map(existing.map((order) => [order.externalId, order.code]));

    for (const row of rows) {
      const code = codes.get(row.externalId);

      if (code) {
        row.errors.push({ code: 'duplicate', params: { orderCode: code } });
      }
    }
  }

  // Nhiều dòng cùng Order ID = 1 đơn nhiều sản phẩm → phải cùng label + tracking.
  private checkOrderConsistency(rows: NexusImportRow[]): void {
    const first = new Map<string, NexusImportRow>();

    for (const row of rows) {
      const head = first.get(row.externalId);

      if (!head) {
        first.set(row.externalId, row);
      } else if (head.labelUrl !== row.labelUrl || head.trackingNumber !== row.trackingNumber) {
        row.errors.push({ code: 'mixedLabel', params: { line: head.line } });
      }
    }
  }

  private toImportRecord(row: NexusImportRow): Record<string, string> {
    const record: Partial<Record<keyof ExcelImportOrder, string>> = {
      externalId: row.externalId,
      sku: row.sku,
      quantity: String(row.quantity),
      printSide: row.frontUrl && row.backUrl ? '2 side' : '1 side',
      frontArtworkUrl: row.frontUrl,
      backArtworkUrl: row.backUrl,
      mockupUrl1: row.mockupUrl,
      shippingLabelUrl: row.labelUrl,
      trackingNumber: row.trackingNumber,
      firstName: row.address.firstName,
      lastName: row.address.lastName,
      addressLine1: row.address.addressLine1,
      addressLine2: row.address.addressLine2,
      city: row.address.city,
      region: row.address.region,
      zip: row.address.zip,
      country: 'US',
      phone: row.address.phone,
    };

    return Object.fromEntries(
      Object.entries(record).map(([key, value]) => [ORDER_IMPORT_HEADERS[key as keyof ExcelImportOrder], value ?? '']),
    );
  }
}

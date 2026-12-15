import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { csvFormat, csvParse } from 'd3-dsv';
import { type ExcelImportOrder, ORDER_IMPORT_HEADERS, type S2bImportIssue, type S2bImportRow } from 'shared';
import { Logger } from 'winston';

import { OrderRepository } from '@/modules/order/order.repository';
import { OrderService } from '@/modules/order/order.service';
import { SupplierGroupRepository } from '@/modules/supplier-catalog/supplier-catalog.repository';
import type { UserDocument } from '@/modules/user/user.entity';

import { type IS2bBasicProduct, S2bApiService } from './s2b-api.service';

const MAX_ROWS = 200;
const MIN_COLUMNS = 10;

// Chưa đọc được địa chỉ từ label (label TikTok là ảnh) — dòng không có cột địa chỉ dùng địa chỉ giữ chỗ;
// hàng vẫn đi theo label đã mua. Bổ sung cột 11–18 để dùng địa chỉ thật.
const PLACEHOLDER_ADDRESS: S2bImportRow['address'] = {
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

// Size dán vào ("40*30 IN") khớp size S2B ("30x40 Inch") khi cùng bộ số, không tính thứ tự.
// Size S2B không có số ("One Size" — vd cốc 40oz) khớp mọi size.
function sizeMatches(input: string, s2bSize: string): boolean {
  const a = numbersOf(input);
  const b = numbersOf(s2bSize);

  if (b.length === 0) {
    return true;
  }

  return a.length > 0 && a.length === b.length && a.every((value, index) => value === b[index]);
}

function colorMatches(input: string, s2bColor: string): boolean {
  return isAnyColor(input) || s2bColor.toLowerCase() === input.trim().toLowerCase();
}

// Import đơn ship-by-label dán từ bảng tính (chỉ SuperAdmin): mã phôi S2B → SKU HasaPrint qua skuMap của
// Supplier Catalog, rồi tạo đơn bằng luồng import thường (tải design/mockup/label như import CSV).
@Injectable()
export class S2bImportService {
  constructor(
    private readonly s2bApiService: S2bApiService,
    private readonly orderService: OrderService,
    private readonly orderRepository: OrderRepository,
    private readonly supplierGroupRepository: SupplierGroupRepository,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  async check(text: string, user: UserDocument): Promise<S2bImportRow[]> {
    const rows = this.parse(text);

    await this.resolveProducts(rows);
    await this.checkDuplicates(rows, user);
    this.checkOrderConsistency(rows);

    return rows;
  }

  async import(text: string, user: UserDocument): Promise<{ rows: S2bImportRow[]; imported: number }> {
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
    const output = await this.orderService.importOrders({ fileContent: csv }, user);
    const results = new Map<string, string>();

    for (const record of csvParse(output.toString('utf8'))) {
      const externalId = record[ORDER_IMPORT_HEADERS.externalId];
      const result = record[ORDER_IMPORT_HEADERS.result];

      if (externalId && result && !results.has(externalId)) {
        results.set(externalId, result);
      }
    }

    const createdIds = new Set<string>();

    for (const row of ready) {
      const result = results.get(row.externalId) ?? 'Error: no result';
      const success = /^Success:\s*(\S+)/.exec(result);

      row.imported = Boolean(success);
      row.orderCode = success?.[1];
      row.result = success ? undefined : result.replace(/^(Format )?Error:\s*/, '');

      if (success) {
        createdIds.add(row.externalId);
      }
    }

    this.logger.info({
      message: JSON.stringify({ action: 's2bImport', userId: user._id, rows: rows.length, imported: createdIds.size }),
    });

    return { rows, imported: createdIds.size };
  }

  private parse(text: string): S2bImportRow[] {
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
  private parseRow(line: number, cells: string[]): S2bImportRow {
    const cell = (index: number) => cells[index] ?? '';
    const errors: S2bImportIssue[] = [];
    const warnings: S2bImportIssue[] = [];
    const column7 = cell(6);
    const quantity = Number(cell(2));

    const row: S2bImportRow = {
      line,
      externalId: cell(0),
      s2bCode: cell(1).toUpperCase(),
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

    if (!/^[\dA-Z]{4,10}$/.test(row.s2bCode)) {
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

  private async resolveProducts(rows: S2bImportRow[]): Promise<void> {
    const codes = [...new Set(rows.filter((row) => row.errors.length === 0).map((row) => row.s2bCode))];
    const products = new Map<string, IS2bBasicProduct | null>();

    for (const code of codes) {
      try {
        // eslint-disable-next-line no-await-in-loop
        products.set(code, await this.s2bApiService.findBasicProductByCode(code));
      } catch (error) {
        throw new BadRequestException(`S2B lookup failed: ${(error as Error).message}`);
      }
    }

    const sourceIds = [...products.values()].filter(Boolean).map((product) => product!.id);
    const groups =
      sourceIds.length > 0
        ? await this.supplierGroupRepository.findAll({ 'skuMap.sourceId': { $in: sourceIds } }, { select: ['skuMap'] })
        : [];
    const entries = groups.flatMap((group) => group.skuMap ?? []);

    for (const row of rows) {
      const product = products.get(row.s2bCode);

      if (row.errors.length > 0 || product === undefined) {
        continue;
      }

      if (product) {
        this.resolveRow(row, product, entries);
      } else {
        row.errors.push({ code: 'codeNotFound', params: { code: row.s2bCode } });
      }
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private resolveRow(
    row: S2bImportRow,
    product: IS2bBasicProduct,
    entries: Array<{ sku: string; sourceId: number; colorId: number; sizeId: number }>,
  ): void {
    const items = product.items ?? [];
    const sizeName = (sizeId: number) => nameOf(product.sizes?.find((size) => size.id === sizeId));
    const colorName = (colorId: number) => nameOf(product.colors?.find((color) => color.id === colorId));
    const referenceCode = row.reference?.split('-').pop()?.toUpperCase();

    row.basicProductId = product.id;
    row.productName = product.en_name || product.name;

    // Mã item S2B ở cuối SKU người bán (vd 8QKNMD-JEHKW7) xác định đúng màu + size; không có thì dò theo size/màu.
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
    row.s2bSize = sizeName(item.size_id);
    row.s2bColor = colorName(item.color_id);

    if (row.size !== '' && !sizeMatches(row.size, row.s2bSize)) {
      row.warnings.push({ code: 'sizeMismatch', params: { size: row.size, s2bSize: row.s2bSize } });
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
      row.errors.push({ code: 'notInCatalog', params: { code: row.s2bCode } });
    }
  }

  private async checkDuplicates(rows: S2bImportRow[], user: UserDocument): Promise<void> {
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
  private checkOrderConsistency(rows: S2bImportRow[]): void {
    const first = new Map<string, S2bImportRow>();

    for (const row of rows) {
      const head = first.get(row.externalId);

      if (!head) {
        first.set(row.externalId, row);
      } else if (head.labelUrl !== row.labelUrl || head.trackingNumber !== row.trackingNumber) {
        row.errors.push({ code: 'mixedLabel', params: { line: head.line } });
      }
    }
  }

  private toImportRecord(row: S2bImportRow): Record<string, string> {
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

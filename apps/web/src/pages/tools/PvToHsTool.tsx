import React from 'react';
import dayjs from 'dayjs';
import { Copy, Download, RotateCcw } from '@/components/icons';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

import { Button } from '@/components/compat';

import { RepositoryRemote } from '@/services';

import { ORDER_IMPORT_COLUMN_HEADERS } from 'shared';
import { handleAxiosError, importColumnLabel, toImportRow } from '@/utils';

// Header 23 cột theo ô paste của Import Order HasaPrint (PASTE_COLUMN_HEADERS) — giống Cotik -> HS
const HS_HEADERS = [
  'Order ID',
  'First name',
  'Last name',
  'Country',
  'Region',
  'Address line 1',
  'Address line 2',
  'City',
  'Zip',
  'SKU',
  'Print Side',
  'Type Print',
  'Ship By',
  'Quantity',
  'Front artwork url',
  'Back artwork url',
  'Left artwork url',
  'Right artwork url',
  'Mockup url 1',
  'Mockup url 2',
  'Shipping label url',
  'Tracking number',
  'Seller Note',
];

// Ép text để Excel không tự đổi sang số / mất số 0 đầu
const TEXT_FORCED_COLUMNS = ['Order ID', 'Tracking number', 'Zip'];

// Tên cột cần đọc từ sheet export của instance PrintVerse nguồn — khớp đúng header gốc (so sánh không phân biệt hoa thường)
const SOURCE_COLUMNS = {
  orderNumber: 'OrderNumber',
  consignee: 'Consignee',
  country: 'Country',
  province: 'Province/State',
  city: 'City',
  district: 'District',
  address1: 'Address 1',
  address2: 'Address 2',
  zip: 'Zip Code',
  productCode: 'Product Code',
  number: 'Number',
  tracking: 'Tracking number',
  labelUrl: 'label url',
  mockup: 'mockup',
  designFront: 'design front',
  designBack: 'design back',
} as const;

const stripLeadingApostrophe = (value: unknown) =>
  value === null || value === undefined ? '' : String(value).replace(/^'+/, '');

const parseTsv = (text: string): { headers: string[]; rows: string[][] } => {
  const lines = text.split(/\r\n|\r|\n/).filter((line) => line.trim() !== '');
  if (!lines.length) return { headers: [], rows: [] };

  const headers = lines[0].split('\t').map((header) => header.trim());
  const rows = lines.slice(1).map((line) => line.split('\t'));

  return { headers, rows };
};

const buildColumnIndex = (headers: string[]) => {
  const index = new Map<string, number>();
  headers.forEach((header, i) => index.set(header.trim().toLowerCase(), i));
  return index;
};

const cellAt = (row: string[], columnIndex: Map<string, number>, header: string) => {
  const idx = columnIndex.get(header.toLowerCase());
  return idx === undefined ? '' : (row[idx] ?? '').trim();
};

interface ConvertedRow {
  providerSku: string;
  productTitle: string;
  error: string | null;
  cells: string[]; // 23 cột output theo HS_HEADERS — sửa trực tiếp trên bảng, copy/export dùng giá trị đã sửa
}

const SKU_COL = HS_HEADERS.indexOf('SKU');

// Cột URL/địa chỉ cần ô nhập rộng hơn
const WIDE_HEADERS = new Set([
  'Address line 1',
  'Address line 2',
  'Front artwork url',
  'Back artwork url',
  'Left artwork url',
  'Right artwork url',
  'Mockup url 1',
  'Mockup url 2',
  'Shipping label url',
  'Seller Note',
]);

export default function PvToHsTool() {
  const [rawText, setRawText] = React.useState('');
  const [rows, setRows] = React.useState<ConvertedRow[] | null>(null);
  const [summary, setSummary] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleConvert = async () => {
    setLoading(true);
    try {
      const { headers, rows: dataRows } = parseTsv(rawText);

      if (!dataRows.length) {
        toast.error('Không có dữ liệu — dán cả dòng header và các dòng đơn');
        return;
      }

      const columnIndex = buildColumnIndex(headers);
      const requiredHeaders = [SOURCE_COLUMNS.orderNumber, SOURCE_COLUMNS.productCode];
      const missingHeader = requiredHeaders.find((header) => !columnIndex.has(header.toLowerCase()));

      if (missingHeader) {
        toast.error(`Thiếu cột "${missingHeader}" trong dữ liệu dán`);
        return;
      }

      const parsedRows = dataRows.map((row) => ({
        orderNumber: cellAt(row, columnIndex, SOURCE_COLUMNS.orderNumber),
        consignee: cellAt(row, columnIndex, SOURCE_COLUMNS.consignee),
        country: cellAt(row, columnIndex, SOURCE_COLUMNS.country),
        province: cellAt(row, columnIndex, SOURCE_COLUMNS.province),
        city: cellAt(row, columnIndex, SOURCE_COLUMNS.city),
        district: cellAt(row, columnIndex, SOURCE_COLUMNS.district),
        address1: cellAt(row, columnIndex, SOURCE_COLUMNS.address1),
        address2: cellAt(row, columnIndex, SOURCE_COLUMNS.address2),
        zip: cellAt(row, columnIndex, SOURCE_COLUMNS.zip),
        productCode: cellAt(row, columnIndex, SOURCE_COLUMNS.productCode),
        number: cellAt(row, columnIndex, SOURCE_COLUMNS.number),
        tracking: cellAt(row, columnIndex, SOURCE_COLUMNS.tracking),
        labelUrl: cellAt(row, columnIndex, SOURCE_COLUMNS.labelUrl),
        mockup: cellAt(row, columnIndex, SOURCE_COLUMNS.mockup),
        designFront: cellAt(row, columnIndex, SOURCE_COLUMNS.designFront),
        designBack: cellAt(row, columnIndex, SOURCE_COLUMNS.designBack),
      }));

      // Dedupe Product Code (= providerSku/Factory SKU) rồi tra SKU public 1 lượt qua BE
      const providerSkus = [...new Set(parsedRows.map((row) => row.productCode).filter(Boolean))];
      const resp = await RepositoryRemote.tool.pvToHs(providerSkus.map((providerSku) => ({ providerSku })));
      const resultBySku = new Map<string, any>((resp?.data?.data ?? []).map((r: any) => [r.providerSku, r]));

      let missing = 0;
      const converted = parsedRows.map((row) => {
        const result = resultBySku.get(row.productCode);
        const error = result?.found ? null : (result?.error ?? 'No result');
        if (error) missing += 1;
        const sku = result?.found ? result.sku : '';
        const addressLine2 = [row.district, row.address2].filter(Boolean).join(' ');

        return {
          providerSku: row.productCode,
          productTitle: result?.productTitle ?? '',
          error,
          cells: [
            stripLeadingApostrophe(row.orderNumber),
            row.consignee,
            '',
            row.country || 'US',
            row.province,
            row.address1,
            addressLine2,
            row.city,
            row.zip,
            sku,
            '2 side',
            'DTF',
            'Customer Label',
            row.number || '1',
            row.designFront,
            row.designBack,
            '',
            '',
            row.mockup,
            row.mockup,
            row.labelUrl,
            stripLeadingApostrophe(row.tracking),
            '',
          ],
        };
      });

      setRows(converted);
      const notes = [];
      if (missing) notes.push(`${missing} dòng không tra được SKU`);
      setSummary(notes.join(' · '));
      toast.success(`Đã chuyển đổi ${converted.length} dòng${notes.length ? ` (${notes.join(', ')})` : ''}`);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const updateCell = (rowIndex: number, colIndex: number, value: string) => {
    setRows((prev) => {
      if (!prev) return prev;
      const next = [...prev];
      const row = { ...next[rowIndex], cells: [...next[rowIndex].cells] };
      row.cells[colIndex] = value;
      if (colIndex === SKU_COL && row.error && value.trim()) row.error = null; // điền SKU tay = đã fix lỗi
      next[rowIndex] = row;
      return next;
    });
  };

  const handleCopyTsv = () => {
    if (!rows) return;
    navigator.clipboard.writeText(rows.map((row) => toImportRow(HS_HEADERS, row.cells).join('\t')).join('\n'));
    toast.success('Đã copy (không gồm header) — dán thẳng vào ô paste của Import Order');
  };

  const handleDownloadExcel = () => {
    if (!rows) return;
    const ws = XLSX.utils.aoa_to_sheet([ORDER_IMPORT_COLUMN_HEADERS, ...rows.map((row) => toImportRow(HS_HEADERS, row.cells))]);

    TEXT_FORCED_COLUMNS.forEach((col) => {
      const colIdx = ORDER_IMPORT_COLUMN_HEADERS.indexOf(importColumnLabel(col));
      for (let r = 1; r <= rows.length; r += 1) {
        const cell = ws[XLSX.utils.encode_cell({ c: colIdx, r })];
        if (cell) {
          cell.t = 's';
          cell.v = cell.v === null || cell.v === undefined ? '' : String(cell.v);
          cell.z = '@';
        }
      }
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hasaprint');
    XLSX.writeFile(wb, `pv-to-hs-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`);
  };

  const okCount = rows?.filter((row) => !row.error).length ?? 0;
  const errorCount = rows?.filter((row) => row.error).length ?? 0;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="text-sm text-ink-secondary">
        Dán dữ liệu đơn export từ <b>instance PrintVerse khác</b> (TSV có dòng header, copy thẳng từ bảng). Tool tra
        cột <b>Product Code</b> (= Factory SKU / <code>providerSku</code> đã lưu trên variant) ra <b>SKU public</b>{' '}
        của hệ thống hiện tại → xuất form Import Order (23 cột). Print Side luôn <b>2 side</b>, Type Print = DTF,
        Ship By = Customer Label.
      </p>

      <textarea
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder="Dán cả dòng header (OrderNumber, Consignee, Product Code, ...) và các dòng đơn, phân tách bằng Tab"
        className="h-[160px] w-full resize-y rounded-lg border border-border bg-surface-subtle p-3 font-mono text-xs outline-none focus:ring-1 focus:ring-primary/50"
      />

      <div>
        <Button disabled={loading} onClick={handleConvert}>
          Convert
        </Button>
      </div>

      {loading && <p className="text-sm text-ink-secondary">Đang xử lý...</p>}

      {rows && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={<Copy size={16} />} onClick={handleCopyTsv}>
              Copy form HS
            </Button>
            <Button icon={<Download size={16} />} onClick={handleDownloadExcel}>
              Download Excel
            </Button>
            <Button
              icon={<RotateCcw size={16} />}
              onClick={() => {
                setRows(null);
                setRawText('');
                setSummary('');
              }}
            >
              Xoá dữ liệu
            </Button>
            <span className="text-xs text-ink-secondary">
              {okCount} OK · {errorCount} lỗi{summary ? ` · ${summary}` : ''}
            </span>
          </div>
          <p className="text-xs text-ink-tertiary">
            Click vào ô bất kỳ để sửa trực tiếp — Copy / Download Excel sẽ dùng giá trị đã sửa (tất cả các dòng, kể cả
            dòng lỗi).
          </p>
          <div className="max-h-[480px] overflow-auto rounded-lg border border-border">
            <table className="w-max text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-surface-secondary">
                <tr className="text-left text-ink-secondary">
                  <th className="px-2 py-2 w-10">#</th>
                  <th className="px-2 py-2 whitespace-nowrap">Lỗi</th>
                  <th className="px-2 py-2 whitespace-nowrap">Product Code</th>
                  <th className="px-2 py-2 whitespace-nowrap">Product (HS)</th>
                  {HS_HEADERS.map((header) => (
                    <th key={importColumnLabel(header)} className="px-2 py-2 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    className={`border-t border-border ${row.error ? 'bg-red-50 dark:bg-red-950/30' : ''}`}
                  >
                    <td className="px-2 py-1 text-ink-secondary">{rowIndex + 1}</td>
                    <td className="px-2 py-1 whitespace-nowrap text-red-500">{row.error}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{row.providerSku}</td>
                    <td className="px-2 py-1 max-w-[200px] truncate" title={row.productTitle}>
                      {row.productTitle}
                    </td>
                    {row.cells.map((cell, colIndex) => (
                      <td key={colIndex} className="p-0 border-l border-border/60">
                        <input
                          value={cell}
                          onChange={(e) => updateCell(rowIndex, colIndex, e.target.value)}
                          className={`${WIDE_HEADERS.has(HS_HEADERS[colIndex]) ? 'w-[220px]' : 'w-[110px]'} bg-transparent border-0 px-2 py-1 font-mono text-[12px] text-ink-primary outline-none focus:bg-surface-subtle focus:ring-1 focus:ring-primary/50 rounded-none`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

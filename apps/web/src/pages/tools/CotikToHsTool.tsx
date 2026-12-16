import React from 'react';
import dayjs from 'dayjs';
import { CloudUpload, Copy, Download, RotateCcw } from '@/components/icons';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

import { Button } from '@/components/compat';

import { RepositoryRemote } from '@/services';

import { ORDER_IMPORT_COLUMN_HEADERS } from 'shared';
import { handleAxiosError, importColumnLabel, toImportRow } from '@/utils';

// Header 23 cột theo ô paste của Import Order HasaPrint (PASTE_COLUMN_HEADERS)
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

const ACCEPTED_TYPES = {
  'text/csv': ['.csv'],
  'application/vnd.ms-excel': ['.xls'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
};

// Đơn nhiều sản phẩm: Cotik xuất 1 dòng chính (có id) + các dòng item phụ trống id
const FORWARD_FILL_FIELDS = [
  'id',
  'label',
  'tracking_number',
  'price',
  'est',
  'name',
  'address',
  'phone',
  'buyer_note',
  'shop_name',
  'shop_note',
  'email_member',
  'create_time',
];

type CotikRow = Record<string, unknown>;

const isFieldEmpty = (value: unknown) => value === null || value === undefined || String(value).trim() === '';

const stripLeadingApostrophe = (value: unknown) =>
  value === null || value === undefined ? '' : String(value).replace(/^'+/, '');

const forwardFillOrderFields = (rows: CotikRow[]): CotikRow[] => {
  let lastFilled: CotikRow | null = null;

  return rows.map((row) => {
    if (!isFieldEmpty(row.id)) {
      lastFilled = row;
      return row;
    }
    if (!lastFilled) return row;
    const merged = { ...row };
    FORWARD_FILL_FIELDS.forEach((field) => {
      if (isFieldEmpty(merged[field])) merged[field] = lastFilled![field];
    });
    return merged;
  });
};

// Dòng rác đánh số: skus chỉ là 1..9 hoặc #1..#9
const isExcludedSkus = (value: unknown) =>
  value !== null && value !== undefined && /^#?[1-9]$/.test(String(value).trim());

// skus dạng "<màu>, <loại áo><size>" — màu có thể nhiều chữ, size ở cuối ngăn bởi space hoặc "-".
// Riêng Skin Card: skus chỉ có "Small Chip"/"Large Chip" (không màu) → variant HS là All Color × Small/Big Chip
const parseSkus = (skus: unknown): { color: string; type: string; size: string } => {
  if (!skus || typeof skus !== 'string') return { color: '', type: '', size: '' };

  if (/chip/i.test(skus)) {
    const size = /small/i.test(skus) ? 'Small Chip' : 'Big Chip';

    return { color: 'All Color', type: 'Card', size };
  }

  const parts = skus
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const color = (parts[0] ?? '')
    .replace(/\(.*?\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const typeSizePart = parts[1] ?? '';
  const sizeMatch = typeSizePart.match(/[\s-]+([0-9]*x*[sl]|m)\s*$/i);
  let type: string;
  let size: string;
  if (sizeMatch) {
    size = sizeMatch[1];
    type = typeSizePart.slice(0, sizeMatch.index).trim();
  } else {
    const tokens = typeSizePart.split(/\s+/).filter(Boolean);
    size = tokens.length ? tokens[tokens.length - 1] : '';
    type = tokens.slice(0, -1).join(' ');
  }

  return { color, type, size };
};

// Print Side theo SỐ MẶT in (no print / 1 side / 2 side / 3 side) — đếm cả front/back/left/right.
const getPrintSide = (row: CotikRow) => {
  const sides = ['design_front', 'design_back', 'design_left', 'design_right'].filter(
    (field) => !isFieldEmpty(row[field]),
  ).length;
  if (sides === 0) return 'no print';
  if (sides === 1) return '1 side';
  if (sides === 2) return '2 side';
  return '3 side'; // HasaPrint tối đa 3 side
};

// Địa chỉ Cotik cắt theo dấu phẩy: 5 phần hoặc 6 phần
const splitAddress = (address: unknown) => {
  const parts =
    address && typeof address === 'string' ? address.split(',').map((part) => part.trim()) : [];
  const isFivePart = parts.length === 5;

  return {
    addressLine1: parts[0] ?? '',
    city: (isFivePart ? parts[1] : parts[2]) ?? '',
    region: (isFivePart ? parts[2] : parts[3]) ?? '',
    zip: (isFivePart ? parts[4] : parts[5]) ?? '',
  };
};

interface ConvertedRow {
  type: string;
  color: string;
  size: string;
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

export default function CotikToHsTool() {
  const [rows, setRows] = React.useState<ConvertedRow[] | null>(null);
  const [fileName, setFileName] = React.useState('');
  const [summary, setSummary] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleFile = async (file: File) => {
    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json: CotikRow[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (!json.length) {
        toast.error('File không có dữ liệu');
        return;
      }

      const filled = forwardFillOrderFields(json);
      const filtered = filled.filter((row) => !isExcludedSkus(row.skus));
      const skipped = filled.length - filtered.length;

      if (!filtered.length) {
        toast.error('Tất cả các dòng đều bị loại (skus là 1-9 hoặc #1-#9)');
        return;
      }

      const parsedRows = filtered.map((row) => ({ row, parsed: parseSkus(row.skus), printSide: getPrintSide(row) }));

      // Dedupe (type, color, size) rồi tra SKU 1 lượt qua BE
      const keyOf = (p: { type: string; color: string; size: string }) => `${p.type}|${p.color}|${p.size}`;
      const uniqueItems = [...new Map(parsedRows.map(({ parsed }) => [keyOf(parsed), parsed])).values()];
      const resp = await RepositoryRemote.tool.cotikToHs(uniqueItems);
      const resultByKey = new Map<string, any>((resp?.data?.data ?? []).map((r: any) => [keyOf(r), r]));

      let missing = 0;
      const converted = parsedRows.map(({ row, parsed, printSide }) => {
        const result = resultByKey.get(keyOf(parsed));
        const error = result?.found ? null : (result?.error ?? 'No result');
        if (error) missing += 1;
        const sku = result?.found ? result.hsSku : '';
        const address = splitAddress(row.address);

        return {
          type: parsed.type,
          color: parsed.color,
          size: parsed.size,
          productTitle: result?.hsProductTitle ?? '',
          error,
          cells: [
            stripLeadingApostrophe(row.id),
            String(row.name ?? ''),
            '',
            'US',
            address.region,
            address.addressLine1,
            '',
            address.city,
            address.zip,
            sku,
            printSide,
            'DTF',
            'Customer Label',
            '1',
            String(row.design_front ?? ''),
            String(row.design_back ?? ''),
            String(row.design_left ?? ''),
            String(row.design_right ?? ''),
            String(row.image ?? ''),
            String(row.image ?? ''),
            String(row.label ?? ''),
            stripLeadingApostrophe(row.tracking_number),
            '',
          ],
        };
      });

      setRows(converted);
      setFileName(file.name);
      const notes = [];
      if (skipped) notes.push(`đã loại ${skipped} dòng skus 1-9/#1-#9`);
      if (missing) notes.push(`${missing} dòng không tra được SKU`);
      setSummary(notes.join(' · '));
      toast.success(`Đã chuyển đổi ${converted.length} dòng${notes.length ? ` (${notes.join(', ')})` : ''}`);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (accepted) => accepted[0] && handleFile(accepted[0]),
    accept: ACCEPTED_TYPES,
    multiple: false,
  });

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
    const baseName = fileName ? fileName.replace(/\.[^.]+$/, '') : 'cotik';
    XLSX.writeFile(wb, `${baseName}-hasaprint-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`);
  };

  const okCount = rows?.filter((row) => !row.error).length ?? 0;
  const errorCount = rows?.filter((row) => row.error).length ?? 0;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="text-sm text-ink-secondary">
        Upload file đơn xuất từ <b>Cotik</b> (.csv/.xls/.xlsx). Tool tự fill các dòng item phụ trống Order ID, loại dòng
        đánh số (skus 1-9), parse <b>color / loại áo / size</b> từ cột skus (riêng skus &quot;Small/Large Chip&quot; →
        Skin Card, variant All Color × Small/Big Chip), suy <b>Print Side</b> từ design_front/back/left/right (no print /
        1 / 2 / 3 side) và tra <b>SKU HasaPrint</b> theo color + size → xuất form Import Order (23 cột). Type Print =
        DTF, Ship By = Customer Label, Quantity = 1. Map product chỉnh ở tab Settings (chung với PE → HS).
      </p>

      <div
        {...getRootProps()}
        className={`flex h-[140px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed transition-colors ${
          isDragActive ? 'border-primary-500 bg-primary-50 dark:bg-primary-950/30' : 'border-border bg-surface-subtle'
        }`}
      >
        <input {...getInputProps()} />
        <CloudUpload size={28} className="text-primary-500" />
        <p className="text-sm font-semibold">Click hoặc kéo thả file Cotik vào đây</p>
        <p className="text-xs text-ink-tertiary">Hỗ trợ .csv, .xls, .xlsx{fileName ? ` — ${fileName}` : ''}</p>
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
                setFileName('');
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
                  <th className="px-2 py-2 whitespace-nowrap">Type (Cotik)</th>
                  <th className="px-2 py-2 whitespace-nowrap">Color</th>
                  <th className="px-2 py-2 whitespace-nowrap">Size</th>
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
                    <td className="px-2 py-1 whitespace-nowrap">{row.type}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{row.color}</td>
                    <td className="px-2 py-1 whitespace-nowrap">{row.size}</td>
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

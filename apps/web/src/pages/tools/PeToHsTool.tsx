import React from 'react';
import dayjs from 'dayjs';
import { ArrowRightLeft, Copy, Download } from '@/components/icons';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

import { Button } from '@/components/compat';
import { Textarea } from '@/components/ui/textarea';

import { RepositoryRemote } from '@/services';

import { ORDER_IMPORT_COLUMN_HEADERS } from 'shared';
import { handleAxiosError, importColumnLabel, toImportRow } from '@/utils';

// Thứ tự cột form fulfill PrintEra (28 cột) — nguồn paste
const PE_COL = {
  orderId: 0,
  firstName: 3,
  lastName: 4,
  country: 5,
  region: 6,
  addressLine1: 7,
  addressLine2: 8,
  city: 9,
  zip: 10,
  variantId: 14,
  quantity: 18,
  frontDes: 19,
  backDes: 20,
  leftArtwork: 21,
  rightArtwork: 22,
  mockup1: 23,
  mockup2: 24,
  shippingLabel: 25,
  trackingNumber: 26,
  sellerNote: 27,
} as const;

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

interface ConvertedRow {
  peProductTitle: string;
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

const getPrintSide = (frontDes: string, backDes: string) => {
  if (frontDes && backDes) return '2 side';
  if (frontDes || backDes) return '1 side';
  return 'no print';
};

export default function PeToHsTool() {
  const [input, setInput] = React.useState('');
  const [rows, setRows] = React.useState<ConvertedRow[] | null>(null);
  const [loading, setLoading] = React.useState(false);

  const parseRows = () => {
    const lines = input.replace(/\r/g, '').split('\n');

    while (lines.length && lines[lines.length - 1].trim() === '') {
      lines.pop();
    }

    return lines
      .map((line) => line.split('\t').map((cell) => cell.trim()))
      .filter((cells) => cells.some(Boolean))
      .filter((cells) => cells[0] !== 'Order ID'); // bỏ dòng header nếu paste kèm
  };

  const handleConvert = async () => {
    const peRows = parseRows();

    if (!peRows.length) {
      toast.error('Paste data form PrintEra vào trước (mỗi dòng 1 item, tab-separated)');
      return;
    }

    const variantIds = [...new Set(peRows.map((cells) => cells[PE_COL.variantId] ?? '').filter(Boolean))];

    if (!variantIds.length) {
      toast.error('Không thấy Variant ID nào (cột 15 của form PrintEra)');
      return;
    }

    try {
      setLoading(true);
      const resp = await RepositoryRemote.tool.peToHs(variantIds);
      const resultMap = new Map<string, any>((resp?.data?.data ?? []).map((r: any) => [r.variantId, r]));

      setRows(
        peRows.map((cells) => {
          const col = (index: number) => cells[index] ?? '';
          const variantId = col(PE_COL.variantId);
          const result = variantId ? resultMap.get(variantId) : undefined;
          const error = !variantId ? 'Missing Variant ID' : result?.found ? null : (result?.error ?? 'Variant ID not found');
          const printSide = getPrintSide(col(PE_COL.frontDes), col(PE_COL.backDes));
          const sku = result?.found ? result.hsSku : '';

          return {
            peProductTitle: result?.peProductTitle ?? '',
            error,
            cells: [
              col(PE_COL.orderId),
              col(PE_COL.firstName),
              col(PE_COL.lastName),
              col(PE_COL.country),
              col(PE_COL.region),
              col(PE_COL.addressLine1),
              col(PE_COL.addressLine2),
              col(PE_COL.city),
              col(PE_COL.zip),
              sku,
              printSide,
              'DTF',
              'Customer Label',
              col(PE_COL.quantity) || '1',
              col(PE_COL.frontDes),
              col(PE_COL.backDes),
              col(PE_COL.leftArtwork),
              col(PE_COL.rightArtwork),
              col(PE_COL.mockup1),
              col(PE_COL.mockup2),
              col(PE_COL.shippingLabel),
              col(PE_COL.trackingNumber),
              col(PE_COL.sellerNote),
            ],
          };
        }),
      );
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
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hasaprint');
    XLSX.writeFile(wb, `pe-to-hs-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`);
  };

  const okCount = rows?.filter((row) => !row.error).length ?? 0;
  const errorCount = rows?.filter((row) => row.error).length ?? 0;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="text-sm text-ink-secondary">
        Paste form fulfill <b>PrintEra</b> (28 cột, tab-separated — có/không dòng header đều được). Tool decode{' '}
        <b>Variant ID</b> qua API PrintEra ra loại sản phẩm + color + size, tra SKU HasaPrint tương ứng và xuất form
        Import Order (23 cột). Print Side suy từ Front/Back des; Type Print = DTF, Ship By = Customer Label.
      </p>
      <Textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={8}
        className="font-mono text-[12px]"
        placeholder="Dán các dòng đơn từ form PrintEra vào đây..."
      />
      <div className="flex items-center gap-2">
        <Button type="primary" icon={<ArrowRightLeft size={16} />} loading={loading} onClick={handleConvert}>
          Convert
        </Button>
        <span className="text-xs text-ink-secondary">{parseRows().length} dòng</span>
      </div>

      {rows && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button icon={<Copy size={16} />} onClick={handleCopyTsv}>
              Copy form HS
            </Button>
            <Button icon={<Download size={16} />} onClick={handleDownloadExcel}>
              Download Excel
            </Button>
            <span className="text-xs text-ink-secondary">
              {okCount} OK · {errorCount} lỗi
            </span>
          </div>
          <p className="text-xs text-ink-tertiary">
            Click vào ô bất kỳ để sửa trực tiếp — Copy / Download Excel sẽ dùng giá trị đã sửa.
          </p>
          <div className="max-h-[480px] overflow-auto rounded-lg border border-border">
            <table className="w-max text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-surface-secondary">
                <tr className="text-left text-ink-secondary">
                  <th className="px-2 py-2 w-10">#</th>
                  <th className="px-2 py-2 whitespace-nowrap">Lỗi</th>
                  <th className="px-2 py-2 whitespace-nowrap">Product (PE)</th>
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
                    <td className="px-2 py-1 max-w-[200px] truncate" title={row.peProductTitle}>
                      {row.peProductTitle}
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

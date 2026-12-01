import React from 'react';
import dayjs from 'dayjs';
import { Copy, Download, Search } from '@/components/icons';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { RoleType } from 'shared';

import { Button, Select } from '@/components/compat';
import { Textarea } from '@/components/ui/textarea';

import { useAuthStore } from '@/store/authStore';

import { RepositoryRemote } from '@/services';

import { handleAxiosError } from '@/utils';

interface ResultRow {
  line: string; // external order id đúng như dòng đã paste ('' = dòng trống giữ chỗ)
  found: boolean;
  total: number | null;
}

export default function PriceCheckTool() {
  const profile = useAuthStore((state) => state.profile);
  const isAdmin = [RoleType.Admin, RoleType.SuperAdmin].includes(profile?.role?.name);

  const [input, setInput] = React.useState('');
  const [rows, setRows] = React.useState<ResultRow[] | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [users, setUsers] = React.useState<any[]>([]);
  const [sellerId, setSellerId] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (!isAdmin) return;

    const fetchUsers = async () => {
      try {
        const resp = await RepositoryRemote.users.getUsers('?page=1&limit=500&order=desc');
        setUsers(resp?.data?.data ?? []);
      } catch (error) {
        handleAxiosError(error);
      }
    };
    fetchUsers();
  }, [isAdmin]);

  const parseLines = () => {
    const lines = input
      .replace(/\r/g, '')
      .split('\n')
      .map((line) => line.trim());

    while (lines.length && lines[lines.length - 1] === '') {
      lines.pop();
    }

    return lines;
  };

  const handleCheck = async () => {
    const lines = parseLines();
    const ids = [...new Set(lines.filter(Boolean))];

    if (!ids.length) {
      toast.error('Paste ít nhất 1 order id (mỗi dòng 1 id)');
      return;
    }

    if (ids.length > 2000) {
      toast.error('Tối đa 2000 order id mỗi lần');
      return;
    }

    try {
      setLoading(true);
      const resp = await RepositoryRemote.tool.priceCheck(ids, sellerId);
      const resultMap = new Map<string, ResultRow>(
        (resp?.data?.data ?? []).map((r: any) => [r.externalId, { line: r.externalId, found: r.found, total: r.total }]),
      );

      setRows(
        lines.map((line) => {
          if (!line) return { line, found: true, total: null };

          const result = resultMap.get(line);
          return { line, found: !!result?.found, total: result?.found ? result.total : null };
        }),
      );
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  };

  const priceValue = (row: ResultRow) => (row.line && row.found && row.total !== null ? row.total : '');

  const handleCopyPrices = () => {
    if (!rows) return;
    navigator.clipboard.writeText(rows.map((row) => String(priceValue(row))).join('\n'));
    toast.success('Đã copy cột giá — paste thẳng vào Excel, thứ tự dòng khớp với lúc paste');
  };

  const handleDownloadExcel = () => {
    if (!rows) return;
    const ws = XLSX.utils.aoa_to_sheet([['Order ID', 'Price'], ...rows.map((row) => [row.line, priceValue(row)])]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Prices');
    XLSX.writeFile(wb, `price-check-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`);
  };

  const foundRows = rows?.filter((row) => row.line && row.found) ?? [];
  const notFoundCount = rows?.filter((row) => row.line && !row.found).length ?? 0;
  const sum = foundRows.reduce((acc, row) => acc + (row.total ?? 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-secondary">
          Paste danh sách <b>Order ID (external id của seller)</b>, mỗi id 1 dòng. Kết quả trả về giá của từng đơn
          (đơn nhiều item = tổng giá trị đơn), giữ nguyên thứ tự dòng để copy/paste ngược lại Excel.
        </p>
        {isAdmin && (
          <Select
            showSearch
            allowClear
            filterOption={(inputValue: string, option: any) =>
              option?.label?.toString().toLowerCase().includes(inputValue.toLowerCase()) || false
            }
            options={users.map((u: any) => ({ value: u._id, label: u.email ?? u.fullName ?? u._id }))}
            value={sellerId}
            onChange={(v: string | undefined) => setSellerId(v || undefined)}
            className="w-full"
            placeholder="Tra hộ seller khác (để trống = đơn của chính bạn)"
          />
        )}
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={16}
          className="font-mono text-[13px]"
          placeholder={'OrderID1\nOrderID2\nOrderID3'}
        />
        <div className="flex items-center gap-2">
          <Button type="primary" icon={<Search size={16} />} loading={loading} onClick={handleCheck}>
            Tính giá
          </Button>
          <span className="text-xs text-ink-secondary">{parseLines().filter(Boolean).length} dòng</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {!rows ? (
          <p className="text-sm text-ink-secondary pt-1">Kết quả sẽ hiển thị ở đây.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button icon={<Copy size={16} />} onClick={handleCopyPrices}>
                Copy cột giá
              </Button>
              <Button icon={<Download size={16} />} onClick={handleDownloadExcel}>
                Download Excel
              </Button>
              <span className="text-xs text-ink-secondary">
                {foundRows.length} found · {notFoundCount} not found · Tổng: {sum.toFixed(2)}
              </span>
            </div>
            <div className="max-h-[480px] overflow-auto rounded-lg border border-border">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-surface-secondary">
                  <tr className="text-left text-ink-secondary">
                    <th className="px-3 py-2 w-12">#</th>
                    <th className="px-3 py-2">Order ID</th>
                    <th className="px-3 py-2 text-right">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={index}
                      className={`border-t border-border ${row.line && !row.found ? 'bg-red-50 dark:bg-red-950/30' : ''}`}
                    >
                      <td className="px-3 py-1.5 text-ink-secondary">{index + 1}</td>
                      <td className="px-3 py-1.5 font-mono">{row.line}</td>
                      <td className="px-3 py-1.5 text-right font-mono">
                        {row.line && !row.found ? <span className="text-red-500">Not found</span> : priceValue(row)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import {
  Upload as UploadIcon,
  ClipboardPaste,
  Info,
  RotateCcw,
  ArrowDownToLine,
  ExternalLink,
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  MousePointerClick,
  ArrowRight,
  ListOrdered,
  UserCog,
  ChevronLeft,
} from '@/components/icons';
import { Button, Tooltip, Modal, Upload, Popconfirm, Select, DatePicker } from '@/components/compat';
import { toast } from 'sonner';
import type { RcFile, UploadFile } from '@/components/compat';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Dayjs } from 'dayjs';
import type { ExcelImportOrder, ProductVariant, Store } from 'shared';
import { ORDER_IMPORT_HEADERS, REVERSED_ORDER_IMPORT_HEADERS, RoleType } from 'shared';
import * as XLSX from 'xlsx';
import { Link } from 'react-router-dom';
import { PATHS } from '../../../constants/paths';
import type { BreadCrumbItem } from '../../../types';
import PreviewOrders from './PreviewOrders';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';
import { useAuthStore } from '../../../store/authStore';
import { callApi } from '@/apis';
import { csvFormat, csvParse, csvParseRows, tsvParseRows } from 'd3-dsv';
import { sha1 } from 'hash-wasm';

const PASTE_COLUMN_HEADERS = [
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
] as const;

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ALL_ORDER,
    title: 'All orders',
  },
  {
    path: PATHS.IMPORT_ORDER,
    title: 'Import order',
  },
];

export default function ImportOrder() {
  const [productList, setProductList] = useState<any[]>([]);

  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [variants, setVariants] = useState<any[]>([]);
  const fileContent = useRef('');

  const [variantsProductInfo, setVariantsProductInfo] = useState<{
    nonExisting: ProductVariant[];
    existing: ProductVariant[];
  }>({
    nonExisting: [],
    existing: [],
  });

  const [uniqueStoreName, setUniqueStoreName] = useState<any[]>([]);
  const [incorrectStore, setStoreIncorrect] = useState<any[]>([]);

  const [isPasteOpen, setIsPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importSource, setImportSource] = useState<'file' | 'paste' | null>(null);

  // "Nhập hộ" (chỉ SuperAdmin): chọn user + ngày để toàn bộ đơn trong file này thuộc về user đó
  // (giá/modifier preview + giá thật khi tạo đơn đều resolve theo user này) và coi như lên đơn vào ngày đó.
  const isSuperAdmin = useAuthStore((state) => state.profile?.role?.name === RoleType.SuperAdmin);
  const [importUsers, setImportUsers] = useState<any[]>([]);
  const [targetUserId, setTargetUserId] = useState<string | undefined>();
  const [orderDate, setOrderDate] = useState<Dayjs | null>(null);

  useEffect(() => {
    if (uniqueStoreName.length) handleGetIncorrectStore(uniqueStoreName);
  }, [uniqueStoreName]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    (async () => {
      try {
        const resp = await RepositoryRemote.users.getUsers('?limit=200');
        setImportUsers(resp?.data?.data || []);
      } catch (error) {
        handleAxiosError(error);
      }
    })();
  }, [isSuperAdmin]);

  const handleGetAllStores = async (query: string) => {
    try {
      const resp = await RepositoryRemote.stores.getAllStores(query);
      setStoreIncorrect((prev) => [...prev, ...resp.data.data]);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleGetIncorrectStore = async (uniqueStoreName: Store[]) => {
    const promises = uniqueStoreName.map((storeName: Store) => {
      const query = `?page=1&limit=1000&search=${storeName}`;

      return handleGetAllStores(query);
    });

    Promise.all(promises);
  };

  function renameOrder(order: ExcelImportOrder) {
    const renamedOrder = {};
    for (const key in order) {
      if (key in REVERSED_ORDER_IMPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[REVERSED_ORDER_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return renamedOrder as ExcelImportOrder;
  }

  function reverseRenameOrder(order: ExcelImportOrder) {
    const reversedOrder = {};
    for (const key in order) {
      if (key in ORDER_IMPORT_HEADERS) {
        // @ts-expect-error types
        reversedOrder[ORDER_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return reversedOrder as ExcelImportOrder;
  }

  const processImportOrders = (jsonData: any[]) => {
    const currentStoreName = [...new Set(jsonData.map((item: any) => item['Store name']))];
    setUniqueStoreName(currentStoreName);

    const importOrders = jsonData.map((item) => {
      for (const key in item) {
        if (!item[key]) {
          item[key] = undefined;
        }
      }

      return renameOrder(item as unknown as ExcelImportOrder);
    });

    importOrders.map((order) => {
      // Match ảnh theo variantId (import cũ) hoặc sku public (import mới)
      (order as ExcelImportOrder & { image?: string }).image = order.variantId || order.sku;
    });
    setProductList(importOrders);
    checkVariants(importOrders);
  };

  const handleFileUpload = async (file: RcFile) => {
    const reader = new FileReader();
    setStoreIncorrect([]);
    setFileList([file]);
    setImportSource('file');

    reader.onload = async (event) => {
      const data = (event.target as FileReader).result;
      fileContent.current = data as string;
      const jsonData = csvParse(data as string);
      processImportOrders(jsonData);
    };

    reader.readAsText(file);

    return false;
  };

  const handleClearAll = () => {
    setProductList([]);
    setFileList([]);
    setVariants([]);
    setVariantsProductInfo({ nonExisting: [], existing: [] });
    setUniqueStoreName([]);
    setStoreIncorrect([]);
    setPasteText('');
    setImportSource(null);
    fileContent.current = '';
    toast.success('Cleared all imported data');
  };

  const handlePasteSubmit = () => {
    const trimmed = pasteText.replace(/\s+$/, '');
    if (!trimmed) {
      toast.error('Please paste at least one order row');
      return;
    }

    const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
    const rows = firstLine.includes('\t') ? tsvParseRows(trimmed) : csvParseRows(trimmed);
    const jsonData = rows
      .filter((cells) => cells.some((cell) => cell && cell.trim().length > 0))
      .map((cells) => {
        const row: Record<string, string> = {};
        PASTE_COLUMN_HEADERS.forEach((header, idx) => {
          row[header] = cells[idx] ?? '';
        });
        return row;
      });

    if (!jsonData.length) {
      toast.error('No valid rows found');
      return;
    }

    setStoreIncorrect([]);
    setFileList([]);
    fileContent.current = '';
    setIsPasteOpen(false);
    setPasteText('');
    setImportSource('paste');
    processImportOrders(jsonData);
  };

  const dataPreview = useMemo(() => {
    const results = productList.map((item, index) => {
      const variant = variants?.find(
        (variant) =>
          (item.sku && (variant.sku === item.sku || variant.legacySku === item.sku)) || variant.code === item.variantId,
      );

      if (variant) {
        return { ...item, id: index + 1, providerName: variant.provider.code, providerAlias: variant.provider.name };
      }

      return { ...item, id: index + 1 };
    });

    if (results.length > 400) {
      toast.error('Please upload less than 400 line items');

      return [];
    }

    return results;
  }, [variants]);

  // Row hợp lệ khi có variantId 8 ký tự (import cũ) HOẶC có SKU public (import mới)
  const checkVariantsId = () => {
    const check = dataPreview.every((item) => {
      return String(item.variantId || '').length === 8 || !!item.sku;
    });

    return check;
  };

  const handleValidateProductVariant = async (data: { codes: string[]; skus: string[] }) => {
    try {
      const codes = data.codes.filter((item) => String(item).length === 8);
      const skus = data.skus.filter(Boolean);
      if (codes.length || skus.length) {
        const resp = await RepositoryRemote.product.validateProductVariantsByCode({
          codes,
          skus,
          targetUserId: isSuperAdmin ? targetUserId : undefined,
        });
        setVariants(resp.data.data.existing);
        setVariantsProductInfo(resp.data.data);
      } else {
        setVariants([]);
        setVariantsProductInfo({ nonExisting: [], existing: [] });
      }
    } catch (error) {
      handleAxiosError(error);
    }
  };

  // Đổi user "nhập hộ" → preview giá/modifier phải refresh theo user mới (không chỉ áp dụng lúc submit).
  useEffect(() => {
    if (!productList.length) return;
    const data = {
      codes: productList
        .filter((item) => item.variantId && String(item.variantId).length === 8)
        .map((item) => String(item.variantId)),
      skus: productList.filter((item) => item.sku).map((item) => String(item.sku)),
    };
    handleValidateProductVariant(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetUserId]);

  const checkVariants = async (oldProductList: any) => {
    const productList = [...oldProductList];
    if (productList.length) {
      const check = checkVariantsId();
      if (check) {
        if (productList[0].providerCode) {
          const variantItems = productList.map(async (item) => {
            const hash = await sha1([...item.variantLabel.split(' / ')].sort().join('|').toLowerCase());
            const combinedHash = await sha1((hash + item.productName + item.providerCode).toLowerCase());
            item.combinedHash = combinedHash;
            // item.variantId = null;

            return {
              hash,
              combinedHash,
              productName: item.productName,
              providerCode: item.providerCode,
            };
          });

          const resolvedVariantItems = await Promise.all(variantItems);
          // Unique the array by combinedHash before API call
          const uniqueVariantItems = resolvedVariantItems.filter(
            (item, index, self) => index === self.findIndex((t) => t.combinedHash === item.combinedHash),
          );

          const resp = await RepositoryRemote.product.findVariantsByHash(uniqueVariantItems);

          if (!resp.data.success) {
            toast.error(resp.data.message);
            return;
          }

          const result = resp.data.data;

          for (const variant of result) {
            productList.map((item) => {
              if (item.combinedHash === variant.combinedHash) {
                item.variantId = variant.variantId;
                item.code = variant.variantId;
                item.image = variant.variantId;
              }
            });
          }
        }

        const data = {
          codes: productList
            .filter((item) => item.variantId && String(item.variantId).length === 8)
            .map((item) => String(item.variantId)),
          skus: productList.filter((item) => item.sku).map((item) => String(item.sku)),
        };

        setProductList(productList);

        handleValidateProductVariant(data);
      }
    }
  };

  const onDownloadTemplate = () => {
    // Template MỚI: header người-đọc (khớp ORDER_IMPORT_HEADERS), theo SKU public,
    // Print Side/Type Print/Ship By tách cột; KHÔNG còn Print area (số mặt suy từ Print Side).
    const headers = [
      'Order ID', 'First name', 'Last name', 'Email', 'Phone',
      'Address line 1', 'Address line 2', 'City', 'Region', 'Zip', 'Country',
      'SKU', 'Print Side', 'Type Print', 'Ship By', 'Quantity',
      'Front artwork url', 'Back artwork url', 'Mockup url 1', 'Mockup url 2',
      'Shipping label url', 'Tracking number', 'Seller Note',
    ];
    const artwork =
      'https://printversecdn.iamzic.com/printverse-dev/u-images/artwork-original/2024/05/07/n8rrz66z6sdcQb5nrxA4z.png';
    const sample = [
      {
        'Order ID': 'HS-3001', 'First name': 'MIA', 'Last name': 'NGUYEN',
        'Address line 1': '88 OCEAN BLVD', 'City': 'SAN DIEGO', 'Region': 'CA', 'Zip': '92101', 'Country': 'US',
        'SKU': 'HS-DJ01-LBL-M', 'Print Side': '1 side', 'Ship By': 'Ship By Seller', 'Quantity': 1,
        'Front artwork url': artwork, 'Mockup url 1': artwork, 'Seller Note': 'PKD1',
      },
      {
        'Order ID': 'HS-3001', 'First name': 'MIA', 'Last name': 'NGUYEN',
        'Address line 1': '88 OCEAN BLVD', 'City': 'SAN DIEGO', 'Region': 'CA', 'Zip': '92101', 'Country': 'US',
        'SKU': 'HS-DJ01-VBL-L', 'Print Side': '2 side', 'Ship By': 'Ship By Seller', 'Quantity': 1,
        'Front artwork url': artwork, 'Back artwork url': artwork, 'Mockup url 1': artwork, 'Seller Note': 'PKD1',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample, { header: headers });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, 'import_order_template.csv');
  };

  const onPreviewTemplate = () => {
    window.open(
      'https://docs.google.com/spreadsheets/d/17GL8xvCF0juI3xapRbDEOPoJwre_r8arZxxslfxgtLc/edit?gid=335946500#gid=335946500',
      '_blank',
    );
  };

  const hasData = productList.length > 0;

  const openPaste = () => {
    setPasteText('');
    setIsPasteOpen(true);
  };

  const pasteRowCount = pasteText.split(/\r?\n/).filter((line) => line.trim().length > 0).length;

  const steps = [
    { n: 1, label: 'Chọn cách nhập', hint: 'Upload CSV hoặc dán từ Excel/Sheets' },
    { n: 2, label: 'Kiểm tra & sửa', hint: 'Xem preview, sửa dòng lỗi' },
    { n: 3, label: 'Import', hint: 'Đẩy đơn hợp lệ vào hệ thống' },
  ];

  return (
    <div className="w-full">
      {/* Header kiểu apple.com (R9): link quay lại + tiêu đề lớn + 3 bước */}
      <Link
        to={breadCrumbItems[0].path}
        className="inline-flex items-center gap-0.5 text-[14px] text-primary-600 hover:underline dark:text-primary-400"
      >
        <ChevronLeft size={16} />
        {breadCrumbItems[0].title}
      </Link>
      <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">Import Orders</h1>
          <p className="mt-2 max-w-2xl text-[17px] leading-snug text-ink-secondary">
            Nhập đơn hàng theo <span className="font-semibold text-ink-primary">SKU</span> — Print Side / Type Print / Ship By
            điền ở cột riêng. Tải file mẫu, điền rồi upload hoặc dán trực tiếp.
          </p>
        </div>
        <ol className="flex flex-wrap items-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.n}>
              <li className="flex items-center gap-2.5" title={s.hint}>
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold ${(hasData ? 2 : 1) >= s.n ? 'bg-primary-600 text-white' : 'bg-black/[0.06] text-ink-secondary dark:bg-white/[0.1]'}`}>{s.n}</span>
                <span className="whitespace-nowrap text-[13px] font-medium text-ink-primary">{s.label}</span>
              </li>
              {i < steps.length - 1 && <span className="h-px w-6 bg-black/[0.12] dark:bg-white/[0.15]" />}
            </React.Fragment>
          ))}
        </ol>
      </div>

      {/* Nhập hộ (chỉ SuperAdmin): chọn user + ngày để đơn thuộc về user đó (giá theo đúng group/custom
          price của họ) và coi như lên đơn vào ngày đó */}
      {isSuperAdmin && (
        <div className="mt-8 flex flex-col gap-3 rounded-[18px] bg-surface-raised p-4 shadow-card md:flex-row md:items-center">
          <div className="flex items-center gap-2 text-ink-primary">
            <UserCog size={18} />
            <span className="whitespace-nowrap text-sm font-semibold">Nhập hộ (tuỳ chọn)</span>
          </div>
          <Select
            placeholder="Nhập hộ cho user..."
            allowClear
            showSearch
            optionFilterProp="label"
            value={targetUserId}
            onChange={setTargetUserId}
            options={importUsers.map((u: any) => ({
              label: `${u.fullName} (${u.email})`,
              value: u._id,
            }))}
            className="w-full md:w-[320px]"
          />
          <DatePicker
            placeholder="Ngày đặt hàng..."
            allowClear
            value={orderDate}
            onChange={setOrderDate}
            disabledDate={(date) => date.isAfter(Date.now(), 'day')}
            className="w-full md:w-[180px]"
          />
          <p className="text-[12px] text-ink-tertiary">
            Để trống = import như bình thường (thuộc về bạn, ngày hôm nay). Giá preview bên dưới đã tính theo
            đúng bảng giá/group của user được chọn.
          </p>
        </div>
      )}

      {!hasData ? (
        <>
          {/* Method chooser */}
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            {/* Method 1 — Upload */}
            <section className="overflow-hidden rounded-[22px] bg-surface-raised shadow-card">
              <header className="flex items-center gap-3 px-6 pb-1 pt-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-[14px] font-semibold text-white">
                  1
                </span>
                <div className="flex-1">
                  <p className="text-[19px] font-semibold tracking-[-0.01em] text-ink-primary">Tải file CSV</p>
                  <p className="text-[13px] text-ink-tertiary">Từ Excel / Google Sheets, xuất ra .csv</p>
                </div>
                <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                  .csv
                </span>
              </header>
              <div className="p-6">
                <Upload.Dragger
                  accept=".csv"
                  beforeUpload={handleFileUpload}
                  multiple={false}
                  fileList={fileList}
                  onRemove={() => {
                    setProductList([]);
                    setFileList([]);
                    setImportSource(null);
                  }}
                  className="[&_.border-dashed]:rounded-xl"
                >
                  <div className="flex flex-col items-center gap-3 py-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
                      <UploadCloud size={28} />
                    </div>
                    <div className="text-center">
                      <p className="font-semibold text-ink-primary">Kéo thả file vào đây</p>
                      <p className="text-xs text-ink-secondary">hoặc bấm để chọn file từ máy</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-1.5 text-[13px] font-medium text-white">
                      <UploadIcon size={14} /> Chọn file
                    </span>
                  </div>
                </Upload.Dragger>
              </div>
            </section>

            {/* Method 2 — Paste */}
            <section className="overflow-hidden rounded-[22px] bg-surface-raised shadow-card">
              <header className="flex items-center gap-3 px-6 pb-1 pt-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-[14px] font-semibold text-white">
                  2
                </span>
                <div className="flex-1">
                  <p className="text-[19px] font-semibold tracking-[-0.01em] text-ink-primary">Dán trực tiếp</p>
                  <p className="text-[13px] text-ink-tertiary">Copy các dòng rồi dán, không cần lưu file</p>
                </div>
                <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                  paste
                </span>
              </header>
              <div className="p-6">
                <button
                  type="button"
                  onClick={openPaste}
                  className="group flex w-full cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed border-black/[0.15] bg-transparent py-8 transition-colors hover:border-primary-500 hover:bg-primary-50/40 dark:border-white/[0.18] dark:hover:bg-primary-500/10"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary-600 transition-transform group-hover:scale-105 dark:bg-primary-500/15 dark:text-primary-400">
                    <ClipboardPaste size={28} />
                  </div>
                  <div className="text-center">
                    <p className="font-semibold text-ink-primary">Dán từ Excel / Google Sheets</p>
                    <p className="text-xs text-ink-secondary">Copy các dòng đơn (không gồm header)</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-1.5 text-[13px] font-medium text-white">
                    <MousePointerClick size={14} /> Mở ô dán
                  </span>
                </button>
              </div>
            </section>
          </div>

          {/* Resources */}
          <div className="mt-4 flex flex-col gap-4 rounded-[22px] bg-surface-raised p-6 shadow-card md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]">
                <FileSpreadsheet size={22} />
              </div>
              <div>
                <p className="text-[17px] font-semibold text-ink-primary">File mẫu &amp; hướng dẫn</p>
                <p className="text-xs text-ink-secondary">
                  Tải template chuẩn, điền theo đúng cột rồi upload/dán lại — tránh sai định dạng.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="primary" icon={<ArrowDownToLine size={16} />} onClick={onDownloadTemplate}>
                Tải template CSV
              </Button>
              <Button icon={<ExternalLink size={16} />} onClick={onPreviewTemplate}>
                Xem mẫu online
              </Button>
              <Tooltip
                placement="left"
                title={
                  <div className="max-w-[360px] text-xs">
                    {/* <div className="mb-1 font-semibold">Mẹo nhập nhanh</div>
                    <ul className="list-disc space-y-1 pl-4">
                      <li>KHÔNG copy dòng header khi dán.</li>
                      <li>Cột phân cách bằng Tab (từ bảng tính) hoặc dấu phẩy (CSV).</li>
                      <li>Ô trống cứ để trống nhưng giữ đúng số cột.</li>
                      <li>Tối đa 400 dòng mỗi lần.</li>
                    </ul> */}
                    <div className="mt-2 font-semibold">Thứ tự cột khi dán:</div>
                    <div className="text-[11px] leading-relaxed break-words">{PASTE_COLUMN_HEADERS.join(' | ')}</div>
                  </div>
                }
              >
                <span className="flex h-9 w-9 cursor-help items-center justify-center rounded-full text-ink-tertiary transition-colors hover:bg-black/[0.05] hover:text-ink-primary dark:hover:bg-white/[0.08]">
                  <Info size={16} />
                </span>
              </Tooltip>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Loaded summary bar */}
          <div className="mt-8 flex flex-wrap items-center gap-3 rounded-[18px] bg-surface-raised px-5 py-4 shadow-card">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]">
              <CheckCircle2 size={22} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-ink-primary">
                Đã nạp {productList.length} dòng
                {dataPreview.length === 0 && productList.length > 400 ? ' (vượt 400 dòng — hãy giảm bớt)' : ''}
              </p>
              <p className="text-xs text-ink-secondary">
                Nguồn:{' '}
                <span className="font-medium text-ink-primary">
                  {importSource === 'file'
                    ? fileList[0]?.name ?? 'File CSV'
                    : importSource === 'paste'
                      ? 'Dán thủ công'
                      : '—'}
                </span>{' '}
                · Kiểm tra & sửa dòng lỗi trước khi Import
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Upload
                accept=".csv"
                beforeUpload={handleFileUpload}
                multiple={false}
                fileList={[]}
                showUploadList={false}
              >
                <Button icon={<UploadIcon size={16} />}>Đổi file</Button>
              </Upload>
              <Button icon={<ClipboardPaste size={16} />} onClick={openPaste}>
                Dán lại
              </Button>
              <Button icon={<ArrowDownToLine size={16} />} onClick={onDownloadTemplate}>
                Template
              </Button>
              <Popconfirm
                title="Clear all imported data?"
                description="Toàn bộ orders đã upload/paste sẽ bị xoá khỏi bảng preview."
                okText="Clear"
                cancelText="Cancel"
                okButtonProps={{ danger: true }}
                onConfirm={handleClearAll}
              >
                <Button danger icon={<RotateCcw size={16} />}>
                  Clear All
                </Button>
              </Popconfirm>
            </div>
          </div>

          {/* Preview table */}
          {dataPreview.length ? (
            <div className="mt-4 overflow-hidden rounded-[22px] bg-surface-raised p-5 shadow-card">
              <PreviewOrders
                dataPreview={dataPreview}
                fileContent={csvFormat(productList.map(reverseRenameOrder))}
                stores={incorrectStore}
                variantsProductInfo={variantsProductInfo}
                targetUserId={isSuperAdmin ? targetUserId : undefined}
                orderDate={isSuperAdmin ? orderDate : undefined}
              />
            </div>
          ) : null}
        </>
      )}

      <Modal
        open={isPasteOpen}
        onCancel={() => setIsPasteOpen(false)}
        width={880}
        destroyOnClose
        title={
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
              <ClipboardPaste size={20} />
            </span>
            <div className="leading-tight">
              <p className="text-[21px] font-semibold tracking-[-0.01em] text-ink-primary">Dán đơn hàng</p>
              <p className="text-xs font-normal text-ink-tertiary">Từ Excel / Google Sheets — mỗi dòng là 1 order</p>
            </div>
          </div>
        }
        footer={
          <div className="flex w-full items-center justify-between">
            <span className="text-xs text-ink-tertiary">
              {pasteRowCount > 0 ? (
                <>
                  Phát hiện <span className="font-semibold text-ink-secondary">{pasteRowCount}</span> dòng
                </>
              ) : (
                'Chưa có dữ liệu'
              )}{' '}
              · tối đa 400
            </span>
            <div className="flex items-center gap-2">
              <Button onClick={() => setIsPasteOpen(false)}>Huỷ</Button>
              <Button
                type="primary"
                icon={<ArrowRight size={16} />}
                disabled={pasteRowCount === 0}
                onClick={handlePasteSubmit}
              >
                Import{pasteRowCount > 0 ? ` ${pasteRowCount} đơn` : ''}
              </Button>
            </div>
          </div>
        }
      >
        <div className="grid gap-4 md:grid-cols-[1fr_212px]">
          {/* Editor panel */}
          <div className="overflow-hidden rounded-xl bg-[#1D1D1F]">
            <div className="flex items-center justify-between border-b border-white/10 bg-black/25 px-3.5 py-2">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-micro text-white/45">orders.tsv</span>
              </div>
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-micro text-white/70">
                {pasteRowCount} dòng
              </span>
            </div>
            <textarea
              autoFocus
              spellCheck={false}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`HS-4001\tCHRISTINA\tGANGAPERSAUD\tUS\tFL\t…\nHS-4002\tJAMES\tCARTER\tUS\tTX\t…`}
              className="block h-[320px] w-full resize-none bg-transparent px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-white/90 outline-none placeholder:text-white/25"
            />
          </div>

          {/* Column reference */}
          <aside className="flex flex-col rounded-xl bg-surface-subtle p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
              <ListOrdered size={14} className="text-primary-600 dark:text-primary-400" /> Thứ tự cột
            </div>
            <ol className="min-h-0 flex-1 space-y-0.5 overflow-auto pr-1">
              {PASTE_COLUMN_HEADERS.map((header, idx) => (
                <li key={header} className="flex items-center gap-2 text-[11px]">
                  <span className="w-4 shrink-0 text-right font-mono text-ink-tertiary">{idx + 1}</span>
                  <span className="truncate text-ink-secondary">{header}</span>
                </li>
              ))}
            </ol>
            <div className="mt-2 flex items-start gap-1.5 border-t border-surface-border pt-2 text-micro text-ink-tertiary">
              <Info size={12} className="mt-0.5 shrink-0 text-primary-500" />
              <span>
                <span className="font-semibold">Không</span> copy dòng header. Cột phân cách bằng Tab hoặc dấu phẩy; ô
                trống vẫn giữ đúng số cột.
              </span>
            </div>
          </aside>
        </div>
      </Modal>
    </div>
  );
}

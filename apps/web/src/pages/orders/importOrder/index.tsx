import { Trans, useTranslation } from 'react-i18next';
import {
  Upload as UploadIcon,
  ClipboardPaste,
  Info,
  RotateCcw,
  ArrowDownToLine,
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  MousePointerClick,
  ArrowRight,
  ListOrdered,
  UserCog,
  ChevronLeft,
  Factory,
} from '@/components/icons';
import { Button, Tooltip, Modal, Upload, Popconfirm, Select, DatePicker } from '@/components/compat';
import { toast } from 'sonner';
import type { RcFile, UploadFile } from '@/components/compat';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Dayjs } from 'dayjs';
import type { ExcelImportOrder, ProductVariant, Store } from 'shared';
import { ORDER_IMPORT_COLUMN_HEADERS, ORDER_IMPORT_HEADERS, resolveOrderImportHeader, RoleType } from 'shared';
import * as XLSX from 'xlsx';
import { Link } from 'react-router-dom';
import { PATHS } from '../../../constants/paths';
import type { BreadCrumbItem } from '../../../types';
import PreviewOrders from './PreviewOrders';
import NexusPasteImport from './NexusPasteImport';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';
import { useAuthStore } from '../../../store/authStore';
import { callApi } from '@/apis';
import { translateApiError } from '@/i18n/apiError';
import { csvFormat, csvParse, csvParseRows, tsvParseRows } from 'd3-dsv';
import { sha1 } from 'hash-wasm';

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
  const { t } = useTranslation();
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
  const [isNexusOpen, setIsNexusOpen] = useState(false);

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
    // Nhận cả tên cột mới (ORDER_IMPORT_COLUMNS) lẫn tên cột cũ
    const renamedOrder: Record<string, unknown> = {};
    for (const header in order) {
      const field = resolveOrderImportHeader(header);
      if (field) renamedOrder[String(field)] = order[header as keyof ExcelImportOrder];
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
    const importOrders = jsonData.map((item) => {
      for (const key in item) {
        if (!item[key]) {
          item[key] = undefined;
        }
      }

      return renameOrder(item as unknown as ExcelImportOrder);
    });
    setUniqueStoreName([...new Set(importOrders.map((order) => order.storeName))]);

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
    toast.success(t('importOrder.toast.cleared'));
  };

  const handlePasteSubmit = () => {
    const trimmed = pasteText.replace(/\s+$/, '');
    if (!trimmed) {
      toast.error(t('importOrder.toast.pasteEmpty'));
      return;
    }

    const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
    const rows = firstLine.includes('\t') ? tsvParseRows(trimmed) : csvParseRows(trimmed);
    const jsonData = rows
      .filter((cells) => cells.some((cell) => cell && cell.trim().length > 0))
      .map((cells) => {
        const row: Record<string, string> = {};
        ORDER_IMPORT_COLUMN_HEADERS.forEach((header, idx) => {
          row[header] = cells[idx] ?? '';
        });
        return row;
      });

    if (!jsonData.length) {
      toast.error(t('importOrder.toast.noRows'));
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
      toast.error(t('importOrder.toast.tooMany'));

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
            toast.error(translateApiError(resp.data.message));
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
    // File mẫu theo cột ORDER_IMPORT_COLUMNS (SKU public; Print Sides/Print Method/Fulfillment là tuỳ chọn của sản phẩm)
    // Link giả — seller thay bằng link ảnh của mình (Google Drive share công khai hoặc link ảnh trực tiếp)
    const design = 'https://your-image-link.com/design-front.png';
    const designBack = 'https://your-image-link.com/design-back.png';
    const mockup = 'https://your-image-link.com/mockup.jpg';
    const recipient = {
      'Recipient First Name': 'MIA', 'Recipient Last Name': 'NGUYEN',
      'Street 1': '88 OCEAN BLVD', 'City': 'SAN DIEGO', 'State': 'CA', 'Postal Code': '92101', 'Country Code': 'US',
    };
    const sample = [
      {
        'Order Number': 'HS-3001', 'Product SKU': 'HS-DJ01-LBL-M', 'Qty': 1, 'Print Sides': '1 side', 'Fulfillment': 'Ship By Seller',
        'Design Front': design, 'Mockup 1': mockup, ...recipient, 'Notes': 'PKD1',
      },
      {
        'Order Number': 'HS-3001', 'Product SKU': 'HS-DJ01-VBL-L', 'Qty': 1, 'Print Sides': '2 side', 'Fulfillment': 'Ship By Seller',
        'Design Front': design, 'Design Back': designBack, 'Mockup 1': mockup, ...recipient, 'Notes': 'PKD1',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample, { header: ORDER_IMPORT_COLUMN_HEADERS });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, 'hasaprint-order-template.csv');
  };

  const hasData = productList.length > 0;

  const openPaste = () => {
    setPasteText('');
    setIsPasteOpen(true);
  };

  const pasteRowCount = pasteText.split(/\r?\n/).filter((line) => line.trim().length > 0).length;

  const steps = [
    { n: 1, label: t('importOrder.step.choose'), hint: t('importOrder.step.chooseHint') },
    { n: 2, label: t('importOrder.step.check'), hint: t('importOrder.step.checkHint') },
    { n: 3, label: t('importOrder.step.import'), hint: t('importOrder.step.importHint') },
  ];

  return (
    <div className="w-full">
      {/* Header kiểu apple.com (R9): link quay lại + tiêu đề lớn + 3 bước */}
      <Link
        to={breadCrumbItems[0].path}
        className="inline-flex items-center gap-0.5 text-[14px] text-primary-600 hover:underline dark:text-primary-400"
      >
        <ChevronLeft size={16} />
        {t('orders.allOrders')}
      </Link>
      <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">{t('importOrder.title')}</h1>
          <p className="mt-2 max-w-2xl text-[17px] leading-snug text-ink-secondary">
            <Trans i18nKey="importOrder.intro" components={{ b: <span className="font-semibold text-ink-primary" /> }} />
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
            <span className="whitespace-nowrap text-sm font-semibold">{t('importOrder.proxy.title')}</span>
          </div>
          <Select
            placeholder={t('importOrder.proxy.user')}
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
            placeholder={t('importOrder.proxy.date')}
            allowClear
            value={orderDate}
            onChange={setOrderDate}
            disabledDate={(date) => date.isAfter(Date.now(), 'day')}
            className="w-full md:w-[180px]"
          />
          <p className="text-[12px] text-ink-tertiary">
            {t('importOrder.proxy.hint')}
          </p>
        </div>
      )}

      {!hasData ? (
        <>
          {/* Method chooser */}
          <div className={`mt-8 grid gap-4 ${isSuperAdmin ? 'lg:grid-cols-3' : ''}`}>
            {/* Method 1 — Upload */}
            <section className="overflow-hidden rounded-[22px] bg-surface-raised shadow-card">
              <header className="flex items-center gap-3 px-6 pb-1 pt-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-[14px] font-semibold text-white">
                  1
                </span>
                <div className="flex-1">
                  <p className="text-[19px] font-semibold tracking-[-0.01em] text-ink-primary">{t('importOrder.upload.title')}</p>
                  <p className="text-[13px] text-ink-tertiary">{t('importOrder.upload.sub')}</p>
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
                      <p className="font-semibold text-ink-primary">{t('importOrder.upload.drop')}</p>
                      <p className="text-xs text-ink-secondary">{t('importOrder.upload.dropSub')}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-1.5 text-[13px] font-medium text-white">
                      <UploadIcon size={14} /> {t('importOrder.upload.choose')}
                    </span>
                  </div>
                </Upload.Dragger>
              </div>
            </section>

            {/* Method 2 — Paste (chỉ SuperAdmin; seller chỉ upload CSV) */}
            {isSuperAdmin && (
            <section className="overflow-hidden rounded-[22px] bg-surface-raised shadow-card">
              <header className="flex items-center gap-3 px-6 pb-1 pt-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-[14px] font-semibold text-white">
                  2
                </span>
                <div className="flex-1">
                  <p className="text-[19px] font-semibold tracking-[-0.01em] text-ink-primary">{t('importOrder.paste.title')}</p>
                  <p className="text-[13px] text-ink-tertiary">{t('importOrder.paste.sub')}</p>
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
                    <p className="font-semibold text-ink-primary">{t('importOrder.paste.from')}</p>
                    <p className="text-xs text-ink-secondary">{t('importOrder.paste.fromSub')}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-1.5 text-[13px] font-medium text-white">
                    <MousePointerClick size={14} /> {t('importOrder.paste.open')}
                  </span>
                </button>
              </div>
            </section>
            )}

            {/* Method 3 — Dán đơn Nexus (chỉ SuperAdmin): mã phôi Nexus → SKU HasaPrint, đơn vào tài khoản đang đăng nhập */}
            {isSuperAdmin && (
            <section className="overflow-hidden rounded-[22px] bg-surface-raised shadow-card">
              <header className="flex items-center gap-3 px-6 pb-1 pt-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-[14px] font-semibold text-white">
                  3
                </span>
                <div className="flex-1">
                  <p className="text-[19px] font-semibold tracking-[-0.01em] text-ink-primary">{t('importOrder.nexus.cardTitle')}</p>
                  <p className="text-[13px] text-ink-tertiary">{t('importOrder.nexus.cardSub')}</p>
                </div>
                <span className="rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                  Nexus
                </span>
              </header>
              <div className="p-6">
                <button
                  type="button"
                  onClick={() => setIsNexusOpen(true)}
                  className="group flex w-full cursor-pointer flex-col items-center gap-3 rounded-xl border border-dashed border-black/[0.15] bg-transparent py-8 transition-colors hover:border-primary-500 hover:bg-primary-50/40 dark:border-white/[0.18] dark:hover:bg-primary-500/10"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary-600 transition-transform group-hover:scale-105 dark:bg-primary-500/15 dark:text-primary-400">
                    <Factory size={28} />
                  </div>
                  <div className="text-center">
                    <p className="font-semibold text-ink-primary">{t('importOrder.nexus.cardFrom')}</p>
                    <p className="text-xs text-ink-secondary">{t('importOrder.nexus.cardFromSub')}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-600 px-4 py-1.5 text-[13px] font-medium text-white">
                    <MousePointerClick size={14} /> {t('importOrder.paste.open')}
                  </span>
                </button>
              </div>
            </section>
            )}
          </div>

          {/* Resources */}
          <div className="mt-4 flex flex-col gap-4 rounded-[22px] bg-surface-raised p-6 shadow-card md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#34C759]/15 text-[#248A3D] dark:text-[#30D158]">
                <FileSpreadsheet size={22} />
              </div>
              <div>
                <p className="text-[17px] font-semibold text-ink-primary">{t('importOrder.res.title')}</p>
                <p className="text-xs text-ink-secondary">{t('importOrder.res.sub')}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="primary" icon={<ArrowDownToLine size={16} />} onClick={onDownloadTemplate}>
                {t('importOrder.res.download')}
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
                    <div className="mt-2 font-semibold">{t('importOrder.res.columnOrder')}</div>
                    <div className="text-[11px] leading-relaxed break-words">{ORDER_IMPORT_COLUMN_HEADERS.join(' | ')}</div>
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
                {t('importOrder.loaded.rows', { n: productList.length })}
                {dataPreview.length === 0 && productList.length > 400 ? t('importOrder.loaded.overLimit') : ''}
              </p>
              <p className="text-xs text-ink-secondary">
                {t('importOrder.loaded.source')}{' '}
                <span className="font-medium text-ink-primary">
                  {importSource === 'file'
                    ? fileList[0]?.name ?? t('importOrder.loaded.csv')
                    : importSource === 'paste'
                      ? t('importOrder.loaded.manual')
                      : '—'}
                </span>{' '}
                · {t('importOrder.loaded.checkFirst')}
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
                <Button icon={<UploadIcon size={16} />}>{t('importOrder.loaded.changeFile')}</Button>
              </Upload>
              {isSuperAdmin && (
                <Button icon={<ClipboardPaste size={16} />} onClick={openPaste}>
                  {t('importOrder.loaded.pasteAgain')}
                </Button>
              )}
              <Button icon={<ArrowDownToLine size={16} />} onClick={onDownloadTemplate}>
                {t('importOrder.loaded.template')}
              </Button>
              <Popconfirm
                title={t('importOrder.loaded.clearTitle')}
                description={t('importOrder.loaded.clearDesc')}
                okText={t('importOrder.loaded.clearOk')}
                cancelText={t('common.cancel')}
                okButtonProps={{ danger: true }}
                onConfirm={handleClearAll}
              >
                <Button danger icon={<RotateCcw size={16} />}>
                  {t('importOrder.loaded.clearAll')}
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
        open={isSuperAdmin && isPasteOpen}
        onCancel={() => setIsPasteOpen(false)}
        width={880}
        destroyOnClose
        title={
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
              <ClipboardPaste size={20} />
            </span>
            <div className="leading-tight">
              <p className="text-[21px] font-semibold tracking-[-0.01em] text-ink-primary">{t('importOrder.modal.title')}</p>
              <p className="text-xs font-normal text-ink-tertiary">{t('importOrder.modal.sub')}</p>
            </div>
          </div>
        }
        footer={
          <div className="flex w-full items-center justify-between">
            <span className="text-xs text-ink-tertiary">
              {pasteRowCount > 0 ? (
                <Trans
                  i18nKey="importOrder.modal.detected"
                  values={{ n: pasteRowCount }}
                  components={{ b: <span className="font-semibold text-ink-secondary" /> }}
                />
              ) : (
                t('importOrder.modal.empty')
              )}{' '}
              · {t('importOrder.modal.max')}
            </span>
            <div className="flex items-center gap-2">
              <Button onClick={() => setIsPasteOpen(false)}>{t('common.cancel')}</Button>
              <Button
                type="primary"
                icon={<ArrowRight size={16} />}
                disabled={pasteRowCount === 0}
                onClick={handlePasteSubmit}
              >
                {pasteRowCount > 0 ? t('importOrder.modal.importN', { n: pasteRowCount }) : t('importOrder.modal.import')}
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
                {t('importOrder.modal.rows', { n: pasteRowCount })}
              </span>
            </div>
            <textarea
              autoFocus
              spellCheck={false}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={`HS-4001\tHS-DJ01-LBL-M\t1\t1 side\t…\nHS-4002\tHS-DJ01-VBL-L\t2\t2 side\t…`}
              className="block h-[320px] w-full resize-none bg-transparent px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-white/90 outline-none placeholder:text-white/25"
            />
          </div>

          {/* Column reference */}
          <aside className="flex flex-col rounded-xl bg-surface-subtle p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
              <ListOrdered size={14} className="text-primary-600 dark:text-primary-400" /> {t('importOrder.modal.columnOrder')}
            </div>
            <ol className="min-h-0 flex-1 space-y-0.5 overflow-auto pr-1">
              {ORDER_IMPORT_COLUMN_HEADERS.map((header, idx) => (
                <li key={header} className="flex items-center gap-2 text-[11px]">
                  <span className="w-4 shrink-0 text-right font-mono text-ink-tertiary">{idx + 1}</span>
                  <span className="truncate text-ink-secondary">{header}</span>
                </li>
              ))}
            </ol>
            <div className="mt-2 flex items-start gap-1.5 border-t border-surface-border pt-2 text-micro text-ink-tertiary">
              <Info size={12} className="mt-0.5 shrink-0 text-primary-500" />
              <span>
                <Trans i18nKey="importOrder.modal.tip" components={{ b: <span className="font-semibold" /> }} />
              </span>
            </div>
          </aside>
        </div>
      </Modal>

      {isSuperAdmin && <NexusPasteImport open={isNexusOpen} onClose={() => setIsNexusOpen(false)} />}
    </div>
  );
}

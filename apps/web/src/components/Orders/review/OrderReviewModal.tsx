import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Loader2,
  Maximize2,
  Pencil,
  PenTool,
  RotateCw,
  UploadCloud,
  Wand2,
  X,
} from '@/components/icons';
import {
  OrderReviewStatus,
  type DesignPushFile,
  type OrderReviewView,
  type ResizeCandidate,
  type ReviewImage,
  type ReviewLineItemView,
} from 'shared';

import { RepositoryRemote } from '@/services';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { cn } from '@/utils';
import { handleAxiosError } from '@/utils/index';

interface OrderReviewModalProps {
  open: boolean;
  orderIds: string[];
  onClose: () => void;
  onDone: () => void;
}

const CHECKERBOARD: React.CSSProperties = {
  backgroundImage:
    'conic-gradient(rgba(0,0,0,0.06) 0 25%, transparent 0 50%, rgba(0,0,0,0.06) 0 75%, transparent 0)',
  backgroundSize: '18px 18px',
};

function formatBytes(bytes?: number | null): string {
  if (bytes == null || bytes <= 0) return 'N/A';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

const REVIEW_META: Record<
  string,
  { label: string; dot: string; text: string; chip: string }
> = {
  [OrderReviewStatus.Approved]: {
    label: 'Đi đơn',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600',
    chip: 'bg-emerald-500/12 text-emerald-600 border-emerald-500/25',
  },
  [OrderReviewStatus.WaitingDesign]: {
    label: 'Chờ des',
    dot: 'bg-amber-500',
    text: 'text-amber-600',
    chip: 'bg-amber-500/12 text-amber-600 border-amber-500/25',
  },
  [OrderReviewStatus.ManualFix]: {
    label: 'Cần sửa tay',
    dot: 'bg-rose-500',
    text: 'text-rose-600',
    chip: 'bg-rose-500/12 text-rose-600 border-rose-500/25',
  },
  [OrderReviewStatus.Partial]: {
    label: 'Đang soát',
    dot: 'bg-sky-500',
    text: 'text-sky-600',
    chip: 'bg-sky-500/12 text-sky-600 border-sky-500/25',
  },
  [OrderReviewStatus.Pending]: {
    label: 'Chưa soát',
    dot: 'bg-ink-tertiary/50',
    text: 'text-ink-tertiary',
    chip: 'bg-surface-subtle text-ink-tertiary border-surface-border',
  },
};

function ImageSpec({ img }: { img: ReviewImage }) {
  const dims = img.width && img.height ? `${img.width}×${img.height}` : '';
  return (
    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] text-ink-tertiary">
      <span className="font-semibold text-ink-secondary">{formatBytes(img.fileSize)}</span>
      {dims && <span>· {dims}px</span>}
      {img.dpi ? <span>· {img.dpi} DPI</span> : null}
      {img.isGoogleDrive && <span className="text-sky-500">· Drive</span>}
    </div>
  );
}

const ZOOM_FACTOR = 3;
const LENS_SIZE = 260;

// Ảnh soát: hover -> ô lupe phóng to vùng chi tiết dưới con trỏ (~3x); click -> mở tab link gốc.
function ZoomImage({ img, title }: { img: ReviewImage; title: string }) {
  const big = img.previewUrl || img.url;
  const imgRef = useRef<HTMLImageElement>(null);
  const [lens, setLens] = useState<{ cx: number; cy: number; bgX: number; bgY: number; w: number; h: number } | null>(
    null,
  );

  const onMove = (e: React.MouseEvent) => {
    const el = imgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
      setLens(null);
      return;
    }
    setLens({
      cx: e.clientX,
      cy: e.clientY,
      bgX: (x / rect.width) * 100,
      bgY: (y / rect.height) * 100,
      w: rect.width,
      h: rect.height,
    });
  };

  // vị trí ô lupe (bên phải con trỏ, clamp trong viewport)
  let boxLeft = 0;
  let boxTop = 0;
  if (lens) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    boxLeft = lens.cx + 24;
    if (boxLeft + LENS_SIZE > vw - 8) boxLeft = lens.cx - 24 - LENS_SIZE;
    boxTop = Math.max(8, Math.min(lens.cy - LENS_SIZE / 2, vh - LENS_SIZE - 8));
  }

  if (!big) return null;

  return (
    <>
      {/* a dùng display:contents -> không tạo box thừa; img do container định cỡ, checkerboard chỉ sau vùng design */}
      <a
        href={img.openUrl || img.url || big}
        target="_blank"
        rel="noreferrer"
        aria-label={`Mở ảnh gốc ${title}`}
        className="contents"
      >
        <img
          ref={imgRef}
          src={big}
          alt={title}
          onMouseMove={onMove}
          onMouseLeave={() => setLens(null)}
          style={CHECKERBOARD}
          className="max-h-full max-w-full cursor-zoom-in object-contain"
        />
      </a>
      {lens &&
        createPortal(
          <div
            className="pointer-events-none fixed z-[260] overflow-hidden rounded-xl border-2 border-primary-500/40 bg-white shadow-pop"
            style={{ top: boxTop, left: boxLeft, width: LENS_SIZE, height: LENS_SIZE, ...CHECKERBOARD }}
          >
            <div
              className="h-full w-full"
              style={{
                backgroundImage: `url(${big})`,
                backgroundRepeat: 'no-repeat',
                backgroundSize: `${lens.w * ZOOM_FACTOR}px ${lens.h * ZOOM_FACTOR}px`,
                backgroundPosition: `${lens.bgX}% ${lens.bgY}%`,
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

function MediaPanel({
  img,
  title,
  badge,
  action,
  onCancelPush,
  onPushFile,
  onRefreshName,
  onEditName,
  showNotPushed,
}: {
  img: ReviewImage;
  title: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  onCancelPush?: () => void; // hiện nút "Hủy đẩy" trên banner khi file đang đẩy
  onPushFile?: () => void; // hiện nút "Đẩy lên hệ thống mới" trên banner khi có bản in nhưng chưa đẩy/đẩy lỗi
  onRefreshName?: () => void; // random base mới cho CẢ item (mockup + mọi design) — vd orbit báo trùng tên
  onEditName?: () => void; // mở dialog tự nhập base mới cho CẢ item
  showNotPushed?: boolean; // file diện đẩy nhưng chưa có bản in/record -> hiện nhãn "Chưa đẩy" rõ ràng (màn soát chính)
}) {
  // File đã đẩy hệ thống ngoài -> MẶC ĐỊNH hiển thị ảnh từ response orbit (thumbnail nhanh, click mở imageUrl
  // tab mới) — đúng cái hệ thống ngoài đang giữ; nút toggle chuyển về xem ảnh gốc khách.
  const remote = img.printReady?.pushed && img.printReady.remoteUrl ? img.printReady : null;
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    setShowOriginal(false);
  }, [remote?.remoteUrl, img.url]);

  const showRemote = !!remote && !showOriginal;
  const viewImg: ReviewImage = showRemote
    ? { ...img, previewUrl: remote.remoteThumbnailUrl || remote.remoteUrl, url: remote.remoteUrl, openUrl: remote.remoteUrl }
    : img;

  return (
    <div className="flex min-h-0 flex-col">
      <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
        <span className="truncate text-[12px] font-semibold uppercase tracking-wide text-ink-secondary">{title}</span>
        <div className="flex min-w-0 items-center gap-1.5">
          {remote && (
            <button
              type="button"
              onClick={() => setShowOriginal((v) => !v)}
              title={showRemote ? 'Đang xem ảnh trên hệ thống ngoài — bấm để xem ảnh gốc khách' : 'Đang xem ảnh gốc khách — bấm để xem ảnh trên hệ thống ngoài'}
              className={cn(
                'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors',
                showRemote
                  ? 'border-surface-border bg-surface-subtle text-ink-secondary hover:bg-surface-base'
                  : 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600 hover:bg-emerald-500/20',
              )}
            >
              {showRemote ? 'Xem ảnh gốc khách' : 'Xem ảnh hệ thống ngoài'}
            </button>
          )}
          {badge}
        </div>
      </div>
      {/* nền letterbox màu khác checkerboard -> thấy rõ design thiếu ngang/dọc tới đâu */}
      <div
        className={cn(
          'relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border bg-ink-primary/[0.06]',
          // Đang đẩy = VÀNG; đẩy lỗi = ĐỎ nhạt; đã đẩy hệ thống ngoài = XANH LÁ; mới có bản resize = XANH DƯƠNG.
          img.printReady
            ? img.printReady.pushing
              ? 'border-2 border-amber-500/60'
              : img.printReady.pushFailed
                ? 'border-2 border-rose-500/60'
                : img.printReady.pushed
                  ? 'border-2 border-emerald-500/60'
                  : 'border-2 border-sky-500/60'
            : 'border-surface-border',
        )}
      >
        <ZoomImage img={viewImg} title={title} />
        {/* Banner nổi "đã có bản in" đè đáy ảnh — to, khó bỏ sót khi soát. pointer-events-none để zoom/click vẫn hoạt động. */}
        {img.printReady && (
          <div
            className={cn(
              'pointer-events-none absolute inset-x-0 bottom-0 px-2 py-1.5 text-center',
              img.printReady.pushing
                ? 'bg-amber-500/90'
                : img.printReady.pushFailed
                  ? 'bg-rose-500/80'
                  : img.printReady.pushed
                    ? 'bg-emerald-600/90'
                    : 'bg-sky-600/90',
            )}
          >
            <p className="flex items-center justify-center gap-1.5 text-[13px] font-extrabold uppercase tracking-wide text-white">
              {img.printReady.pushing ? (
                <Loader2 size={16} strokeWidth={3} className="animate-spin" />
              ) : img.printReady.pushFailed ? (
                <X size={16} strokeWidth={3.5} />
              ) : (
                <Check size={16} strokeWidth={3.5} />
              )}
              {img.printReady.pushing
                ? 'Đang đẩy hệ thống ngoài…'
                : img.printReady.pushFailed
                  ? 'Đẩy hệ thống ngoài LỖI'
                  : img.printReady.pushed
                    ? 'Đã đẩy hệ thống ngoài'
                    : 'Đã có bản in'}
            </p>
            <p className="flex items-center justify-center gap-1 text-[10px] font-semibold text-white/85">
              <span className="truncate">{img.printReady.remoteName}</span>
              {img.printReady.remoteName && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(img.printReady!.remoteName);
                    toast.success(`Đã copy ${img.printReady!.remoteName}`);
                  }}
                  title="Copy mã file (tên trên hệ thống ngoài)"
                  className="pointer-events-auto shrink-0 rounded p-0.5 text-white/75 transition-colors hover:bg-white/25 hover:text-white"
                >
                  <Copy size={11} strokeWidth={2.5} />
                </button>
              )}
              {onRefreshName && (
                <button
                  type="button"
                  onClick={onRefreshName}
                  title="Random tên mới cho CẢ item (mockup + mọi design) — dùng khi hệ thống ngoài báo trùng/lỗi tên"
                  className="pointer-events-auto shrink-0 rounded p-0.5 text-white/75 transition-colors hover:bg-white/25 hover:text-white"
                >
                  <RotateCw size={11} strokeWidth={2.5} />
                </button>
              )}
              {onEditName && (
                <button
                  type="button"
                  onClick={onEditName}
                  title="Tự nhập tên mới cho CẢ item (mockup + mọi design)"
                  className="pointer-events-auto shrink-0 rounded p-0.5 text-white/75 transition-colors hover:bg-white/25 hover:text-white"
                >
                  <Pencil size={11} strokeWidth={2.5} />
                </button>
              )}
            </p>
            {img.printReady.pushing && onCancelPush && (
              <button
                type="button"
                onClick={onCancelPush}
                title="Hủy lượt đẩy đang chạy — file quay về trạng thái đã có bản in"
                className="pointer-events-auto mx-auto mt-1 flex items-center gap-1 rounded-md bg-white/25 px-2 py-0.5 text-[10px] font-bold text-white transition-colors hover:bg-white/40"
              >
                <X size={11} strokeWidth={3} />
                Hủy đẩy
              </button>
            )}
            {!img.printReady.pushing && !img.printReady.pushed && onPushFile && (
              <button
                type="button"
                onClick={onPushFile}
                title="Đẩy bản in đã resize của file này lên hệ thống mới (upload + save, chạy nền)"
                className="pointer-events-auto mx-auto mt-1 flex items-center gap-1 rounded-md bg-white/25 px-2 py-0.5 text-[10px] font-bold text-white transition-colors hover:bg-white/40"
              >
                <UploadCloud size={11} strokeWidth={3} />
                {img.printReady.pushFailed ? 'Đẩy lại hệ thống mới' : 'Đẩy lên hệ thống mới'}
              </button>
            )}
          </div>
        )}
        {/* File diện đẩy nhưng chưa resize & chưa có record trên tài khoản active -> nhãn "Chưa đẩy" thay vì im lặng */}
        {showNotPushed && !img.printReady && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-ink-primary/60 px-2 py-1 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wide text-white/90">Chưa đẩy hệ thống ngoài</p>
          </div>
        )}
      </div>
      <ImageSpec img={img} />
      {action}
    </div>
  );
}

// Tự nhập base đặt tên mới cho CẢ item (mockup + mọi design, giữ hậu tố FRONT/BACK/.../MU) — dùng khi hệ thống
// ngoài báo trùng/lỗi tên. Server tự lọc chỉ giữ chữ+số.
function RenameRemoteDialog({ saving, onClose, onSubmit }: { saving: boolean; onClose: () => void; onSubmit: (value: string) => void }) {
  const [value, setValue] = useState('');

  return createPortal(
    <div className="fixed inset-0 z-[270] flex items-center justify-center bg-ink-primary/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface-base p-4 shadow-pop">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-bold text-ink-primary">Sửa tên hệ thống ngoài</span>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="grid h-7 w-7 place-items-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary disabled:opacity-50"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>
        <p className="mb-2 text-[11px] text-ink-tertiary">
          Áp dụng cho CẢ mockup + mọi design đã có bản in của item này (giữ hậu tố FRONT/BACK/LEFT/RIGHT/COLLAR/MU).
          Chỉ nhận chữ + số, ký tự khác tự bị bỏ.
        </p>
        <input
          autoFocus
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="VD: ABC123"
          className="h-10 w-full rounded-lg border border-surface-border bg-surface-base px-3 text-[13px] text-ink-primary outline-none transition-colors focus:border-primary-500"
        />
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-surface-border bg-surface-base px-3 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving || !value.trim()}
            onClick={() => onSubmit(value.trim())}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-gradient-brand px-3 text-[12px] font-bold text-white shadow-glow transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="animate-spin" size={14} /> : <Check size={14} />}
            Lưu
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// File thuộc diện đẩy hệ thống ngoài của 1 item: mọi mặt design + mockup ĐẦU TIÊN (mockup phụ không bao giờ đẩy).
function pushableFiles(li: ReviewLineItemView): ReviewImage[] {
  return [...li.designs, ...(li.mockups.length ? [li.mockups[0]] : [])];
}

// JSON đẹp cho raw response (fallback giữ nguyên nếu không parse được).
function prettyJson(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

const PUSH_STATUS_META: Record<string, { label: string; cls: string }> = {
  Uploading: { label: '⏳ Đang đẩy…', cls: 'border-amber-500/30 bg-amber-500/12 text-amber-600' },
  Success: { label: '✓ Đã đẩy', cls: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600' },
  Failed: { label: '⚠ Lỗi', cls: 'border-rose-500/30 bg-rose-500/12 text-rose-600' },
  NotPushed: { label: 'Chưa đẩy', cls: 'border-surface-border bg-surface-subtle text-ink-tertiary' },
};

// "312s" -> "5m12s" cho dễ đọc.
function formatSeconds(seconds?: number): string {
  if (seconds == null) return '';
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m${seconds % 60}s`;
}

// Dialog chi tiết đẩy design/mockup của đơn lên hệ thống mới: trạng thái từng file, số lần thử, RAW response gốc.
// onFiles: stream danh sách file mỗi lần load về component cha (đồng bộ banner từng design ở màn soát).
function DesignPushDialog({
  orderId,
  onClose,
  onFiles,
}: {
  orderId: string;
  onClose: () => void;
  onFiles?: (files: DesignPushFile[]) => void;
}) {
  const [data, setData] = useState<{
    account?: string; // tài khoản orbit active — mọi trạng thái trong dialog tính theo tài khoản này
    designPushStatus?: string;
    designPushError?: string;
    designPushProgress?: string;
    files: DesignPushFile[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryingFile, setRetryingFile] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.order.getDesignPushes(orderId);
      setData(resp?.data?.data);

      if (resp?.data?.data?.files) {
        onFiles?.(resp.data.data.files as DesignPushFile[]);
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  }, [orderId, onFiles]);

  useEffect(() => {
    void load();
  }, [load]);

  // Đang có file upload -> tự refresh mỗi 5s để thấy trạng thái/thời gian nhích theo.
  const uploadingActive =
    data?.designPushStatus === 'Uploading' || data?.files.some((f) => f.status === 'Uploading') || false;

  useEffect(() => {
    if (!uploadingActive) return;
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [uploadingActive, load]);

  // Chạy lại đẩy design CẢ ĐƠN — dùng khi Error hoặc kẹt "Uploading" (API restart giữa chừng làm task nền chết).
  // Mặc định file đã Success tự bỏ qua (dedupe), chỉ up phần thiếu/lỗi; force=true đẩy lại TẤT CẢ kể cả Success.
  const handleRetry = async (force = false) => {
    setRetrying(true);
    try {
      await RepositoryRemote.order.retryDesignPush(orderId, force);
      toast.success(
        force
          ? 'Đang đẩy lại TẤT CẢ file (nền) — kể cả file đã đẩy trước đó'
          : 'Đã chạy lại đẩy design (nền) — file đã up sẽ tự dùng lại',
      );
      await load();
    } catch (error) {
      handleAxiosError(error);
    }
    setRetrying(false);
  };

  // Nút force cần bấm 2 lần trong 4s để tránh lỡ tay đẩy lại toàn bộ (upload lại từ đầu rất lâu).
  const [forceArmed, setForceArmed] = useState(false);

  useEffect(() => {
    if (!forceArmed) return;
    const timer = setTimeout(() => setForceArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [forceArmed]);

  // Hủy đẩy 1 file đang Uploading (abort job nền + xóa record) -> row quay về "Chưa đẩy".
  const handleCancelFile = async (name: string) => {
    setRetryingFile(name);
    try {
      await RepositoryRemote.order.cancelDesignPushFile(orderId, name);
      toast.success(`Đã hủy đẩy ${name}`);
      await load();
    } catch (error) {
      handleAxiosError(error);
    }
    setRetryingFile(null);
  };

  // Đẩy lại 1 FILE lẻ (row lỗi/chưa đẩy; force=true cho row đã Success — bỏ dedupe, ghi đè bản trên hệ thống mới).
  const handleRetryFile = async (name: string, force = false) => {
    setRetryingFile(name);
    try {
      await RepositoryRemote.order.retryDesignPushFile(orderId, name, force);
      toast.success(`Đang đẩy lại ${name} (nền)${force ? ' — ghi đè bản đã đẩy' : ''}`);
      await load();
    } catch (error) {
      handleAxiosError(error);
    }
    setRetryingFile(null);
  };

  return createPortal(
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-ink-primary/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-base shadow-pop">
        <div className="flex shrink-0 items-center justify-between border-b border-surface-border px-4 py-3">
          <div className="leading-tight">
            <p className="text-[14px] font-bold text-ink-primary">
              Chi tiết đẩy design lên hệ thống mới
              {data?.account && (
                <span
                  className="ml-2 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary ring-1 ring-surface-border"
                  title="Tài khoản orbit đang active — trạng thái đẩy trong dialog tính theo tài khoản này (đổi trong Tools > Settings)"
                >
                  TK: {data.account}
                </span>
              )}
            </p>
            {data?.designPushStatus && (
              <p className="text-[11px] text-ink-tertiary">
                Trạng thái đơn: {data.designPushStatus}
                {data.designPushProgress ? ` · ${data.designPushProgress}` : ''}
                {data.designPushError ? ` — ${data.designPushError}` : ''}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void handleRetry()}
              disabled={retrying}
              title="Chạy lại đẩy design (Error hoặc kẹt Uploading do API restart) — file đã up tự dùng lại"
              className="flex h-8 items-center gap-1.5 rounded-lg border border-surface-border bg-surface-base px-3 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
            >
              {retrying ? <Loader2 className="animate-spin" size={14} /> : <RotateCw size={14} />}
              Đẩy lại cả đơn
            </button>
            <button
              type="button"
              onClick={() => {
                if (!forceArmed) {
                  setForceArmed(true);
                  return;
                }
                setForceArmed(false);
                void handleRetry(true);
              }}
              disabled={retrying}
              title="Bỏ qua dedupe — upload + save lại TẤT CẢ file kể cả đã đẩy thành công (chậm, up lại từ đầu)"
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition-colors disabled:opacity-50',
                forceArmed
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20'
                  : 'border-surface-border bg-surface-base text-ink-secondary hover:bg-surface-subtle',
              )}
            >
              {retrying ? <Loader2 className="animate-spin" size={14} /> : <RotateCw size={14} />}
              {forceArmed ? 'Bấm lần nữa để xác nhận' : 'Đẩy lại tất cả (kể cả đã đẩy)'}
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary disabled:opacity-50"
              aria-label="Tải lại"
            >
              <RotateCw size={16} className={loading ? 'animate-spin' : undefined} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-4">
          {loading && !data && (
            <div className="flex items-center justify-center py-10 text-ink-tertiary">
              <Loader2 className="animate-spin" size={22} />
            </div>
          )}
          {data?.files.length === 0 && (
            <p className="py-8 text-center text-[13px] text-ink-tertiary">Đơn không có design/mockup nào</p>
          )}
          {data?.files.map((f) => {
            const meta = PUSH_STATUS_META[f.status] ?? PUSH_STATUS_META.NotPushed;
            return (
              <div key={`${f.kind}:${f.name}`} className="rounded-xl border border-surface-border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px] font-bold text-ink-primary">{f.name}</span>
                  <span className="rounded-full border border-surface-border bg-surface-subtle px-2 py-0.5 text-[10px] font-semibold text-ink-tertiary">
                    {f.kind === 'mockup' ? 'Mockup' : f.usedPrintReady ? 'Design · bản in' : 'Design · file gốc'}
                  </span>
                  <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold', meta.cls)}>
                    {meta.label}
                  </span>
                  {f.attempts ? (
                    <span className="text-[10px] text-ink-tertiary">{f.attempts} lần thử</span>
                  ) : null}
                  {f.durationSeconds != null && f.status !== 'Uploading' && (
                    <span className="text-[10px] font-semibold text-ink-secondary">
                      ⏱ {formatSeconds(f.durationSeconds)}
                    </span>
                  )}
                  {f.remoteUrl && (
                    <a
                      href={f.remoteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto text-[11px] font-semibold text-primary-600 hover:underline"
                    >
                      Mở ảnh đã đẩy ↗
                    </a>
                  )}
                  {(f.status === 'Failed' || f.status === 'NotPushed') && (
                    <button
                      type="button"
                      onClick={() => void handleRetryFile(f.name)}
                      disabled={!!retryingFile || retrying}
                      className="ml-auto flex h-7 items-center gap-1 rounded-lg border border-primary-500/30 bg-primary-500/10 px-2.5 text-[11px] font-semibold text-primary-600 transition-colors hover:bg-primary-500/20 disabled:opacity-50"
                    >
                      {retryingFile === f.name ? (
                        <Loader2 className="animate-spin" size={12} />
                      ) : (
                        <RotateCw size={12} />
                      )}
                      Đẩy lại file này
                    </button>
                  )}
                  {f.status === 'Uploading' && (
                    <button
                      type="button"
                      onClick={() => void handleCancelFile(f.name)}
                      disabled={!!retryingFile || retrying}
                      title="Hủy lượt đẩy đang chạy — file quay về Chưa đẩy"
                      className="ml-auto flex h-7 items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      {retryingFile === f.name ? <Loader2 className="animate-spin" size={12} /> : <X size={12} />}
                      Hủy đẩy
                    </button>
                  )}
                  {f.status === 'Success' && (
                    <button
                      type="button"
                      onClick={() => void handleRetryFile(f.name, true)}
                      disabled={!!retryingFile || retrying}
                      title="Bỏ qua dedupe — upload + save lại file này dù đã đẩy thành công (ghi đè bản trên hệ thống mới)"
                      className="flex h-7 items-center gap-1 rounded-lg border border-surface-border bg-surface-base px-2.5 text-[11px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
                    >
                      {retryingFile === f.name ? (
                        <Loader2 className="animate-spin" size={12} />
                      ) : (
                        <RotateCw size={12} />
                      )}
                      Đẩy lại (ghi đè)
                    </button>
                  )}
                </div>
                {f.errorMessage && <p className="mt-1.5 text-[12px] text-rose-600">{f.errorMessage}</p>}
                {f.rawResponse && (
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-[11px] font-semibold text-ink-secondary hover:text-ink-primary">
                      Raw response từ hệ thống mới
                    </summary>
                    <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-ink-primary/[0.05] p-2 font-mono text-[11px] leading-relaxed text-ink-secondary">
                      {prettyJson(f.rawResponse)}
                    </pre>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Badge phân biệt ảnh gốc khách vs ảnh đã resize (print-ready).
function DesignSourceBadge({ isPrintReady }: { isPrintReady?: boolean }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
        isPrintReady
          ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600'
          : 'border-surface-border bg-surface-subtle text-ink-tertiary',
      )}
    >
      {isPrintReady ? 'Ảnh mới · print-ready' : 'Ảnh gốc khách'}
    </span>
  );
}

interface ResizeResult {
  side: string; // Front/Back/... hoặc 'Mockup'
  stretch: boolean;
  mockupIndex?: number; // dùng khi side='Mockup'
  old: ReviewImage;
  candidate: ResizeCandidate; // temp trên server + preview base64 — CHƯA có gì trên CDN cho tới khi Thay thế
  trimmed: boolean;
  heightCapped: boolean;
  upscaled: boolean;
}

// Khổ hiển thị trong dialog theo loại: mockup 20×20 @200, design 37.99×57 @300.
function resizeSpecText(side: string): string {
  return side === 'Mockup' ? 'fit tối đa 20cm × 20cm · 200 DPI' : 'fit tối đa 37.99cm × 57cm · 300 DPI';
}

// Dựng ReviewImage "ảo" từ candidate để tái dùng MediaPanel/ZoomImage (preview base64, chưa có link CDN).
function candidateToReviewImage(candidate: ResizeCandidate, side: string): ReviewImage {
  return {
    label: side,
    previewUrl: candidate.previewDataUri,
    width: candidate.width,
    height: candidate.height,
    dpi: candidate.dpi,
    fileSize: candidate.fileSize,
    isPrintReady: true,
  };
}

function ResizeFlag({ tone, children }: { tone: 'ok' | 'warn' | 'danger'; children: React.ReactNode }) {
  const cls = {
    ok: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600',
    warn: 'border-amber-500/30 bg-amber-500/12 text-amber-600',
    danger: 'border-rose-500/30 bg-rose-500/12 text-rose-600',
  }[tone];
  return <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', cls)}>{children}</span>;
}

// Dialog so sánh ảnh cũ vs ảnh sau resize trước khi thay thế.
function ResizeCompareDialog({
  data,
  replacing,
  downloading,
  onCancel,
  onReplace,
  onReplacePush,
  onDownload,
}: {
  data: ResizeResult;
  replacing: boolean;
  downloading: boolean;
  onCancel: () => void;
  onReplace: () => void;
  onReplacePush: () => void; // thay thế xong tự đẩy luôn file lên hệ thống ngoài (nền)
  onDownload: () => void;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[240] flex items-center justify-center bg-ink-primary/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-base shadow-pop">
        <div className="flex shrink-0 items-center justify-between border-b border-surface-border px-4 py-3">
          <div className="leading-tight">
            <p className="text-[14px] font-bold text-ink-primary">
              Resize design · {data.side} · {data.stretch ? 'Căng sát viền' : 'Thường'}
            </p>
            <p className="text-[11px] text-ink-tertiary">
              {data.stretch ? `Cắt viền · ${resizeSpecText(data.side)} (không cắt hình)` : `Không cắt viền · ${resizeSpecText(data.side)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={replacing}
            className="grid h-8 w-8 place-items-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary disabled:opacity-50"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-surface-border bg-surface-subtle/40 px-4 py-2">
          {data.trimmed && <ResizeFlag tone="ok">Đã cắt viền thừa</ResizeFlag>}
          {data.heightCapped && (
            <ResizeFlag tone="warn">Height kịch khổ — width chưa kéo hết cỡ (giữ tỉ lệ, không cắt hình)</ResizeFlag>
          )}
          {data.upscaled && <ResizeFlag tone="danger">⚠ Phóng to — chất lượng in có thể giảm</ResizeFlag>}
          {!data.trimmed && !data.heightCapped && !data.upscaled && (
            <span className="text-[11px] text-ink-tertiary">Kéo full khổ, không cắt hình</span>
          )}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-auto p-4">
          <MediaPanel img={data.old} title="Ảnh cũ" badge={<DesignSourceBadge isPrintReady={false} />} />
          <MediaPanel
            img={candidateToReviewImage(data.candidate, data.side)}
            title="Ảnh mới"
            badge={<DesignSourceBadge isPrintReady />}
            action={
              <p className="mt-1 text-center text-[10px] text-ink-tertiary">
                Preview 640px — file in thật {data.candidate.width}×{data.candidate.height}px sẽ lưu trên server khi
                bấm Thay thế (không đổi ảnh gốc)
              </p>
            }
          />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-surface-border bg-surface-raised px-4 py-3">
          {/* Tải PNG in (zip) thẳng từ server — bytes nguyên gốc 300 DPI, không qua CDN (CDN có thể strip metadata) */}
          <button
            type="button"
            onClick={onDownload}
            disabled={replacing || downloading}
            className="mr-auto flex h-10 items-center gap-1.5 rounded-lg border border-surface-border bg-surface-base px-4 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
          >
            {downloading ? <Loader2 className="animate-spin" size={15} /> : <Download size={15} />}
            Tải file (zip)
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={replacing}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-surface-border bg-surface-base px-4 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onReplace}
            disabled={replacing}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-[13px] font-bold text-white shadow-glow transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {replacing ? <Loader2 className="animate-spin" size={15} /> : <Check size={15} />}
            Thay thế
          </button>
          <button
            type="button"
            onClick={onReplacePush}
            disabled={replacing}
            title="Thay thế xong tự đẩy luôn file này lên hệ thống mới (upload + save, chạy nền) — lúc đi đơn sẽ bỏ qua file đã đẩy"
            className="flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-[13px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
          >
            {replacing ? <Loader2 className="animate-spin" size={15} /> : <UploadCloud size={15} />}
            Thay thế + Đẩy
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function OrderReviewModal({ open, orderIds, onClose, onDone }: OrderReviewModalProps) {
  const [queueIndex, setQueueIndex] = useState(0);
  const [order, setOrder] = useState<OrderReviewView | null>(null);
  const [itemIndex, setItemIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState<OrderReviewStatus | null>(null);
  const [note, setNote] = useState('');
  const [touchedAny, setTouchedAny] = useState(false);
  // Nhiều resize chạy SONG SONG được: mỗi nút (design/mode) khoá riêng theo key; kết quả xếp hàng đợi,
  // dialog so sánh hiện lần lượt từng kết quả (đóng cái này hiện cái kế).
  const [resizingKeys, setResizingKeys] = useState<Set<string>>(new Set());
  const [resizeQueue, setResizeQueue] = useState<ResizeResult[]>([]);
  const resizeResult = resizeQueue[0] ?? null;
  const [replacing, setReplacing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pushDetailOpen, setPushDetailOpen] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);

  // Thông tin đã biết của từng đơn trong hàng đợi (code + kết quả soát) — hiện trên strip điều hướng đa đơn.
  const [orderMetaById, setOrderMetaById] = useState<Record<string, { code?: string; reviewStatus?: OrderReviewStatus }>>(
    {},
  );

  const total = orderIds.length;

  // Đồng bộ trạng thái đẩy TỪNG FILE vào banner màn soát (match theo remoteName của bản in):
  // Uploading -> banner vàng "Đang đẩy", Failed -> đỏ nhạt, Success -> xanh lá + nhận luôn ảnh/link từ orbit.
  const applyPushFiles = useCallback((files: DesignPushFile[]) => {
    const byName = new Map(files.map((f) => [f.name, f]));
    const patch = (d: ReviewImage): ReviewImage => {
      const pr = d.printReady;
      if (!pr?.remoteName) return d;
      const f = byName.get(pr.remoteName);
      if (!f) return d;
      const success = f.status === 'Success';
      return {
        ...d,
        printReady: {
          ...pr,
          pushing: f.status === 'Uploading',
          pushFailed: f.status === 'Failed',
          pushed: success ? true : pr.pushed,
          remoteUrl: success ? f.remoteUrl || pr.remoteUrl : pr.remoteUrl,
          remoteThumbnailUrl: success ? f.thumbnailUrl || pr.remoteThumbnailUrl : pr.remoteThumbnailUrl,
        },
      };
    };
    setOrder((prev) =>
      prev
        ? {
            ...prev,
            lineItems: prev.lineItems.map((li) => ({
              ...li,
              designs: li.designs.map(patch),
              mockups: li.mockups.map(patch),
            })),
          }
        : prev,
    );
  }, []);

  // Hủy lượt đẩy đang chạy của 1 file (abort job nền + xóa record Uploading) -> banner quay về "Đã có bản in".
  const handleCancelPush = useCallback(
    async (remoteName: string, orderId: string) => {
      try {
        await RepositoryRemote.order.cancelDesignPushFile(orderId, remoteName);
        toast.success(`Đã hủy đẩy ${remoteName}`);
        const unmark = (d: ReviewImage): ReviewImage =>
          d.printReady?.remoteName === remoteName
            ? { ...d, printReady: { ...d.printReady, pushing: false, pushFailed: false } }
            : d;
        setOrder((prev) =>
          prev
            ? {
                ...prev,
                lineItems: prev.lineItems.map((li) => ({
                  ...li,
                  designs: li.designs.map(unmark),
                  mockups: li.mockups.map(unmark),
                })),
              }
            : prev,
        );
      } catch (error) {
        handleAxiosError(error);
      }
    },
    [],
  );

  // Đẩy 1 file có bản in lên hệ thống mới (nút trên banner "Đã có bản in") — server tự dùng bản resize nếu có.
  const handlePushFile = useCallback(async (remoteName: string, orderId: string) => {
    try {
      await RepositoryRemote.order.retryDesignPushFile(orderId, remoteName);
      toast.success(`Đang đẩy ${remoteName} lên hệ thống mới (nền)`);
      const mark = (d: ReviewImage): ReviewImage =>
        d.printReady?.remoteName === remoteName
          ? { ...d, printReady: { ...d.printReady, pushing: true, pushFailed: false } }
          : d;
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              lineItems: prev.lineItems.map((li) => ({
                ...li,
                designs: li.designs.map(mark),
                mockups: li.mockups.map(mark),
              })),
            }
          : prev,
      );
    } catch (error) {
      handleAxiosError(error);
    }
  }, []);

  // Merge kết quả đổi base đặt tên hệ thống ngoài (random/tự nhập) vào item hiện tại — server trả thẳng
  // mockups/designs mới (đã update remoteName, reset cờ pushed vì tên đổi = coi như chưa đẩy dưới tên mới).
  const applyRemoteNameResult = (lineItemIdx: number, data: { mockups: ReviewImage[]; designs: ReviewImage[] }) => {
    setOrder((prev) =>
      prev
        ? {
            ...prev,
            lineItems: prev.lineItems.map((li, idx) =>
              idx === lineItemIdx ? { ...li, designs: data.designs, mockups: data.mockups } : li,
            ),
          }
        : prev,
    );
  };

  // Random base mới cho CẢ item (mockup + mọi design đã có bản in) — dùng khi hệ thống ngoài báo trùng/lỗi tên.
  const handleRefreshRemoteName = async () => {
    if (!order || !currentItem) return;
    try {
      const resp = await RepositoryRemote.order.updateRemoteNameBase(order._id, currentItem._id, 'random');
      const data = resp?.data?.data as { remoteNameBase: string; mockups: ReviewImage[]; designs: ReviewImage[] };
      applyRemoteNameResult(itemIndex, data);
      setTouchedAny(true);
      toast.success(`Đã đổi tên hệ thống ngoài — base mới "${data.remoteNameBase}"`);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  // Tự nhập base mới cho CẢ item — mở từ dialog RenameRemoteDialog.
  const handleSubmitRenameRemote = async (value: string) => {
    if (!order || !currentItem) return;
    setRenaming(true);
    try {
      const resp = await RepositoryRemote.order.updateRemoteNameBase(order._id, currentItem._id, 'manual', value);
      const data = resp?.data?.data as { remoteNameBase: string; mockups: ReviewImage[]; designs: ReviewImage[] };
      applyRemoteNameResult(itemIndex, data);
      setTouchedAny(true);
      toast.success(`Đã đổi tên hệ thống ngoài — base mới "${data.remoteNameBase}"`);
      setRenameDialogOpen(false);
    } catch (error) {
      handleAxiosError(error);
    }
    setRenaming(false);
  };

  // Có file đang đẩy (banner "Đang đẩy") -> poll chi tiết đẩy 5s/lần và cập nhật banner tại chỗ,
  // không cần mở dialog hay refetch cả đơn. Dialog chi tiết mở thì tự nó cũng stream về qua onFiles.
  const anyPushing =
    order?.lineItems.some((li) => [...li.designs, ...li.mockups].some((d) => d.printReady?.pushing)) ?? false;

  // Overview đẩy cấp đơn tính từ chính các ảnh đang hiển thị (được patch live khi poll) — dedupe ảnh
  // trùng giữa các item, chỉ đếm file diện đẩy (khớp pushSummary phía BE).
  const pushOverview = useMemo(() => {
    if (!order) return undefined;
    const seen = new Set<string>();
    const s = { total: 0, pushed: 0, uploading: 0, failed: 0 };
    for (const li of order.lineItems) {
      for (const img of pushableFiles(li)) {
        const key = String(img._id ?? `${li._id}:${img.label}`);
        if (!seen.has(key)) {
          seen.add(key);
          s.total += 1;
          if (img.printReady?.pushing) {
            s.uploading += 1;
          } else if (img.printReady?.pushed) {
            s.pushed += 1;
          } else if (img.printReady?.pushFailed) {
            s.failed += 1;
          }
        }
      }
    }

    return s;
  }, [order]);

  useEffect(() => {
    if (!anyPushing || !order?._id) return;
    const orderId = order._id;
    const timer = setInterval(async () => {
      try {
        const resp = await RepositoryRemote.order.getDesignPushes(orderId);
        const files = (resp?.data?.data?.files ?? []) as DesignPushFile[];
        applyPushFiles(files);
      } catch {
        // poll nền — lỗi tạm thời thì lần sau thử lại
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [anyPushing, order?._id, applyPushFiles]);

  const fetchOrder = useCallback(
    async (orderId: string) => {
      setLoading(true);
      try {
        const resp = await RepositoryRemote.order.getOrderReview(orderId);
        const data = resp?.data?.data as OrderReviewView;
        setOrder(data);
        setOrderMetaById((prev) => ({ ...prev, [orderId]: { code: data.code, reviewStatus: data.reviewStatus } }));
        const firstPending = data.lineItems.findIndex(
          (li) => !li.reviewStatus || li.reviewStatus === OrderReviewStatus.Pending,
        );
        setItemIndex(firstPending >= 0 ? firstPending : 0);

        // Đồng bộ NGAY trạng thái đẩy per-file lúc mở đơn (không chờ mở dialog chi tiết): file đang Uploading
        // hiện banner "Đang đẩy" từ giây đầu, đồng thời kích poll 5s nếu có file đang chạy.
        try {
          const pushResp = await RepositoryRemote.order.getDesignPushes(orderId);
          const files = (pushResp?.data?.data?.files ?? []) as DesignPushFile[];
          if (files.length > 0) applyPushFiles(files);
        } catch {
          // không chặn màn soát nếu API chi tiết đẩy lỗi
        }
      } catch (error) {
        handleAxiosError(error);
        setOrder(null);
      }
      setLoading(false);
    },
    [applyPushFiles],
  );

  useEffect(() => {
    if (!open) return;
    setQueueIndex(0);
    setTouchedAny(false);
    setOrderMetaById({});
  }, [open]);

  useEffect(() => {
    if (!open || !orderIds[queueIndex]) return;
    setNote('');
    fetchOrder(orderIds[queueIndex]);
  }, [open, queueIndex, orderIds, fetchOrder]);

  const currentItem: ReviewLineItemView | undefined = order?.lineItems[itemIndex];

  useEffect(() => {
    setNote(currentItem?.reviewNote || '');
  }, [currentItem?._id]);

  const goNextOrder = useCallback(() => {
    if (queueIndex + 1 < total) {
      setQueueIndex((q) => q + 1);
    } else {
      if (touchedAny) onDone();
      onClose();
    }
  }, [queueIndex, total, touchedAny, onDone, onClose]);

  const handleReview = async (reviewStatus: OrderReviewStatus) => {
    if (!order || !currentItem) return;
    setSubmitting(reviewStatus);
    try {
      const resp = await RepositoryRemote.order.reviewLineItem(order._id, currentItem._id, {
        reviewStatus,
        note: note.trim() || undefined,
      });
      const data = resp?.data?.data as {
        orderReviewStatus: OrderReviewStatus;
        isFullyApproved: boolean;
        finalized: boolean;
        finalizeError?: string;
        designPushQueued?: boolean;
      };
      setTouchedAny(true);

      // cập nhật local
      const items = order.lineItems.map((li, idx) =>
        idx === itemIndex ? { ...li, reviewStatus, reviewNote: note.trim() } : li,
      );
      setOrder({ ...order, reviewStatus: data.orderReviewStatus, lineItems: items });
      setOrderMetaById((prev) => ({
        ...prev,
        [order._id]: { ...prev[order._id], reviewStatus: data.orderReviewStatus },
      }));

      const nextPending = items.findIndex(
        (li, idx) => idx !== itemIndex && (!li.reviewStatus || li.reviewStatus === OrderReviewStatus.Pending),
      );

      if (nextPending >= 0) {
        setItemIndex(nextPending);
        setNote('');
      } else {
        // đơn đã soát hết item
        if (data.designPushQueued) {
          toast.success(`Đơn ${order.code}: đã duyệt Đi đơn — đang đẩy design lên hệ thống mới (chạy nền, upload chậm)`);
        } else if (data.finalized) {
          toast.success(`Đơn ${order.code}: đã đi đơn → In production`);
        } else if (data.isFullyApproved && data.finalizeError) {
          toast.error(`Đơn ${order.code}: duyệt OK nhưng đẩy in lỗi — ${data.finalizeError}`);
        } else {
          toast.success(`Đơn ${order.code}: đã soát xong (${REVIEW_META[data.orderReviewStatus]?.label})`);
        }
        goNextOrder();
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setSubmitting(null);
  };

  const startResize = async (design: ReviewImage, stretch: boolean, mockupIndex?: number) => {
    if (!order || !currentItem) return;
    const key = `${design.label}:${stretch}`;
    if (resizingKeys.has(key)) return;
    setResizingKeys((keys) => new Set(keys).add(key));
    try {
      const resp = await RepositoryRemote.order.resizeDesign(
        order._id,
        currentItem._id,
        design.label,
        stretch,
        mockupIndex,
      );
      const data = resp?.data?.data as Omit<ResizeResult, 'side' | 'stretch' | 'mockupIndex'>;
      setResizeQueue((queue) => [...queue, { side: design.label, stretch, mockupIndex, ...data }]);
    } catch (error) {
      handleAxiosError(error);
    }
    setResizingKeys((keys) => {
      const next = new Set(keys);
      next.delete(key);
      return next;
    });
  };

  // Tải PNG in (zip) của candidate từ temp server — file này là bytes gốc 300 DPI, không đi qua CDN.
  const handleDownloadCandidate = async () => {
    if (!resizeResult?.candidate?.tempId) return;
    setDownloading(true);
    try {
      const resp = await RepositoryRemote.order.downloadResizeCandidate(resizeResult.candidate.tempId);
      const url = window.URL.createObjectURL(resp.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = resizeResult.candidate.fileName.replace(/\.png$/i, '') + '.zip';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      handleAxiosError(error);
    }
    setDownloading(false);
  };

  // push=true ("Thay thế + Đẩy"): server thay thế xong tự đẩy luôn file lên hệ thống ngoài (nền, force ghi đè).
  const handleReplace = async (push = false) => {
    if (!order || !currentItem || !resizeResult?.candidate?.tempId) return;
    setReplacing(true);
    try {
      const resp = await RepositoryRemote.order.replaceDesign(
        order._id,
        currentItem._id,
        resizeResult.side,
        resizeResult.candidate.tempId,
        resizeResult.mockupIndex,
        push,
      );
      const rawImg = resp?.data?.data as ReviewImage;
      // "Thay thế + Đẩy": đánh dấu pushing ngay để banner chuyển "Đang đẩy" (poll sẽ cập nhật khi xong).
      const newImg =
        push && rawImg?.printReady ? { ...rawImg, printReady: { ...rawImg.printReady, pushing: true } } : rawImg;
      const isMockup = resizeResult.side === 'Mockup';
      const mkIdx = resizeResult.mockupIndex ?? 0;
      const items = order.lineItems.map((li, idx) =>
        idx === itemIndex
          ? {
              ...li,
              designs: isMockup
                ? li.designs
                : li.designs.map((d) => (d.label === resizeResult.side ? { ...newImg, label: resizeResult.side } : d)),
              mockups: isMockup ? li.mockups.map((m, i) => (i === mkIdx ? { ...newImg, label: 'Mockup' } : m)) : li.mockups,
            }
          : li,
      );
      setOrder({ ...order, lineItems: items });
      setTouchedAny(true);
      toast.success(
        `Đã lưu bản in ${resizeResult.side} trên server${newImg.printReady?.remoteName ? ` (${newImg.printReady.remoteName})` : ''}${push ? ' — đang đẩy lên hệ thống mới (nền)' : ''}`,
      );
      setResizeQueue((queue) => queue.slice(1)); // hiện kết quả resize kế tiếp trong hàng đợi (nếu có)

      // "Thay thế + Đẩy": mở luôn dialog chi tiết đẩy để thấy file đang up (tự refresh 5s) — trừ khi còn
      // kết quả resize khác đang chờ trong hàng đợi (xử lý hết resize trước rồi tự mở sau cũng được qua chip).
      if (push) {
        setPushDetailOpen(true);
      }
    } catch (error) {
      handleAxiosError(error);
    }
    setReplacing(false);
  };

  const designs = currentItem?.designs ?? [];
  const mockups = currentItem?.mockups ?? [];
  const primaryMockup = mockups[0];

  // số cột: 1 (mockup) + số design (>=1 để giữ layout)
  const designCols = Math.max(designs.length, 1);
  const mediaColumns = useMemo(
    () => `minmax(0,1fr) repeat(${designCols}, minmax(0,1fr))`,
    [designCols],
  );

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] flex flex-col bg-ink-primary/70 backdrop-blur-sm">
      <div className="flex min-h-0 flex-1 flex-col bg-surface-base">
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-surface-border px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-brand text-[13px] font-bold text-white shadow-glow">
              {queueIndex + 1}
            </span>
            <div className="leading-tight">
              <p className="text-[14px] font-bold text-ink-primary">Soát đơn</p>
              <p className="text-[11px] font-medium text-ink-tertiary">
                {total > 1 ? `Đơn ${queueIndex + 1}/${total} — đã chọn ${total} đơn` : `Đơn ${queueIndex + 1}/${total}`}
              </p>
            </div>
          </div>

          {order && (
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-surface-subtle px-2 py-1 font-mono text-[12px] font-semibold text-ink-primary">
                {order.code}
              </span>
              <span className="text-[11px] text-ink-tertiary">{order.status}</span>
              {/* Chip tổng hợp đẩy — tính LIVE từ trạng thái từng file (không dùng snapshot designPushStatus
                  vốn có thể lệch). Bấm mở dialog chi tiết từng file + raw response. */}
              {(() => {
                const s = pushOverview;
                const notPushed = s ? s.total - s.pushed - s.uploading - s.failed : 0;
                const cls =
                  !s || s.total === 0
                    ? 'border-surface-border bg-surface-subtle text-ink-secondary'
                    : s.uploading > 0
                      ? 'border-amber-500/30 bg-amber-500/12 text-amber-600'
                      : s.failed > 0
                        ? 'border-rose-500/30 bg-rose-500/12 text-rose-600'
                        : s.pushed >= s.total
                          ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-600'
                          : 'border-sky-500/30 bg-sky-500/12 text-sky-600';
                const label =
                  !s || s.total === 0
                    ? 'Trạng thái đẩy design'
                    : s.uploading > 0
                      ? `Đang đẩy ${s.pushed}/${s.total}…`
                      : s.failed > 0
                        ? `⚠ Đẩy lỗi ${s.failed}/${s.total}`
                        : s.pushed >= s.total
                          ? `✓ Đã đẩy ${s.total}/${s.total}`
                          : `Đã đẩy ${s.pushed}/${s.total}`;

                return (
                  <>
                    <button
                      type="button"
                      onClick={() => setPushDetailOpen(true)}
                      title={
                        order.designPushError || order.designPushProgress || 'Bấm xem chi tiết từng file + raw response'
                      }
                      className={cn(
                        'cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-bold transition-opacity hover:opacity-80',
                        cls,
                      )}
                    >
                      {label}
                    </button>
                    {s && s.total > 0 && (
                      <span className="hidden items-center gap-1.5 text-[11px] font-semibold md:flex">
                        <span className="text-emerald-600">✓ {s.pushed}</span>
                        {s.uploading > 0 && <span className="text-amber-600">⏳ {s.uploading}</span>}
                        {s.failed > 0 && <span className="text-rose-600">✗ {s.failed}</span>}
                        {notPushed > 0 && <span className="text-ink-tertiary">○ {notPushed} chưa đẩy</span>}
                      </span>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            {total > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setQueueIndex((q) => Math.max(0, q - 1))}
                  disabled={queueIndex === 0}
                  title="Đơn trước"
                  className="flex h-8 items-center gap-0.5 rounded-lg border border-surface-border bg-surface-base px-2 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-40"
                >
                  <ChevronLeft size={15} />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => setQueueIndex((q) => Math.min(total - 1, q + 1))}
                  disabled={queueIndex >= total - 1}
                  title="Đơn sau"
                  className="flex h-8 items-center gap-0.5 rounded-lg border border-surface-border bg-surface-base px-2 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-40"
                >
                  Sau
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => (touchedAny ? (onDone(), onClose()) : onClose())}
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Strip điều hướng đa đơn: bấm pill nhảy thẳng tới đơn bất kỳ; màu = kết quả soát đã biết của đơn đó. */}
        {total > 1 && (
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-surface-border bg-surface-subtle/60 px-4 py-1.5">
            <span className="shrink-0 text-[11px] font-semibold text-ink-tertiary">{total} đơn:</span>
            {orderIds.map((id, i) => {
              const meta = orderMetaById[id];
              const rs = meta?.reviewStatus;
              const statusCls =
                rs === OrderReviewStatus.Approved
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600'
                  : rs === OrderReviewStatus.WaitingDesign
                    ? 'border-amber-500/40 bg-amber-500/12 text-amber-600'
                    : rs === OrderReviewStatus.ManualFix
                      ? 'border-rose-500/40 bg-rose-500/12 text-rose-600'
                      : rs === OrderReviewStatus.Partial
                        ? 'border-sky-500/40 bg-sky-500/12 text-sky-600'
                        : 'border-surface-border bg-surface-base text-ink-secondary';
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setQueueIndex(i)}
                  title={meta?.code ? `${meta.code}${rs ? ` — ${REVIEW_META[rs]?.label ?? rs}` : ''}` : `Đơn thứ ${i + 1}`}
                  className={cn(
                    'shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold transition-colors hover:opacity-80',
                    statusCls,
                    i === queueIndex && 'ring-2 ring-primary-500/60',
                  )}
                >
                  {i + 1}
                  {meta?.code ? ` · ${meta.code}` : ''}
                </button>
              );
            })}
          </div>
        )}

        {/* Item chips (các item cùng đơn) */}
        {order && order.lineItems.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-surface-border bg-surface-subtle/40 px-4 py-2">
            <span className="text-[11px] font-semibold text-ink-tertiary">
              {order.lineItems.length} item cùng đơn:
            </span>
            {order.lineItems.map((li, idx) => {
              const meta = REVIEW_META[li.reviewStatus || OrderReviewStatus.Pending];
              // Chỉ số đẩy của RIÊNG item này: pushed/total file diện đẩy — thấy ngay item nào chưa đẩy đủ.
              const files = pushableFiles(li);
              const pushedCount = files.filter((f) => f.printReady?.pushed).length;
              const failedCount = files.filter((f) => f.printReady?.pushFailed).length;
              const pushingAny = files.some((f) => f.printReady?.pushing);
              const pushCls = pushingAny
                ? 'animate-pulse bg-amber-500/15 text-amber-600'
                : failedCount > 0
                  ? 'bg-rose-500/15 text-rose-600'
                  : files.length > 0 && pushedCount >= files.length
                    ? 'bg-emerald-500/15 text-emerald-600'
                    : 'bg-surface-subtle text-ink-tertiary';

              return (
                <button
                  key={li._id}
                  type="button"
                  onClick={() => {
                    setItemIndex(idx);
                    setNote(li.reviewNote || '');
                  }}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[12px] font-medium transition-colors',
                    idx === itemIndex
                      ? 'border-primary-500 bg-primary-500/10 text-ink-primary'
                      : 'border-surface-border bg-surface-raised text-ink-secondary hover:border-primary-500/40',
                  )}
                >
                  <span className={cn('h-2 w-2 rounded-full', meta?.dot)} />#{idx + 1}
                  <span className="max-w-[140px] truncate text-ink-tertiary">{li.variantLabel}</span>
                  {files.length > 0 && (
                    <span
                      title={`Đẩy hệ thống ngoài: ${pushedCount}/${files.length} file${failedCount > 0 ? ` · ${failedCount} lỗi` : ''}${pushingAny ? ' · đang đẩy…' : ''}`}
                      className={cn('rounded px-1 py-px text-[10px] font-bold leading-none', pushCls)}
                    >
                      ↑{pushedCount}/{files.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-hidden p-4">
          {loading ? (
            <div className="flex h-full items-center justify-center text-ink-tertiary">
              <Loader2 className="animate-spin" size={28} />
            </div>
          ) : !currentItem ? (
            <div className="flex h-full items-center justify-center text-ink-tertiary">Không có dữ liệu đơn</div>
          ) : (
            <div className="flex h-full min-h-0 flex-col gap-3">
              {/* Item meta line */}
              <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                <span className="font-semibold text-ink-primary">
                  Item {itemIndex + 1}/{order?.lineItems.length}
                </span>
                <span className="text-ink-secondary">{currentItem.productTitle}</span>
                <span className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-ink-secondary">
                  {currentItem.variantSku || currentItem.variantLabel}
                </span>
                <span className="text-ink-tertiary">SL: {currentItem.quantity}</span>
                {currentItem.printSide && <span className="text-ink-tertiary">· {currentItem.printSide}</span>}
                {currentItem.printType && <span className="text-ink-tertiary">· {currentItem.printType}</span>}
              </div>

              {/* Media grid: mockup + designs */}
              <div
                className="grid min-h-0 flex-1 gap-3"
                style={{ gridTemplateColumns: mediaColumns }}
              >
                {/* Mockup column */}
                <div className="flex min-h-0 flex-col">
                  {primaryMockup ? (
                    <MediaPanel
                      img={primaryMockup}
                      title="Mockup"
                      showNotPushed
                      onCancelPush={() => {
                        const rn = primaryMockup.printReady?.remoteName;
                        if (rn && order) void handleCancelPush(rn, order._id);
                      }}
                      onPushFile={() => {
                        const rn = primaryMockup.printReady?.remoteName;
                        if (rn && order) void handlePushFile(rn, order._id);
                      }}
                      onRefreshName={() => void handleRefreshRemoteName()}
                      onEditName={() => setRenameDialogOpen(true)}
                      action={
                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            disabled={resizingKeys.has('Mockup:false')}
                            onClick={() => startResize(primaryMockup, false, 0)}
                            title="Resize mockup theo khổ (≤20cm × ≤20cm · 200 DPI), KHÔNG cắt viền"
                            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-surface-border bg-surface-base px-2 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
                          >
                            {resizingKeys.has('Mockup:false') ? (
                              <Loader2 className="animate-spin" size={14} />
                            ) : (
                              <Maximize2 size={14} />
                            )}
                            Resize
                          </button>
                          <button
                            type="button"
                            disabled={resizingKeys.has('Mockup:true')}
                            onClick={() => startResize(primaryMockup, true, 0)}
                            title="Resize + căng mockup sát viền (cắt viền thừa, ≤20cm × ≤20cm · 200 DPI)"
                            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary-500/30 bg-primary-500/10 px-2 text-[12px] font-semibold text-primary-600 transition-colors hover:bg-primary-500/20 disabled:opacity-50"
                          >
                            {resizingKeys.has('Mockup:true') ? (
                              <Loader2 className="animate-spin" size={14} />
                            ) : (
                              <Wand2 size={14} />
                            )}
                            Resize + căng
                          </button>
                        </div>
                      }
                    />
                  ) : (
                    <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-dashed border-surface-border text-[12px] text-ink-tertiary">
                      Không có mockup
                    </div>
                  )}
                  {mockups.length > 1 && (
                    <div className="mt-2 flex gap-1.5">
                      {mockups.slice(1).map((m) => (
                        <ImagePeek
                          key={m._id}
                          src={m.thumbUrl || m.previewUrl || m.url}
                          previewSrc={m.previewUrl || m.url}
                          href={m.openUrl || m.url}
                          alt="mockup"
                          size={48}
                          peekWidth={360}
                          className="rounded-md border border-surface-border"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Design columns */}
                {designs.length > 0 ? (
                  designs.map((d) => (
                    <MediaPanel
                      key={d._id || d.label}
                      img={d}
                      title={`Design · ${d.label}`}
                      showNotPushed
                      badge={<DesignSourceBadge isPrintReady={d.isPrintReady} />}
                      onCancelPush={() => {
                        const rn = d.printReady?.remoteName;
                        if (rn && order) void handleCancelPush(rn, order._id);
                      }}
                      onPushFile={() => {
                        const rn = d.printReady?.remoteName;
                        if (rn && order) void handlePushFile(rn, order._id);
                      }}
                      onRefreshName={() => void handleRefreshRemoteName()}
                      onEditName={() => setRenameDialogOpen(true)}
                      action={
                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            disabled={resizingKeys.has(`${d.label}:false`)}
                            onClick={() => startResize(d, false)}
                            title="Resize theo khổ in (≤37.99cm × ≤57cm), KHÔNG cắt viền"
                            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-surface-border bg-surface-base px-2 text-[12px] font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50"
                          >
                            {resizingKeys.has(`${d.label}:false`) ? (
                              <Loader2 className="animate-spin" size={14} />
                            ) : (
                              <Maximize2 size={14} />
                            )}
                            Resize
                          </button>
                          <button
                            type="button"
                            disabled={resizingKeys.has(`${d.label}:true`)}
                            onClick={() => startResize(d, true)}
                            title="Resize + căng ảnh sát viền (cắt viền thừa, ≤37.99cm × ≤57cm)"
                            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary-500/30 bg-primary-500/10 px-2 text-[12px] font-semibold text-primary-600 transition-colors hover:bg-primary-500/20 disabled:opacity-50"
                          >
                            {resizingKeys.has(`${d.label}:true`) ? (
                              <Loader2 className="animate-spin" size={14} />
                            ) : (
                              <Wand2 size={14} />
                            )}
                            Resize + căng
                          </button>
                        </div>
                      }
                    />
                  ))
                ) : (
                  <div className="flex min-h-0 items-center justify-center rounded-xl border border-dashed border-surface-border text-[12px] text-ink-tertiary">
                    Không có design
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer action bar */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-surface-border bg-surface-raised px-4 py-3">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Lý do (tùy chọn) — cho Chờ des / Cần sửa tay…"
            className="h-10 min-w-[200px] flex-1 rounded-lg border border-surface-border bg-surface-base px-3 text-[13px] text-ink-primary outline-none transition-colors focus:border-primary-500"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!!submitting || !currentItem}
              onClick={() => handleReview(OrderReviewStatus.ManualFix)}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 text-[13px] font-semibold text-rose-600 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
            >
              {submitting === OrderReviewStatus.ManualFix ? (
                <Loader2 className="animate-spin" size={15} />
              ) : (
                <PenTool size={15} />
              )}
              Cần sửa tay
            </button>
            <button
              type="button"
              disabled={!!submitting || !currentItem}
              onClick={() => handleReview(OrderReviewStatus.WaitingDesign)}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 text-[13px] font-semibold text-amber-600 transition-colors hover:bg-amber-500/20 disabled:opacity-50"
            >
              {submitting === OrderReviewStatus.WaitingDesign ? (
                <Loader2 className="animate-spin" size={15} />
              ) : (
                <Clock size={15} />
              )}
              Chờ des
            </button>
            <button
              type="button"
              disabled={!!submitting || !currentItem}
              onClick={() => handleReview(OrderReviewStatus.Approved)}
              className="flex h-10 items-center gap-1.5 rounded-lg bg-gradient-brand px-4 text-[13px] font-bold text-white shadow-glow transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {submitting === OrderReviewStatus.Approved ? (
                <Loader2 className="animate-spin" size={15} />
              ) : (
                <Check size={15} />
              )}
              Đi đơn
            </button>
          </div>
        </div>
      </div>

      {resizeResult && (
        <ResizeCompareDialog
          data={resizeResult}
          replacing={replacing}
          downloading={downloading}
          onCancel={() => setResizeQueue((queue) => queue.slice(1))}
          onReplace={() => void handleReplace(false)}
          onReplacePush={() => void handleReplace(true)}
          onDownload={handleDownloadCandidate}
        />
      )}

      {pushDetailOpen && order && (
        <DesignPushDialog orderId={order._id} onClose={() => setPushDetailOpen(false)} onFiles={applyPushFiles} />
      )}

      {renameDialogOpen && (
        <RenameRemoteDialog saving={renaming} onClose={() => setRenameDialogOpen(false)} onSubmit={handleSubmitRenameRemote} />
      )}
    </div>,
    document.body,
  );
}

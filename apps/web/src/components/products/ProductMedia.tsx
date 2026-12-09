import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ResImage } from 'shared';
import { ChevronLeft, ChevronRight, Maximize2 } from '@/components/icons';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

interface ProductMediaProps {
  media: ResImage[];
  alt: string;
  productionTime?: string;
  shippingTime?: string;
  /** Màu đang chọn (đồng bộ 2 chiều với selector bên phải). */
  selectedColor?: string;
  /** Bấm 1 ảnh có gắn màu → chọn màu đó ở selector bên phải. */
  onSelectColor?: (color: string) => void;
}

// Hover ảnh chính → phóng to ngay trong khung, tâm phóng theo vị trí con trỏ.
const ZOOM = 2.5;
const SWIPE_MIN = 40;

const pad = (n: number) => String(n).padStart(2, '0');
const srcOf = (m?: ResImage) => m?.url || m?.previewUrl || m?.thumbUrl;

// Cuộn dải thumbnail để ảnh đang chọn luôn nằm trong khung (không cuộn cả trang như scrollIntoView).
function keepInView(container: HTMLElement | null, index: number) {
  const el = container?.children[index] as HTMLElement | undefined;
  if (!container || !el) return;
  const vertical = container.scrollHeight > container.clientHeight;
  if (vertical) {
    const top = el.offsetTop - container.offsetTop;
    if (top < container.scrollTop) container.scrollTo({ top, behavior: 'smooth' });
    else if (top + el.offsetHeight > container.scrollTop + container.clientHeight)
      container.scrollTo({ top: top + el.offsetHeight - container.clientHeight, behavior: 'smooth' });
  } else {
    const left = el.offsetLeft - container.offsetLeft;
    if (left < container.scrollLeft) container.scrollTo({ left, behavior: 'smooth' });
    else if (left + el.offsetWidth > container.scrollLeft + container.clientWidth)
      container.scrollTo({ left: left + el.offsetWidth - container.clientWidth, behavior: 'smooth' });
  }
}

const ProductMedia: React.FC<ProductMediaProps> = ({
  media,
  alt,
  productionTime,
  shippingTime,
  selectedColor,
  onSelectColor,
}) => {
  const { t } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 }); // % trong khung ảnh
  const [lightbox, setLightbox] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const lbRailRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  // Luôn hiển thị TẤT CẢ ảnh (thumbnail để thấy tổng số ảnh); không lọc theo màu.
  const view = useMemo(() => media || [], [media]);
  const total = view.length;

  // Chọn ảnh index i + đồng bộ màu sang selector bên phải (nếu ảnh có gắn màu).
  const selectIndex = (i: number) => {
    setCurrentIndex(i);
    const color = view[i]?.color;
    if (color && onSelectColor) onSelectColor(color);
  };

  const go = (dir: number) => {
    if (total > 1) selectIndex((currentIndex + dir + total) % total);
  };

  // Chọn màu ở selector bên phải → nhảy tới ảnh đầu tiên của màu đó (nếu ảnh hiện tại chưa đúng màu).
  useEffect(() => {
    if (!selectedColor) return;
    const key = selectedColor.toLowerCase();
    const cur = view[currentIndex];
    if (cur && (cur.color || '').toLowerCase() === key) return;
    const idx = view.findIndex((m) => (m.color || '').toLowerCase() === key);
    if (idx >= 0) setCurrentIndex(idx);
  }, [selectedColor]);

  // Preload sẵn ảnh gốc của TẤT CẢ ảnh → đổi màu/đổi ảnh lấy từ cache, không phải chờ tải.
  useEffect(() => {
    view.forEach((m) => {
      if (m.url) {
        const img = new Image();
        img.src = m.url;
      }
    });
  }, [view]);

  useEffect(() => {
    keepInView(railRef.current, currentIndex);
    keepInView(lbRailRef.current, currentIndex);
  }, [currentIndex, lightbox]);

  const current = view[currentIndex];
  const mainSrc = srcOf(current);
  // Ảnh nhẹ (thumb/preview) hiển thị NGAY dưới ảnh gốc trong lúc ảnh gốc decode → không bị trống.
  const placeholderSrc = current?.thumbUrl || current?.previewUrl;

  const handleMove = (e: React.MouseEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setOrigin({ x: Math.max(0, Math.min(x, 100)), y: Math.max(0, Math.min(y, 100)) });
    setZoom(true);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) >= SWIPE_MIN) go(dx < 0 ? 1 : -1);
  };

  const controls = (dark = false) =>
    total > 1 && (
      <div
        className={`flex items-center gap-1 rounded-full p-1 text-[12px] font-medium tabular-nums shadow-pop backdrop-blur-md ${
          dark ? 'bg-white/10 text-white' : 'bg-surface-raised/85 text-ink-primary'
        }`}
      >
        <button
          type="button"
          aria-label={t('product.media.previous')}
          onClick={(e) => {
            e.stopPropagation();
            go(-1);
          }}
          className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${
            dark ? 'hover:bg-white/15' : 'hover:bg-black/[0.06] dark:hover:bg-white/10'
          }`}
        >
          <ChevronLeft size={16} />
        </button>
        <span className="min-w-[56px] text-center">
          {pad(currentIndex + 1)}
          <span className={dark ? 'text-white/50' : 'text-ink-tertiary'}> / {pad(total)}</span>
        </span>
        <button
          type="button"
          aria-label={t('product.media.next')}
          onClick={(e) => {
            e.stopPropagation();
            go(1);
          }}
          className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${
            dark ? 'hover:bg-white/15' : 'hover:bg-black/[0.06] dark:hover:bg-white/10'
          }`}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    );

  const thumb = (image: ResImage, index: number, size: string) => {
    const active = currentIndex === index;

    return (
      <button
        type="button"
        key={index}
        aria-label={`${t('product.media.image', { index: index + 1 })}${image.color ? ` · ${image.color}` : ''}`}
        aria-current={active}
        onClick={() => selectIndex(index)}
        className={`relative shrink-0 overflow-hidden rounded-[12px] bg-surface-raised p-1 transition-all duration-200 ${size} ${
          active
            ? 'opacity-100 ring-2 ring-primary-500 dark:ring-primary-400'
            : 'opacity-55 ring-1 ring-black/[0.06] hover:opacity-100 dark:ring-white/[0.1]'
        }`}
      >
        <img src={image.thumbUrl || image.previewUrl} alt="" className="h-full w-full rounded-[8px] object-contain" />
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[72px_minmax(0,1fr)] lg:gap-4">
      {/* Khung ảnh chính (cột phải trên desktop) */}
      <div className="relative lg:col-start-2 lg:row-start-1">
        <div
          ref={stageRef}
          role="button"
          tabIndex={0}
          aria-label={t('product.media.open')}
          className="relative aspect-square w-full cursor-zoom-in overflow-hidden rounded-[24px] bg-white shadow-[0_18px_40px_-24px_rgba(0,40,100,0.25)] outline-none ring-1 ring-black/[0.05] focus-visible:ring-4 focus-visible:ring-primary-500/30 dark:ring-white/[0.08]"
          onMouseMove={handleMove}
          onMouseLeave={() => setZoom(false)}
          onClick={() => setLightbox(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setLightbox(true);
            handleKey(e);
          }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {/* Lớp ảnh phóng to cùng nhau (placeholder + ảnh gốc) để mép không lộ ảnh mờ bên dưới */}
          <div
            className="absolute inset-0 transition-transform duration-200 ease-out"
            style={{
              transform: zoom ? `scale(${ZOOM})` : 'scale(1)',
              transformOrigin: `${origin.x}% ${origin.y}%`,
            }}
          >
            {placeholderSrc && placeholderSrc !== mainSrc && (
              <img
                src={placeholderSrc}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full object-contain p-4 blur-[2px]"
              />
            )}
            <img
              key={mainSrc}
              src={mainSrc}
              alt={`${alt} ${currentIndex + 1}`}
              loading="eager"
              decoding="async"
              className="absolute inset-0 h-full w-full object-contain p-4 duration-300 animate-in fade-in-0"
            />
          </div>

          {/* Thanh tiến trình mảnh ở đáy */}
          {total > 1 && (
            <div className="pointer-events-none absolute inset-x-6 bottom-0 h-[3px] overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10">
              <div
                className="h-full rounded-full bg-primary-500 transition-[width] duration-300 dark:bg-primary-400"
                style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
              />
            </div>
          )}
        </div>

        {/* Lớp nổi: ẩn khi đang phóng to để không che chi tiết */}
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${zoom ? 'opacity-0' : 'opacity-100'}`}
        >
          <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
            {current?.color && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-raised/85 px-3 py-1 text-[12px] font-medium text-ink-primary shadow-pop backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
                {current.color}
              </span>
            )}
            {productionTime && (
              <span className="rounded-full bg-primary-600 px-3 py-1 text-[12px] font-medium text-white">
                {t('product.media.productionDays', { days: productionTime })}
              </span>
            )}
            {shippingTime && (
              <span className="rounded-full bg-[#34C759] px-3 py-1 text-[12px] font-medium text-white">
                {t('product.media.shippingDays', { days: shippingTime })}
              </span>
            )}
          </div>

          <button
            type="button"
            aria-label={t('product.media.fullScreen')}
            onClick={() => setLightbox(true)}
            className="pointer-events-auto absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-surface-raised/85 text-ink-secondary shadow-pop backdrop-blur-md transition-colors hover:text-ink-primary"
          >
            <Maximize2 size={16} />
          </button>

          <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2">{controls()}</div>
        </div>
      </div>

      {/* Dải thumbnail: cột dọc bên trái (desktop), hàng ngang vuốt được (mobile) */}
      {total > 1 && (
        <div className="lg:relative lg:col-start-1 lg:row-start-1">
          <div
            ref={railRef}
            className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 py-1 scrollbar-none lg:absolute lg:inset-0 lg:snap-y lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden"
          >
            {view.map((image, index) => thumb(image, index, 'h-16 w-16 snap-start lg:h-[64px] lg:w-[64px]'))}
          </div>
        </div>
      )}

      {/* Xem lớn */}
      <Dialog open={lightbox} onOpenChange={setLightbox}>
        <DialogContent
          className="flex max-h-[94vh] w-[min(94vw,1080px)] max-w-none flex-col gap-4 bg-[#111113] p-4 text-white sm:p-6"
          onKeyDown={handleKey}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogTitle className="pr-10 text-[15px] font-medium text-white/80">
            {alt}
            {current?.color && <span className="text-white/45"> · {current.color}</span>}
          </DialogTitle>
          <div className="relative min-h-0 flex-1" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <img
              key={`lb-${mainSrc}`}
              src={mainSrc}
              alt={`${alt} ${currentIndex + 1}`}
              className="mx-auto max-h-[68vh] w-full rounded-[16px] object-contain duration-300 animate-in fade-in-0"
            />
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2">{controls(true)}</div>
          </div>
          {total > 1 && (
            <div
              ref={lbRailRef}
              className="flex justify-start gap-2 overflow-x-auto p-1 scrollbar-none sm:justify-center"
            >
              {view.map((image, index) => thumb(image, index, 'h-14 w-14'))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProductMedia;

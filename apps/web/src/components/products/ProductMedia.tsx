import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from '@/components/icons';

import type { ResImage } from 'shared';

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

const ZOOM = 2.5;
const LENS = 190; // px trên ảnh hiển thị

const ProductMedia: React.FC<ProductMediaProps> = ({
  media,
  alt,
  productionTime,
  shippingTime,
  selectedColor,
  onSelectColor,
}) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [zoom, setZoom] = useState(false);
  const [lens, setLens] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  // Luôn hiển thị TẤT CẢ ảnh (thumbnail để thấy tổng số ảnh); không lọc theo màu.
  const view = useMemo(() => media || [], [media]);

  // Chọn ảnh index i + đồng bộ màu sang selector bên phải (nếu ảnh có gắn màu).
  const selectIndex = (i: number) => {
    setCurrentIndex(i);
    const color = view[i]?.color;
    if (color && onSelectColor) onSelectColor(color);
  };

  // Chọn màu ở selector bên phải → nhảy tới ảnh đầu tiên của màu đó (nếu ảnh hiện tại chưa đúng màu).
  useEffect(() => {
    if (!selectedColor) return;
    const key = selectedColor.toLowerCase();
    const cur = view[currentIndex];
    if (cur && (cur.color || '').toLowerCase() === key) return;
    const idx = view.findIndex((m) => (m.color || '').toLowerCase() === key);
    if (idx >= 0) setCurrentIndex(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const current = view[currentIndex];
  // Ảnh chính + zoom dùng ảnh gốc (url) cho nét; fallback previewUrl/thumbUrl nếu thiếu.
  const mainSrc = current?.url || current?.previewUrl || current?.thumbUrl;
  const zoomSrc = current?.url || current?.previewUrl || current?.thumbUrl;
  // Ảnh nhẹ (thumb/preview) hiển thị NGAY dưới ảnh gốc trong lúc ảnh gốc decode → không bị trống.
  const placeholderSrc = current?.thumbUrl || current?.previewUrl;

  const go = (dir: number) => selectIndex((currentIndex + dir + view.length) % view.length);

  const handleMove = (e: React.MouseEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width < LENS || rect.height < LENS) {
      setZoom(false);
      return;
    }
    let x = e.clientX - rect.left - LENS / 2;
    let y = e.clientY - rect.top - LENS / 2;
    x = Math.max(0, Math.min(x, rect.width - LENS));
    y = Math.max(0, Math.min(y, rect.height - LENS));
    setLens({ x, y, w: rect.width, h: rect.height });
    setZoom(true);
  };

  return (
    <div className="relative flex flex-col gap-3">
      {/* Main image */}
      <div className="relative">
        <div
          ref={stageRef}
          className="relative w-full overflow-hidden rounded-[16px] bg-surface-subtle pb-[100%]"
          onMouseMove={handleMove}
          onMouseLeave={() => setZoom(false)}
        >
          {/* Placeholder nhẹ, mờ nhẹ — hiện ngay trong lúc ảnh gốc tải/decode */}
          {placeholderSrc && placeholderSrc !== mainSrc && (
            <img
              src={placeholderSrc}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full object-contain p-3 blur-[2px]"
            />
          )}
          <img
            key={mainSrc}
            src={mainSrc}
            alt={`${alt} ${currentIndex + 1}`}
            loading="eager"
            decoding="async"
            className="absolute inset-0 h-full w-full object-contain p-3"
          />
          {/* Lens */}
          {zoom && (
            <div
              className="pointer-events-none absolute rounded-sm border-2 border-primary-500/60 bg-primary-500/15"
              style={{ left: lens.x, top: lens.y, width: LENS, height: LENS }}
            />
          )}
        </div>

        {/* Prev / Next */}
        {view.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-surface-raised/90 text-ink-secondary shadow-pop backdrop-blur-sm transition-colors hover:text-ink-primary"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-surface-raised/90 text-ink-secondary shadow-pop backdrop-blur-sm transition-colors hover:text-ink-primary"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}

        {/* Badges */}
        <div className="pointer-events-none absolute right-3 top-3 flex flex-col gap-1.5">
          {productionTime && (
            <span className="rounded-lg bg-primary-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm">
              Production: {productionTime} days
            </span>
          )}
          {shippingTime && (
            <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm">
              Shipping: {shippingTime} days
            </span>
          )}
        </div>

        {/* Counter */}
        {view.length > 1 && (
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/50 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            {currentIndex + 1} / {view.length}
          </div>
        )}
      </div>

      {/* Zoom panel — hiện bên phải khi hover (desktop) */}
      {zoom && zoomSrc && (
        <div
          className="pointer-events-none absolute left-[calc(100%+16px)] top-0 z-50 hidden aspect-square w-[480px] rounded-[18px] bg-surface-raised bg-no-repeat shadow-modal lg:block"
          style={{
            backgroundImage: `url(${zoomSrc})`,
            backgroundSize: `${lens.w * ZOOM}px ${lens.h * ZOOM}px`,
            backgroundPosition: `-${lens.x * ZOOM}px -${lens.y * ZOOM}px`,
          }}
        />
      )}

      {/* Thumbnails — hàng ngang bên dưới */}
      {view.length > 1 && (
        <div className="flex gap-2 overflow-x-auto p-1 scrollbar-thin">
          {view.map((image: any, index: number) => (
            <button
              type="button"
              key={index}
              onClick={() => selectIndex(index)}
              className={`h-[64px] w-[64px] flex-shrink-0 cursor-pointer overflow-hidden rounded-lg border-none p-0.5 outline-none transition-all duration-200 ${
                currentIndex === index
                  ? 'bg-white ring-2 ring-primary-500 ring-offset-1'
                  : 'bg-surface-subtle opacity-70 ring-1 ring-black/[0.06] hover:opacity-100 dark:ring-white/[0.1]'
              }`}
            >
              <img src={image?.thumbUrl} alt={`${alt} ${index + 1}`} className="h-full w-full rounded object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ProductMedia;

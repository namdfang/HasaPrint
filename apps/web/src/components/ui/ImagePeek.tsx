import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils';

export interface ImagePeekProps {
  /** Ảnh thumbnail */
  src?: string;
  /** Ảnh lớn hiện khi hover (fallback: src) */
  previewSrc?: string;
  alt?: string;
  /** Shortcut cho thumbnail vuông */
  size?: number;
  width?: number | string;
  height?: number | string;
  /** Link mở tab mới khi click (fallback: previewSrc ?? src) */
  href?: string;
  /** Bề rộng khung preview khi hover (px) */
  peekWidth?: number;
  className?: string;
  imgClassName?: string;
  /** Tắt hover preview + link, chỉ hiển thị ảnh tĩnh */
  disabled?: boolean;
}

const GAP = 12;
const MARGIN = 12;

// Nền caro transparency (kiểu Photoshop) — ảnh có nét/nền trắng vẫn nhìn rõ biên
const CHECKERBOARD: React.CSSProperties = {
  backgroundImage:
    'conic-gradient(rgba(0,0,0,0.07) 0 25%, transparent 0 50%, rgba(0,0,0,0.07) 0 75%, transparent 0)',
  backgroundSize: '16px 16px',
};

export function ImagePeek({
  src,
  previewSrc,
  alt,
  size,
  width,
  height,
  href,
  peekWidth = 400,
  className,
  imgClassName,
  disabled,
}: ImagePeekProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const anchorRef = useRef<HTMLAnchorElement | null>(null);
  const closeTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  if (!src) return null;

  const big = previewSrc || src;
  const link = href || big;
  const w = size ?? width;
  const h = size ?? height;

  const show = () => {
    window.clearTimeout(closeTimer.current);
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = rect.right + GAP;
    if (left + peekWidth > vw - MARGIN) left = rect.left - GAP - peekWidth;
    if (left < MARGIN) left = Math.min(Math.max(MARGIN, rect.left), Math.max(MARGIN, vw - peekWidth - MARGIN));
    let top = rect.top + rect.height / 2 - peekWidth / 2;
    top = Math.max(MARGIN, Math.min(top, vh - peekWidth - MARGIN));
    setPos({ top, left });
    setOpen(true);
  };

  const hide = () => {
    closeTimer.current = window.setTimeout(() => setOpen(false), 100);
  };

  if (disabled) {
    return (
      <span className={cn('inline-flex overflow-hidden', className)} style={{ width: w, height: h }}>
        <img src={src} alt={alt || ''} loading="lazy" className={cn('h-full w-full object-cover', imgClassName)} />
      </span>
    );
  }

  return (
    <>
      <a
        ref={anchorRef}
        href={link}
        target="_blank"
        rel="noreferrer"
        aria-label={alt || 'Open image in new tab'}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className={cn(
          'inline-flex overflow-hidden focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15',
          className,
        )}
        style={{ width: w, height: h }}
      >
        <img src={src} alt={alt || ''} loading="lazy" className={cn('h-full w-full object-cover', imgClassName)} />
      </a>
      {open &&
        pos &&
        createPortal(
          <div
            className="pointer-events-none fixed z-[210]"
            style={{ top: pos.top, left: pos.left, width: peekWidth }}
          >
            <div className="rounded-xl bg-surface-raised p-[2px] shadow-pop">
              <div className="aspect-square w-full overflow-hidden rounded-[10px] bg-white" style={CHECKERBOARD}>
                <img src={big} alt={alt || ''} className="h-full w-full object-cover" />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

import { X } from '@/components/icons';
import React from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/utils';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Compat/Radix overlays (Select/DatePicker/Popover...) portal ra ngoài
 * SheetContent — click/focus vào chúng KHÔNG được tính là "outside" kẻo drawer tự đóng.
 * (Cùng cơ chế guard với compat/Modal.tsx.) */
const ANTD_POPUP_SELECTOR = [
  '[data-sonner-toaster]',
  '.hasaprint-popover',
  '[data-radix-popper-content-wrapper]',
].join(', ');

function isInsidePopup(target: EventTarget | null) {
  return target instanceof Element && !!target.closest(ANTD_POPUP_SELECTOR);
}

type Placement = 'left' | 'right' | 'top' | 'bottom';

export interface DrawerProps {
  open?: boolean;
  onClose?: (e?: React.MouseEvent | React.KeyboardEvent) => void;
  title?: React.ReactNode;
  placement?: Placement;
  width?: number | string;
  height?: number | string;
  footer?: React.ReactNode;
  extra?: React.ReactNode;
  closable?: boolean;
  closeIcon?: React.ReactNode | boolean;
  destroyOnClose?: boolean;
  maskClosable?: boolean;
  zIndex?: number;
  className?: string;
  style?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
  styles?: {
    header?: React.CSSProperties;
    body?: React.CSSProperties;
    footer?: React.CSSProperties;
    content?: React.CSSProperties;
    mask?: React.CSSProperties;
    wrapper?: React.CSSProperties;
  };
  children?: React.ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  placement = 'right',
  width,
  height,
  footer,
  extra,
  closable = true,
  closeIcon,
  // Radix unmounts content when closed — destroyOnClose is effectively always on.
  destroyOnClose: _destroyOnClose,
  maskClosable = true,
  zIndex,
  className,
  style,
  bodyStyle,
  styles,
  children,
}: DrawerProps) {
  const guard = (e: { target: EventTarget | null; preventDefault: () => void }) => {
    if (!maskClosable || isInsidePopup(e.target)) e.preventDefault();
  };

  const horizontal = placement === 'left' || placement === 'right';
  const sizeStyle: React.CSSProperties = horizontal
    ? { width: width ?? 378, maxWidth: '100vw' }
    : { height: height ?? 378, maxHeight: '100vh' };

  const showClose = closable && closeIcon !== false;

  return (
    <Sheet
      open={!!open}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <SheetContent
        side={placement}
        className={cn(
          'flex flex-col gap-0 p-0 bg-surface-raised border-surface-border',
          // dùng header riêng kiểu antd (nút đóng bên trái) — ẩn nút X mặc định của Sheet
          '[&>button:last-child]:hidden',
          horizontal && 'w-full sm:max-w-none',
          className,
        )}
        style={{ ...sizeStyle, zIndex, ...style, ...styles?.content }}
        onPointerDownOutside={guard}
        onInteractOutside={guard}
        onFocusOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetHeader
          className={cn(
            'flex-row items-center gap-3 space-y-0 border-b border-surface-border px-5 py-4 text-left',
            !title && !showClose && !extra && 'sr-only',
          )}
          style={styles?.header}
        >
          {showClose && (
            <button
              type="button"
              aria-label="Close"
              onClick={(e) => onClose?.(e)}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-0 bg-transparent text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary cursor-pointer"
            >
              {closeIcon && closeIcon !== true ? closeIcon : <X size={16} />}
            </button>
          )}
          <SheetTitle className="flex-1 text-base font-semibold text-ink-primary">
            {title}
          </SheetTitle>
          {extra && <div className="flex shrink-0 items-center gap-2">{extra}</div>}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-5" style={{ ...bodyStyle, ...styles?.body }}>
          {children}
        </div>
        {footer !== undefined && footer !== null && footer !== false && (
          <div className="border-t border-surface-border px-5 py-3" style={styles?.footer}>
            {footer}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

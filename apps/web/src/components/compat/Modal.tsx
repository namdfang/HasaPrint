import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from './Button';
import { Spin } from './Spin';
import { cn } from '@/utils';

export interface ModalProps {
  open?: boolean;
  title?: React.ReactNode;
  onOk?: (e?: React.MouseEvent) => void;
  onCancel?: (e?: React.MouseEvent) => void;
  footer?: React.ReactNode | null | false;
  width?: number | string;
  okText?: React.ReactNode;
  cancelText?: React.ReactNode;
  confirmLoading?: boolean;
  loading?: boolean;
  okButtonProps?: { disabled?: boolean; loading?: boolean };
  cancelButtonProps?: { disabled?: boolean };
  maskClosable?: boolean;
  closable?: boolean;
  centered?: boolean;
  destroyOnClose?: boolean;
  zIndex?: number;
  className?: string;
  style?: React.CSSProperties;
  bodyStyle?: React.CSSProperties;
  children?: React.ReactNode;
}

/** Compat/Radix overlays (Select/DatePicker/Popover...) portal ra ngoài DialogContent —
 * click/focus vào chúng KHÔNG được tính là "outside" kẻo modal tự đóng. */
const ANTD_POPUP_SELECTOR = [
  '[data-sonner-toaster]',
  '.hasaprint-popover',
  '[data-radix-popper-content-wrapper]',
].join(', ');

function isInsidePopup(target: EventTarget | null) {
  return target instanceof Element && !!target.closest(ANTD_POPUP_SELECTOR);
}

export function Modal({
  open,
  title,
  onOk,
  onCancel,
  footer,
  width,
  okText,
  cancelText,
  confirmLoading,
  loading,
  okButtonProps,
  cancelButtonProps,
  maskClosable = true,
  closable = true,
  zIndex,
  className,
  style,
  bodyStyle,
  children,
}: ModalProps) {
  const { t } = useTranslation();
  const guard = (e: { target: EventTarget | null; preventDefault: () => void }) => {
    if (!maskClosable || isInsidePopup(e.target)) e.preventDefault();
  };

  return (
    <Dialog
      open={!!open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
    >
      <DialogContent
        className={cn(
          'p-0 gap-0 w-[calc(100vw-32px)] overflow-hidden',
          !closable && '[&>button:last-child]:hidden',
          className,
        )}
        style={{ maxWidth: width ?? 520, zIndex, ...style }}
        onPointerDownOutside={guard}
        onInteractOutside={guard}
        onFocusOutside={(e) => e.preventDefault()}
      >
        <DialogHeader
          className={cn('px-7 pt-7', title ? 'pb-1' : 'sr-only')}
        >
          <DialogTitle className="text-[21px] font-semibold tracking-[-0.02em] text-ink-primary">
            {title || 'Dialog'}
          </DialogTitle>
        </DialogHeader>
        <div className="px-7 py-4 max-h-[calc(90vh-140px)] overflow-y-auto" style={bodyStyle}>
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Spin />
            </div>
          ) : (
            children
          )}
        </div>
        {footer !== null && footer !== false && (
          <DialogFooter className="px-7 pb-7 pt-2 gap-2">
            {footer !== undefined ? (
              footer
            ) : (
              <>
                <Button onClick={onCancel} disabled={cancelButtonProps?.disabled}>
                  {cancelText ?? t('common.cancel')}
                </Button>
                <Button
                  type="primary"
                  loading={confirmLoading || okButtonProps?.loading}
                  disabled={okButtonProps?.disabled}
                  onClick={onOk}
                >
                  {okText ?? t('common.ok')}
                </Button>
              </>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

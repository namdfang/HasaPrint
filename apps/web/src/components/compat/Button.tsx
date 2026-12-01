import { Loader2 } from '@/components/icons';
import React from 'react';
import { Button as ShadButton } from '@/components/ui/button';
import { cn } from '@/utils';

type AntdButtonType = 'primary' | 'default' | 'dashed' | 'link' | 'text';
type AntdSize = 'large' | 'middle' | 'small';

export interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  type?: AntdButtonType;
  htmlType?: 'button' | 'submit' | 'reset';
  size?: AntdSize;
  icon?: React.ReactNode;
  loading?: boolean | { delay?: number };
  danger?: boolean;
  block?: boolean;
  ghost?: boolean;
  href?: string;
  target?: string;
}

function mapVariant(type: AntdButtonType | undefined, danger: boolean | undefined, ghost: boolean | undefined) {
  if (danger) return type === 'primary' ? 'destructive' : 'outline';
  switch (type) {
    case 'primary':
      return ghost ? 'outline' : 'default';
    case 'link':
      return 'link';
    case 'text':
      return 'ghost';
    case 'dashed':
      return 'outline';
    default:
      return 'outline';
  }
}

function mapSize(size: AntdSize | undefined, iconOnly: boolean) {
  if (iconOnly) {
    if (size === 'large') return 'icon-lg';
    if (size === 'small') return 'icon-sm';
    return 'icon';
  }
  if (size === 'large') return 'lg';
  if (size === 'small') return 'sm';
  return 'default';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { type, htmlType = 'button', size, icon, loading, danger, block, ghost, href, target, className, children, disabled, onClick, ...rest },
    ref,
  ) => {
    const isLoading = !!loading;
    // Nút chỉ có icon → nút tròn (kiểu Apple) thay vì viên thuốc rộng.
    const iconOnly = !!icon && (children === undefined || children === null || children === false || children === '');
    const content = (
      <>
        {isLoading ? <Loader2 className="animate-spin" /> : icon}
        {children}
      </>
    );
    const classes = cn(
      block && 'w-full',
      type === 'dashed' && 'border-dashed',
      danger && type !== 'primary' && 'text-destructive border-destructive/40 hover:text-destructive hover:bg-destructive/10',
      className,
    );

    if (href) {
      return (
        <a href={href} target={target} rel={target === '_blank' ? 'noreferrer' : undefined}>
          <ShadButton
            ref={ref}
            type={htmlType}
            variant={mapVariant(type, danger, ghost)}
            size={mapSize(size, iconOnly)}
            className={classes}
            disabled={disabled || isLoading}
            {...rest}
          >
            {content}
          </ShadButton>
        </a>
      );
    }

    return (
      <ShadButton
        ref={ref}
        type={htmlType}
        variant={mapVariant(type, danger, ghost)}
        size={mapSize(size, iconOnly)}
        className={classes}
        disabled={disabled || isLoading}
        onClick={onClick}
        {...rest}
      >
        {content}
      </ShadButton>
    );
  },
);
Button.displayName = 'CompatButton';

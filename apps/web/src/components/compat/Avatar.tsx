import React from 'react';
import { Avatar as UIAvatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/utils';

export interface AvatarProps extends React.HTMLAttributes<HTMLSpanElement> {
  src?: string;
  alt?: string;
  icon?: React.ReactNode;
  size?: number | 'small' | 'default' | 'large';
  shape?: 'circle' | 'square';
  gap?: number;
}

function resolveSize(size: AvatarProps['size']): number {
  if (typeof size === 'number') return size;
  if (size === 'small') return 24;
  if (size === 'large') return 40;
  return 32;
}

export const Avatar = React.forwardRef<HTMLSpanElement, AvatarProps>(
  ({ src, alt, icon, size, shape = 'circle', gap: _gap, className, style, children, ...rest }, ref) => {
    const px = resolveSize(size);
    const dimension: React.CSSProperties = {
      width: px,
      height: px,
      fontSize: Math.max(10, Math.round(px * 0.45)),
      ...style,
    };

    return (
      <UIAvatar
        ref={ref}
        className={cn(
          'bg-surface-subtle text-ink-secondary select-none',
          shape === 'square' ? 'rounded-lg' : 'rounded-full',
          className,
        )}
        style={dimension}
        {...rest}
      >
        {src && <AvatarImage src={src} alt={alt} referrerPolicy="no-referrer" />}
        <AvatarFallback className={cn('bg-transparent', shape === 'square' ? 'rounded-lg' : 'rounded-full')} delayMs={src ? 300 : 0}>
          {icon || children}
        </AvatarFallback>
      </UIAvatar>
    );
  },
);
Avatar.displayName = 'CompatAvatar';

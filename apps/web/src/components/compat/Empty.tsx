import { Inbox } from '@/components/icons';
import React from 'react';
import { cn } from '@/utils';

const PRESENTED_IMAGE_DEFAULT = 'EMPTY_PRESENTED_IMAGE_DEFAULT' as const;
const PRESENTED_IMAGE_SIMPLE = 'EMPTY_PRESENTED_IMAGE_SIMPLE' as const;

export interface EmptyProps extends React.HTMLAttributes<HTMLDivElement> {
  description?: React.ReactNode;
  image?: React.ReactNode;
  imageStyle?: React.CSSProperties;
}

function EmptyBase({ description, image, imageStyle, className, children, ...rest }: EmptyProps) {
  const isPreset = image === PRESENTED_IMAGE_DEFAULT || image === PRESENTED_IMAGE_SIMPLE || image == null;

  return (
    <div className={cn('flex flex-col items-center justify-center py-8 px-4 text-center', className)} {...rest}>
      <div className="mb-3" style={imageStyle}>
        {isPreset ? (
          <Inbox
            size={image === PRESENTED_IMAGE_SIMPLE ? 36 : 48}
            strokeWidth={1.25}
            className="text-ink-tertiary/60 mx-auto"
          />
        ) : (
          image
        )}
      </div>
      <div className="text-sm text-ink-tertiary">{description === undefined ? 'No data' : description}</div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export const Empty = Object.assign(EmptyBase, {
  PRESENTED_IMAGE_DEFAULT,
  PRESENTED_IMAGE_SIMPLE,
});

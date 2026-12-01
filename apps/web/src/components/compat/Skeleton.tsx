import React from 'react';
import { Skeleton as Block } from '@/components/ui/Skeleton';
import { cn } from '@/utils';

type AvatarConfig = { size?: number | 'small' | 'default' | 'large'; shape?: 'circle' | 'square' };
type TitleConfig = { width?: number | string };
type ParagraphConfig = { rows?: number; width?: number | string | Array<number | string> };

function avatarPx(size?: AvatarConfig['size']): number {
  if (typeof size === 'number') return size;
  if (size === 'small') return 24;
  if (size === 'large') return 40;
  return 32;
}

export interface SkeletonProps {
  active?: boolean;
  loading?: boolean;
  avatar?: boolean | AvatarConfig;
  title?: boolean | TitleConfig;
  paragraph?: boolean | ParagraphConfig;
  round?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

function SkeletonBase({ active: _active, loading, avatar, title = true, paragraph = true, round, className, style, children }: SkeletonProps) {
  const showSkeleton = !!loading || (loading === undefined && children === undefined);
  if (!showSkeleton) return <>{children}</>;

  const avatarCfg: AvatarConfig | undefined = avatar ? (typeof avatar === 'object' ? avatar : {}) : undefined;
  const titleCfg: TitleConfig | undefined = title ? (typeof title === 'object' ? title : {}) : undefined;
  const paragraphCfg: ParagraphConfig | undefined = paragraph ? (typeof paragraph === 'object' ? paragraph : {}) : undefined;
  const rows = paragraphCfg?.rows ?? 3;

  return (
    <div className={cn('flex w-full gap-4', className)} style={style}>
      {avatarCfg && (
        <Block
          rounded={avatarCfg.shape === 'square' ? 'md' : 'full'}
          className="shrink-0"
          style={{ width: avatarPx(avatarCfg.size), height: avatarPx(avatarCfg.size) }}
        />
      )}
      <div className="flex-1 flex flex-col gap-3">
        {titleCfg && (
          <Block rounded={round ? 'full' : 'sm'} className="h-4" style={{ width: titleCfg.width ?? '38%' }} />
        )}
        {paragraphCfg && (
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: rows }).map((_, i) => {
              const widths = paragraphCfg.width;
              const width = Array.isArray(widths)
                ? widths[i]
                : i === rows - 1
                  ? (widths ?? '61%')
                  : undefined;
              return <Block key={i} rounded={round ? 'full' : 'sm'} className="h-3.5" style={{ width: width ?? '100%' }} />;
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface ElementProps {
  active?: boolean;
  size?: 'small' | 'default' | 'large' | number;
  shape?: 'circle' | 'square' | 'round' | 'default';
  block?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function SkeletonInput({ active: _active, size, block, className, style }: ElementProps) {
  return (
    <Block
      rounded="sm"
      className={cn('inline-block align-middle', size === 'small' ? 'h-6' : size === 'large' ? 'h-10' : 'h-8', block ? 'w-full' : 'w-40', className)}
      style={style}
    />
  );
}

function SkeletonAvatar({ active: _active, size, shape, className, style }: ElementProps) {
  const px = avatarPx(typeof size === 'number' ? size : (size as AvatarConfig['size']));
  return (
    <Block
      rounded={shape === 'square' ? 'md' : 'full'}
      className={cn('inline-block shrink-0 align-middle', className)}
      style={{ width: px, height: px, ...style }}
    />
  );
}

function SkeletonButton({ active: _active, size, shape, block, className, style }: ElementProps) {
  return (
    <Block
      rounded={shape === 'circle' || shape === 'round' ? 'full' : 'md'}
      className={cn('inline-block align-middle', size === 'small' ? 'h-6' : size === 'large' ? 'h-10' : 'h-8', block ? 'w-full' : 'w-20', className)}
      style={style}
    />
  );
}

function SkeletonImage({ active: _active, className, style }: ElementProps) {
  return <Block rounded="md" className={cn('w-24 h-24', className)} style={style} />;
}

export const Skeleton = Object.assign(SkeletonBase, {
  Input: SkeletonInput,
  Avatar: SkeletonAvatar,
  Button: SkeletonButton,
  Image: SkeletonImage,
});

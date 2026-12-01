import React, { createContext, useContext, useEffect, useState } from 'react';
import { cn } from '@/utils';

type Gutter = number | [number, number] | Partial<Record<Breakpoint, number>>;
type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

const BREAKPOINTS: Array<[Breakpoint, number]> = [
  ['xs', 0],
  ['sm', 576],
  ['md', 768],
  ['lg', 992],
  ['xl', 1200],
  ['xxl', 1600],
];

function useScreenWidth(): number {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1200 : window.innerWidth));
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

const GutterContext = createContext<[number, number]>([0, 0]);

function resolveGutter(gutter: Gutter | undefined): [number, number] {
  if (gutter == null) return [0, 0];
  if (typeof gutter === 'number') return [gutter, 0];
  if (Array.isArray(gutter)) return [gutter[0] ?? 0, gutter[1] ?? 0];
  return [0, 0];
}

const JUSTIFY: Record<string, string> = {
  start: 'justify-start',
  end: 'justify-end',
  center: 'justify-center',
  'space-around': 'justify-around',
  'space-between': 'justify-between',
  'space-evenly': 'justify-evenly',
};

const ALIGN: Record<string, string> = {
  top: 'items-start',
  middle: 'items-center',
  bottom: 'items-end',
  stretch: 'items-stretch',
};

export interface RowProps extends React.HTMLAttributes<HTMLDivElement> {
  gutter?: Gutter;
  align?: 'top' | 'middle' | 'bottom' | 'stretch';
  justify?: 'start' | 'end' | 'center' | 'space-around' | 'space-between' | 'space-evenly';
  wrap?: boolean;
}

export const Row = React.forwardRef<HTMLDivElement, RowProps>(
  ({ gutter, align, justify, wrap = true, className, style, children, ...rest }, ref) => {
    const [gx, gy] = resolveGutter(gutter);
    return (
      <GutterContext.Provider value={[gx, gy]}>
        <div
          ref={ref}
          className={cn(
            'flex',
            wrap ? 'flex-wrap' : 'flex-nowrap',
            justify && JUSTIFY[justify],
            align && ALIGN[align],
            className,
          )}
          style={{
            marginLeft: gx ? -gx / 2 : undefined,
            marginRight: gx ? -gx / 2 : undefined,
            rowGap: gy || undefined,
            ...style,
          }}
          {...rest}
        >
          {children}
        </div>
      </GutterContext.Provider>
    );
  },
);
Row.displayName = 'CompatRow';

type ColSize = number | { span?: number; offset?: number };

export interface ColProps extends React.HTMLAttributes<HTMLDivElement> {
  span?: number;
  offset?: number;
  flex?: string | number;
  xs?: ColSize;
  sm?: ColSize;
  md?: ColSize;
  lg?: ColSize;
  xl?: ColSize;
  xxl?: ColSize;
}

function normalizeSize(size: ColSize | undefined): { span?: number; offset?: number } | undefined {
  if (size == null) return undefined;
  if (typeof size === 'number') return { span: size };
  return size;
}

export const Col = React.forwardRef<HTMLDivElement, ColProps>(
  ({ span, offset, flex, xs, sm, md, lg, xl, xxl, className, style, children, ...rest }, ref) => {
    const [gx] = useContext(GutterContext);
    const width = useScreenWidth();

    let effectiveSpan = span;
    let effectiveOffset = offset;
    const responsive: Partial<Record<Breakpoint, ColSize | undefined>> = { xs, sm, md, lg, xl, xxl };
    for (const [bp, min] of BREAKPOINTS) {
      if (width < min) break;
      const cfg = normalizeSize(responsive[bp]);
      if (cfg) {
        if (cfg.span !== undefined) effectiveSpan = cfg.span;
        if (cfg.offset !== undefined) effectiveOffset = cfg.offset;
      }
    }

    const clamped = effectiveSpan !== undefined ? Math.min(Math.max(effectiveSpan, 0), 24) : undefined;
    const widthPct = clamped !== undefined ? `${(clamped / 24) * 100}%` : undefined;
    const offsetPct = effectiveOffset ? `${(Math.min(effectiveOffset, 24) / 24) * 100}%` : undefined;

    if (clamped === 0) return null;

    return (
      <div
        ref={ref}
        className={cn('min-h-px', className)}
        style={{
          flex: flex !== undefined ? flex : widthPct ? `0 0 ${widthPct}` : '1 1 0%',
          maxWidth: widthPct,
          marginLeft: offsetPct,
          paddingLeft: gx ? gx / 2 : undefined,
          paddingRight: gx ? gx / 2 : undefined,
          ...style,
        }}
        {...rest}
      >
        {children}
      </div>
    );
  },
);
Col.displayName = 'CompatCol';

import { ChevronLeft, ChevronRight } from '@/components/icons';
import React, { useCallback, useEffect, useImperativeHandle, useState } from 'react';
import { cn } from '@/utils';

export interface CarouselRef {
  goTo: (index: number, animate?: boolean) => void;
  next: () => void;
  prev: () => void;
}

export interface CarouselProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  dots?: boolean;
  arrows?: boolean;
  autoplay?: boolean;
  autoplaySpeed?: number;
  infinite?: boolean;
  initialSlide?: number;
  afterChange?: (current: number) => void;
}

export const Carousel = React.forwardRef<CarouselRef, CarouselProps>(
  (
    {
      dots = true,
      arrows,
      autoplay,
      autoplaySpeed = 3000,
      infinite = true,
      initialSlide = 0,
      afterChange,
      className,
      children,
      ...rest
    },
    ref,
  ) => {
    const slides = React.Children.toArray(children);
    const count = slides.length;
    const [current, setCurrent] = useState(initialSlide);

    const goTo = useCallback(
      (index: number) => {
        if (count === 0) return;
        const next = infinite ? (index + count) % count : Math.min(Math.max(index, 0), count - 1);
        setCurrent(next);
        afterChange?.(next);
      },
      [count, infinite, afterChange],
    );

    useImperativeHandle(ref, () => ({
      goTo,
      next: () => goTo(current + 1),
      prev: () => goTo(current - 1),
    }), [goTo, current]);

    useEffect(() => {
      if (!autoplay || count <= 1) return;
      const timer = setInterval(() => {
        setCurrent((prev) => {
          const next = (prev + 1) % count;
          afterChange?.(next);
          return next;
        });
      }, autoplaySpeed);
      return () => clearInterval(timer);
    }, [autoplay, autoplaySpeed, count, afterChange]);

    return (
      <div className={cn('relative overflow-hidden', className)} {...rest}>
        <div
          className="flex transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${current * 100}%)` }}
        >
          {slides.map((slide, index) => (
            <div key={index} className="w-full shrink-0 min-w-0">
              {slide}
            </div>
          ))}
        </div>

        {arrows && count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => goTo(current - 1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full border border-surface-border bg-surface-raised/90 text-ink-secondary hover:text-ink-primary shadow-card cursor-pointer transition-colors"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => goTo(current + 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full border border-surface-border bg-surface-raised/90 text-ink-secondary hover:text-ink-primary shadow-card cursor-pointer transition-colors"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}

        {dots && count > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
            {slides.map((_, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Go to slide ${index + 1}`}
                onClick={() => goTo(index)}
                className={cn(
                  'h-1.5 rounded-full border-0 p-0 cursor-pointer transition-all',
                  index === current ? 'w-5 bg-primary-500' : 'w-1.5 bg-ink-tertiary/40 hover:bg-ink-tertiary/70',
                )}
              />
            ))}
          </div>
        )}
      </div>
    );
  },
);
Carousel.displayName = 'CompatCarousel';

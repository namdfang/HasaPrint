import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock, FilePenLine, Flame, Layers, Trash2 } from '@/components/icons';
import { Status, type Product } from 'shared';
import { Tooltip } from '@/components/compat';
import { CONFIG } from '../../constants';
import { cn } from '../../utils';

interface ProductGalleryCardProps {
  product: Product;
  index?: number;
  isAdmin?: boolean;
  onEdit?: (product: Product) => void;
  onDelete?: (product: Product) => void;
  onToggleBestseller?: (product: Product) => void;
}

const money = (n?: number | null) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);

/** Cờ Mỹ (SVG — emoji cờ không hiển thị trên Windows). */
function UsFlag() {
  return (
    <svg viewBox="0 0 19 10" aria-hidden className="h-[10px] w-[19px] shrink-0 overflow-hidden rounded-[2px] ring-1 ring-black/10">
      <rect width="19" height="10" fill="#B22234" />
      {[1, 3, 5, 7, 9].map((i) => (
        <rect key={i} y={(i * 10) / 13} width="19" height={10 / 13} fill="#fff" />
      ))}
      <rect y={(11 * 10) / 13} width="19" height={10 / 13} fill="#fff" />
      <rect width="7.6" height={(7 * 10) / 13} fill="#3C3B6E" />
    </svg>
  );
}

export default function ProductGalleryCard({
  product,
  index = 0,
  isAdmin,
  onEdit,
  onDelete,
  onToggleBestseller,
}: ProductGalleryCardProps) {
  const { t } = useTranslation();
  const detailPath = `/product/${product._id}/${encodeURIComponent(
    product.title.toLocaleLowerCase().replace(/\s/g, '-'),
  )}`;
  const imageSrc = (i: number) => product?.images?.[i]?.previewUrl || product?.images?.[i]?.url || product?.images?.[i]?.thumbUrl;
  const primaryImg = imageSrc(0) || CONFIG.DEFAULT_IMAGE;
  const hoverImg = imageSrc(1);
  const prodTime = product.productionTimeStart || product.productionTimeEnd;
  const prodTimeLabel =
    product.productionTimeEnd === product.productionTimeStart
      ? `${product.productionTimeEnd}d`
      : `${product.productionTimeStart}–${product.productionTimeEnd}d`;

  const min = product.minPrice ?? 0;
  const { variantCount, colorCount = 0, sizeCount = 0 } = product as Product & {
    variantCount?: number;
    colorCount?: number;
    sizeCount?: number;
  };
  const optionSummary = [colorCount > 1 && t('product.colors', { count: colorCount }), sizeCount > 0 && t('product.sizes', { count: sizeCount })]
    .filter(Boolean)
    .join(' · ');
  const categoryName = product.category?.name;

  return (
    <li
      className="group list-none animate-in fade-in slide-in-from-bottom-4 fill-mode-both duration-500"
      style={{ animationDelay: `${Math.min(index, 11) * 45}ms` }}
    >
      <article className="relative flex h-full flex-col overflow-hidden rounded-[18px] bg-surface-raised ring-1 ring-black/[0.06] transition-shadow duration-300 group-hover:shadow-pop dark:ring-white/[0.08]">
        <div className="relative">
        <Link
          to={detailPath}
          target="_blank"
          rel="noopener noreferrer"
          className="relative block aspect-square overflow-hidden border-b border-surface-border bg-surface-subtle"
        >
          <img
            src={primaryImg}
            alt={product.title}
            loading="lazy"
            className={cn(
              'h-full w-full object-cover transition-[transform,opacity] duration-700 ease-apple group-hover:scale-[1.04]',
              hoverImg && 'group-hover:opacity-0',
            )}
            onError={(e) => {
              const img = e.target as HTMLImageElement;
              img.onerror = null;
              img.src = CONFIG.DEFAULT_IMAGE;
            }}
          />
          {hoverImg && (
            <img
              src={hoverImg}
              alt=""
              aria-hidden
              loading="lazy"
              className="absolute inset-0 h-full w-full scale-[1.04] object-cover opacity-0 transition-[transform,opacity] duration-700 ease-apple group-hover:scale-100 group-hover:opacity-100"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          )}
          <div className="absolute left-3 top-3 flex gap-1">
            {product.isBestseller && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF6B00] px-2 py-0.5 text-[11px] font-semibold text-white shadow-card">
                <Flame size={11} weight="fill" /> {t('product.card.bestseller')}
              </span>
            )}
            {product.status !== Status.Active && (
              <span className="rounded-full bg-[#FF3B30]/12 px-2 py-0.5 text-[11px] font-semibold text-[#D70015] dark:text-[#FF6961]">
                {t('product.card.inactive')}
              </span>
            )}
            {product.isHidden && (
              <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-semibold text-ink-secondary dark:bg-white/[0.12]">
                {t('product.card.hidden')}
              </span>
            )}
          </div>
          <span
            aria-hidden
            className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-surface-raised text-ink-primary shadow-card transition-colors group-hover:bg-primary-600 group-hover:text-white"
          >
            <ArrowUpRight size={15} />
          </span>
          <div className="absolute bottom-3 left-3 flex gap-1">
            {prodTime ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                <Clock size={11} /> {prodTimeLabel}
              </span>
            ) : null}
            <span
              title={t('product.card.fulfilledUs')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-medium text-ink-primary backdrop-blur-sm dark:bg-black/50"
            >
              <UsFlag />
              US
            </span>
          </div>
        </Link>
          {isAdmin && (
            <div className="pointer-events-none absolute bottom-3 right-3 flex gap-1.5 opacity-0 transition-all duration-300 group-hover:pointer-events-auto group-hover:opacity-100">
              {onToggleBestseller && (
                <Tooltip
                  title={product.isBestseller ? t('product.card.unmarkBestseller') : t('product.card.markBestseller')}
                  placement="top"
                >
                  <button
                    type="button"
                    aria-label={product.isBestseller ? t('product.card.unmarkBestseller') : t('product.card.markBestseller')}
                    aria-pressed={!!product.isBestseller}
                    onClick={() => onToggleBestseller(product)}
                    className={cn(
                      'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 shadow-pop backdrop-blur transition-colors',
                      product.isBestseller
                        ? 'bg-[#FF6B00] text-white hover:bg-[#E55F00]'
                        : 'bg-white/90 text-ink-secondary hover:text-[#FF6B00] dark:bg-black/60',
                    )}
                  >
                    <Flame size={15} weight={product.isBestseller ? 'fill' : 'regular'} />
                  </button>
                </Tooltip>
              )}
              <Tooltip title={t('product.card.edit')} placement="top">
                <button
                  type="button"
                  aria-label={t('product.card.editProduct')}
                  onClick={() => onEdit?.(product)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 text-ink-secondary shadow-pop backdrop-blur transition-colors hover:text-primary-600 dark:bg-black/60"
                >
                  <FilePenLine size={15} />
                </button>
              </Tooltip>
              <Tooltip title={t('product.card.delete')} placement="top">
                <button
                  type="button"
                  aria-label={t('product.card.deleteProduct')}
                  onClick={() => onDelete?.(product)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-white/90 text-[#D70015] shadow-pop backdrop-blur transition-colors hover:bg-[#FF3B30] hover:text-white dark:bg-black/60"
                >
                  <Trash2 size={15} />
                </button>
              </Tooltip>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col px-4 pb-4 pt-4">
          {categoryName && (
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-primary-600 dark:text-primary-400">
              {categoryName}
            </p>
          )}
          <Tooltip title={product.title} placement="top">
            <Link to={detailPath} target="_blank" rel="noopener noreferrer" className="mt-1 min-w-0">
              <h3 className="line-clamp-2 min-h-[2.5em] text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink-primary">
                {product.title}
              </h3>
            </Link>
          </Tooltip>

          <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5 text-ink-primary">
            <span className="text-[12px] text-ink-tertiary">{t('product.card.from')}</span>
            <span className="text-[19px] font-bold tabular-nums tracking-[-0.01em]">{money(min)}</span>
          </p>

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-surface-border pt-3 text-[11.5px] text-ink-tertiary">
            <span className="truncate font-medium text-ink-secondary">{optionSummary}</span>
            {variantCount != null && variantCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1">
                <Layers size={12} />
                {t('product.variations', { count: variantCount })}
              </span>
            )}
          </div>
        </div>

      </article>
    </li>
  );
}

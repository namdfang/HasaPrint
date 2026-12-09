import React from 'react';
import { Button, Tag, Tooltip } from '@/components/compat';
import { Link } from 'react-router-dom';
import { ClipboardCopy, Copy, FilePenLine, Trash2, Eye, EyeOff } from '@/components/icons';

import { Status, type Product } from 'shared';
import ProductTime from './ProductTime';
import { CONFIG } from '../../constants';

interface ProductItemProps {
  product: Product;
  priceLabel?: string;
  productionTime?: boolean;
  showAction?: boolean;
  actions: (data: Product, key: string) => void;
}

const ProductItemLink = ({ children, product }: { children: React.ReactNode; product: any }) => {
  return (
    <Link
      className="text-ink-primary hover:text-primary-500 transition-colors"
      to={`/product/${product._id}/${encodeURIComponent(product.title.toLocaleLowerCase().replace(/\s/g, '-'))}`}
      state={{ id: product.id }}
    >
      {children}
    </Link>
  );
};

export default function ProductItem({ product, priceLabel, productionTime, showAction, actions }: ProductItemProps) {
  const handleAction = (key: string) => {
    actions(product, key);
  };

  const providerCount = typeof product.providers === 'number' ? product.providers : product.providers?.length || 0;

  return (
    <li className="list-none">
      <div className="group bg-surface-raised rounded-xl border border-surface-border overflow-hidden hover:shadow-lg hover:border-surface-border transition-all duration-300 h-full flex flex-col">
        {/* Image */}
        <div className="w-full pb-[100%] relative overflow-hidden bg-surface-subtle">
          <ProductItemLink product={product}>
            <img
              src={product?.images?.[0]?.thumbUrl || CONFIG.DEFAULT_IMAGE}
              alt={product.title}
              className="absolute inset-0 w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.onerror = null;
                target.src = CONFIG.DEFAULT_IMAGE;
              }}
            />
          </ProductItemLink>

          {/* Production time badge */}
          {productionTime && (product.productionTimeStart || product.productionTimeEnd) && (
            <div className="absolute top-2 right-2 z-10">
              <span className="bg-primary-500 text-white text-[11px] font-medium px-2 py-1 rounded-md shadow-sm">
                {product.productionTimeEnd === product.productionTimeStart
                  ? `${product.productionTimeEnd}d`
                  : `${product.productionTimeStart}-${product.productionTimeEnd}d`}
              </span>
            </div>
          )}

          {/* Status badges */}
          <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
            {product.status !== Status.Active && (
              <Tag color="red" className="text-[11px] m-0 border-0 rounded-md">Inactive</Tag>
            )}
            {product.isHidden && (
              <Tag color="default" className="text-[11px] m-0 border-0 rounded-md">Hidden</Tag>
            )}
          </div>

          {/* Hover actions */}
          {showAction && (
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-all duration-300">
              <div className="absolute bottom-3 right-3 flex gap-1.5 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
                <Tooltip title="Duplicate" placement="top">
                  <Button
                    size="small"
                    className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-sm border-0 shadow-sm hover:bg-white"
                    onClick={(e) => { e.stopPropagation(); handleAction('copy'); }}
                  >
                    <Copy size={14} />
                  </Button>
                </Tooltip>
                <Tooltip title="Copy sang môi trường khác (Paste ở Create Product)" placement="top">
                  <Button
                    size="small"
                    className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-sm border-0 shadow-sm hover:bg-white"
                    onClick={(e) => { e.stopPropagation(); handleAction('clipboard'); }}
                  >
                    <ClipboardCopy size={14} />
                  </Button>
                </Tooltip>
                <Tooltip title="Edit" placement="top">
                  <Button
                    size="small"
                    className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-sm border-0 shadow-sm hover:bg-white"
                    onClick={(e) => { e.stopPropagation(); handleAction('edit'); }}
                  >
                    <FilePenLine size={14} />
                  </Button>
                </Tooltip>
                <Tooltip title={product.isHidden ? 'Show' : 'Hide'} placement="top">
                  <Button
                    size="small"
                    className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-sm border-0 shadow-sm hover:bg-white"
                    onClick={(e) => { e.stopPropagation(); handleAction('hidden'); }}
                  >
                    {product.isHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                  </Button>
                </Tooltip>
                <Tooltip title="Delete" placement="top">
                  <Button
                    size="small"
                    danger
                    className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-sm border-0 shadow-sm hover:bg-red-50"
                    onClick={(e) => { e.stopPropagation(); handleAction('delete'); }}
                  >
                    <Trash2 size={14} />
                  </Button>
                </Tooltip>
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-3.5 flex flex-col flex-1">
          <ProductItemLink product={product}>
            <h3 className="font-semibold text-sm text-ink-primary line-clamp-2 leading-5 min-h-[40px]">
              {product.title}
            </h3>
          </ProductItemLink>

          <div className="mt-auto pt-2.5">
            {/* Price */}
            <div className="flex items-baseline gap-1.5">
              {priceLabel && <span className="text-xs text-ink-tertiary">{priceLabel}</span>}
              <span className="text-lg font-bold text-primary-600">${product.minPrice}</span>
            </div>

            {/* Meta */}
            <div className="flex items-center gap-2 mt-2 text-xs text-ink-tertiary">
              {product.summary && Object.entries(product.summary).map(([key, value]) => (
                <span key={key} className="flex items-center gap-0.5">
                  <span className="font-medium text-ink-secondary">{value}</span> {key}
                </span>
              ))}
              {providerCount > 0 && (
                <span className="flex items-center gap-0.5">
                  <span className="font-medium text-ink-secondary">{providerCount}</span> Providers
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

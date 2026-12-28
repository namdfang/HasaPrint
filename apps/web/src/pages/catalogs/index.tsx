import React, { useEffect, useMemo, useState } from 'react';
import { Spin, Pagination, Select } from '@/components/compat';
import type { TablePaginationConfig } from '@/components/compat';
import { toast } from 'sonner';
import { Trans, useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, FileDown, Flame, PackageOpen, Plus, RotateCcw, Search, Sparkles } from '@/components/icons';

import type { Category, Product } from 'shared';
import { RoleType } from 'shared';

import { Input } from '@/components/ui/input';
import ProductGalleryCard from '../../components/products/ProductGalleryCard';
import { useDebounce } from '../../hooks/useDebounce';
import { RepositoryRemote } from '../../services';
import { cn, handleAxiosError } from '../../utils';
import { buildCategoryTree, findCategoryPath, type CategoryNode } from '../../utils/category';
import { CONFIG } from '../../constants';
import { PATHS } from '../../constants/paths';
import { useAuthStore } from '../../store/authStore';

// Giá trị đặc biệt của param `category`: lọc sản phẩm Bestseller (mọi danh mục)
const BESTSELLER = 'bestseller';

const Catalogs: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { profile } = useAuthStore();

  const currentCategory = searchParams.get('category') || 'none';
  const search = searchParams.get('search') || '';
  const isHidden = searchParams.get('isHidden') || 'false';
  const currentPage = searchParams.get('page') || '1';
  const pageSize = searchParams.get('limit') || '24';
  const sortKey = searchParams.get('sort') || '';
  const sortOrder = searchParams.get('order') || '';

  const [searchTerm, setSearchTerm] = useState(search);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  // Khoảng giá min–max resolve theo user (customer override / price group) — overlay lên card
  const [priceRanges, setPriceRanges] = useState<Record<string, { minPrice: number; maxPrice: number }>>({});
  const [productTotal, setProductTotal] = useState(0);
  const [categoryTree, setCategoryTree] = useState<CategoryNode[]>([]);
  const [loadingProduct, setLoadingProduct] = useState(false);
  // Số sản phẩm gán trực tiếp vào từng category (cùng phạm vi user, search, hidden) — cộng dồn theo cây khi hiển thị
  const [directCounts, setDirectCounts] = useState<Record<string, number>>({});
  const [bestsellerCount, setBestsellerCount] = useState(0);
  // Nhánh gốc mở bằng mũi tên (xem số đếm của con mà không lọc)
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const debounceSearch = useDebounce(searchTerm, 500);
  const isAdmin = (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin);
  const canManageHidden =
    profile && [RoleType.Admin, RoleType.SuperAdmin, RoleType.ProductManager].includes(profile.role.name);
  const canExport =
    profile && [RoleType.Admin, RoleType.SuperAdmin, RoleType.Logistics, RoleType.Accountant].includes(profile.role.name);

  const updateParam = (patch: Record<string, string | undefined>, resetPage = true) => {
    const next = Object.fromEntries(searchParams);
    if (resetPage) next.page = '1';
    Object.entries(patch).forEach(([k, v]) => {
      if (v === undefined || v === '') delete next[k];
      else next[k] = v;
    });
    setSearchParams(next);
  };

  const hiddenParam = isAdmin
    ? isHidden
      ? `&isHidden=${isHidden === 'all' ? '' : isHidden}`
      : ''
    : '&isHidden=false';

  const getQuery = () => {
    return (
      `?page=${currentPage}&limit=${pageSize}` +
      `${currentCategory === BESTSELLER ? '&isBestseller=true' : currentCategory !== 'none' ? `&categoryId=${currentCategory}` : ''}` +
      `${debounceSearch ? `&search=${debounceSearch}` : ''}` +
      `${sortKey ? `&sort=${sortKey}&order=${sortOrder || 'desc'}` : ''}` +
      hiddenParam
    );
  };

  const fetchGetAllProduct = async () => {
    setLoadingProduct(true);
    try {
      const resp = await RepositoryRemote.catalog.getAllProducts(getQuery());
      const products: Product[] = resp?.data.data || [];
      setAllProducts(products);
      setProductTotal(resp.data.total);
      fetchPriceRanges(products.map((p) => p._id));
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingProduct(false);
  };

  const fetchCategoryCounts = async () => {
    try {
      const query = `?${debounceSearch ? `search=${debounceSearch}` : ''}${hiddenParam}`;
      const resp = await RepositoryRemote.catalog.getProductCategoryCounts(query);
      const counts: Record<string, number> = {};
      (resp?.data?.data || []).forEach((r: { categoryId: string; count: number }) => {
        counts[r.categoryId] = r.count;
      });
      setDirectCounts(counts);
      setBestsellerCount(resp?.data?.bestsellerCount ?? 0);
    } catch {
      setDirectCounts({});
      setBestsellerCount(0);
    }
  };

  const fetchPriceRanges = async (productIds: string[]) => {
    if (productIds.length === 0) {
      setPriceRanges({});
      return;
    }
    try {
      const resp = await RepositoryRemote.pricing.resolvePriceRanges({ productIds });
      const ranges: Record<string, { minPrice: number; maxPrice: number }> = {};
      (resp?.data?.data || []).forEach((r: { productId: string; minPrice: number; maxPrice: number }) => {
        ranges[r.productId] = { minPrice: r.minPrice, maxPrice: r.maxPrice };
      });
      setPriceRanges(ranges);
    } catch {
      setPriceRanges({});
    }
  };

  const handleGetAllCategories = async () => {
    try {
      const resp = await RepositoryRemote.catalog.getAllCategories();
      const categories: Category[] = resp?.data?.data || [];
      setCategoryTree(buildCategoryTree(categories));
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    handleGetAllCategories();
  }, []);

  useEffect(() => {
    fetchGetAllProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounceSearch, isHidden, currentCategory, currentPage, pageSize, sortKey, sortOrder]);

  useEffect(() => {
    fetchCategoryCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounceSearch, isHidden]);

  const handlePageChange = (pagination: TablePaginationConfig) => {
    updateParam(
      { page: String(pagination.current ?? 1), limit: String(pagination.pageSize ?? 24) },
      false,
    );
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await RepositoryRemote.catalog.deleteProduct(product._id);
      toast.success(t('catalog.deleteSuccess'));
      fetchGetAllProduct();
      fetchCategoryCounts();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleToggleBestseller = async (product: Product) => {
    try {
      await RepositoryRemote.catalog.setProductBestseller(product._id, { isBestseller: !product.isBestseller });
      toast.success(product.isBestseller ? t('catalog.bestsellerRemoved') : t('catalog.bestsellerAdded'));
      fetchGetAllProduct();
      fetchCategoryCounts();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  // Nhánh đang chọn: [gốc, cấp 2?, cấp 3?] chứa category hiện tại
  const activePath = useMemo(() => findCategoryPath(categoryTree, currentCategory), [categoryTree, currentCategory]);
  const activeParent = activePath[0];
  const activeSecond = activePath[1];

  // Tổng sản phẩm của mỗi category = trực tiếp + mọi con/cháu
  const totalCounts = useMemo(() => {
    const totals: Record<string, number> = {};
    const sum = (node: CategoryNode): number => {
      totals[node.id] = (directCounts[node.id] ?? 0) + node.children.reduce((acc, child) => acc + sum(child), 0);
      return totals[node.id];
    };
    categoryTree.forEach(sum);
    return totals;
  }, [categoryTree, directCounts]);
  const allCount = Object.values(directCounts).reduce((acc, n) => acc + n, 0);

  const countBadge = (n: number | undefined, active = false) => (
    <span
      className={cn(
        'shrink-0 rounded-full px-2 text-[11px] font-semibold tabular-nums',
        active
          ? 'bg-primary-500/15 text-primary-700 dark:text-primary-300'
          : n
            ? 'bg-black/[0.06] text-ink-secondary dark:bg-white/[0.1]'
            : 'text-ink-tertiary/70',
      )}
    >
      {n ?? 0}
    </span>
  );

  const chipCls = (active: boolean) =>
    cn(
      'shrink-0 whitespace-nowrap rounded-full border-0 px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer',
      active
        ? 'bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]'
        : 'bg-surface-raised text-ink-primary shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)] hover:bg-black/[0.04] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] dark:hover:bg-white/[0.06]',
    );

  const sideItemCls = (active: boolean) =>
    cn(
      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border-0 px-3 py-2 text-left text-[13.5px] transition-colors',
      active
        ? 'bg-primary-500/[0.08] font-semibold text-primary-700 dark:text-primary-400'
        : 'bg-transparent text-ink-secondary hover:bg-black/[0.04] hover:text-ink-primary dark:hover:bg-white/[0.06]',
    );

  const sortValue = sortKey ? `${sortKey}:${sortOrder || 'desc'}` : 'updatedAt:desc';
  const hasFilters =
    currentCategory !== 'none' || !!searchTerm || !!sortKey || (!!canManageHidden && isHidden !== 'false');
  const resetFilters = () => {
    setSearchTerm('');
    updateParam({ category: undefined, sort: undefined, order: undefined, isHidden: undefined, search: undefined });
  };

  return (
    <div className="pb-12">
      {(canExport || isAdmin) && (
        <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
          {canExport && (
            <>
              <button
                type="button"
                onClick={() =>
                  (window.location.href = `${CONFIG.API_URL}/${CONFIG.API_VERSION}/products/export`)
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-[13px] font-medium transition-colors bg-surface-raised text-ink-primary shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)] hover:bg-black/[0.04] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]"
              >
                <FileDown size={16} /> {t('catalog.exportAll')}
              </button>
              <button
                type="button"
                onClick={() =>
                  (window.location.href = `${CONFIG.API_URL}/${CONFIG.API_VERSION}/products/export${getQuery()}`)
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-[13px] font-medium transition-colors bg-surface-raised text-ink-primary shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)] hover:bg-black/[0.04] dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]"
              >
                <FileDown size={16} /> {t('catalog.exportFiltered')}
              </button>
            </>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate(PATHS.PRODUCT_CREATE)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-0 px-4 text-[13px] font-medium transition-colors bg-primary-600 text-white hover:bg-primary-500"
            >
              <Plus size={16} /> {t('catalog.newProduct')}
            </button>
          )}
        </div>
      )}

      {/* ── Hero tìm kiếm ─────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-brand-soft px-5 py-10 text-center ring-1 ring-primary-100 dark:bg-none dark:bg-surface-raised dark:ring-white/[0.08] sm:px-10 sm:py-14">
        <span aria-hidden className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-primary-500/20 blur-2xl" />
        <span aria-hidden className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-sky-400/25 blur-2xl" />
        <p className="relative inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-primary-600 dark:text-primary-400">
          <Sparkles size={14} /> {t('catalog.heroBadge')}
        </p>
        <h1 className="relative mx-auto mt-3 max-w-4xl text-balance text-[32px] font-bold leading-[1.05] tracking-[-0.03em] text-ink-primary sm:text-[48px] lg:text-[56px]">
          {t('catalog.heroTitle')}
        </h1>
        <p className="relative mx-auto mt-3 max-w-xl text-[15px] leading-snug text-ink-secondary sm:text-[17px]">
          <Trans
            i18nKey="catalog.heroSubtitle"
            values={{ total: productTotal.toLocaleString() }}
            components={{ b: <span className="font-semibold text-ink-primary" /> }}
          />
        </p>
        <div className="relative mx-auto mt-7 max-w-[680px]">
          <Search size={18} className="absolute left-5 top-1/2 z-10 -translate-y-1/2 text-ink-tertiary" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('catalog.searchPlaceholder')}
            aria-label={t('catalog.searchLabel')}
            className="h-14 rounded-full border-0 bg-surface-raised pl-12 pr-5 text-[16px] shadow-card dark:bg-surface-subtle"
          />
        </div>
        {categoryTree.length > 0 && (
          <div className="relative mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[12px]">
            <span className="text-ink-tertiary">{t('catalog.popular')}</span>
            {categoryTree.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParam({ category: cat.id })}
                className="cursor-pointer rounded-full border-0 bg-black/[0.06] px-3 py-1 font-medium text-ink-secondary transition-colors hover:bg-primary-600 hover:text-white dark:bg-white/[0.1]"
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ── Tiêu đề khu danh sách ─────────────────────────────── */}
      <div className="mt-12 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-primary-600 dark:text-primary-400">
            {t('catalog.allProducts')}
          </p>
          <h2 className="mt-1 text-[28px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">
            {t('catalog.browseTitle')}
          </h2>
        </div>
        <p className="max-w-sm text-[14px] text-ink-secondary md:text-right">
          {t('catalog.browseDesc')}
        </p>
      </div>

      {/* Mobile / tablet: chip danh mục */}
      <div className="mt-6 lg:hidden">
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            className={chipCls(currentCategory === 'none')}
            onClick={() => updateParam({ category: undefined })}
          >
            {t('catalog.allProducts')} <span className="ml-1 tabular-nums opacity-60">{allCount}</span>
          </button>
          {(bestsellerCount > 0 || currentCategory === BESTSELLER) && (
            <button
              type="button"
              className={cn(chipCls(currentCategory === BESTSELLER), 'inline-flex items-center gap-1')}
              onClick={() => updateParam({ category: BESTSELLER })}
            >
              <Flame size={15} weight="fill" className="text-[#FF6B00]" />
              {t('catalog.bestseller')} <span className="ml-1 tabular-nums opacity-60">{bestsellerCount}</span>
            </button>
          )}
          {categoryTree.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={chipCls(activeParent?.id === cat.id)}
              onClick={() => updateParam({ category: cat.id })}
            >
              {cat.name} <span className="ml-1 tabular-nums opacity-60">{totalCounts[cat.id] ?? 0}</span>
            </button>
          ))}
        </div>
        {[activeParent, activeSecond].map(
          (level, i) =>
            level &&
            level.children.length > 0 && (
              <div key={level.id} className={cn('flex flex-wrap items-center gap-1', i === 0 ? 'mt-3' : 'mt-1 border-t border-surface-border pt-1')}>
                {[{ id: level.id, name: t('catalog.allOf', { name: level.name }) }, ...level.children].map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => updateParam({ category: child.id })}
                    className={cn(
                      'cursor-pointer rounded-full border-0 bg-transparent px-3 py-1 text-[13px] transition-colors',
                      currentCategory === child.id || (child.id !== level.id && activePath.some((n) => n.id === child.id))
                        ? 'font-semibold text-ink-primary'
                        : 'text-primary-600 hover:underline dark:text-primary-400',
                    )}
                  >
                    {child.name}
                    <span className="ml-1 text-[11px] tabular-nums text-ink-tertiary">{totalCounts[child.id] ?? 0}</span>
                  </button>
                ))}
              </div>
            ),
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* ── Cột lọc (desktop) ───────────────────────────────── */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-[18px] bg-surface-raised ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
            <div className="border-b border-surface-border px-4 py-4">
              <p className="text-[14px] font-semibold text-ink-primary">{t('catalog.filterTitle')}</p>
              <p className="text-[12px] text-ink-tertiary">{t('catalog.filterSubtitle')}</p>
            </div>
            <div className="px-2 py-3">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-tertiary">
                {t('catalog.categories')}
              </p>
              <button
                type="button"
                className={sideItemCls(currentCategory === 'none')}
                onClick={() => updateParam({ category: undefined })}
              >
                {t('catalog.allProducts')}
                {countBadge(allCount, currentCategory === 'none')}
              </button>
              {(bestsellerCount > 0 || currentCategory === BESTSELLER) && (
                <button
                  type="button"
                  className={sideItemCls(currentCategory === BESTSELLER)}
                  onClick={() => updateParam({ category: BESTSELLER })}
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5">
                    <Flame size={16} weight="fill" className="shrink-0 text-[#FF6B00]" />
                    <span className="truncate">{t('catalog.bestseller')}</span>
                  </span>
                  {countBadge(bestsellerCount, currentCategory === BESTSELLER)}
                </button>
              )}
              {categoryTree.map((cat) => {
                const open = activeParent?.id === cat.id || expanded.has(cat.id);
                return (
                  <div key={cat.id}>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        className={cn(sideItemCls(currentCategory === cat.id), 'min-w-0 flex-1')}
                        onClick={() => updateParam({ category: cat.id })}
                      >
                        <span className="truncate">{cat.name}</span>
                        {countBadge(totalCounts[cat.id], currentCategory === cat.id)}
                      </button>
                      {cat.children.length > 0 && (
                        <button
                          type="button"
                          aria-label={open ? t('catalog.collapse', { name: cat.name }) : t('catalog.expand', { name: cat.name })}
                          aria-expanded={open}
                          disabled={activeParent?.id === cat.id}
                          onClick={() =>
                            setExpanded((prev) => {
                              const next = new Set(prev);
                              if (next.has(cat.id)) next.delete(cat.id);
                              else next.add(cat.id);
                              return next;
                            })
                          }
                          className="grid h-8 w-7 shrink-0 cursor-pointer place-items-center rounded-[8px] border-0 bg-transparent text-ink-tertiary transition-colors hover:bg-black/[0.04] hover:text-ink-primary disabled:cursor-default disabled:hover:bg-transparent dark:hover:bg-white/[0.06]"
                        >
                          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                      )}
                    </div>
                    {open && cat.children.length > 0 && (
                      <div className="ml-3 border-l border-surface-border pl-1">
                        {cat.children.map((child) =>
                          child.children.length > 0 ? (
                            <div key={child.id} className="mt-1.5 first:mt-0">
                              <button
                                type="button"
                                className={cn(
                                  sideItemCls(currentCategory === child.id),
                                  'py-1.5 text-[12.5px] font-semibold',
                                  currentCategory !== child.id && 'text-ink-primary',
                                )}
                                onClick={() => updateParam({ category: child.id })}
                              >
                                <span className="truncate">{child.name}</span>
                                {countBadge(totalCounts[child.id], currentCategory === child.id)}
                              </button>
                              {child.children.map((leaf) => (
                                <button
                                  key={leaf.id}
                                  type="button"
                                  className={cn(sideItemCls(currentCategory === leaf.id), 'py-1.5 pl-5')}
                                  onClick={() => updateParam({ category: leaf.id })}
                                >
                                  <span className="truncate">{leaf.name}</span>
                                  {countBadge(totalCounts[leaf.id], currentCategory === leaf.id)}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <button
                              key={child.id}
                              type="button"
                              className={sideItemCls(currentCategory === child.id)}
                              onClick={() => updateParam({ category: child.id })}
                            >
                              <span className="truncate">{child.name}</span>
                              {countBadge(totalCounts[child.id], currentCategory === child.id)}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="border-t border-surface-border p-3">
              <button
                type="button"
                disabled={!hasFilters}
                onClick={resetFilters}
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 bg-transparent text-[13px] font-medium text-ink-secondary shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)] transition-colors hover:bg-black/[0.04] disabled:cursor-not-allowed disabled:opacity-40 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.15)]"
              >
                <RotateCcw size={14} /> {t('catalog.resetFilters')}
              </button>
            </div>
          </div>
        </aside>

        {/* ── Kết quả ─────────────────────────────────────────── */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[13px] text-ink-secondary">
              <Trans
                i18nKey="catalog.productsFound"
                values={{ total: productTotal.toLocaleString() }}
                components={{ b: <span className="font-semibold text-ink-primary" /> }}
              />
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {canManageHidden && (
                <Select
                  value={isHidden}
                  onChange={(v) => updateParam({ isHidden: v })}
                  className="w-[130px] rounded-full"
                  options={[
                    { label: t('catalog.visibility.all'), value: 'all' },
                    { label: t('catalog.visibility.hidden'), value: 'true' },
                    { label: t('catalog.visibility.visible'), value: 'false' },
                  ]}
                />
              )}
              <span className="text-[13px] text-ink-tertiary">{t('catalog.sortBy')}</span>
              <Select
                value={sortValue}
                onChange={(v: string) => {
                  const [key, order] = v.split(':');
                  updateParam(key === 'updatedAt' ? { sort: undefined, order: undefined } : { sort: key, order });
                }}
                className="w-[180px] rounded-full"
                options={[
                  { label: t('catalog.sort.updated'), value: 'updatedAt:desc' },
                  { label: t('catalog.sort.newest'), value: 'createdAt:desc' },
                  { label: t('catalog.sort.priceAsc'), value: 'minPrice:asc' },
                  { label: t('catalog.sort.priceDesc'), value: 'minPrice:desc' },
                  { label: t('catalog.sort.nameAsc'), value: 'title:asc' },
                ]}
              />
            </div>
          </div>

          <Spin spinning={loadingProduct}>
            {allProducts.length > 0 ? (
              <>
                <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {allProducts.map((product, i) => (
                    <ProductGalleryCard
                      key={product._id}
                      product={priceRanges[product._id] ? { ...product, ...priceRanges[product._id] } : product}
                      index={i}
                      isAdmin={isAdmin}
                      onEdit={(p) => navigate(`/products/edit/${p._id}`)}
                      onDelete={handleDeleteProduct}
                      onToggleBestseller={handleToggleBestseller}
                    />
                  ))}
                </ul>
                <div className="mt-9 flex justify-center md:justify-end">
                  <Pagination
                    current={parseInt(currentPage)}
                    total={productTotal}
                    pageSize={parseInt(pageSize)}
                    onChange={(page, size) => handlePageChange({ current: page, pageSize: size })}
                    showSizeChanger
                  />
                </div>
              </>
            ) : (
              !loadingProduct && (
                <div className="mt-5 flex flex-col items-center justify-center rounded-[22px] bg-surface-raised py-20 text-center ring-1 ring-black/[0.06] dark:ring-white/[0.08]">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-subtle text-ink-tertiary">
                    <PackageOpen size={30} />
                  </div>
                  <p className="mt-4 text-[21px] font-semibold text-ink-primary">{t('catalog.emptyTitle')}</p>
                  <p className="mt-1 max-w-xs text-sm text-ink-tertiary">
                    {t('catalog.emptyDesc')}
                  </p>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent text-[14px] font-medium text-primary-600 hover:underline dark:text-primary-400"
                    >
                      <RotateCcw size={14} /> {t('catalog.resetFilters')}
                    </button>
                  )}
                </div>
              )
            )}
          </Spin>
        </div>
      </div>
    </div>
  );
};

export default Catalogs;

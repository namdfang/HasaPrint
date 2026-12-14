import React from 'react';
import dayjs from 'dayjs';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import {
  SupplierGroupStatus,
  type Category,
  type Provider,
  type SupplierGroup as SupplierGroupLoose,
  type SupplierGroupDetail as SupplierGroupDetailLoose,
  type SupplierPushStatus,
  type SupplierSyncStatus,
} from 'shared';

import { AlertTriangle, ExternalLink, RefreshCw, Search, Sparkles } from '@/components/icons';

import { Button, Drawer, Popconfirm, Select, Table, Tag, type TablePaginationConfig } from '@/components/compat';
import { Input } from '@/components/ui/input';

import { RepositoryRemote } from '@/services';

import { HtmlBlock } from '@/components/products/ProductDescription';

import { handleAxiosError } from '@/utils';
import { buildCategoryOptions } from '@/utils/category';

// Kiểu zod suy ra từ shared ở web để mọi trường optional — API luôn trả đủ các trường bắt buộc
type Strict<T> = T extends Date
  ? T
  : T extends (infer U)[]
    ? Strict<U>[]
    : T extends object
      ? { [K in keyof T]-?: Strict<T[K]> }
      : T;
type SupplierGroup = Strict<SupplierGroupLoose>;
type SupplierGroupDetail = Strict<SupplierGroupDetailLoose>;
type PreviewVariant = SupplierGroupDetail['preview']['variants'][number];

const STATUS_COLOR: Record<string, string> = {
  [SupplierGroupStatus.Draft]: 'default',
  [SupplierGroupStatus.Published]: 'green',
  [SupplierGroupStatus.Ignored]: 'orange',
};

// Provider mặc định khi nhóm chưa chọn provider
const DEFAULT_PROVIDER_NAME = 'mprint';

const usd = (value: number) => `$${value.toFixed(2)}`;
const rate = (value: number | null | undefined) => (value == null ? '—' : `${Math.round(value * 100)}%`);

export default function SupplierCatalogTool() {
  const { t } = useTranslation();
  const [sync, setSync] = React.useState<SupplierSyncStatus | null>(null);
  const [groups, setGroups] = React.useState<SupplierGroup[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState<string>('');
  const [onlyChanges, setOnlyChanges] = React.useState(false);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [providers, setProviders] = React.useState<Provider[]>([]);
  const [push, setPush] = React.useState<SupplierPushStatus | null>(null);
  const [showPushResults, setShowPushResults] = React.useState(false);

  const fetchGroups = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);
      if (onlyChanges) params.set('hasChanges', 'true');
      const resp = await RepositoryRemote.supplierCatalog.getGroups(`?${params.toString()}`);
      setGroups(resp?.data?.data ?? []);
      setTotal(resp?.data?.total ?? 0);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, status, onlyChanges]);

  const fetchSync = React.useCallback(async () => {
    try {
      const resp = await RepositoryRemote.supplierCatalog.getSyncStatus();
      setSync(resp?.data?.data ?? null);
      return resp?.data?.data as SupplierSyncStatus | null;
    } catch (error) {
      handleAxiosError(error);
      return null;
    }
  }, []);

  React.useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const fetchCategories = React.useCallback(async () => {
    try {
      const resp = await RepositoryRemote.catalog.getAllCategories();
      setCategories(resp?.data?.data ?? []);
    } catch (error) {
      handleAxiosError(error);
    }
  }, []);

  const fetchPush = React.useCallback(async () => {
    try {
      const resp = await RepositoryRemote.supplierCatalog.getPushStatus();
      const data = (resp?.data?.data ?? null) as SupplierPushStatus | null;
      setPush(data);
      return data;
    } catch (error) {
      handleAxiosError(error);
      return null;
    }
  }, []);

  React.useEffect(() => {
    fetchSync();
    fetchPush();
    fetchCategories();
    (async () => {
      try {
        const resp = await RepositoryRemote.providers.getProviders('?limit=50');
        setProviders(resp?.data?.data ?? []);
      } catch (error) {
        handleAxiosError(error);
      }
    })();
  }, []);

  React.useEffect(() => {
    if (!sync?.running) return undefined;
    const timer = window.setInterval(async () => {
      const next = await fetchSync();
      if (next && !next.running) {
        window.clearInterval(timer);
        fetchGroups();
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [sync?.running]);

  React.useEffect(() => {
    if (!push?.running) return undefined;
    const timer = window.setInterval(async () => {
      const next = await fetchPush();
      if (next && !next.running) {
        window.clearInterval(timer);
        const failed = next.results.filter((result) => !result.ok).length;
        if (failed) toast.error(t('supplierCatalog.bulkPushDoneFailed', { ok: next.results.length - failed, failed }));
        else toast.success(t('supplierCatalog.bulkPushDone', { count: next.results.length }));
        setShowPushResults(failed > 0);
        await fetchCategories();
        fetchGroups();
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [push?.running]);

  const startSync = async () => {
    try {
      const resp = await RepositoryRemote.supplierCatalog.startSync();
      setSync(resp?.data?.data ?? null);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const mergeSelected = async () => {
    try {
      await RepositoryRemote.supplierCatalog.mergeGroups(selected);
      toast.success(t('supplierCatalog.merged'));
      setSelected([]);
      fetchGroups();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const applyCategories = async () => {
    try {
      const resp = await RepositoryRemote.supplierCatalog.applyCategories(selected.length ? { groupIds: selected } : {});
      const result = resp?.data?.data;
      toast.success(t('supplierCatalog.categoriesApplied', { count: result?.updated ?? 0 }), {
        description: result?.createdCategories?.length
          ? t('supplierCatalog.categoriesCreated', { names: result.createdCategories.join(', ') })
          : undefined,
      });
      setSelected([]);
      await fetchCategories();
      fetchGroups();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const pushSelected = async () => {
    try {
      const resp = await RepositoryRemote.supplierCatalog.pushMany({ groupIds: selected, providerId: bulkProviderId });
      setPush(resp?.data?.data ?? null);
      setShowPushResults(false);
      setSelected([]);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const categoryOptions = React.useMemo(() => buildCategoryOptions(categories), [categories]);
  const categoryLabel = React.useMemo(
    () => new Map(categoryOptions.map((option) => [option.value, option.label])),
    [categoryOptions],
  );
  const providerOptions = providers.map((provider) => ({ value: provider._id, label: provider.name }));
  const defaultProviderId =
    providers.find((provider) => provider.name.trim().toLowerCase() === DEFAULT_PROVIDER_NAME)?._id ?? '';
  const bulkProviderId = defaultProviderId || providers[0]?._id || '';
  const bulkProviderName = providers.find((provider) => provider._id === bulkProviderId)?.name ?? '';
  const failedPushes = push?.results.filter((result) => !result.ok) ?? [];

  const columns = [
    {
      title: t('supplierCatalog.col.product'),
      key: 'title',
      render: (_: unknown, group: SupplierGroup) => (
        <button type="button" className="flex items-center gap-3 text-left" onClick={() => setOpenId(group._id)}>
          {group.image ? (
            <img src={group.image} alt="" className="h-12 w-12 rounded-lg object-cover" loading="lazy" />
          ) : (
            <div className="h-12 w-12 rounded-lg bg-surface-subtle" />
          )}
          <div className="min-w-0">
            <div className="font-medium text-ink-primary">{group.title}</div>
            {(group.issues.length > 0 || group.changes.length > 0) && (
              <div className="mt-0.5 flex items-center gap-1 text-xs text-[#FF9F0A]">
                <AlertTriangle size={12} />
                {group.changes.length > 0 ? t('supplierCatalog.hasChanges') : group.issues[0]}
              </div>
            )}
          </div>
        </button>
      ),
    },
    {
      title: t('supplierCatalog.col.listings'),
      key: 'listingCount',
      width: 110,
      render: (_: unknown, group: SupplierGroup) => `${group.listingCount} · ${group.factoryCount}F`,
    },
    {
      title: t('supplierCatalog.col.category'),
      key: 'category',
      width: 240,
      render: (_: unknown, group: SupplierGroup) =>
        group.categoryId ? (
          <span className="text-sm text-ink-primary">{categoryLabel.get(group.categoryId) ?? '—'}</span>
        ) : group.suggestedCategory ? (
          <span className="text-sm text-ink-tertiary">
            {t('supplierCatalog.suggested')}: {group.suggestedCategory.path}
            {group.suggestedCategory.isNew && (
              <Tag color="blue" className="ml-1">
                {t('supplierCatalog.newCategory')}
              </Tag>
            )}
          </span>
        ) : (
          <span className="text-sm text-ink-tertiary">{t('supplierCatalog.noSuggestion')}</span>
        ),
    },
    {
      title: t('supplierCatalog.col.price'),
      key: 'price',
      width: 150,
      render: (_: unknown, group: SupplierGroup) =>
        group.minPriceUsd === group.maxPriceUsd
          ? usd(group.minPriceUsd)
          : `${usd(group.minPriceUsd)} – ${usd(group.maxPriceUsd)}`,
    },
    {
      title: t('supplierCatalog.col.status'),
      key: 'status',
      width: 120,
      render: (_: unknown, group: SupplierGroup) => (
        <Tag color={STATUS_COLOR[group.status ?? '']}>{t(`supplierCatalog.status.${group.status}`)}</Tag>
      ),
    },
    {
      title: t('supplierCatalog.col.pushed'),
      key: 'lastPushedAt',
      width: 140,
      render: (_: unknown, group: SupplierGroup) =>
        group.lastPushedAt ? dayjs(group.lastPushedAt).format('DD/MM/YYYY') : '—',
    },
  ];

  const progress = sync?.running
    ? `${t(`supplierCatalog.step.${sync.step}`, { defaultValue: sync.step })}${sync.total ? ` ${sync.done}/${sync.total}` : ''}`
    : sync?.finishedAt
      ? t('supplierCatalog.lastSync', { time: dayjs(sync.finishedAt).format('DD/MM/YYYY HH:mm') })
      : t('supplierCatalog.neverSynced');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-subtle p-4">
        <div className="min-w-0 flex-1">
          <div className="font-medium text-ink-primary">{t('supplierCatalog.title')}</div>
          <div className="text-sm text-ink-secondary">
            {progress}
            {sync?.error ? <span className="ml-2 text-[#FF3B30]">{sync.error}</span> : null}
          </div>
        </div>
        {push?.running && (
          <div className="text-sm text-ink-secondary">
            {t('supplierCatalog.bulkPushProgress', { done: push.done, total: push.total })}
          </div>
        )}
        <Button type="primary" icon={<RefreshCw size={16} />} loading={!!sync?.running} onClick={startSync}>
          {t('supplierCatalog.sync')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-tertiary" />
          <Input
            className="pl-9"
            placeholder={t('supplierCatalog.searchPlaceholder')}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          className="w-44"
          value={status}
          onChange={(value: string) => {
            setStatus(value ?? '');
            setPage(1);
          }}
          options={[
            { value: '', label: t('supplierCatalog.allStatus') },
            ...Object.values(SupplierGroupStatus).map((value) => ({
              value,
              label: t(`supplierCatalog.status.${value}`),
            })),
          ]}
        />
        <Button type={onlyChanges ? 'primary' : 'default'} onClick={() => setOnlyChanges((value) => !value)}>
          {t('supplierCatalog.onlyChanges')}
        </Button>
        <div className="flex-1" />
        <Popconfirm
          title={
            selected.length
              ? t('supplierCatalog.applyCategoriesConfirmSelected', { count: selected.length })
              : t('supplierCatalog.applyCategoriesConfirm')
          }
          onConfirm={applyCategories}
        >
          <Button icon={<Sparkles size={16} />}>
            {selected.length
              ? t('supplierCatalog.applyCategoriesSelected', { count: selected.length })
              : t('supplierCatalog.applyCategories')}
          </Button>
        </Popconfirm>
        {selected.length >= 1 && (
          <Popconfirm
            title={t('supplierCatalog.bulkPushConfirm', { count: selected.length, provider: bulkProviderName })}
            onConfirm={pushSelected}
          >
            <Button type="primary" disabled={!!push?.running || !bulkProviderId}>
              {t('supplierCatalog.bulkPush', { count: selected.length })}
            </Button>
          </Popconfirm>
        )}
        {selected.length >= 2 && (
          <Popconfirm title={t('supplierCatalog.mergeConfirm', { count: selected.length })} onConfirm={mergeSelected}>
            <Button>{t('supplierCatalog.merge', { count: selected.length })}</Button>
          </Popconfirm>
        )}
      </div>

      {showPushResults && failedPushes.length > 0 && (
        <Block title={t('supplierCatalog.bulkPushFailed', { count: failedPushes.length })} tone="warn">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {failedPushes.map((result) => (
              <li key={result.groupId}>
                <button type="button" className="font-medium underline" onClick={() => setOpenId(result.groupId)}>
                  {result.title}
                </button>
                : {result.message}
              </li>
            ))}
          </ul>
          <Button size="small" className="mt-2" onClick={() => setShowPushResults(false)}>
            {t('supplierCatalog.dismiss')}
          </Button>
        </Block>
      )}

      <Table
        rowKey="_id"
        loading={loading}
        columns={columns}
        dataSource={groups}
        rowSelection={{ selectedRowKeys: selected, onChange: (keys) => setSelected(keys as string[]) }}
        pagination={{ current: page, pageSize, total, showSizeChanger: true }}
        onChange={(pagination: TablePaginationConfig) => {
          setPage(pagination.current ?? 1);
          setPageSize(pagination.pageSize ?? 20);
        }}
      />

      <GroupDrawer
        groupId={openId}
        categoryOptions={categoryOptions}
        providerOptions={providerOptions}
        defaultProviderId={defaultProviderId}
        onClose={() => setOpenId(null)}
        onChanged={fetchGroups}
        onCategoriesChanged={fetchCategories}
      />
    </div>
  );
}

interface GroupDrawerProps {
  groupId: string | null;
  categoryOptions: { value: string; label: string }[];
  providerOptions: { value: string; label: string }[];
  defaultProviderId: string;
  onClose: () => void;
  onChanged: () => void;
  onCategoriesChanged: () => Promise<void>;
}

function GroupDrawer({
  groupId,
  categoryOptions,
  providerOptions,
  defaultProviderId,
  onClose,
  onChanged,
  onCategoriesChanged,
}: GroupDrawerProps) {
  const { t } = useTranslation();
  const [group, setGroup] = React.useState<SupplierGroupDetail | null>(null);
  const [title, setTitle] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [providerId, setProviderId] = React.useState('');
  const [splitIds, setSplitIds] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async (id: string) => {
    try {
      const resp = await RepositoryRemote.supplierCatalog.getGroup(id);
      const data = resp?.data?.data as SupplierGroupDetail;
      setGroup(data);
      setTitle(data.title);
      setCategoryId(data.categoryId || (data.suggestedCategory?.isNew ? '' : (data.suggestedCategory?.categoryId ?? '')));
      setProviderId(data.providerId || defaultProviderId);
      setSplitIds([]);
    } catch (error) {
      handleAxiosError(error);
    }
  }, [defaultProviderId]);

  React.useEffect(() => {
    if (defaultProviderId) setProviderId((current) => current || defaultProviderId);
  }, [defaultProviderId]);

  React.useEffect(() => {
    setGroup(null);
    if (groupId) load(groupId);
  }, [groupId]);

  const run = async (action: () => Promise<unknown>, message: string) => {
    if (!groupId) return;
    setBusy(true);
    try {
      await action();
      toast.success(message);
      await load(groupId);
      onChanged();
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(
      () =>
        RepositoryRemote.supplierCatalog.updateGroup(groupId!, {
          title,
          ...(categoryId ? { categoryId } : {}),
          ...(providerId ? { providerId } : {}),
        }),
      t('supplierCatalog.saved'),
    );

  const push = async () => {
    if (!groupId) return;
    setBusy(true);
    try {
      if (title !== group?.title) await RepositoryRemote.supplierCatalog.updateGroup(groupId, { title });
      const resp = await RepositoryRemote.supplierCatalog.pushGroup(groupId, { categoryId, providerId });
      const result = resp?.data?.data;
      toast.success(
        t(result?.created ? 'supplierCatalog.pushedNew' : 'supplierCatalog.pushedUpdate', {
          count: result?.variantCount ?? 0,
        }),
      );
      await load(groupId);
      onChanged();
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setBusy(false);
    }
  };

  const toggleIgnore = () =>
    run(
      () =>
        RepositoryRemote.supplierCatalog.updateGroup(groupId!, {
          status: group?.status === SupplierGroupStatus.Ignored ? SupplierGroupStatus.Draft : SupplierGroupStatus.Ignored,
        }),
      t('supplierCatalog.saved'),
    );

  const createSuggestedCategory = () =>
    run(async () => {
      await RepositoryRemote.supplierCatalog.applyCategories({ groupIds: [groupId!], overwrite: true });
      await onCategoriesChanged();
    }, t('supplierCatalog.categoriesApplied', { count: 1 }));

  const preview = group?.preview;
  const suggestion = group?.suggestedCategory;

  return (
    <Drawer
      open={!!groupId}
      onClose={onClose}
      width={980}
      title={group?.title ?? t('supplierCatalog.loading')}
      extra={
        group?.productId ? (
          <a
            className="inline-flex items-center gap-1 text-sm text-primary-500"
            href={`/product/${group.productId}/${encodeURIComponent(group.title.toLowerCase().replace(/\s/g, '-'))}`}
            target="_blank"
            rel="noreferrer"
          >
            {t('supplierCatalog.viewProduct')} <ExternalLink size={14} />
          </a>
        ) : null
      }
    >
      {!group || !preview ? null : (
        <div className="space-y-6">
          {group.changes.length > 0 && (
            <Block title={t('supplierCatalog.changes')} tone="warn">
              <ul className="list-disc pl-5 text-sm">
                {group.changes.map((change) => (
                  <li key={change}>{change}</li>
                ))}
              </ul>
            </Block>
          )}

          <Block title={t('supplierCatalog.publish')}>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="space-y-1 text-sm md:col-span-3">
                <span className="text-ink-secondary">{t('supplierCatalog.productTitle')}</span>
                <Input value={title} onChange={(event) => setTitle(event.target.value)} />
              </label>
              <label className="space-y-1 text-sm md:col-span-2">
                <span className="text-ink-secondary">{t('supplierCatalog.category')}</span>
                <Select
                  showSearch
                  className="w-full"
                  value={categoryId || undefined}
                  onChange={(value: string) => setCategoryId(value ?? '')}
                  options={categoryOptions}
                  placeholder={t('supplierCatalog.category')}
                />
                {suggestion && suggestion.categoryId !== categoryId && (
                  <span className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                    <Sparkles size={12} />
                    {t('supplierCatalog.suggested')}: {suggestion.path}
                    {suggestion.isNew && <Tag color="blue">{t('supplierCatalog.newCategory')}</Tag>}
                    {suggestion.isNew ? (
                      <Button size="small" disabled={busy} onClick={createSuggestedCategory}>
                        {t('supplierCatalog.createAndUse')}
                      </Button>
                    ) : (
                      <Button size="small" onClick={() => setCategoryId(suggestion.categoryId)}>
                        {t('supplierCatalog.useSuggestion')}
                      </Button>
                    )}
                  </span>
                )}
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-ink-secondary">{t('supplierCatalog.provider')}</span>
                <Select
                  className="w-full"
                  value={providerId || undefined}
                  onChange={(value: string) => setProviderId(value ?? '')}
                  options={providerOptions}
                  placeholder={t('supplierCatalog.provider')}
                />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="primary"
                loading={busy}
                disabled={!categoryId || !providerId || group.status === SupplierGroupStatus.Ignored}
                onClick={push}
              >
                {group.productId ? t('supplierCatalog.pushUpdate') : t('supplierCatalog.pushNew')}
              </Button>
              <Button disabled={busy} onClick={save}>
                {t('supplierCatalog.save')}
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  run(() => RepositoryRemote.supplierCatalog.refreshPrices(groupId!), t('supplierCatalog.pricesRefreshed'))
                }
              >
                {t('supplierCatalog.refreshPrices')}
              </Button>
              {!group.productId && (
                <Button disabled={busy} onClick={toggleIgnore}>
                  {group.status === SupplierGroupStatus.Ignored ? t('supplierCatalog.unignore') : t('supplierCatalog.ignore')}
                </Button>
              )}
            </div>
            {group.productId && <p className="mt-2 text-xs text-ink-secondary">{t('supplierCatalog.pushHint')}</p>}
          </Block>

          {preview.warnings.length > 0 && (
            <Block title={t('supplierCatalog.warnings')} tone="warn">
              <ul className="list-disc pl-5 text-sm">
                {preview.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Block>
          )}

          <Block title={t('supplierCatalog.factories')}>
            <div className="flex flex-wrap gap-2">
              {preview.factories.map((factory, index) => (
                <div key={factory.label} className="rounded-xl bg-white px-3 py-2 text-sm dark:bg-surface-raised">
                  <div className="font-medium">
                    {factory.label}
                    {index === 0 && <span className="ml-1 text-xs text-primary-500">{t('supplierCatalog.default')}</span>}
                  </div>
                  {factory.shipFrom && <div className="text-xs text-ink-secondary">{factory.shipFrom}</div>}
                  <div className="text-xs text-ink-secondary">
                    {t('supplierCatalog.rate24h')}: {rate(factory.rate24h)}
                    {factory.productionDays ? ` · ${factory.productionDays}` : ''}
                  </div>
                  <div className="text-xs text-ink-secondary">{factory.sides.join(', ')}</div>
                </div>
              ))}
            </div>
          </Block>

          <Block title={t('supplierCatalog.modifiers')}>
            <div className="grid gap-4 text-sm md:grid-cols-2">
              <div>
                <div className="mb-1 text-ink-secondary">{t('supplierCatalog.printSide')}</div>
                {preview.printSides.length === 0
                  ? '—'
                  : preview.printSides.map((side) => (
                      <div key={side.name} className="flex justify-between">
                        <span>{side.name}</span>
                        <span>+{usd(side.priceDelta)}</span>
                      </div>
                    ))}
              </div>
              <div>
                <div className="mb-1 text-ink-secondary">{t('supplierCatalog.shipping')}</div>
                {preview.shippingMethods.map((method) => (
                  <div key={method.name} className="flex justify-between">
                    <span>{method.name}</span>
                    <span>+{usd(method.shippingFee)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Block>

          <Block title={t('supplierCatalog.variants', { count: preview.variants.length })}>
            <Table
              rowKey="sku"
              size="small"
              dataSource={preview.variants}
              pagination={{ pageSize: 15 }}
              columns={[
                { title: 'SKU', dataIndex: 'sku', key: 'sku' },
                ...preview.optionNames.map((name, index) => ({
                  title: name,
                  key: name,
                  render: (_: unknown, variant: PreviewVariant) =>
                    variant.options[index],
                })),
                {
                  title: t('supplierCatalog.col.price'),
                  key: 'price',
                  render: (_: unknown, variant: PreviewVariant) => (
                    <span className={variant.estimated ? 'text-[#FF9F0A]' : undefined}>
                      {usd(variant.price)}
                      <span className="ml-1 text-xs text-ink-secondary">({usd(variant.providerPrice)})</span>
                    </span>
                  ),
                },
                {
                  title: t('supplierCatalog.rate24h'),
                  key: 'rate24h',
                  render: (_: unknown, variant: PreviewVariant) =>
                    rate(variant.rate24h),
                },
              ]}
            />
            <p className="mt-2 text-xs text-ink-secondary">{t('supplierCatalog.priceNote')}</p>
          </Block>

          <Block title={t('supplierCatalog.listings', { count: group.listings.length })}>
            <div className="divide-y divide-black/5 dark:divide-white/10">
              {group.listings.map((listing) => (
                <label key={listing._id} className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={splitIds.includes(listing._id)}
                    onChange={(event) =>
                      setSplitIds((ids) =>
                        event.target.checked ? [...ids, listing._id] : ids.filter((id) => id !== listing._id),
                      )
                    }
                  />
                  {listing.image ? (
                    <img src={listing.image} alt="" className="h-10 w-10 rounded-lg object-cover" loading="lazy" />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{listing.title}</div>
                    <div className="text-xs text-ink-secondary">
                      {listing.factoryLabel} · {listing.printSide ?? t('supplierCatalog.noSide')} ·{' '}
                      {listing.colors.length} {t('supplierCatalog.colors')} · {listing.sizes.join(', ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div>{usd(listing.priceUsd)}</div>
                    <div className="text-xs text-ink-secondary">{rate(listing.rate24h)}</div>
                  </div>
                </label>
              ))}
            </div>
            {splitIds.length > 0 && splitIds.length < group.listings.length && (
              <Button
                className="mt-3"
                disabled={busy}
                onClick={() =>
                  run(() => RepositoryRemote.supplierCatalog.splitGroup(groupId!, splitIds), t('supplierCatalog.splitDone'))
                }
              >
                {t('supplierCatalog.split', { count: splitIds.length })}
              </Button>
            )}
          </Block>

          {preview.images.length > 0 && (
            <Block title={t('supplierCatalog.images')}>
              <div className="grid grid-cols-5 gap-2">
                {preview.images.map((image) => (
                  <img key={image.url} src={image.url} alt="" className="aspect-square rounded-lg object-cover" />
                ))}
              </div>
            </Block>
          )}

          <Block title={t('supplierCatalog.description')}>
            <HtmlBlock html={preview.description} />
          </Block>
          {preview.sizeGuide && (
            <Block title={t('supplierCatalog.sizeGuide')}>
              <HtmlBlock html={preview.sizeGuide} />
            </Block>
          )}
          {preview.printGuide && (
            <Block title={t('supplierCatalog.printGuide')}>
              <HtmlBlock html={preview.printGuide} />
              <p className="mt-2 text-xs text-ink-secondary">{t('supplierCatalog.templateHint')}</p>
            </Block>
          )}
        </div>
      )}
    </Drawer>
  );
}

interface BlockProps {
  title: string;
  tone?: 'warn';
  children: React.ReactNode;
}

function Block({ title, tone, children }: BlockProps) {
  return (
    <section
      className={`rounded-2xl p-4 ${tone === 'warn' ? 'bg-[#FF9F0A]/10' : 'bg-surface-subtle dark:bg-surface-raised'}`}
    >
      <h3 className="mb-3 text-sm font-semibold text-ink-primary">{title}</h3>
      {children}
    </section>
  );
}

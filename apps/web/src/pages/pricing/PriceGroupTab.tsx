import React, { useCallback, useEffect, useState } from 'react';
import { Button, Input, Pagination } from '@/components/compat';
import { toast } from 'sonner';
import { Plus, Search } from '@/components/icons';
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS } from 'shared';

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import PriceGroupTable from '../../components/pricing/PriceGroupTable';
import PriceGroupFormModal from '../../components/pricing/PriceGroupFormModal';

const PriceGroupTab = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZE_DEFAULT);
  const [search, setSearch] = useState('');
  const [openCreateModal, setOpenCreateModal] = useState(false);

  const fetchGroups = useCallback(async () => {
    setLoading(true);
    try {
      const query = `?page=${page}&limit=${limit}${search ? `&search=${search}` : ''}`;
      const resp = await RepositoryRemote.pricing.getPriceGroups(query);
      setGroups(resp?.data?.data || []);
      setTotal(resp?.data?.total || 0);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  }, [page, limit, search]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const handleCreate = async (values: { name: string; code: string; description?: string }) => {
    try {
      await RepositoryRemote.pricing.createPriceGroup(values);
      toast.success('Price group created successfully');
      setOpenCreateModal(false);
      fetchGroups();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between mb-4 gap-3">
        <Input
          placeholder="Search groups..."
          prefix={<Search size={16} className="text-gray-400" />}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
          allowClear
        />
        <Button type="primary" onClick={() => setOpenCreateModal(true)} className="flex items-center gap-2">
          <Plus size={17} /> Create Group
        </Button>
      </div>

      <PriceGroupTable data={groups} loading={loading} reloadData={fetchGroups} />

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={page}
          total={total}
          pageSize={limit}
          onChange={(p, ps) => {
            setPage(p);
            setLimit(ps);
          }}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>

      <PriceGroupFormModal
        open={openCreateModal}
        onClose={() => setOpenCreateModal(false)}
        onSubmit={handleCreate}
        title="Create Price Group"
      />
    </div>
  );
};

export default PriceGroupTab;

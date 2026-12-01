import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Tooltip, Modal, Badge, Pagination, Select, Tabs } from '@/components/compat';
import { Plus, RefreshCw } from '@/components/icons';
import { FeedbackStatus, FeedbackType, RoleType, type Feedback } from 'shared';

import BreadCrumb from '@/components/common/BreadCrumb';
import SectionTitle from '@/components/common/SectionTitle';
import FeedbackDetail from '@/components/feedback/FeedbackDetail';
import FeedbackForm from '@/components/feedback/FeedbackForm';
import FeedbackList from '@/components/feedback/FeedbackList';
import { PATHS } from '@/constants/paths';
import { RepositoryRemote } from '@/services';
import { useAuthStore } from '@/store/authStore';
import type { BreadCrumbItem } from '@/types';
import { handleAxiosError } from '@/utils';

const breadCrumbItems: BreadCrumbItem[] = [{ path: PATHS.FEEDBACK, title: 'Feedback' }];

const PAGE_SIZE = 20;
const AUTO_REFRESH_MS = 5 * 60 * 1000;

const FeedbackPage: React.FC = () => {
  const { profile } = useAuthStore();
  const isAdmin = (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin);

  const [tab, setTab] = useState<'mine' | 'all'>(isAdmin ? 'all' : 'mine');
  const [data, setData] = useState<Feedback[]>([]);
  const [total, setTotal] = useState(0);
  const [unrepliedCount, setUnrepliedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [type, setType] = useState<FeedbackType | undefined>();
  const [status, setStatus] = useState<FeedbackStatus | undefined>();
  const [selected, setSelected] = useState<Feedback | null>(null);
  const [showForm, setShowForm] = useState(false);
  const fetchRef = useRef<() => Promise<void>>(() => Promise.resolve());

  const fetchData = useCallback(
    async (showLoading = true) => {
      if (showLoading) setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        });

        if (tab === 'mine') params.set('scope', 'mine');
        if (type) params.set('type', type);
        if (status) params.set('status', status);

        const resp = await RepositoryRemote.feedback.getFeedbacks(`?${params.toString()}`);
        setData(resp.data.data);
        setTotal(resp.data.total);
        setUnrepliedCount(resp.data.unrepliedCount || 0);
      } catch (error) {
        handleAxiosError(error);
      }
      if (showLoading) setLoading(false);
    },
    [page, tab, type, status],
  );

  useEffect(() => {
    fetchRef.current = () => fetchData(false);
  }, [fetchData]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchRef.current();
    }, AUTO_REFRESH_MS);

    return () => clearInterval(interval);
  }, []);

  const handleDetailUpdated = async () => {
    if (selected) {
      try {
        const resp = await RepositoryRemote.feedback.getFeedback(selected._id as string);
        setSelected(resp.data.data);
      } catch (error) {
        handleAxiosError(error);
      }
    }

    fetchData();
  };

  const tabs = [
    ...(isAdmin
      ? [
          {
            key: 'all',
            label: (
              <Badge count={unrepliedCount} offset={[10, 0]}>
                <span>Tất cả sếp than thở</span>
              </Badge>
            ),
          },
        ]
      : []),
    { key: 'mine', label: 'Feedback của sếp' },
  ];

  return (
    <div>
      <BreadCrumb itemsProps={breadCrumbItems} />
      <div className="flex justify-between items-end mt-4">
        <SectionTitle title="Feedback" />
        <div className="flex items-center gap-2">
          <Tooltip title="Làm mới (tự refresh mỗi 5 phút)">
            <Button icon={<RefreshCw size={16} />} onClick={() => fetchData()} loading={loading}>
              Làm mới
            </Button>
          </Tooltip>
          <Button type="primary" icon={<Plus size={16} />} onClick={() => setShowForm(true)}>
            Sếp góp ý phát
          </Button>
        </div>
      </div>

      <Modal
        title="Sếp tâm sự với em đi"
        open={showForm}
        onCancel={() => setShowForm(false)}
        footer={null}
        destroyOnClose
        width={640}
      >
        <FeedbackForm
          onSuccess={() => {
            setShowForm(false);
            setTab('mine');
            setPage(1);
            fetchData();
          }}
        />
      </Modal>

      <Tabs
        activeKey={tab}
        onChange={(k) => {
          setTab(k as 'mine' | 'all');
          setPage(1);
        }}
        items={tabs}
        className="mt-4"
      />

      <div className="flex gap-3 mb-3">
        <Select
          allowClear
          placeholder="Loại"
          value={type}
          onChange={(v) => {
            setType(v);
            setPage(1);
          }}
          options={Object.values(FeedbackType).map((v) => ({ value: v, label: v }))}
          className="w-[180px]"
        />
        <Select
          allowClear
          placeholder="Trạng thái"
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={Object.values(FeedbackStatus).map((v) => ({ value: v, label: v }))}
          className="w-[180px]"
        />
      </div>

      <FeedbackList
        data={data}
        loading={loading}
        emptyText={
          tab === 'mine'
            ? 'Sếp chưa than thở gì — chắc xài mượt quá nhỉ?'
            : 'Chưa sếp nào chê gì cả. Đáng nghi quá ta.'
        }
        showOwner={tab === 'all'}
        onSelect={setSelected}
      />

      {data.length > 0 && (
        <div className="text-right mt-4">
          <Pagination
            current={page}
            total={total}
            pageSize={PAGE_SIZE}
            onChange={setPage}
            showSizeChanger={false}
          />
        </div>
      )}

      {selected && (
        <FeedbackDetail
          feedback={selected}
          isOpen={!!selected}
          onClose={() => setSelected(null)}
          onUpdated={handleDetailUpdated}
        />
      )}
    </div>
  );
};

export default FeedbackPage;

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Tooltip, Badge, Drawer, Tabs } from '@/components/compat';
import { RefreshCw } from '@/components/icons';
import { RoleType, type Feedback } from 'shared';

import { RepositoryRemote } from '@/services';
import { useAuthStore } from '@/store/authStore';
import { handleAxiosError } from '@/utils';

import FeedbackDetail from './FeedbackDetail';
import FeedbackForm from './FeedbackForm';
import FeedbackList from './FeedbackList';

interface FeedbackDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const PAGE_SIZE = 20;
const AUTO_REFRESH_MS = 5 * 60 * 1000;

const FeedbackDrawer: React.FC<FeedbackDrawerProps> = ({ isOpen, onClose }) => {
  const { profile } = useAuthStore();
  const isAdmin = (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin);
  const [activeTab, setActiveTab] = useState<'create' | 'mine' | 'all'>('create');
  const [mineData, setMineData] = useState<Feedback[]>([]);
  const [allData, setAllData] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Feedback | null>(null);
  const [unrepliedCount, setUnrepliedCount] = useState(0);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const fetchMine = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const resp = await RepositoryRemote.feedback.getFeedbacks(`?page=1&limit=${PAGE_SIZE}&scope=mine`);
      setMineData(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    if (showLoading) setLoading(false);
  }, []);

  const fetchAll = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    try {
      const resp = await RepositoryRemote.feedback.getFeedbacks(`?page=1&limit=${PAGE_SIZE}`);
      setAllData(resp.data.data);
      setUnrepliedCount(resp.data.unrepliedCount || 0);
    } catch (error) {
      handleAxiosError(error);
    }
    if (showLoading) setLoading(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    if (activeTab === 'mine') fetchMine();
    if (activeTab === 'all' && isAdmin) fetchAll();
  }, [isOpen, activeTab, isAdmin, fetchMine, fetchAll]);

  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(() => {
      const current = activeTabRef.current;

      if (current === 'mine') fetchMine(false);
      if (current === 'all' && isAdmin) fetchAll(false);
    }, AUTO_REFRESH_MS);

    return () => clearInterval(interval);
  }, [isOpen, isAdmin, fetchMine, fetchAll]);

  const handleRefresh = () => {
    if (activeTab === 'mine') fetchMine();
    if (activeTab === 'all' && isAdmin) fetchAll();
  };

  const handleSubmitSuccess = () => {
    setActiveTab('mine');
    fetchMine();
  };

  const handleDetailUpdated = async () => {
    if (selected) {
      try {
        const resp = await RepositoryRemote.feedback.getFeedback(selected._id as string);
        setSelected(resp.data.data);
      } catch (error) {
        handleAxiosError(error);
      }
    }

    if (activeTab === 'mine') fetchMine();
    if (activeTab === 'all') fetchAll();
  };

  const tabs = [
    {
      key: 'create',
      label: 'Sếp gửi feedback',
      children: <FeedbackForm onSuccess={handleSubmitSuccess} />,
    },
    {
      key: 'mine',
      label: 'Feedback của sếp',
      children: (
        <FeedbackList
          data={mineData}
          loading={loading}
          emptyText="Sếp chưa gửi feedback nào. Đợt này xài mượt quá nhỉ?"
          showOwner={false}
          onSelect={setSelected}
        />
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'all',
            label: (
              <Badge count={unrepliedCount} offset={[8, 0]}>
                <span>Tất cả sếp</span>
              </Badge>
            ),
            children: (
              <FeedbackList
                data={allData}
                loading={loading}
                emptyText="Chưa sếp nào chê gì cả. Đáng nghi quá ta."
                showOwner
                onSelect={setSelected}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <Drawer
        title="Bảng tâm sự với người lạ"
        open={isOpen}
        onClose={onClose}
        width={720}
        destroyOnClose
        extra={
          activeTab !== 'create' && (
            <Tooltip title="Làm mới (tự refresh mỗi 5 phút)">
              <Button icon={<RefreshCw size={14} />} size="small" onClick={handleRefresh} loading={loading} />
            </Tooltip>
          )
        }
      >
        <Tabs activeKey={activeTab} onChange={(k) => setActiveTab(k as 'create' | 'mine' | 'all')} items={tabs} />
      </Drawer>

      {selected && (
        <FeedbackDetail
          feedback={selected}
          isOpen={!!selected}
          onClose={() => setSelected(null)}
          onUpdated={handleDetailUpdated}
        />
      )}
    </>
  );
};

export default FeedbackDrawer;

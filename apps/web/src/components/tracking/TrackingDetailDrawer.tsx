import { Drawer, Timeline, Spin } from '@/components/compat';
import moment from 'moment';
import React, { useEffect, useState } from 'react';
import type { Tracking } from 'shared';
import { formatDate } from '../../utils/date';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

export default function TrackingDetailDrawer({
  trackingNumber,
  trackingId,
  onCloseDrawer,
  isOpen,
}: {
  trackingId: string;
  trackingNumber: string;
  onCloseDrawer: () => void;
  isOpen: boolean;
}) {
  const [loading, setLoading] = useState<boolean>(false);

  const [trackingById, setTrackingById] = useState<Tracking>();

  useEffect(() => {
    fetchDataTracking();
  }, []);

  const fetchDataTracking = async () => {
    setLoading(true);
    try {
      const detailTracking = await RepositoryRemote.trackings.getDetailTracking(trackingId);
      setTrackingById(detailTracking.data.data);
      setLoading(false);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const convertHistory = (logs: { date: string; status: string; message?: string }[]) => {
    if (!logs || logs.length === 0) return [];

    return logs.map((log, index) => {
      return {
        children: log.message ? (
          <p key={index}>
            <p>{formatDate(log.date, 'DD-MM-YYYY HH:mm')}</p>
            <p>{log.message}</p>
          </p>
        ) : (
          <p key={index}>
            <p>{formatDate(log.date, 'DD-MM-YYYY HH:mm')}</p>
            <p>{log.status}</p>
          </p>
        ),
      };
    });
  };

  return (
    <Drawer
      title={
        <div>
          <p>
            <span className="text-[20px]">{trackingNumber}</span>
          </p>

          <p className="font-normal text-[14px]">
            Created:{' '}
            <span className="italic">{moment(trackingById?.createdAt).format('YYYY/MM/DD hh:mm A')}</span> -
            Last updated:{' '}
            <span className="italic">{moment(trackingById?.updatedAt).format('YYYY/MM/DD hh:mm A')}</span>
          </p>
        </div>
      }
      placement="right"
      closable={isOpen}
      onClose={onCloseDrawer}
      open={isOpen}
      closeIcon={false}
      width="50vw"
      className="order-detail-drawer"
    >
      <div className="min-h-[calc(100vh-150px)] w-full bg-transparent p-2 rounded-md">
        <Spin spinning={loading}>
          <div className="flex gap-5 flex-col">
            <div>
              <div className="bg-white rounded-md p-7 mt-5" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
                <p className="text-[16px] font-semibold mb-5">History</p>
                <Timeline items={[...convertHistory(trackingById?.logs as any)]} />
              </div>
            </div>
          </div>
        </Spin>
      </div>
    </Drawer>
  );
}

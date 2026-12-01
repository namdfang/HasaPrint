import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/compat';
import type { ProductVariantLog } from 'shared';
import { formatDate } from '@/utils';
import { RepositoryRemote } from '@/services';

export default function ViewLogs({
  openModal,
  setOpenModal,
  variantId,
}: {
  openModal: boolean;
  setOpenModal: (openModal: boolean) => void;
  variantId: string;
}) {
  const [logs, setLogs] = useState<ProductVariantLog[]>([]);
  const [loading, setLoading] = useState(false);
  console.log('loading: ', loading);

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      const resp = await RepositoryRemote.product.getProductVariantLogs({ page: 1, limit: 10 }, variantId);
      setLogs(resp.data);
      setLoading(false);
    };
    fetchLogs();
  }, [variantId]);

  return (
    <Modal open={openModal} onCancel={() => setOpenModal(false)} footer={false} loading={loading}>
      {logs.length > 0 ? (
        logs.map((log) => (
          <div key={log._id} className="mb-2.5 px-2.5 border border-gray-300 rounded-md">
            <div className="font-semibold flex items-center gap-2">
              <span className="block w-1 h-1 rounded-full p-1 bg-primary" />
              <div className="">
                {log?.user?.fullName} <span className="font-normal">{log.type}</span>
              </div>
            </div>
            <div className="text-[#2A2E35] ml-[16px]">
              Change: {log.before} to {log.after}
            </div>
            <div className="text-[#2A2E35] ml-[16px]">Note: {log.note}</div>
            <div className="text-[#697A8D] italic text-[13px] ml-[16px]">{formatDate(log.createdAt)}</div>
          </div>
        ))
      ) : (
        <div>No logs found</div>
      )}
    </Modal>
  );
}

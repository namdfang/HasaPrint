import React from 'react';
import { Spin } from '@/components/compat';
import { AlertTriangle, User, Store } from '@/components/icons';

interface FailedOrderRow {
  key: string;
  orderId: string;
  customerName: string;
  storeName: string;
  message: string;
}

interface MakePaymentTableProps {
  data: FailedOrderRow[];
  loading: boolean;
}

const MakePaymentTable: React.FC<MakePaymentTableProps> = ({ data, loading }) => {
  const rows = Array.isArray(data) ? data : [];

  return (
    <Spin spinning={loading}>
      {rows.length === 0 && !loading ? (
        <p className="py-8 text-center text-sm text-ink-tertiary">No orders</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rows.map((row) => (
            <div
              key={row.key || row.orderId}
              className="relative overflow-hidden rounded-xl border border-surface-border bg-surface-raised py-3 pl-4 pr-3.5 transition-colors hover:border-amber-300 dark:hover:border-amber-500/40"
            >
              <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-amber-400 dark:bg-amber-500/70" />
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[13px] font-semibold text-ink-primary">{row.orderId}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-tertiary">
                    {row.customerName && (
                      <span className="inline-flex items-center gap-1">
                        <User size={12} className="shrink-0" />
                        {row.customerName}
                      </span>
                    )}
                    {row.storeName && (
                      <span className="inline-flex items-center gap-1">
                        <Store size={12} className="shrink-0" />
                        {row.storeName}
                      </span>
                    )}
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11.5px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  <AlertTriangle size={12} className="shrink-0" />
                  {row.message || 'No reason'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Spin>
  );
};

export default MakePaymentTable;

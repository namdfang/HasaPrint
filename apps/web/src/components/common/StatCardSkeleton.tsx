import { Skeleton } from '@/components/compat';
import React from 'react';

interface StatCardSkeletonProps {
  count?: number;
}

export default function StatCardSkeleton({ count = 4 }: StatCardSkeletonProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-stone-100 p-5 flex items-center gap-4">
          <Skeleton.Avatar active size={48} shape="square" style={{ borderRadius: 12 }} />
          <div className="flex-1 flex flex-col gap-2">
            <Skeleton.Input active size="small" style={{ width: 80, height: 14 }} />
            <Skeleton.Input active size="small" style={{ width: 60, height: 22 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

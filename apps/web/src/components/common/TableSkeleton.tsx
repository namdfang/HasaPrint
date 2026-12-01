import { Skeleton } from '@/components/compat';
import React from 'react';

interface TableSkeletonProps {
  columns?: number;
  rows?: number;
}

export default function TableSkeleton({ columns = 5, rows = 8 }: TableSkeletonProps) {
  return (
    <div className="bg-white rounded-xl border border-stone-100 overflow-hidden">
      {/* Header */}
      <div className="flex gap-4 px-4 py-3 bg-stone-50 border-b border-stone-100">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton.Input key={i} active size="small" style={{ width: i === 0 ? 40 : `${100 / columns}%`, height: 14 }} />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex gap-4 px-4 py-3.5 border-b border-stone-50 last:border-b-0">
          {Array.from({ length: columns }).map((_, colIdx) => (
            <Skeleton.Input
              key={colIdx}
              active
              size="small"
              style={{
                width: colIdx === 0 ? 40 : `${100 / columns}%`,
                height: 16,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

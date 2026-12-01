import React from 'react';
import { Spin } from '@/components/compat';
import { Loader2 } from '@/components/icons';

export default function Loading() {
  return (
    <div className="w-full h-full flex flex-col justify-center items-center p-16 gap-3">
      <Loader2 size={32} className="text-primary-500 animate-spin" />
      <span className="text-sm text-ink-tertiary">Loading...</span>
    </div>
  );
}

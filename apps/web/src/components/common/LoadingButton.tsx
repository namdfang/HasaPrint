import { Loader2 } from '@/components/icons';
import { Spin } from '@/components/compat';
import React from 'react';

function LoadingButton({ loading }: { loading: boolean }) {
  return loading && <Spin indicator={<Loader2 size={16} className="animate-spin text-white ml-3" />} />;
}

export default LoadingButton;

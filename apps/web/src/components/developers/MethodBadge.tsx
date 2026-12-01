import React from 'react';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';

const COLORS: Record<Method, string> = {
  GET: 'bg-blue-500/20 text-blue-400',
  POST: 'bg-green-500/20 text-green-400',
  PATCH: 'bg-purple-500/20 text-purple-400',
  DELETE: 'bg-red-500/20 text-red-400',
  PUT: 'bg-yellow-500/20 text-yellow-400',
};

interface MethodBadgeProps {
  method: Method;
  size?: 'sm' | 'md';
}

const MethodBadge: React.FC<MethodBadgeProps> = ({ method, size = 'md' }) => {
  const sizeClass = size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-1';

  return (
    <span className={`${COLORS[method]} ${sizeClass} rounded font-bold uppercase tracking-wide`}>{method}</span>
  );
};

export default MethodBadge;

import React from 'react';

interface StatCardProps {
  name: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
}

export default function StatCard({ name, value, icon, iconBg, iconColor }: StatCardProps) {
  return (
    <div className="group relative overflow-hidden bg-surface-raised rounded-2xl border border-surface-border p-5 flex items-center gap-4 hover:shadow-raised hover:border-primary-200 dark:hover:border-primary-500/30 hover:-translate-y-0.5 transition-all duration-200 cursor-default">
      <div className="absolute inset-x-0 top-0 h-0.5 bg-primary-600 opacity-0 group-hover:opacity-100 transition-opacity" />
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: iconBg }}
      >
        <span style={{ color: iconColor }}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-micro uppercase font-bold text-ink-tertiary tracking-wider truncate">{name}</p>
        <p className="text-xl font-bold text-ink-primary truncate mt-0.5">{value}</p>
      </div>
    </div>
  );
}

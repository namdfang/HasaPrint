import React from 'react';
import { Link, useLocation } from 'react-router-dom';

import { PATHS } from '@/constants/paths';

import MethodBadge from './MethodBadge';

type DocLink =
  | { type: 'heading'; label: string }
  | { type: 'link'; to: string; label: string; method?: 'GET' | 'POST' | 'PATCH' | 'DELETE' };

const NAV: DocLink[] = [
  { type: 'heading', label: 'Introduction' },
  { type: 'link', to: '/developers', label: 'Overview' },
  { type: 'link', to: '/developers/authentication', label: 'Authentication' },
  { type: 'link', to: '/developers/environments', label: 'Environments' },
  // { type: 'link', to: '/developers/rate-limits', label: 'Rate limits' },
  { type: 'link', to: '/developers/errors', label: 'Error codes' },

  { type: 'heading', label: 'Auth' },
  { type: 'link', to: '/developers/endpoints/ping', label: 'Verify key', method: 'GET' },

  { type: 'heading', label: 'Products' },
  { type: 'link', to: '/developers/endpoints/list-variants', label: 'List product variants', method: 'GET' },
  { type: 'link', to: '/developers/endpoints/get-variant', label: 'Get variant detail', method: 'GET' },
  { type: 'link', to: '/developers/endpoints/lookup-variants', label: 'Bulk lookup variants', method: 'POST' },

  { type: 'heading', label: 'Orders' },
  { type: 'link', to: '/developers/endpoints/list-orders', label: 'List orders', method: 'GET' },
  { type: 'link', to: '/developers/endpoints/get-order', label: 'Get order detail', method: 'GET' },
  { type: 'link', to: '/developers/endpoints/create-order', label: 'Create order', method: 'POST' },
  { type: 'link', to: '/developers/endpoints/cancel-order', label: 'Cancel order', method: 'POST' },

  // { type: 'heading', label: 'Webhooks' },
  // { type: 'link', to: '/developers/webhooks', label: 'Coming soon' },
];

const DocsSidebar: React.FC = () => {
  const location = useLocation();

  return (
    <aside className="w-[280px] shrink-0 bg-stone-800 border-r border-stone-700 h-screen sticky top-0 overflow-y-auto">
      <div className="px-5 py-5 border-b border-stone-700">
        <Link to="/developers" className="text-base font-bold text-white tracking-wide">
          HASAPRINT <span className="text-primary-400">API</span>
        </Link>
        <p className="text-[11px] text-stone-400 mt-1">Developer documentation</p>
      </div>

      <nav className="py-3">
        {NAV.map((item, idx) => {
          if (item.type === 'heading') {
            return (
              <div
                key={`h-${idx}`}
                className="px-5 mt-5 mb-2 text-[10px] font-bold uppercase tracking-wider text-stone-500"
              >
                {item.label}
              </div>
            );
          }

          const active = location.pathname === item.to;

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-2 px-5 py-1.5 text-sm transition-colors ${
                active
                  ? 'bg-primary-500/10 text-primary-300 border-l-2 border-primary-500'
                  : 'text-stone-300 hover:bg-stone-700/50'
              }`}
            >
              {item.method && <MethodBadge method={item.method} size="sm" />}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-stone-700 mt-4">
        <Link
          to={PATHS.ACCOUNT_API_KEYS}
          className="block bg-primary-600 hover:bg-primary-500 text-white text-center text-xs font-semibold px-3 py-2 rounded transition-colors"
        >
          Manage API keys →
        </Link>
      </div>
    </aside>
  );
};

export default DocsSidebar;

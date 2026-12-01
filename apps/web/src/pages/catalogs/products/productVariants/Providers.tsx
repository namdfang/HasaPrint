import React from 'react';
import type { ProductProvider } from 'shared';

export default function Providers({
  providers,
  setProviderSelected,
  providerSelected,
}: {
  providers: ProductProvider[];
  setProviderSelected: (provider: ProductProvider) => void;
  providerSelected: ProductProvider;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {providers.map((provider) => {
        const isActive = providerSelected.providerId === provider.providerId;
        return (
          <button
            key={provider._id}
            type="button"
            onClick={() => setProviderSelected(provider)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium cursor-pointer transition-all duration-200 select-none border-none outline-none ${
              isActive
                ? 'bg-primary-600 text-white ring-2 ring-primary-600 ring-offset-1 shadow-sm'
                : 'bg-stone-50 text-stone-600 ring-1 ring-stone-200 hover:ring-primary-300 hover:bg-primary-50/50 hover:text-primary-600'
            }`}
          >
            {provider.name}
          </button>
        );
      })}
    </div>
  );
}

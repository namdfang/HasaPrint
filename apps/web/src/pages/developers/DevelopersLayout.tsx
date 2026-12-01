import React from 'react';
import { Outlet } from 'react-router-dom';

import DocsSidebar from '@/components/developers/DocsSidebar';

const DevelopersLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-stone-900 text-stone-200 flex">
      <DocsSidebar />
      <main className="flex-1 max-w-[1400px] mx-auto px-8 py-10 min-w-0">
        <Outlet />
      </main>
    </div>
  );
};

export default DevelopersLayout;

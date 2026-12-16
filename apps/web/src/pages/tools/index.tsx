import React from 'react';
import { RoleType, ToolType } from 'shared';

import { Tabs } from '@/components/compat';
import { PageShell } from '@/components/shell/PageShell';
import { useAuthStore } from '@/store/authStore';
import { useToolStore } from '@/store/toolStore';

import CotikToHsTool from './CotikToHsTool';
import CatalogStudioTool from './CatalogStudioTool';
import HapixCloneTool from './HapixCloneTool';
import PeToHsTool from './PeToHsTool';
import PriceCheckTool from './PriceCheckTool';
import PvToHsTool from './PvToHsTool';
import NexusCloneTool from './NexusCloneTool';
import SupplierCatalogTool from './SupplierCatalogTool';
import ToolSettings from './ToolSettings';

// Đăng ký tool mới: thêm key vào ToolType (shared) + thêm label/component ở đây
const TOOL_META: Record<string, { label: string; component: React.ReactNode }> = {
  [ToolType.PriceCheck]: { label: 'Price Check', component: <PriceCheckTool /> },
  [ToolType.PeToHs]: { label: 'PE → HS', component: <PeToHsTool /> },
  [ToolType.CotikToHs]: { label: 'Cotik → HS', component: <CotikToHsTool /> },
  [ToolType.PvToHs]: { label: 'PV → HS', component: <PvToHsTool /> },
  [ToolType.HapixClone]: { label: 'Hapix Clone', component: <HapixCloneTool /> },
  [ToolType.NexusClone]: { label: 'Nexus Clone', component: <NexusCloneTool /> },
  [ToolType.CatalogStudio]: { label: 'Catalog Studio', component: <CatalogStudioTool /> },
  [ToolType.SupplierCatalog]: { label: 'Supplier Catalog', component: <SupplierCatalogTool /> },
};

export default function Tools() {
  const profile = useAuthStore((state) => state.profile);
  const myTools = useToolStore((state) => state.myTools);
  const fetchMyTools = useToolStore((state) => state.fetchMyTools);
  const isSuperAdmin = profile?.role?.name === RoleType.SuperAdmin;

  React.useEffect(() => {
    if (myTools === null) {
      fetchMyTools();
    }
  }, []);

  const visibleTools = (myTools ?? []).filter((key) => TOOL_META[key]);
  const items = [
    ...visibleTools.map((key) => ({ key, label: TOOL_META[key].label, children: TOOL_META[key].component })),
    ...(isSuperAdmin ? [{ key: 'settings', label: 'Settings', children: <ToolSettings /> }] : []),
  ];

  return (
    <PageShell title="Tools" description="Các tool tiện ích — ai thấy tool nào cấu hình ở tab Settings (SuperAdmin)">
      {items.length === 0 ? (
        <p className="text-sm text-ink-secondary">Bạn chưa được cấp quyền sử dụng tool nào.</p>
      ) : (
        <Tabs type="card" defaultActiveKey={items[0].key} items={items} />
      )}
    </PageShell>
  );
}

import React from 'react';
import { Plus, Trash2 } from '@/components/icons';
import { toast } from 'sonner';
import { SUPER_ADMIN_ONLY_TOOLS, ToolType } from 'shared';

import { Button, Select } from '@/components/compat';
import { Input } from '@/components/ui/input';

import { RepositoryRemote } from '@/services';

import { useToolStore } from '@/store/toolStore';

import { handleAxiosError } from '@/utils';

const TOOL_LABELS: Record<string, string> = {
  [ToolType.PriceCheck]: 'Price Check — tính giá đơn hàng loạt theo Order ID',
  [ToolType.PeToHs]: 'PE → HS — convert form fulfill PrintEra sang form Import Order HasaPrint',
  [ToolType.CotikToHs]: 'Cotik → HS — convert file đơn Cotik sang form Import Order HasaPrint',
  [ToolType.PvToHs]: 'PV → HS — convert đơn export từ instance PrintVerse khác sang form Import Order',
  [ToolType.HapixClone]: 'Hapix Clone — clone sản phẩm từ hapixprint.com sang form Create Product',
  [ToolType.CatalogStudio]:
    'Catalog Studio — nhập bộ sản phẩm dựng từ ảnh phôi (skill /them-san-pham) sang form Create Product',
};

interface MapItem {
  peProductId: string;
  hsProductId: string;
}

export default function ToolSettings() {
  const [visibility, setVisibility] = React.useState<Record<string, string[]>>({});
  const [users, setUsers] = React.useState<any[]>([]);
  const [saving, setSaving] = React.useState(false);

  const [mapItems, setMapItems] = React.useState<MapItem[]>([]);
  const [products, setProducts] = React.useState<any[]>([]);
  const [mapSaving, setMapSaving] = React.useState(false);

  const [orbitAccounts, setOrbitAccounts] = React.useState<string[]>([]);
  const [orbitActive, setOrbitActive] = React.useState<string>('');
  const [orbitSaving, setOrbitSaving] = React.useState(false);

  const [paidNotifyProductIds, setPaidNotifyProductIds] = React.useState<string[]>([]);
  const [paidNotifySaving, setPaidNotifySaving] = React.useState(false);

  React.useEffect(() => {
    const fetchData = async () => {
      try {
        const [visibilityResp, usersResp, mapResp, productsResp, orbitResp, paidNotifyResp] = await Promise.all([
          RepositoryRemote.tool.getToolVisibility(),
          RepositoryRemote.users.getUsers('?page=1&limit=500&order=desc'),
          RepositoryRemote.tool.getPeToHsMap(),
          RepositoryRemote.product.getAllProducts('?page=1&limit=500&order=desc'),
          RepositoryRemote.tool.getOrbitAccount(),
          RepositoryRemote.systemConfig.getPaidNotifyProducts(),
        ]);
        setVisibility(visibilityResp?.data?.data?.visibility ?? {});
        setUsers(usersResp?.data?.data ?? []);
        setMapItems(mapResp?.data?.data?.items ?? []);
        setProducts(productsResp?.data?.data ?? []);
        setOrbitAccounts(orbitResp?.data?.data?.accounts ?? []);
        setOrbitActive(orbitResp?.data?.data?.active ?? '');
        setPaidNotifyProductIds(paidNotifyResp?.data?.data?.productIds ?? []);
      } catch (error) {
        handleAxiosError(error);
      }
    };
    fetchData();
  }, []);

  const handleSaveOrbitAccount = async () => {
    try {
      setOrbitSaving(true);
      const resp = await RepositoryRemote.tool.updateOrbitAccount(orbitActive);
      setOrbitAccounts(resp?.data?.data?.accounts ?? []);
      setOrbitActive(resp?.data?.data?.active ?? '');
      toast.success(`Đã chuyển tài khoản orbit active sang "${resp?.data?.data?.active}"`);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setOrbitSaving(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await RepositoryRemote.tool.updateToolVisibility(visibility);
      toast.success('Đã lưu cấu hình tool');
      useToolStore.getState().fetchMyTools();
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMap = async () => {
    try {
      setMapSaving(true);
      const resp = await RepositoryRemote.tool.updatePeToHsMap(
        mapItems.filter((item) => item.peProductId.trim() && item.hsProductId.trim()),
      );
      setMapItems(resp?.data?.data?.items ?? []);
      toast.success('Đã lưu map PE → HS');
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setMapSaving(false);
    }
  };

  const handleSavePaidNotifyProducts = async () => {
    try {
      setPaidNotifySaving(true);
      const resp = await RepositoryRemote.systemConfig.updatePaidNotifyProducts(paidNotifyProductIds);
      setPaidNotifyProductIds(resp?.data?.data?.productIds ?? []);
      toast.success('Đã lưu cấu hình thông báo đơn Paid');
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setPaidNotifySaving(false);
    }
  };

  const userOptions = users.map((u: any) => ({
    value: u._id,
    label: u.fullName ? `${u.email} — ${u.fullName}` : u.email ?? u._id,
  }));
  const productOptions = products.map((p: any) => ({ value: p._id, label: p.title ?? p.name ?? p._id }));

  return (
    <div className="flex flex-col gap-5 pt-4 max-w-3xl">
      <p className="text-sm text-ink-secondary">
        Chọn user được thấy từng tool. <b>Mặc định không ai thấy</b>; SuperAdmin luôn thấy tất cả. User có ít nhất 1
        tool sẽ thấy tab Tools trên menu.
      </p>

      {Object.values(ToolType)
        .filter((toolKey) => !SUPER_ADMIN_ONLY_TOOLS.includes(toolKey))
        .map((toolKey) => (
          <div key={toolKey} className="flex flex-col gap-2">
            <p className="text-sm font-semibold">{TOOL_LABELS[toolKey] ?? toolKey}</p>
            <Select
              mode="multiple"
              showSearch
              allowClear
              filterOption={(input: string, option: any) =>
                option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
              }
              options={userOptions}
              value={visibility[toolKey] ?? []}
              onChange={(v: string[]) => setVisibility((prev) => ({ ...prev, [toolKey]: v ?? [] }))}
              className="w-full"
              placeholder="Chưa ai được thấy tool này"
            />
          </div>
        ))}

      <div>
        <Button type="primary" loading={saving} onClick={handleSave}>
          Save
        </Button>
      </div>

      <div className="border-t border-border pt-5 flex flex-col gap-3">
        <p className="text-sm font-semibold">Tài khoản hệ thống mới (Orbit) — đẩy design</p>
        <p className="text-sm text-ink-secondary">
          Mọi lượt đẩy design/mockup + trạng thái <b>đã đẩy</b> (badge từng mặt, trạng thái đơn, dedupe) đều tính theo
          tài khoản đang active. Switch sang tài khoản khác thì file đã đẩy bằng tài khoản cũ hiển thị <b>chưa đẩy</b>{' '}
          và phải đẩy lại; switch ngược lại thì trạng thái cũ hiện lại như trước, không phải đẩy lại gì. Thêm tài khoản
          mới: khai báo trong env <code>ORBIT_ACCOUNTS</code> của API rồi restart.
        </p>
        <div className="flex items-center gap-2 max-w-md">
          <Select
            options={orbitAccounts.map((key) => ({ value: key, label: key }))}
            value={orbitActive || undefined}
            onChange={(v: string) => setOrbitActive(v)}
            className="flex-1"
            placeholder="Chọn tài khoản orbit"
          />
          <Button type="primary" loading={orbitSaving} disabled={!orbitActive} onClick={handleSaveOrbitAccount}>
            Switch
          </Button>
        </div>
      </div>

      <div className="border-t border-border pt-5 flex flex-col gap-3">
        <p className="text-sm font-semibold">PE → HS — Map product (dùng chung cho tool Cotik → HS)</p>
        <p className="text-sm text-ink-secondary">
          Map productId <b>PrintEra</b> → product <b>HasaPrint</b> cho tool PE → HS và Cotik → HS (Cotik nhận diện loại
          áo ra cùng bộ productId rồi áp map này). Không có entry thì tool tự dùng <b>cùng productId</b> ở 2 hệ (bộ 6
          sản phẩm mặc định: Wash T-shirt, Washed Hoodie, Wash Tanktop, Hoodie, Sweatshirt, T-shirt).
        </p>

        {mapItems.map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              value={item.peProductId}
              onChange={(e) =>
                setMapItems((prev) => prev.map((m, i) => (i === index ? { ...m, peProductId: e.target.value } : m)))
              }
              className="w-[220px] font-mono"
              placeholder="PE productId"
            />
            <span className="text-ink-secondary">→</span>
            <Select
              showSearch
              filterOption={(input: string, option: any) =>
                option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
              }
              options={productOptions}
              value={item.hsProductId || undefined}
              onChange={(v: string) =>
                setMapItems((prev) => prev.map((m, i) => (i === index ? { ...m, hsProductId: v ?? '' } : m)))
              }
              className="flex-1"
              placeholder="Product HasaPrint"
            />
            <Button
              icon={<Trash2 size={16} />}
              onClick={() => setMapItems((prev) => prev.filter((_, i) => i !== index))}
            />
          </div>
        ))}

        <div className="flex items-center gap-2">
          <Button
            icon={<Plus size={16} />}
            onClick={() => setMapItems((prev) => [...prev, { peProductId: '', hsProductId: '' }])}
          >
            Thêm dòng
          </Button>
          <Button type="primary" loading={mapSaving} onClick={handleSaveMap}>
            Save map
          </Button>
        </div>
      </div>

      <div className="border-t border-border pt-5 flex flex-col gap-3">
        <p className="text-sm font-semibold">Thông báo Telegram khi đơn Paid</p>
        <p className="text-sm text-ink-secondary">
          Chọn sản phẩm nào thì đơn chứa sản phẩm đó <b>mới gửi thông báo Telegram</b> khi Paid.{' '}
          <b>Để trống = thông báo mọi đơn</b> (hành vi mặc định). Nếu seller pay nhiều đơn cùng lúc, tin thông báo chỉ
          tính/hiện các đơn khớp sản phẩm đã chọn (không tính các đơn khác trong cùng lượt pay).
        </p>
        <Select
          mode="multiple"
          showSearch
          allowClear
          filterOption={(input: string, option: any) =>
            option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
          }
          options={productOptions}
          value={paidNotifyProductIds}
          onChange={(v: string[]) => setPaidNotifyProductIds(v ?? [])}
          className="w-full"
          placeholder="Để trống = thông báo mọi đơn"
        />
        <div>
          <Button type="primary" loading={paidNotifySaving} onClick={handleSavePaidNotifyProducts}>
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}

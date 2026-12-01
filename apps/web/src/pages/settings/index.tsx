import { Button, Col, Modal, Popconfirm, Row, Select } from '@/components/compat';
import { toast } from 'sonner';
import { BadgeDollarSign, DatabaseZap, Eye, Package, UserRound, ShieldCheck } from '@/components/icons';
import React from 'react';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import { useAuthStore } from '@/store/authStore';

export default function Settings() {
  const { profile } = useAuthStore();
  const [isMasterPasswordEnabled, setIsMasterPasswordEnabled] = React.useState<boolean>(false);

  // Guest catalog: khách chưa đăng nhập chỉ thấy các sản phẩm trong danh sách (rỗng = thấy tất cả)
  const [guestCatalogOpen, setGuestCatalogOpen] = React.useState(false);
  const [guestProductIds, setGuestProductIds] = React.useState<string[]>([]);
  const [guestSaving, setGuestSaving] = React.useState(false);
  const [products, setProducts] = React.useState<any[]>([]);

  React.useEffect(() => {
    const fetchStatus = async () => {
      try {
        const response = await RepositoryRemote.systemConfig.getMasterPasswordStatus();
        setIsMasterPasswordEnabled(response.data.data.isEnabled);
      } catch (error) {
        // handleAxiosError(error);
      }
    };
    fetchStatus();
  }, []);

  const openGuestCatalog = async () => {
    setGuestCatalogOpen(true);

    try {
      const [configResp, productsResp] = await Promise.all([
        RepositoryRemote.systemConfig.getGuestCatalog(),
        RepositoryRemote.product.getAllProducts('?page=1&limit=500&order=desc'),
      ]);
      setGuestProductIds(configResp?.data?.data?.productIds ?? []);
      setProducts(productsResp?.data?.data ?? []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleSaveGuestCatalog = async () => {
    try {
      setGuestSaving(true);
      await RepositoryRemote.systemConfig.updateGuestCatalog(guestProductIds);
      toast.success('Guest catalog updated');
      setGuestCatalogOpen(false);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setGuestSaving(false);
    }
  };

  // Guest pricing: khách chưa đăng nhập thấy giá theo Price Group đã chọn (rỗng = giá base của variant)
  const [guestPricingOpen, setGuestPricingOpen] = React.useState(false);
  const [guestPriceGroupId, setGuestPriceGroupId] = React.useState<string>('');
  const [guestPricingSaving, setGuestPricingSaving] = React.useState(false);
  const [priceGroups, setPriceGroups] = React.useState<any[]>([]);

  const openGuestPricing = async () => {
    setGuestPricingOpen(true);

    try {
      const [configResp, groupsResp] = await Promise.all([
        RepositoryRemote.systemConfig.getGuestPricing(),
        RepositoryRemote.pricing.getPriceGroups('?page=1&limit=200'),
      ]);
      setGuestPriceGroupId(configResp?.data?.data?.priceGroupId ?? '');
      setPriceGroups(groupsResp?.data?.data ?? []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleSaveGuestPricing = async () => {
    try {
      setGuestPricingSaving(true);
      await RepositoryRemote.systemConfig.updateGuestPricing(guestPriceGroupId);
      toast.success('Guest pricing updated');
      setGuestPricingOpen(false);
    } catch (error) {
      handleAxiosError(error);
    } finally {
      setGuestPricingSaving(false);
    }
  };

  const handleToggleMasterPassword = async () => {
    try {
      await RepositoryRemote.systemConfig.toggleMasterPassword(!isMasterPasswordEnabled);
      setIsMasterPasswordEnabled(!isMasterPasswordEnabled);
      toast.success(`Master Password ${!isMasterPasswordEnabled ? 'enabled' : 'disabled'} successfully`);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleClearAllCache = async () => {
    try {
      await RepositoryRemote.cache.clearAll();
      toast.success('Clear all cache successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleClearAllProductsCache = async () => {
    try {
      await RepositoryRemote.cache.clearAllProducts();
      toast.success('Clear all products cache successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleClearAllUsersCache = async () => {
    try {
      await RepositoryRemote.cache.clearAllUsers();
      toast.success('Clear all users cache successfully');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const badgeData = [
    {
      name: 'Clear Cache',
      title: 'Are you sure to clear all cache?',
      icon: <DatabaseZap className="text-[#FFC327] w-[20px] h-[20px]" />,
      colorBgIcon: '#FFC32733',
      path: '',
      onClick: async () => handleClearAllCache(),
      isPopConfirm: false,
    },
    {
      name: 'Clear Products Cache',
      title: 'Are you sure to clear all products cache?',
      icon: <Package className="text-[#FFC327] w-[20px] h-[20px]" />,
      colorBgIcon: '#FF8F6B33',
      path: '',
      onClick: async () => handleClearAllProductsCache(),
      isPopConfirm: false,
    },
    {
      name: 'Clear Users Cache',
      title: 'Are you sure to clear all users cache?',
      icon: <UserRound className="text-[#FFC327] w-[20px] h-[20px]" />,
      colorBgIcon: '#5EE1DF33',
      path: '',
      onClick: async () => handleClearAllUsersCache(),
      isPopConfirm: false,
    },
    {
      name: 'Guest Catalog',
      title: '',
      icon: <Eye className="text-[#FFC327] w-[20px] h-[20px]" />,
      colorBgIcon: '#8B5CF633',
      path: '',
      onClick: async () => openGuestCatalog(),
      isPopConfirm: true,
    },
    {
      name: 'Guest Pricing',
      title: '',
      icon: <BadgeDollarSign className="text-[#FFC327] w-[20px] h-[20px]" />,
      colorBgIcon: '#10b98133',
      path: '',
      onClick: async () => openGuestPricing(),
      isPopConfirm: true,
    },
    {
      name: isMasterPasswordEnabled ? 'Master Password: ON' : 'Master Password: OFF',
      title: `Are you sure to ${isMasterPasswordEnabled ? 'disable' : 'enable'} Master Password?`,
      icon: <ShieldCheck className={`${isMasterPasswordEnabled ? 'text-green-500' : 'text-red-500'} w-[20px] h-[20px]`} />,
      colorBgIcon: isMasterPasswordEnabled ? '#10b98133' : '#ef444433',
      path: '',
      onClick: async () => handleToggleMasterPassword(),
      isPopConfirm: false,
      visible: profile?.email === 'namdfang@gmail.com',
    },
  ];

  const visibleBadgeData = badgeData.filter((item) => item.visible !== false);

  return (
    <div className="p-5 px-10 bg-transparent min-h-[calc(100vh-100px)]">
      <div className="mt-4">
        <Row gutter={[20, 20]} className="bg-transparent">
          {visibleBadgeData.map((item) => {
            const { name, title, icon, colorBgIcon, onClick, isPopConfirm } = item;

            return (
              <Col md={{ span: 4 }} span={240} key={name}>
                <Popconfirm
                  className="text-lg cursor-pointer"
                  title={title}
                  onConfirm={onClick}
                  okText="Yes"
                  cancelText="No"
                  disabled={isPopConfirm}
                >
                  <div onClick={isPopConfirm ? onClick : undefined}>
                    <div className="bg-white h-[70px] flex items-center gap-[20px] px-[20px] rounded-[10px] text-stone-700 hover:shadow-card duration-300 shadow-md">
                      <div
                        className="p-[10px] rounded-full w-[40px] h-[40px] flex justify-center items-center"
                        style={{ backgroundColor: colorBgIcon }}
                      >
                        {icon}
                      </div>
                      <div className="flex justify-between h-[50px] items-center">
                        <p className="text-[16px] font-semibold">{name as string}</p>{' '}
                      </div>
                    </div>
                  </div>
                </Popconfirm>
              </Col>
            );
          })}
        </Row>
      </div>

      <Modal
        title="Guest Catalog — Sản phẩm khách được thấy"
        open={guestCatalogOpen}
        footer={false}
        onCancel={() => setGuestCatalogOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-secondary">
            Khách <b>chưa đăng nhập</b> vào trang Catalog chỉ thấy các sản phẩm trong danh sách này (và chỉ mở được
            trang chi tiết của chúng). <b>Để trống = khách thấy toàn bộ catalog.</b> Không ảnh hưởng user đã đăng nhập.
          </p>
          <Select
            mode="multiple"
            showSearch
            allowClear
            filterOption={(input: string, option: any) =>
              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
            }
            options={products.map((p: any) => ({ value: p._id, label: p.title ?? p.name ?? p._id }))}
            value={guestProductIds}
            onChange={(v: string[]) => setGuestProductIds(v ?? [])}
            className="w-full"
            placeholder="Để trống = khách thấy toàn bộ catalog"
          />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setGuestCatalogOpen(false)}>Cancel</Button>
            <Button type="primary" loading={guestSaving} onClick={handleSaveGuestCatalog}>
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        title="Guest Pricing — Giá khách được thấy"
        open={guestPricingOpen}
        footer={false}
        onCancel={() => setGuestPricingOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-ink-secondary">
            Khách <b>chưa đăng nhập</b> vào Catalog thấy giá theo <b>Price Group</b> chọn dưới đây (gồm cả giá base và
            modifier override của group nếu có). <b>Để trống = khách thấy giá base mặc định của variant.</b> Không ảnh
            hưởng user đã đăng nhập.
          </p>
          <Select
            showSearch
            allowClear
            filterOption={(input: string, option: any) =>
              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
            }
            options={priceGroups.map((g: any) => ({ value: g._id, label: g.name ?? g._id }))}
            value={guestPriceGroupId || undefined}
            onChange={(v: string) => setGuestPriceGroupId(v ?? '')}
            className="w-full"
            placeholder="Để trống = giá base mặc định"
          />
          <div className="flex justify-end gap-2">
            <Button onClick={() => setGuestPricingOpen(false)}>Cancel</Button>
            <Button type="primary" loading={guestPricingSaving} onClick={handleSaveGuestPricing}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { Button, Modal, Select } from '@/components/compat';
import { toast } from 'sonner';
import { Plus, SlidersHorizontal } from '@/components/icons';

import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';
import CustomerPriceTable from '../../components/pricing/CustomerPriceTable';
import SelectVariantModal from '../../components/pricing/SelectVariantModal';
import ModifierPriceModal from '../../components/pricing/ModifierPriceModal';

const CustomerOverrideTab = () => {
  const [prices, setPrices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterUserId, setFilterUserId] = useState<string | undefined>();
  const [users, setUsers] = useState<any[]>([]);

  // Add override flow
  const [addStep, setAddStep] = useState<'idle' | 'selectUser' | 'selectVariants'>('idle');
  const [selectedUserId, setSelectedUserId] = useState<string | undefined>();
  const [selectedUserName, setSelectedUserName] = useState('');

  // Modifier price flow
  const [modifierSelectOpen, setModifierSelectOpen] = useState(false);
  const [modifierUserId, setModifierUserId] = useState<string | undefined>();
  const [modifierTarget, setModifierTarget] = useState<{ id: string; name: string } | null>(null);

  const fetchUsers = async () => {
    try {
      const resp = await RepositoryRemote.users.getUsers('?limit=200');
      setUsers(resp?.data?.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchPrices = useCallback(async () => {
    setLoading(true);
    try {
      let query = '?limit=500';
      if (filterUserId) query += `&userId=${filterUserId}`;
      const resp = await RepositoryRemote.pricing.getCustomerPrices(query);
      setPrices(resp?.data?.data || []);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  }, [filterUserId]);

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    fetchPrices();
  }, [fetchPrices]);

  // Top-level "Add Override" → select user first
  const handleAddOverride = () => {
    setSelectedUserId(undefined);
    setSelectedUserName('');
    setAddStep('selectUser');
  };

  // Per-user "Add Prices" from table row
  const handleAddOverridesForUser = (userId: string, userName: string) => {
    setSelectedUserId(userId);
    setSelectedUserName(userName);
    setAddStep('selectVariants');
  };

  const handleUserSelected = () => {
    if (!selectedUserId) return;
    const user = users.find((u: any) => u._id === selectedUserId);
    setSelectedUserName(user?.fullName || '');
    setAddStep('selectVariants');
  };

  const handleModifierUserSelected = () => {
    if (!modifierUserId) return;
    const user = users.find((u: any) => u._id === modifierUserId);
    setModifierTarget({ id: modifierUserId, name: user?.fullName || '' });
    setModifierSelectOpen(false);
  };

  const handleEditModifiers = (userId: string, userName: string) => {
    setModifierTarget({ id: userId, name: userName });
  };

  const handleAddVariants = async (
    items: Array<{ variantId: string; productId: string; providerId?: string; price: number; shippingFee?: number; extraItemFee?: number }>,
  ) => {
    try {
      const itemsWithUser = items.map((item) => ({
        ...item,
        userId: selectedUserId!,
      }));
      await RepositoryRemote.pricing.bulkUpsertCustomerPrices({ items: itemsWithUser });
      toast.success(`${items.length} price overrides saved for ${selectedUserName}`);
      setAddStep('idle');
      fetchPrices();
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between mb-4 gap-3">
        <Select
          placeholder="Filter by customer"
          allowClear
          showSearch
          optionFilterProp="label"
          value={filterUserId}
          onChange={(val) => setFilterUserId(val)}
          options={users.map((u: any) => ({
            label: `${u.fullName} (${u.email})`,
            value: u._id,
          }))}
          className="min-w-[280px]"
        />
        <div className="flex items-center gap-2">
          <Button onClick={() => { setModifierUserId(undefined); setModifierSelectOpen(true); }} className="flex items-center gap-2">
            <SlidersHorizontal size={16} /> Modifier Prices
          </Button>
          <Button type="primary" onClick={handleAddOverride} className="flex items-center gap-2">
            <Plus size={17} /> Add Override
          </Button>
        </div>
      </div>

      <CustomerPriceTable
        data={prices}
        loading={loading}
        reloadData={fetchPrices}
        onAddOverrides={handleAddOverridesForUser}
        onEditModifiers={handleEditModifiers}
      />

      {/* Step 1: Select customer modal */}
      <Modal
        title="Select Customer"
        open={addStep === 'selectUser'}
        onCancel={() => setAddStep('idle')}
        onOk={handleUserSelected}
        okText="Continue"
        okButtonProps={{ disabled: !selectedUserId }}
        width={480}
      >
        <div className="py-2">
          <label className="block text-sm font-medium text-gray-600 mb-2">Choose a customer to add price overrides</label>
          <Select
            placeholder="Search customer..."
            showSearch
            optionFilterProp="label"
            value={selectedUserId}
            onChange={setSelectedUserId}
            options={users.map((u: any) => ({
              label: `${u.fullName} (${u.email})`,
              value: u._id,
            }))}
            className="w-full"
          />
        </div>
      </Modal>

      {/* Step 2: SelectVariantModal */}
      <SelectVariantModal
        open={addStep === 'selectVariants'}
        onClose={() => setAddStep('idle')}
        onSubmit={handleAddVariants}
        title={`Add Price Overrides for "${selectedUserName}"`}
        userId={selectedUserId}
      />

      {/* Modifier: select customer first */}
      <Modal
        title="Chọn khách hàng"
        open={modifierSelectOpen}
        onCancel={() => setModifierSelectOpen(false)}
        onOk={handleModifierUserSelected}
        okText="Tiếp tục"
        okButtonProps={{ disabled: !modifierUserId }}
        width={480}
      >
        <div className="py-2">
          <label className="mb-2 block text-sm font-medium text-ink-secondary">
            Chọn khách hàng để override giá modifier
          </label>
          <Select
            placeholder="Tìm khách hàng..."
            showSearch
            optionFilterProp="label"
            value={modifierUserId}
            onChange={setModifierUserId}
            options={users.map((u: any) => ({
              label: `${u.fullName} (${u.email})`,
              value: u._id,
            }))}
            className="w-full"
          />
        </div>
      </Modal>

      {/* Modifier price editor */}
      <ModifierPriceModal
        open={!!modifierTarget}
        onClose={() => setModifierTarget(null)}
        scope="customer"
        ownerId={modifierTarget?.id}
        ownerName={modifierTarget?.name || ''}
        onSaved={fetchPrices}
      />
    </div>
  );
};

export default CustomerOverrideTab;

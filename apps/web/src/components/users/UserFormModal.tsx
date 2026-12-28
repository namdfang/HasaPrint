import { zodResolver } from '@hookform/resolvers/zod';
import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Modal, Select, Switch } from '@/components/compat';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';

import { RoleType, Status, WELCOME_DISCOUNT_AMOUNT, WELCOME_DISCOUNT_ORDERS } from 'shared';
import type { CreateUser, Provider, Role } from 'shared';
import { useAuthStore } from '@/store/authStore';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

const buildUserSchema = (isEdit: boolean) =>
  z.object({
    fullName: z.string().min(1, 'Please input your username'),
    email: z.string().min(1, 'Please input your email'),
    phone: z
      .string()
      .min(9, 'Phone must contain at least 9 character(s)')
      .max(15, 'Phone must contain at most 15 character(s)')
      .optional()
      .or(z.literal('')),
    gender: z.string().optional(),
    address: z.string().optional(),
    roleId: z.string().optional(),
    customRoleId: z.string().optional(),
    providerId: z.string().optional(),
    referrerId: z.string().optional(),
    shopName: z.string().optional(),
    sellerRemark: z.string().optional(),
    managedUserIds: z.array(z.string()).optional(),
    managedProductIds: z.array(z.string()).optional(),
    visibleProductIds: z.array(z.string()).optional(),
    apiAccess: z.boolean().optional(),
    welcomeDiscountEnabled: z.boolean().optional(),
    welcomeDiscountRemaining: z.coerce.number().int().min(0).max(1000).optional(),
    password: isEdit ? z.string().optional() : z.string().min(1, 'Please input your password'),
  });

type UserFormValues = z.infer<ReturnType<typeof buildUserSchema>>;

const emptyValues: UserFormValues = {
  fullName: '',
  email: '',
  phone: '',
  gender: undefined,
  address: '',
  roleId: undefined,
  customRoleId: undefined,
  providerId: undefined,
  referrerId: undefined,
  shopName: '',
  sellerRemark: '',
  managedUserIds: [],
  managedProductIds: [],
  visibleProductIds: [],
  apiAccess: false,
  welcomeDiscountEnabled: false,
  welcomeDiscountRemaining: 0,
  password: '',
};

interface UserFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  dataDefault?: any;
  onFinish: (values: CreateUser) => void;
  activeUser: any;
}

const UserFormModal: React.FC<UserFormModalProps> = ({
  modalTitle,
  isOpenModal,
  dataDefault,
  onFinish,
  activeUser,
}) => {
  const [openModal, setOpenModal] = isOpenModal;
  const [customRoles, setCustomRoles] = useState([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [active, setActive] = activeUser;

  // Chỉ SuperAdmin được gán phạm vi quản trị, và chỉ hiện khi role đang chọn là Admin.
  // Đọc reactive từ store (KHÔNG dùng getState() — snapshot lúc mount có thể chưa có profile).
  const profile = useAuthStore((state) => state.profile);
  const isSuperAdmin = profile?.role?.name === RoleType.SuperAdmin;
  // Admin/SuperAdmin được gán giới hạn catalog (visibleProductIds) cho Seller.
  const isAdminUser = profile?.role?.name === RoleType.Admin || isSuperAdmin;

  const schema = useMemo(() => buildUserSchema(!!dataDefault), [dataDefault]);

  const form = useForm<UserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  });

  const fetchRoles = async (roleQuery: string) => {
    try {
      const resp = await RepositoryRemote.roles.getRoles(roleQuery);
      setRoles(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchCustomRoles = async (roleQuery: string) => {
    try {
      const resp = await RepositoryRemote.customRoles.getCustomRoles(roleQuery);
      setCustomRoles(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchProviders = async (query: string) => {
    try {
      const resp = await RepositoryRemote.providers.getProviders(query);
      setProviders(resp?.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchUsers = async (query: string) => {
    try {
      const resp = await RepositoryRemote.users.getUsers(query);
      setUsers(resp?.data.data ?? []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const fetchProducts = async (query: string) => {
    try {
      const resp = await RepositoryRemote.product.getAllProducts(query);
      setProducts(resp?.data.data ?? []);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    fetchRoles('?page=1&limit=100&order=desc&status=1');
    fetchCustomRoles('?page=1&limit=100&order=desc&status=1');
    fetchProviders('');
    fetchUsers('?page=1&limit=500&order=desc');

    if (isAdminUser) {
      fetchProducts('?page=1&limit=500&order=desc');
    }
  }, []);

  useEffect(() => {
    if (dataDefault) {
      form.reset({
        ...emptyValues,
        fullName: dataDefault.fullName ?? '',
        email: dataDefault.email ?? '',
        phone: dataDefault.phone ?? '',
        gender: dataDefault.gender,
        address: dataDefault.address ?? '',
        roleId: dataDefault.roleId,
        customRoleId: dataDefault.customRoleId,
        providerId: dataDefault.providerId,
        referrerId: dataDefault.referrerId,
        shopName: dataDefault.shopName ?? '',
        sellerRemark: dataDefault.sellerRemark ?? '',
        managedUserIds: dataDefault.managedUserIds ?? [],
        managedProductIds: dataDefault.managedProductIds ?? [],
        visibleProductIds: dataDefault.visibleProductIds ?? [],
        apiAccess: dataDefault.apiAccess ?? false,
        welcomeDiscountEnabled: dataDefault.welcomeDiscountEnabled ?? false,
        welcomeDiscountRemaining: dataDefault.welcomeDiscountRemaining ?? 0,
      });
    } else {
      form.reset(emptyValues);
    }
  }, [dataDefault]);

  const selectFilterOption = (input: string, option: any): boolean =>
    option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false;

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
      }}
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) => onFinish(values as unknown as CreateUser))}
          autoComplete="off"
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="gender"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Gender</FormLabel>
                <Select
                  showSearch
                  filterOption={selectFilterOption}
                  options={[
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="address"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Address</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {/* Department field removed */}

          <FormField
            control={form.control}
            name="roleId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Role</FormLabel>
                <Select
                  showSearch
                  filterOption={selectFilterOption}
                  options={roles
                    // Ẩn SuperAdmin khỏi dropdown (chỉ gán được qua script create-super-admin.js);
                    // vẫn giữ option nếu user đang sửa VỐN là SuperAdmin để select không hiện id thô.
                    ?.filter((role: any) => role.name !== RoleType.SuperAdmin || role._id === field.value)
                    .map((role: any) => ({
                      value: role._id,
                      label: role.name,
                    }))}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="customRoleId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Custom Role</FormLabel>
                <Select
                  showSearch
                  filterOption={selectFilterOption}
                  options={customRoles?.map((customRole: any) => ({
                    value: customRole._id,
                    label: customRole.name,
                  }))}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="providerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Provider</FormLabel>
                <Select
                  showSearch
                  filterOption={selectFilterOption}
                  options={providers?.map((provider: any) => ({
                    value: provider._id,
                    label: provider.name,
                  }))}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                />
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="shopName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Shop Name</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Tên shop của seller" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="sellerRemark"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Seller Remark</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Ghi chú nội bộ về seller" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="referrerId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Referred by (người giới thiệu)</FormLabel>
                <Select
                  showSearch
                  allowClear
                  filterOption={selectFilterOption}
                  options={users
                    .filter((u: any) => !dataDefault?.email || u.email !== dataDefault.email)
                    .map((u: any) => ({ value: u._id, label: `${u.fullName} — ${u.email}` }))}
                  value={field.value}
                  onChange={field.onChange}
                  className="w-full"
                  placeholder="Chọn người giới thiệu"
                />
                <FormMessage />
              </FormItem>
            )}
          />

          {isSuperAdmin && roles.find((r: any) => r._id === form.watch('roleId'))?.name === RoleType.Admin && (
            <>
              <FormField
                control={form.control}
                name="managedUserIds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phạm vi quản lý — Sellers</FormLabel>
                    <Select
                      mode="multiple"
                      showSearch
                      allowClear
                      filterOption={selectFilterOption}
                      options={users.map((u: any) => ({ value: u._id, label: `${u.fullName} — ${u.email}` }))}
                      value={field.value}
                      onChange={field.onChange}
                      className="w-full"
                      placeholder="Để trống = thấy tất cả seller"
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="managedProductIds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phạm vi quản lý — Sản phẩm</FormLabel>
                    <Select
                      mode="multiple"
                      showSearch
                      allowClear
                      filterOption={selectFilterOption}
                      options={products.map((p: any) => ({ value: p._id, label: p.title ?? p.name ?? p._id }))}
                      value={field.value}
                      onChange={field.onChange}
                      className="w-full"
                      placeholder="Để trống = thấy tất cả sản phẩm"
                    />
                    <p className="text-xs text-ink-tertiary">
                      Admin bị giới hạn chỉ thấy đơn CỦA seller trong phạm vi VÀ chứa sản phẩm trong phạm vi. Để trống
                      cả 2 → toàn quyền như Admin thường.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          )}

          {isSuperAdmin && roles.find((r: any) => r._id === form.watch('roleId'))?.name === RoleType.ProductManager && (
            <FormField
              control={form.control}
              name="managedProductIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phạm vi quản lý — Sản phẩm</FormLabel>
                  <Select
                    mode="multiple"
                    showSearch
                    allowClear
                    filterOption={selectFilterOption}
                    options={products.map((p: any) => ({ value: p._id, label: p.title ?? p.name ?? p._id }))}
                    value={field.value}
                    onChange={field.onChange}
                    className="w-full"
                    placeholder="Để trống = thấy tất cả sản phẩm"
                  />
                  <p className="text-xs text-ink-tertiary">
                    Product Manager chỉ thấy/sửa được các sản phẩm trong phạm vi này trong Catalog, và chỉ thấy đơn (của
                    MỌI seller) có chứa sản phẩm trong phạm vi. Để trống → toàn quyền như Product Manager thường.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {isAdminUser && roles.find((r: any) => r._id === form.watch('roleId'))?.name === RoleType.Seller && (
            <FormField
              control={form.control}
              name="visibleProductIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Catalog — Sản phẩm được thấy</FormLabel>
                  <Select
                    mode="multiple"
                    showSearch
                    allowClear
                    filterOption={selectFilterOption}
                    options={products.map((p: any) => ({ value: p._id, label: p.title ?? p.name ?? p._id }))}
                    value={field.value}
                    onChange={field.onChange}
                    className="w-full"
                    placeholder="Để trống = thấy toàn bộ catalog"
                  />
                  <p className="text-xs text-ink-tertiary">
                    Seller chỉ thấy các sản phẩm trong danh sách ở Catalogs và chỉ đặt đơn được với chúng (kể cả
                    import/paste). Để trống → thấy toàn bộ catalog như bình thường.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {isAdminUser &&
            !!dataDefault &&
            [RoleType.Seller, RoleType.SellerManager].includes(
              roles.find((r: any) => r._id === form.watch('roleId'))?.name as RoleType,
            ) && (
              <FormField
                control={form.control}
                name="apiAccess"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between gap-4">
                      <FormLabel>Dùng API (Partner API)</FormLabel>
                      <Switch checked={!!field.value} onChange={field.onChange} />
                    </div>
                    <p className="text-xs text-ink-tertiary">
                      Bật để seller thấy nút API Keys, tự tạo key và đọc tài liệu API. Tắt → các key đã tạo cũng bị từ
                      chối.
                    </p>
                  </FormItem>
                )}
              />
            )}

          {isAdminUser &&
            !!dataDefault &&
            [RoleType.Seller, RoleType.SellerManager].includes(
              roles.find((r: any) => r._id === form.watch('roleId'))?.name as RoleType,
            ) && (
              <div className="space-y-2">
                <FormField
                  control={form.control}
                  name="welcomeDiscountEnabled"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between gap-4">
                        <FormLabel>
                          Giảm ${WELCOME_DISCOUNT_AMOUNT}/đơn cho {WELCOME_DISCOUNT_ORDERS} đơn đầu
                        </FormLabel>
                        <Switch
                          checked={!!field.value}
                          onChange={(checked: boolean) => {
                            field.onChange(checked);
                            // Bật lần đầu cho user chưa có lượt (vd admin tạo) → cấp đủ lượt mặc định
                            if (checked && !form.getValues('welcomeDiscountRemaining')) {
                              form.setValue('welcomeDiscountRemaining', WELCOME_DISCOUNT_ORDERS);
                            }
                          }}
                        />
                      </div>
                      <p className="text-xs text-ink-tertiary">
                        Mặc định tắt: thanh toán theo giá thường của price group. Bật → mỗi đơn thanh toán được giảm $
                        {WELCOME_DISCOUNT_AMOUNT} và trừ 1 lượt cho tới khi hết.
                      </p>
                    </FormItem>
                  )}
                />
                {form.watch('welcomeDiscountEnabled') && (
                  <FormField
                    control={form.control}
                    name="welcomeDiscountRemaining"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Số đơn còn được giảm</FormLabel>
                        <FormControl>
                          <Input type="number" min={0} max={1000} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
            )}

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div>
            <p className="mb-4">Active ?</p>
            <Switch
              defaultChecked={dataDefault?.status === Status.Active}
              checked={active}
              onChange={(e) => {
                setActive(e);
              }}
              style={{ marginBottom: '20px' }}
            />
          </div>

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export default UserFormModal;

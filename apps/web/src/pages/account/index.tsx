import React, { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Spin, Radio, DatePicker, Pagination, Upload } from '@/components/compat';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import type { PaginationProps } from '@/components/compat';
import { MapPin } from '@/components/icons';

import { type Action, ActionType, PAGE_SIZE_DEFAULT, PAGE_SIZE_OPTIONS, type User, ImageType, RoleType } from 'shared';
import { Camera, Loader2 } from '@/components/icons';
import { useAuthStore } from '../../store/authStore';

import ActionsTable from '../../components/actions/ActionTable';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';
import ChangePasswordModal from '../../components/users/ChangePasswordModal';

const accountSchema = z.object({
  fullName: z.string().optional(),
  email: z.string().optional(),
  birthday: z.any().optional(),
  gender: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  teleBotToken: z.string().optional(),
  teleChannelId: z.string().optional(),
});

type AccountValues = z.infer<typeof accountSchema>;

const Account: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(PAGE_SIZE_DEFAULT);
  const [initialForm, setInitialForm] = useState<User>();
  const { loading: loadingProfile, profile, setLoading: setLoadingProfile } = useAuthStore();
  const [avatar, setAvatar] = useState<{
    _id: string;
    url: string;
    previewUrl: string;
    thumbUrl: string;
  }>(profile?.avatar);

  const [loadingImage, setLoadingImage] = useState<boolean>(false);
  const [openChangePasswordDialog, setOpenChangePasswordDialog] = useState(profile?.forcePassChange || false);

  const [actions, setActions] = useState<Action[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loadingAction, setLoadingAction] = useState<boolean>(false);

  const form = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: profile ?? {},
  });

  const fetchAPI = async (query: string) => {
    setLoadingAction(true);
    try {
      const resp = await RepositoryRemote.actions.getAllActions(query);
      setActions(resp?.data.data);
      setTotal(resp?.data.total);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingAction(false);
  };
  const handleReloadData = () =>
    fetchAPI(`?page=${currentPage}&limit=${pageSize}&email=${profile?.email}&type=${ActionType.Login}`);

  const onChangePagination: PaginationProps['onChange'] = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  const onShowSizeChange: PaginationProps['onShowSizeChange'] = (current, pageSize) => {
    setPageSize(pageSize);
  };

  useEffect(() => {
    handleReloadData();
  }, [pageSize, currentPage]);

  const onFinish = async (values: AccountValues) => {
    const dataUpdateProfile = {
      ...values,
      birthday: values.birthday ? values.birthday.format('YYYY-MM-DD') : undefined,
      avatarId: avatar ? avatar._id : undefined,
    };

    if (dataUpdateProfile) {
      setLoadingProfile(true);
      try {
        await RepositoryRemote.auth.updateUser(dataUpdateProfile);
        toast.success('Update profile success!');
      } catch (error) {
        handleAxiosError(error);
      }
      setLoadingProfile(false);
    }
  };

  const handleFileChange = async ({ fileList }: { fileList: any[] }) => {
    const formData = new FormData();
    const file = fileList[fileList.length - 1].originFileObj;
    formData.append('file', file);
    formData.append('type', ImageType.Avatar);

    setLoadingImage(true);
    try {
      const resp = await RepositoryRemote.upload.uploadImage('', formData);
      setInitialForm({ ...initialForm, avatarId: resp.data.data._id });
      setAvatar(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoadingImage(false);
  };

  useEffect(() => {
    setInitialForm(profile);

    if (profile) form.reset(profile);
  }, [profile]);

  return (
    <div className="pb-10">
      <h1 className="text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-ink-primary sm:text-[40px]">Account</h1>
      <p className="mt-2 text-[17px] text-ink-secondary">Manage your profile, password and signed-in sessions.</p>

      <h2 className="mb-3 mt-8 text-[21px] font-semibold tracking-[-0.01em] text-ink-primary">Profile</h2>
      <Spin spinning={loadingProfile}>
        {initialForm && (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onFinish)}
              autoComplete="off"
              className="flex max-w-2xl flex-col gap-5 rounded-[22px] bg-surface-raised p-6 shadow-card md:p-8"
            >
              <div className="space-y-2 w-auto h-auto">
                <Label>Avatar</Label>
                <div>
                  <Upload listType="picture-card" onChange={handleFileChange} showUploadList={false}>
                    {loadingImage ? (
                      <div style={{ width: '100%' }}>
                        <Loader2 size={24} className="animate-spin" />
                      </div>
                    ) : avatar?.url ? (
                      <img src={avatar?.url} alt="avatar" style={{ width: '100%' }} />
                    ) : (
                      <Camera size={16} className="icon-uploader" />
                    )}
                  </Upload>
                </div>
              </div>

              <FormField
                control={form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full name</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ''} />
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
                      <Input disabled {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <Label>Password</Label>
                <Input disabled readOnly value="*********" />
              </div>

              <FormField
                control={form.control}
                name="birthday"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Birthday</FormLabel>
                    <FormControl>
                      <DatePicker className="w-full" value={field.value} onChange={field.onChange} />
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
                    <FormControl>
                      <Radio.Group value={field.value} onChange={(e) => field.onChange(e.target.value)}>
                        <Radio value="Female">Female</Radio>
                        <Radio value="Male">Male</Radio>
                      </Radio.Group>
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
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ''} />
                    </FormControl>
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
                      <div className="relative">
                        <MapPin
                          size={16}
                          className="absolute left-3 top-1/2 -translate-y-1/2 opacity-70"
                        />
                        <Input className="pl-9" {...field} value={field.value ?? ''} />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {profile?.role && [RoleType.Admin, RoleType.SuperAdmin, RoleType.SellerManager].includes(profile?.role.name) && (
                <div className="flex flex-col gap-5">
                  <FormField
                    control={form.control}
                    name="teleBotToken"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telegram Bot Token</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="teleChannelId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telegram Channel ID</FormLabel>
                        <FormControl>
                          <Input {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 md:flex-row md:w-full md:justify-between">
                <Button block onClick={() => setOpenChangePasswordDialog(true)} className="md:!w-auto">
                  Change password
                </Button>
                <Button type="primary" htmlType="submit" block className="md:!w-auto">
                  Save
                </Button>
              </div>
            </form>
          </Form>
        )}
      </Spin>
      <h2 className="mb-3 mt-10 text-[21px] font-semibold tracking-[-0.01em] text-ink-primary">Sessions</h2>
      <div className="rounded-[22px] bg-surface-raised p-3 shadow-card md:p-5">
        <ActionsTable data={actions} loading={loadingAction} reload={handleReloadData} />
      </div>

      {openChangePasswordDialog && (
        <ChangePasswordModal
          isOpenModal={[openChangePasswordDialog, setOpenChangePasswordDialog]}
          modalTitle="Change Password"
        />
      )}

      <div className="mt-4 w-fit ml-auto">
        <Pagination
          current={currentPage}
          total={total}
          pageSize={pageSize}
          onShowSizeChange={onShowSizeChange}
          onChange={onChangePagination}
          showSizeChanger
          pageSizeOptions={PAGE_SIZE_OPTIONS}
        />
      </div>
    </div>
  );
};

export default Account;

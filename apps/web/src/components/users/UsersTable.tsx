import React, { useState } from 'react';
import { Tag, Tooltip, Table, Dropdown, Avatar } from '@/components/compat';
import { toast } from 'sonner';
import type { TableProps, MenuProps } from '@/components/compat';
import { EllipsisVertical, Mail, MessageCircleWarning, UserPlus } from '@/components/icons';

import type { SetDebtLimitDto, Department, Role, CreateCreditTopup, User } from 'shared';
import { AuthProvider, myNanoid, Status, WELCOME_DISCOUNT_ORDERS } from 'shared';
import { useSearchParams } from 'react-router-dom';
import { CONFIG as C } from '../../constants';
import { CreditTopupModal } from './CreditTopupModal';

import UserFormModal from './UserFormModal';
import { formatDate, handleAxiosError } from '../../utils';
import ResetPasswordModal from './UserResetFormModal';
import { RepositoryRemote } from '../../services';
import UserLogs from '@/pages/users/UserLogs';
import { SetDebtLimitModal } from './SetDebtLimitModal';
import UserPricingDrawer from './UserPricingDrawer';

interface UsersTablePropsProp {
  data: User[];
  loading: boolean;
  reloadData: any;
  onChangeTable: TableProps<User>['onChange'];
  pagination: TableProps<User>['pagination'];
}

const UsersTable: React.FC<UsersTablePropsProp> = ({ data, loading, reloadData, onChangeTable, pagination }) => {
  const [recordAction, setRecordAction] = useState<User>({});
  const [openEditModal, setOpenEditModal] = useState(false);
  const [resetPasswordModalOpen, setResetPasswordModalOpen] = useState(false);
  const [dataFormDefault, setDataFormDefault] = useState<any>({});
  const [CreditTopupModalOpen, setCreditTopupModalOpen] = useState(false);
  const [setDebtLimitModalOpen, setSetDebtLimitModalOpen] = useState(false);
  const [pricingDrawerOpen, setPricingDrawerOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [userId, setUserId] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();

  const handleDropdownAction = (key: string) => {
    if (key === 'edit') {
      const dataDefaultValue = {
        fullName: recordAction?.fullName,
        email: recordAction?.email,
        phone: recordAction?.phone,
        roleId: recordAction?.roleId,
        customRoleId: recordAction?.customRoleId,
        otherPermissionIds: recordAction?.otherPermissionIds,
        gender: recordAction?.gender,
        address: recordAction?.address,
        department: recordAction?.department,
        departmentId: recordAction?.departmentId,
        externalId: recordAction?.externalId,
        referrerId: recordAction?.referrerId,
        shopName: recordAction?.shopName,
        sellerRemark: recordAction?.sellerRemark,
        managedUserIds: recordAction?.managedUserIds,
        managedProductIds: recordAction?.managedProductIds,
        visibleProductIds: recordAction?.visibleProductIds,
        apiAccess: recordAction?.apiAccess ?? false,
        welcomeDiscountEnabled: recordAction?.welcomeDiscountEnabled ?? false,
        welcomeDiscountRemaining: recordAction?.welcomeDiscountRemaining ?? 0,
      };
      setActive(recordAction.status === Status.Active);
      setOpenEditModal(true);
      setDataFormDefault(dataDefaultValue);
    } else if (key === 'credit-topup') {
      const dataDefaultValue = {
        id: recordAction?._id,
        amount: 0,
        systemNote: '',
        externalId: recordAction?.externalId,
      };
      setDataFormDefault(dataDefaultValue);
      setCreditTopupModalOpen(true);
    } else if (key === 'set-debt-limit') {
      const dataDefaultValue = {
        id: recordAction?._id,
        debtLimit: recordAction.debtLimit,
      };
      setDataFormDefault(dataDefaultValue);
      setSetDebtLimitModalOpen(true);
    } else if (key === 'force-change-password') {
      handleForceChangePassword();
    } else if (key === 'pricing') {
      setPricingDrawerOpen(true);
    } else if (key === 'clear-user-cache') {
      handleClearUserCache();
    } else {
      const dataDefaultValue = {
        id: recordAction?._id,
        password: myNanoid(),
      };
      setResetPasswordModalOpen(true);
      setDataFormDefault(dataDefaultValue);
    }
  };

  const handleForceChangePassword = async () => {
    try {
      await RepositoryRemote.users.forceChangePassword(recordAction?._id);
      toast.success('Success');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handleClearUserCache = async () => {
    try {
      await RepositoryRemote.users.clearUserCache(recordAction?._id);
      toast.success('Success');
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const onCloseHistory = () => {
    setSearchParams({});
    setUserId('');
  };

  const items: MenuProps['items'] = [
    {
      label: (
        <p onClick={() => handleDropdownAction('edit')} className="cursor-pointer">
          Edit
        </p>
      ),
      key: '0',
    },
    {
      label: (
        <p onClick={() => handleDropdownAction('reset')} className="cursor-pointer text-red-500">
          Reset Password
        </p>
      ),
      key: '1',
    },
    {
      label: (
        <p onClick={() => handleDropdownAction('credit-topup')} className="cursor-pointer">
          Credit topup
        </p>
      ),
      key: '2',
    },
    {
      label: (
        <p onClick={() => handleDropdownAction('force-change-password')} className="cursor-pointer">
          Force change password
        </p>
      ),
      key: '3',
    },
    {
      label: (
        <p onClick={() => handleDropdownAction('set-debt-limit')} className="cursor-pointer">
          Set Debt Limit
        </p>
      ),
      key: '4',
    },
    {
      label: (
        <p onClick={() => handleDropdownAction('clear-user-cache')} className="cursor-pointer">
          Clear user cache
        </p>
      ),
      key: '5',
    },
    {
      label: (
        <p onClick={() => handleDropdownAction('pricing')} className="cursor-pointer">
          Pricing
        </p>
      ),
      key: '6',
    },
  ];

  const columns: TableProps<User>['columns'] = [
    {
      title: 'Avatar',
      dataIndex: 'avatar',
      key: 'avatar',
      render: (text) => (
        <Avatar src={text || C.DEFAULT_IMAGE} size={40} className="border border-solid border-[#f0f0f0]" />
      ),
    },
    {
      title: 'Name & Email',
      dataIndex: 'name',
      key: 'name',
      render: (_: any, record: User) => (
        <div>
          <div
            className="font-semibold cursor-pointer hover:text-primary transition-all duration-300"
            onClick={() => {
              setUserId(record?._id);
              setSearchParams({ userId: record?._id });
            }}
          >
            <p>{record?.fullName}</p>
            <p>{record?.email}</p>
          </div>
          {record?.forcePassChange && (
            <Tooltip title="Force change password" className="text-primary">
              <MessageCircleWarning size={16} className="cursor-pointer text-[#77808f] font-normal rounded-sm mr-1" />
              Force change password
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Sign-up',
      dataIndex: 'authProvider',
      key: 'authProvider',
      render: (_: unknown, record: User) => <SignUpMethod user={record} />,
    },
    {
      title: 'Balance',
      dataIndex: 'balance',
      key: 'balance',
    },
    {
      title: 'Debt Limit',
      dataIndex: 'debtLimit',
      key: 'debtLimit',
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role: Role, user: User) => {
        return (
          <div>
            <p className="text-left font-semibold">{role.name}</p>
            <p className="text-left text-primary truncate">{user.provider?.name}</p>
          </div>
        );
      },
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      render: (department: Department) => <p className="text-left font-semibold">{department?.name as string}</p>,
    },
    {
      title: 'Shop / Referrer',
      dataIndex: 'shopName',
      key: 'shopName',
      render: (_: any, record: User) => {
        const referrer = (record as User & { referrer?: User })?.referrer;
        return (
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink-primary">{record?.shopName || '—'}</p>
            {referrer ? (
              <Tooltip title={`${referrer.fullName} · ${referrer.email}`}>
                <p className="truncate text-[12px] text-primary">↩ {referrer.fullName}</p>
              </Tooltip>
            ) : (
              <p className="text-[12px] text-ink-tertiary">Chưa có người giới thiệu</p>
            )}
          </div>
        );
      },
    },
    {
      title: 'Seller Remark',
      dataIndex: 'sellerRemark',
      key: 'sellerRemark',
      render: (text: string) =>
        text ? (
          <Tooltip title={text}>
            <p className="max-w-[220px] truncate text-[13px] text-ink-secondary">{text}</p>
          </Tooltip>
        ) : (
          <span className="text-ink-tertiary">—</span>
        ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (text) => <Tag color={text === '1' ? 'success' : 'error'}>{text === '1' ? 'Active' : 'InActive'}</Tag>,
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (date: string) => {
        return formatDate(date);
      },
    },
    {
      title: 'Actions',
      dataIndex: '',
      align: 'center',
      render: (_, record: any) => (
        <Dropdown menu={{ items }} trigger={['click']} placement="bottom">
          <span className="cursor-pointer">
            <EllipsisVertical size={17} onClick={() => setRecordAction(record)} />
          </span>
        </Dropdown>
      ),
    },
  ];

  const onFinish = async (values: User) => {
    console.log('Success in onFinish:', values);
    const submitData = {
      ...values,
      otherPermissionIds: [],
      status: active ? '1' : '0',
    };

    try {
      await RepositoryRemote.users.updateUserByAdmin(submitData);
      toast.success('Update user success !');
      setOpenEditModal(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }

    setDataFormDefault({});
  };

  const onResetFinish = async (values: User) => {
    console.log('Success:', values);
    const submitData = {
      ...values,
      otherPermissionIds: [],
    };

    try {
      await RepositoryRemote.users.resetPassword(submitData, recordAction?._id);
      toast.success('Update user success !');
      setResetPasswordModalOpen(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }

    setDataFormDefault({});
  };

  const onCreditTopupSubmit = async (values: User) => {
    const data: CreateCreditTopup = {
      userEmail: recordAction?.email,
      amount: values.amount,
      systemNote: values.systemNote,
      externalId: recordAction?.externalId,
    };

    try {
      await RepositoryRemote.transactions.createCreditTopup(data);
      toast.success('Topup success');
      setCreditTopupModalOpen(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }

    setDataFormDefault({});
  };

  const onSetDebtLimitSubmit = async (values: User) => {
    const data: SetDebtLimitDto = {
      userId: recordAction?._id,
      debtLimit: values.debtLimit,
    };

    try {
      await RepositoryRemote.users.setDebtLimit(data);
      toast.success(`Set debt limit success: ${values.debtLimit}`);
      setSetDebtLimitModalOpen(false);
      reloadData();
    } catch (error) {
      handleAxiosError(error);
    }

    setDataFormDefault({});
  };

  return (
    <div>
      <Table onChange={onChangeTable} columns={columns} dataSource={data} loading={loading} pagination={pagination} />

      {openEditModal && (
        <UserFormModal
          modalTitle="Update user"
          isOpenModal={[openEditModal, setOpenEditModal]}
          dataDefault={dataFormDefault}
          onFinish={onFinish}
          activeUser={[active, setActive]}
        />
      )}

      {resetPasswordModalOpen && (
        <ResetPasswordModal
          modalTitle="Reset password"
          isOpenModal={[resetPasswordModalOpen, setResetPasswordModalOpen]}
          dataDefault={dataFormDefault}
          onFinish={onResetFinish}
        />
      )}

      {userId && <UserLogs userId={userId} onCloseDrawer={onCloseHistory} isOpen={!!userId.length} />}
      {CreditTopupModalOpen && (
        <CreditTopupModal
          modalTitle="Credit topup"
          isOpenModal={[CreditTopupModalOpen, setCreditTopupModalOpen]}
          dataDefault={dataFormDefault}
          onFinish={onCreditTopupSubmit}
        />
      )}
      <SetDebtLimitModal
        modalTitle="Set Debt Limit"
        isOpenModal={[setDebtLimitModalOpen, setSetDebtLimitModalOpen]}
        dataDefault={dataFormDefault}
        onFinish={onSetDebtLimitSubmit}
      />
      {pricingDrawerOpen && (
        <UserPricingDrawer
          userId={recordAction?._id}
          userName={recordAction?.fullName}
          userEmail={recordAction?.email}
          currentPriceGroupIds={recordAction?.priceGroupIds}
          isOpen={pricingDrawerOpen}
          onClose={() => setPricingDrawerOpen(false)}
          onReloadUser={reloadData}
        />
      )}
    </div>
  );
};

const GoogleMark = () => (
  <svg width="12" height="12" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

function SignUpMethod({ user }: { user: User }) {
  const isGoogle = user.authProvider === AuthProvider.Google;
  const isEmail = user.authProvider === AuthProvider.Password;
  const remaining = user.welcomeDiscountRemaining ?? 0;

  return (
    <div className="min-w-[130px] space-y-1">
      {isGoogle && (
        <Tag color="processing" icon={<GoogleMark />}>
          Google
        </Tag>
      )}
      {isEmail &&
        (user.emailVerified === false ? (
          <Tag color="warning" icon={<Mail size={12} />}>
            Email · unverified
          </Tag>
        ) : (
          <Tag color="success" icon={<Mail size={12} />}>
            Email
          </Tag>
        ))}
      {!isGoogle && !isEmail && <Tag icon={<UserPlus size={12} />}>Admin created</Tag>}
      {isEmail && user.googleId && (
        <p className="flex items-center gap-1 text-[12px] text-ink-tertiary">
          <GoogleMark /> Google linked
        </p>
      )}
      {user.welcomeDiscountEnabled ? (
        <p className="text-[12px] text-ink-tertiary">
          Welcome offer: {remaining}/{WELCOME_DISCOUNT_ORDERS} left
        </p>
      ) : (
        (isGoogle || isEmail) && <p className="text-[12px] text-ink-tertiary">Welcome offer: off</p>
      )}
    </div>
  );
}

export default UsersTable;

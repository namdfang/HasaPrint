import {
  Bell,
  BookUser,
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  DollarSign,
  Info,
  Layers3,
  LayoutDashboard,
  type LucideIcon,
  Mail,
  Mails,
  Package,
  PackageSearch,
  Settings,
  ShoppingCart,
  Sparkles,
  UserCog,
  Users,
  Wallet,
  ArrowLeftRight,
  Wrench,
} from '@/components/icons';
import { RoleType } from 'shared';
import { PATHS } from '../../constants/paths';
import { permissionMap } from '../../constants/role';
import { useToolStore } from '../../store/toolStore';
import { hasManagerPermission, validatePermission } from '../../utils/permission';

export interface NavChild {
  key: string;
  label: string;
  path: string;
  icon?: LucideIcon;
  badge?: () => number | undefined;
  hasPer: boolean;
}

export interface NavSection {
  key: string;
  label: string;
  icon: LucideIcon;
  path?: string;
  badge?: () => number | undefined;
  hasPer: boolean;
  children?: NavChild[];
}

export interface NavGroup {
  key: string;
  label: string;
  sections: NavSection[];
}

export function useNavGroups(profile: any, unseen: number): NavGroup[] {
  const role = profile?.role?.name as RoleType | undefined;
  const myTools = useToolStore((state) => state.myTools);

  const orderChildren: NavChild[] = [
    {
      key: PATHS.ALL_ORDER,
      path: PATHS.ALL_ORDER,
      label: 'All Orders',
      hasPer: validatePermission(permissionMap[PATHS.ORDERS]),
    },
    {
      key: PATHS.ORDER_EXPORTED,
      path: PATHS.ORDER_EXPORTED,
      label: 'Exported',
      hasPer: validatePermission(permissionMap[PATHS.ORDER_EXPORTED]),
    },
    {
      key: PATHS.LABEL_MERGES,
      path: PATHS.LABEL_MERGES,
      label: 'Label Merges',
      hasPer: validatePermission(permissionMap[PATHS.LABEL_MERGES]),
    },
  ];

  if (role && ![RoleType.Shipment, RoleType.Logistics, RoleType.Accountant].includes(role)) {
    orderChildren.push({
      key: PATHS.ORDER_ISSUES,
      path: PATHS.ORDER_ISSUES,
      label: 'Issues',
      hasPer: validatePermission(permissionMap[PATHS.ORDER_ISSUES]),
    });
  }

  const managementChildren: NavChild[] = [
    ...((role === RoleType.Admin || role === RoleType.SuperAdmin)
      ? [
          {
            key: PATHS.DASHBOARD_MANAGER,
            path: PATHS.DASHBOARD_MANAGER,
            label: 'Dashboard Manager',
            icon: LayoutDashboard,
            hasPer: true,
          },
        ]
      : []),
    ...(validatePermission(permissionMap[PATHS.PRODUCT_MANAGER])
      ? [
          {
            key: PATHS.PRODUCT_MANAGER,
            path: PATHS.PRODUCT_MANAGER,
            label: 'Product Manager',
            icon: PackageSearch,
            hasPer: true,
          },
        ]
      : []),
    ...(validatePermission(permissionMap[PATHS.CATEGORY_MANAGER])
      ? [
          {
            key: PATHS.CATEGORY_MANAGER,
            path: PATHS.CATEGORY_MANAGER,
            label: 'Category Manager',
            icon: Layers3,
            hasPer: true,
          },
        ]
      : []),
    ...(validatePermission(permissionMap[PATHS.TOPUP_MANAGER])
      ? [
          {
            key: PATHS.TOPUP_MANAGER,
            path: PATHS.TOPUP_MANAGER,
            label: 'Topup Manager',
            icon: CircleDollarSign,
            hasPer: true,
          },
        ]
      : []),
    ...(validatePermission(permissionMap[PATHS.PAYMENT_MANAGER])
      ? [
          {
            key: PATHS.PAYMENT_MANAGER,
            path: PATHS.PAYMENT_MANAGER,
            label: 'Payment Manager',
            icon: Wallet,
            hasPer: true,
          },
        ]
      : []),
    ...(validatePermission(permissionMap[PATHS.USERS])
      ? [
          {
            key: PATHS.USERS,
            path: PATHS.USERS,
            label: 'User Manager',
            icon: Users,
            hasPer: true,
          },
        ]
      : []),
    ...(role && [RoleType.Admin, RoleType.SuperAdmin, RoleType.Manager].includes(role)
      ? [
          {
            key: PATHS.ORDER_MANAGER,
            path: PATHS.ORDER_MANAGER,
            label: 'Order Manager',
            icon: ShoppingCart,
            hasPer: true,
          },
          {
            key: PATHS.NOTIFICATIONS_MANAGER,
            path: PATHS.NOTIFICATIONS_MANAGER,
            label: 'Notifications Manager',
            icon: Bell,
            hasPer: true,
          },
          {
            key: PATHS.ORDER_ISSUES_MANAGER,
            path: PATHS.ORDER_ISSUES_MANAGER,
            label: 'Order Issues Manager',
            icon: Info,
            hasPer: true,
          },
          {
            key: PATHS.ROLES,
            path: PATHS.ROLES,
            label: 'Roles Manager',
            icon: BookUser,
            hasPer: true,
          },
          {
            key: PATHS.CUSTOM_ROLES,
            path: PATHS.CUSTOM_ROLES,
            label: 'Custom Roles Manager',
            icon: BookUser,
            hasPer: true,
          },
          {
            key: PATHS.DEPARTMENTS,
            path: PATHS.DEPARTMENTS,
            label: 'Department Manager',
            icon: BriefcaseBusiness,
            hasPer: true,
          },
          {
            key: PATHS.EMPLOYEE,
            path: PATHS.EMPLOYEE,
            label: 'Employee Manager',
            icon: Users,
            hasPer: true,
          },
          {
            key: PATHS.PROVIDER_MANAGER,
            path: PATHS.PROVIDER_MANAGER,
            label: 'Provider Manager',
            icon: Building2,
            hasPer: true,
          },
          {
            key: PATHS.PRICING,
            path: PATHS.PRICING,
            label: 'Pricing Manager',
            icon: DollarSign,
            hasPer: true,
          },
          {
            key: PATHS.MAIL_HISTORY,
            path: PATHS.MAIL_HISTORY,
            label: 'Mail History',
            icon: Mail,
            hasPer: true,
          },
          {
            key: PATHS.MAIL_TEMPLATE,
            path: PATHS.MAIL_TEMPLATE,
            label: 'Mail Template',
            icon: Mails,
            hasPer: true,
          },
          {
            key: PATHS.SETTINGS,
            path: PATHS.SETTINGS,
            label: 'Settings',
            icon: Settings,
            hasPer: true,
          },
        ]
      : []),
  ];

  const groups: NavGroup[] = [
    {
      key: 'main',
      label: 'Workspace',
      sections: [
        {
          key: PATHS.HOME,
          label: 'Dashboard',
          icon: LayoutDashboard,
          path: PATHS.HOME,
          hasPer: validatePermission(permissionMap[PATHS.HOME]),
        },
        {
          key: PATHS.ORDERS,
          label: 'Orders',
          icon: ShoppingCart,
          hasPer: validatePermission(permissionMap[PATHS.ORDERS]),
          // Chỉ Admin mới có dropdown Orders; các role khác ẩn dropdown — bấm vào thẳng order list
          ...([RoleType.Admin, RoleType.SuperAdmin].includes(role as RoleType)
            ? { children: orderChildren.filter((c) => c.hasPer) }
            : { path: PATHS.ALL_ORDER }),
        },
        {
          key: PATHS.CATALOG,
          label: 'Catalog',
          icon: Package,
          path: PATHS.CATALOG,
          hasPer: validatePermission(permissionMap[PATHS.CATALOG]),
        },
        {
          key: PATHS.TOPUPS,
          label: 'Topup',
          icon: Wallet,
          path: PATHS.TOPUPS,
          hasPer: !!profile,
        },
        {
          key: PATHS.TRANSACTIONS,
          label: 'Transactions',
          icon: ArrowLeftRight,
          path: PATHS.TRANSACTIONS,
          hasPer: !!profile,
        },
        {
          key: PATHS.TOOLS,
          label: 'Tools',
          icon: Wrench,
          path: PATHS.TOOLS,
          // Mặc định ẩn; chỉ hiện với SuperAdmin hoặc user được cấp ít nhất 1 tool (cấu hình trong tab Tools > Settings)
          hasPer: role === RoleType.SuperAdmin || (myTools?.length ?? 0) > 0,
        },
        {
          key: PATHS.ABOUT,
          label: 'About Us',
          icon: Sparkles,
          path: PATHS.ABOUT,
          hasPer: validatePermission(permissionMap[PATHS.ABOUT]),
        },
        {
          key: 'how-it-works',
          label: 'How it works',
          icon: Info,
          path: `${PATHS.ABOUT}#how-it-works`,
          // Chỉ khách chưa đăng nhập: cuộn tới chân trang About Us
          hasPer: !profile,
        },
      ],
    },
    {
      key: 'management',
      label: 'Management',
      sections: [
        {
          key: PATHS.MANAGER,
          label: 'Admin Tools',
          icon: UserCog,
          hasPer: hasManagerPermission(),
          children: managementChildren.filter((c) => c.hasPer),
        },
      ],
    },
  ];

  return groups
    .map((g) => ({
      ...g,
      sections: g.sections.filter(
        (s) => s.hasPer && (!s.children || s.children.length > 0 || s.path),
      ),
    }))
    .filter((g) => g.sections.length > 0);
}

export function flattenNav(groups: NavGroup[]): NavChild[] {
  const flat: NavChild[] = [];
  groups.forEach((g) => {
    g.sections.forEach((s) => {
      if (s.path) {
        flat.push({ key: s.key, path: s.path, label: s.label, icon: s.icon, hasPer: s.hasPer });
      }
      s.children?.forEach((c) => flat.push(c));
    });
  });
  return flat;
}

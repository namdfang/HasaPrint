import { lazy } from 'react';
import { PATHS } from './paths';

const Home = lazy(() => import('../pages/home'));
const Settings = lazy(() => import('../pages/settings'));
const Tools = lazy(() => import('../pages/tools'));
const DashBoardManager = lazy(() => import('../pages/home/manager'));
const AllOrders = lazy(() => import('../pages/orders/allOrders'));
const DropshipOrder = lazy(() => import('../pages/orders/dropshipOrders'));
const StockOrder = lazy(() => import('../pages/orders/stockOrders'));
const ManagerOrder = lazy(() => import('../pages/orders/managerOrder'));
const OrderInventory = lazy(() => import('../pages/orders/orderInventory'));
const CreateManualOrder = lazy(() => import('../pages/orders/CreateOrder/ManualOrder'));
const CreateLabelOrder = lazy(() => import('../pages/orders/CreateOrder/LabelOrder'));
const ImportOrder = lazy(() => import('../pages/orders/importOrder'));
const ImportOrderTrackings = lazy(() => import('../pages/orders/importOrderTracking'));
const ImportDropShipOrderTrackings = lazy(() => import('../pages/orders/importDropShipOrderTracking'));
const ImportOrderShipOuts = lazy(() => import('../pages/orders/importOrderShipOuts'));
const ImportDropShipOrderStatus = lazy(() => import('../pages/orders/importOrderStatus'));
const ImportTracking = lazy(() => import('../components/tracking/importTracking'));
const ImportStockOrder = lazy(() => import('../pages/orders/ImportStockOrder'));
const ImportStockOrderStatus = lazy(() => import('../pages/orders/importStockOrderStatus'));
const ImportStockOrderTracking = lazy(() => import('../pages/orders/importStockOrderTracking'));


const MakePayment = lazy(() => import('../pages/orders/makePayment'));
const MakePaymentDropShip = lazy(() => import('../pages/orders/makePaymentDropShip'));
const MakePaymentStock = lazy(() => import('../pages/orders/makePaymentStock'));
const OrderIssues = lazy(() => import('../pages/orders/issues'));
const ManagerOrderIssues = lazy(() => import('../pages/orders/issues/ManagerOrderIssue'));
const OrderIssuesCreate = lazy(() => import('../pages/orders/issues/OrderIssuesCreate'));
const OrderExported = lazy(() => import('../pages/export'));
const LabelMerges = lazy(() => import('../pages/orders/labelMerges'));
const UpdateDropShipOrderItemInfo = lazy(() => import('../pages/orders/UpdateDropShipOrderItemInfo'));
const UpdateDropShipOrderItemWeight = lazy(() => import('../pages/orders/UpdateDropShipOrderItemWeight'));
const ImportDropShipOrder = lazy(() => import('../pages/orders/ImportDropshipOrder'));
const UpdateDropShipOrderPrice = lazy(() => import('../pages/orders/UpdateDropShipOrderPrice'));

const Tracking = lazy(() => import('../pages/trackings'));

const Catalogs = lazy(() => import('../pages/catalogs'));
const ProductManager = lazy(() => import('../pages/catalogs/products'));
const Categories = lazy(() => import('../pages/catalogs/categories'));
const Providers = lazy(() => import('../pages/providers'));
const ProductDetail = lazy(() => import('../pages/catalogs/products/ProductDetail'));
const ProductMatch = lazy(() => import('../pages/catalogs/products/ProductMatch'));
const ProductDuplicate = lazy(() => import('../pages/catalogs/products/ProductDuplicate'));

const ProductForm = lazy(() => import('../pages/catalogs/productForm'));

const Commission = lazy(() => import('../pages/commission'));
const DropShipCommission = lazy(() => import('../pages/dropShipCommission'));

const ExportCustomsFile = lazy(() => import('../pages/exportCustomsFile'));

const Artworks = lazy(() => import('../pages/artworks'));

const Payments = lazy(() => import('../pages/billing/payments/Payments'));
const PaymentManager = lazy(() => import('../pages/billing/payments/PaymentManager'));
const Topups = lazy(() => import('../pages/billing/wallet'));
const NewTopup = lazy(() => import('../pages/billing/wallet/NewTopup'));
const Transactions = lazy(() => import('../pages/billing/transactions'));
const ManagerTopUp = lazy(() => import('../pages/billing/wallet/ManagerTopUp'));

const Stores = lazy(() => import('../pages/stores/stores'));

const Activities = lazy(() => import('../pages/activities'));
const ActivitiesManager = lazy(() => import('../pages/activities/manager'));

const ManagerStore = lazy(() => import('../pages/stores/managerStore'));

const Users = lazy(() => import('../pages/users'));
const Departments = lazy(() => import('../pages/departments'));
const ReferrerManager = lazy(() => import('../pages/referrer-manager'));

const MailTemplate = lazy(() => import('../pages/mailTemplates'));
const MailHistory = lazy(() => import('../pages/mailHistory'));
const Roles = lazy(() => import('../pages/roles'));
const CustomRoles = lazy(() => import('../pages/custom-roles'));

const Notifications = lazy(() => import('../pages/notifications'));
const NotificationsManager = lazy(() => import('../pages/notifications/manager'));

const Pricing = lazy(() => import('../pages/pricing'));
const Webhooks = lazy(() => import('../pages/webhooks'));

const Actions = lazy(() => import('../pages/actions'));

const Employee = lazy(() => import('../pages/employee'));

const Account = lazy(() => import('../pages/account'));

const Feedback = lazy(() => import('../pages/feedback'));
const AboutUs = lazy(() => import('../pages/about'));
const ApiKeysPage = lazy(() => import('../pages/account/api-keys'));
const ApiKeysManagerPage = lazy(() => import('../pages/api-keys-manager'));

type RouterConfig = {
  path: (typeof PATHS)[keyof typeof PATHS];
  component: React.ElementType;
};

export const routerConfig: RouterConfig[] = [
  {
    path: PATHS.HOME,
    component: Home,
  },
  {
    path: PATHS.ABOUT,
    component: AboutUs,
  },
  {
    path: PATHS.SETTINGS,
    component: Settings,
  },
  {
    path: PATHS.TOOLS,
    component: Tools,
  },
  {
    path: PATHS.DASHBOARD_MANAGER,
    component: DashBoardManager,
  },
  // orders
  {
    path: PATHS.ALL_ORDER,
    component: AllOrders,
  },
  // {
  //   path: PATHS.DROPSHIP_ORDER,
  //   component: DropshipOrder,
  // },
  // {
  //   path: PATHS.STOCK_ORDER,
  //   component: StockOrder,
  // },
  {
    path: PATHS.ORDER_MANAGER,
    component: ManagerOrder,
  },
  {
    path: PATHS.ORDER_INVENTORY,
    component: OrderInventory,
  },
  {
    path: PATHS.CREATE_MANUAL_ORDER,
    component: CreateManualOrder,
  },
  {
    path: PATHS.CREATE_LABEL_ORDER,
    component: CreateLabelOrder,
  },
  {
    path: PATHS.IMPORT_ORDER,
    component: ImportOrder,
  },
  {
    path: PATHS.IMPORT_DROPSHIP_ORDER,
    component: ImportDropShipOrder,
  },
  {
    path: PATHS.IMPORT_DROPSHIP_PRICE_ORDER,
    component: UpdateDropShipOrderPrice,
  },
  {
    path: PATHS.IMPORT_DROPSHIP_ORDER_ITEM_INFO,
    component: UpdateDropShipOrderItemInfo,
  },
  {
    path: PATHS.IMPORT_DROPSHIP_ORDER_ITEM_WEIGHT,
    component: UpdateDropShipOrderItemWeight,
  },
  {
    path: PATHS.IMPORT_ORDER_TRACKING,
    component: ImportOrderTrackings,
  },
  {
    path: PATHS.IMPORT_DROPSHIP_ORDER_TRACKING,
    component: ImportDropShipOrderTrackings,
  },
  {
    path: PATHS.IMPORT_ORDER_SHIP_OUTS,
    component: ImportOrderShipOuts,
  },
  {
    path: PATHS.IMPORT_DROPSHIP_ORDER_STATUS,
    component: ImportDropShipOrderStatus,
  },
  {
    path: PATHS.IMPORT_TRACKING,
    component: ImportTracking,
  },
  {
    path: PATHS.MAKE_PAYMENT,
    component: MakePayment,
  },
  {
    path: PATHS.MAKE_PAYMENT_DROP_SHIP,
    component: MakePaymentDropShip,
  },
  {
    path: PATHS.MAKE_PAYMENT_STOCK,
    component: MakePaymentStock,
  },
  {
    path: PATHS.IMPORT_STOCK_ORDER,
    component: ImportStockOrder,
  },
  {
    path: PATHS.IMPORT_STOCK_ORDER_STATUS,
    component: ImportStockOrderStatus,
  },
  {
    path: PATHS.IMPORT_STOCK_ORDER_TRACKING,
    component: ImportStockOrderTracking,
  },
  {
    path: PATHS.ORDER_ISSUES,
    component: OrderIssues,
  },
  {
    path: PATHS.ORDER_ISSUES_MANAGER,
    component: ManagerOrderIssues,
  },
  {
    path: PATHS.ORDER_ISSUES_CREATE,
    component: OrderIssuesCreate,
  },
  {
    path: PATHS.ORDER_EXPORTED,
    component: OrderExported,
  },
  {
    path: PATHS.LABEL_MERGES,
    component: LabelMerges,
  },
  // catalog
  {
    path: PATHS.CATALOG,
    component: Catalogs,
  },
  {
    path: PATHS.PRODUCT_MANAGER,
    component: ProductManager,
  },
  {
    path: PATHS.CATEGORY_MANAGER,
    component: Categories,
  },
  {
    path: PATHS.PRODUCT_DETAIL,
    component: ProductDetail,
  },
  {
    path: PATHS.PRODUCT_MATCH,
    component: ProductMatch,
  },
  {
    path: PATHS.PRODUCT_DUPLICATE,
    component: ProductDuplicate,
  },
  {
    path: PATHS.PRODUCT_CREATE,
    component: ProductForm,
  },
  {
    path: PATHS.PRODUCT_EDIT,
    component: ProductForm,
  },
  // providers
  {
    path: PATHS.PROVIDER_MANAGER,
    component: Providers,
  },
  // artworks
  // {
  //   path: PATHS.ARTWORKS,
  //   component: Artworks,
  // },
  // stores
  // {
  //   path: PATHS.STORES,
  //   component: Stores,
  // },
  // {
  //   path: PATHS.STORE_MANAGER,
  //   component: ManagerStore,
  // },

  // activities
  // {
  //   path: PATHS.ACTIVITIES,
  //   component: Activities,
  // },
  // {
  //   path: PATHS.ACTIVITIES_MANAGER,
  //   component: ActivitiesManager,
  // },

  // users
  {
    path: PATHS.USERS,
    component: Users,
  },

  {
    path: PATHS.REFERRER,
    component: ReferrerManager,
  },

  // departments
  {
    path: PATHS.DEPARTMENTS,
    component: Departments,
  },

  // mail history
  {
    path: PATHS.MAIL_HISTORY,
    component: MailHistory,
  },
  {
    path: PATHS.MAIL_TEMPLATE,
    component: MailTemplate,
  },

  {
    path: PATHS.ROLES,
    component: Roles,
  },

  {
    path: PATHS.CUSTOM_ROLES,
    component: CustomRoles,
  },

  {
    path: PATHS.NOTIFICATIONS,
    component: Notifications,
  },
  {
    path: PATHS.NOTIFICATIONS_MANAGER,
    component: NotificationsManager,
  },

  // pricing
  {
    path: PATHS.PRICING,
    component: Pricing,
  },

  {
    path: PATHS.WEBHOOKS,
    component: Webhooks,
  },

  // {
  //   path: PATHS.ACTIONS,
  //   component: Actions,
  // },

  // employee
  {
    path: PATHS.EMPLOYEE,
    component: Employee,
  },

  // billing
  {
    path: PATHS.PAYMENTS,
    component: Payments,
  },
  {
    path: PATHS.PAYMENT_MANAGER,
    component: PaymentManager,
  },
  {
    path: PATHS.TOPUPS,
    component: Topups,
  },
  {
    path: PATHS.TOPUP_NEW,
    component: NewTopup,
  },
  {
    path: PATHS.TRANSACTIONS,
    component: Transactions,
  },
  {
    path: PATHS.TOPUP_MANAGER,
    component: ManagerTopUp,
  },

  {
    path: PATHS.ACCOUNT,
    component: Account,
  },
  {
    path: PATHS.FEEDBACK,
    component: Feedback,
  },
  {
    path: PATHS.ACCOUNT_API_KEYS,
    component: ApiKeysPage,
  },
  {
    path: PATHS.API_KEYS_MANAGER,
    component: ApiKeysManagerPage,
  },
  {
    path: PATHS.TRACKING,
    component: Tracking,
  },
  // {
  //   path: PATHS.COMMISSION,
  //   component: Commission,
  // },
  // {
  //   path: PATHS.DROP_SHIP_COMMISSION,
  //   component: DropShipCommission,
  // },
  // {
  //   path: PATHS.EXPORT_CUSTOMS_FILE,
  //   component: ExportCustomsFile,
  // },
];

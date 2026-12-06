export const PATHS = {
  HOME: '/dashboard',
  TOOLS: '/tools',
  SETTINGS: '/settings',
  SETTINGS_USER: '/user-settings',
  ORDERS: '/orders',
  ALL_ORDER: '/orders/list',
  DROPSHIP_ORDER: '/orders/dropship',
  STOCK_ORDER: '/orders/stock',
  ORDER_MANAGER: '/orders/manager',
  ORDER_ISSUES: '/orders/order-issues',
  ORDER_ISSUES_MANAGER: '/orders/order-issues-manager',
  ORDER_ISSUES_CREATE: '/orders/order-issues/create',
  ORDER_INVENTORY: '/orders/stock-status',
  ORDER_TRACKING: '/orders/tracking',
  CREATE_MANUAL_ORDER: '/orders/create',
  CREATE_LABEL_ORDER: '/orders/create-label-order',
  IMPORT_ORDER: '/orders/import',
  IMPORT_DROPSHIP_ORDER: '/orders/dropship/import',
  IMPORT_DROPSHIP_PRICE_ORDER: '/orders/dropship/import-price',
  IMPORT_DROPSHIP_ORDER_ITEM_INFO: '/orders/dropship/import-item-info',
  IMPORT_DROPSHIP_ORDER_ITEM_WEIGHT: '/orders/dropship/import-item-weight',
  IMPORT_ORDER_TRACKING: '/orders/import-trackings',
  IMPORT_DROPSHIP_ORDER_TRACKING: '/orders/dropship/import-trackings',
  IMPORT_ORDER_SHIP_OUTS: '/orders/import-ship-outs',
  IMPORT_DROPSHIP_ORDER_STATUS: '/orders/dropship/import-status',
  IMPORT_STOCK_ORDER: '/orders/stock/import',
  IMPORT_STOCK_ORDER_TRACKING: '/orders/stock/import-trackings',
  IMPORT_STOCK_ORDER_STATUS: '/orders/stock/import-status',
  MAKE_PAYMENT: '/orders/make-payment',
  MAKE_PAYMENT_DROP_SHIP: '/orders/dropship/make-payment',
  MAKE_PAYMENT_STOCK: '/orders/stock/make-payment',
  ORDER_EXPORTED: '/orders/exported',
  LABEL_MERGES: '/orders/label-merges',

  TRACKING: '/tracking',
  IMPORT_TRACKING: '/trackings/import',

  MANAGER: '/manager',
  DASHBOARD_MANAGER: '/dashboard-manager',

  CATALOG: '/catalog',
  CATEGORY_MANAGER: '/category-manager',
  PRODUCT_MANAGER: '/catalog/products',
  PRODUCT_DETAIL: '/product/:id/:title',
  PRODUCT_MATCH: '/orders/match-product',
  PRODUCT_DUPLICATE: '/orders/duplicate-product',
  PRODUCT_CREATE: '/products/create',
  PRODUCT_EDIT: '/products/edit/:id',

  PROVIDER_MANAGER: '/providers',

  ARTWORKS: '/artworks',

  PAYMENTS: '/payments',
  PAYMENT_MANAGER: '/payment-manager',
  TOPUPS: '/topup',
  TOPUP_NEW: '/topup/new',
  TRANSACTIONS: '/transactions',
  TOPUP_MANAGER: '/topup-manager',

  COMMISSION: '/commission',
  DROP_SHIP_COMMISSION: '/dropship-commission',

  STORES: '/stores',
  STORE_MANAGER: '/store-manager',

  ACTIVITIES: '/activities',
  ACTIVITIES_MANAGER: '/activities-manager',

  ACCOUNT: '/account',

  USERS: '/users',
  REFERRER: '/referrer-manager',
  EMPLOYEE: '/employee',

  DEPARTMENTS: '/departments',

  MAIL_HISTORY: '/mail-history',
  MAIL_TEMPLATE: '/mail-template',
  ROLES: '/roles',
  CUSTOM_ROLES: '/custom-roles',

  NOTIFICATIONS: '/notifications',
  NOTIFICATIONS_MANAGER: '/notifications-manager',

  PRICING: '/pricing',

  WEBHOOKS: '/webhooks',

  ACTIONS: 'actions',

  EXPORT_CUSTOMS_FILE: '/export-customs-file',

  FEEDBACK: '/feedback',

  ABOUT: '/about-us',

  ACCOUNT_API_KEYS: '/account/api-keys',
  API_KEYS_MANAGER: '/api-keys-manager',
  DEVELOPERS: '/developers',

  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  ERROR_403: '/forbidden',
  ERROR_404: '/error/404',
  ANY: '*',
} as const;

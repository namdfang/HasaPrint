import type { ExcelImportOrderTracking } from 'shared';

export const dataTemplateImportOrderTracking: Record<keyof ExcelImportOrderTracking, string | number>[] = [
  {
    'Order ID': '576678815200284887zz',
    'Tracking Number': '772004',
    'Shipping Label URL': 'https://t.17track.net/en?nums=2002',
  },
  {
    'Order ID': '576691155679219851',
    'Tracking Number': '123456788',
    'Shipping Label URL': 'https://t.17track.net/en?nums=2',
  },
  {
    'Order ID': '576691155679219852',
    'Tracking Number': '123456787',
    'Shipping Label URL': 'https://t.17track.net/en?nums=3',
  },
  {
    'Order ID': '576691155679219853',
    'Tracking Number': '123456786',
    'Shipping Label URL': 'https://t.17track.net/en?nums=4',
  },
];

// Order ID, Tracking Number, Lable Url
export const arrayRequiredImportDataOrderTracking = ['orderId', 'trackingNumber', 'shippingLabelUrl'];

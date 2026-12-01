/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosInstance } from 'axios';
import axios, { AxiosError } from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';
import { RedisCacheService } from '@/modules/redis-cache/redis-cache.service';

import { ApiConfigService } from './api-config.service';

// https://printeeshub.com/docs#operation/single_crate_api_v1

const MOCK_ORDER_DETAIL = {
  status: 'PROCESSED',
  tracking: '9200190368766582654245',
  tracking_status: 'info. received',
  tracking_datetime: '2024-12-19T01:45:00.000Z',
  tracking_status_last: 'Shipping Label Created, USPS Awaiting Item',
  device_print: '',
  platform_shipping: 'tiktok_shipping',
  seller: 'PS_7HUERRY5_1376',
  address_1: '4929 N Burnaby Dr',
  address_2: '',
  city: 'COVINA',
  post_code: '91724',
  phone: '.',
  state: 'CA',
  country: 'US',
  last_name: '.',
  first_name: 'Sabrina Rodriguez',
  product_options: [
    {
      sku: '5000BK00L',
      quantity: 1,
      mockupsFront: 'https://',
      mockupsBack: '',
      designFront: 'https://',
      designBack: '',
      size: 'L',
      color: 'BLACK',
      category: 'Gildan 5000',
      designFrontBackup: 'https://',
    },
  ],
  updated_at: '2024-12-21T13:50:44.989Z',
  amount: 6.24,
  url_label: 'https://',
  url_label_backup: 'https://',
  id_order: 'PO-211-02013623199270908-1',
  id_fulfill: 'WMHXu4',
  method_shipping: 'Standard',
  note: 'PKDTemu-Vy',
  designer_updated_at: '2024-12-20T01:31:12.047Z',
  mockup_updated_at: '2024-12-21T13:27:43.979Z',
  worker_updated_at: '2024-12-21T13:50:44.989Z',
  printer_updated_at: '2024-12-20T03:25:02.524Z',
  label_geted: true,
  mockup_geted: true,
  created_at: '2024-12-19T10:59:11.650Z',
  history_action: [
    {
      type: 'GET_PRINT',
      user: '6754526aebffe364fa5caf29',
      updated_at: '2024-12-20T03:25:02.524Z',
      _id: '6764e38e53616f00b70e5ec1',
    },
    {
      type: 'GET_MOCKUP',
      user: '6739fdea2702c7d7b3a10a5e',
      updated_at: '2024-12-21T13:27:43.979Z',
      _id: '6766c24f9ae315aece18dc41',
    },
    {
      type: 'PRINT_LABEL',
      user: '673f3d40377cd1226584ec63',
      updated_at: '2024-12-21T13:50:44.989Z',
      _id: '6766c7b49ae315aece18e43d',
    },
  ],
  designer: '67296e0501d3ea005c44c892',
  printer: '6754526aebffe364fa5caf29',
  mockup: '6739fdea2702c7d7b3a10a5e',
  worker: '673f3d40377cd1226584ec63',
};

type OrderDetail = typeof MOCK_ORDER_DETAIL;

type CreateOrderItem = {
  sku: string;
  quantity: number;
  designFront: string;
  designBack: string;
  mockupsFront: string;
  mockupsBack: string;
};

type CreateOrderPayload = {
  platform_shipping: 'tiktok_shipping' | 'seller_shipping';
  seller: string;
  address_1: string;
  address_2: string;
  city: string;
  post_code: string;
  phone: string;
  state: string;
  country: string;
  last_name: string;
  first_name: string;
  product_options: CreateOrderItem[];
  url_label: string;
  tracking_id: string;
  id_order: string;
  method_shipping: 'Standard' | 'Rush Product' | 'Expedite Tiktok';
  note: string;
};

type Variants = [
  {
    category: string;
    name: string;
    variations: Array<{
      size: string;
      sku: string;
      color: string;
      stock: number;
      status: string;
    }>;
  },
];

type ApiResponse = {
  status: boolean;
  message: string;
  order_id: string;
  order_fulfill_id: string;
  tracking_id: string;
  amount: number;
};

type BulkCreateOrderResponse = {
  status: boolean;
  data: {
    successfulOrders: Array<{
      id_order: string;
      order_fulfill_id?: string;
      id_fulfill: string;
      tracking_id: string;
      amount: number;
    }>;
    failedOrders: Array<{
      id_order: string;
      error: string;
    }>;
  };
  message: string;
};

type ErrorResponse = {
  status: boolean;
  message?: string;
  error?: string;
};

// cspell:disable
const PRODUCT_ID_MAP: Record<string, string> = {
  'Classic T-Shirt Gildan 5000 ( SHIP BY TIKTOK)': 'Classic T-Shirt',
  'SWEATSHIRT G18000 ( SHIP BY TIKTOK)': 'Sweatshirt',
  'HOODIE G18500 ( SHIP BY TIKTOK)': 'Hoodie',
  'Classic T-Shirt Gildan 5000 SHIP BY TIKTOK': 'Classic T-Shirt',
  'SWEATSHIRT G18000 SHIP BY TIKTOK': 'Sweatshirt',
  'Unisex HOODIE G18500': 'Hoodie',
  'HOODIE G18500 SHIP BY TIKTOK': 'Hoodie',
  'SWEATSHIRT G18000 | SHIP BY TIKTOK': 'Sweatshirt',
} as const;
// cspell:enable

export class PrinteesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrinteesError';
  }
}

@Injectable()
export class PrinteesService {
  private printeesAxios: AxiosInstance;

  private apiUrl: string;

  private apiKey: string;

  constructor(
    private readonly configService: ApiConfigService,
    private readonly redisCacheService: RedisCacheService,
  ) {
    this.apiUrl = this.configService.printees.apiUrl;
    this.apiKey = this.configService.printees.apiKey;

    this.printeesAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
        'X-API-KEY': 'auth ' + this.apiKey,
      },
    });

    this.printeesAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        console.log('🚀 ~ PrinteesService ~ constructor ~ error:', error);

        throw new PrinteesError(
          error.response?.data.message || error.response?.data.error || 'Printees Request: ' + error.message,
        );
      },
    );
  }

  validateMockupsArtworks(lineItem: LineItemDocument) {
    if (!lineItem.frontArtwork && !lineItem.backArtwork) {
      throw new Error('No artwork found');
    }

    // if (!lineItem.mockups || lineItem.mockups.length === 0) {
    //   throw new Error('No mockups found');
    // }

    // if (lineItem.backArtwork && lineItem.mockups.length <= 1) {
    //   throw new Error('Only one mockup found');
    // }
  }

  private async getProductVariants(): Promise<Variants> {
    const cachedVariants = await this.redisCacheService.getKey('provider:printees:variants');

    let variants: Variants;

    if (cachedVariants) {
      variants = JSON.parse(cachedVariants);
    } else {
      const { data } = await this.printeesAxios.get('/variations');
      console.log('🚀 ~ PrinteesService ~ getProductVariants ~ data:', data);

      variants = data;

      await this.redisCacheService.setKey('provider:printees:variants', JSON.stringify(variants), 60 * 10);
    }

    return variants;
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  private async mapColorAndSize(lineItems: LineItemDocument[]) {
    const variants = await this.getProductVariants();

    for (const lineItem of lineItems) {
      const productTitle = lineItem.productTitle;
      let productId = '';

      if (productTitle in PRODUCT_ID_MAP) {
        productId = PRODUCT_ID_MAP[productTitle];
      } else {
        throw new Error('Printees product id not found: ' + productTitle);
      }

      if (!lineItem.variantSku) {
        throw new Error('No variant sku found');
      }

      for (const [optionIndex, optionName] of lineItem.optionNames.entries()) {
        // @ts-expect-error optionName
        lineItem[optionName.toLowerCase()] = lineItem.options[optionIndex];
      }

      // Trục tách khỏi variant → inject lại cho provider mapping
      // @ts-expect-error print side
      if (lineItem.printSide) lineItem['print side'] = lineItem.printSide;
      // @ts-expect-error type print
      if (lineItem.printType) lineItem['type print'] = lineItem.printType;

      // __@ts-expect-error color
      // if (!lineItem.color) {
      //   throw new Error('Printees color not found');
      // }

      // @ts-expect-error size
      // eslint-disable-next-line unicorn/explicit-length-check
      if (!lineItem.size) {
        throw new Error('Printees size not found');
      }

      // @ts-expect-error color
      if (!lineItem.color) {
        throw new Error('Printees color not found');
      }

      const printeesProduct = variants.find((variant) => variant.name === productId);

      if (!printeesProduct) {
        throw new Error('Printees product not found');
      }

      const variantSku = printeesProduct.variations.find(
        (variant) =>
          // @ts-expect-error color & size
          variant.color.toUpperCase() === lineItem.color.toUpperCase() &&
          // @ts-expect-error color & size
          variant.size.toUpperCase() === lineItem.size.toUpperCase(),
      );
      console.log('🚀 ~ PrinteesService ~ mapColorAndSize ~ variantSku:', variantSku);

      if (!variantSku) {
        // @ts-expect-error color & size
        throw new Error('Printees variant sku not found ' + lineItem.color + ' ' + lineItem.size);
      }

      lineItem.variantSku = variantSku.sku;
    }
  }

  getOrderDetail = async (orderId: string) => {
    try {
      const { data } = await this.printeesAxios<OrderDetail>({
        url: `/orders/${orderId}`,
        method: 'get',
      });
      console.log('🚀 ~ PrinteesService ~ getOrderDetail= ~ data:', data);

      if (!data.id_order) {
        throw new Error('Printees get order detail error - no provider order id');
      }

      return {
        status: data.status,
        total: data.amount,
        trackingNumber: data.tracking,
        carrier: 'USPS',
      };
    } catch (error) {
      console.log('🚀 ~ PrinteesService ~ getOrderDetail= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Printees get order detail error' + ': ' + data.message);
        }
      }

      throw error;
    }
  };

  // eslint-disable-next-line sonarjs/cognitive-complexity
  createNewOrder = async (order: FulfillableOrder) => {
    try {
      // if (!order.labelFile) {
      //   throw new Error('Seller shipping is not supported yet');
      // }

      const lineItems: CreateOrderItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      await this.mapColorAndSize(order.lineItems!);

      for (const lineItem of order.lineItems!) {
        console.log('🚀 ~ PrinteesService ~ createNewOrder= ~ lineItem:', lineItem);

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          sku: lineItem.providerSku ?? lineItem.variantSku, // factory SKU
          quantity: lineItem.quantity,
          mockupsFront: lineItem.mockups?.[0]?.url || '',
          mockupsBack: lineItem.mockups?.[1]?.url || '',
          designFront: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          designBack: lineItem.backArtwork ? lineItem.backArtwork.url : '',
        });
      }

      // console.log(lineItems)

      const payload: CreateOrderPayload = {
        platform_shipping: order.labelFile?.url ? 'tiktok_shipping' : 'seller_shipping',
        seller: order.code,
        address_1: order.shippingAddress.addressLine1,
        address_2: order.shippingAddress.addressLine2 || '',
        city: order.shippingAddress.city,
        post_code: order.shippingAddress.zip,
        phone: order.shippingAddress.phone || '.',
        state: order.shippingAddress.region,
        country: order.shippingAddress.country,
        last_name: order.shippingAddress.lastName || '.',
        first_name: order.shippingAddress.firstName,
        product_options: lineItems,
        url_label: order.labelFile?.url || '',
        tracking_id: order.tracking?.trackingNumber || '',
        id_order: order.externalId,
        method_shipping: 'Standard',
        note: order.sellerNote || '',
      };
      console.log('🚀 ~ PrinteesService ~ createNewOrder= ~ payload:', payload);

      const { data } = await this.printeesAxios<ApiResponse>({
        url: '/orders/create',
        method: 'post',
        data: payload,
      });
      console.log('🚀 ~ PrinteesService ~ createNewOrder= ~ data:', data);

      if (data.status !== true) {
        throw new Error('Printees create new order error' + ': ' + data.message);
      }

      if (!data.order_fulfill_id) {
        throw new Error('Printees create new order error - no provider order id' + ': ' + data.message);
      }

      return data.order_fulfill_id;
    } catch (error) {
      console.log('🚀 ~ PrinteesService ~ createNewOrder= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Printees create new order error' + ': ' + data.message);
        }
      }

      throw error;
    }
  };

  // eslint-disable-next-line sonarjs/cognitive-complexity
  createBulkNewOrder = async (order: FulfillableOrder) => {
    try {
      // if (!order.labelFile) {
      //   throw new Error('Seller shipping is not supported yet');
      // }

      const lineItems: CreateOrderItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      await this.mapColorAndSize(order.lineItems!);

      for (const lineItem of order.lineItems!) {
        console.log('🚀 ~ PrinteesService ~ createBulkNewOrder= ~ lineItem:', lineItem);

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          sku: lineItem.providerSku ?? lineItem.variantSku, // factory SKU
          quantity: lineItem.quantity,
          mockupsFront: lineItem.mockups?.[0]?.url || '',
          mockupsBack: lineItem.mockups?.[1]?.url || '',
          designFront: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          designBack: lineItem.backArtwork ? lineItem.backArtwork.url : '',
        });
      }

      // console.log(lineItems)

      const payload: { orders: CreateOrderPayload[] } = {
        orders: [
          {
            platform_shipping: order.labelFile?.url ? 'tiktok_shipping' : 'seller_shipping',
            seller: order.code,
            address_1: order.shippingAddress.addressLine1,
            address_2: order.shippingAddress.addressLine2 || '',
            city: order.shippingAddress.city,
            post_code: order.shippingAddress.zip,
            phone: order.shippingAddress.phone || '.',
            state: order.shippingAddress.region,
            country: order.shippingAddress.country,
            last_name: order.shippingAddress.lastName || '.',
            first_name: order.shippingAddress.firstName,
            product_options: lineItems,
            url_label: order.labelFile?.url || '',
            tracking_id: order.tracking?.trackingNumber || '',
            id_order: order.externalId,
            method_shipping: 'Standard',
            note: order.sellerNote || '',
          },
        ],
      };
      console.log('🚀 ~ PrinteesService ~ createBulkNewOrder= ~ payload:', payload);

      const { data } = await this.printeesAxios<BulkCreateOrderResponse>({
        url: '/orders/bulk_create',
        method: 'post',
        data: payload,
      });
      console.log('🚀 ~ PrinteesService ~ createBulkNewOrder= ~ data:', JSON.stringify(data, null, 2));

      if (data.status !== true) {
        throw new Error('Printees create new order error' + ': ' + data.message);
      }

      if (data.data.failedOrders.length > 0) {
        throw new Error('Printees create new order error - failed orders' + ': ' + data.data.failedOrders[0].error);
      }

      return data.data.successfulOrders[0].id_fulfill;
    } catch (error) {
      console.log('🚀 ~ PrinteesService ~ createBulkNewOrder= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Printees create bulk new order error' + ': ' + data.message);
        }
      }

      throw error;
    }
  };
}

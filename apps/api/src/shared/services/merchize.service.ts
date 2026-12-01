/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosInstance } from 'axios';
import axios, { AxiosError } from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import { ApiConfigService } from './api-config.service';

// https://seller.merchize.com/a/integrations/api

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const MOCK_ORDER_DETAIL = {
  _id: '67289dfb86f357fb9e8ebee6',
  code: 'RR-64656-48898',
  external_number: '576765020943258168',
  identifier: 'PS_FJF2QA8J_5802',
  created: '2024-11-04T10:12:11.163Z',
  invoice: {
    currency: 'USD',
    amount: 0,
    shipping: 0,
    subtotal: 0,
    total: 1,
  },
  fulfillment_cost: {
    discount_amount: 0,
    shipping_cost: 5.4,
    fulfillment_cost: 17.99,
    branding_cost: 0,
    additional_fee: 0,
    usps_peak_surcharge: 0.4,
    total: 23.79,
    currency: 'USD',
    label_handling_fee: 0,
    branding_cost_detail: {},
  },
  shipment_statuses: ['delivered'],
  fulfill_manually: false,
  items: [
    {
      _id: '67289dfb86f3570bb18ebeea',
      title: 'Unisex Mineral Wash T-Shirt',
      image: 'https://',
      price: 0,
      quantity: 1,
      currency: 'USD',
      variant: 'Unisex Mineral Wash T-shirt',
      attributes: [
        {
          name: 'product',
          option: 'unisex-mineral-wash-t-shirt-colortone-1300',
        },
        {
          name: 'color',
          option: 'mineral-black',
        },
        {
          name: 'size',
          option: 'xl',
        },
      ],
    },
  ],
};

type OrderDetail = typeof MOCK_ORDER_DETAIL;

const MOCK_ORDER_TRACKING = [
  {
    _id: '6728a997c801307c582aa735',
    status: 'fulfilled',
    service: 'Merchize',
    name: 'RR-64656-48898-F1',
    shipping_cost: 5.4,
    created: '2024-11-04T11:01:43.772Z',
    shipment_status: 'delivered',
    tracking_company: 'USPS',
    tracking_number: '9400136105660274590615',
    tracking_url: 'https://',
    updated: '2024-11-04T14:29:53.368Z',
    items: [
      {
        production_time_max: 2,
        currency: 'USD',
        quantity: 1,
        ffm_discount_amount: 0,
        sku: '',
        fulfillment_cost: 17.99,
        order_item: '67289dfb86f3570bb18ebeea',
        product_type: 'MINERAL_T-SHIRT1300_SP',
        ffm_mapped_catalog_sku: '',
        variant_title: 'Unisex Mineral Wash T-shirt Colortone 1300 / Mineral Black / XL',
      },
    ],
    has_tracking: true,
  },
];

type OrderTracking = typeof MOCK_ORDER_TRACKING;

type LabelOrderShippingInfo = {
  shipping_provider: string;
  shipping_label: string;
  merchize_warehouse: string;
  tracking_number: string;
};

type OrderItemAttribute = {
  name: string;
  option: string;
};

type OrderItem = {
  name: string;
  product_id?: string;
  sku?: string;
  merchize_sku?: string;
  quantity: number;
  price?: number;
  currency?: string;
  image: string;
  design_front?: string;
  design_back?: string;
  design_sleeve?: string;
  design_hood?: string;
  attributes: OrderItemAttribute[];
};

type Order = {
  order_id: string;
  identifier: string;
  shipping_info: LabelOrderShippingInfo;
  tags?: string[];
  items: OrderItem[];
};

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
};

type ErrorResponse = {
  code: boolean;
  message?: string;
  clientMsg: string | null;
};

// cspell:disable
const PRODUCT_ID_MAP: Record<string, string> = {
  'Unisex T-shirt G5000 (US Label)': 'Classic T-Shirt',
  'Hoodie G18500': 'Hoodie',
  'Unisex T-Shirt | Comfort Colors 1717 (US Label)': 'Comfort color T-shirt',
  Sweatshirt: 'Sweatshirt',
  'Sweatshirt G18000': 'Sweatshirt',
  'Unisex Mineral Wash T-Shirt | Colortone 1300 (US)': 'Unisex Mineral Wash T-shirt Colortone 1300',
  'AZ AZ = Fleece Blanket': 'Fleece Blanket (Made in US)',
  'Unisex T-shirt G5000 ( tiktok + seller)': 'Classic T-Shirt',
  'Hoodie G18500 ( SHIP BY TIKTOK + SHIP BY SELLER)': 'Hoodie',
  'Unisex T-Shirt | Comfort Colors 1717 (tiktok + seller)': 'Comfort color T-shirt',
  'SWEATSHIRT G18000 ( TIKTOK + SELLER)': 'Sweatshirt',
  'Unisex T-Shirt | Comfort Colors 1717': 'Comfort color T-shirt',
  'Unisex T-shirt G5000 | tiktok + seller': 'Classic T-Shirt',
  'Metal Wallet Card': 'Metal Wallet Card',
} as const;
// cspell:enable

export class MerchizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MerchizeError';
  }
}

@Injectable()
export class MerchizeService {
  private merchizeAxios: AxiosInstance;

  private apiUrl: string;

  private apiToken: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.merchize.apiUrl;
    this.apiToken = this.configService.merchize.apiKey;

    this.merchizeAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
        Authorization: `Bearer ${this.apiToken}`,
      },
    });

    this.merchizeAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        console.log('🚀 ~ MerchizeService ~ constructor ~ error:', error);

        throw new MerchizeError(error.response?.data.message || 'Merchize Request: ' + error.message);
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

  private mapColorAndSize(lineItems: LineItemDocument[]) {
    for (const lineItem of lineItems) {
      const productTitle = lineItem.productTitle;
      let productId = '';

      if (productTitle in PRODUCT_ID_MAP) {
        productId = PRODUCT_ID_MAP[productTitle];
      } else {
        throw new Error('Merchize product id not found: ' + productTitle);
      }

      if (!lineItem.variantSku) {
        throw new Error('No variant sku found');
      }

      // @ts-expect-error merchizeProductId
      lineItem.merchizeProductId = productId;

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
      //   throw new Error('Merchize color not found');
      // }

      // @ts-expect-error size
      if (lineItem['size chart']) {
        // @ts-expect-error size
        lineItem.size = lineItem['size chart'];
      }

      // @ts-expect-error size
      // eslint-disable-next-line unicorn/explicit-length-check
      // if (!lineItem.size) {
      //   throw new Error('Merchize size not found');
      // }
    }
  }

  getOrderTracking = async (externalId: string) => {
    const { data } = await this.merchizeAxios<ApiResponse<OrderTracking>>({
      url: '/order/external/orders/tracking?external_number=' + externalId,
      method: 'get',
    });

    console.log('🚀 ~ MerchizeService ~ getOrderTracking= ~ data:', data);

    if (!data.success) {
      throw new Error('Merchize get order tracking error' + ': ' + data.message);
    }

    const { total } = await this.getOrderDetail(externalId);

    return {
      status: data.data?.[0]?.status,
      trackingNumber: data.data?.[0]?.tracking_number,
      carrier: data.data?.[0]?.tracking_company.toUpperCase(),
      total,
    };
  };

  getOrderDetail = async (externalId: string) => {
    try {
      const { data } = await this.merchizeAxios<ApiResponse<OrderDetail>>({
        url: '/order/external/orders/order-detail?external_number=' + externalId,
        method: 'get',
      });
      console.log('🚀 ~ MerchizeService ~ getOrderDetail= ~ data:', data);

      if (data.success !== true) {
        throw new Error('Merchize create new order error' + ': ' + data.message);
      }

      return {
        total: data.data?.fulfillment_cost.total,
      };
    } catch (error) {
      console.log('🚀 ~ MerchizeService ~ getOrderDetail= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Merchize get order detail error' + ': ' + data.message);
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

      const lineItems: OrderItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      this.mapColorAndSize(order.lineItems!);

      for (const lineItem of order.lineItems!) {
        console.log('🚀 ~ MerchizeService ~ createNewOrder= ~ lineItem:', lineItem);

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          // product_id: lineItem.variantSku,
          // sku: lineItem.variantSku,
          // merchize_sku: lineItem.variantSku,
          name: lineItem.productTitle,
          quantity: lineItem.quantity,
          // price: lineItem.total,
          // currency: 'USD',
          image: lineItem.mockups![0].url,
          design_front: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          design_back: lineItem.backArtwork ? lineItem.backArtwork.url : '',
          attributes: [
            {
              name: 'product',
              // @ts-expect-error merchizeProductId
              option: lineItem.merchizeProductId,
            },
            {
              name: 'color',
              // @ts-expect-error size
              option: lineItem.color,
            },
            {
              name: 'size',
              // @ts-expect-error color
              option: lineItem.size,
            },
          ],
        });
      }

      // console.log(lineItems)

      const shippingInfo = order.labelFile
        ? {
            shipping_provider: 'USPS',
            shipping_label: order.labelFile.url,
            tracking_number: order.tracking!.trackingNumber,
            merchize_warehouse: 'TX1',
          }
        : {
            full_name: order.shippingAddress.firstName + ' ' + (order.shippingAddress.lastName || ''),
            address_1: order.shippingAddress.addressLine1,
            address_2: order.shippingAddress.addressLine2,
            city: order.shippingAddress.city,
            state: order.shippingAddress.region,
            postcode: order.shippingAddress.zip,
            country: order.shippingAddress.country,
            email: 'customer@example.com',
            phone: '0123456789',
          };

      const payload: Order = {
        identifier: order.code,
        order_id: order.externalId,
        items: lineItems,
        // @ts-expect-error shipping_info
        shipping_info: shippingInfo,
        // tags: ['PS_API', 'Tiktok'],
      };
      console.log('🚀 ~ MerchizeService ~ createNewOrder= ~ payload:', payload);

      const { data } = await this.merchizeAxios({
        url: order.labelFile ? '/order/external/tiktok-shipping/orders' : '/order/external/orders',
        method: 'post',
        data: payload,
      });
      console.log('🚀 ~ MerchizeService ~ createNewOrder= ~ data:', data);

      if (data.success !== true) {
        throw new Error('Merchize create new order error' + ': ' + data.message);
      }

      return data.data.data.identifier;
    } catch (error) {
      console.log('🚀 ~ MerchizeService ~ createNewOrder= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Merchize create new order error' + ': ' + data.message);
        }
      }

      throw error;
    }
  };
}

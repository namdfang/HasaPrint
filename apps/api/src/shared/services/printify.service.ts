/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import { ApiConfigService } from './api-config.service';

const MOCK_CREATE_ORDER_PAYLOAD = {
  external_id: '2750e210-39bb-11e9-a503-452618153e4a',
  label: '00012',
  line_items: [
    {
      print_provider_id: 5,
      blueprint_id: 9,
      variant_id: 17_887,
      print_areas: {
        front: 'https://images.example.com/image.png',
      },
      print_details: {
        print_on_side: 'mirror',
      },
      quantity: 1,
    },
  ],
  shipping_method: 1,
  is_printify_express: false,
  is_economy_shipping: false,
  send_shipping_notification: false,
  address_to: {
    first_name: 'John',
    last_name: 'Smith',
    email: 'example@msn.com',
    phone: '0574 69 21 90',
    country: 'BE',
    region: '',
    address1: 'ExampleBaan 121',
    address2: '45',
    city: 'Retie',
    zip: '2470',
  },
};

type CreateLineItem = (typeof MOCK_CREATE_ORDER_PAYLOAD.line_items)[0] & {
  print_areas?: Record<string, string>;
  print_details?: Record<string, string>;
};

type ShippingAddress = typeof MOCK_CREATE_ORDER_PAYLOAD.address_to;

type CreateOrderPayload = typeof MOCK_CREATE_ORDER_PAYLOAD & {
  line_items: CreateLineItem[];
};

const MOCK_ORDER_DETAIL = {
  id: '5a96f649b2439217d070f507',
  app_order_id: '215014.44',
  address_to: {
    first_name: 'John',
    last_name: 'Smith',
    region: '',
    address1: 'ExampleBaan 121',
    city: 'Retie',
    zip: '2470',
    email: 'example@msn.com',
    phone: '0574 69 21 90',
    country: 'BE',
    company: 'MSN',
  },
  line_items: [
    {
      product_id: '5b05842f3921c9547531758d',
      quantity: 1,
      variant_id: 17_887,
      print_provider_id: 5,
      cost: 1050,
      shipping_cost: 400,
      status: 'fulfilled',
      metadata: {
        title: '18K gold plated Necklace',
        price: 2200,
        variant_label: 'Golden indigocoin',
        sku: '168699843',
        country: 'United States',
      },
      sent_to_production_at: '2017-04-18 13:24:28+00:00',
      fulfilled_at: '2017-04-18 13:24:28+00:00',
    },
  ],
  metadata: {
    order_type: 'external',
    shop_order_id: 1_370_762_297,
    shop_order_label: '1370762297',
    shop_fulfilled_at: '2017-04-18 13:24:28+00:00',
  },
  total_price: 2200,
  total_shipping: 400,
  total_tax: 0,
  status: 'fulfilled',
  shipping_method: 1,
  is_printify_express: false,
  is_economy_shipping: false,
  shipments: [
    {
      carrier: 'usps',
      number: '94001116990045395649372',
      url: 'http://example.com/94001116990045395649372',
      delivered_at: '2017-04-18 13:24:28+00:00',
    },
  ],
  created_at: '2017-04-18 13:24:28+00:00',
  sent_to_production_at: '2017-04-18 13:24:28+00:00',
  fulfilled_at: '2017-04-18 13:24:28+00:00',
  printify_connect: {
    url: 'https://example.com/printify_connect_hash',
    id: 'printify_connect_hash',
  },
};

type OrderDetail = typeof MOCK_ORDER_DETAIL & {
  address_to: ShippingAddress;
};

type OrderItemAttribute = {
  name: string;
  option: string;
};

// type ApiResponse<T> = {
//   code: boolean;
//   msg?: string;
//   clientMsg: string | null;
//   data: T;
// };

type ErrorResponse = {
  status: 'error';
  code: number;
  message: string;
  errors: {
    reason: string;
  };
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
} as const;
// cspell:enable

export class PrintifyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrintifyError';
  }
}

@Injectable()
export class PrintifyService {
  private printifyAxios: AxiosInstance;

  private apiUrl: string;

  private apiToken: string;

  private shopId: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.printify.apiUrl;
    this.apiToken = this.configService.printify.apiToken;
    this.shopId = this.configService.printify.shopId;

    this.printifyAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
        Authorization: `Bearer ${this.apiToken}`,
      },
    });

    this.printifyAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        console.log('🚀 ~ PrintifyService ~ constructor ~ error:', error);

        throw new PrintifyError(error.response?.data.errors.reason || 'Printify Request: ' + error.message);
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
        throw new Error('Printify product id not found: ' + productTitle);
      }

      if (!lineItem.variantSku) {
        throw new Error('No variant sku found');
      }

      // @ts-expect-error printifyProductId
      lineItem.printifyProductId = productId;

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
      //   throw new Error('Printify color not found');
      // }

      // @ts-expect-error size
      // eslint-disable-next-line unicorn/explicit-length-check
      if (!lineItem.size) {
        throw new Error('Printify size not found');
      }
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  createNewOrder = async (order: FulfillableOrder) => {
    try {
      // if (!order.labelFile) {
      //   throw new Error('Seller shipping is not supported yet');
      // }

      const lineItems: CreateLineItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      this.mapColorAndSize(order.lineItems!);

      for (const lineItem of order.lineItems!) {
        console.log('🚀 ~ PrintifyService ~ createNewOrder= ~ lineItem:', lineItem);

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          // product_id: lineItem.variantSku,
          // sku: lineItem.variantSku,
          // printify_sku: lineItem.variantSku,
          print_provider_id: lineItem.printifyProviderId,
          blueprint_id: lineItem.printifyBlueprintId,
          variant_id: lineItem.printifyVariantId,
          print_areas: {
            front: lineItem.frontArtwork ? lineItem.frontArtwork.url : undefined,
            back: lineItem.backArtwork ? lineItem.backArtwork.url : undefined,
          },
          // print_details: {
          //   print_on_side: 'mirror',
          // },
          quantity: lineItem.quantity,
        });
      }

      // console.log(lineItems)

      const shippingAddress: ShippingAddress = {
        first_name: order.shippingAddress.firstName,
        last_name: order.shippingAddress.lastName || '',
        email: 'customer@example.com',
        phone: '0574692190',
        country: order.shippingAddress.country,
        region: order.shippingAddress.region,
        address1: order.shippingAddress.addressLine1,
        address2: order.shippingAddress.addressLine2 || '',
        city: order.shippingAddress.city,
        zip: order.shippingAddress.zip,
      };

      const payload: CreateOrderPayload = {
        external_id: order.externalId,
        label: order.code,
        line_items: lineItems,
        shipping_method: 1,
        is_printify_express: false,
        is_economy_shipping: false,
        send_shipping_notification: false,
        address_to: shippingAddress,
      };
      console.log('🚀 ~ PrintifyService ~ createNewOrder= ~ payload:', payload);

      const { data } = await this.printifyAxios({
        url: order.labelFile ? '/order/external/tiktok-shipping/orders' : '/order/external/orders',
        method: 'post',
        data: payload,
      });
      console.log('🚀 ~ PrintifyService ~ createNewOrder= ~ data:', data);

      if (data.success !== true) {
        throw new Error('Printify create new order error' + ': ' + data.message);
      }

      return data.data.data.identifier;
    } catch (error) {
      console.log('🚀 ~ PrintifyService ~ createNewOrder= ~ error:', error);

      if (error instanceof PrintifyError) {
        throw new PrintifyError('Printify create new order error' + ': ' + error.message);
      }

      throw error;
    }
  };

  getOrderDetail = async (orderId: string) => {
    try {
      const { data } = await this.printifyAxios<OrderDetail>({
        url: `/v1/shops/${this.shopId}/orders/${orderId}.json`,
        method: 'get',
      });
      console.log('🚀 ~ PrintifyService ~ createNewOrder= ~ data:', data);

      if (!data.id) {
        throw new Error('Printify get order detail error: ' + JSON.stringify(data));
      }

      return {
        status: data.status,
        trackingNumber: data.shipments[0].number,
        carrier: data.shipments[0].carrier.toUpperCase(),
        total: data.total_price,
      };
    } catch (error) {
      console.log('🚀 ~ PrintifyService ~ createNewOrder= ~ error:', error);

      if (error instanceof PrintifyError) {
        throw new PrintifyError('Printify create new order error' + ': ' + error.message);
      }

      throw error;
    }
  };
}

/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosInstance } from 'axios';
import axios, { AxiosError } from 'axios';
import type { ShippingCarrier } from 'shared';
import { SHIPPING_CARRIERS } from 'shared';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';
import { mapCarrier } from '@/utils';

import { ApiConfigService } from './api-config.service';

// https://docs.dreamship.com/reference/retrieveorder

const MOCK_TRACKING = {
  carrier: 'dhl_ecommerce',
  carrier_url: 'https://webtrack.dhlglobalmail.com/orders?trackingNumber=',
  created_at: '2024-12-20T20:01:47.474004Z',
  id: 5_660_042,
  status: 'delivered',
  tracking_number: '420028939261290357448102524833',
  tracking_url: 'https://webtrack.dhlglobalmail.com/orders?trackingNumber=',
};
type Tracking = typeof MOCK_TRACKING;

const MOCK_FULFILLMENT = {
  id: 254_582_545,
  line_items: [
    {
      active_quantity: 1,
      discounted_item_cost: '10.63',
      estimated_ship_date: '2024-12-24T02:00:00Z',
      id: 184_851_876,
      item_cost: '10.63',
      item_variant: 15_008,
      line_item_ticket: null,
      print_cost: '0.00',
      product_cost: '5.19',
      product_variant: 41_486_777,
      production_status: 'normal',
      quantity: 1,
      reference_id: null,
      ship_by: '2024-12-24T02:00:00Z',
      shipping_cost: '4.99',
      subtotal_cost: '10.63',
      total_cost: '10.63',
      vat_unit_value: '0.00',
      shipping_label_url: '',
      shipping_label_carrier: '',
      print_areas: [
        {
          key: 'front',
          proof_url: 'https://',
          url: 'https://',
          url_error: '',
        },
      ],
    },
  ],
  // trackings:
};

type Fulfillment = typeof MOCK_FULFILLMENT & {
  trackings?: Array<Tracking | undefined>;
};

const MOCK_ORDER_DETAIL = {
  address: {
    first_name: 'ALBERT',
    last_name: 'SILVA',
    company: '',
    phone: '',
    street1: '127 WAKEFIELD ST',
    street2: '',
    city: 'WEST WARWICK',
    state: 'RI',
    country: 'US',
    zip: '02893',
    verified: true,
    verified_delivery: true,
    validated: true,
  },
  cost: '10.63',
  created_at: '2024-12-13T11:00:59.962064Z',
  discounted_subtotal_cost: '10.63',
  // fulfillments: ,
  id: 160_510_265,
  line_items: [
    {
      active_quantity: 1,
      discounted_item_cost: '10.63',
      estimated_ship_date: '2024-12-24T02:00:00Z',
      id: 184_851_876,
      item_cost: '10.63',
      item_variant: 15_008,
      line_item_ticket: null,
      print_cost: '0.00',
      product_cost: '5.19',
      product_variant: 41_486_777,
      production_status: 'normal',
      quantity: 1,
      reference_id: null,
      ship_by: '2024-12-24T02:00:00Z',
      shipping_cost: '4.99',
      subtotal_cost: '10.63',
      total_cost: '10.63',
      vat_unit_value: '0.00',
      shipping_label_url: '',
      shipping_label_carrier: '',
      print_areas: [
        {
          key: 'front',
          proof_url: 'https://',
          url: 'https://',
          url_error: '',
        },
      ],
    },
  ],
  original_order: null,
  paid_amount: '10.63',
  payment_status: 'paid',
  processing_cost: '0.00',
  production_status: 'normal',
  reference_id: 'PO-211-08594031864871398',
  refunded_amount: '0.00',
  rejected_status: null,
  rush_production: false,
  forty_eight_hour_fulfillment: false,
  shipping_method: 'economy',
  shop_key: '',
  source: 'api',
  status: 'fulfilled',
  subtotal_cost: '10.63',
  surcharge_cost: '0.00',
  test_order: false,
  total_cost: '10.63',
  vat_currency: 'none',
  vat_number: '',
};

type OrderDetail = typeof MOCK_ORDER_DETAIL & {
  fulfillments: Array<Fulfillment | undefined>;
};

type Address = {
  city: string;
  company: string | null;
  country: string;
  first_name: string;
  last_name: string | null;
  phone: string | null;
  state: string | null;
  street1: string;
  street2: string | null;
  zip: string;
  force_verified_delivery?: boolean;
  skip_verification?: boolean;
};

type PrintArea = {
  key: string;
  resize: 'fill' | 'fit' | 'file';
  url: string;
  url_error?: string;
  position?:
    | 'top_left'
    | 'top_center'
    | 'top_right'
    | 'center_left'
    | 'center_center'
    | 'center_right'
    | 'bottom_left'
    | 'bottom_center'
    | 'bottom_right';
};

type LineItem = {
  item_variant?: number; // Cannot include if product_variant is present
  product_variant?: number; // Cannot include if item_variant is present
  print_areas: PrintArea[]; // Required if item_variant is present
  quantity: number; // 1 to 2147483647
  reference_id?: string | null;
  vat_unit_value?: string; // 1 to 100000000
  shipping_label_carrier?: string;
  shipping_label_url?: string;
};

type CreateOrderPayload = {
  address: Address;
  line_items: LineItem[];
  reference_id: string;
  shipping_method?: 'prepaid' | 'economy' | 'express';
  test_order?: boolean;
  vat_currency?: 'GBP' | 'EUR';
  vat_number?: string;
  webhook_url?: string | null;
  rush_production?: boolean;
  forty_eight_hour_fulfillment?: boolean;
};

// type ApiResponse<T> = {
//   code: boolean;
//   msg?: string;
//   clientMsg: string | null;
//   data: T;
// };

type ErrorResponse = {
  error: {
    key: string;
    status_code: number;
    message: string;
    errors: Array<{
      details: Array<{
        message: string;
      }>;
    }>;
  };
};

export class DreamshipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DreamshipError';
  }
}

@Injectable()
export class DreamshipService {
  private dreamshipAxios: AxiosInstance;

  private apiUrl: string;

  private apiToken: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.dreamship.apiUrl;
    this.apiToken = this.configService.dreamship.apiKey;

    this.dreamshipAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
        Authorization: `Bearer ${this.apiToken}`,
      },
    });

    this.dreamshipAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        console.log('🚀 ~ DreamshipService ~ constructor ~ error:', JSON.stringify(error.response?.data));

        throw new DreamshipError(
          error.response?.data.error.errors[0].details[0].message || 'Dreamship Request: ' + error.message,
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

  private mapPrintKey(options: string[]) {
    for (const option of options) {
      if (option.toLowerCase() === 'small') {
        return 'small';
      } else if (option.toLowerCase() === 'large') {
        return 'large';
      } else if (option.toLowerCase() === '11oz') {
        return '11oz';
      } else if (option.toLowerCase() === '15oz') {
        return '15oz';
      } else if (option.toLowerCase() === '30x40') {
        return '30x40';
      } else if (option.toLowerCase() === '50x60') {
        return '50x60';
      } else if (option.toLowerCase() === '60x80') {
        return '60x80';
      }
    }

    return 'front';
  }

  getOrderDetail = async (orderId: string) => {
    try {
      const { data } = await this.dreamshipAxios<OrderDetail>({
        url: '/orders/' + orderId,
        method: 'get',
      });
      console.log('🚀 ~ DreamshipService ~ createNewOrder= ~ data:', JSON.stringify(data));

      let trackingNumber: string | undefined;
      let carrier: string | undefined;

      if (data.fulfillments[0]?.trackings && data.fulfillments[0].trackings.length > 0) {
        trackingNumber = data.fulfillments[0].trackings[0]?.tracking_number;
        carrier = data.fulfillments[0].trackings[0]?.carrier?.toUpperCase();

        carrier = mapCarrier(carrier as string);

        if (!SHIPPING_CARRIERS.includes(carrier as ShippingCarrier)) {
          throw new Error('Invalid carrier');
        }
      }

      return {
        total: data.total_cost,
        status: data.status,
        trackingNumber,
        carrier,
      };
    } catch (error) {
      console.log('🚀 ~ DreamshipService ~ createNewOrder= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Dreamship create new order error' + ': ' + data.message);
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

      const lineItems: LineItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      // this.mapColorAndSize(order.lineItems!);

      for (const lineItem of order.lineItems!) {
        console.log('🚀 ~ DreamshipService ~ createNewOrder= ~ lineItem:', lineItem);

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          // product_variant: Number(874),
          item_variant: Number(lineItem.providerSku ?? lineItem.variantSku), // factory SKU
          quantity: lineItem.quantity,
          // reference_id: order.externalId,
          shipping_label_url: order.labelFile?.url,
          shipping_label_carrier: order.labelFile?.url ? 'usps' : undefined,
          print_areas: [
            {
              key: this.mapPrintKey(lineItem.printSide ? [lineItem.printSide] : lineItem.options),
              resize: 'fill',
              url: lineItem.frontArtwork!.url,
              position: 'center_center',
            },
          ],
        });
      }

      // console.log(lineItems)

      const shippingInfo: Address = {
        first_name: order.shippingAddress.firstName,
        last_name: order.shippingAddress.lastName || '',
        street1: order.shippingAddress.addressLine1,
        street2: order.shippingAddress.addressLine2 || '',
        city: order.shippingAddress.city,
        state: order.shippingAddress.region,
        zip: order.shippingAddress.zip,
        country: order.shippingAddress.country,
        company: '',
        phone: '',
      };

      const payload: CreateOrderPayload = {
        reference_id: order.externalId,
        line_items: lineItems,
        address: shippingInfo,
        shipping_method: order.labelFile?.url ? 'prepaid' : 'economy',
      };
      console.log('🚀 ~ DreamshipService ~ createNewOrder= ~ payload:', payload);

      const { data } = await this.dreamshipAxios({
        url: '/orders',
        method: 'post',
        data: payload,
      });
      console.log('🚀 ~ DreamshipService ~ createNewOrder= ~ data:', data);

      if (!data.id) {
        throw new Error('Dreamship create new order error' + ': ' + data.message);
      }

      return data.id;
    } catch (error) {
      console.log('🚀 ~ DreamshipService ~ createNewOrder= ~ error:', error);

      if (error instanceof AxiosError) {
        const data = error.response?.data;

        if (data.status === 'error') {
          throw new Error('Dreamship create new order error' + ': ' + data.message);
        }
      }

      throw error;
    }
  };
}

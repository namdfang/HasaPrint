import type { BurgerPrintsOrderStatus } from '@shared/constants';
import type { AxiosInstance } from 'axios';
import axios, { AxiosError } from 'axios';

import type { FulfillableOrder } from '@/constants';

import type { ApiConfigService } from './api-config.service';

// https://docs.google.com/document/d/1HbnRQ6SuCbUDTwK8Kg4Xx7dPA99zTMp1/edit#heading=h.vvozvt6heu9l

type CreateOrderPayload = {
  shipping_name?: string;
  shipping_address1?: string;
  shipping_address2?: string;
  shipping_city?: string;
  shipping_state?: string;
  shipping_zip?: string;
  shipping_country?: string;
  shipping_email?: string;
  shipping_phone?: string;
  shipping_label?: string;
  shipping_tracking_number?: string;
  shipping_provider?: string;
  ignore_address_check?: boolean;
  reference_order_id: string;
  shipping_method?: 'standard' | 'express';
  callback_url?: string;
  sandbox: boolean;
  api_key: string;
  items: CreateOrderLineItem[];
};

type CreateOrderLineItem = {
  catalog_sku: string;
  design_url_front: string;
  mockup_url_front?: string;
  design_url_back?: string;
  mockup_url_back?: string;
  quantity: number;
};

const ORDER_DETAIL_MOCK = {
  store_id: 'ZAXHiqwe7xegqPa6',
  amount: '4.25',
  reference_order: '576816009326400367-1',
  shipping_fee: '1.0',
  callback_url: '',
  shipping: {
    id: 'NM8KFjDvlZA1ab8C',
    name: 'JAIDYN CROSS',
    email: '',
    phone: '',
    gift: false,
    address: {
      line1: '8818 SKYKNIGHT DR',
      line2: '',
      city: 'CORPUS CHRISTI',
      state: 'TX',
      postal_code: '78414-4431',
      country: 'US',
      country_name: '',
      addr_verified: false,
      addr_verified_note: '',
    },
  },
  sub_amount: '3.25',
  shipping_method: 'standard',
  store_name: '',
  id: 'A22533-CT-4369132',
  created_date: '20241219T045806Z',
  items: [
    {
      tax_amount: '0.00',
      amount: '4.25',
      quantity: '1',
      catalog_sku: '',
      tax_rate: '0.00',
      design_back_url: '',
      mockup_back_url: '',
      size_name: '11oz',
      shipping_fee: '1.00',
      design_front_url: 'http',
      price: '3.25',
      mockup_front_url: 'http',
      base_short_code: 'USACM11UL',
      currency: 'USD',
      id: 'bIT70anDVmcLIj97',
    },
  ],
  // trackings: [
  //   {
  //     BGP1543772: {
  //       created_date: '20241104T211816Z',
  //       carrier: 'usps',
  //       code: '9400136105660274576633',
  //       url: 'https://',
  //     },
  //   },
  // ],
  payment_date: '',
  status: 'draft',
};

type OrderDetail = typeof ORDER_DETAIL_MOCK & {
  status: BurgerPrintsOrderStatus;
  trackings?: Array<
    Record<
      string,
      {
        created_date: string;
        carrier: string;
        code: string;
        url: string;
      }
    >
  >;
};

type ErrorResponse = {
  is_success: boolean;
  message: string;
  errors?: Array<{
    catalog_sku?: string;
    error: string;
  }>;
};

export class BurgerPrintsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BurgerPrintsError';
  }
}

export class BurgerPrintsService {
  private burgerPrintAxios: AxiosInstance;

  private apiKey: string;

  constructor(private readonly configService: ApiConfigService) {
    this.burgerPrintAxios = axios.create({
      baseURL: this.configService.burgerPrints.apiUrl,
      timeout: 30_000,
      maxRedirects: 10,
      headers: {
        'User-Agent': 'folinas-be1',
        'Content-Type': 'application/json',
      },
    });

    this.apiKey = this.configService.burgerPrints.apiKey;

    this.burgerPrintAxios.interceptors.response.use(
      (response) => response,
      (error) => {
        console.log('🚀 ~ BurgerPrintsService ~ constructor ~ error:', error.response?.data);

        const data = error.response?.data as ErrorResponse;

        const errorMessage = data.errors?.map((e) => e.error).join(', ') || data.message;

        throw new BurgerPrintsError(errorMessage);
      },
    );
  }

  async getOrderDetail(orderId: string) {
    try {
      const { data } = await this.burgerPrintAxios.get<OrderDetail>(
        `v1/dropship-api/order?api_key=${this.apiKey}&sandbox=false&reference=${orderId}`,
      );
      console.log('🚀 ~ BurgerPrintsService ~ getOrderDetail ~ data:', data);

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (!data.status) {
        throw new BurgerPrintsError('BurgerPrints get order detail error: ' + JSON.stringify(data));
      }

      const trackKey = data.trackings ? Object.keys(data.trackings[0])[0] : undefined;

      const trackingNumber = trackKey ? data.trackings?.[0]?.[trackKey]?.code || undefined : undefined;
      const carrier = trackKey ? data.trackings?.[0]?.[trackKey]?.carrier.toUpperCase() || undefined : undefined;

      return {
        status: data.status,
        trackingNumber,
        total: data.amount,
        carrier,
      };
    } catch (error) {
      if (error instanceof AxiosError) {
        console.log(JSON.stringify(error.response?.data));
        const errors = JSON.stringify(error.response?.data.errors);

        throw new Error(errors);
      } else {
        throw error;
      }
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async createNewOrder(order: FulfillableOrder) {
    try {
      const payload: CreateOrderPayload = {
        reference_order_id: order.externalId,
        shipping_name: (order.shippingAddress.firstName + ' ' + (order.shippingAddress.lastName || '')).trim(),
        shipping_address1: order.shippingAddress.addressLine1,
        shipping_address2: order.shippingAddress.addressLine2,
        shipping_city: order.shippingAddress.city,
        shipping_state: order.shippingAddress.region,
        shipping_zip: order.shippingAddress.zip,
        shipping_country: order.shippingAddress.country,
        shipping_email: '',
        shipping_phone: '',
        shipping_tracking_number: order.tracking?.trackingNumber,
        // shipping_provider: '',
        shipping_method: 'standard',
        shipping_label: order.labelFile?.url,
        sandbox: false,
        api_key: this.apiKey,
        items: [],
      };

      payload.items = order.lineItems!.map((lineItem) => {
        if (!lineItem.frontArtwork && !lineItem.backArtwork) {
          throw new Error('No artwork found');
        }

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        const newItem: CreateOrderLineItem = {
          catalog_sku: lineItem.variantSku,
          design_url_front: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          // eslint-disable-next-line max-len
          design_url_back: lineItem.backArtwork ? lineItem.backArtwork.url : '',
          mockup_url_front: lineItem.mockups && lineItem.mockups.length > 0 ? lineItem.mockups[0].url : undefined,
          mockup_url_back: lineItem.mockups && lineItem.mockups.length > 1 ? lineItem.mockups[1].url : undefined,
          quantity: lineItem.quantity,
        };

        return newItem;
      });

      console.log(JSON.stringify(payload));

      const { data } = await this.burgerPrintAxios.post('/v2/dropship-api/order/v2', payload);

      console.log(data);

      if (data.is_success !== true) {
        throw new BurgerPrintsError('BurgerPrints create new order error: ' + JSON.stringify(data.message));
      }

      return data.order_id;
    } catch (error) {
      if (error instanceof AxiosError) {
        console.log(JSON.stringify(error.response?.data));
        const errors = JSON.stringify(error.response?.data.errors);

        throw new Error(errors);
      } else {
        throw error;
      }
    }
  }

  async cancelOrder(orderCode: string) {
    const payload = {
      order_id: [orderCode],
      api_key: this.apiKey,
      sandbox: false,
    };
    const { data } = await this.burgerPrintAxios.post('/v1/dropship-api/order/v1/cancel', payload);

    console.log(data);

    if (data.msg !== 'success') {
      throw new Error('BurgerPrints create new order error');
    }

    return true;
  }
}

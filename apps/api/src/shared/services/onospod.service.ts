/* eslint-disable quote-props */
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import type { ApiConfigService } from './api-config.service';

// https://documenter.getpostman.com/view/16307748/VUjSENWN#f65e41ff-c24f-4764-bfc3-dcbf2dd77b66

const DEFAULT_EXPIRES_IN_SECONDS = 18_000;
const DEFAULT_EXPIRE_OFFSET_MS = 60_000;

type ShippingMethod = 'ONOSEXPRESS' | 'SBTT' | 'COD';

const ONOS_POD_CACHE: {
  expiresIn: number;
  lastLogin: number;
  token: string;
} = {
  expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
  lastLogin: 0,
  token: '',
};

type Attribute = {
  name: string;
  option: string;
};

type CreateItem = {
  attributes?: Attribute[];
  currency: string;
  design_back?: string;
  design_front?: string;
  design_hood?: string;
  image: string;
  name: string;
  price?: number;
  product_id: string;
  quantity: number;
  sku: string;
};

type ShippingInfo = {
  full_name: string;
  address_1: string;
  address_2?: string;
  city: string;
  country: string;
  email?: string;
  phone?: string;
  postcode: string;
  state: string;
};

type TrackingInfo = {
  tracking_number: string;
  carrier: string;
  link_print: string;
};

type CreateOrder = {
  order_id: string;
  referent_id?: string;
  identifier?: string;
  customer_note?: string;
  items: CreateItem[];
  note?: string;
  order_name?: string;
  shipping_info: ShippingInfo;
  shipping_method: ShippingMethod;
  tracking?: TrackingInfo;
  inc_active_service: false;
  tracking_active_day?: number; // Min 0, max 5
};

type OrderItem = {
  name: string;
  product_id: string;
  sku: string;
  quantity: number;
  price: number;
  tax: number;
  design_front: string;
  design_back: string;
  design_sleeve: string;
  design_hood: string;
  attributes: Attribute[];
  fulfilment_attributes: Attribute[];
};

type OrderData = {
  id: string;
  order_id: string;
  referent_id: string;
  order_name: string;
  identifier: string;
  status: string;
  customer_note: string;
  seller_note: string;
  fulfillment_note: string;
  fulfillment_cost: number;
  discount_cost: number;
  currency: string;
  base: number;
  base_total: number;
  base_ship_total: number;
  total: number;
  base_cost: number;
  ship_cost: number;
  items: OrderItem[];
  tracking: TrackingInfo;
  shipping: ShippingInfo;
  refunds: Array<Record<string, unknown>>;
  shipping_valid: boolean;
  shipping_method: ShippingMethod;
  created_at: string;
  updated_at: string;
  imported_at: string;
  paid_at: boolean;
};

type ApiResponse<T> = {
  status: boolean;
  data: T;
};

type ErrorResponse = {
  status: boolean;
  error: string;
  extensions?: {
    code: string;
  };
};

export class OnosPodError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OnosPodError';
  }
}

export class OnosPodService {
  private onosPodAxios: AxiosInstance;

  private apiUrl: string;

  private username: string;

  private password: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.onosPod.apiUrl;
    this.username = this.configService.onosPod.username;
    this.password = this.configService.onosPod.password;

    ONOS_POD_CACHE.lastLogin = Date.now();

    this.onosPodAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
      },
    });

    this.onosPodAxios.interceptors.response.use(
      (response) => {
        if (response.data.status !== true) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
          throw new OnosPodError((response.data as ErrorResponse).error);
        }

        return response;
      },
      (error: AxiosError<ErrorResponse>) => {
        throw new OnosPodError(error.response?.data.error || 'OnosPod Request: ' + error.message);
      },
    );
  }

  async login() {
    if (
      ONOS_POD_CACHE.token &&
      Date.now() - ONOS_POD_CACHE.lastLogin < ONOS_POD_CACHE.expiresIn * 1000 - DEFAULT_EXPIRE_OFFSET_MS
    ) {
      return true;
    }

    console.log('🚀 ~ OnosPodService ~ login ~ login:');

    const payload = {
      email: this.username,
      password: this.password,
    };
    console.log('🚀 ~ OnosPodService ~ login ~ payload:', payload);

    try {
      const { data } = await this.onosPodAxios({
        method: 'post',
        url: this.apiUrl + '/v1/login',
        data: payload,
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 30_000,
      });

      console.log(data);

      if (data.status !== true) {
        throw new Error('OnosPod login error');
      }

      ONOS_POD_CACHE.expiresIn = DEFAULT_EXPIRES_IN_SECONDS;
      ONOS_POD_CACHE.lastLogin = Date.now();
      ONOS_POD_CACHE.token = data.data.token;

      return true;
    } catch (error) {
      console.log('🚀 ~ OnosPodService ~ login ~ error:', error);

      throw new Error('OnosPod login error: ' + (error as Error).message);
    }
  }

  async getOrderDetail(orderCode: string) {
    await this.login();

    const { data } = await this.onosPodAxios.get(`/orders/${orderCode}`);

    console.log(data);

    if (data.msg !== 'success') {
      throw new Error('OnosPod order detail error');
    }

    return data;
  }

  validateMockupsArtworks(lineItem: LineItemDocument) {
    if (!lineItem.frontArtwork && !lineItem.backArtwork) {
      throw new Error('No artwork found');
    }

    if (!lineItem.mockups || lineItem.mockups.length === 0) {
      throw new Error('No mockups found');
    }

    // if (lineItem.backArtwork && lineItem.mockups.length <= 1) {
    //   throw new Error('Only one mockup found');
    // }
  }

  async createNewOrder(order: FulfillableOrder) {
    await this.login();

    try {
      const payload: CreateOrder = {
        order_id: order.externalId,
        referent_id: order.code,
        identifier: 'HasaPrint API',
        customer_note: order.sellerNote || '',
        note: order.sellerNote?.includes('http') ? 'http' + order.sellerNote.split('http')[1] : '',
        order_name: order._id,
        shipping_info: {
          full_name: order.shippingAddress.firstName + ' ' + order.shippingAddress.lastName,
          address_1: order.shippingAddress.addressLine1,
          address_2: order.shippingAddress.addressLine2 || '',
          city: order.shippingAddress.city,
          country: order.shippingAddress.country,
          email: '',
          phone: '',
          postcode: order.shippingAddress.zip,
          state: order.shippingAddress.region,
        },
        inc_active_service: false,
        shipping_method: order.labelFile ? 'ONOSEXPRESS' : 'COD',
        // shipping_method: 'ONOSEXPRESS',
        ...(order.labelFile && {
          tracking: {
            tracking_number: order.tracking!.trackingNumber || '',
            carrier: order.tracking!.carrierCode || '',
            link_print: order.labelFile.url,
          },
        }),
        // tracking_active_day: 2,
        items: [],
      };

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      payload.items = order.lineItems!.map((lineItem) => {
        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        const newItem: CreateItem = {
          product_id: lineItem.variantSku,
          design_front: lineItem.frontArtwork ? lineItem.frontArtwork.url : '', // Minimum requirement must have one URL (front ,back,right,left,neck)
          // eslint-disable-next-line max-len
          design_back: lineItem.backArtwork ? lineItem.backArtwork.url : '', // Minimum requirement must have one URL (front ,back,right,left,neck)
          image: lineItem.mockups![0].url,
          name: lineItem.productTitle,
          quantity: lineItem.quantity,
          price: lineItem.total + 5,
          sku: lineItem.variantSku,
          currency: 'USD',
          // attributes: [],
        };

        return newItem;
      });

      console.log('🚀 ~ OnosPodService ~ createNewOrder ~ payload:', payload);

      // throw new Error('test error');

      const { data } = await this.onosPodAxios.post<ApiResponse<OrderData>>('/v1/order/create', payload, {
        headers: {
          Authorization: 'Bearer ' + ONOS_POD_CACHE.token,
          'Content-Type': 'application/json',
        },
      });

      console.log(data);

      // if (data.status !== true) {
      //   throw new Error('Unknown response');
      // }

      return data.data.id;
    } catch (error) {
      if (error instanceof OnosPodError) {
        throw new OnosPodError('OnosPod create new order error: ' + error.message);
      }

      throw new Error('OnosPod create new order unknown error: ' + (error as Error).message);
    }
  }
}

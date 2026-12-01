/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import { ApiConfigService } from './api-config.service';

// const DEFAULT_EXPIRES_IN_SECONDS = 4 * 3600;
// const DEFAULT_EXPIRE_OFFSET_MS = 60_000;

type CreateOrderItem = {
  sku: string;
  quantity: number;
  note?: string;
  design?: {
    mockup_url?: string;
    artwork_front_url?: string;
    artwork_back_url?: string;
    artwork_right_url?: string;
    artwork_left_url?: string;
    artwork_both_url?: string;
  };
};

type CreateOrder = {
  order_id: string;
  items: CreateOrderItem[];
  shipping?: {
    shipping_name: string;
    shipping_address_1: string;
    shipping_address_2?: string;
    shipping_city: string;
    shipping_zip: string;
    shipping_state: string;
    shipping_country: string;
    shipping_phone?: string;
  };
  shipping_method: string;
  label_url_pdf?: string;
  custom_field?: string;
};

type OrderResponse = {
  created_at: string;
  notes: string;
  order_id: string;
  total: string;
  tracking_number: string;
};

// type ApiResponse = {
//   message: string;
// };

type ErrorResponse = {
  message: string;
};

export class HubFulfillError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HubFulfillError';
  }
}

@Injectable()
export class HubFulfillService {
  private hubFulfillAxios: AxiosInstance;

  private apiUrl: string;

  private apiKey: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.hubFulfill.apiUrl;
    this.apiKey = this.configService.hubFulfill.apiKey;

    this.hubFulfillAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
      },
    });

    this.hubFulfillAxios.interceptors.response.use(
      (response) => {
        if (response.data.message !== 'Successful') {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
          throw new HubFulfillError((response.data as ErrorResponse).message);
        }

        return response;
      },
      (error: AxiosError<ErrorResponse>) => {
        throw new HubFulfillError(error.response?.data.message || 'HubFulfill Request: ' + error.message);
      },
    );
  }

  validateLineItem(lineItem: LineItemDocument) {
    if (!lineItem.variantSku) {
      throw new Error('No variant sku found');
    }
  }

  async createNewOrder(order: FulfillableOrder) {
    try {
      if (!order.labelFile) {
        throw new Error('No label file found');
      }

      const payload: CreateOrder = {
        order_id: order.externalId,
        items: [],
        shipping: {
          shipping_name: order.shippingAddress.firstName,
          shipping_address_1: order.shippingAddress.addressLine1,
          shipping_city: order.shippingAddress.city,
          shipping_zip: order.shippingAddress.zip,
          shipping_state: order.shippingAddress.region,
          shipping_country: order.shippingAddress.country,
        },
        shipping_method: 'TTS-KH-US', // TTS-VN
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        label_url_pdf: order.labelFile ? order.labelFile.url : '',
        custom_field: order.code,
      };

      order.lineItems!.map((lineItem) => this.validateLineItem(lineItem));

      payload.items = order.lineItems!.map((lineItem) => {
        const newItem: CreateOrderItem = {
          sku: lineItem.providerSku ?? lineItem.variantSku ?? lineItem.options[0], // factory SKU
          quantity: lineItem.quantity,
          // note: lineItem.note,
          design: {
            mockup_url: lineItem.mockups?.[0]?.url,
            artwork_front_url: lineItem.frontArtwork?.url,
            artwork_back_url: lineItem.backArtwork?.url,
            artwork_right_url: lineItem.rightArtwork?.url,
            artwork_left_url: lineItem.leftArtwork?.url,
            // artwork_both_url: lineItem.bothArtwork?.url,
          },
        };

        return newItem;
      });

      console.log('🚀 ~ hubFulfillService ~ createNewOrder ~ payload:', payload);

      // throw new Error('test error');

      const { data } = await this.hubFulfillAxios.post<OrderResponse>('/orders', payload, {
        headers: {
          // Authorization: 'Bearer ' + this.apiKey,
          'X-API-KEY': this.apiKey,
          'Content-Type': 'application/json',
        },
      });

      console.log(data);

      // if (data.status !== true) {
      //   throw new Error('Unknown response');
      // }

      // if (!data.order_id) {
      //   throw new HubFulfillError(data.notes);
      // }

      if (!data.order_id) {
        throw new HubFulfillError('No Order id found');
      }

      // if (!data.includes('"order_id":')) {
      //   throw new HubFulfillError('hubFulfill create new order error: ' + data);
      // }

      // return data.split('"order_id":')[1].split('}')[0];

      return data.order_id;
    } catch (error) {
      console.log('🚀 ~ hubFulfillService ~ createNewOrder ~ error:', error);

      if (error instanceof HubFulfillError) {
        throw new HubFulfillError('hubFulfill create new order error: ' + error.message);
      }

      throw new Error('hubFulfill create new order unknown error: ' + (error as Error).message);
    }
  }
}

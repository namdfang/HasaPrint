/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import { ApiConfigService } from './api-config.service';

// const DEFAULT_EXPIRES_IN_SECONDS = 4 * 3600;
// const DEFAULT_EXPIRE_OFFSET_MS = 60_000;

type CreateOrderItem = {
  sku: string;
  quantity: number;
};

type CreateOrder = {
  external_id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  shipping_label: string; // Assuming URL as string
  tracking?: string; // Optional
  items: CreateOrderItem[];
};

type OrderResponse = {
  message: string;
  order_id: number;
};

// type ApiResponse = {
//   message: string;
// };

type ErrorResponse = {
  message: string;
};

export class UsFulfillError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UsFulfillError';
  }
}

@Injectable()
export class UsFulfillService {
  private usFulfillAxios: AxiosInstance;

  private apiUrl: string;

  private apiKey: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.usFulfill.apiUrl;
    this.apiKey = this.configService.usFulfill.apiKey;

    this.usFulfillAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
      },
    });

    // this.usFulfillAxios.interceptors.response.use(
    //   (response) => {
    //     console.log('🚀 ~ UsFulfillService ~ constructor ~ response:', response);

    //     if (response.data.message !== 'Successful') {
    //       // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    //       throw new UsFulfillError((response.data as ErrorResponse).message);
    //     }

    //     return response;
    //   },
    //   (error: AxiosError<ErrorResponse>) => {
    //     throw new UsFulfillError(error.response?.data.message || 'UsFulfill Request: ' + error.message);
    //   },
    // );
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
        external_id: order.externalId,
        name: (order.shippingAddress.firstName + ' ' + (order.shippingAddress.lastName ?? '')).trim(),
        address: order.shippingAddress.addressLine1,
        city: order.shippingAddress.city,
        state: order.shippingAddress.region,
        zip: order.shippingAddress.zip,
        shipping_label: order.labelFile.url || '',
        tracking: order.tracking?.trackingNumber || '',
        items: [],
      };

      order.lineItems!.map((lineItem) => this.validateLineItem(lineItem));

      payload.items = order.lineItems!.map((lineItem) => {
        const newItem: CreateOrderItem = {
          sku: lineItem.providerSku ?? lineItem.variantSku ?? lineItem.options[0], // factory SKU
          quantity: lineItem.quantity,
        };

        return newItem;
      });

      console.log('🚀 ~ UsFulfillService ~ createNewOrder ~ payload:', payload);

      // throw new Error('test error');

      const { data } = await this.usFulfillAxios.post<OrderResponse>('/order/new', payload, {
        headers: {
          Authorization: 'Bearer ' + this.apiKey,
          'Content-Type': 'application/json',
        },
      });

      console.log(data);

      // if (data.status !== true) {
      //   throw new Error('Unknown response');
      // }

      if (data.message !== 'Successful') {
        throw new UsFulfillError(data.message);
      }

      if (!data.order_id) {
        throw new UsFulfillError('No Order id found');
      }

      // if (!data.includes('"order_id":')) {
      //   throw new UsFulfillError('UsFulfill create new order error: ' + data);
      // }

      // return data.split('"order_id":')[1].split('}')[0];

      return data.order_id;
    } catch (error) {
      console.log('🚀 ~ UsFulfillService ~ createNewOrder ~ error:', error);

      if (error instanceof UsFulfillError) {
        throw new UsFulfillError('UsFulfill create new order error: ' + error.message);
      }

      throw new Error('UsFulfill create new order unknown error: ' + (error as Error).message);
    }
  }
}

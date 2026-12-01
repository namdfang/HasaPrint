/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import { ApiConfigService } from './api-config.service';

type LineItem = {
  catalog_sku: string;
  design_url: string;
  design_url_back?: string;
  quantity: number;
};

type Order = {
  shipping_first_name: string;
  shipping_last_name?: string;
  shipping_address1: string;
  shipping_address2?: string;
  shipping_city: string;
  shipping_state: string;
  shipping_zip: string;
  shipping_country: string;
  shipping_email?: string;
  shipping_phone?: string;
  shipping_method: string;
  items: LineItem[];
  sandbox: '0' | '1';
  api_key: string;
};

type CreateOrderResponse = {
  ORDER_ID: string;
  MSG: string;
  CUSTOMCAT_ORDER_ID: string;
};

type GetOrderStatusResponse = {
  CUSTOMER_ADDRESS1: string;
  SHIPPING_COST: string;
  CUSTOMER_ADDRESS2: string;
  ORDER_DATE: string;
  CUSTOMER_STATE: string;
  CUSTOMER_COUNTRY: string;
  ORDER_TOTAL: string;
  ORDER_ID: string;
  CUSTOMER_NAME: string;
  SHIPMENTS: Array<{
    TRACKING_ID: string;
    METHOD: string;
    VENDOR: string;
    NUMBER_ITEMS: number;
  }>;
  LINE_ITEMS: Array<{
    STATUS: string;
    PRODUCT_COLOR_ID: number;
    PRODUCT_NAME: string;
  }>;
  CUSTOMER_CITY: string;
  CUSTOMCAT_ORDER_ID: string;
  ORDER_STATUS: string;
  CUSTOMER_ZIP: string;
};

// type ApiResponse<T> = {
//   code: boolean;
//   msg?: string;
//   clientMsg: string | null;
//   data: T;
// };

// cspell:disable
type ErrorResponse = {
  ERROR: string;
  TAGCONTEXT: string;
  DETAIL: string;
  STACKTRACE: unknown[];
};
// cspell:enable
export class CustomCatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CustomCatError';
  }
}

@Injectable()
export class CustomCatService {
  private customCatAxios: AxiosInstance;

  private apiUrl: string;

  private apiKey: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.customCat.apiUrl;
    this.apiKey = this.configService.customCat.apiKey;

    this.customCatAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
        Authorization: `Bearer ${this.apiKey}`,
      },
    });

    this.customCatAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        console.log('🚀 ~ CustomCatService ~ constructor ~ error:', error);

        throw new CustomCatError(
          error.response?.data.ERROR || error.response?.statusText || 'CustomCat Request: ' + error.message,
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

  // eslint-disable-next-line sonarjs/cognitive-complexity
  createNewOrder = async (order: FulfillableOrder) => {
    try {
      if (order.labelFile) {
        throw new Error('Label shipping is not supported yet');
      }

      const lineItems: LineItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      for (const lineItem of order.lineItems!) {
        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          catalog_sku: lineItem.variantSku,
          quantity: lineItem.quantity,
          design_url: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          design_url_back: lineItem.backArtwork ? lineItem.backArtwork.url : '',
        });
      }

      // console.log(lineItems)

      const payload: Order = {
        api_key: this.apiKey,

        shipping_first_name: order.shippingAddress.firstName,
        shipping_last_name: order.shippingAddress.lastName,
        shipping_address1: order.shippingAddress.addressLine1,
        shipping_address2: order.shippingAddress.addressLine2,
        shipping_city: order.shippingAddress.city,
        shipping_state: order.shippingAddress.region,
        shipping_zip: order.shippingAddress.zip,
        shipping_country: order.shippingAddress.country,
        shipping_email: 'no-email@customcat.com', // order.shippingAddress.email,
        shipping_phone: '555-555-5555', // order.shippingAddress.phone,
        shipping_method: 'Economy',

        items: lineItems,

        sandbox: '0',
      };

      console.log('🚀 ~ CustomCatService ~ createNewOrder= ~ payload:', payload);

      const { data } = await this.customCatAxios<CreateOrderResponse>({
        url: `/order/${order.externalId}`,
        method: 'post',
        data: payload,
      });
      console.log('🚀 ~ CustomCatService ~ createNewOrder= ~ data:', data);

      if (!data.CUSTOMCAT_ORDER_ID) {
        throw new Error('CustomCat create new order error' + ': ' + data.MSG);
      }

      return data.CUSTOMCAT_ORDER_ID;
    } catch (error) {
      if (error instanceof CustomCatError) {
        throw new CustomCatError('CustomCat create new order error' + ': ' + error.message);
      }

      throw new Error('CustomCat create new order unknown error' + ': ' + (error as Error).message);
    }
  };

  getOrderStatus = async (orderId: string) => {
    try {
      console.log('🚀 ~ CustomCatService ~ getOrderStatus ~ orderId:', orderId, this.apiKey);
      const { data } = await this.customCatAxios<GetOrderStatusResponse>({
        url: `/order/status/${orderId}?api_key=${this.apiKey}`,
        method: 'get',
      });
      console.log('🚀 ~ CustomCatService ~ getOrderStatus= ~ data:', data);

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      const hasTracking = data.SHIPMENTS !== undefined && data.SHIPMENTS[0];

      return {
        status: data.ORDER_STATUS,
        total: data.ORDER_TOTAL,
        trackingNumber: hasTracking ? data.SHIPMENTS[0].TRACKING_ID : undefined,
        carrier: hasTracking ? data.SHIPMENTS[0].VENDOR.toUpperCase() : undefined,
      };
    } catch (error) {
      if (error instanceof CustomCatError) {
        throw new CustomCatError('CustomCat get order status error' + ': ' + error.message);
      }

      throw new Error('CustomCat get order status unknown error' + ': ' + (error as Error).message);
    }
  };
}

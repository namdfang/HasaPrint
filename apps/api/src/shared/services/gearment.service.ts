/* eslint-disable quote-props */
import { Injectable } from '@nestjs/common';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import { ApiConfigService } from './api-config.service';

type Platform = 'Tiktok' | 'Poshmark' | 'Etsy'; // cspell:disable-line

type CreateLineItem = {
  variant_id: string;
  product_name: string;
  quantity: number;
  design_link: string;
  design_link_back?: string;
};

type CreateOrder = {
  api_key: string;
  api_signature: string;
  store_id: string;

  order_id: string;
  shipping_service_type?: Platform;
  line_items: CreateLineItem[];

  agree_at_risk: boolean;

  shipping_label_link?: string;

  shipping_email?: string;
  shipping_name?: string;
  shipping_phone?: string;
  shipping_company_name?: string;
  shipping_address1?: string;
  shipping_address2?: string;
  shipping_province_code?: string;
  shipping_zipcode?: string;
  shipping_city?: string;
  shipping_country_code?: string;
  shipping_method?: 0 | 1;

  // note?: string;
};

type Tracking = {
  tracking_number: string;
  tracking_company: string | null;
  link_tracking: string | null;
  date_created: string | null;
};

type LineItem = {
  order_item_id: number;
  item_subtotal: string;
  item_total: string;
  style: string | null;
  size: string | null;
  color: string | null;
  quantity: string;
  product_name: string | null;
  product_sku: string | null;
  product_sku1: string | null;
};

type Order = {
  ord_id: number;
  order_number: string;
  external_id: string | null;
  ord_time: string;
  ord_subtotal: string;
  ord_fee_shipping: string;
  ord_tax: string;
  ord_total: string;
  verify_address: string;
  fulfillment_notes: string;
  ord_status: string;
  is_approve: string;
  ord_archive: string;
  ord_payment_status: string;
  trackings: Tracking[];
  items: LineItem[];
};

type GetOrderResponse = ApiResponse<Order>;

type CreateOrderResponse = ApiResponse<{
  id: number;
  name: string;
}>;

type ApiResponse<T> = {
  status: string;
  message?: string;
  result: T;
};

type ErrorResponse = {
  code: boolean;
  message?: string;
  clientMsg: string | null;
};

export class GearmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GearmentError';
  }
}

@Injectable()
export class GearmentService {
  private gearmentAxios: AxiosInstance;

  private apiUrl: string;

  private apiKey: string;

  private apiSignature: string;

  private storeId: string;

  constructor(private readonly configService: ApiConfigService) {
    this.apiUrl = this.configService.gearment.apiUrl;
    this.apiKey = this.configService.gearment.apiKey;
    this.apiSignature = this.configService.gearment.apiSignature;
    this.storeId = this.configService.gearment.storeId;

    this.gearmentAxios = axios.create({
      baseURL: this.apiUrl,
      timeout: 30_000,
      // maxRedirects: 10,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36',
      },
    });

    this.gearmentAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        console.log('🚀 ~ GearmentService ~ constructor ~ error:', error);

        throw new GearmentError(error.response?.data.message || 'Gearment Request: ' + error.message);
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

  getOrder = async (orderId: number) => {
    const { data } = await this.gearmentAxios<GetOrderResponse>({
      url: this.apiUrl + 'order_info',
      method: 'post',
      data: {
        api_key: this.apiKey,
        api_signature: this.apiSignature,
        // store_id: this.storeId,
        order_id: orderId,
      },
    });

    console.log('🚀 ~ GearmentService ~ getOrder= ~ data:', data);

    if (data.status !== 'success') {
      throw new Error('Gearment get order error' + ': ' + data.message);
    }

    return {
      status: data.result.ord_status,
      trackingNumber: data.result.trackings[0]?.tracking_number || undefined,
      total: Number(data.result.ord_total.replaceAll('$', '')),
      carrier: data.result.trackings[0]?.tracking_company?.toUpperCase() || undefined,
    };
  };

  // eslint-disable-next-line sonarjs/cognitive-complexity
  createNewOrder = async (order: FulfillableOrder) => {
    try {
      const lineItems: CreateLineItem[] = [];

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      for (const lineItem of order.lineItems!) {
        console.log('🚀 ~ GearmentService ~ createNewOrder= ~ lineItem:', lineItem);

        if (!lineItem.variantSku) {
          throw new Error('No variant sku found');
        }

        lineItems.push({
          variant_id: lineItem.variantSku,
          product_name: lineItem.productTitle,
          quantity: lineItem.quantity,
          // FIXME: Check at lease one artwork required
          design_link: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          design_link_back: lineItem.backArtwork ? lineItem.backArtwork.url : '',
        });
      }

      // console.log(lineItems)

      const payload: CreateOrder = {
        api_key: this.apiKey,
        api_signature: this.apiSignature,
        store_id: this.storeId,
        order_id: order.externalId,
        // external_id: externalId,
        line_items: lineItems,
        agree_at_risk: true,
        shipping_service_type: order.labelFile ? 'Poshmark' : undefined, // order.platform,
        shipping_label_link: order.labelFile ? order.labelFile.url : undefined,

        ...(!order.labelFile && {
          // shipping_email: 'email_address@mail.com',
          shipping_name: order.shippingAddress.firstName + ' ' + (order.shippingAddress.lastName || ''),
          // shipping_phone: '1234567789',
          // shipping_company_name: 'Company Name',
          shipping_address1: order.shippingAddress.addressLine1,
          shipping_address2: order.shippingAddress.addressLine2,
          shipping_province_code: order.shippingAddress.region,
          shipping_zipcode: order.shippingAddress.zip,
          shipping_city: order.shippingAddress.city,
          shipping_country_code: order.shippingAddress.country,
          shipping_method: 0,
        }),
      };

      const { data } = await this.gearmentAxios<CreateOrderResponse>({
        url: this.apiUrl + (order.labelFile ? 'order_label_create' : 'order_create'),
        method: 'post',
        data: payload,
      });

      if (data.status !== 'success') {
        throw new Error('Gearment create new order error' + ': ' + data.message);
      }

      return data.result.id;
    } catch (error) {
      // console.log('🚀 ~ GearmentService ~ createNewOrder= ~ error:', error, error.response);

      if (error instanceof GearmentError) {
        throw new GearmentError('Gearment create new order error' + ': ' + error.message);
      }

      throw error;
    }
  };
}

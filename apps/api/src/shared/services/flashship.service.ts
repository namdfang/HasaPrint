/* eslint-disable max-len */
import type { AxiosInstance } from 'axios';
import axios from 'axios';
import { ShippingMethod } from 'shared';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import type { ApiConfigService } from './api-config.service';

const DEFAULT_EXPIRES_IN_SECONDS = 18_000;
const DEFAULT_EXPIRE_OFFSET_MS = 60_000;

const FLASHSHIP_CACHE: {
  expiresIn: number;
  lastLogin: number;
  token: string;
} = {
  expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
  lastLogin: Date.now(),
  token: '',
};

type CreateOrder = {
  order_id: string;
  buyer_first_name: string;
  buyer_last_name?: string;
  buyer_email?: string;
  buyer_phone?: string;
  buyer_address1: string;
  buyer_address2?: string;
  buyer_city: string;
  buyer_province_code: string;
  buyer_zip: string;
  buyer_country_code: string;
  shipment: string;
  link_label?: string | null;
  products: CreateOrderProduct[];
};

type CreateOrderProduct = {
  variant_id: number | string; // theo doc là number nhưng điền string vẫn nhận
  printer_design_front_url: string | null;
  printer_design_back_url: string | null;
  printer_design_right_url: string | null;
  printer_design_left_url: string | null;
  printer_design_neck_url: string | null;
  mockup_front_url: string | null;
  mockup_back_url: string | null;
  mockup_right_url: string | null;
  mockup_left_url: string | null;
  mockup_neck_url: string | null;
  quantity: number;
  note: string;
  special_print?: number;
};

type OrderProduct = {
  variant_id: number;
  variant_sku: string;
  front_print_url: string | null;
  back_print_url: string | null;
  left_print_url: string | null;
  right_print_url: string | null;
  neck_print_url: string | null;
  mockup_front: string | null;
  mockup_back: string | null;
  mockup_right: string | null;
  mockup_left: string | null;
  mockup_neck: string | null;
  quantity: number;
  note: string;
  product_type_enum: string;
};

type OrderResponse = {
  order_code: string;
  partner_order_id: string;
  shipment_method: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  province: string;
  country: string;
  region: string;
  address_line_1: string;
  address_line_2: string;
  city: string;
  zip: string;
  note: string | null;
  status: string;
  created: string;
  quantity: number;
  tracking_number: string | null;
  reject_user: string | null;
  reject_note: string | null;
  reject_type: string | null;
  reject_request_date: string | null;
  reject_confirm_date: string | null;
  total_fee: number;
  carrier: string | null;
  products: OrderProduct[];

  //
  msg?: string;
  err?: string;
};

export class FlashshipService {
  private flashShipAxios: AxiosInstance;

  private username: string;

  private password: string;

  constructor(private readonly configService: ApiConfigService) {
    this.flashShipAxios = axios.create({
      baseURL: this.configService.flashship.apiUrl,
      timeout: 30_000,
      maxRedirects: 10,
      headers: {
        'User-Agent': 'folinas-be',
      },
    });

    this.username = this.configService.flashship.username;
    this.password = this.configService.flashship.password;
  }

  async login() {
    if (
      FLASHSHIP_CACHE.token &&
      Date.now() - FLASHSHIP_CACHE.lastLogin < FLASHSHIP_CACHE.expiresIn * 1000 - DEFAULT_EXPIRE_OFFSET_MS
    ) {
      return true;
    }

    const payload = {
      username: this.username,
      password: this.password,
    };

    console.log('🚀 ~ FlashshipService ~ login ~ payload:', payload);

    const { data } = await this.flashShipAxios({
      method: 'post',
      url: '/token',
      data: payload,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    console.log(data);

    if (data.msg !== 'success') {
      throw new Error('Flashship login error: ' + data.err);
    }

    FLASHSHIP_CACHE.expiresIn = data.data.expires_in;
    FLASHSHIP_CACHE.lastLogin = Date.now();
    FLASHSHIP_CACHE.token = data.data.access_token;

    return true;
  }

  async getOrderDetail(orderCode: string) {
    await this.login();

    const { data } = await this.flashShipAxios.get<OrderResponse>(`/orders/${orderCode}`, {
      headers: {
        Authorization: 'Bearer ' + FLASHSHIP_CACHE.token,
      },
    });

    console.log(data);

    // if (data.msg !== 'success') {
    //   throw new Error('Flashship get order detail error' + data.err);
    // }

    return {
      status: data.status,
      trackingNumber: data.tracking_number,
      total: data.total_fee,
      carrier: data.carrier,
    };
  }

  validateMockupsArtworks(lineItem: LineItemDocument) {
    if (!lineItem.frontArtwork && !lineItem.backArtwork) {
      throw new Error('No artwork found');
    }

    if (!lineItem.mockups || lineItem.mockups.length === 0) {
      throw new Error('No mockups found');
    }

    // if (lineItem.backArtwork && lineItem.mockups.length === 1 && lineItem.frontArtwork) {
    //   throw new Error('Only one mockup found');
    // }
  }

  getMockupBackUrl(lineItem: LineItemDocument) {
    if (!lineItem.backArtwork) {
      return null;
    }

    if (lineItem.mockups && lineItem.mockups.length > 1) {
      return lineItem.mockups[1].url;
    }

    if (lineItem.mockups && lineItem.mockups.length === 1) {
      return lineItem.mockups[0].url;
    }

    return null;
  }

  async createNewOrder(order: FulfillableOrder) {
    await this.login();

    try {
      let shippingMethod = '1';

      if (order.shippingMethod === ShippingMethod.FlashShipLine3) {
        shippingMethod = '3';
      } else if (order.shippingMethod === ShippingMethod.FlashShipLine6) {
        shippingMethod = '6';
      }

      const payload: CreateOrder = {
        order_id: order.externalId,
        buyer_first_name: order.shippingAddress.firstName,
        buyer_last_name: order.shippingAddress.lastName,
        // "buyer_email": "abc@gmail.com",
        // buyer_phone: null,
        buyer_address1: order.shippingAddress.addressLine1,
        buyer_address2: order.shippingAddress.addressLine2,
        buyer_city: order.shippingAddress.city,
        buyer_province_code: order.shippingAddress.region,
        buyer_zip: order.shippingAddress.zip,
        buyer_country_code: order.shippingAddress.country,
        shipment: shippingMethod, // 1: FirstClass; 2: Priority; 3: RushProduction; 6: Expedite
        link_label: order.labelFile?.url,
        products: [],
      };

      order.lineItems!.map((lineItem) => this.validateMockupsArtworks(lineItem));

      payload.products = order.lineItems!.map((lineItem) => {
        const newItem: CreateOrderProduct = {
          variant_id: lineItem.variantSku!,
          printer_design_front_url: lineItem.frontArtwork ? lineItem.frontArtwork.url : null, // Minimum requirement must have one URL (front ,back,right,left,neck)
          // eslint-disable-next-line max-len
          printer_design_back_url: lineItem.backArtwork ? lineItem.backArtwork.url : null, // Minimum requirement must have one URL (front ,back,right,left,neck)
          printer_design_right_url: null, // Minimum requirement must have one URL (front ,back,right,left,neck)
          printer_design_left_url: null, // Minimum requirement must have one URL (front ,back,right,left,neck)
          printer_design_neck_url: null, // Minimum requirement must have one URL (front ,back,right,left,neck)
          mockup_front_url: lineItem.frontArtwork ? lineItem.mockups![0].url : null,
          mockup_back_url: this.getMockupBackUrl(lineItem),
          mockup_right_url: null,
          mockup_left_url: null,
          mockup_neck_url: null,
          quantity: lineItem.quantity,
          note: '',

          // Dành cho vị trí in dưới áo
          special_print: order.sellerNote?.toLowerCase().includes('special') ? 1 : 0,
        };

        return newItem;
      });

      console.log('Flashship payload', payload);

      const { data } = await this.flashShipAxios.post('/orders/shirt-add', payload, {
        headers: {
          Authorization: 'Bearer ' + FLASHSHIP_CACHE.token,
        },
      });

      console.log(data);

      if (data.msg !== 'success') {
        if (data.data) {
          console.log('Flashship create new order warning:', data.msg);

          return data.data;
        }

        throw new Error('Flashship create new order error: ' + data.err);
      }

      return data.data;
    } catch (error) {
      console.log(error);

      throw new Error('Flashship create new order error: ' + (error as Error).message);
    }
  }

  async cancelOrder(orderCode: string) {
    await this.login();

    const payload = {
      order_code_list: [orderCode],
      reject_note: 'wrong design',
    };
    const { data } = await this.flashShipAxios.post('/orders/seller-reject', payload, {
      headers: {
        Authorization: 'Bearer ' + FLASHSHIP_CACHE.token,
      },
    });

    console.log(data);

    if (data.msg !== 'success') {
      throw new Error('Flashship create new order error: ' + data.err);
    }

    return true;
  }
}

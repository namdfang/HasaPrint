/* eslint-disable quote-props */
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { FulfillableOrder } from '@/constants';
import type { LineItemDocument } from '@/modules/order-item/order-item.entity';

import type { ApiConfigService } from './api-config.service';

type CreateOrderItem = {
  product_id: string;
  design_front: string;
  design_back: string;
  qty: string;
  size: string;
  color: string;
};

type CreateOrderData = {
  firstname: string;
  lastname: string;
  address1: string;
  address2?: string;
  city: string;
  region: string;
  postcode: string;
  country_id: string;
  telephone: string;
  seller_order_id: string;
  shipping_method: string;
  prepaid_label?: string;
  shipment_id?: string;
  items: CreateOrderItem[];
};

type CreateOrderPayload = {
  orderData: CreateOrderData;
};

type Design = {
  side_name: string;
  images: string[];
};

type Item = {
  track_number: string;
  track_status: string;
  custom_order_id: string;
  status: string;
  discount_amount: number;
  grand_total: number;
  shipping_amount: number;
  subtotal: number;
  tax_amount: number;
  created_at: string;
  updated_at: string;
  increment_id: string;
  custom_label_url: string;
  origin_custom_label_url: string;
  designs: Design[];
};

type Filter = {
  field: string;
  value: string;
  condition_type: string;
};

type FilterGroup = {
  filters: Filter[];
};

type SearchCriteria = {
  filter_groups: FilterGroup[];
};

type OrderDetail = {
  items: Item[];
  search_criteria: SearchCriteria;
  total_count: number;
};

type CreateOrderResponse = {
  success: boolean;
  order: {
    increment_id: string;
  };
};

// type ApiResponse<T> = {
//   status: boolean;
//   data: T;
// };

type ErrorResponse = {
  message: string;
  success: false;
  order: null;
};

const DEFAULT_EXPIRES_IN_SECONDS = 18_000;
const DEFAULT_EXPIRE_OFFSET_MS = 60_000;

const PRINT_CARE_CACHE: {
  expiresIn: number;
  lastLogin: number;
  token: string;
} = {
  expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
  lastLogin: 0,
  token: '',
};

const PRODUCT_ID_MAP: Record<string, string> = {
  'Unisex T-shirt G5000 (US Label)': 'Classic T-Shirt',
  'Hoodie G18500': 'Hoodie',
  'Unisex T-Shirt | Comfort Colors 1717 (US Label)': 'Comfort color T-shirt',
  Sweatshirt: 'Sweatshirt',
  'Sweatshirt G18000': 'Sweatshirt',
  'Tote bag': 'Tote bag -Q-tees',
  'Youth T-shirt': 'Youth T-Shirt',
  'SWEATSHIRT G18000 ( TIKTOK + SELLER)': 'Sweatshirt',
  'Unisex T-shirt G5000 ( tiktok + seller)': 'Classic T-Shirt',
  'Hoodie G18500 ( SHIP BY TIKTOK + SHIP BY SELLER)': 'Hoodie',
  'Unisex T-Shirt | Comfort Colors 1717 (tiktok + seller)': 'Comfort color T-shirt',
  'Classic T-Shirt Gildan 5000 SHIP BY TIKTOK': 'Classic T-Shirt',
  'SWEATSHIRT G18000 SHIP BY TIKTOK': 'Sweatshirt',
  'Unisex HOODIE G18500': 'Hoodie',
  'Unisex T-shirt G5000 | tiktok + seller': 'Classic T-Shirt',
  'Unisex T-Shirt | Comfort Colors 1717': 'Comfort color T-shirt',
} as const;

export class PrintCareError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrintCareError';
  }
}

export class PrintCareService {
  private printCareAxios: AxiosInstance;

  private username: string;

  private password: string;

  constructor(private readonly configService: ApiConfigService) {
    this.username = this.configService.printcare.username;
    this.password = this.configService.printcare.password;

    this.printCareAxios = axios.create({
      baseURL: 'https://monsterdtg.com/rest',
      timeout: 30_000,
      maxRedirects: 10,
      headers: {
        'User-Agent': 'folinas-be',
      },
    });

    this.printCareAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        throw new PrintCareError(error.response?.data.message || 'PrintCare Request: ' + error.message);
      },
    );
  }

  async login() {
    if (
      PRINT_CARE_CACHE.token &&
      Date.now() - PRINT_CARE_CACHE.lastLogin < PRINT_CARE_CACHE.expiresIn * 1000 - DEFAULT_EXPIRE_OFFSET_MS
    ) {
      return true;
    }

    const payload = {
      username: this.username,
      password: this.password,
    };

    try {
      const { data } = await this.printCareAxios({
        method: 'post',
        url: '/V1/integration/customer/token',
        data: payload,
        headers: {
          'Content-Type': 'application/json',
        },
      });
      console.log('🚀 ~ PrintCareService ~ login ~ data:', data);

      PRINT_CARE_CACHE.lastLogin = Date.now();
      PRINT_CARE_CACHE.token = data;

      return true;
    } catch {
      throw new Error('PrintCare login error');
    }
  }

  async getOrderDetail(orderCode: string) {
    await this.login();

    try {
      const { data } = await this.printCareAxios.get<OrderDetail>(
        // eslint-disable-next-line max-len
        `/V1/vendors/order/?searchCriteria[filterGroups][0][filters][0][field]=increment_id&searchCriteria[filterGroups][0][filters][0][value]=${orderCode}&searchCriteria[filterGroups][0][filters][0][conditionType]=eq`,
        {
          headers: {
            Authorization: 'Bearer ' + PRINT_CARE_CACHE.token,
          },
        },
      );

      console.log('🚀 ~ PrintCareService ~ getOrderDetail ~ data:', data);

      if (!data.total_count) {
        throw new Error('PrintCare get order detail error');
      }

      const order = data.items[0];

      return {
        status: order.status,
        trackingNumber: order.track_number,
        total: order.grand_total,
        carrier: 'USPS',
      };
    } catch (error) {
      console.log('🚀 ~ PrintCareService ~ getOrderDetail ~ error:', error);

      throw new Error('PrintCare get order detail error');
    }
  }

  private mapColorAndSize(lineItems: LineItemDocument[]) {
    for (const lineItem of lineItems) {
      const productTitle = lineItem.productTitle;
      let productId = '';

      if (productTitle in PRODUCT_ID_MAP) {
        productId = PRODUCT_ID_MAP[productTitle];
      } else {
        throw new Error('PrintCare product id not found: ' + productTitle);
      }

      // @ts-expect-error printCareProductId
      lineItem.printCareProductId = productId;

      for (const [optionIndex, optionName] of lineItem.optionNames.entries()) {
        // @ts-expect-error optionName
        lineItem[optionName.toLowerCase()] = lineItem.options[optionIndex];
      }

      // Trục tách khỏi variant → inject lại cho provider mapping
      // @ts-expect-error print side
      if (lineItem.printSide) lineItem['print side'] = lineItem.printSide;
      // @ts-expect-error type print
      if (lineItem.printType) lineItem['type print'] = lineItem.printType;

      console.log('🚀 ~ PrintCareService ~ mapColorAndSize ~ lineItem:', lineItem);

      // @ts-expect-error color
      if (!lineItem.color) {
        throw new Error('PrintCare color not found');
      }

      // @ts-expect-error size
      if (lineItem['size chart']) {
        // @ts-expect-error size
        lineItem.size = lineItem['size chart'];
      }

      // @ts-expect-error size
      // eslint-disable-next-line unicorn/explicit-length-check
      if (!lineItem.size) {
        throw new Error('PrintCare size not found');
      }
    }
  }

  async createNewOrder(order: FulfillableOrder) {
    console.log('🚀 ~ PrintCareService ~ createNewOrder ~ order:', order);
    await this.login();

    try {
      const payload: CreateOrderPayload = {
        orderData: {
          firstname: order.shippingAddress.firstName,
          lastname: order.shippingAddress.lastName || order.shippingAddress.firstName,
          address1: order.shippingAddress.addressLine1,
          address2: order.shippingAddress.addressLine2,
          city: order.shippingAddress.city,
          region: order.shippingAddress.region,
          postcode: order.shippingAddress.zip,
          country_id: order.shippingAddress.country,
          telephone: '',
          seller_order_id: order.externalId,
          shipping_method: 'standard',
          prepaid_label: order.labelFile?.url,
          shipment_id: order.tracking?.trackingNumber,
          items: [],
        },
      };

      this.mapColorAndSize(order.lineItems!);

      payload.orderData.items = order.lineItems!.map((lineItem) => {
        if (!lineItem.frontArtwork && !lineItem.backArtwork) {
          throw new Error('No artwork found');
        }

        const newItem: CreateOrderItem = {
          // @ts-expect-error printCareProductId
          product_id: lineItem.printCareProductId,
          design_front: lineItem.frontArtwork ? lineItem.frontArtwork.url : '',
          design_back: lineItem.backArtwork ? lineItem.backArtwork.url : '',
          qty: lineItem.quantity.toString(),
          // @ts-expect-error size
          size: lineItem.size,
          // @ts-expect-error color
          color: lineItem.color,
        };

        return newItem;
      });

      console.log('🚀 ~ PrintCareService ~ createNewOrder ~ payload:', JSON.stringify(payload));

      const { data } = await this.printCareAxios.post<CreateOrderResponse>('/V1/vendors/order/import', payload, {
        headers: {
          Authorization: 'Bearer ' + PRINT_CARE_CACHE.token,
        },
      });

      console.log('🚀 ~ PrintCareService ~ createNewOrder ~ data:', data);

      if (data.success !== true) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        throw new PrintCareError((data as unknown as ErrorResponse).message);
      }

      // if (!data.success) {
      //   throw new Error('PrintCare create new order error');
      // }

      return data.order.increment_id;
    } catch (error) {
      if (error instanceof PrintCareError) {
        throw new PrintCareError('PrintCare create new order error: ' + error.message);
      }

      throw new Error('PrintCare create new order unknown error: ' + (error as Error).message);
    }
  }
}

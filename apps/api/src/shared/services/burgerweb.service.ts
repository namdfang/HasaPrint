/* eslint-disable max-len */
/* eslint-disable quote-props */
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';

import type { ApiConfigService } from './api-config.service';

type Address = {
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  country_name: string | null;
};

type Shipping = {
  id: string;
  name: string;
  email: string;
  phone: string;
  gift: boolean;
  address: Address;
};

type Order = {
  id: string;
  currency: string;
  sub_amount: string;
  shipping_fee: string;
  tax_amount: string;
  payment: string;
  quantity: string;
  create_date: string;
  update_date: string;
  order_date: string;
  note: string;
  channel: string;
  user_id: string;
  store_id: string;
  store_name: string;
  shipping: Shipping;
  store_domain: string;
  reference_id: string;
  require_refund: number;
  design_state: number;
  source: string;
  fulfill_cost: string;
  amount: string;
  fulfillment: string;
  tracking: string[];
  tracking_code: string[];
  slug: string;
  shipping_method: string;
  product_name: string[];
  order_type: string;
  shipping_label: ShippingLabel[];
  total_item: string;
};

type Design = {
  id: string;
  type: string;
  src: string;
  calculate_clone_price: boolean;
  resolution: string;
  num_stitches: string | null;
  colors_code: string | null;
  file_size: string | null;
  file_name: string | null;
};

type Mockup = {
  id: string;
  type: string;
  src: string;
  calculate_clone_price: boolean;
  resolution: string | null;
  num_stitches: string | null;
  colors_code: string | null;
  file_size: string | null;
  file_name: string | null;
};

type EstimatedTime = {
  status: string;
  estimated_date: string;
  is_active: boolean;
  position: number;
  in_progress: boolean;
};

type Item = {
  confirmed: boolean;
  id: string;
  name: string;
  product_id: string;
  product_type_id: string | null;
  variant_id: string | null;
  short_code: string;
  color_value: string;
  color_id: string;
  color_name: string;
  size_id: string;
  size_name: string;
  quantity: number;
  custom_data: string | null;
  type: string;
  unit_amount: string | null;
  is_clone_design: boolean;
  barcode: string | null;
  notes: string | null;
  designs: Design[];
  mockups: Mockup[];
  location: string;
  sku: string;
  ref_id: string | null;
  position: number;
  sku_label: string | null;
  mockup_api: string;
  additional_designs: string | null;
  amount: string;
  sub_amount: string;
  price: string;
  base_cost: string;
  clone_price: string;
  currency: string;
  fulfillment_cost: string | null;
  shipping_fee: string;
  tax_rate: string;
  tax_amount: string;
  payment_processing_fee: string | null;
  shipping_method: string;
  state: string;
  shipping_method_allowed: string | null;
  discount_amount: string | null;
  tracking_codes: string | null;
  trackings: unknown[]; // TODO: fix this
  buyer_tax: string;
  buyer_shipping_fee: string | null;
  buyer_amount: string | null;
  promotion_amount: string | null;
  promotion_code: string | null;
  promotion_code_amount: string | null;
  promotion_auto_id: string | null;
  promotion_auto_amount: string | null;
  estimated_msg: string;
  estimated_time: EstimatedTime[];
  estimated_expire: boolean;
  is_personalize: boolean;
  quantity_buyer: number;
};

type ShippingLabel = {
  name: string;
  url: string;
};

type CustomLabel = {
  tracking_code: string;
  tracking_url: string | null;
  provider: string;
  shipping_labels: ShippingLabel[];
};

type PaymentInfo = {
  payment_name: string;
  transaction_id: string;
  payment_date: string;
};

type Seller = {
  amount: string;
  shipping_fee: string;
  discount_amount: string;
  clone_price: string;
  tax_amount: string;
  payment_processing_fee: string;
  payment_info: PaymentInfo;
  promotion_code: string | null;
};

type FulfillPromotionMetadata = {
  automatic: {
    id: string;
    code: string | null;
    type: string;
    desc: string | null;
    method: string;
  };
  code: string | null;
};

type OrderDetail = {
  quote: string | null;
  buyer: string | null;
  seller: Seller;
  fulfillment: string;
  state: string;
  source: string;
  currency: string;
  note: string;
  store_id: string;
  channel: string;
  reference_id: string;
  shipping_method: string;
  shipping: Shipping;
  extra_fee: string;
  items: Item[];
  payment_type: string | null;
  ioss_number: string | null;
  promotion_code: string | null;
  already_applied_auto: boolean;
  promotion_auto_id: string | null;
  shipping_labels: ShippingLabel[];
  estimate_promotion: boolean;
  shipping_method_buyer: string | null;
  custom_label: CustomLabel;
  id: string;
  store_name: string | null;
  payment_state: string;
  fulfill_state: string;
  tracking_codes: string | null;
  trackings: unknown[]; // TODO: fix this
  callback_url: string | null;
  domain: string | null;
  create_date: string;
  update_date: string;
  order_date: string;
  user_id: string;
  total_item: number;
  traffic_source: string | null;
  shipping_method_allowed: string[];
  all_shipping_method: string[];
  shipping_methods: Array<{
    id: string;
    name: string;
    desc: string;
  }>;
  require_refund: boolean;
  promotion_amount: string;
  promotion_message: string | null;
  is_promotion_code_valid: boolean;
  fulfill_promotion_metadata: FulfillPromotionMetadata;
  confirmed_to_fulfill: boolean;
  is_personalize: boolean;
  is_ticket: boolean;
};

type Response<T> = {
  total: number;
  data: T;
  page: number;
  page_size: number;
};

type OrderResponse = Response<Order[]>;

type OrderDetailResponse = Response<OrderDetail>;

type ErrorResponse = {
  name: string;
  message: string;
  details: string;
  information_link: string;
};

const DEFAULT_EXPIRES_IN_SECONDS = 18_000;
const DEFAULT_EXPIRE_OFFSET_MS = 60_000;

const BURGER_WEB_CACHE: {
  expiresIn: number;
  lastLogin: number;
  token: string;
} = {
  expiresIn: DEFAULT_EXPIRES_IN_SECONDS,
  lastLogin: 0,
  token: '',
};

class BurgerWebError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BurgerWebError';
  }
}

export class BurgerWebService {
  private burgerWebAxios: AxiosInstance;

  private username: string;

  private password: string;

  constructor(private readonly configService: ApiConfigService) {
    this.burgerWebAxios = axios.create({
      baseURL: this.configService.burgerPrints.webApiUrl,
      timeout: 30_000,
      maxRedirects: 10,
      headers: {
        accept: 'application/json, text/plain, */*',
        'accept-language': 'en-US,en;q=0.9',
        'content-type': 'application/json',
        priority: 'u=1, i',
        referer: 'https://dash.burgerprints.com/authentication/login',
        'sec-ch-ua': '"Not/A)Brand";v="8", "Chromium";v="126", "Google Chrome";v="126"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"macOS"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'user-agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
    });

    this.burgerWebAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ErrorResponse>) => {
        throw error.response?.status === 500 ? new BurgerWebError(error.response.data.message) : error;
      },
    );

    this.username = this.configService.burgerPrints.username;
    this.password = this.configService.burgerPrints.password;
  }

  async login() {
    if (
      BURGER_WEB_CACHE.token &&
      Date.now() - BURGER_WEB_CACHE.lastLogin < BURGER_WEB_CACHE.expiresIn * 1000 - DEFAULT_EXPIRE_OFFSET_MS
    ) {
      return true;
    }

    const payload = {
      email: this.username,
      password: this.password,
      source: 'general',
      captcha: '',
      timezone: 'UTC+7',
    };
    const { data } = await this.burgerWebAxios({
      method: 'post',
      url: '/v2/tokens',
      data: payload,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    console.log(data);

    if (data.msg !== 'success') {
      throw new Error('Burger Web login error');
    }

    BURGER_WEB_CACHE.expiresIn = data.data.expires_in;
    BURGER_WEB_CACHE.lastLogin = Date.now();
    BURGER_WEB_CACHE.token = data.data.access_token;

    return true;
  }

  async getOrderDetail(orderId: string) {
    const { data } = await this.burgerWebAxios.get<OrderDetailResponse>(`/v1/orders/${orderId}?timezone=UTC%2B07:00`);

    return data;
  }

  async getOrders(page = 1, pageSize = 200) {
    try {
      const { data } = await this.burgerWebAxios.get<OrderResponse>(
        `/v2/list-order?id=&state=&page_size=${pageSize}&page=${page}&start_date=1622653200000&end_date=${Date.now()}&store_id=&sort=&dir=&collection=&type=&timezone=UTC%2B07:00`,
        {
          headers: {
            'X-Authorization': 'Bearer ' + BURGER_WEB_CACHE.token,
          },
        },
      );

      console.log(data);

      return data.data;
    } catch (error) {
      // eslint-disable-next-line unicorn/prefer-ternary
      if (error instanceof BurgerWebError) {
        throw new TypeError('Burger Web get orders error: ' + error.message);
      } else {
        // eslint-disable-next-line unicorn/prefer-type-error
        throw new Error('Burger Web get orders error');
      }
    }
  }
}

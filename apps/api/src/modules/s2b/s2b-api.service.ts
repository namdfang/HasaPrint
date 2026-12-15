import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import axios, { type AxiosRequestConfig } from 'axios';
import FormData from 'form-data';
import { Logger } from 'winston';

// Token S2B sống 3 ngày — làm mới sớm 1 giờ.
const TOKEN_TTL_MS = 3 * 24 * 3600 * 1000 - 3600 * 1000;

export const S2B_PLATFORM_OTHER = 99;

const num = (value?: string) => (value && Number.isFinite(Number(value)) ? Number(value) : undefined);

export interface IS2bConfig {
  baseUrl: string;
  appKey: string;
  appSecret: string;
  storeId?: number;
  logisticsId?: number;
  designType: number;
}

export interface IS2bBasicProduct {
  id: number;
  code?: string;
  name?: string;
  en_name?: string;
  views?: Array<{ id: number; name?: string }>;
  colors?: Array<{ id: number; name?: string; en_name?: string }>;
  sizes?: Array<{ id: number; name?: string; en_name?: string }>;
  items?: Array<{ id: number; code?: string; color_id: number; size_id: number }>;
}

export interface IS2bOrderDetail {
  id: number;
  third_order_id?: string;
  status?: number;
  status_text?: string;
  pay_status?: number;
  total_amount?: number | string;
  order_logistics?: { logisticss_track_number?: string; oss_file_src?: string } | null;
}

// Lỗi nghiệp vụ S2B (status != success) — giữ raw response để lưu đối chiếu.
export class S2bApiError extends Error {
  constructor(
    message: string,
    public readonly raw: string,
  ) {
    super(message);
  }
}

interface IS2bEnvelope<T> {
  status?: string;
  msg?: string;
  data?: T;
}

// Client Open API S2B (openapi.s2bdiy.com, sandbox opentest.s2bdiy.com). Cấu hình qua env S2B_*; app_secret
// chỉ nằm trong env server, không lưu DB, không trả về FE.
@Injectable()
export class S2bApiService {
  constructor(@Inject('winston') private readonly logger: Logger) {}

  private token: { value: string; expiresAt: number; key: string } | null = null;

  private readonly basicProducts = new Map<number, { value: IS2bBasicProduct; expiresAt: number }>();

  get config(): IS2bConfig {
    return {
      baseUrl: (process.env.S2B_BASE_URL || 'https://openapi.s2bdiy.com').replace(/\/+$/, ''),
      appKey: process.env.S2B_APP_KEY || '',
      appSecret: process.env.S2B_APP_SECRET || '',
      storeId: num(process.env.S2B_STORE_ID),
      logisticsId: num(process.env.S2B_LOGISTICS_ID),
      designType: num(process.env.S2B_DESIGN_TYPE) ?? 2,
    };
  }

  assertConfigured(): IS2bConfig {
    const config = this.config;

    if (!config.appKey || !config.appSecret || !config.logisticsId) {
      throw new BadRequestException('S2B is not configured (S2B_APP_KEY / S2B_APP_SECRET / S2B_LOGISTICS_ID)');
    }

    return config;
  }

  private async getToken(force = false): Promise<string> {
    const { baseUrl, appKey, appSecret } = this.assertConfigured();
    const key = `${baseUrl}|${appKey}`;

    if (!force && this.token && this.token.key === key && this.token.expiresAt > Date.now()) {
      return this.token.value;
    }

    const { data } = await axios.post<IS2bEnvelope<{ token?: string }>>(
      `${baseUrl}/open/v1/accessToken`,
      { app_key: appKey, app_secret: appSecret },
      { timeout: 30_000 },
    );

    if (data.status !== 'success' || !data.data?.token) {
      throw new S2bApiError(`S2B login failed: ${data.msg || 'no token'}`, JSON.stringify(data ?? {}).slice(0, 20_000));
    }

    this.token = { value: data.data.token, expiresAt: Date.now() + TOKEN_TTL_MS, key };

    return this.token.value;
  }

  // Gọi API có token; token bị từ chối (401) thì lấy token mới và thử lại 1 lần.
  private async request<T>(config: AxiosRequestConfig, retried = false): Promise<{ data: T; raw: string }> {
    const token = await this.getToken(retried);

    try {
      const response = await axios.request<IS2bEnvelope<T>>({
        timeout: 120_000,
        ...config,
        url: `${this.config.baseUrl}/open/v1/${config.url}`,
        headers: { ...config.headers, Authorization: `Bearer ${token}` },
      });
      const body = response.data;
      const raw = JSON.stringify(body ?? {}).slice(0, 20_000);

      if (body.status !== 'success') {
        throw new S2bApiError(body.msg || 'S2B request failed', raw);
      }

      return { data: body.data as T, raw };
    } catch (error) {
      if (!retried && axios.isAxiosError(error) && error.response?.status === 401) {
        return this.request<T>(config, true);
      }

      if (axios.isAxiosError(error)) {
        const raw = JSON.stringify(error.response?.data ?? error.message).slice(0, 20_000);
        const msg = (error.response?.data as IS2bEnvelope<unknown> | undefined)?.msg || error.message;

        this.logger.error(`[S2B] ${config.method ?? 'GET'} ${config.url} failed: ${msg}`);

        throw new S2bApiError(msg, raw);
      }

      throw error;
    }
  }

  // Chi tiết phôi (views 1 = mặt trước, 2 = mặt sau) — cache 1 giờ.
  async getBasicProduct(id: number): Promise<IS2bBasicProduct> {
    const cached = this.basicProducts.get(id);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const { data } = await this.request<IS2bBasicProduct>({ method: 'GET', url: `basicProduct/${id}` });

    this.basicProducts.set(id, { value: data, expiresAt: Date.now() + 3600 * 1000 });

    return data;
  }

  // Tra phôi đang bán theo mã (vd QU3DYE) — null khi không có hoặc đã gỡ (danh sách đã gỡ không lọc được theo mã).
  async findBasicProductByCode(code: string): Promise<IS2bBasicProduct | null> {
    const { data } = await this.request<{ data?: IS2bBasicProduct[] }>({
      method: 'GET',
      url: 'basicProduct',
      params: { page: 1, per_page: 5, code },
    });
    const found = (data.data ?? []).find((item) => item.code?.toUpperCase() === code.toUpperCase());

    return found ? this.getBasicProduct(found.id) : null;
  }

  async getFirstStoreId(): Promise<number> {
    const { data } = await this.request<{ data?: Array<{ id: number; platform?: number }> }>({
      method: 'GET',
      url: 'store',
      params: { page: 1, per_page: 100 },
    });
    const list = data.data ?? [];
    // Ưu tiên store nền tảng "Other" (99) — đơn đẩy từ HasaPrint không thuộc sàn nào.
    const store = list.find((item) => item.platform === S2B_PLATFORM_OTHER) ?? list[0];

    if (!store.id) {
      throw new BadRequestException('S2B account has no store — set S2B_STORE_ID');
    }

    return store.id;
  }

  async uploadMaterial(buffer: Buffer, name: string): Promise<{ id: number; imageUrl: string }> {
    const form = new FormData();

    // S2B chỉ nhận jpg/png — nhận dạng theo magic bytes (JPEG bắt đầu FF D8).
    const isJpeg = buffer[0] === 0xFF && buffer[1] === 0xD8;

    form.append('image', buffer, {
      filename: `${name}.${isJpeg ? 'jpg' : 'png'}`,
      contentType: isJpeg ? 'image/jpeg' : 'image/png',
    });
    form.append('name', name);

    const { data } = await this.request<{ id: number; image_url: string }>({
      method: 'POST',
      url: 'material/uploadMaterial',
      data: form,
      headers: form.getHeaders(),
      maxBodyLength: Number.POSITIVE_INFINITY,
      maxContentLength: Number.POSITIVE_INFINITY,
    });

    return { id: data.id, imageUrl: data.image_url };
  }

  // Dựng sản phẩm S2B có design từ phôi (basic product) — trả product_id dùng để lên đơn.
  async quickCreateProduct(params: {
    basicProductId: number;
    colorId: number;
    sizeId: number;
    name: string;
    views: Array<{ viewId: number; imageSrc: string }>;
  }): Promise<{ productId: number; raw: string }> {
    const { data, raw } = await this.request<{ product_id: number }>({
      method: 'POST',
      url: 'product/quickCreate',
      data: {
        color_id: params.colorId,
        size_id: params.sizeId,
        product_design: {
          basic_product_id: params.basicProductId,
          name: params.name,
          views: params.views.map((view) => ({
            view_id: view.viewId,
            objects: [{ type: 'image', image_src: view.imageSrc, design_type: this.config.designType }],
          })),
        },
      },
    });

    return { productId: data.product_id, raw };
  }

  async createOrder(body: Record<string, unknown>): Promise<{ id: number; raw: string }> {
    const { data, raw } = await this.request<{ id: number }>({ method: 'POST', url: 'order', data: body });

    return { id: data.id, raw };
  }

  async getOrder(id: number): Promise<IS2bOrderDetail> {
    const { data } = await this.request<IS2bOrderDetail>({ method: 'GET', url: `order/${id}` });

    return data;
  }

  async cancelOrder(id: number): Promise<void> {
    await this.request<unknown>({ method: 'DELETE', url: `order/${id}` });
  }

  async payOrders(ids: number[]): Promise<{ totalAmount: number; balance?: number; raw: string }> {
    const { data, raw } = await this.request<{ total_amount?: number | string; balance?: number | string }>({
      method: 'POST',
      url: 'orderPay',
      data: { ids },
    });

    return {
      totalAmount: Number(data.total_amount ?? 0),
      balance: data.balance === undefined ? undefined : Number(data.balance),
      raw,
    };
  }

  // Tải label (PDF) + tracking lên đơn S2B — chỉ được sau khi đơn đã thanh toán.
  async uploadLabel(id: number, pdf: Buffer, trackingNumber: string): Promise<string> {
    const form = new FormData();

    form.append('file', pdf, { filename: `${trackingNumber}.pdf`, contentType: 'application/pdf' });
    form.append('track_number', trackingNumber);

    const { raw } = await this.request<unknown>({
      method: 'POST',
      url: `order/${id}/logistics`,
      data: form,
      headers: form.getHeaders(),
      maxBodyLength: Number.POSITIVE_INFINITY,
    });

    return raw;
  }
}

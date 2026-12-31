import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import axios, { type AxiosRequestConfig } from 'axios';
import FormData from 'form-data';
import createHttpsProxyAgent from 'https-proxy-agent';
import { Logger } from 'winston';

// Token Nexus sống 3 ngày — làm mới sớm 1 giờ.
const TOKEN_TTL_MS = 3 * 24 * 3600 * 1000 - 3600 * 1000;

export const NEXUS_PLATFORM_OTHER = 99;

const UPLOAD_MATERIAL_URL = 'material/uploadMaterial';
const UPLOAD_TIMEOUT_MS = 45_000;
const UPLOAD_ATTEMPTS = 4;
const NETWORK_ERROR = /timeout|econnreset|etimedout|epipe|socket hang up/i;

const num = (value?: string) => (value && Number.isFinite(Number(value)) ? Number(value) : undefined);

export interface INexusConfig {
  baseUrl: string;
  appKey: string;
  appSecret: string;
  storeId?: number;
  logisticsId?: number;
  designType: number;
}

export interface INexusBasicProduct {
  id: number;
  code?: string;
  name?: string;
  en_name?: string;
  views?: Array<{ id: number; name?: string }>;
  colors?: Array<{ id: number; name?: string; en_name?: string }>;
  sizes?: Array<{ id: number; name?: string; en_name?: string }>;
  items?: Array<{ id: number; code?: string; color_id: number; size_id: number }>;
  desc?: string; // HTML mô tả phôi, có dòng «建议图片像素» = kích thước design khuyên dùng
  // Kích thước design khuyên dùng (px) tách từ desc; null khi phôi không ghi.
  designWidth?: number | null;
  designHeight?: number | null;
}

// «【 建议图片像素 】3114x2364px» trong mô tả phôi → { width, height }.
export function parseDesignPixels(desc?: string): { width: number; height: number } | null {
  const match = desc?.match(/建议图片像素\D{0,40}(\d{3,5})\s*[*Xx×]\s*(\d{3,5})/);

  return match ? { width: Number(match[1]), height: Number(match[2]) } : null;
}

export interface INexusOrderDetail {
  id: number;
  third_order_id?: string;
  status?: number;
  status_text?: string;
  pay_status?: number;
  total_amount?: number | string;
  order_logistics?: { logisticss_track_number?: string; oss_file_src?: string } | null;
}

// Lỗi nghiệp vụ Nexus (status != success) — giữ raw response để lưu đối chiếu.
export class NexusApiError extends Error {
  constructor(
    message: string,
    public readonly raw: string,
  ) {
    super(message);
  }
}

interface INexusEnvelope<T> {
  status?: string;
  msg?: string;
  data?: T;
}

// Client Open API Nexus (host ở env NEXUS_BASE_URL, production hoặc sandbox). Cấu hình qua env NEXUS_*; app_secret
// chỉ nằm trong env server, không lưu DB, không trả về FE.
@Injectable()
export class NexusApiService {
  constructor(@Inject('winston') private readonly logger: Logger) {}

  private token: { value: string; expiresAt: number; key: string } | null = null;

  // Proxy cho Open API (env NEXUS_PROXY_URL dạng host:port:user:pass); trống = gọi thẳng.
  // Riêng tải ảnh design luôn đi thẳng vì proxy tải lên rất chậm.
  private readonly proxyOptions = this.buildProxyOptions();

  private readonly basicProducts = new Map<number, { value: INexusBasicProduct; expiresAt: number }>();

  get config(): INexusConfig {
    return {
      baseUrl: (process.env.NEXUS_BASE_URL || '').replace(/\/+$/, ''),
      appKey: process.env.NEXUS_APP_KEY || '',
      appSecret: process.env.NEXUS_APP_SECRET || '',
      storeId: num(process.env.NEXUS_STORE_ID),
      logisticsId: num(process.env.NEXUS_LOGISTICS_ID),
      designType: num(process.env.NEXUS_DESIGN_TYPE) ?? 2,
    };
  }

  private buildProxyOptions(): AxiosRequestConfig {
    const value = process.env.NEXUS_PROXY_URL?.trim();

    if (!value) {
      return {};
    }

    const [host, port, user, pass] = value.split(':');

    if (!host || !port || !user || !pass) {
      this.logger.info({ message: '[Nexus] NEXUS_PROXY_URL must be host:port:user:pass — connecting directly' });

      return {};
    }

    const auth = `${encodeURIComponent(user)}:${encodeURIComponent(pass)}`;

    this.logger.info({ message: '[Nexus] Open API requests go through the proxy (design uploads go direct)' });

    return { httpsAgent: createHttpsProxyAgent(`http://${auth}@${host}:${port}`), proxy: false };
  }

  assertConfigured(): INexusConfig {
    const config = this.config;

    if (!config.appKey || !config.appSecret || !config.logisticsId) {
      throw new BadRequestException('Nexus is not configured (NEXUS_APP_KEY / NEXUS_APP_SECRET / NEXUS_LOGISTICS_ID)');
    }

    return config;
  }

  private async getToken(force = false): Promise<string> {
    const { baseUrl, appKey, appSecret } = this.assertConfigured();
    const key = `${baseUrl}|${appKey}`;

    if (!force && this.token && this.token.key === key && this.token.expiresAt > Date.now()) {
      return this.token.value;
    }

    const { data } = await axios.post<INexusEnvelope<{ token?: string }>>(
      `${baseUrl}/open/v1/accessToken`,
      { app_key: appKey, app_secret: appSecret },
      { timeout: 30_000, ...this.proxyOptions },
    );

    if (data.status !== 'success' || !data.data?.token) {
      throw new NexusApiError(`Nexus login failed: ${data.msg || 'no token'}`, JSON.stringify(data ?? {}).slice(0, 20_000));
    }

    this.token = { value: data.data.token, expiresAt: Date.now() + TOKEN_TTL_MS, key };

    return this.token.value;
  }

  // Gọi API có token; token bị từ chối (401 hoặc thông báo "Unauthenticated") thì lấy token mới và thử lại 1 lần.
  private async request<T>(config: AxiosRequestConfig, retried = false): Promise<{ data: T; raw: string }> {
    const token = await this.getToken(retried);

    try {
      const response = await axios.request<INexusEnvelope<T>>({
        timeout: 120_000,
        ...(config.url === UPLOAD_MATERIAL_URL ? {} : this.proxyOptions),
        ...config,
        url: `${this.config.baseUrl}/open/v1/${config.url}`,
        headers: { ...config.headers, Authorization: `Bearer ${token}` },
      });
      const body = response.data;
      const raw = JSON.stringify(body ?? {}).slice(0, 20_000);

      if (body.status !== 'success') {
        if (!retried && /unauthenticated/i.test(body.msg ?? '')) {
          return this.request<T>(config, true);
        }

        throw new NexusApiError(body.msg || 'Nexus request failed', raw);
      }

      return { data: body.data as T, raw };
    } catch (error) {
      if (!retried && axios.isAxiosError(error) && error.response?.status === 401) {
        return this.request<T>(config, true);
      }

      if (axios.isAxiosError(error)) {
        const raw = JSON.stringify(error.response?.data ?? error.message).slice(0, 20_000);
        const msg = (error.response?.data as INexusEnvelope<unknown> | undefined)?.msg || error.message;

        this.logger.info({ message: `[Nexus] ${config.method ?? 'GET'} ${config.url} failed: ${msg}` });

        throw new NexusApiError(msg, raw);
      }

      throw error;
    }
  }

  // Chi tiết phôi (views 1 = mặt trước, 2 = mặt sau) — cache 1 giờ.
  async getBasicProduct(id: number): Promise<INexusBasicProduct> {
    const cached = this.basicProducts.get(id);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const { data } = await this.request<INexusBasicProduct>({ method: 'GET', url: `basicProduct/${id}` });
    const pixels = parseDesignPixels(data.desc);

    data.designWidth = pixels?.width ?? null;
    data.designHeight = pixels?.height ?? null;

    this.basicProducts.set(id, { value: data, expiresAt: Date.now() + 3600 * 1000 });

    return data;
  }

  // Tra phôi đang bán theo mã (vd QU3DYE) — null khi không có hoặc đã gỡ (danh sách đã gỡ không lọc được theo mã).
  async findBasicProductByCode(code: string): Promise<INexusBasicProduct | null> {
    const { data } = await this.request<{ data?: INexusBasicProduct[] }>({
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
    const store = list.find((item) => item.platform === NEXUS_PLATFORM_OTHER) ?? list[0];

    if (!store.id) {
      throw new BadRequestException('Nexus account has no store — set NEXUS_STORE_ID');
    }

    return store.id;
  }

  // Tải lại khi treo hoặc rớt mạng: an toàn vì ảnh trùng trong kho material không tạo đơn.
  async uploadMaterial(buffer: Buffer, name: string, attempt = 1): Promise<{ id: number; imageUrl: string }> {
    try {
      return await this.sendMaterial(buffer, name);
    } catch (error) {
      if (attempt < UPLOAD_ATTEMPTS && error instanceof NexusApiError && NETWORK_ERROR.test(error.message)) {
        return this.uploadMaterial(buffer, name, attempt + 1);
      }

      throw error;
    }
  }

  private async sendMaterial(buffer: Buffer, name: string): Promise<{ id: number; imageUrl: string }> {
    const form = new FormData();

    // Nexus chỉ nhận jpg/png — nhận dạng theo magic bytes (JPEG bắt đầu FF D8).
    const isJpeg = buffer[0] === 0xFF && buffer[1] === 0xD8;

    form.append('image', buffer, {
      filename: `${name}.${isJpeg ? 'jpg' : 'png'}`,
      contentType: isJpeg ? 'image/jpeg' : 'image/png',
    });
    form.append('name', name);

    const { data } = await this.request<{ id: number; image_url: string }>({
      method: 'POST',
      url: UPLOAD_MATERIAL_URL,
      timeout: UPLOAD_TIMEOUT_MS,
      data: form,
      headers: form.getHeaders(),
      maxBodyLength: Number.POSITIVE_INFINITY,
      maxContentLength: Number.POSITIVE_INFINITY,
    });

    return { id: data.id, imageUrl: data.image_url };
  }

  // Dựng sản phẩm Nexus có design từ phôi (basic product) — trả product_id dùng để lên đơn.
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

  async getOrder(id: number): Promise<INexusOrderDetail> {
    const { data } = await this.request<INexusOrderDetail>({ method: 'GET', url: `order/${id}` });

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

  // Tải label (PDF) + tracking lên đơn Nexus — chỉ được sau khi đơn đã thanh toán.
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

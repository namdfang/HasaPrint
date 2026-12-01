import { Injectable } from '@nestjs/common';
import { RedisCacheService } from '../redis-cache/redis-cache.service';
import { SystemConfigRepository } from './system-config.repository';

// Danh sách productId khách CHƯA đăng nhập được thấy ở catalog. Rỗng/không set = khách thấy toàn bộ.
export const GUEST_VISIBLE_PRODUCTS_KEY = 'guest_visible_product_ids';

// PriceGroup áp giá cho khách CHƯA đăng nhập ở catalog (base + modifier override của group).
// Rỗng/không set = khách thấy giá base mặc định của variant.
export const GUEST_PRICE_GROUP_KEY = 'guest_price_group_id';

// Danh sách productId lọc thông báo Telegram khi đơn Paid (OrderService.payOrders). Rỗng/không set = thông báo
// mọi đơn (hành vi cũ). Có set thì CHỈ đơn chứa >=1 line item thuộc 1 trong các productId này mới được thông báo
// (và tổng Amount/Items/Quantity trong tin cũng chỉ tính trên các đơn khớp, không tính cả lô pay).
export const PAID_NOTIFY_PRODUCT_IDS_KEY = 'paid_notify_product_ids';

@Injectable()
export class SystemConfigService {
  private readonly CACHE_PREFIX = 'system_config:';

  constructor(
    private readonly systemConfigRepository: SystemConfigRepository,
    private readonly redisCacheService: RedisCacheService,
  ) {}

  async get<T>(key: string, defaultValue: T | null = null): Promise<T | null> {
    const cacheKey = `${this.CACHE_PREFIX}${key}`;
    const cachedValue = await this.redisCacheService.getKey(cacheKey);

    if (cachedValue !== null && cachedValue !== undefined) {
      try {
        return JSON.parse(cachedValue) as T;
      } catch {
        return cachedValue as unknown as T;
      }
    }

    const config = await this.systemConfigRepository.findOne({ key });
    const value = config ? (config.value as T) : defaultValue;

    if (value !== null) {
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
      await this.redisCacheService.setKey(cacheKey, stringValue, 3600);
    }

    return value;
  }

  async set(key: string, value: any, description?: string): Promise<void> {
    const cacheKey = `${this.CACHE_PREFIX}${key}`;

    const config = await this.systemConfigRepository.findOne({ key });

    if (config) {
      await this.systemConfigRepository.findOneAndUpdate({ key }, { $set: { value, description } });
    } else {
      await this.systemConfigRepository.create({ key, value, description });
    }

    const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
    await this.redisCacheService.setKey(cacheKey, stringValue, 3600);
  }
}

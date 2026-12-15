import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { OrderEntity, OrderSchema } from '../order/order.entity';
import { OrderModule } from '../order/order.module';
import { OrderRepository } from '../order/order.repository';
import { LineItemEntity, LineItemSchema } from '../order-item/order-item.entity';
import { LineItemRepository } from '../order-item/order-item.repository';
import { SupplierGroupEntity, SupplierGroupSchema } from '../supplier-catalog/supplier-catalog.entity';
import { SupplierGroupRepository } from '../supplier-catalog/supplier-catalog.repository';
import { UploadModule } from '../upload/upload.module';
import { NexusController } from './nexus.controller';
import { NexusService } from './nexus.service';
import { NexusApiService } from './nexus-api.service';
import { NexusImportService } from './nexus-import.service';
import { NexusOrderEntity, NexusOrderSchema } from './nexus-order.entity';
import { NexusOrderRepository } from './nexus-order.repository';
import { NexusOrderSyncJob } from './nexus-order-sync.job';
import { NexusProductCodeEntity, NexusProductCodeSchema } from './nexus-product-code.entity';
import { NexusProductCodeRepository } from './nexus-product-code.repository';

// Đẩy đơn ship-by-label sang nhà máy Nexus qua Open API + import đơn dán từ bảng tính (chỉ SuperAdmin).
// Map SKU qua skuMap của Supplier Catalog.
@Module({
  imports: [
    UploadModule,
    OrderModule,
    MongooseModule.forFeature([
      { name: NexusOrderEntity.name, schema: NexusOrderSchema },
      { name: NexusProductCodeEntity.name, schema: NexusProductCodeSchema },
      { name: OrderEntity.name, schema: OrderSchema },
      { name: LineItemEntity.name, schema: LineItemSchema },
      { name: SupplierGroupEntity.name, schema: SupplierGroupSchema },
    ]),
  ],
  controllers: [NexusController],
  providers: [
    NexusApiService,
    NexusService,
    NexusImportService,
    NexusOrderRepository,
    NexusProductCodeRepository,
    NexusOrderSyncJob,
    OrderRepository,
    LineItemRepository,
    SupplierGroupRepository,
  ],
})
export class NexusModule {}

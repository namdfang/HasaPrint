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
import { S2bController } from './s2b.controller';
import { S2bService } from './s2b.service';
import { S2bApiService } from './s2b-api.service';
import { S2bImportService } from './s2b-import.service';
import { S2bOrderEntity, S2bOrderSchema } from './s2b-order.entity';
import { S2bOrderRepository } from './s2b-order.repository';
import { S2bOrderSyncJob } from './s2b-order-sync.job';

// Đẩy đơn ship-by-label sang nhà máy S2B qua Open API + import đơn dán từ bảng tính (chỉ SuperAdmin).
// Map SKU qua skuMap của Supplier Catalog.
@Module({
  imports: [
    UploadModule,
    OrderModule,
    MongooseModule.forFeature([
      { name: S2bOrderEntity.name, schema: S2bOrderSchema },
      { name: OrderEntity.name, schema: OrderSchema },
      { name: LineItemEntity.name, schema: LineItemSchema },
      { name: SupplierGroupEntity.name, schema: SupplierGroupSchema },
    ]),
  ],
  controllers: [S2bController],
  providers: [
    S2bApiService,
    S2bService,
    S2bImportService,
    S2bOrderRepository,
    S2bOrderSyncJob,
    OrderRepository,
    LineItemRepository,
    SupplierGroupRepository,
  ],
})
export class S2bModule {}

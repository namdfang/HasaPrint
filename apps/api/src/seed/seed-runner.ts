import { NestFactory } from '@nestjs/core';
import type { MicroserviceOptions } from '@nestjs/microservices';
import { Transport } from '@nestjs/microservices';

import { SeederModule } from './seed.module';
import { SeederService } from './seed.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(SeederModule);
  const seeder = app.get(SeederService);

  await seeder.refreshOrderStatus();
  // await seeder.getDemoArtworks();

  // await seeder.updateOrderTotalQuantity();
  // await seeder.updateProviderPrice();
  // await seeder.updateRightTrackingNumber();
  // await seeder.updateDeliveredOrders();
  // await seeder.updateCompletedOrders();
  // await seeder.updateDropshipDeliveredOrders();
  // await seeder.updateProductVariantHash();
  await app.close();
}

export async function bootstrapMicroservice() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(SeederModule, {
    transport: Transport.RMQ,
    options: {
      urls: [process.env.RABBITMQ_URI!],
    },
  });

  await app.listen();
  console.info('Microservice is listening...');
}

void bootstrap();
// void bootstrapMicroservice();

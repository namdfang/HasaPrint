/* eslint-disable @typescript-eslint/no-explicit-any */
import { AmqpConnection, RabbitPayload, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Controller, Injectable } from '@nestjs/common';
import Bottleneck from 'bottleneck';

import { ApiConfigService } from '@/shared/services';

import { TransactionService } from './transaction.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function ProdRabbitSubscribe(options: any) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    // Only apply RabbitSubscribe decorator in production
    console.log('process.env.pm_id', process.env.pm_id);

    if (process.env.pm_id === '0' || !process.env.pm_id) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      return RabbitSubscribe(options)(target, propertyKey, descriptor);
    }

    return descriptor;
  };
}

@Injectable()
@Controller()
export class TransactionConsumer implements OnModuleInit, OnModuleDestroy {
  private limiter: Bottleneck;

  constructor(
    private readonly transactionService: TransactionService,
    private readonly configService: ApiConfigService,
    private readonly amqpConnection: AmqpConnection,
  ) {
    this.limiter = new Bottleneck({
      maxConcurrent: 1,
      minTime: 10_000,
      timeout: 60_000,
      id: 'transaction-process',
      datastore: 'ioredis',
      clearDatastore: true,
      clientOptions: {
        password: configService.redis.password,
        db: Number(configService.redis.db),
        host: configService.redis.host,
        port: Number(configService.redis.port),
        retryStrategy: (times: number) => Math.min(times * 50, 2000),
        reconnectOnError: (err: Error) => {
          const targetError = 'READONLY';

          return Boolean(err.message.includes(targetError));
        },
      },
    });

    // Tạo DLX và DLQ khi khởi tạo consumer
    void this.setupDLQ();
  }

  onModuleInit() {
    // Optional: Handle any initialization logic if needed
  }

  onModuleDestroy() {
    // Gracefully shut down Bottleneck when the module is destroyed
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    this.limiter.stop();
  }

  private async setupDLQ() {
    try {
      const channel = this.amqpConnection.channel;
      const dlExchange = process.env.RABBITMQ_MAIN_EXCHANGE;
      const dlq = process.env.RABBITMQ_MAIN_EXCHANGE + '.transaction.process.dlq';

      // These operations are idempotent - if they exist with the same settings, no error occurs
      await channel.assertQueue(dlq, { durable: true });
      await channel.bindQueue(dlq, dlExchange, dlq);

      console.log('Dead letter exchange and queue setup completed successfully');
    } catch (error) {
      console.error('Error setting up DLQ:', error);
      // We don't want to crash the application if DLQ setup fails
      // The system can still function, but dead letters might not be properly handled
    }
  }

  @ProdRabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.transaction.process',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.transaction.process',
    queueOptions: {
      durable: true,
      deadLetterExchange: process.env.RABBITMQ_MAIN_EXCHANGE,
      deadLetterRoutingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.transaction.process.dlq',
      messageTtl: 86_400_000,
    },
    errorHandler: async (channel: any, msg: any, error: any) => {
      console.error('RabbitMQ message processing error:', error);
      await channel.nack(msg, false, true);
    },
  })
  async handleProcessTransaction(
    @RabbitPayload() data: { transactionId: string; userId: string; createdAt: Date },
  ): Promise<void> {
    const { transactionId, userId, createdAt } = data;

    console.log('handleProcessTransaction', data);

    try {
      const now = new Date();
      const transactionAge = now.getTime() - new Date(createdAt).getTime();

      if (transactionAge > 86_400_000) {
        console.log(`Transaction ${transactionId} is older than 1 day, moving to DLQ`);

        throw new Error('Transaction expired');
      }

      console.log(`Scheduling transaction ${transactionId} for processing`);

      await this.limiter.schedule(async () => {
        console.log(`Limiter started processing transaction ${transactionId}`);

        try {
          console.log('Processing transaction', transactionId);
          await this.transactionService.processPaymentLink(userId, transactionId);
          console.log(`Successfully processed transaction ${transactionId}`);
        } catch (error) {
          console.log(`Caught error in limiter for transaction ${transactionId}:`, error);

          if (error instanceof Error && error.message === 'Payment not completed') {
            console.log(`Requeuing transaction ${transactionId} with delay`);
            await this.amqpConnection.publish(
              process.env.RABBITMQ_MAIN_EXCHANGE!,
              process.env.RABBITMQ_MAIN_EXCHANGE + '.transaction.process',
              {
                transactionId,
                userId,
                createdAt,
              },
            );
            console.log(`Successfully requeued transaction ${transactionId}`);
          } else {
            console.error(`Error processing transaction ${transactionId}:`, error);

            throw error;
          }
        }

        console.log(`Limiter finished processing transaction ${transactionId}`);

        return true;
      });

      console.log(`Limiter scheduling completed for transaction ${transactionId}`);
    } catch (error) {
      console.error(`Failed to process transaction ${transactionId}:`, error);

      throw error;
    }
  }
}

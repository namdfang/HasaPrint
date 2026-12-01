/* eslint-disable quote-props */
import { AmqpConnection, RabbitPayload, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { Controller } from '@nestjs/common';
import type { Webhook } from 'shared';
import { Status, WebhookTopic } from 'shared';

import { UserService } from '../user/user.service';
import { WebhookRepository } from '../webhooks/webhook.repository';
import { OrderRepository } from './order.repository';

@Controller()
export class OrderConsumer {
  constructor(
    private readonly userService: UserService,
    private readonly orderRepository: OrderRepository,
    private readonly webhookRepository: WebhookRepository,
    private readonly amqpConnection: AmqpConnection,
  ) {}

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.order.updated',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.order',
  })
  async onOrderUpdated(@RabbitPayload() data: { orderId: string; retry?: number }): Promise<void> {
    const { orderId } = data;

    const order = await this.orderRepository.findOneById(orderId);

    if (!order) {
      return;
    }

    // Partner API test orders never trigger downstream side effects
    if ((order as any).partnerEnv === 'test') {
      return;
    }

    const webhooks = await this.webhookRepository.findAll({
      userId: order.userId,
      topic: WebhookTopic.OrderProcessing,
      status: Status.Active,
    });

    if (webhooks.length > 0) {
      await Promise.all(
        webhooks.map((webhook: Webhook) =>
          this.amqpConnection.publish(
            process.env.RABBITMQ_MAIN_EXCHANGE!,
            process.env.RABBITMQ_MAIN_EXCHANGE + '.webhook.request',
            {
              url: webhook.url,
              topic: webhook.topic,
              data: order,
              retry: 0,
            },
          ),
        ),
      );
    }
  }
}

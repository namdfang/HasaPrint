/* eslint-disable quote-props */
import { AmqpConnection, RabbitPayload, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { Controller } from '@nestjs/common';
import axios from 'axios';

@Controller()
export class WebhookConsumer {
  constructor(private readonly amqpConnection: AmqpConnection) {}

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.webhook.request',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.webhook',
  })
  async onWebhookRequest(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    @RabbitPayload() data: { url: string; topic: string; data: any; retry?: number },
  ): Promise<void> {
    const { url, topic, data: dataSend, retry } = data;

    try {
      await axios({
        method: 'post',
        url,
        data: {
          topic,
          data: dataSend,
        },
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 5000,
      });
    } catch (error) {
      console.log('\u001B[36m 🚀 INFO: 🔥 onOrderUpdated 🔥 error 👇\n \u001B[0m', error);

      if (retry! < 3) {
        await this.amqpConnection.publish(
          process.env.RABBITMQ_MAIN_EXCHANGE!,
          process.env.RABBITMQ_MAIN_EXCHANGE + '.webhook.request',
          {
            ...data,
            retry: retry! + 1,
          },
          {
            headers: {
              'x-delay': 5000,
            },
          },
        );
      } else {
        console.error('Max retries exceeded, skipping webhook call to', url);
      }
    }
  }
}

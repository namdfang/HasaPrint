import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { MailerModule } from '@nestjs-modules/mailer';

import { ApiConfigService } from '../../shared/services';
import { MailConsumer } from './mail.consumer';
import { MailController } from './mail.controller';
import { MailService } from './mail.service';
import { MailHistoryEntity, MailHistorySchema } from './mail-history.entity';
import { MailHistoryRepository } from './mail-history.repository';
import { MailTemplateEntity, MailTemplateSchema } from './mail-template.entity';
import { MailTemplateRepository } from './mail-template.repository';

@Module({
  imports: [
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ApiConfigService],
      useFactory: (apiConfigService: ApiConfigService) => {
        const { host, port, username, password, from } = apiConfigService.smtp;
        // 465/2465 = SSL ngay từ đầu (secure); 587/2587/25 = STARTTLS bắt buộc (requireTLS)
        const implicitTls = [465, 2465].includes(Number(port));

        return {
          transport: {
            host,
            port: Number(port),
            secure: implicitTls,
            requireTLS: !implicitTls,
            auth: { user: username, pass: password },
            tls: { rejectUnauthorized: false },
            connectionTimeout: 15_000,
            greetingTimeout: 15_000,
          },
          defaults: { from },
        };
      },
    }),
    MongooseModule.forFeature([
      {
        name: MailTemplateEntity.name,
        schema: MailTemplateSchema,
      },
    ]),
    MongooseModule.forFeature([
      {
        name: MailHistoryEntity.name,
        schema: MailHistorySchema,
      },
    ]),
  ],
  controllers: [MailController],
  providers: [MailService, MailConsumer, MailTemplateRepository, MailHistoryRepository],
  exports: [MailService],
})
export class MailModule {}

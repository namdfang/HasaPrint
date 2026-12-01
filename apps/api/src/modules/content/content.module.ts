import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ContentEntity, ContentSchema } from './content.entity';
import { ContentRepository } from './content.repository';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: ContentEntity.name,
        schema: ContentSchema,
      },
    ]),
  ],
  providers: [ContentRepository],
})
export class ContentModule {}

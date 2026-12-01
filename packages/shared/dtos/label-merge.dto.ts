import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { BaseEntityZod, IDZod, ResZod } from '..';
import { LabelMergeStatus } from '../constants/label-merge';

export const LabelMergeZod = BaseEntityZod.extend({
  userId: z.string(),
  orderIds: z.string().array(),
  totalOrders: z.number(),
  mergedCount: z.number().optional(),
  skippedOrders: z.string().array().optional(),
  status: z.nativeEnum(LabelMergeStatus),
  url: z.string().optional(),
  fileKey: z.string().optional(),
  error: z.string().optional(),
  durationMs: z.number().optional(),
  expiresAt: z.string().optional(),
});
export class LabelMerge extends createZodDto(extendApi(LabelMergeZod)) {}

export const CreateLabelMergeZod = z.object({
  orderIds: IDZod.array().min(1).max(1000),
});
export class CreateLabelMergeDto extends createZodDto(extendApi(CreateLabelMergeZod)) {}

export const CreateLabelMergeResZod = ResZod.extend({
  data: LabelMergeZod,
});
export class CreateLabelMergeResDto extends createZodDto(extendApi(CreateLabelMergeResZod)) {}

export const GetLabelMergesResZod = ResZod.extend({
  data: LabelMergeZod.array(),
  total: z.number(),
});
export class GetLabelMergesResDto extends createZodDto(extendApi(GetLabelMergesResZod)) {}

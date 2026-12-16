import { createZodDto } from '@anatine/zod-nestjs';
import { extendApi } from '@anatine/zod-openapi';
import { z } from 'zod';

import { BaseEntityZod, PageQueryZod, PageResZod, ResZod } from '@shared/types';
import { IDZod, NameZod, PriceZod } from '@shared/constants';
import { Status } from '@shared/enums';
import { getObjectValues } from '..';
import { PriceModifierZod, ShippingModifierZod } from './product.dto';

// ─── Price Group ───

export const PriceGroupZod = BaseEntityZod.extend({
  name: NameZod,
  code: z.string().trim().toUpperCase(),
  description: z.string().trim().optional(),
  status: z.enum(getObjectValues(Status)).default(Status.Active),
});
export type PriceGroup = z.infer<typeof PriceGroupZod>;

export const CreatePriceGroupZod = z.object({
  name: PriceGroupZod.shape.name,
  code: PriceGroupZod.shape.code,
  description: PriceGroupZod.shape.description,
});
export class CreatePriceGroupDto extends createZodDto(extendApi(CreatePriceGroupZod)) {}

export const CreatePriceGroupResZod = ResZod.extend({
  data: PriceGroupZod,
});
export class CreatePriceGroupResDto extends createZodDto(extendApi(CreatePriceGroupResZod)) {}

export const UpdatePriceGroupZod = CreatePriceGroupZod.partial();
export class UpdatePriceGroupDto extends createZodDto(extendApi(UpdatePriceGroupZod)) {}

export const UpdatePriceGroupResZod = ResZod.extend({
  data: PriceGroupZod,
});
export class UpdatePriceGroupResDto extends createZodDto(extendApi(UpdatePriceGroupResZod)) {}

export const GetPriceGroupsZod = PageQueryZod;
export class GetPriceGroupsDto extends createZodDto(extendApi(GetPriceGroupsZod)) {}

export const GetPriceGroupsResZod = PageResZod.extend({
  data: PriceGroupZod.array(),
});
export class GetPriceGroupsResDto extends createZodDto(extendApi(GetPriceGroupsResZod)) {}

export const DeletePriceGroupResZod = ResZod.extend({
  data: PriceGroupZod.nullable(),
});
export class DeletePriceGroupResDto extends createZodDto(extendApi(DeletePriceGroupResZod)) {}

// ─── Price Group Item ───

export const PriceGroupItemZod = BaseEntityZod.extend({
  priceGroupId: IDZod,
  variantId: IDZod,
  productId: IDZod,
  providerId: IDZod.optional(),
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
});
export type PriceGroupItem = z.infer<typeof PriceGroupItemZod>;

export const UpsertPriceGroupItemZod = z.object({
  variantId: IDZod,
  productId: IDZod,
  providerId: IDZod.optional(),
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
});
export type UpsertPriceGroupItem = z.infer<typeof UpsertPriceGroupItemZod>;

export const BulkUpsertPriceGroupItemsZod = z.object({
  items: UpsertPriceGroupItemZod.array().min(1).max(500),
});
export class BulkUpsertPriceGroupItemsDto extends createZodDto(extendApi(BulkUpsertPriceGroupItemsZod)) {}

export const GetPriceGroupItemsZod = PageQueryZod.extend({
  productId: IDZod.optional(),
});
export class GetPriceGroupItemsDto extends createZodDto(extendApi(GetPriceGroupItemsZod)) {}

export const GetPriceGroupItemsResZod = PageResZod.extend({
  data: PriceGroupItemZod.array(),
});
export class GetPriceGroupItemsResDto extends createZodDto(extendApi(GetPriceGroupItemsResZod)) {}

// ─── Customer Price Override ───

export const CustomerPriceZod = BaseEntityZod.extend({
  userId: IDZod,
  variantId: IDZod,
  productId: IDZod,
  providerId: IDZod.optional(),
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
  note: z.string().trim().optional(),
});
export type CustomerPrice = z.infer<typeof CustomerPriceZod>;

export const UpsertCustomerPriceZod = z.object({
  userId: IDZod,
  variantId: IDZod,
  productId: IDZod,
  providerId: IDZod.optional(),
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
  note: z.string().trim().optional(),
});
export class UpsertCustomerPriceDto extends createZodDto(extendApi(UpsertCustomerPriceZod)) {}

export const BulkUpsertCustomerPricesZod = z.object({
  items: UpsertCustomerPriceZod.array().min(1).max(500),
});
export class BulkUpsertCustomerPricesDto extends createZodDto(extendApi(BulkUpsertCustomerPricesZod)) {}

export const GetCustomerPricesZod = PageQueryZod.extend({
  userId: IDZod.optional(),
  productId: IDZod.optional(),
});
export class GetCustomerPricesDto extends createZodDto(extendApi(GetCustomerPricesZod)) {}

export const GetCustomerPricesResZod = PageResZod.extend({
  data: CustomerPriceZod.array(),
});
export class GetCustomerPricesResDto extends createZodDto(extendApi(GetCustomerPricesResZod)) {}

export const DeleteCustomerPriceResZod = ResZod.extend({
  data: CustomerPriceZod.nullable(),
});
export class DeleteCustomerPriceResDto extends createZodDto(extendApi(DeleteCustomerPriceResZod)) {}

export const BulkDeleteCustomerPricesZod = z.object({
  ids: z.array(IDZod).min(1).max(500),
});
export class BulkDeleteCustomerPricesDto extends createZodDto(extendApi(BulkDeleteCustomerPricesZod)) {}

export const BulkDeleteCustomerPricesResZod = ResZod.extend({
  data: z.object({ count: z.number() }),
});
export class BulkDeleteCustomerPricesResDto extends createZodDto(extendApi(BulkDeleteCustomerPricesResZod)) {}

// ─── Modifier Price Override (per owner × product) ───
// Override giá modifier (Print Side / Print Type delta, Customer/Factory Label phí) theo từng
// user (scope 'customer') hoặc từng price group (scope 'group'). Modifier là cấp product nên
// override lưu theo (scope, ownerId, productId). Chỉ chứa các name được override; name không có
// thì fallback về Product.modifiers mặc định.

export const ModifierScopeZod = z.enum(['customer', 'group']);
export type ModifierScope = z.infer<typeof ModifierScopeZod>;

export const ModifierOverrideZod = z.object({
  printSide: z.array(PriceModifierZod).optional(),
  printType: z.array(PriceModifierZod).optional(),
  shippingMethod: z.array(ShippingModifierZod).optional(),
});
export type ModifierOverride = z.infer<typeof ModifierOverrideZod>;

export const ModifierPriceZod = BaseEntityZod.extend({
  scope: ModifierScopeZod,
  ownerId: IDZod,
  productId: IDZod,
  modifiers: ModifierOverrideZod,
});
export type ModifierPrice = z.infer<typeof ModifierPriceZod>;

export const UpsertModifierPriceZod = z.object({
  scope: ModifierScopeZod,
  ownerId: IDZod,
  productId: IDZod,
  modifiers: ModifierOverrideZod,
});
export class UpsertModifierPriceDto extends createZodDto(extendApi(UpsertModifierPriceZod)) {}

export const BulkUpsertModifierPricesZod = z.object({
  items: UpsertModifierPriceZod.array().min(1).max(500),
});
export class BulkUpsertModifierPricesDto extends createZodDto(extendApi(BulkUpsertModifierPricesZod)) {}

export const GetModifierPricesZod = PageQueryZod.extend({
  scope: ModifierScopeZod.optional(),
  ownerId: IDZod.optional(),
  productId: IDZod.optional(),
});
export class GetModifierPricesDto extends createZodDto(extendApi(GetModifierPricesZod)) {}

export const GetModifierPricesResZod = PageResZod.extend({
  data: ModifierPriceZod.array(),
});
export class GetModifierPricesResDto extends createZodDto(extendApi(GetModifierPricesResZod)) {}

export const DeleteModifierPriceResZod = ResZod.extend({
  data: ModifierPriceZod.nullable(),
});
export class DeleteModifierPriceResDto extends createZodDto(extendApi(DeleteModifierPriceResZod)) {}

// ─── User-Group Assignment ───

export const AssignUserGroupsZod = z.object({
  groupIds: z.array(IDZod),
});
export class AssignUserGroupsDto extends createZodDto(extendApi(AssignUserGroupsZod)) {}

// ─── Price Resolution ───

export const ResolvePricesZod = z.object({
  variantIds: z.array(IDZod).min(1).max(100),
  userId: IDZod.optional(),
});
export class ResolvePricesDto extends createZodDto(extendApi(ResolvePricesZod)) {}

export const ResolvedPriceZod = z.object({
  variantId: IDZod,
  price: PriceZod,
  shippingFee: PriceZod.optional(),
  extraItemFee: PriceZod.optional(),
  source: z.enum(['customer_override', 'price_group', 'default']),
});
export type ResolvedPrice = z.infer<typeof ResolvedPriceZod>;

export const ResolvePricesResZod = ResZod.extend({
  data: ResolvedPriceZod.array(),
});
export class ResolvePricesResDto extends createZodDto(extendApi(ResolvePricesResZod)) {}

export const ResolveModifiersZod = z.object({
  productIds: z.array(IDZod).min(1).max(100),
  userId: IDZod.optional(),
});
export class ResolveModifiersDto extends createZodDto(extendApi(ResolveModifiersZod)) {}

// Resolve khoảng giá (min–max qua các variant) của product theo user — cho list catalog.
// Chỉ trả các product có override (customer/group); product không có → FE giữ min/max mặc định.
export const ResolvePriceRangesZod = z.object({
  productIds: z.array(IDZod).min(1).max(100),
  userId: IDZod.optional(),
});
export class ResolvePriceRangesDto extends createZodDto(extendApi(ResolvePriceRangesZod)) {}

export const ResolvedPriceRangeZod = z.object({
  productId: IDZod,
  minPrice: PriceZod,
  maxPrice: PriceZod,
});
export type ResolvedPriceRange = z.infer<typeof ResolvedPriceRangeZod>;

export const ResolvePriceRangesResZod = ResZod.extend({
  data: ResolvedPriceRangeZod.array(),
});
export class ResolvePriceRangesResDto extends createZodDto(extendApi(ResolvePriceRangesResZod)) {}

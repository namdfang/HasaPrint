import type { SetRequired } from 'type-fest';

import type { OrderDocument } from '@/modules/order/order.entity';

export type FulfillableOrder = SetRequired<OrderDocument, 'shippingAddress'>;

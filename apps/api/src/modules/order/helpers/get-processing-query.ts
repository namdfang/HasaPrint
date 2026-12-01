/* eslint-disable quote-props */
import type { FilterQuery } from 'mongoose';
import { OrderStatus } from 'shared';

import type { ProviderDocument } from '@/modules/provider/provider.entity';

import type { OrderEntity } from '../order.entity';

export const getProcessingQuery = (chinaProviders: ProviderDocument[], providerId?: string) => {
  let query: FilterQuery<OrderEntity> = {
    status: OrderStatus.Processing,
  };

  const chinaProviderIds = chinaProviders.map((provider) => provider._id);

  if (providerId) {
    const isChina = chinaProviders.map((provider) => provider._id).includes(providerId);

    if (isChina) {
      query.providerId = providerId;

      query['tracking.trackingNumber'] = {
        $exists: true,
      };
    }
  } else {
    query = {
      ...query,
      $or: [
        {
          providerId: {
            $in: chinaProviderIds,
          },
          'tracking.trackingNumber': {
            $exists: true,
          },
        },
        {
          providerId: {
            $nin: chinaProviderIds,
          },
        },
      ],
    };
  }

  console.log('🚀 ~ getProcessingQuery ~ query:', JSON.stringify(query));

  return query;
};

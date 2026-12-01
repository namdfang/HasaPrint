/* eslint-disable quote-props */
import type { FilterQuery } from 'mongoose';
import { OrderStatus } from 'shared';

import type { ProviderDocument } from '@/modules/provider/provider.entity';

import type { OrderEntity } from '../order.entity';

export const getTrackingMissingQuery = (chinaProviders: ProviderDocument[], providerId?: string) => {
  let query: FilterQuery<OrderEntity> = {
    status: {
      $in: [OrderStatus.Processing],
    },
    'tracking.trackingNumber': {
      $exists: false,
    },
  };

  const chinaProviderIds = chinaProviders.map((provider) => provider._id);

  if (providerId) {
    const isChina = providerId ? chinaProviders.map((provider) => provider._id).includes(providerId) : false;

    if (isChina) {
      query.providerId = providerId;

      return query;
    }
  } else {
    query = {
      ...query,
      providerId: {
        $in: chinaProviderIds,
      },
    };

    return query;
  }
};

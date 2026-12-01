/* eslint-disable unicorn/prefer-at */
/* eslint-disable quote-props */
/* eslint-disable no-unsafe-optional-chaining */
/* eslint-disable sonarjs/cognitive-complexity */
/* eslint-disable no-await-in-loop */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable radix */
/* eslint-disable @typescript-eslint/require-await */
import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import crypto from 'crypto';
import { csvFormat, csvParse, tsvFormat, tsvParse } from 'd3-dsv';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import fs from 'fs';
import mongoose, { Model } from 'mongoose';
import { DropshipOrderStatus, OrderStatus, ProviderType, Status, TrackingStatus } from 'shared';

import { DropShipOrderRepository } from '@/modules/dropship-order/dropship-order.repository';
import { type OrderDocument, OrderEntity } from '@/modules/order/order.entity';
import { OrderRepository } from '@/modules/order/order.repository';
import { OrderService } from '@/modules/order/order.service';
import { ProductRepository } from '@/modules/product/product.repository';
import { ProductVariantRepository } from '@/modules/product-variant/product-variant.repository';
import type { ProductWeightDocument } from '@/modules/product-weight/product-weight.entity';
import { ProductWeightEntity } from '@/modules/product-weight/product-weight.entity';
import { ProductWeightRepository } from '@/modules/product-weight/product-weight.repository';
import { ProviderRepository } from '@/modules/provider/provider.repository';
import { ApiConfigService } from '@/shared/services';

dayjs.extend(customParseFormat);

@Injectable()
export class SeederService {
  constructor(
    private readonly configService: ApiConfigService,

    @InjectConnection() private readonly connection: mongoose.Connection,

    private readonly productVariantRepository: ProductVariantRepository,

    private readonly productRepository: ProductRepository,

    private readonly providerRepository: ProviderRepository,

    private readonly orderService: OrderService,

    private readonly orderRepository: OrderRepository,

    private readonly productWeightRepository: ProductWeightRepository,

    private readonly dropshipOrderRepository: DropShipOrderRepository,

    @InjectModel(ProductWeightEntity.name)
    private productWeightModel: Model<ProductWeightDocument>,

    @InjectModel(OrderEntity.name) private readonly orderModel: Model<OrderDocument>,
  ) {}

  async test() {
    return;
    console.log('test');

    const content = fs.readFileSync('./data/formatted-price-data.csv', 'utf8');
    const rows = csvParse(content);

    console.log('🚀 ~ SeederService ~ test ~ rows:', rows[0]);

    const productVariantIds = rows.map((row) => row.variantId);

    const existingProductVariants = await this.productVariantRepository.findAll({
      code: {
        $in: productVariantIds,
      },
    });

    for (const row of rows) {
      const existingProductVariant = existingProductVariants.find((pv) => pv.code === row.variantId);

      if (existingProductVariant) {
        console.log(`Product variant ${row.variantId} already exists`, Number(row['price ']));

        await this.productVariantRepository.updateOne(
          {
            code: row.variantId,
          },
          {
            $set: {
              price: Number(row['price ']),
              temp412: true,
            },
          },
        );
      } else {
        console.log(`Product variant ${row.variantId} does not exist`);

        row.notExist = 'true';
      }
    }

    fs.writeFileSync('./data/result.tsv', tsvFormat(rows));
  }

  async refreshOrderStatus() {
    await this.orderService.refreshProviderOrderStatus();
  }

  async updateOrderTotalQuantity() {
    return;

    let lastCreatedAt = new Date('2024-01-01');
    let totalMatchedCount = 0;

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition, no-constant-condition, sonarjs/no-one-iteration-loop
    while (true) {
      const data = await this.orderRepository.raw<{
        data: Array<{ _id: string; totalQuantity: number }>;
        lastDoc: Array<{ createdAt: Date }>;
      }>([
        {
          $match: {
            deletedAt: {
              $exists: false,
            },
            quantity: {
              $exists: false,
            },
          },
        },
        {
          $sort: {
            createdAt: 1,
          },
        },
        {
          $match: {
            createdAt: {
              $gt: lastCreatedAt,
            },
          },
        },
        {
          $limit: 500,
        },
        {
          $lookup: {
            from: 'lineItems',
            localField: 'lineItemIds',
            foreignField: '_id',
            as: 'lineItems',
            pipeline: [
              {
                $project: {
                  quantity: 1,
                },
              },
            ],
          },
        },
        {
          $unwind: '$lineItems',
        },
        {
          $facet: {
            data: [
              {
                $group: {
                  _id: '$code',
                  totalQuantity: { $sum: '$lineItems.quantity' },
                },
              },
            ],
            lastDoc: [
              {
                $sort: { createdAt: -1 },
              },
              {
                $limit: 1,
              },
              {
                $project: {
                  createdAt: 1,
                },
              },
            ],
          },
        },
      ]);

      if (data[0].data.length === 0) {
        break;
      }

      // console.log(data[0].data);
      console.log(data[0].data.length);

      lastCreatedAt = data[data.length - 1].lastDoc[0].createdAt;
      console.log('🚀 ~ SeederService ~ updateOrderTotalQuantity ~ lastCreatedAt:', lastCreatedAt);

      const bulkOps = data[0].data.map((item) => ({
        updateOne: {
          filter: { code: item._id },
          update: { $set: { quantity: item.totalQuantity } },
        },
      }));

      const result = await this.orderModel.bulkWrite(bulkOps, {
        ordered: false,
      });

      totalMatchedCount += result.matchedCount;

      if (result.matchedCount !== data[0].data.length) {
        console.log('🚀 ~ SeederService ~ updateOrderTotalQuantity ~ error');
        break;
      }

      console.log(totalMatchedCount, result.matchedCount, result.modifiedCount);
    }

    console.log('Done', totalMatchedCount);
  }

  async updateRightStatus() {
    const result = await this.orderRepository.updateMany(
      {
        externalId: {
          $in: ['576796796915979204-1'],
        },
      },
      {
        $set: { shipmentReceivedDate: new Date('2024-12-04T00:00:00.000+07:00') },
      },
    );
  }

  async updateProviderPrice() {
    const chinaProviders = await this.connection
      .collection('providers')
      .find({
        country: 'China',
      })
      .toArray();

    const startDate = dayjs().startOf('month').toDate();
    const endDate = dayjs().endOf('month').toDate();
    console.log('🚀 ~ SeederService ~ updateProviderPrice ~ startDate:', startDate);

    const lineItems = await this.connection
      .collection('lineItems')
      .aggregate([
        {
          $match: {
            createdAt: {
              $gte: startDate,
              $lt: endDate,
            },
            providerCode: {
              $in: chinaProviders.map((p) => p.code),
            },
            providerPrice: {
              $exists: false,
            },
          },
        },
        {
          $project: {
            variantCode: 1,
          },
        },
        {
          $group: {
            _id: '$variantCode',
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    console.log(lineItems, lineItems.length);

    // return;

    const variants = await this.connection
      .collection('productVariants')
      .find(
        {
          code: {
            $in: lineItems.map((item) => item._id),
          },
        },
        {
          projection: {
            providerPrice: 1,
            code: 1,
          },
        },
      )
      .toArray();

    console.log(variants.length);

    for (const variant of variants) {
      const result = await this.connection.collection('lineItems').updateMany(
        {
          createdAt: {
            $gte: startDate,
            $lt: endDate,
          },
          variantCode: variant.code,
          providerCode: {
            $in: chinaProviders.map((p) => p.code),
          },
          providerPrice: {
            $exists: false,
          },
        },
        {
          $set: { providerPrice: variant.providerPrice },
        },
      );

      console.log(variant.code, variant.providerPrice, result.matchedCount, result.modifiedCount);
    }

    console.log('Done');
  }

  async updateRightTrackingNumber() {
    const csvText = `Order ID	Provider	Tracking Number	Deli
576810743666676650	Flashship	9274 8903 5982 0822 2169 62	27/12/2024`;

    const rows = tsvParse(csvText);

    console.log(rows[0], rows.length);

    for (const row of rows) {
      const result = await this.orderRepository.updateOne(
        { externalId: row['Order ID'] },
        {
          $set: {
            'tracking.trackingNumber': row['Tracking Number'].replaceAll(' ', ''),
            lastFetchedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
          },
          $unset: {
            trackingNumber: 1,
          },
        },
      );

      console.log(row['Order ID'], row['Tracking Number'], result.matchedCount, result.modifiedCount);
    }

    console.log('Done');
  }

  async updateDeliveredOrders() {
    const adminUser = await this.connection.db.collection('users').findOne({ email: 'admin@hasaprint.com' });

    if (!adminUser) {
      throw new Error('Admin user not found');
    }

    const csvText = `Order ID	Provider	Tracking Number	Deli
576763428646916928	Flashship	9400109106029801286101	4/11/2025`;

    const rows = tsvParse(csvText);

    console.log(rows[0], rows.length);

    for (const row of rows) {
      const deliveredDate = dayjs(row.Deli, 'D/M/YYYY').toDate();
      console.log('🚀 ~ SeederService ~ updateDeliveredOrders ~ deliveredDate:', deliveredDate);
      const result = await this.orderRepository.updateOne(
        {
          externalId: row['Order ID'],
          status: {
            $in: [OrderStatus.InProduction, OrderStatus.TrackingHold],
          },
        },
        {
          $set: {
            'tracking.trackingNumber': row['Tracking Number'].replaceAll(' ', ''),
            lastFetchedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
            deliveredDate,
          },
          status: OrderStatus.Delivered,
          trackingStatus: TrackingStatus.Delivered,
          $push: {
            logs: {
              status: OrderStatus.Delivered,
              date: deliveredDate,
              message: `Delivered at ${deliveredDate.toLocaleDateString('vi-VN')}`,
              statusChanged: true,
              updatedById: adminUser._id,
            },
          },
        },
      );

      console.log(row['Order ID'], row['Tracking Number'], result.matchedCount, result.modifiedCount);
    }

    console.log('Done');
  }

  async seedProductWeight() {
    const content = fs.readFileSync('./src/data/productWeight.json', 'utf8');
    const productWeights = JSON.parse(content);

    const result = [];

    for (const [productId, productData] of Object.entries(productWeights)) {
      const data = productData as {
        name: string;
        url: string;
        variations: any[];
        properties: {
          weight: number;
        };
      };

      result.push({
        productId,
        productName: data.name,
        productUrl: data.url,
        variants: data.variations,
        data: data.properties,
      });
    }

    await Promise.all(
      result.map(async (row) => {
        try {
          const product = await this.productWeightModel.findOne({ productId: row.productId });

          if (product?._id) {
            return await this.productWeightModel.updateOne(
              { _id: product._id },
              {
                $set: {
                  productName: row.productName,
                  productUrl: row.productUrl,
                  variants: row.variants,
                  properties: row.data,
                },
              },
            );
          }

          return await this.productWeightModel.create({
            productId: row.productId,
            productName: row.productName,
            productUrl: row.productUrl,
            variants: row.variants,
            properties: row.data,
          });
        } catch (error) {
          console.error('Error when create product weight', error);
        }
      }),
    );

    await this.productWeightRepository.createMany(result);
  }

  async updateCompletedOrders() {
    const adminUser = await this.connection.db.collection('users').findOne({ email: 'admin@hasaprint.com' });

    if (!adminUser) {
      throw new Error('Admin user not found');
    }

    const csvText = `Order ID	Provider	Tracking Number
576816337312714755	CustomCat	9261290278835103952699`;

    const rows = tsvParse(csvText);

    console.log(rows[0], rows.length);

    for (const row of rows) {
      // const deliveredDate = dayjs(row.Deli, 'D/M/YYYY').toDate();
      // console.log('🚀 ~ SeederService ~ updateCompletedOrders ~ deliveredDate:', deliveredDate);
      const result = await this.orderRepository.updateOne(
        {
          externalId: row['Order ID'],
          status: {
            $in: [OrderStatus.InProduction, OrderStatus.TrackingHold],
          },
        },
        {
          $set: {
            'tracking.trackingNumber': row['Tracking Number'].replaceAll(' ', ''),
            lastFetchedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
            // deliveredDate,
          },
          status: OrderStatus.Completed,
          $push: {
            logs: {
              status: OrderStatus.Completed,
              // date: deliveredDate,
              message: 'Completed Manually',
              statusChanged: true,
              updatedById: adminUser._id,
            },
          },
        },
      );

      console.log(row['Order ID'], row['Tracking Number'], result.matchedCount, result.modifiedCount);
    }

    console.log('Done');
  }

  async getDemoArtworks() {
    console.log('test');
    let count = 0;

    const orders = await this.orderRepository.raw([
      {
        $match: {
          createdAt: {
            $gte: new Date('2024-10-01'),
            $lt: new Date('2024-10-31'),
          },
          lineItemIds: {
            $size: 1,
          },
          providerId: 'XTI56A6WKDGMOT4P',
        },
      },
      {
        $limit: 2000,
      },
      {
        $lookup: {
          from: 'lineItems',
          localField: 'lineItemIds',
          foreignField: '_id',
          as: 'lineItems',
          pipeline: [
            {
              $project: {
                frontArtworkId: 1,
                mockupIds: 1,
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'mockupIds',
                foreignField: '_id',
                as: 'mockups',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                    },
                  },
                ],
              },
            },
            {
              $lookup: {
                from: 'images',
                localField: 'frontArtworkId',
                foreignField: '_id',
                as: 'frontArtwork',
                pipeline: [
                  {
                    $project: {
                      url: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$frontArtwork',
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
        },
      },
    ]);
    console.log('🚀 ~ SeederService ~ getDemoArtworks ~ orders:', orders.length);

    const result = [];

    const uniqueFrontArtworkUrls = new Set();

    for (const order of orders) {
      console.log(order.lineItems[0]);
      const frontArtworkUrl = order.lineItems[0]?.frontArtwork?.url;
      const mockupUrl = order.lineItems[0]?.mockups[0]?.url;

      if (frontArtworkUrl && mockupUrl) {
        if (uniqueFrontArtworkUrls.has(frontArtworkUrl)) {
          continue;
        }

        count++;
        result.push({
          frontArtworkUrl,
          mockupUrl,
        });
        uniqueFrontArtworkUrls.add(frontArtworkUrl);
      }
    }

    console.log(count);

    fs.writeFileSync('test.csv', csvFormat(result));
  }

  async updateProductVariantHash() {
    const providers = await this.providerRepository.findAll(
      {
        type: ProviderType.Factory,
      },
      {
        select: ['_id'],
      },
    );
    console.log('🚀 ~ SeederService ~ updateProductVariantHash ~ providers:', providers.length);

    const products = await this.productRepository.findAll(
      {
        deletedAt: { $exists: false },
        status: Status.Active,
        'providers.providerId': {
          $in: providers.map((provider) => provider._id),
        },
      },
      {
        select: ['_id', 'title'],
      },
    );

    console.log(products.length);

    // return;

    for (const product of products) {
      console.log('🚀 ~ SeederService ~ updateProductVariantHash ~ product:', product.title);
      const variants = await this.productVariantRepository.findAll(
        {
          productId: product._id,
          deletedAt: { $exists: false },
        },
        {
          select: ['_id', 'options'],
        },
      );

      const bulkOps = variants.map((variant) => ({
        updateOne: {
          filter: { _id: variant._id },
          update: {
            $set: {
              hash: crypto
                .createHash('sha1')
                .update([...variant.options.sort()].join('|').toLowerCase())
                .digest('hex'),
            },
          },
        },
      }));

      if (bulkOps.length > 0) {
        await this.connection.db.collection('productVariants').bulkWrite(bulkOps as any);
        console.log(`Updated ${product._id}`, variants.length);
      }
    }
  }

  async updateDropshipDeliveredOrders() {
    const adminUser = await this.connection.db.collection('users').findOne({ email: 'admin@hasaprint.com' });

    if (!adminUser) {
      throw new Error('Admin user not found');
    }

    const csvText = `tracking	date
zz9400109106029397312925	2025-02-06`;

    const rows = tsvParse(csvText);

    console.log(rows[0], rows.length);

    for (const row of rows) {
      const deliveredDate = dayjs(row.date, 'YYYY-MM-DD').toDate();
      console.log('🚀 ~ SeederService ~ updateDeliveredOrders ~ deliveredDate:', deliveredDate);
      const result = await this.dropshipOrderRepository.updateOne(
        {
          'tracking.trackingNumber': row.tracking,
          // externalId: row['Order ID'],
          status: {
            $in: [DropshipOrderStatus.OutForDelivery],
          },
        },
        {
          $set: {
            // 'tracking.trackingNumber': row.tracking.replaceAll(' ', ''),
            lastFetchedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
            deliveredDate,
          },
          status: OrderStatus.Delivered,
          trackingStatus: TrackingStatus.Delivered,
          $push: {
            logs: {
              status: OrderStatus.Delivered,
              date: deliveredDate,
              message: `Delivered at ${deliveredDate.toLocaleDateString('vi-VN')}`,
              statusChanged: true,
              updatedById: adminUser._id,
            },
          },
        },
      );

      console.log(row.tracking, row.date, result.matchedCount, result.modifiedCount);
    }

    console.log('Done');
  }
}

import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { FilterQuery } from 'mongoose';
import { Model } from 'mongoose';
import type { CreateIssuesDto, GenerateIssueDto, GetIssuesDto, Issue, IssueOrderDto, UpdateIssueDto } from 'shared';
import { IssueStatus, OrderStatus, RoleType, toCamelCase } from 'shared';

import type { FulfillableOrder } from '@/constants';
import { genCode, getAdminScope } from '@/utils';

import type { OrderEntity } from '../order/order.entity';
import { OrderRepository } from '../order/order.repository';
import { OrderService } from '../order/order.service';
import type { UserDocument } from '../user/user.entity';
import { UserService } from '../user/user.service';
import type { IssueDocument } from './issue.entity';
import { IssueEntity } from './issue.entity';
import { IssueRepository } from './issue.repository';

@Injectable()
export class IssueService {
  constructor(
    @InjectModel(IssueEntity.name)
    private issueModel: Model<IssueDocument>,
    private issueRepository: IssueRepository,
    private orderRepository: OrderRepository,
    private orderService: OrderService,
    private userService: UserService,
    private readonly amqpConnection: AmqpConnection,
  ) {}

  async getIssues(GetIssuesDto: GetIssuesDto, user: UserDocument): Promise<{ data: Issue[]; total: number }> {
    const { limit, page, type, status, code, sort, order } = GetIssuesDto;
    let filterQuery: FilterQuery<IssueEntity> = {};

    if (status) {
      filterQuery = {
        ...filterQuery,
        status,
      };
    }

    if (type) {
      filterQuery = {
        ...filterQuery,
        type,
      };
    }

    if (code) {
      filterQuery = {
        ...filterQuery,
        code,
      };
    }

    if (![RoleType.Admin, RoleType.SuperAdmin, RoleType.Provider].includes(user.role?.name as RoleType)) {
      filterQuery = {
        ...filterQuery,
        userId: user._id,
      };
    }

    // Admin con: chỉ thấy issue của các seller trong phạm vi quản lý.
    const adminScope = getAdminScope(user);

    if (adminScope?.userIds) {
      filterQuery = {
        ...filterQuery,
        userId: { $in: adminScope.userIds },
      };
    }

    const result = await this.issueModel.aggregate([
      {
        $match: filterQuery,
      },
      {
        $facet: {
          issues: [
            { $sort: { [sort || 'createdAt']: order === 'asc' ? 1 : -1 } },
            { $skip: limit * (page - 1) },
            { $limit: limit },
            {
              $lookup: {
                from: 'orders',
                localField: 'orderId',
                foreignField: '_id',
                as: 'order',
                pipeline: [
                  {
                    $project: {
                      status: 1,
                      code: 1,
                      storeId: 1,
                      providerId: 1,
                    },
                  },
                  {
                    $lookup: {
                      from: 'stores',
                      localField: 'storeId',
                      foreignField: '_id',
                      as: 'store',
                      pipeline: [
                        {
                          $project: {
                            name: 1,
                          },
                        },
                      ],
                    },
                  },
                  {
                    $unwind: {
                      path: '$store',
                      preserveNullAndEmptyArrays: true,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: '$order',
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $match: user.role?.name === RoleType.Provider ? { 'order.providerId': user.providerId } : {},
            },
          ],
          total: [{ $count: 'total' }],
        },
      },
    ]);

    const issues = result[0].issues || [];
    const total = result[0].total[0]?.total || 0;

    return {
      data: issues,
      total,
    };
  }

  private async genIssueCodes() {
    let newIssueCode = genCode(8);
    let existedIssue = await this.issueRepository.findOne({
      code: newIssueCode,
    });

    while (existedIssue) {
      newIssueCode = genCode(8);
      // eslint-disable-next-line no-await-in-loop
      existedIssue = await this.issueRepository.findOne({
        code: newIssueCode,
      });
    }

    return newIssueCode;
  }

  async createIssues(createIssuesDto: CreateIssuesDto, user: UserDocument): Promise<Issue[]> {
    const orderIds = createIssuesDto.map((item) => item.orderId);

    const ordersOpening = await this.issueRepository.findAll({
      orderId: {
        $in: orderIds,
      },
      status: IssueStatus.Opening,
    });
    const orderOpeningIds = new Set(ordersOpening.map((item) => item.orderId));

    const newIssuesPromises = createIssuesDto
      .filter((item) => !orderOpeningIds.has(item.orderId))
      .map(async (item) => {
        const issueCode = await this.genIssueCodes();

        return {
          ...item,
          code: issueCode,
          userId: user._id,
        };
      });

    if (user.role?.name === RoleType.Provider) {
      await this.orderRepository.updateMany(
        {
          _id: {
            $in: orderIds,
          },
        },
        {
          status: OrderStatus.OnHold,
        },
      );
    }

    const newIssues: IssueEntity[] = await Promise.all(newIssuesPromises);

    const issues = await this.issueRepository.createMany(newIssues);

    const userOrderId = await this.orderRepository.findAll(
      {
        _id: {
          $in: orderIds,
        },
      },
      {
        populate: [
          {
            path: 'user',
            select: ['_id'],
          },
        ],
      },
    );

    await Promise.all(
      issues.map(async (issue) => {
        const message =
          `Order Issue:\n` +
          `- Order ID: ${issue.orderId}\n` +
          `- Type: ${issue.type}\n` +
          `- Description: ${issue.description}\n` +
          `- Created At: ${new Date(issue.createdAt ?? '').toLocaleString()}` +
          `- Created By: ${user.email}`;

        const userId = userOrderId.find((item) => item._id.toString() === issue.orderId)?.user?._id;

        return this.amqpConnection.publish(
          process.env.RABBITMQ_MAIN_EXCHANGE!,
          process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
          {
            userId,
            message,
          },
        );
      }),
    );

    return issues;
  }

  async getIssue(issueId: string): Promise<IssueDocument> {
    const issue = await this.issueRepository.findOneById(issueId);

    if (!issue) {
      throw new BadRequestException('Issue not found');
    }

    return issue;
  }

  async updateIssue(issueId: string, updateIssueDto: UpdateIssueDto, user: UserDocument): Promise<IssueEntity> {
    const { status } = updateIssueDto;
    const currentIssue = await this.issueRepository.findOneById(issueId);

    if (status && status !== IssueStatus.Cancelled && (user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      throw new BadRequestException('You are not a admin');
    }

    if (status === IssueStatus.Approved) {
      const filterQuery: FilterQuery<OrderEntity> = {
        _id: currentIssue?.orderId,
        status: { $in: [OrderStatus.Pending, OrderStatus.Processing, OrderStatus.Canceled] },
      };

      const orders: FulfillableOrder[] = await this.orderRepository.raw([
        { $match: filterQuery },
        {
          $project: {
            _id: 1,
            code: 1,
            externalId: 1,
            userId: 1,
            status: 1,
            isPaid: 1,
            providerId: 1,
          },
        },
        {
          $lookup: {
            from: 'providers',
            localField: 'providerId',
            foreignField: '_id',
            as: 'provider',
            pipeline: [
              {
                $project: {
                  name: 1,
                  type: 1,
                },
              },
            ],
          },
        },
        {
          $unwind: {
            path: '$provider',
            preserveNullAndEmptyArrays: true,
          },
        },
      ]);

      const refundPromises = orders.map((order) => this.orderService.refundOrder(order, user));
      await Promise.all(refundPromises);
    }

    const issue = await this.issueRepository.findOneByIdAndUpdate(issueId, {
      $set: {
        ...updateIssueDto,
      },
    });

    if (!issue) {
      throw new BadRequestException('Issue not found');
    }

    const notificationMessage =
      `Issue ${issue.status}:\n` +
      `- Issue Code: ${issue.code}\n` +
      `- Note: ${issue.supportNote}\n` +
      `- ${issue.status} By: ${user.email}\n`;

    await this.amqpConnection.publish(
      process.env.RABBITMQ_MAIN_EXCHANGE!,
      process.env.RABBITMQ_MAIN_EXCHANGE + '.message.telegram',
      {
        userId: issue.userId,
        message: notificationMessage,
      },
    );

    return issue;
  }

  async generateIssue(generateIssueDto: GenerateIssueDto): Promise<IssueOrderDto[]> {
    const { externalIds } = generateIssueDto;

    console.log('\u001B[36m 🚀 INFO: 🔥 generateIssue 🔥 externalIds 👇\n \u001B[0m', externalIds);

    const query: FilterQuery<OrderEntity> = {
      externalId: { $in: externalIds },
      isPaid: true,
    };

    return this.orderRepository.findAllAndCount(query, { select: ['_id', 'externalId'] }).then(({ data }) => data);
  }

  async checkOrder(orderId: string): Promise<{ orderId: string }> {
    const order = await this.orderRepository.findOne({
      externalId: orderId,
    });

    if (!order) {
      throw new BadRequestException('Order not found');
    }

    if (!order.isPaid) {
      throw new BadRequestException('Order not paid');
    }

    if (order.status !== OrderStatus.Processing) {
      throw new BadRequestException('Order is not processing');
    }

    const count = await this.issueModel.count({
      orderId: order._id,
      status: IssueStatus.Opening,
    });

    if (count > 0) {
      throw new BadRequestException('Order already has an issue');
    }

    return { orderId: order._id };
  }

  async getStatistic(user: UserDocument): Promise<Record<string, number>> {
    let filterQuery = {} as FilterQuery<IssueDocument>;

    if ((user.role?.name !== RoleType.Admin && user.role?.name !== RoleType.SuperAdmin)) {
      filterQuery = {
        ...filterQuery,
        userId: user._id,
      };
    }

    const countStatusList = await this.issueModel.aggregate([
      {
        $match: filterQuery,
      },
      {
        $group: {
          _id: '$status',
          count: {
            $sum: 1,
          },
        },
      },
    ]);
    const statistic: Record<string, number> = {};
    let totalCount = 0;

    for (const countStatus of countStatusList) {
      const { _id, count } = countStatus;
      statistic[toCamelCase(_id as string)] = count;
      totalCount += count;
    }

    statistic.total = totalCount;

    return statistic;
  }
}

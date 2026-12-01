/* eslint-disable quote-props */
import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { AxiosError, AxiosInstance } from 'axios';
import axios from 'axios';
import Bottleneck from 'bottleneck';
import { csvFormat, csvParse } from 'd3-dsv';
import type { FilterQuery } from 'mongoose';
import mongoose from 'mongoose';
import pLimit from 'p-limit';
import type {
  CreateTrackingDto,
  ExcelImportTracking,
  GetTrackingsDto,
  GetTrackingsResDto,
  GetTrackingStatisticsDto,
  ImportTrackingsDto,
  UpdateTrackingDto,
  UpdateTrackingNoteDto,
} from 'shared';
import {
  ExcelImportTrackingZod,
  FileType,
  myId,
  REVERSED_TRACKING_IMPORT_HEADERS,
  RoleType,
  TRACKING_IMPORT_HEADERS,
  TrackingStatus,
} from 'shared';
import { Logger } from 'winston';

import { ApiConfigService } from '@/shared/services';
import { applyDateFilters , escapeRegExp } from '@/utils';

import { DepartmentRepository } from '../departments/department.repository';
import { ProviderRepository } from '../provider/provider.repository';
import { UploadService } from '../upload/upload.service';
import type { UserDocument } from '../user/user.entity';
import type { TrackingDocument, TrackingEntity } from './tracking.entity';
import { TrackingRepository } from './tracking.repository';

const ONE_DAY = 24 * 60 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
const CONCURRENCY_LIMIT = 50;

const KNOWN_STATUSES = [
  'Tracking created',
  'In transit',
  'Delivered',
  'Out for delivery',
  'Tracking not found',
  'Pick up held',
  'Returned to sender',
  'Tracking error',
] as const;

const TRACKING_STATUS_MAP: Record<(typeof KNOWN_STATUSES)[number], TrackingStatus> = {
  'Tracking created': TrackingStatus.Created,
  'In transit': TrackingStatus.InTransit,
  'Out for delivery': TrackingStatus.OutForDelivery,
  Delivered: TrackingStatus.Delivered,
  'Tracking not found': TrackingStatus.NotFound,
  'Pick up held': TrackingStatus.PickupHeld,
  'Tracking error': TrackingStatus.Error,
  'Returned to sender': TrackingStatus.Returned,
};

@Injectable()
export class TrackingService {
  private trackingStatusAxios: AxiosInstance;

  private ocrAxios: AxiosInstance;

  downloadLimiter = new Bottleneck();

  constructor(
    private readonly configService: ApiConfigService,
    private trackingRepository: TrackingRepository,
    private providerRepository: ProviderRepository,
    private departmentRepository: DepartmentRepository,
    private uploadService: UploadService,
    @InjectConnection() private readonly connection: mongoose.Connection,
    @Inject('winston') private readonly logger: Logger,
  ) {
    this.trackingStatusAxios = axios.create({
      baseURL: this.configService.trackingStatus.apiUrl,
      timeout: 30_000,
      headers: {
        'User-Agent': 'folinas-be',
      },
    });

    this.ocrAxios = axios.create({
      baseURL: this.configService.Ocr.url,
      timeout: 0,
      maxRedirects: 10,
    });

    this.ocrAxios.interceptors.response.use(
      (response) => response,
      (error: AxiosError<{ return_message: string; return_code: number }>) => {
        throw error;
      },
    );
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async getTrackings(getTrackingsDto: GetTrackingsDto, user: UserDocument): Promise<GetTrackingsResDto> {
    const {
      search,
      limit,
      page,
      sort,
      order,
      archived,
      from,
      to,
      orderId,
      orderIdIn,
      trackingNumber,
      trackingNumberIn,
      overdue3Days,
      overdue5Days,
      overdue30Days,
      status,
      providerId,
      departmentId,
    } = getTrackingsDto;

    let filterQuery: FilterQuery<TrackingEntity> = {};

    if ([RoleType.Seller, RoleType.SellerManager].includes(user.role!.name)) {
      filterQuery = {
        ...filterQuery,
        departmentId: user.departmentId,
      };
    }

    filterQuery = archived
      ? {
          ...filterQuery,
          archived: true,
        }
      : {
          ...filterQuery,
          archived: { $ne: true },
        };

    // search by orderId or trackingNumber
    if (search) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            orderId: {
              $regex: escapeRegExp(search),
              $options: 'i',
            },
          },
          {
            trackingNumber: {
              $regex: escapeRegExp(search),
              $options: 'i',
            },
          },
        ],
      };
    }

    if (orderIdIn) {
      filterQuery = {
        ...filterQuery,
        orderId: { $in: orderIdIn.split(',') },
      };
    } else if (orderId) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            orderId: {
              $regex: escapeRegExp(orderId),
              $options: 'i',
            },
          },
        ],
      };
    }

    if (trackingNumberIn) {
      filterQuery = {
        ...filterQuery,
        trackingNumber: { $in: trackingNumberIn.split(',') },
      };
    } else if (trackingNumber) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            trackingNumber: {
              $regex: escapeRegExp(trackingNumber),
              $options: 'i',
            },
          },
        ],
      };
    }

    if (providerId) {
      filterQuery = {
        ...filterQuery,
        providerId,
      };
    }

    if (departmentId) {
      filterQuery = {
        ...filterQuery,
        departmentId,
      };
    }

    if (status) {
      filterQuery = {
        ...filterQuery,
        status,
      };
    }

    if (from && to) {
      applyDateFilters(filterQuery, from, to, 'startDate');
    }

    if (overdue3Days) {
      const now = new Date();
      const threeDaysAgo = new Date(now.getTime() - 3 * ONE_DAY);
      const fiveDaysAgo = new Date(now.getTime() - 5 * ONE_DAY);

      applyDateFilters(filterQuery, fiveDaysAgo, threeDaysAgo, 'startDate');
    }

    if (overdue5Days) {
      const now = new Date();
      const sixDaysAgo = new Date(now.getTime() - 6 * ONE_DAY);

      applyDateFilters(filterQuery, undefined, sixDaysAgo, 'startDate');
    }

    // if overdue3Days || overdue5Days => check TrackingStatus is Created
    if (overdue3Days || overdue5Days) {
      filterQuery = {
        ...filterQuery,
        status: TrackingStatus.Created,
      };
    }

    if (overdue30Days) {
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * ONE_DAY);

      applyDateFilters(filterQuery, undefined, thirtyDaysAgo, 'startDate');

      filterQuery = {
        ...filterQuery,
        status: {
          $nin: [TrackingStatus.Delivered, TrackingStatus.Error, TrackingStatus.NotFound, TrackingStatus.Pending],
        },
      };
    }

    return await this.trackingRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
      populate: [
        {
          path: 'provider',
          select: 'name',
        },
        {
          path: 'user',
          select: 'fullName',
        },
        {
          path: 'department',
          select: 'name',
        },
      ],
    });
  }

  async getTrackingsAndLabelInfo(getTrackingsDto: GetTrackingsDto, user: UserDocument): Promise<GetTrackingsResDto> {
    const { limit, page, sort, order, trackingNumber, trackingNumberIn } = getTrackingsDto;
    const trackingNumbers = trackingNumberIn?.split(',') || [];

    let filterQuery: FilterQuery<TrackingEntity> = {};

    if ([RoleType.Seller, RoleType.SellerManager].includes(user.role!.name)) {
      filterQuery = {
        ...filterQuery,
        departmentId: user.departmentId,
      };
    }

    if (trackingNumber) {
      filterQuery = {
        ...filterQuery,
        $or: [
          {
            trackingNumber: {
              $regex: escapeRegExp(trackingNumber),
              $options: 'i',
            },
          },
        ],
      };
    }

    if (trackingNumberIn) {
      filterQuery = {
        ...filterQuery,
        trackingNumber: {
          $in: trackingNumbers,
        },
      };
    }

    const trackings = await this.trackingRepository.findAllAndCount(filterQuery, {
      paging: {
        skip: (page - 1) * limit,
        limit,
      },
      sort: {
        [sort || 'createdAt']: order === 'asc' ? 1 : -1,
      },
      populate: [
        {
          path: 'provider',
          select: 'name',
        },
        {
          path: 'user',
          select: 'fullName',
        },
        {
          path: 'department',
          select: 'name',
        },
      ],
    });

    const toShipInfo = trackings.data.map((item) => ({
      fileName: item.trackingNumber,
      labelUrl: item.shippingLabelUrl,
    }));

    const ocrData = await Promise.allSettled(
      toShipInfo.map(async (item) => {
        const { fileName, labelUrl } = item;

        if (!labelUrl || !fileName) {
          return null;
        }

        return Promise.all([
          axios.get(labelUrl, {
            responseType: 'arraybuffer',
          }),
          this.uploadService.downloadAndUploadFile(labelUrl, FileType.LabelFile, fileName, user, ''),
        ]).then(async ([resp, file]) => {

          const { data: fileData } = resp;

          const formData = new FormData();
          formData.append('file_name', fileName);
          const buffer = Buffer.from(fileData);

          formData.append('file_content', new Blob([buffer], { type: 'application/pdf' }));

          console.time('Execution time');

          const response = this.ocrAxios
            .post('/ocr/pdf', formData)
            .then((ocrResp) => {
              console.log('\u001B[36m 🚀 INFO: 🔥 .then 🔥 ocrResp 👇\n \u001B[0m', ocrResp.data);

              return {
                ...ocrResp.data.data,
                trackingNumber,
                label: file.url,
              };
            })
            .catch((error) => {
              console.log('\u001B[36m 🚀 INFO: 🔥 ]).then 🔥 error 👇\n \u001B[0m', error);

              throw new BadRequestException(error);
            });

          console.timeEnd('Execution time');

          return response;
        });
      }),
    );

    const results = ocrData.map((data) => {
      const dataOcr = data.status === 'fulfilled' ? data.value : null;

      if (!dataOcr) {
        return null;
      }

      const tracking = trackings.data.find((item) => item.trackingNumber === dataOcr?.tracking_id);

      if (!tracking) {
        return null;
      }

      return {
        ...tracking,
        ocrData: dataOcr,
      };
    });
    console.log('results:', results);

    return {
      data: results.filter((item) => item !== null),
    };
  }

  async getTrackingStatistics(getTrackingStatisticsDto: GetTrackingStatisticsDto): Promise<Record<string, number>> {
    const { from, to, orderId, trackingNumber, providerId, departmentId } = getTrackingStatisticsDto;

    const now = new Date();

    let filterQuery: FilterQuery<TrackingDocument> = {
      archived: { $ne: true },
      deletedAt: { $exists: false },
    };

    if (orderId) {
      filterQuery = { ...filterQuery, orderId };
    }

    if (trackingNumber) {
      filterQuery = { ...filterQuery, trackingNumber };
    }

    if (providerId) {
      filterQuery = { ...filterQuery, providerId };
    }

    if (departmentId) {
      filterQuery = { ...filterQuery, departmentId };
    }

    if (from && to) {
      applyDateFilters(filterQuery, from, to, 'startDate');
    }

    // Aggregation pipeline
    const queryArray = [
      {
        $match: filterQuery,
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $facet: {
          statusCounts: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 },
              },
            },
          ],
          waitingCounts: [
            {
              $project: {
                overdue3Days: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$status', TrackingStatus.Created] },
                        { $gte: [{ $dateDiff: { startDate: '$startDate', endDate: now, unit: 'day' } }, 3] },
                        { $lte: [{ $dateDiff: { startDate: '$startDate', endDate: now, unit: 'day' } }, 5] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
                overdue5Days: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$status', TrackingStatus.Created] },
                        { $gt: [{ $dateDiff: { startDate: '$startDate', endDate: now, unit: 'day' } }, 5] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
                overdue30Days: {
                  $cond: [
                    {
                      $and: [
                        { $gt: [{ $dateDiff: { startDate: '$startDate', endDate: now, unit: 'day' } }, 30] },
                        {
                          $not: {
                            $in: [
                              '$status',
                              [
                                TrackingStatus.Delivered,
                                TrackingStatus.Error,
                                TrackingStatus.NotFound,
                                TrackingStatus.Pending,
                              ],
                            ],
                          },
                        },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                overdue3Days: { $sum: '$overdue3Days' },
                overdue5Days: { $sum: '$overdue5Days' },
                overdue30Days: { $sum: '$overdue30Days' },
              },
            },
          ],
        },
      },
      {
        $project: {
          statusCounts: 1,
          waitingCounts: { $arrayElemAt: ['$waitingCounts', 0] },
        },
      },
    ];

    const [result]: Array<{
      statusCounts: Array<{ _id: TrackingStatus; count: number }>;
      waitingCounts?: { overdue3Days: number; overdue5Days: number; overdue30Days: number };
    }> = await this.trackingRepository.raw(queryArray);

    const statistic: Record<string, number> = {};
    let totalCount = 0;

    // Process status counts
    for (const countStatus of result.statusCounts) {
      const { _id: status, count } = countStatus;
      statistic[status] = count;
      totalCount += count;
    }

    // console.log('🚀 ~ TrackingService ~ getTrackingStatistics ~ result:', result);

    // Add waiting counts
    statistic.overdue3Days = result.waitingCounts?.overdue3Days || 0;
    statistic.overdue5Days = result.waitingCounts?.overdue5Days || 0;
    statistic.overdue30Days = result.waitingCounts?.overdue30Days || 0;
    statistic.total = totalCount;

    return statistic;
  }

  // async createTracking(createTrackingDto: CreateTrackingDto): Promise<TrackingDocument> {
  //   const newTracking: TrackingEntity = createTrackingDto;

  //   return this.trackingRepository.create(newTracking);
  // }

  private async checkForExistingTracking(trackingNumber: string): Promise<void> {
    const existingTracking = await this.trackingRepository.findOne(
      {
        trackingNumber,
      },
      {
        select: ['_id'],
      },
    );

    if (existingTracking) {
      throw new BadRequestException(`Tracking with external ID ${trackingNumber} already exists`);
    }
  }

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async createTracking(createTrackingDto: CreateTrackingDto, user: UserDocument): Promise<TrackingDocument> {
    const { orderId, startDate, trackingNumber, ...rest } = createTrackingDto;

    try {
      await this.checkForExistingTracking(trackingNumber);

      const newTrackingId = myId();

      const trackingData: TrackingEntity = {
        _id: newTrackingId,
        trackingNumber,
        orderId,
        status: TrackingStatus.Pending,
        startDate,
        userId: user._id,
        logs: [
          {
            status: TrackingStatus.Pending,
            date: new Date(),
            statusChanged: true,
            updatedById: user._id,
          },
        ],
        ...rest,
        // startDate: startDate ? new Date(startDate) : undefined,
      };
      console.log(trackingData);

      return await this.trackingRepository.create(trackingData);
    } catch (error) {
      console.log('🚀 ~ TrackingService ~ error:', error as Error);

      if (error instanceof HttpException) {
        throw error;
      }

      // @ts-expect-error code is not exist in error
      if (error.code === 11_000) {
        console.log(error);

        throw new BadRequestException(`Tracking with number \`${trackingNumber}\` already exists`);
      }

      this.logger.info((error as Error).message);

      throw new InternalServerErrorException();
    }
  }

  async createManyTracking(createTrackingDto: CreateTrackingDto[], user: UserDocument): Promise<TrackingDocument[]> {
    try {
      const trackingData: TrackingEntity[] = createTrackingDto.map((item) => ({
        ...item,
        _id: myId(),
        status: TrackingStatus.Pending,
        userId: user._id,
        logs: [
          {
            status: TrackingStatus.Pending,
            date: new Date(),
            statusChanged: true,
            updatedById: user._id,
          },
        ],
      }));

      return await this.trackingRepository.createMany(trackingData, {
        ordered: false,
      });
    } catch (error) {
      console.log('🚀 ~ TrackingService ~ error:', error as Error);

      if (error instanceof HttpException) {
        throw error;
      }

      // @ts-expect-error code is not exist in error
      if (error.code === 11_000) {
        console.log(error);

        throw new BadRequestException(`Tracking with number \`${createTrackingDto[0].trackingNumber}\` already exists`);
      }

      this.logger.info((error as Error).message);

      throw new InternalServerErrorException();
    }
  }

  private renameTracking(tracking: ExcelImportTracking) {
    const renamedTracking = {};

    const normalizedHeaders = Object.fromEntries(
      Object.entries(REVERSED_TRACKING_IMPORT_HEADERS).map(([k, v]) => [k.trim().toLowerCase(), v]),
    );

    for (const key in tracking) {
      if (key.trim().toLowerCase() in normalizedHeaders) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedTracking[normalizedHeaders[key.trim().toLowerCase()]] = tracking[key];
      }
    }

    return renamedTracking as ExcelImportTracking;
  }

  private reverseRenameTracking(tracking: ExcelImportTracking) {
    const renamedTracking = {};

    for (const key in tracking) {
      if (key in TRACKING_IMPORT_HEADERS) {
        // console.log('key:', key);
        // @ts-expect-error types
        renamedTracking[TRACKING_IMPORT_HEADERS[key]] = tracking[key];
      }
    }

    return renamedTracking as ExcelImportTracking;
  }

  private async formatSingleTracking(formattedTrackings: CreateTrackingDto[], importTracking: ExcelImportTracking) {
    const result = ExcelImportTrackingZod.safeParse(importTracking);

    if (!result.success) {
      // eslint-disable-next-line no-console
      console.log('Invalid import data:', result.error);

      throw new Error('Invalid import data: ' + JSON.stringify(result.error.errors));
    }

    const department = await this.departmentRepository.findOne({ name: importTracking.department });

    const existedTracking = formattedTrackings.find((o) => o.trackingNumber === importTracking.trackingNumber);
    console.log('🚀 ~ TrackingService ~ existedTracking:', existedTracking);

    if (existedTracking) {
      throw new Error('Duplicated tracking number');
    } else {
      formattedTrackings.push({
        ...result.data,
        departmentId: department?._id || undefined,
      } as unknown as CreateTrackingDto);
    }
  }

  private async formatTrackings(importTrackingRows: ExcelImportTracking[]): Promise<CreateTrackingDto[]> {
    const promises = [];

    const formattedTrackings: CreateTrackingDto[] = [];

    for (const tracking of importTrackingRows) {
      promises.push(
        // eslint-disable-next-line @typescript-eslint/no-misused-promises, no-async-promise-executor, @typescript-eslint/require-await
        new Promise(async (resolve) => {
          try {
            await this.formatSingleTracking(formattedTrackings, tracking);
            resolve(true);
          } catch (error) {
            tracking.result = (error as Error).message;

            if ((error as Error).message === 'Duplicated tracking number') {
              formattedTrackings.push({
                ...tracking,
                result: (error as Error).message,
              } as unknown as CreateTrackingDto);
            }

            resolve((error as Error).message);
          }
        }),
      );
    }

    const result = await Promise.all(promises);
    console.log('🚀 ~ TrackingService ~ formatTrackings ~ result:', result);

    console.log('🚀 ~ TrackingService ~ formatTrackings ~ formattedTrackings:', formattedTrackings);

    return formattedTrackings;
  }

  async handleProviderNotFound(formattedTrackings: ExcelImportTracking[]) {
    const allProviders = await this.providerRepository.findAll({}, { select: ['name', '_id'] });
    const providerMap = new Map(allProviders.map((provider) => [provider.name, provider._id]));

    // Cập nhật trường providerId cho các đơn hàng có nhà cung cấp
    for (const tracking of formattedTrackings) {
      if (tracking.provider) {
        const providerId = providerMap.get(tracking.provider);

        if (providerId) {
          // @ts-expect-error providerId is not exist in tracking
          tracking.providerId = providerId;
        } else {
          tracking.result = 'Provider is not found';
        }
      }
    }
  }

  async handleAlreadyExistedTracking(formattedTrackings: CreateTrackingDto[], trackings: ExcelImportTracking[]) {
    const trackingNumbers = formattedTrackings.map((item) => item.trackingNumber);
    const existingTrackings = await this.trackingRepository.findAll({ trackingNumber: { $in: trackingNumbers } });

    // Get existing tracking numbers
    const existingTrackingNumbers = new Set(existingTrackings.map((item) => item.trackingNumber));

    const alreadyExists = formattedTrackings.filter((item) => existingTrackingNumbers.has(item.trackingNumber));

    // eslint-disable-next-line no-await-in-loop
    // Mark already existing trackings with error message
    if (alreadyExists.length > 0) {
      for (const item of alreadyExists) {
        const tracking = trackings.find((t) => t.trackingNumber === item.trackingNumber);

        if (tracking) {
          tracking.result = `Error: Tracking number ${item.trackingNumber} already exists.`;
        }
      }
    }

    return existingTrackingNumbers;
  }

  getItemsToImport(formattedTrackings: CreateTrackingDto[], existingTrackingNumbers: Set<string>) {
    return formattedTrackings.filter((item) => item.providerId && !existingTrackingNumbers.has(item.trackingNumber));
  }

  async importTrackings(importTrackingsDto: ImportTrackingsDto, user: UserDocument): Promise<Buffer> {
    const { fileContent } = importTrackingsDto;

    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const d3Object = csvParse(fileContent.trim());

    // Rename and filter trackings
    const trackings: ExcelImportTracking[] = d3Object
      .map((tracking) => this.renameTracking(tracking as unknown as ExcelImportTracking))
      .filter((item) => item.trackingNumber);

    const formattedTrackings = await this.formatTrackings(trackings);

    // Attempt to create multiple trackings
    try {
      const existingTrackingNumbers = await this.handleAlreadyExistedTracking(formattedTrackings, trackings);

      // @ts-expect-error force
      await this.handleProviderNotFound(formattedTrackings);

      const toCreate = this.getItemsToImport(formattedTrackings, existingTrackingNumbers);

      // Create the non-existing trackings
      const result = await this.createManyTracking(toCreate, user);

      // Mark successful trackings
      for (const item of toCreate) {
        const tracking = result.find((t) => t.trackingNumber === item.trackingNumber);

        // @ts-expect-error result is not exist in tracking
        tracking!.result = tracking ? 'Success' : 'Error: Unknown error';
      }
    } catch (error) {
      console.log('🚀 ~ TrackingService ~ importTrackings ~ error:', error);
    }

    const renamedTrackings = trackings.map((item) => this.reverseRenameTracking(item));

    const csvString = csvFormat(renamedTrackings);

    return Buffer.from(csvString, 'utf8');
  }

  async getTracking(trackingId: string): Promise<TrackingDocument> {
    const tracking = await this.trackingRepository.findOneById(trackingId);

    if (!tracking) {
      throw new BadRequestException('Tracking not found');
    }

    return tracking;
  }

  async updateTracking(trackingId: string, updateTrackingDto: UpdateTrackingDto): Promise<TrackingEntity> {
    const { trackingNumber } = updateTrackingDto;

    if (trackingNumber) {
      const existingTracking = await this.trackingRepository.findOne(
        {
          trackingNumber,
          _id: { $ne: trackingId },
        },
        {
          select: ['_id'],
        },
      );

      if (existingTracking) {
        throw new BadRequestException(`Tracking with external ID ${trackingNumber} already exists`);
      }
    }

    const tracking = await this.trackingRepository.findOneByIdAndUpdate(trackingId, {
      $set: {
        ...updateTrackingDto,
      },
    });

    if (!tracking) {
      throw new BadRequestException('Tracking not found');
    }

    return tracking;
  }

  async refetchTracking(): Promise<number> {
    const now = new Date();
    const ONE_HOUR_AGO = new Date(now.getTime() - ONE_HOUR);

    // eslint-disable-next-line unicorn/no-await-expression-member
    const limit = pLimit(CONCURRENCY_LIMIT);

    const toUpdateTrackings = await this.trackingRepository.findAll({
      $or: [
        {
          lastFetchedAt: { $lte: ONE_HOUR_AGO },
        },
        {
          lastFetchedAt: { $exists: false },
        },
      ],
      status: { $nin: [TrackingStatus.NotFound, TrackingStatus.Delivered, TrackingStatus.Returned] },
    });
    console.log('🚀 ~ TrackingService ~ refetchTracking ~ toUpdateTrackings:', toUpdateTrackings.length);

    const updatePromises = toUpdateTrackings.map((tracking) =>
      limit(async () => {
        try {
          const response = await this.trackingStatusAxios.get(`/${tracking.trackingNumber}`);
          const { status, detail } = response.data;

          if (status) {
            const mappedStatus = TRACKING_STATUS_MAP[status as (typeof KNOWN_STATUSES)[number]];

            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            if (!mappedStatus || mappedStatus === TrackingStatus.Error) {
              throw new BadRequestException(`Invalid status: ${status}`);
            }

            await this.trackingRepository.findOneByIdAndUpdate(tracking._id, {
              status: mappedStatus,
              detail,
              lastFetchedAt: now,
              $push: {
                logs: {
                  status: mappedStatus,
                  date: now,
                  statusChanged: tracking.status !== mappedStatus,
                  updatedById: tracking.userId,
                },
              },
            });
          }
        } catch (error) {
          console.error(`Error fetching status for tracking ${tracking.trackingNumber}:`, error);
        }
      }),
    );

    await Promise.all(updatePromises);

    return toUpdateTrackings.length;
  }

  async refetchOverrideTracking(): Promise<number> {
    const now = new Date();

    // eslint-disable-next-line unicorn/no-await-expression-member
    const limit = pLimit(CONCURRENCY_LIMIT);

    const toUpdateTrackings = await this.trackingRepository.findAll({
      status: { $nin: [TrackingStatus.NotFound, TrackingStatus.Delivered, TrackingStatus.Returned] },
    });

    console.log('🚀 ~ TrackingService ~ refetchTracking ~ toUpdateTrackings check getall:', toUpdateTrackings.length);

    const updatePromises = toUpdateTrackings.map((tracking) =>
      limit(async () => {
        try {
          const response = await this.trackingStatusAxios.get(`/${tracking.trackingNumber}`);
          const { status, detail } = response.data;

          if (status) {
            const mappedStatus = TRACKING_STATUS_MAP[status as (typeof KNOWN_STATUSES)[number]];

            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            if (!mappedStatus || mappedStatus === TrackingStatus.Error) {
              throw new BadRequestException(`Invalid status: ${status}`);
            }

            await this.trackingRepository.findOneByIdAndUpdate(tracking._id, {
              status: mappedStatus,
              detail,
              lastFetchedAt: now,
              $push: {
                logs: {
                  status: mappedStatus,
                  date: now,
                  statusChanged: tracking.status !== mappedStatus,
                  updatedById: tracking.userId,
                },
              },
            });
          }
        } catch (error) {
          console.error(`Error fetching status for tracking ${tracking.trackingNumber}:`, error);
        }
      }),
    );

    await Promise.all(updatePromises);

    return toUpdateTrackings.length;
  }

  async refreshSingle(trackingId: string, user: UserDocument): Promise<TrackingEntity | null> {
    const now = new Date();
    const tracking = await this.trackingRepository.findOneById(trackingId, {
      select: ['status', 'trackingNumber'],
    });

    if (!tracking) {
      throw new BadRequestException('Tracking not found');
    }

    const newStatusTracking = await this.trackingStatusAxios.get(`/${tracking.trackingNumber}`);
    const { status, detail } = newStatusTracking.data;

    if (status) {
      const mappedStatus = TRACKING_STATUS_MAP[status as (typeof KNOWN_STATUSES)[number]];

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (!mappedStatus) {
        throw new BadRequestException(`Invalid status: ${status}`);
      }

      return await this.trackingRepository.findOneByIdAndUpdate(tracking._id, {
        status: mappedStatus,
        detail,
        lastFetchedAt: now,
        $push: {
          logs: {
            status: mappedStatus,
            date: now,
            statusChanged: tracking.status !== mappedStatus,
            updatedById: user._id,
          },
        },
      });
    }

    throw new InternalServerErrorException();
  }

  async updateTrackingNote(
    trackingId: string,
    updateTrackingNoteDto: UpdateTrackingNoteDto,
    user: UserDocument,
  ): Promise<TrackingDocument> {
    const { note } = updateTrackingNoteDto;

    // Lấy bản ghi hiện tại từ cơ sở dữ liệu
    const tracking = await this.trackingRepository.findOneById(trackingId);

    if (!tracking) {
      throw new NotFoundException('Tracking not found');
    }

    // Khởi tạo logs nếu nó là undefined
    const currentLogs = tracking.logs || [];

    // Thêm mục mới vào cuối mảng logs hiện tại
    currentLogs.push({
      status: tracking.status,
      date: new Date(),
      statusChanged: true,
      updatedById: user._id,
      message: 'Update note',
    });

    const updated = await this.trackingRepository.findOneAndUpdate(
      { _id: trackingId },
      {
        note,
        logs: currentLogs,
      },
    );

    return updated as TrackingDocument;
  }
}

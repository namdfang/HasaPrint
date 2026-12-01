import { RabbitPayload, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { Controller, Inject } from '@nestjs/common';
import axios from 'axios';
import type { IFile } from 'core';
import pLimit from 'p-limit';
import { PDFDocument } from 'pdf-lib';
import { FileType, LabelMergeStatus, myNanoid } from 'shared';
import { Logger } from 'winston';

import { parseUrls } from '@/utils';

import { OrderRepository } from '../order/order.repository';
import { UploadService } from '../upload/upload.service';
import { LabelMergeRepository } from './label-merge.repository';

const LABEL_MERGE_EXPIRE_DAYS = 7;

@Controller()
export class LabelMergeConsumer {
  constructor(
    private readonly labelMergeRepository: LabelMergeRepository,
    private readonly orderRepository: OrderRepository,
    private readonly uploadService: UploadService,
    @Inject('winston') private readonly logger: Logger,
  ) {}

  @RabbitSubscribe({
    exchange: process.env.RABBITMQ_MAIN_EXCHANGE,
    routingKey: process.env.RABBITMQ_MAIN_EXCHANGE + '.label-merge.merge',
    queue: process.env.RABBITMQ_MAIN_EXCHANGE + '.label-merge.merge',
  })
  async handleLabelMerge(@RabbitPayload() data: { labelMergeId: string }): Promise<void> {
    const { labelMergeId } = data;
    const startedAt = Date.now();

    const labelMerge = await this.labelMergeRepository.findOneById(labelMergeId);

    if (!labelMerge) {
      return;
    }

    await this.labelMergeRepository.updateOne({ _id: labelMergeId }, { status: LabelMergeStatus.Processing });

    try {
      const orders = await this.orderRepository.findAll<any>(
        { _id: { $in: labelMerge.orderIds } },
        {
          select: ['externalId', 'code', 'labelFileId', 'tracking'],
          populate: [{ path: 'labelFile' }],
        },
      );

      // Giữ thứ tự label theo thứ tự đơn được chọn
      const orderById = new Map<string, any>(orders.map((order: any) => [order._id.toString(), order]));
      const skippedOrders: string[] = [];
      const buffers = new Map<string, Buffer>();

      const limit = pLimit(8);
      await Promise.all(
        labelMerge.orderIds.map((orderId) =>
          limit(async () => {
            const order = orderById.get(orderId);
            const idName: string = order?.externalId || order?.code || orderId;
            const url = this.resolveLabelUrl(order);

            if (!url) {
              skippedOrders.push(idName);

              return;
            }

            try {
              const resp = await axios.get<ArrayBuffer>(url, { responseType: 'arraybuffer', timeout: 30_000 });
              buffers.set(orderId, Buffer.from(resp.data));
            } catch (error) {
              this.logger.error({
                message: JSON.stringify({
                  action: 'handleLabelMerge',
                  message: 'Fetch label failed',
                  labelMergeId,
                  orderId,
                  error: (error as Error).message,
                }),
              });
              skippedOrders.push(idName);
            }
          }),
        ),
      );

      const merged = await PDFDocument.create();
      let mergedCount = 0;

      for (const orderId of labelMerge.orderIds) {
        const buffer = buffers.get(orderId);

        if (!buffer) {
          continue;
        }

        const order = orderById.get(orderId);
        const idName: string = order?.externalId || order?.code || orderId;

        try {
          await this.appendLabel(merged, buffer);
          mergedCount++;
        } catch (error) {
          this.logger.error({
            message: JSON.stringify({
              action: 'handleLabelMerge',
              message: 'Append label failed',
              labelMergeId,
              orderId,
              error: (error as Error).message,
            }),
          });
          skippedOrders.push(idName);
        }
      }

      if (mergedCount === 0) {
        throw new Error('No label could be merged');
      }

      const mergedBuffer = Buffer.from(await merged.save());
      const file: IFile = {
        fieldname: 'file',
        originalname: `merged-labels-${myNanoid()}.pdf`,
        mimetype: 'application/pdf',
        encoding: 'binary',
        size: mergedBuffer.length,
        buffer: mergedBuffer,
      };

      const uploadedFile = await this.uploadService.uploadPdf(file, FileType.MergedLabel);

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + LABEL_MERGE_EXPIRE_DAYS);

      await this.labelMergeRepository.updateOne(
        { _id: labelMergeId },
        {
          status: LabelMergeStatus.Done,
          url: uploadedFile.url,
          fileKey: uploadedFile.key,
          mergedCount,
          skippedOrders,
          durationMs: Date.now() - startedAt,
          expiresAt,
        },
      );
    } catch (error) {
      await this.labelMergeRepository.updateOne(
        { _id: labelMergeId },
        {
          status: LabelMergeStatus.Error,
          error: (error as Error).message,
          durationMs: Date.now() - startedAt,
        },
      );

      throw error;
    }
  }

  private resolveLabelUrl(order: any): string | undefined {
    if (order?.labelFileId && order.labelFile) {
      parseUrls(order.labelFile);

      return order.labelFile.url;
    }

    return order?.tracking?.shippingLabelUrl || undefined;
  }

  // Label PDF: copy toàn bộ trang; label ảnh (PNG/JPG): mỗi ảnh 1 trang đúng kích thước ảnh
  private async appendLabel(merged: PDFDocument, buffer: Buffer): Promise<void> {
    if (buffer.subarray(0, 5).toString('latin1').startsWith('%PDF')) {
      const source = await PDFDocument.load(buffer, { ignoreEncryption: true });
      const pages = await merged.copyPages(source, source.getPageIndices());

      for (const page of pages) {
        merged.addPage(page);
      }

      return;
    }

    const isPng = buffer.readUInt32BE(0) === 0x89_50_4e_47;
    const image = isPng ? await merged.embedPng(buffer) : await merged.embedJpg(buffer);
    const page = merged.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }
}

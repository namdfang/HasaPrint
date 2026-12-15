import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import axios from 'axios';
import Bottleneck from 'bottleneck';
import type { IFile, UploadedFileDto } from 'core';
import { AwsS3Service, BackblazeService } from 'core';
import crypto from 'crypto';
import FormData from 'form-data';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { URL } from 'url';
import dns from 'dns';
import net from 'net';
import type {
  ImageRecord,
  ImportImageRecordResult,
  ResFileDto,
  ResImageDto,
  ResizeCandidate,
  ShippingAddress,
} from 'shared';
import { FileType, ImageType, myNanoid, Status } from 'shared';
import sharp from 'sharp';
import { promisify } from 'util';

import type { UserDocument } from '@/modules/user/user.entity';
import { ApiConfigService } from '@/shared/services';
import { parseUrls } from '@/utils';

import type { FileDocument, FileEntity } from '../file/file.entity';
import { FileRepository } from '../file/file.repository';
import type { ImageDocument, ImageEntity } from './image.entity';
import { ImageRepository } from './image.repository';
import { UniqueImageRepository } from './unique-image.repository';

const MIN_DPI = 72;
const ORIGINAL_SUFFIX = '-original';
const THUMBNAIL_SUFFIX = '-thumb';
const PREVIEW_SUFFIX = '-preview';

const IMAGE_EXTENSIONS = /(jpg|jpeg|png|webp)$/i;

// Sidecar meta của candidate resize trong temp dir (đủ thông tin để commit tạo ImageEntity không cần resize lại).
interface ResizeTempMeta {
  sourceImageId: string;
  fileName: string;
  stretch: boolean;
  dpi: number;
  width: number;
  height: number;
  previewWidth: number;
  previewHeight: number;
  createdById: string;
}

type ImageConfig = Record<
  ImageType,
  {
    folder: string;
    allowedExtensions: RegExp;
    minDimensions: number[];
    maxDimensions: number[];
    isSquare?: boolean;
    hasThumbnail?: boolean;
    noPreview?: boolean;
    preview: { quality: number; width: number };
    thumbnail: { quality: number; width: number };
  }
>;

const IMAGE_CONFIG: ImageConfig = {
  [ImageType.ProductImage]: {
    folder: 'images',
    allowedExtensions: /(jpg|jpeg|png)$/i,
    isSquare: true,
    minDimensions: [1000, 1000],
    maxDimensions: [3000, 3000],
    hasThumbnail: true,
    preview: {
      quality: 100,
      width: 500,
    },
    thumbnail: {
      quality: 90,
      width: 200,
    },
  },
  [ImageType.Mockup]: {
    folder: 'u-images/mockup',
    allowedExtensions: /(jpg|jpeg|png|webp)$/i,
    minDimensions: [200, 200],
    maxDimensions: [10_000, 10_000],
    preview: {
      quality: 90,
      width: 500,
    },
    thumbnail: {
      quality: 80,
      width: 200,
    },
  },
  [ImageType.Artwork]: {
    folder: 'u-images/artwork',
    allowedExtensions: /(jpg|jpeg|png)$/i,
    minDimensions: [1000, 1000],
    maxDimensions: [10_000, 10_000],
    hasThumbnail: true,
    preview: {
      quality: 90,
      width: 500,
    },
    thumbnail: {
      quality: 80,
      width: 200,
    },
  },
  [ImageType.Avatar]: {
    folder: 'u-images/avatar',
    allowedExtensions: /(jpg|jpeg|png)$/i,
    minDimensions: [1000, 1000],
    maxDimensions: [10_000, 10_000],
    hasThumbnail: true,
    preview: {
      quality: 90,
      width: 500,
    },
    thumbnail: {
      quality: 80,
      width: 200,
    },
  },
  [ImageType.TopupImage]: {
    folder: 'topup-images',
    allowedExtensions: /(jpg|jpeg|png)$/i,
    minDimensions: [200, 200],
    maxDimensions: [3000, 3000],
    hasThumbnail: true,
    noPreview: true,
    preview: {
      quality: 90,
      width: 500,
    },
    thumbnail: {
      quality: 80,
      width: 200,
    },
  },
  [ImageType.ProductDescImage]: {
    folder: 'product-description-image',
    allowedExtensions: /(jpg|jpeg|png)$/i,
    isSquare: true,
    minDimensions: [600, 600],
    maxDimensions: [3000, 3000],
    hasThumbnail: true,
    preview: {
      quality: 100,
      width: 500,
    },
    thumbnail: {
      quality: 90,
      width: 200,
    },
  },
  [ImageType.Feedback]: {
    folder: 'feedback-images',
    allowedExtensions: /(jpg|jpeg|png|gif|webp)$/i,
    minDimensions: [50, 50],
    maxDimensions: [10_000, 10_000],
    hasThumbnail: true,
    preview: {
      quality: 85,
      width: 1200,
    },
    thumbnail: {
      quality: 75,
      width: 300,
    },
  },
};

const FILE_CONFIG = {
  [FileType.LabelFile]: {
    folder: 'labels',
    allowedExtensions: /(pdf)$/i,
  },
  [FileType.ExportOrder]: {
    folder: 'export-orders',
    allowedExtensions: /(xlsx)$/i,
  },
  [FileType.ExportPayment]: {
    folder: 'export-payment',
    allowedExtensions: /(xlsx)$/i,
  },
  [FileType.ExportTopup]: {
    folder: 'export-topup',
    allowedExtensions: /(xlsx)$/i,
  },
  [FileType.ExportTracking]: {
    folder: 'export-tracking',
    allowedExtensions: /(xlsx)$/i,
  },
  [FileType.MergedLabel]: {
    folder: 'merged-labels',
    allowedExtensions: /(pdf)$/i,
  },
};

@Injectable()
export class UploadService {
  downloadLimiter = new Bottleneck();

  constructor(
    private imageRepository: ImageRepository,
    private uniqueImageRepository: UniqueImageRepository,
    private fileRepository: FileRepository,
    private readonly awsS3Service: AwsS3Service,
    private readonly configService: ApiConfigService,
    private readonly backblazeService: BackblazeService,
  ) {}

  // eslint-disable-next-line sonarjs/cognitive-complexity
  async uploadImage(type: ImageType, file: IFile, user: UserDocument, folderId?: string): Promise<ResImageDto> {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (!file) {
      throw new BadRequestException('Upload image not found');
    }

    this.validateFileFormat(IMAGE_EXTENSIONS, file.originalname);

    const { sharpImage, metadata, sha1 } = await this.processImage(file);

    this.validateImageFormat(IMAGE_CONFIG[type].allowedExtensions, type, metadata.format);
    this.validateImageDimensions(metadata.width!, metadata.height!, type);
    this.validateDpi(type, metadata.density!);

    file.mimetype = `image/${metadata.format}`;

    // if (type === ImageType.Mockup || type === ImageType.Artwork) {
    //   return await this.createArtworkOrMockup(type, file, metadata, sharpImage, sha1, user);
    // }

    const uploadedImage = await this.createImage(type, file, user, sharpImage, metadata, sha1, folderId);

    parseUrls(uploadedImage);

    return {
      _id: uploadedImage._id,
      fileName: uploadedImage.fileName,
      url: uploadedImage.url,
      previewUrl: uploadedImage.previewUrl,
      thumbUrl: uploadedImage.thumbUrl,
      status: uploadedImage.status,
    };
  }

  // private async createArtworkOrMockup(
  //   type: ImageType,
  //   file: IFile,
  //   user: UserDocument,
  //   sharpImage: sharp.Sharp,
  //   metadata: sharp.Metadata,
  //   sha1: string,
  // ): Promise<{ _id: string; previewUrl: string }> {
  //   const existingFile = await this.imageRepository.findOne(
  //     { sha1 },
  //     { select: ['preview', 'previewFolder'] },
  //   );

  //   if (existingFile) {
  //     parseUrls(existingFile);

  //     if (type === ImageType.Artwork) {
  //       const existingArtwork = await this.artworkRepository.findOne({
  //         fileName: file.originalname,
  //         file: existingFile._id,
  //         userId: user._id,
  //       });

  //       if (existingArtwork) {
  //         return { _id: existingArtwork._id, previewUrl };
  //       }

  //       const artwork = await this.createArtwork(file, existingFile, metadata, user);

  //       return { _id: artwork._id, previewUrl };
  //     }

  //     if (type === ImageType.Mockup) {
  //       const existedMockup = await this.mockupRepository.findOne({
  //         fileName: file.originalname,
  //         file: existingFile._id,
  //       });

  //       if (existedMockup) {
  //         return { _id: existedMockup._id, preview: previewLink };
  //       }

  //       const mockup = await this.createMockup(file, existingFile, metadata, user);

  //       return { _id: mockup._id, preview: previewLink };
  //     }
  //   }

  //   const { preview, width: previewWidth, quality: previewQuality } = await this.createPreview(file, sharpImage, type);
  //   const [uploadedFile, uploadedPreview] = await Promise.all([
  //     this.awsS3Service.uploadImage(file, this.configService.awsS3Config.imagesBucketName),
  //     this.awsS3Service.uploadImage(preview, this.configService.awsS3Config.imagesBucketName, PREVIEW_SUFFIX),
  //   ]);

  //   const thumbnailObj = { width: 0, quality: 0 };
  //   const uploadedThumbnail: UploadedFileDto;

  //   // if (shouldUploadThumbnail) {
  //   //   const {
  //   //     thumbnail,
  //   //     width: thumbnailWidth,
  //   //     quality: thumbnailQuality,
  //   //   } = await this.createThumbnail(file, sharpImage, type);
  //   //   thumbnailObj.width = thumbnailWidth;
  //   //   thumbnailObj.quality = thumbnailQuality;
  //   //   uploadedThumbnail = await this.awsS3Service.uploadImage(thumbnail, bucketName);
  //   // }

  //   const { key, bucket, region, fileId } = uploadedFile;

  //   const uploadFile = await this.imageRepository.create({
  //     key,
  //     objectId: fileId,
  //     mimetype: file.mimetype,
  //     fileSize: file.size,
  //     bucket,
  //     region,
  //     previewObjectId: uploadedPreview.fileId,
  //     sha1,
  //     thumbKey: uploadedThumbnail.key || '',
  //     thumbObjectId: uploadedThumbnail.fileId || '',
  //     previewKey: uploadedPreview.key,
  //     type,
  //     dpi: metadata.density,
  //     previewQuality,
  //     previewWidth,
  //     thumbWidth: thumbnailObj.width,
  //     thumbQuality: thumbnailObj.quality,
  //     userId: user._id,
  //   });

  //    parseUrls(uploadFile);

  //   if (type === ImageType.Artwork) {
  //     const artwork = await this.createArtwork(file, uploadFile, metadata, user);

  //     return { _id: artwork._id, preview: uploadFile.previewUrl };
  //   }

  //   if (type === ImageType.Mockup) {
  //     const mockup = await this.createMockup(file, uploadFile, metadata, user);

  //     return { _id: mockup._id, preview: uploadFile.previewUrl };
  //   }

  //   return { _id: uploadFile._id, preview: uploadFile.previewUrl };
  // }

  private async createImage(
    type: ImageType,
    file: IFile,
    user: UserDocument,
    sharpImage: sharp.Sharp,
    metadata: sharp.Metadata,
    sha1: string,
    // eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
    folderId?: string | '',
  ): Promise<ImageDocument> {
    const {
      preview,
      width: previewWidth,
      quality: previewQuality,
      height: previewHeight,
      fileSize: previewFileSize,
    } = await this.createPreview(file, sharpImage, metadata, type);
    console.log(file);

    const folder = IMAGE_CONFIG[type].folder;
    const imageId = myNanoid();

    const result = await Promise.all([
      this.awsS3Service.uploadImage(
        imageId + '_' + myNanoid(10),
        file,
        this.configService.awsS3Config.imagesBucketName,
        folder + ORIGINAL_SUFFIX,
      ),
      this.awsS3Service.uploadImage(
        imageId,
        preview,
        this.configService.awsS3Config.imagesBucketName,
        folder + PREVIEW_SUFFIX,
      ),
    ]);

    const uploadedOriginal: UploadedFileDto = result[0];
    const uploadedPreview: UploadedFileDto = result[1];

    const imageData: ImageEntity = {
      type,
      userId: user._id,
      key: uploadedOriginal.key,
      mimetype: file.mimetype,
      region: uploadedOriginal.region,
      objectId: uploadedOriginal.objectId,
      bucket: uploadedOriginal.bucket,
      fileSize: file.size,
      sha1,
      status: Status.Inactive,
      fileName: file.originalname,
      folderId: folderId || '',
      width: metadata.width!,
      height: metadata.height!,
      dpi: metadata.density!,
      url: uploadedOriginal.url,

      previewObjectId: uploadedPreview.objectId,
      previewKey: uploadedPreview.key,
      previewQuality,
      previewWidth,
      previewHeight,
      previewUrl: uploadedPreview.url,
      previewFileSize,
    };

    if (IMAGE_CONFIG[type].hasThumbnail) {
      const { thumbnail, width, height, quality, fileSize } = await this.createThumbnail(
        file,
        sharpImage,
        metadata,
        type,
      );
      imageData.thumbWidth = width;
      imageData.thumbHeight = height;
      imageData.thumbQuality = quality;
      imageData.thumbFileSize = fileSize;

      const uploadedThumbnail = await this.awsS3Service.uploadImage(
        imageId,
        thumbnail,
        this.configService.awsS3Config.imagesBucketName,
        folder + THUMBNAIL_SUFFIX,
      );

      imageData.thumbKey = uploadedThumbnail.key;
      imageData.thumbUrl = uploadedThumbnail.url;
      imageData.thumbObjectId = uploadedThumbnail.objectId;
    }

    return await this.imageRepository.create(imageData);
  }

  // private async createArtwork(
  //   file: IFile,
  //   uploadFile: UniqueImageEntity,
  //   metadata: sharp.Metadata,
  //   user?: UserDocument,
  // ): Promise<ArtworkDocument> {
  //   return await this.artworkRepository.create({
  //     fileName: file.originalname,
  //     mimetype: file.mimetype,
  //     size: file.size,
  //     imageId: uploadFile._id,
  //     width: metadata.width,
  //     height: metadata.height,
  //     userId: user?._id,
  //   });
  // }

  // private async createMockup(
  //   file: IFile,
  //   uploadFile: UniqueImageEntity,
  //   metadata: sharp.Metadata,
  //   user?: UserDocument,
  // ): Promise<MockupDocument> {
  //   return await this.mockupRepository.create({
  //     fileName: file.originalname,
  //     mimetype: file.mimetype,
  //     size: file.size,
  //     imageId: uploadFile._id,
  //     width: metadata.width,
  //     height: metadata.height,
  //     userId: user?._id,
  //   });
  // }

  private validateFileFormat(allowedExtensions: RegExp, fileName: string): void {
    const format = fileName.split('.').pop();

    if (!format || !allowedExtensions.test(format)) {
      throw new BadRequestException('Unsupported file format');
    }
  }

  private async processImage(
    file: IFile,
  ): Promise<{ sharpImage: sharp.Sharp; metadata: sharp.Metadata; sha1: string }> {
    let sharpImage: sharp.Sharp;
    let metadata: sharp.Metadata;

    const sha1 = crypto.createHash('sha1');
    sha1.update(file.buffer);

    try {
      sharpImage = sharp(file.buffer);
      metadata = await sharpImage.metadata();
    } catch {
      throw new BadRequestException('Cannot get image metadata');
    }

    if (!metadata.width || !metadata.height) {
      throw new BadRequestException('Cannot get image dimensions');
    }

    if (!metadata.density) {
      throw new BadRequestException('Cannot get image dpi');
    }

    return { sharpImage, metadata, sha1: sha1.digest('hex') };
  }

  private validateImageFormat(allowedExtensions: RegExp, type: ImageType, format?: string): void {
    const uploadErrorMessage: Record<ImageType, string> = {
      [ImageType.Mockup]: 'Invalid mockup file',
      [ImageType.Artwork]: 'Artwork only support png file',
      [ImageType.ProductImage]: 'Invalid product image file',
      [ImageType.TopupImage]: 'Invalid topup image file',
    };

    if (!format || !allowedExtensions.test(format)) {
      throw new BadRequestException(uploadErrorMessage[type]);
    }
  }

  private validateImageDimensions(width: number, height: number, type: ImageType): void {
    if (IMAGE_CONFIG[type].isSquare && width !== height) {
      throw new BadRequestException('Image must be square');
    }

    const minDimensions = IMAGE_CONFIG[type].minDimensions;
    const maxDimensions = IMAGE_CONFIG[type].maxDimensions;

    if (
      width < minDimensions[0] ||
      height < minDimensions[0] ||
      width > maxDimensions[0] ||
      height > maxDimensions[1]
    ) {
      throw new BadRequestException(
        `Image must be bigger than ${minDimensions.join('x')} and less than ${maxDimensions}`,
      );
    }
  }

  private validateDpi(type: ImageType, dpi: number): void {
    if (type === ImageType.Artwork && dpi < MIN_DPI) {
      throw new BadRequestException(`Artwork image must be more than ${MIN_DPI} DPI`);
    }
  }

  private async createPreview(
    file: IFile,
    sharpImage: sharp.Sharp,
    metadata: sharp.Metadata,
    type: ImageType,
  ): Promise<{ preview: IFile; quality: number; width: number; height: number; fileSize: number }> {
    const { quality, width } = IMAGE_CONFIG[type].preview;

    const preview: IFile = { ...file, fieldname: file.fieldname, mimetype: 'image/webp' };
    const previewImage = await sharpImage.clone().resize(width).webp({ quality }).toBuffer({ resolveWithObject: true });
    const height = previewImage.info.height;
    // @ts-expect-error buffer
    preview.buffer = previewImage.data.buffer;

    const fileSize = previewImage.data.byteLength;

    return { preview, quality, width, height, fileSize };
  }

  private async createThumbnail(
    file: IFile,
    sharpImage: sharp.Sharp,
    metadata: sharp.Metadata,
    type: ImageType,
  ): Promise<{ thumbnail: IFile; quality: number; width: number; height: number; fileSize: number }> {
    const { quality, width } = IMAGE_CONFIG[type].thumbnail;

    const thumbnail: IFile = { ...file, fieldname: file.fieldname, mimetype: 'image/webp' };
    const thumbnailImage = await sharpImage
      .clone()
      .resize(width)
      .webp({ quality })
      .toBuffer({ resolveWithObject: true });
    const height = thumbnailImage.info.height;
    // @ts-expect-error buffer
    thumbnail.buffer = thumbnailImage.data.buffer;

    const fileSize = thumbnailImage.data.byteLength;

    return { thumbnail, quality, width, height, fileSize };
  }

  // async deleteUnusedFiles(): Promise<boolean> {
  //   const bucketId = await this.backblazeService.getListBucket('zictok-dev');
  //   const cloudItems = await this.backblazeService.getListFileName(bucketId);
  //   const files = await this.imageRepository.findAll({}, { select: ['key', 'previewKey', 'thumbKey'] });

  //   const localItems: string[] = [];

  //   for (const file of files) {
  //     const { key, previewKey, thumbKey, folder, previewFolder, thumbFolder } = file;

  //     if (key && folder) {
  //       localItems.push(`${folder}/${key}`);
  //     }

  //     if (previewKey && previewFolder) {
  //       localItems.push(`${previewFolder}/${previewKey}`);
  //     }

  //     if (thumbKey && thumbFolder) {
  //       localItems.push(`${thumbFolder}/${thumbKey}`);
  //     }
  //   }

  //   const cloudItemNames = cloudItems.map((item) => item.fileName);
  //   const removeFiles = cloudItemNames.filter((item: string) => !localItems.includes(item));
  //   const uniqueRemoveFiles = [...new Set(removeFiles as string[])];

  //   if (uniqueRemoveFiles.length === 0) {
  //     throw new BadRequestException('No files to delete');
  //   }

  //   const deleteObject = cloudItems.filter((object) => uniqueRemoveFiles.includes(object.fileName as string));
  //   await this.backblazeService.deleteFiles(deleteObject);

  //   // eslint-disable-next-line no-console
  //   console.log(deleteObject.map((d, index) => `${index + 1} • ${d.fileName}`).join('\n'));

  //   return true;
  // }

  async uploadFile(
    type: FileType,
    file: IFile,
    user: UserDocument,
    shippingAddress: ShippingAddress,
    trackingNumber: string,
    sourceUrl?: string,
  ): Promise<ResFileDto> {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (!file) {
      throw new BadRequestException('Upload file not found');
    }

    if (file.originalname.split('.').at(-1) !== 'pdf') {
      throw new BadRequestException('Only PDF files are allowed');
    }

    const sha1 = crypto.createHash('sha1');
    sha1.update(file.buffer);

    file.mimetype = 'application/pdf';

    const uploadedFile = await this.createLabelFile(
      type,
      file,
      user,
      sha1.digest('hex'),
      shippingAddress,
      trackingNumber,
      sourceUrl,
    );
    parseUrls(uploadedFile);

    return {
      _id: uploadedFile._id,
      fileName: uploadedFile.fileName,
      url: uploadedFile.url,
      status: uploadedFile.status,
    };
  }

  private async createLabelFile(
    type: FileType,
    file: IFile,
    user: UserDocument,
    sha1: string,
    shippingAddress: ShippingAddress,
    trackingNumber: string,
    sourceUrl?: string,
  ): Promise<FileDocument> {
    const data = new FormData();
    data.append('file_name', file.originalname);

    const writeFileAsync = promisify(fs.writeFile);

    const localFile = `${myNanoid()}.pdf`;

    const tempFilePath = `./tmp/${localFile}`;

    // Write the buffer to a temporary file
    await writeFileAsync(tempFilePath, file.buffer);

    // Create a ReadStream from the temporary file
    const fileStream = fs.createReadStream(tempFilePath);

    data.append('file_content', fileStream);

    // const { data: pdfOCRData } = await axios.post(`${this.configService.labelService.url}/ocr/pdf`, data, {
    //   headers: {
    //     'Content-Type': `multipart/form-data; boundary=${data.getBoundary()}`,
    //   },
    // });

    // if (pdfOCRData.status !== 'success') {
    //   throw new BadRequestException(pdfOCRData.code + ': ' + pdfOCRData.message);
    // }

    // const trackingNumber = pdfOCRData.scan_result[0].data.tracking_id;
    // const shippingAddress: ShippingAddress = {
    //   firstName: pdfOCRData.scan_result[0].data.user_info.name,
    //   lastName: '',
    //   addressLine1: pdfOCRData.scan_result[0].data.user_info.address,
    //   addressLine2: '',
    //   city: pdfOCRData.scan_result[0].data.user_info.city,
    //   zip: pdfOCRData.scan_result[0].data.user_info.zip,
    //   region: pdfOCRData.scan_result[0].data.user_info.state,
    //   country: 'US',
    // };

    const folder = FILE_CONFIG[type].folder;
    const fileId = myNanoid();

    let uploadedOriginal: UploadedFileDto;

    try {
      uploadedOriginal = await this.awsS3Service.uploadFile(
        fileId,
        file,
        this.configService.awsS3Config.imagesBucketName,
        folder + ORIGINAL_SUFFIX,
      );
      console.log('uploadedOriginal111', uploadedOriginal);
    } catch (error) {
      throw new InternalServerErrorException('Failed to upload file to S3: ' + (error as Error).message);
    }

    const fileData: FileEntity = {
      type,
      userId: user._id,
      key: uploadedOriginal.key,
      mimetype: file.mimetype,
      region: uploadedOriginal.region,
      objectId: uploadedOriginal.objectId,
      bucket: uploadedOriginal.bucket,
      fileSize: file.size,
      sha1,
      status: Status.Inactive,
      fileName: file.originalname,
      url: uploadedOriginal.url,
      sourceUrl,

      localFile,
      meta: {
        trackingNumber,
        carrier: 'USPS',
        shippingAddress,
      },
    };

    return await this.fileRepository.create(fileData);
  }

  async uploadXLSX(file: IFile, type: FileType) {
    const folder = FILE_CONFIG[type].folder;
    const fileId = myNanoid();

    const uploadedOriginal: UploadedFileDto = await this.awsS3Service.uploadFile(
      fileId,
      file,
      this.configService.awsS3Config.imagesBucketName,
      folder,
    );

    return uploadedOriginal;
  }

  async uploadPdf(file: IFile, type: FileType) {
    const folder = FILE_CONFIG[type].folder;
    const fileId = myNanoid();

    const uploadedOriginal: UploadedFileDto = await this.awsS3Service.uploadFile(
      fileId,
      file,
      this.configService.awsS3Config.imagesBucketName,
      folder,
    );

    return uploadedOriginal;
  }

  static getGDriveFileId(url: string) {
    let imageId;

    if (url.includes('/file/d/')) {
      imageId = url.split('/file/d/')[1].split('/')[0];
    } else if (url.includes('?id=')) {
      imageId = url.split('?id=')[1];

      if (imageId.includes('&')) {
        imageId = imageId.split('&')[0];
      }
    } else if (url.includes('&id=')) {
      imageId = url.split('&id=')[1];
    }

    return imageId;
  }

  private isPrivateIp(ip: string): boolean {
    if (!net.isIP(ip)) return false;
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (ip === '::1' || ip === '0.0.0.0') return true;
    return false;
  }

  private async validateUrl(rawUrl: string): Promise<void> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new BadRequestException('Invalid URL format');
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new BadRequestException('Only HTTP/HTTPS URLs are allowed');
    }
    const hostname = parsed.hostname;
    // Block directly if hostname is already an IP
    if (net.isIP(hostname)) {
      if (this.isPrivateIp(hostname)) {
        throw new BadRequestException('Requests to private/internal IPs are not allowed');
      }
      return;
    }
    // Resolve hostname and check resolved IPs
    const addresses = await new Promise<string[]>((resolve, reject) => {
      dns.resolve4(hostname, (err, addrs) => {
        if (err) return resolve([]);
        resolve(addrs);
      });
    });
    for (const addr of addresses) {
      if (this.isPrivateIp(addr)) {
        throw new BadRequestException('Requests to private/internal IPs are not allowed');
      }
    }
  }

  private async downloadFile(url: string, type: ImageType | FileType, externalId: string): Promise<IFile> {
    await this.validateUrl(url);

    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 30_000, // 30 seconds
      maxContentLength: 50 * 1024 * 1024, // 50MB max
    });

    const { headers, data } = response;

    const file: IFile = {
      encoding: 'base64',
      buffer: data,
      fieldname: 'file',
      mimetype: headers['content-type'],
      originalname: externalId + `${type === FileType.LabelFile ? '.pdf' : 'png'}`,
      size: Buffer.byteLength(data as Buffer),
    };

    return file;
  }

  async downloadAndUploadFile(
    url: string,
    type: FileType,
    externalId: string,
    user: UserDocument,
    trackingNumber: string,
  ) {
    const file = await this.downloadLimiter.schedule(() => this.downloadFile(url, type, externalId));

    return await this.uploadFile(type, file, user, {}, trackingNumber, url);
  }

  async downloadAndUploadImage(url: string, user: UserDocument, type: ImageType = ImageType.Artwork) {
    const externalId = `partner-${Date.now()}`;
    const file = await this.downloadLimiter.schedule(() => this.downloadFile(url, type, externalId));

    return await this.uploadImage(type, file, user);
  }

  // Chuẩn hoá design cho in (port từ documents/resizeDesign/prepare_print.py). Toàn bộ bằng sharp, không cần Python.
  // Ràng buộc CỨNG: file cuối KHÔNG vượt 37.99cm width × 57cm height @ 300 DPI (kể cả sau trim) — fit:'inside' luôn cap.
  // stretch=true  -> căng sát viền: auto-trim + width tối đa 37.99cm / height tối đa 57cm.
  // stretch=false -> resize thường: KHÔNG trim + width tối đa 37.99cm / height tối đa 57cm.
  private static readonly PRINT_DPI = 300;
  private static readonly PRINT_STRETCH_W_CM = 37.99;
  private static readonly PRINT_STRETCH_MAX_H_CM = 57;
  private static readonly PRINT_PLAIN_W_CM = 37.99;
  private static readonly PRINT_PLAIN_MAX_H_CM = 57;

  private static cmToPx(cm: number, dpi: number): number {
    return Math.round((cm / 2.54) * dpi);
  }

  // Photoshop đọc DPI của PNG từ chunk pHYs, NHƯNG nếu gặp chunk eXIf ĐỨNG TRƯỚC pHYs thì nó ngừng đọc pHYs
  // và tụt về 72 DPI. Vì vậy vẫn ghi kèm eXIf (cho tool chỉ đọc Exif) nhưng phải chèn NGAY SAU pHYs.
  private static readonly CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = (c & 1) === 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  private static crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) c = UploadService.CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // EXIF (TIFF little-endian): IFD0 gồm XResolution, YResolution (RATIONAL dpi/1) + ResolutionUnit=2 (inch).
  private static buildExifResolution(dpi: number): Buffer {
    const b = Buffer.alloc(66);
    let o = 0;
    b.write('II', o);
    o += 2;
    b.writeUInt16LE(42, o);
    o += 2;
    b.writeUInt32LE(8, o);
    o += 4; // IFD0 offset
    b.writeUInt16LE(3, o);
    o += 2; // 3 entries
    b.writeUInt16LE(0x011a, o);
    o += 2;
    b.writeUInt16LE(5, o);
    o += 2;
    b.writeUInt32LE(1, o);
    o += 4;
    b.writeUInt32LE(50, o);
    o += 4; // XResolution -> data@50
    b.writeUInt16LE(0x011b, o);
    o += 2;
    b.writeUInt16LE(5, o);
    o += 2;
    b.writeUInt32LE(1, o);
    o += 4;
    b.writeUInt32LE(58, o);
    o += 4; // YResolution -> data@58
    b.writeUInt16LE(0x0128, o);
    o += 2;
    b.writeUInt16LE(3, o);
    o += 2;
    b.writeUInt32LE(1, o);
    o += 4;
    b.writeUInt16LE(2, o);
    o += 2;
    b.writeUInt16LE(0, o);
    o += 2; // ResolutionUnit=2 inline
    b.writeUInt32LE(0, o);
    o += 4; // next IFD = 0
    b.writeUInt32LE(dpi, o);
    o += 4;
    b.writeUInt32LE(1, o);
    o += 4; // XRes = dpi/1
    b.writeUInt32LE(dpi, o);
    o += 4;
    b.writeUInt32LE(1, o); // YRes = dpi/1
    return b;
  }

  private static makePngChunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(UploadService.crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crc]);
  }

  // Chuẩn hoá metadata DPI của PNG cho Photoshop:
  //  - XOÁ mọi chunk eXIf sẵn có (sharp có thể carry Exif của ảnh gốc, vd resolution 700 dpi -> đọc sai).
  //  - Chèn DUY NHẤT một eXIf=dpi NGAY SAU pHYs (đặt trước pHYs sẽ khiến Photoshop bỏ pHYs, về 72 DPI).
  private static injectPngExifResolution(png: Buffer, dpi: number): Buffer {
    const isPng = png.length > 8 && png.readUInt32BE(0) === 0x89504e47;
    if (!isPng) return png;

    const exifChunk = UploadService.makePngChunk('eXIf', UploadService.buildExifResolution(dpi));
    const sig = png.subarray(0, 8);
    const out: Buffer[] = [sig];

    let offset = 8;
    let physSeen = false;
    let injected = false;
    let ihdrPassed = false;

    while (offset < png.length) {
      const len = png.readUInt32BE(offset);
      const type = png.toString('ascii', offset + 4, offset + 8);
      const chunkEnd = offset + 12 + len;
      const chunk = png.subarray(offset, chunkEnd);

      if (type === 'eXIf') {
        offset = chunkEnd; // bỏ eXIf cũ
        continue;
      }

      out.push(chunk);

      if (type === 'IHDR') ihdrPassed = true;
      if (type === 'pHYs') {
        physSeen = true;
        out.push(exifChunk); // chèn ngay sau pHYs
        injected = true;
      }
      // Fallback: không có pHYs -> chèn ngay sau IHDR (trước data)
      if (!physSeen && !injected && ihdrPassed && (type === 'IDAT' || type === 'IEND')) {
        out.splice(out.length - 1, 0, exifChunk);
        injected = true;
      }

      offset = chunkEnd;
      if (type === 'IEND') break;
    }

    return Buffer.concat(out);
  }

  // ===== Temp store cho candidate resize (KHÔNG upload CDN khi resize — chỉ upload khi user bấm Thay thế) =====
  // Meta sidecar (<tempId>.json) để commit dựng lại được ImageEntity mà không cần resize lại.
  // Trong đó sourceImageId = ảnh gốc khách -> ảnh cũ LUÔN được giữ lại trong DB để đối chiếu về sau.
  // Mỗi candidate = 3 file trong tmpdir: <tempId>.png (bản in, đã inject eXIf), <tempId>.webp (preview), <tempId>.json (meta).
  private static readonly RESIZE_TEMP_DIR = path.join(os.tmpdir(), 'hasaprint-resize');
  private static readonly RESIZE_TEMP_TTL_MS = 24 * 60 * 60 * 1000; // 24h — quá hạn coi như user đã Hủy

  // Lưu trữ LÂU DÀI cho bản in đã Thay thế. Mặc định nằm trong HOME (sống sót qua deploy/xoá thư mục app);
  // VPS nên set PRINT_READY_DIR (vd /data/hasaprint/print-ready) và đưa vào diện backup.
  private static readonly PRINT_READY_DIR =
    process.env.PRINT_READY_DIR || path.join(os.homedir(), 'hasaprint-data', 'print-ready');

  // Đường dẫn tuyệt đối của 1 file print-ready từ localPath tương đối lưu trong DB.
  printReadyAbsolutePath(localPath: string): string {
    return path.join(UploadService.PRINT_READY_DIR, localPath);
  }

  private resizeTempPath(tempId: string, ext: 'png' | 'webp' | 'json'): string {
    return path.join(UploadService.RESIZE_TEMP_DIR, `${tempId}.${ext}`);
  }

  // Dọn rác lazy (gọi mỗi lần resize, không cần timer): xoá file temp quá TTL.
  private async cleanupResizeTemp(): Promise<void> {
    try {
      const entries = await fs.promises.readdir(UploadService.RESIZE_TEMP_DIR);
      const now = Date.now();

      await Promise.all(
        entries.map(async (name) => {
          const filePath = path.join(UploadService.RESIZE_TEMP_DIR, name);
          const stat = await fs.promises.stat(filePath).catch(() => null);

          if (stat && now - stat.mtimeMs > UploadService.RESIZE_TEMP_TTL_MS) {
            await fs.promises.unlink(filePath).catch(() => undefined);
          }
        }),
      );
    } catch {
      // dir chưa tồn tại -> không có gì để dọn
    }
  }

  // Tải bytes ảnh gốc (Drive trực tiếp hoặc CDN) rồi resize chuẩn in -> lưu TEMP + trả preview base64 (chưa đụng CDN/DB).
  // target: khổ + DPI đích — mặc định khổ design (37.99×57 @300); mockup truyền {widthCm:20, maxHeightCm:20, dpi:200}.
  async resizeDesignFromUrl(
    sourceUrl: string,
    user: UserDocument,
    sourceImageId: string,
    fileName: string,
    stretch: boolean,
    target?: { widthCm: number; maxHeightCm: number; dpi: number },
  ): Promise<{ candidate: ResizeCandidate; trimmed: boolean; heightCapped: boolean; upscaled: boolean }> {
    await this.validateUrl(sourceUrl);

    const response = await axios.get(sourceUrl, {
      responseType: 'arraybuffer',
      timeout: 60_000,
      maxContentLength: 200 * 1024 * 1024, // 200MB (ảnh in độ phân giải cao)
    });

    return await this.resizeDesignForPrint(
      Buffer.from(response.data as ArrayBuffer),
      user,
      sourceImageId,
      fileName,
      stretch,
      target,
    );
  }

  private async resizeDesignForPrint(
    sourceBuffer: Buffer,
    user: UserDocument,
    sourceImageId: string,
    fileName: string,
    stretch: boolean,
    target?: { widthCm: number; maxHeightCm: number; dpi: number },
  ): Promise<{ candidate: ResizeCandidate; trimmed: boolean; heightCapped: boolean; upscaled: boolean }> {
    const DPI = target?.dpi ?? UploadService.PRINT_DPI;
    const TARGET_W = UploadService.cmToPx(
      target?.widthCm ?? (stretch ? UploadService.PRINT_STRETCH_W_CM : UploadService.PRINT_PLAIN_W_CM),
      DPI,
    );
    const MAX_H = UploadService.cmToPx(
      target?.maxHeightCm ?? (stretch ? UploadService.PRINT_STRETCH_MAX_H_CM : UploadService.PRINT_PLAIN_MAX_H_CM),
      DPI,
    );
    const sharpOpts = { limitInputPixels: false, unlimited: true } as const;

    // metadata() chỉ đọc header (rẻ), không decode toàn bộ.
    const originalMeta = await sharp(sourceBuffer, sharpOpts).metadata();

    if (!originalMeta.width || !originalMeta.height) {
      throw new BadRequestException('Cannot read source image dimensions');
    }

    // 1) Auto-trim viền thừa — CHỈ khi stretch. Lấy luôn kích thước sau trim từ info (không decode lại).
    let trimmed = false;
    let workBuffer = sourceBuffer;
    let srcW = originalMeta.width;
    let srcH = originalMeta.height;

    if (stretch) {
      try {
        const trimResult = await sharp(sourceBuffer, sharpOpts)
          .trim({ threshold: 12 })
          .toBuffer({ resolveWithObject: true });

        if (trimResult.info.width !== originalMeta.width || trimResult.info.height !== originalMeta.height) {
          trimmed = true;
          workBuffer = trimResult.data;
          srcW = trimResult.info.width;
          srcH = trimResult.info.height;
        }
      } catch {
        // trim thất bại (ảnh 1 màu...) -> giữ nguyên ảnh gốc
      }
    }

    // 2) Fit trong khung [TARGET_W × MAX_H], GIỮ TỈ LỆ, KHÔNG crop: kéo width tới TARGET_W nếu height chưa kịch MAX_H;
    //    nếu height kịch trước -> dừng ở height = MAX_H, width < TARGET_W (fit:'inside', enlarge để kéo full).
    // Sinh PNG in + preview webp SONG SONG, mỗi cái decode source đúng 1 lần (không re-decode PNG output, không thumbnail).
    const [printOut, previewOut] = await Promise.all([
      sharp(workBuffer, sharpOpts)
        .resize({ width: TARGET_W, height: MAX_H, fit: 'inside', kernel: 'lanczos3' })
        .withMetadata({ density: DPI })
        .png({ compressionLevel: 3 }) // level thấp -> encode PNG 34MP nhanh hơn nhiều (file to hơn chút, chỉ tải 1 lần)
        .toBuffer({ resolveWithObject: true }),
      sharp(workBuffer, sharpOpts)
        .resize({ width: 640, height: 960, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true }),
    ]);

    const outW = printOut.info.width;
    const heightCapped = outW < TARGET_W; // fit-inside: width chưa chạm đích -> height là ràng buộc
    const upscaled = outW > srcW; // đã phóng to so với ảnh gốc (sau trim)

    // Chèn eXIf resolution để Photoshop hiển thị đúng 300 DPI (nếu không nó mặc định 72 -> ảnh 40cm bị hiện ~166cm).
    const printData = UploadService.injectPngExifResolution(printOut.data, DPI);

    // Lưu candidate ra TEMP thay vì upload CDN — CDN chỉ nhận file khi user bấm Thay thế (commitResizedDesign).
    await fs.promises.mkdir(UploadService.RESIZE_TEMP_DIR, { recursive: true });
    this.cleanupResizeTemp().catch(() => undefined);

    const tempId = myNanoid();
    const meta: ResizeTempMeta = {
      sourceImageId,
      fileName,
      stretch,
      dpi: DPI,
      width: printOut.info.width,
      height: printOut.info.height,
      previewWidth: previewOut.info.width,
      previewHeight: previewOut.info.height,
      createdById: user._id,
    };

    await Promise.all([
      fs.promises.writeFile(this.resizeTempPath(tempId, 'png'), printData),
      fs.promises.writeFile(this.resizeTempPath(tempId, 'webp'), previewOut.data),
      fs.promises.writeFile(this.resizeTempPath(tempId, 'json'), JSON.stringify(meta)),
    ]);

    const candidate: ResizeCandidate = {
      tempId,
      previewDataUri: `data:image/webp;base64,${previewOut.data.toString('base64')}`,
      width: printOut.info.width,
      height: printOut.info.height,
      dpi: DPI,
      fileSize: printData.byteLength,
      fileName: `${fileName.replace(/\.[^./]+$/, '')}_${stretch ? 'stretch' : 'fit'}_${DPI}dpi.png`,
    };

    return { candidate, trimmed, heightCapped, upscaled };
  }

  // Đọc file PNG in + meta của candidate temp (cho nút "Tải file" trước khi Thay thế). Temp mất/hết hạn -> 400.
  async readResizeTemp(tempId: string): Promise<{ printData: Buffer; meta: ResizeTempMeta }> {
    if (!/^[\w-]{6,64}$/.test(tempId)) {
      throw new BadRequestException('tempId không hợp lệ');
    }

    const [printData, metaRaw] = await Promise.all([
      fs.promises.readFile(this.resizeTempPath(tempId, 'png')).catch(() => null),
      fs.promises.readFile(this.resizeTempPath(tempId, 'json'), 'utf8').catch(() => null),
    ]);

    if (!printData || !metaRaw) {
      throw new BadRequestException('Ảnh resize đã hết hạn hoặc không tồn tại — hãy bấm Resize lại');
    }

    return { printData, meta: JSON.parse(metaRaw) as ResizeTempMeta };
  }

  // Commit candidate temp -> MOVE sang lưu trữ LOCAL lâu dài (PRINT_READY_DIR/YYYY/MM/) + tạo ImageEntity storage='local'.
  // KHÔNG upload CDN. remoteName = tên chuẩn sẽ dùng khi đẩy hệ thống ngoài (caller tính từ barcode + mặt in).
  async commitResizedDesign(tempId: string, user: UserDocument, remoteName: string): Promise<ImageDocument> {
    if (!/^[\w-]{6,64}$/.test(tempId)) {
      throw new BadRequestException('tempId không hợp lệ');
    }

    const [printData, previewData, metaRaw] = await Promise.all([
      fs.promises.readFile(this.resizeTempPath(tempId, 'png')).catch(() => null),
      fs.promises.readFile(this.resizeTempPath(tempId, 'webp')).catch(() => null),
      fs.promises.readFile(this.resizeTempPath(tempId, 'json'), 'utf8').catch(() => null),
    ]);

    if (!printData || !previewData || !metaRaw) {
      throw new BadRequestException('Ảnh resize đã hết hạn hoặc không tồn tại — hãy bấm Resize lại');
    }

    const meta = JSON.parse(metaRaw) as ResizeTempMeta;
    const imageId = myNanoid();
    const baseName = meta.fileName.replace(/\.[^./]+$/, '');

    // Thư mục theo năm/tháng cho dễ quản lý/backup. Ghi bằng buffer đã đọc (temp có thể khác filesystem, không rename được).
    const now = new Date();
    const subDir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}`;
    const localPath = `${subDir}/${imageId}.png`;
    const previewLocalPath = `${subDir}/${imageId}_preview.webp`;

    await fs.promises.mkdir(path.join(UploadService.PRINT_READY_DIR, subDir), { recursive: true });
    await Promise.all([
      fs.promises.writeFile(this.printReadyAbsolutePath(localPath), printData),
      fs.promises.writeFile(this.printReadyAbsolutePath(previewLocalPath), previewData),
    ]);

    const sha1 = crypto.createHash('sha1').update(printData).digest('hex');

    const imageData: ImageEntity = {
      type: ImageType.Artwork,
      userId: user._id,
      mimetype: 'image/png',
      fileSize: printData.byteLength,
      sha1,
      status: Status.Active,
      fileName: `${baseName}_${meta.stretch ? 'stretch' : 'fit'}_${meta.dpi}dpi.png`,
      folderId: '',
      width: meta.width,
      height: meta.height,
      dpi: meta.dpi,

      // Các field bắt buộc theo schema R2 — với storage local dùng placeholder, nguồn sự thật là localPath.
      key: `local/${localPath}`, // unique vì localPath chứa imageId
      url: `local/${localPath}`,
      bucket: 'local',
      region: 'local',
      objectId: imageId,
      previewKey: `local/${previewLocalPath}`,
      previewUrl: `local/${previewLocalPath}`,
      previewObjectId: `${imageId}_preview`,
      previewQuality: 80,
      previewWidth: meta.previewWidth,
      previewHeight: meta.previewHeight,
      previewFileSize: previewData.byteLength,

      isPrintReady: true,
      sourceImageId: meta.sourceImageId,

      storage: 'local',
      localPath,
      previewLocalPath,
      remoteName,
    };

    const image = await this.imageRepository.create(imageData);

    // Xoá temp sau khi commit (best-effort, quên cũng có cleanup TTL lo).
    await Promise.all(
      (['png', 'webp', 'json'] as const).map((ext) =>
        fs.promises.unlink(this.resizeTempPath(tempId, ext)).catch(() => undefined),
      ),
    );

    return image;
  }

  // Đọc bytes bản in print-ready từ lưu trữ local (cho flow đẩy lên hệ thống ngoài).
  async readPrintReadyFile(localPath: string): Promise<Buffer> {
    return await fs.promises.readFile(this.printReadyAbsolutePath(localPath));
  }

  // Xoá file local của 1 ảnh print-ready (khi bị resize + Thay thế đè bằng bản mới). Best-effort.
  async deleteLocalPrintReadyFiles(image: { localPath?: string; previewLocalPath?: string }): Promise<void> {
    await Promise.all(
      [image.localPath, image.previewLocalPath]
        .filter((p): p is string => !!p)
        .map((p) => fs.promises.unlink(this.printReadyAbsolutePath(p)).catch(() => undefined)),
    );
  }

  // Dọn rác PRINT_READY_DIR theo tuổi (cron PRINT-READY-CLEANUP, 02:15 hàng ngày) — trước đây thư mục này
  // KHÔNG có cơ chế dọn nào, file tích tụ vô hạn theo số đơn -> đầy đĩa VPS.
  // Xoá theo TUỔI (createdAt của ImageEntity, tính từ lúc "Thay thế" commit) quá PRINT_READY_RETENTION_DAYS
  // (mặc định 1 ngày) — KHÔNG quan tâm đã đẩy orbit thành công hay chưa, vì dedupe/"đã có design" chỉ dựa vào
  // URL trong `orbitUploads` (xem OrderService.pushOneImageToOrbit), không phụ thuộc file local còn hay mất.
  // Đánh đổi đã CHẤP NHẬN (10/2026): nếu 1 đơn soát xong nhưng quá 1 ngày sau mới thực sự đẩy ("Đi đơn"/"Đẩy
  // lại"), file bản-in-đã-resize có thể đã bị dọn -> doPushOneImageToOrbitInner tự fallback tải ẢNH GỐC CHƯA
  // resize để đẩy (không đúng khổ/DPI in). Audit được qua field `orbitUploads.usedPrintReady` (false = đã rơi
  // vào trường hợp này). Sau khi xoá, CLEAR localPath/previewLocalPath trong DB để khớp thực tế trên đĩa.
  async cleanupOldPrintReadyFiles(retentionDays: number): Promise<{ scanned: number; deleted: number }> {
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const images = await this.imageRepository.findAll({
      isPrintReady: true,
      storage: 'local',
      localPath: { $exists: true, $ne: '' },
      createdAt: { $lte: cutoff },
    });

    let deleted = 0;

    for (const image of images) {
      // eslint-disable-next-line no-await-in-loop
      await this.deleteLocalPrintReadyFiles(image);
      // eslint-disable-next-line no-await-in-loop
      await this.imageRepository.updateMany({ _id: image._id }, { localPath: '', previewLocalPath: '' });
      deleted += 1;
    }

    return { scanned: images.length, deleted };
  }

  // Repository trả object thường khi lean (mặc định của findAll/findOne), document Mongoose khi create
  private plainImage(image: ImageDocument | (ImageEntity & { _id: string })): ImageEntity & { _id: string } {
    const doc = image as { toObject?: () => ImageEntity & { _id: string } };

    return typeof doc.toObject === 'function' ? doc.toObject() : (image as ImageEntity & { _id: string });
  }

  private toResImage(image: ImageDocument | (ImageEntity & { _id: string })): ResImageDto {
    const parsed = { ...this.plainImage(image) } as ImageDocument;
    parseUrls(parsed);

    return {
      _id: parsed._id,
      fileName: parsed.fileName,
      url: parsed.url,
      previewUrl: parsed.previewUrl,
      thumbUrl: parsed.thumbUrl,
      status: parsed.status,
    };
  }

  // Bản ghi ảnh đầy đủ (kèm link CDN tuyệt đối) để Copy sản phẩm sang môi trường khác
  async exportImageRecords(ids: string[]): Promise<Array<ImageRecord & { _id: string }>> {
    const images = await this.imageRepository.findAll<ImageDocument>({ _id: { $in: ids } });
    const byId = new Map(images.map((image) => [String(image._id), image]));

    return ids
      .map((id) => byId.get(id))
      .filter((image): image is ImageDocument => !!image)
      .map((image) => {
        const raw = this.plainImage(image);

        return {
          _id: String(raw._id),
          key: raw.key,
          bucket: raw.bucket,
          region: raw.region,
          objectId: raw.objectId,
          mimetype: raw.mimetype,
          fileName: raw.fileName,
          sha1: raw.sha1,
          width: raw.width,
          height: raw.height,
          dpi: raw.dpi,
          fileSize: raw.fileSize,
          url: raw.url,
          previewKey: raw.previewKey,
          previewObjectId: raw.previewObjectId,
          previewWidth: raw.previewWidth,
          previewHeight: raw.previewHeight,
          previewQuality: raw.previewQuality,
          previewUrl: raw.previewUrl,
          previewFileSize: raw.previewFileSize,
          thumbKey: raw.thumbKey,
          thumbObjectId: raw.thumbObjectId,
          thumbWidth: raw.thumbWidth,
          thumbHeight: raw.thumbHeight,
          thumbQuality: raw.thumbQuality,
          thumbUrl: raw.thumbUrl,
          thumbFileSize: raw.thumbFileSize,
          cdnUrl: this.toResImage(raw).url,
        };
      });
  }

  // Paste sản phẩm: tạo ảnh ở môi trường này từ bản ghi ảnh của môi trường khác.
  // 1) đã có ảnh cùng key -> dùng lại; 2) cùng bucket + file còn trên CDN -> tạo bản ghi trỏ file đó (không upload);
  // 3) còn lại -> tải ảnh gốc từ CDN HasaPrint rồi upload như ảnh thường.
  async importImageRecords(user: UserDocument, images: ImageRecord[]): Promise<ImportImageRecordResult[]> {
    const bucket = this.configService.awsS3Config.imagesBucketName;
    const cdnHost = new URL(this.configService.cdn.url).host;

    const results: ImportImageRecordResult[] = [];

    for (const record of images) {
      try {
        const existing = await this.imageRepository.findOne<ImageDocument>({ key: record.key });

        if (existing) {
          results.push({ key: record.key, image: this.toResImage(existing), mode: 'reused', error: null });
          continue;
        }

        const { cdnUrl, ...fields } = record;
        const sameBucket = record.bucket === bucket;
        const linkedUrl = sameBucket
          ? this.toResImage({ ...fields, _id: '' } as ImageEntity & { _id: string }).url
          : '';

        if (sameBucket && (await this.urlExists(linkedUrl))) {
          const created = await this.imageRepository.create<ImageDocument>({
            ...fields,
            type: ImageType.ProductImage,
            userId: user._id,
            status: Status.Inactive,
            folderId: '',
          });
          results.push({ key: record.key, image: this.toResImage(created), mode: 'linked', error: null });
          continue;
        }

        if (new URL(cdnUrl).host !== cdnHost) {
          results.push({ key: record.key, image: null, mode: null, error: 'Ảnh không nằm trên CDN HasaPrint' });
          continue;
        }

        const resp = await axios.get(cdnUrl, {
          responseType: 'arraybuffer',
          timeout: 30_000,
          maxContentLength: 50 * 1024 * 1024,
        });
        const buffer = Buffer.from(resp.data as ArrayBuffer);
        const image = await this.uploadImage(
          ImageType.ProductImage,
          {
            encoding: '7bit',
            buffer,
            fieldname: 'file',
            mimetype: record.mimetype,
            originalname: record.fileName || `${myNanoid(10)}.jpg`,
            size: buffer.byteLength,
          },
          user,
        );
        results.push({ key: record.key, image, mode: 'uploaded', error: null });
      } catch (error) {
        results.push({
          key: record.key,
          image: null,
          mode: null,
          error: (error as Error).message || 'Import ảnh thất bại',
        });
      }
    }

    return results;
  }

  private async urlExists(url: string): Promise<boolean> {
    try {
      const resp = await axios.head(url, { timeout: 15_000, validateStatus: () => true });

      return resp.status >= 200 && resp.status < 300;
    } catch {
      return false;
    }
  }
}

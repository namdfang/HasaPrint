import React, { useCallback, useEffect, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Spin, Tooltip, Checkbox, Input as AntInput, Select } from '@/components/compat';
import { toast } from 'sonner';
import { Bug, Camera, ClipboardPaste, Lightbulb, Sparkles, Upload, X } from '@/components/icons';
import { FeedbackType, ImageType } from 'shared';

import { RepositoryRemote } from '@/services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { handleAxiosError } from '@/utils';

interface UploadedImage {
  _id: string;
  url: string;
  previewUrl?: string;
  thumbUrl?: string;
}

interface FeedbackFormProps {
  onSuccess: () => void;
}

const TYPE_OPTIONS = [
  { value: FeedbackType.Bug, label: 'Bug — Sếp tóm được con bọ rồi nè', icon: <Bug size={14} /> },
  { value: FeedbackType.Feature, label: 'Tính năng mới — Sếp có idea xịn', icon: <Sparkles size={14} /> },
  { value: FeedbackType.Improvement, label: 'Cải tiến — Làm vầy cho hay hơn nè', icon: <Lightbulb size={14} /> },
  { value: FeedbackType.Compliment, label: 'Khen — Đội dev xịn quá ạ', icon: <Sparkles size={14} /> },
  { value: FeedbackType.Other, label: 'Khác — Sếp chỉ muốn tâm sự', icon: <Camera size={14} /> },
];

const PLACEHOLDERS = [
  'Bug khó chịu? Tính năng còn ngu? Idea điên rồ? Sếp cứ trút hết vào đây cho em...',
  'Chỗ nào bấm xong không hoạt động? Chỗ nào nhìn xấu? Sếp kể ra hết em nghe nhé.',
  'Sếp mô tả càng chi tiết, em càng dễ fix. Em hứa không cắn đâu ạ.',
];

const feedbackSchema = z.object({
  type: z.nativeEnum(FeedbackType, { required_error: 'Sếp chọn 1 cái cho em dễ phân loại nhé' }),
  title: z.string().optional(),
  content: z.string().min(1, 'Sếp viết gì đó đi, không thì em fix bằng cảm xúc à?'),
  isAnonymous: z.boolean(),
});

type FeedbackValues = z.infer<typeof feedbackSchema>;

const FeedbackForm: React.FC<FeedbackFormProps> = ({ onSuccess }) => {
  const form = useForm<FeedbackValues>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: { type: FeedbackType.Bug, title: '', content: '', isAnonymous: false },
  });
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const placeholder = PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)];

  const uploadFiles = useCallback(async (files: File[]) => {
    if (!files.length) return;
    const imageFiles = files.filter((file) => file.type.startsWith('image/'));

    if (!imageFiles.length) {
      toast.warning('Em chỉ nhận ảnh thôi sếp ạ, file khác em không hiểu đâu.');

      return;
    }

    setUploading(true);
    try {
      const uploaded = await Promise.all(
        imageFiles.map(async (file) => {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('type', ImageType.Feedback);
          const resp = await RepositoryRemote.upload.uploadImage('', formData);

          return resp.data.data as UploadedImage;
        }),
      );

      setImages((prev) => [...prev, ...uploaded]);
      toast.success(`Em đã thêm ${uploaded.length} ảnh cho sếp rồi ạ.`);
    } catch (error) {
      handleAxiosError(error);
    }
    setUploading(false);
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (!event.clipboardData) return;
      const files: File[] = [];

      for (const item of event.clipboardData.items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();

          if (file) files.push(file);
        }
      }

      if (files.length) {
        event.preventDefault();
        uploadFiles(files);
      }
    };

    document.addEventListener('paste', onPaste);

    return () => document.removeEventListener('paste', onPaste);
  }, [uploadFiles]);

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const files = [...(event.dataTransfer.files || [])];
    uploadFiles(files);
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files || [])];
    uploadFiles(files);

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img._id !== id));
  };

  const onFinish = async (values: FeedbackValues) => {
    setSubmitting(true);
    try {
      await RepositoryRemote.feedback.createFeedback({
        ...values,
        imageIds: images.map((img) => img._id),
      });
      toast.success('Em ghi nhận rồi! Cảm ơn sếp đã chỉ điểm cho đội dev.');
      form.reset();
      setImages([]);
      onSuccess();
    } catch (error) {
      handleAxiosError(error);
    }
    setSubmitting(false);
  };

  return (
    <div>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onFinish)} className="flex flex-col gap-5">
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sếp muốn nói về gì hôm nay?</FormLabel>
              <FormControl>
                <Select
                  value={field.value}
                  onChange={field.onChange}
                  options={TYPE_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: (
                      <div className="flex items-center gap-2">
                        {opt.icon}
                        <span>{opt.label}</span>
                      </div>
                    ),
                  }))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tiêu đề (cho có không khí thôi — sếp không nhập cũng được)</FormLabel>
              <FormControl>
                <Input maxLength={200} placeholder="Vd: Bấm nút Save là xong" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sếp kể chi tiết hộ em</FormLabel>
              <FormControl>
                <AntInput.TextArea
                  rows={5}
                  maxLength={5000}
                  showCount
                  placeholder={placeholder}
                  value={field.value}
                  onChange={field.onChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-2">
          <Label>Ảnh minh họa cho em thấy (kéo thả, dán Ctrl+V, hoặc click upload)</Label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-lg p-4 transition-colors ${
              isDragOver ? 'border-primary bg-primary-50' : 'border-gray-300'
            }`}
          >
            <Spin spinning={uploading}>
              {images.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-4 text-gray-500">
                  <ClipboardPaste size={28} />
                  <p className="text-sm">Sếp dán ảnh từ clipboard (Ctrl+V), kéo thả vào đây, hoặc bấm nút bên dưới ạ</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                  {images.map((img) => (
                    <div key={img._id} className="relative group">
                      <ImagePeek
                        src={img.thumbUrl || img.url}
                        previewSrc={img.previewUrl || img.url}
                        width="100%"
                        height={100}
                        className="object-cover rounded-md"
                      />
                      <Tooltip title="Xóa">
                        <button
                          type="button"
                          onClick={() => removeImage(img._id)}
                          className="absolute top-1 border-none cursor-pointer px-2 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X size={12} className='mt-1'/>
                        </button>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-center mt-3">
                <Button onClick={() => fileInputRef.current?.click()} icon={<Upload size={14} />}>
                  Sếp chọn ảnh từ máy
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  className="hidden"
                  style={{ display: 'none' }}
                  onChange={handleFileSelect}
                />
              </div>
            </Spin>
          </div>
        </div>

        <FormField
          control={form.control}
          name="isAnonymous"
          render={({ field }) => (
            <FormItem>
              <FormControl>
                <Checkbox checked={field.value} onChange={(e) => field.onChange(e.target.checked)}>
                  Sếp muốn giấu mặt? Tick vào đây gửi ẩn danh
                </Checkbox>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="primary" htmlType="submit" loading={submitting} block size="large">
          Gửi cho em xử lý
        </Button>
        </form>
      </Form>
    </div>
  );
};

export default FeedbackForm;

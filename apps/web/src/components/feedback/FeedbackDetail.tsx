import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Spin, Tag, Tooltip, Drawer, Input, Select } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { toast } from 'sonner';
import { Bot, EyeOff, ImagePlus, MessageSquare, RefreshCw, Send, ShieldCheck, User as UserIcon, X } from '@/components/icons';
import { FeedbackStatus, FeedbackType, ImageType, RoleType, type Feedback, type FeedbackReply } from 'shared';

import { RepositoryRemote } from '@/services';
import { useAuthStore } from '@/store/authStore';
import { formatDate, handleAxiosError } from '@/utils';

const TYPE_COLORS: Record<FeedbackType, string> = {
  [FeedbackType.Bug]: 'red',
  [FeedbackType.Feature]: 'blue',
  [FeedbackType.Improvement]: 'purple',
  [FeedbackType.Compliment]: 'gold',
  [FeedbackType.Other]: 'default',
};

const STATUS_OPTIONS = [
  { value: FeedbackStatus.Open, label: 'Open' },
  { value: FeedbackStatus.InProgress, label: 'In Progress' },
  { value: FeedbackStatus.Resolved, label: 'Resolved' },
  { value: FeedbackStatus.Closed, label: 'Closed' },
];

const AUTO_REFRESH_MS = 5 * 60 * 1000;

interface UploadedImage {
  _id: string;
  url: string;
  previewUrl?: string;
  thumbUrl?: string;
}

interface FeedbackDetailProps {
  feedback: Feedback;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

const FeedbackDetail: React.FC<FeedbackDetailProps> = ({ feedback, isOpen, onClose, onUpdated }) => {
  const { profile } = useAuthStore();
  const isAdmin = (profile?.role.name === RoleType.Admin || profile?.role.name === RoleType.SuperAdmin);
  const isOwner = profile?._id === feedback.userId;
  const canReply = isAdmin || isOwner;

  const [replyContent, setReplyContent] = useState('');
  const [replyImages, setReplyImages] = useState<UploadedImage[]>([]);
  const [uploadingReply, setUploadingReply] = useState(false);
  const [savingReply, setSavingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await onUpdated();
    } finally {
      setRefreshing(false);
    }
  }, [onUpdated]);

  useEffect(() => {
    if (!isOpen) return;
    const interval = setInterval(() => {
      onUpdated();
    }, AUTO_REFRESH_MS);

    return () => clearInterval(interval);
  }, [isOpen, onUpdated]);

  useEffect(() => {
    setReplyContent('');
    setReplyImages([]);
  }, [feedback._id]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [feedback.replies?.length]);

  const uploadFiles = useCallback(async (files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));

    if (!imageFiles.length) return;

    setUploadingReply(true);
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
      setReplyImages((prev) => [...prev, ...uploaded]);
    } catch (error) {
      handleAxiosError(error);
    }
    setUploadingReply(false);
  }, []);

  useEffect(() => {
    if (!isOpen || !canReply) return;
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
  }, [isOpen, canReply, uploadFiles]);

  const handleReply = async () => {
    if (!replyContent.trim() && !replyImages.length) {
      toast.warning(isAdmin ? 'Admin gõ gì hoặc đính kèm ảnh đi nào' : 'Sếp viết gì hoặc gửi ảnh đi nào');

      return;
    }

    setSavingReply(true);
    try {
      await RepositoryRemote.feedback.replyFeedback(feedback._id as string, {
        content: replyContent.trim() || '(không có nội dung)',
        imageIds: replyImages.map((img) => img._id),
      });
      toast.success('Đã gửi');
      setReplyContent('');
      setReplyImages([]);
      onUpdated();
    } catch (error) {
      handleAxiosError(error);
    }
    setSavingReply(false);
  };

  const handleChangeStatus = async (status: FeedbackStatus) => {
    setUpdatingStatus(true);
    try {
      await RepositoryRemote.feedback.updateFeedbackStatus(feedback._id as string, { status });
      toast.success('Đã cập nhật trạng thái');
      onUpdated();
    } catch (error) {
      handleAxiosError(error);
    }
    setUpdatingStatus(false);
  };

  const removeReplyImage = (id: string) => {
    setReplyImages((prev) => prev.filter((img) => img._id !== id));
  };

  const isAnon = feedback.isAnonymous;

  const renderBubble = (
    key: string,
    isMine: boolean,
    isAdminReply: boolean,
    name: string | undefined,
    timestamp: string | Date | undefined,
    content: string,
    images?: { _id?: string; url: string; previewUrl?: string; thumbUrl?: string }[],
  ) => (
    <div key={key} className={`flex gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
          isAdminReply
            ? 'bg-primary-100 text-primary'
            : isAnon
              ? 'bg-stone-700 text-gray-300'
              : 'bg-gray-200 text-gray-600'
        }`}
      >
        {isAdminReply ? <ShieldCheck size={16} /> : <UserIcon size={16} />}
      </div>
      <div className={`max-w-[80%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
        <div
          className={`px-3 py-2 rounded-2xl ${
            isMine
              ? 'bg-primary text-white rounded-tr-sm'
              : isAnon
                ? 'bg-stone-700 text-gray-100 rounded-tl-sm'
                : 'bg-gray-100 text-gray-800 rounded-tl-sm'
          }`}
        >
          <p className="whitespace-pre-wrap break-words mb-0">{content}</p>
          {images && images.length > 0 && (
            <div className="mt-2" onClick={(e) => e.stopPropagation()}>
              <div className="grid grid-cols-3 gap-1">
                {images.map((img, i) => (
                  <ImagePeek
                    key={img._id || i}
                    src={img.thumbUrl || img.url}
                    previewSrc={img.previewUrl || img.url}
                    size={80}
                    className="object-cover rounded-md"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="text-[10px] text-gray-400 mt-0.5 flex gap-1 items-center">
          <span>
            {isAdminReply
              ? 'Admin'
              : name || (feedback.isAnonymous ? 'Sếp ẩn danh' : 'Sếp')}
          </span>
          {isAdminReply && <Bot size={10} />}
          <span>•</span>
          <span>{timestamp ? formatDate(timestamp as unknown as string) : ''}</span>
        </div>
      </div>
    </div>
  );

  const replies: FeedbackReply[] = feedback.replies || [];

  return (
    <Drawer
      title={
        <span className="flex items-center gap-2">
          Chi tiết feedback
          {isAnon && (
            <Tag color="default" className="m-0 flex items-center gap-1 bg-stone-800 text-gray-100 border-stone-700">
              <EyeOff size={12} /> Chế độ ẩn danh
            </Tag>
          )}
        </span>
      }
      open={isOpen}
      onClose={onClose}
      width={640}
      destroyOnClose
      extra={
        <Tooltip title="Làm mới (tự refresh mỗi 5 phút)">
          <Button
            icon={<RefreshCw size={14} />}
            size="small"
            onClick={handleRefresh}
            loading={refreshing}
            style={isAnon ? { background: 'transparent', borderColor: '#57534E', color: '#f1f5f9' } : undefined}
          />
        </Tooltip>
      }
      styles={{
        body: {
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          background: isAnon ? '#1e293b' : undefined,
        },
        header: isAnon
          ? { background: '#0f172a', borderBottomColor: '#44403C', color: '#f1f5f9' }
          : undefined,
      }}
    >
      <div
        className={`px-5 pt-4 pb-3 border-b ${
          isAnon ? 'border-stone-700 text-gray-100' : 'border-gray-100'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Tag color={TYPE_COLORS[feedback.type]} className="m-0">
            {feedback.type}
          </Tag>
          {isAdmin ? (
            <Select
              size="small"
              value={feedback.status}
              options={STATUS_OPTIONS}
              onChange={handleChangeStatus}
              loading={updatingStatus}
              style={{ width: 140 }}
            />
          ) : (
            <Tag>{feedback.status}</Tag>
          )}
          {feedback.isAnonymous && (
            <Tooltip title={isAdmin ? 'Sếp này gửi ẩn danh' : 'Sếp đã chọn gửi ẩn danh'}>
              <Tag className="m-0 flex items-center gap-1">
                <EyeOff size={12} /> Ẩn danh
              </Tag>
            </Tooltip>
          )}
        </div>

        {feedback.title && <h3 className="mb-2">{feedback.title}</h3>}

        {isAdmin && feedback.userName && (
          <div
            className={`p-3 rounded-md mb-3 text-sm ${
              isAnon ? 'bg-stone-700 text-gray-100' : 'bg-gray-50'
            }`}
          >
            <div className="font-semibold">{feedback.userName}</div>
            {feedback.userEmail && (
              <div className={isAnon ? 'text-gray-300' : 'text-gray-500'}>{feedback.userEmail}</div>
            )}
            {feedback.isAnonymous && (
              <div className={`text-xs mt-1 ${isAnon ? 'text-orange-300' : 'text-orange-500'}`}>
                (Sếp này gửi dưới dạng ẩn danh)
              </div>
            )}
          </div>
        )}

        <p className="whitespace-pre-wrap mb-2">{feedback.content}</p>

        {feedback.images && feedback.images.length > 0 && (
          <div className="grid grid-cols-4 gap-2 mt-2">
            {feedback.images.map((img, idx) => (
              <ImagePeek
                key={img._id || idx}
                src={img.thumbUrl || img.url}
                previewSrc={img.previewUrl || img.url}
                width="100%"
                height={80}
                className="object-cover rounded-md"
              />
            ))}
          </div>
        )}

        <p className={`text-xs mt-2 mb-0 ${isAnon ? 'text-gray-400' : 'text-gray-400'}`}>
          Gửi lúc: {feedback.createdAt ? formatDate(feedback.createdAt as unknown as string) : ''}
        </p>
      </div>

      <div className={`flex-1 overflow-y-auto px-5 py-4 ${isAnon ? 'bg-stone-900' : 'bg-gray-50'}`}>
        <div className={`flex items-center gap-2 mb-3 ${isAnon ? 'text-gray-300' : 'text-gray-600'}`}>
          <MessageSquare size={16} />
          <span className="font-semibold text-sm">Trao đổi ({replies.length})</span>
        </div>

        {replies.length === 0 && (
          <p className="text-gray-400 italic text-sm">
            {isAdmin
              ? 'Chưa ai nói gì cả. Admin mở màn nhé.'
              : 'Chưa có phản hồi. Đội dev đang đọc kỹ feedback của sếp... chắc vậy.'}
          </p>
        )}

        <div className="flex flex-col gap-3">
          {replies.map((r) => {
            const isMine = r.repliedById === profile?._id;

            return renderBubble(
              (r._id as string) || `${r.repliedById}-${r.repliedAt as unknown as string}`,
              isMine,
              !!r.isAdminReply,
              r.repliedByName,
              r.repliedAt,
              r.content,
              r.images,
            );
          })}
          <div ref={threadEndRef} />
        </div>
      </div>

      {canReply && (
        <div
          className={`border-t px-5 py-3 ${
            isAnon ? 'border-stone-700 bg-stone-800' : 'border-gray-100 bg-white'
          }`}
        >
          {replyImages.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {replyImages.map((img) => (
                <div key={img._id} className="relative group">
                  <ImagePeek src={img.thumbUrl || img.url} size={60} alt="" className="w-14 h-14 object-cover rounded-md" />
                  <button
                    type="button"
                    onClick={() => removeReplyImage(img._id)}
                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 px-1 border-none cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <Spin spinning={uploadingReply}>
            <Input.TextArea
              rows={3}
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              placeholder={
                isAdmin
                  ? 'Admin trả lời sếp đi (Ctrl+V để dán ảnh, Ctrl+Enter để gửi)'
                  : 'Sếp nói thêm gì nữa không? (Ctrl+V để dán ảnh, Ctrl+Enter để gửi)'
              }
              maxLength={5000}
              onPressEnter={(e) => {
                if (e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  handleReply();
                }
              }}
            />
          </Spin>
          <div className="flex justify-between items-center mt-2">
            <Tooltip title="Đính kèm ảnh (hoặc Ctrl+V dán trực tiếp)">
              <Button icon={<ImagePlus size={16} />} onClick={() => fileInputRef.current?.click()} size="small">
                Đính ảnh
              </Button>
            </Tooltip>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = [...(e.target.files || [])];
                uploadFiles(files);

                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
            />
            <Button type="primary" icon={<Send size={14} />} loading={savingReply} onClick={handleReply}>
              Gửi
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
};

export default FeedbackDetail;

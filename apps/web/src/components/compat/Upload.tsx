import { Eye, Paperclip, Trash2, UploadCloud, X } from '@/components/icons';
import React from 'react';
import { useDropzone } from 'react-dropzone';
import { cn } from '@/utils';

/** Compat layer cho antd Upload — render bằng Tailwind/shadcn tokens, không import từ 'antd'. */

export type UploadFileStatus = 'error' | 'done' | 'uploading' | 'removed';

export type RcFile = File & { uid: string; lastModifiedDate?: Date };

export interface UploadFile<T = any> {
  uid: string;
  name: string;
  size?: number;
  type?: string;
  status?: UploadFileStatus;
  percent?: number;
  url?: string;
  thumbUrl?: string;
  preview?: string;
  response?: T;
  error?: any;
  originFileObj?: RcFile;
  lastModified?: number;
  lastModifiedDate?: Date;
  crossOrigin?: React.ImgHTMLAttributes<HTMLImageElement>['crossOrigin'];
  linkProps?: any;
  xhr?: any;
}

export interface UploadChangeParam<T = UploadFile> {
  file: T;
  fileList: UploadFile[];
  event?: { percent?: number };
}

export interface UploadRequestOption<T = any> {
  file: RcFile;
  filename?: string;
  action?: string;
  data?: Record<string, unknown>;
  headers?: Record<string, string>;
  withCredentials?: boolean;
  method?: string;
  onProgress?: (event: { percent?: number }) => void;
  onSuccess?: (response: T, xhr?: any) => void;
  onError?: (error: any, response?: any) => void;
}

type BeforeUploadValueType = void | boolean | string | Blob | File;

export type UploadListType = 'text' | 'picture' | 'picture-card' | 'picture-circle';

export interface ShowUploadListInterface {
  showRemoveIcon?: boolean;
  showPreviewIcon?: boolean;
  showDownloadIcon?: boolean;
}

export interface UploadProps<T = any> {
  accept?: string;
  action?: string | ((file: RcFile) => string | Promise<string>);
  multiple?: boolean;
  maxCount?: number;
  disabled?: boolean;
  directory?: boolean;
  name?: string;
  listType?: UploadListType;
  fileList?: UploadFile<T>[];
  defaultFileList?: UploadFile<T>[];
  showUploadList?: boolean | ShowUploadListInterface;
  openFileDialogOnClick?: boolean;
  className?: string;
  rootClassName?: string;
  style?: React.CSSProperties;
  id?: string;
  children?: React.ReactNode;
  /** Method syntax (bivariant) để chấp nhận handler khai báo param là UploadFile như các call site hiện tại. */
  beforeUpload?(file: RcFile, fileList: RcFile[]): BeforeUploadValueType | Promise<BeforeUploadValueType>;
  customRequest?(options: UploadRequestOption): void;
  onChange?(info: UploadChangeParam<UploadFile<T>>): void;
  onRemove?(file: UploadFile<T>): void | boolean | Promise<void | boolean>;
  onPreview?(file: UploadFile<T>): void;
  onDownload?(file: UploadFile<T>): void;
  previewFile?(file: any): Promise<string> | string | undefined;
  itemRender?(
    originNode: React.ReactElement,
    file: UploadFile<T>,
    fileList: UploadFile<T>[],
    actions: { download: () => void; preview: () => void; remove: () => void },
  ): React.ReactNode;
}

/** Tương đương antd GetProps/GetProp (dùng cho GetProp<typeof X, 'prop'>). */
export type GetProps<T> = T extends React.ComponentType<infer P> ? P : T extends object ? T : never;
export type GetProp<T, PropName extends keyof GetProps<T>> = NonNullable<GetProps<T>[PropName]>;

export const LIST_IGNORE = `__LIST_IGNORE_${Date.now()}__`;

let uidSeed = 0;
function genUid() {
  uidSeed += 1;
  return `rc-upload-${Date.now()}-${uidSeed}`;
}

function toRcFile(file: File): RcFile {
  const rc = file as RcFile;
  if (!rc.uid) {
    try {
      rc.uid = genUid();
    } catch {
      Object.defineProperty(rc, 'uid', { value: genUid() });
    }
  }
  if (!rc.lastModifiedDate && rc.lastModified) {
    try {
      rc.lastModifiedDate = new Date(rc.lastModified);
    } catch {
      /* read-only trên một số môi trường — bỏ qua */
    }
  }
  return rc;
}

function fileKey(file: UploadFile, index?: number) {
  return file.uid ?? (file as any)._id ?? `${file.name}-${index ?? ''}`;
}

function getThumbSrc(file: UploadFile, previewFile?: UploadProps['previewFile']) {
  if (previewFile) {
    const result = previewFile(file);
    if (typeof result === 'string') return result;
  }
  return file.thumbUrl || file.url || (file as any).previewUrl || undefined;
}

interface InternalUploadProps extends UploadProps {
  /** true → render vùng kéo-thả full-width (Upload.Dragger) */
  dragger?: boolean;
}

function InternalUpload(props: InternalUploadProps) {
  const {
    accept,
    multiple,
    maxCount,
    disabled,
    directory,
    listType = 'text',
    fileList,
    defaultFileList,
    showUploadList = true,
    openFileDialogOnClick = true,
    className,
    rootClassName,
    style,
    id,
    children,
    beforeUpload,
    customRequest,
    onChange,
    onRemove,
    onPreview,
    onDownload,
    previewFile,
    itemRender,
    dragger,
  } = props;

  const isControlled = fileList !== undefined;
  const [innerList, setInnerList] = React.useState<UploadFile[]>(defaultFileList ?? []);
  const mergedList = isControlled ? (fileList ?? []) : innerList;

  // Ref giữ list mới nhất để batch async (chọn nhiều file) cộng dồn đúng.
  const listRef = React.useRef<UploadFile[]>(mergedList);
  React.useEffect(() => {
    listRef.current = mergedList;
  });

  const inputRef = React.useRef<HTMLInputElement>(null);

  const commit = (next: UploadFile[], changed: UploadFile, event?: { percent?: number }) => {
    listRef.current = next;
    if (!isControlled) setInnerList(next);
    onChange?.({ file: changed, fileList: next, event });
  };

  const appendFile = (file: UploadFile) => {
    let next = [...listRef.current, file];
    if (maxCount === 1) next = [file];
    else if (typeof maxCount === 'number' && next.length > maxCount) next = next.slice(0, maxCount);
    if (!next.includes(file)) return; // vượt maxCount → bỏ qua, không bắn onChange
    commit(next, file);
  };

  const updateFile = (uid: string, patch: Partial<UploadFile>, event?: { percent?: number }) => {
    let changed: UploadFile | undefined;
    const next = listRef.current.map((item) => {
      if (item.uid !== uid) return item;
      changed = { ...item, ...patch };
      return changed;
    });
    if (changed) commit(next, changed, event);
  };

  const processFiles = async (rawFiles: File[]) => {
    if (disabled || !rawFiles.length) return;
    let selected = rawFiles;
    if (!multiple && !dragger) selected = selected.slice(0, 1);
    const rcFiles = selected.map(toRcFile);

    for (const rcFile of rcFiles) {
      const uploadFile: UploadFile = {
        uid: rcFile.uid,
        name: rcFile.name,
        size: rcFile.size,
        type: rcFile.type,
        lastModified: rcFile.lastModified,
        lastModifiedDate: rcFile.lastModifiedDate,
        originFileObj: rcFile,
        percent: 0,
      };

      let verdict: BeforeUploadValueType = true;
      if (beforeUpload) {
        try {
          verdict = await beforeUpload(rcFile, rcFiles);
        } catch {
          continue; // Promise reject → bỏ file (không thêm vào list)
        }
      }
      if ((verdict as unknown) === LIST_IGNORE) continue;

      if (verdict === false) {
        // antd: beforeUpload trả false → dừng upload nhưng file VẪN vào fileList (status undefined)
        appendFile(uploadFile);
        continue;
      }

      if (customRequest) {
        uploadFile.status = 'uploading';
        appendFile(uploadFile);
        customRequest({
          file: rcFile,
          onProgress: (e) => updateFile(rcFile.uid, { percent: e?.percent, status: 'uploading' }, e),
          onSuccess: (response, xhr) =>
            updateFile(rcFile.uid, { status: 'done', percent: 100, response, xhr }),
          onError: (error, response) => updateFile(rcFile.uid, { status: 'error', error, response }),
        });
      } else {
        // Không có action/customRequest → giữ file local, coi như 'done' + objectURL để preview
        const objectUrl = URL.createObjectURL(rcFile);
        uploadFile.status = 'done';
        uploadFile.percent = 100;
        uploadFile.url = objectUrl;
        uploadFile.thumbUrl = objectUrl;
        appendFile(uploadFile);
      }
    }
  };

  const handleRemove = async (file: UploadFile) => {
    const result = await onRemove?.(file);
    if (result === false) return;
    const removed: UploadFile = { ...file, status: 'removed' };
    // Loại theo reference (list controlled truyền lại đúng object); fallback uid cho item đã clone
    const next = listRef.current.filter(
      (item) => item !== file && !(item.uid !== undefined && item.uid === file.uid),
    );
    commit(next, removed);
  };

  const handlePreview = (file: UploadFile) => {
    if (onPreview) {
      onPreview(file);
      return;
    }
    const url = file.url || file.thumbUrl;
    if (url) window.open(url, '_blank', 'noreferrer');
  };

  const handleDownload = (file: UploadFile) => {
    if (onDownload) onDownload(file);
    else if (file.url) window.open(file.url, '_blank', 'noreferrer');
  };

  const openDialog = () => {
    if (disabled || !openFileDialogOnClick) return;
    inputRef.current?.click();
  };

  const { getRootProps, isDragActive } = useDropzone({
    disabled: disabled || !dragger,
    multiple: multiple !== false,
    noClick: true,
    noKeyboard: true,
    onDrop: (accepted) => {
      void processFiles(accepted);
    },
  });

  const listConfig: ShowUploadListInterface =
    typeof showUploadList === 'object' && showUploadList !== null ? showUploadList : {};
  const showList = showUploadList !== false;
  const showRemoveIcon = listConfig.showRemoveIcon !== false && !disabled;
  const showPreviewIcon = listConfig.showPreviewIcon !== false;

  const input = (
    <input
      ref={inputRef}
      type="file"
      id={id}
      accept={accept}
      multiple={multiple}
      disabled={disabled}
      className="hidden"
      {...(directory ? { webkitdirectory: '' } : {})}
      onChange={(e) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = '';
        void processFiles(files);
      }}
    />
  );

  const actionsFor = (file: UploadFile) => ({
    download: () => handleDownload(file),
    preview: () => handlePreview(file),
    remove: () => {
      void handleRemove(file);
    },
  });

  const renderItem = (file: UploadFile, node: React.ReactElement, index: number) => (
    <React.Fragment key={fileKey(file, index)}>
      {itemRender ? itemRender(node, file, mergedList, actionsFor(file)) : node}
    </React.Fragment>
  );

  const renderTextItem = (file: UploadFile, index: number) => {
    const node = (
      <div
        className={cn(
          'group flex items-center gap-2 rounded-md px-2 py-1 mt-1.5 text-sm transition-colors hover:bg-surface-hover',
          file.status === 'error' && 'text-destructive',
        )}
      >
        <Paperclip size={14} className="shrink-0 opacity-60" />
        {file.url ? (
          <a
            href={file.url}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 flex-1 truncate hover:underline"
            onClick={(e) => {
              if (onPreview) {
                e.preventDefault();
                onPreview(file);
              }
            }}
          >
            {file.name}
          </a>
        ) : (
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
        )}
        {file.status === 'uploading' && typeof file.percent === 'number' && (
          <span className="text-xs text-ink-secondary">{Math.round(file.percent)}%</span>
        )}
        {showRemoveIcon && (
          <button
            type="button"
            aria-label="Remove file"
            className="shrink-0 rounded p-0.5 opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 focus:opacity-100"
            onClick={(e) => {
              e.stopPropagation();
              void handleRemove(file);
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>
    );
    return renderItem(file, node, index);
  };

  const renderCardItem = (file: UploadFile, index: number) => {
    const thumb = getThumbSrc(file, previewFile);
    const node = (
      <div
        className={cn(
          'group relative h-[102px] w-[102px] overflow-hidden rounded-lg border border-surface-border bg-surface-muted p-1',
          listType === 'picture-circle' && 'rounded-full',
          file.status === 'error' && 'border-destructive',
        )}
      >
        {thumb ? (
          <img src={thumb} alt={file.name} className="h-full w-full rounded-[inherit] object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-ink-secondary">
            <Paperclip size={18} />
          </div>
        )}
        {file.status === 'uploading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/40 text-[11px] text-white">
            Uploading{typeof file.percent === 'number' ? ` ${Math.round(file.percent)}%` : '…'}
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-[inherit] bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
          {showPreviewIcon && (
            <button
              type="button"
              aria-label="Preview file"
              className="rounded p-1 text-white/90 hover:text-white"
              onClick={(e) => {
                e.stopPropagation();
                handlePreview(file);
              }}
            >
              <Eye size={16} />
            </button>
          )}
          {showRemoveIcon && (
            <button
              type="button"
              aria-label="Remove file"
              className="rounded p-1 text-white/90 hover:text-white"
              onClick={(e) => {
                e.stopPropagation();
                void handleRemove(file);
              }}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
    );
    return renderItem(file, node, index);
  };

  if (listType === 'picture-card' || listType === 'picture-circle') {
    return (
      <span className={cn('inline-block', rootClassName, className)} style={style}>
        {input}
        <div className="flex flex-wrap gap-2">
          {showList && mergedList.map(renderCardItem)}
          {children != null && children !== false && (
            <button
              type="button"
              disabled={disabled}
              onClick={openDialog}
              className={cn(
                'flex h-[102px] w-[102px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed border-surface-border bg-surface-muted text-ink-secondary transition-colors hover:border-primary hover:text-primary',
                listType === 'picture-circle' && 'rounded-full',
                disabled && 'cursor-not-allowed opacity-60 hover:border-surface-border hover:text-ink-secondary',
              )}
            >
              {children}
            </button>
          )}
        </div>
      </span>
    );
  }

  if (dragger) {
    return (
      <span className={cn('block', rootClassName, className)} style={style}>
        {input}
        <div
          {...getRootProps()}
          onClick={openDialog}
          className={cn(
            'flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-surface-border bg-surface-muted px-4 py-8 text-center transition-colors hover:border-primary',
            isDragActive && 'border-primary bg-primary/5',
            disabled && 'cursor-not-allowed opacity-60 hover:border-surface-border',
          )}
        >
          {children ?? (
            <>
              <UploadCloud size={32} className="text-primary" />
              <p className="text-sm text-ink-secondary">Click or drag file to this area to upload</p>
            </>
          )}
        </div>
        {showList && <div>{mergedList.map(renderTextItem)}</div>}
      </span>
    );
  }

  return (
    <span className={cn('inline-block', rootClassName, className)} style={style}>
      {input}
      <span
        role="button"
        tabIndex={disabled ? -1 : 0}
        className={cn('inline-block outline-none', disabled && 'cursor-not-allowed opacity-60')}
        onClick={openDialog}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openDialog();
          }
        }}
      >
        {children}
      </span>
      {showList && <div>{mergedList.map(renderTextItem)}</div>}
    </span>
  );
}

export interface DraggerProps extends UploadProps {}

function Dragger(props: DraggerProps) {
  return <InternalUpload {...props} dragger />;
}

type CompoundedUpload = React.FC<UploadProps> & {
  Dragger: typeof Dragger;
  LIST_IGNORE: string;
};

export const Upload: CompoundedUpload = Object.assign(
  (props: UploadProps) => <InternalUpload {...props} />,
  { Dragger, LIST_IGNORE },
);

export default Upload;

import { toast } from 'sonner';
import { Spin } from '@/components/compat';
import { useDropzone } from 'react-dropzone';
import React, { useCallback, useRef, useState } from 'react';
import { CloudUpload } from '@/components/icons';
import { ImageType } from 'shared';
import type { AxiosResponse } from 'axios';
import { handleAxiosError } from '../../utils';
import { RepositoryRemote } from '../../services';

export default function DragAndDropFile({
  uploadType = ImageType.Artwork,
  query,
  onFinish,
}: {
  uploadType: string;
  query?: string;
  onFinish: (response: AxiosResponse[]) => void;
}) {
  const [isLoading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadQuery = query || '';

  const handleSplitFile = (acceptedFiles: Blob[]) => {
    const largeFiles = [];
    const smallFiles: Blob[] = [];
    acceptedFiles.forEach((file) => {
      if (file.size > 100 * 1024 * 1024) {
        largeFiles.push(file);
      } else {
        smallFiles.push(file);
      }
    });
    if (largeFiles.length > 0) {
      toast.warning(`There are ${largeFiles.length} files exceeding 40MB`);
    }
    if (smallFiles.length) onSendMultipleFile(smallFiles);
  };

  const onSendMultipleFile = async (files: Blob[]) => {
    // console.log('files: ', files);
    // const fileListArray = Array.from(files);
    if (!files?.length) return;
    const uploadPromises = files.map((file) => {
      const formData = new FormData();
      formData.append('type', uploadType);
      formData.append('file', file);
      // console.log('formData: ', formData);

      return RepositoryRemote.upload.uploadImage(uploadQuery, formData);
    });

    try {
      setLoading(true);
      const response = await Promise.all(uploadPromises);
      console.log('response: ', response);

      toast.success('Upload successfully');
      onFinish(response);
    } catch (error) {
      toast.error(`${handleAxiosError(error)}`);
      // Here you can handle the error, show a message to the user, etc.
    } finally {
      setLoading(false);
    }
  };

  const onDrop = useCallback((acceptedFiles: Blob[]) => {
    handleSplitFile(acceptedFiles);
  }, []);

  const { getRootProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
  });

  return (
    <div>
      <Spin spinning={isLoading}>
        <div
          {...getRootProps({ className: `dropzone` })}
          className="cursor-pointer h-[150px] w-full bg-white border-dashed border-[1px] border-gray-300 rounded-md flex justify-center items-center relative flex-col gap-2 mb-3"
          onClick={() => inputRef.current?.click()}
        >
          {isDragActive && (
            <div className="dropzone--isActive bg-blue-200 border-dashed border-[1px] border-primary h-[150px] w-full rounded-md absolute inset-0 opacity-50" />
          )}
          <CloudUpload size={36} className="text-primary" />
          <input
            ref={inputRef}
            type="file"
            multiple
            style={{ display: 'none' }}
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.currentTarget.value = '';
              if (files.length) {
                handleSplitFile(files);
              }
            }}
            accept="image/*"
          />
          <p className="text-[#172b4d] font-semibold cursor-pointer">Click to upload or drag and drop</p>
          <div className="text-red-500 text-[12px]">
            {uploadType === ImageType.Artwork ? (
              <p>
                Only <strong>PNG</strong> is supported up to a max file size of <strong>40MB</strong>
              </p>
            ) : (
              <p>
                Limit: <strong>40MB</strong>
              </p>
            )}
          </div>
        </div>
      </Spin>
    </div>
  );
}

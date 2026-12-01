import { Upload as UploadIcon } from '@/components/icons';
import { Button, Tooltip, Upload } from '@/components/compat';
import type { RcFile, UploadFile } from '@/components/compat';
import { ExternalLink } from '@/components/icons';
import React, { useMemo, useRef, useState } from 'react';
import type { ExcelImportTracking } from 'shared';
import { REVERSED_TRACKING_IMPORT_HEADERS } from 'shared';
import * as XLSX from 'xlsx';
import { PATHS } from '../../constants/paths';
import type { BreadCrumbItem } from '../../types';
import PreviewTrackings from './PreviewTrackings';
import BreadCrumb from '../common/BreadCrumb';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.TRACKING,
    title: 'All trackings',
  },
  {
    path: PATHS.IMPORT_TRACKING,
    title: 'Import tracking',
  },
];

export default function ImportTracking() {
  const [productList, setProductList] = useState<any[]>([]);
  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const fileContent = useRef('');

  function renameTracking(tracking: ExcelImportTracking) {
    const renamedTracking = {};

    for (const key in tracking) {
      if (key in REVERSED_TRACKING_IMPORT_HEADERS) {
        // @ts-expect-error types
        renamedTracking[REVERSED_TRACKING_IMPORT_HEADERS[key]] = tracking[key];
      }
    }

    return renamedTracking as ExcelImportTracking;
  }

  const handleFileUpload = async (file: RcFile) => {
    const reader = new FileReader();
    setFileList([file]);

    reader.onload = async (event) => {
      const data = (event.target as FileReader).result;
      fileContent.current = data as string;
      const workbook = XLSX.read(data, { type: 'string' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { rawNumbers: false });

      const importTrackings = jsonData.map((item) => renameTracking(item as ExcelImportTracking));

      setProductList(importTrackings);
    };

    reader.readAsText(file);

    return false;
  };

  const dataPreview = useMemo(() => productList.map((item, index) => ({ ...item, id: index + 1 })), [productList]);

  const onPreviewTemplate = () => {
    window.open(
      'https://docs.google.com/spreadsheets/d/1xC-XIehB6RM1bvrLikDXONgaV5V-LiH6BjV-WOYjNV4/edit?gid=0#gid=0',
      '_blank',
    );
  };

  return (
    <div className="min-h-[calc(100vh-100px)] w-full bg-transparent p-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <p className="font-semibold text-[28px] my-4">Import Tracking</p>
      <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
        <div className="my-2 flex justify-between w-full">
          <Upload
            accept=".csv"
            beforeUpload={handleFileUpload}
            multiple={false}
            fileList={fileList}
            onRemove={() => {
              setProductList([]);
              setFileList([]);
            }}
          >
            <Button icon={<UploadIcon size={16} />}>Upload File</Button>
          </Upload>
          <div>
            <p className="font-semibold flex gap-3 text-[17px] items-center">
              <p className="text-primary"> CSV template:</p>

              <Tooltip title="Preview CSV template">
                <div
                  onClick={onPreviewTemplate}
                  className="cursor-pointer hover:text-primary hover:bg-gray-100 transition duration-300 w-[28px] h-[28px] flex items-center justify-center rounded-sm"
                >
                  <ExternalLink size={18} />
                </div>
              </Tooltip>
            </p>
          </div>
        </div>
        {productList && productList.length ? (
          <PreviewTrackings dataPreview={dataPreview} fileContent={fileContent.current} />
        ) : null}
      </div>
    </div>
  );
}

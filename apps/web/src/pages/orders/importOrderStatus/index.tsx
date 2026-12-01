import { Upload as UploadIcon } from '@/components/icons';
import { Button, Tooltip, Upload } from '@/components/compat';
import type { UploadFile } from '@/components/compat';
import { ArrowDownToLine, ExternalLink } from '@/components/icons';
import React, { useMemo, useRef, useState } from 'react';
import type { ExcelImportStatusDropShipOrder } from 'shared';
import { REVERSED_BULK_UPDATE_STATUS_DROPSHIP_ORDERS_HEADERS } from 'shared';
import * as XLSX from 'xlsx';
import { csvParse } from 'd3-dsv';
import BreadCrumb from '@/components/common/BreadCrumb';
import { dataTemplateImportOrderTracking } from '@/constants/orderTracking';
import { PATHS } from '@/constants/paths';
import type { BreadCrumbItem } from '@/types';
import PreviewOrders from './PreviewOrderStatus';
import { CONFIG } from '@/constants';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.DROPSHIP_ORDER,
    title: 'Drop Shipping Orders',
  },
  {
    path: PATHS.IMPORT_DROPSHIP_ORDER_STATUS,
    title: 'Import Update Status Orders',
  },
];

export default function ImportOrderShipOuts() {
  const [orders, setOrders] = useState<any[]>([]);

  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const fileContent = useRef('');

  function renameOrderShipOut(orderTracking: ExcelImportStatusDropShipOrder) {
    const renamedOrder = {};
    for (const key in orderTracking) {
      if (key in REVERSED_BULK_UPDATE_STATUS_DROPSHIP_ORDERS_HEADERS) {
        // @ts-expect-error types
        renamedOrder[REVERSED_BULK_UPDATE_STATUS_DROPSHIP_ORDERS_HEADERS[key]] = orderTracking[key];
      }
    }

    return renamedOrder as ExcelImportStatusDropShipOrder;
  }

  const handleFileUpload = async (file: UploadFile) => {
    const reader = new FileReader();
    setFileList([file]);

    reader.onload = async (event) => {
      const data = (event.target as FileReader).result;
      fileContent.current = data as string;
      // const workbook = XLSX.read(data, { type: 'string' });
      // const sheetName = workbook.SheetNames[0];
      // const worksheet = workbook.Sheets[sheetName];
      // const jsonData = XLSX.utils.sheet_to_json(worksheet, { rawNumbers: false });

      const jsonData = csvParse(data as string);

      jsonData.forEach((item) => {
        Object.keys(item).forEach((key) => {
          if (item[key] === '') {
            delete item[key];
          }
        });
      });

      const renamedRows = jsonData.map((item) => renameOrderShipOut(item as unknown as ExcelImportStatusDropShipOrder));

      setOrders(renamedRows);
    };

    reader.readAsText(file as unknown as File);

    return false;
  };

  const dataPreview = useMemo(
    () =>
      orders.map((item, index) => {
        return { ...item, id: index + 1 };
      }),
    [orders],
  );

  const onDownloadTemplate = () => {
    const data = dataTemplateImportOrderTracking;
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, 'import_order_trackings_template.csv');
  };

  const onPreviewTemplate = () => {
    window.open(
      'https://docs.google.com/spreadsheets/d/1H2nJ3XcH1oW3ZQVslPkdf2WVZCbCBvPLMOIHmBTdPjY/edit?usp=sharing',
      '_blank',
    );
  };

  return (
    <div className="min-h-[calc(100vh-100px)] w-full bg-transparent p-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <p className="font-semibold text-[28px] my-4">Import order status</p>
      <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
        <div className="my-2 flex justify-between w-full">
          <Upload
            accept=".csv"
            beforeUpload={handleFileUpload}
            multiple={false}
            fileList={fileList}
            onRemove={() => {
              setOrders([]);
              setFileList([]);
            }}
          >
            <Button icon={<UploadIcon size={16} />}>Upload File</Button>
          </Upload>
          <div>
            <p className="font-semibold flex gap-3 text-[17px] items-center">
              <p className="text-primary"> CSV template:</p>
              <Tooltip title="Download CSV template">
                <div
                  onClick={onDownloadTemplate}
                  className="cursor-pointer hover:text-primary hover:bg-gray-100 transition duration-300 w-[28px] h-[28px] flex items-center justify-center rounded-sm"
                >
                  <ArrowDownToLine size={18} />
                </div>
              </Tooltip>
              <Tooltip title="Export all products" className="hidden">
                <div
                  onClick={() => (window.location.href = `${CONFIG.API_URL}/${CONFIG.API_VERSION}/products/export`)}
                  className="cursor-pointer hover:text-primary hover:bg-gray-100 transition duration-300 w-[28px] h-[28px] flex items-center justify-center rounded-sm"
                >
                  <ArrowDownToLine size={18} />
                </div>
              </Tooltip>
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
        {orders && orders.length ? <PreviewOrders dataPreview={dataPreview} fileContent={fileContent.current} /> : null}
      </div>
    </div>
  );
}

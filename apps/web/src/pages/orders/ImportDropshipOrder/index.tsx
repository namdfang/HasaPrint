import { Upload as UploadIcon } from 'lucide-react';
import { Button, Tooltip, Upload } from '@/components/compat';
import { toast } from 'sonner';
import type { RcFile, UploadFile } from '@/components/compat';
import { ArrowDownToLine, ExternalLink } from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import type { ExcelImportDropShipOrder, ExcelImportOrder } from 'shared';
import { DROPSHIP_ORDER_TYPE, REVERSED_DROPSHIP_ORDER_IMPORT_HEADERS } from 'shared';
import * as XLSX from 'xlsx';
import { csvParse } from 'd3-dsv';
import { useSearchParams } from 'react-router-dom';
import BreadCrumb from '../../../components/common/BreadCrumb';
import { dataTemplateImportOrder } from '../../../constants/order';
import { PATHS } from '../../../constants/paths';
import type { BreadCrumbItem } from '../../../types';
import PreviewOrders from './PreviewOrders';
import { callApi } from '@/apis';

export default function ImportDropshipOrder() {
  const [productList, setProductList] = useState<any[]>([]);

  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const fileContent = useRef('');
  const [searchParams] = useSearchParams();
  const type = searchParams.get('type') || DROPSHIP_ORDER_TYPE.SYSTEM;

  const breadCrumbItems: BreadCrumbItem[] = [
    {
      path: PATHS.DROPSHIP_ORDER,
      title: 'Drop Shipping orders',
    },
    {
      path: PATHS.IMPORT_DROPSHIP_ORDER,
      title: `Import ${type === DROPSHIP_ORDER_TYPE.CUSTOM ? 'external' : ''} order`,
    },
  ];

  function renameOrder(order: ExcelImportDropShipOrder) {
    const renamedOrder = {};
    for (const key in order) {
      if (key in REVERSED_DROPSHIP_ORDER_IMPORT_HEADERS) {
        // @ts-expect-error types
        renamedOrder[REVERSED_DROPSHIP_ORDER_IMPORT_HEADERS[key]] = order[key];
      }
    }

    return { ...renamedOrder, type } as ExcelImportDropShipOrder;
  }

  const handleFileUpload = async (file: RcFile) => {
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

      const importOrders = jsonData.map((item) => {
        for (const key in item) {
          if (!item[key]) {
            // @ts-expect-error key
            item[key] = undefined;
          }
        }

        return renameOrder(item as unknown as ExcelImportOrder);
      });

      setProductList(importOrders);
    };

    reader.readAsText(file);

    return false;
  };

  const dataPreview = useMemo(() => {
    const results = productList.map((item, index) => {
      return { ...item, id: index + 1 };
    });

    if (results.length > 400) {
      toast.error('Please upload less than 400 line items');

      return [];
    }

    return results;
  }, [productList]);

  const onDownloadTemplate = () => {
    const data = dataTemplateImportOrder;
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, 'import_order_template.csv');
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
      <p className="font-semibold text-[28px] my-4">
        Import {type === DROPSHIP_ORDER_TYPE.CUSTOM ? 'external' : ''} order
      </p>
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
              <Tooltip title="Download CSV template" className="hidden">
                <div
                  onClick={onDownloadTemplate}
                  className="cursor-pointer hover:text-primary hover:bg-gray-100 transition duration-300 w-[28px] h-[28px] flex items-center justify-center rounded-sm"
                >
                  <ArrowDownToLine size={18} />
                </div>
              </Tooltip>
              <Tooltip title="Export all products">
                <div
                  onClick={() => {
                    callApi('/v1/products/export', 'get', {}, 'blob');
                  }}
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
        {productList && productList.length && dataPreview.length ? (
          <PreviewOrders dataPreview={dataPreview} fileContent={fileContent.current} />
        ) : null}
      </div>
    </div>
  );
}

import { CloudUpload } from '@/components/icons';
import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button, Spin, Switch, Table } from '@/components/compat';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { DownloadIcon } from '@/components/icons';
import { RepositoryRemote } from '@/services';
import CopyButton from '@/components/common/CopyButton';
import ModalShowErrorTracks from './ModalShowErrorTracks';

export default function ExportCustomsFile() {
  const [trackings, setTrackings] = useState();
  const [loading, setLoading] = useState(false);
  const [errorTracksData, setErrorTracksData] = useState({
    isOpenModal: false,
    tracks: [],
  });
  const [isDropShipOrder, setDropShipOrder] = useState(false);

  const handleSplitFile = async (acceptedFiles) => {
    if (!acceptedFiles.length) return;
    setLoading(true);
    const files = Array.from(acceptedFiles);
    const fileInfo = files.map(async (file) => {
      const trackingNumbers = await file.text().then((text) => text?.replaceAll('\r', '')?.trim()?.split('\n'));
      const uniqueTrackingNumbers = [...new Set(trackingNumbers)];

      return {
        name: file.name.replaceAll('\r', '').trim(),
        trackingNumbers: uniqueTrackingNumbers,
      };
    });
    const result = await Promise.all(fileInfo);
    const trackingNumberIn = result.flatMap((item) => item.trackingNumbers);
    const resp = isDropShipOrder
      ? await RepositoryRemote.dropShipOrder.getAllDropShipOrdersWithLabelInfo(
          `?page=1&limit=100&trackingNumberIn=${trackingNumberIn.join(',')}`,
        )
      : await RepositoryRemote.order.getAllOrdersWithLabelInfo(
          `?page=1&limit=100&trackingNumberIn=${trackingNumberIn.join(',')}`,
        );
    const trackings = resp?.data?.data?.map((item) => {
      const fileName = result.find((file) => file.trackingNumbers.includes(item?.tracking?.trackingNumber))?.name;

      return {
        ...item,
        fileName,
      };
    });
    const convertData = trackings.map((tracking) => {
      const firstName = tracking?.ocrData?.user_info.name.split(' ')[0];
      const lastName = tracking?.ocrData?.user_info.name.replace(firstName, '').trim();

      return {
        consignor_item_id: tracking.tracking.trackingNumber,
        receptacle_id: tracking.fileName,
        recipient_first_name: firstName,
        recipient_last_name: lastName,
        recipient_address1: tracking.ocrData?.user_info.address,
        recipient_city: tracking.ocrData?.user_info.city,
        recipient_state: tracking.ocrData?.user_info.state,
        recipient_zip5: tracking.ocrData?.user_info.zip,
        recipient_country: 'US',
        recipient_phone: '',
        weight: tracking.weight,
        url: tracking.ocrData?.label,
      };
    });
    setTrackings(convertData);
    setLoading(false);
    const failedTrackings = trackingNumberIn.filter(
      (trackingNumber) => !trackings?.find((tracking) => tracking.tracking.trackingNumber === trackingNumber),
    );

    toast.success(`Successfully get information for ${trackings.length}/${trackingNumberIn.length} tracking numbers`);
    if (failedTrackings.length > 0) {
      setErrorTracksData({
        isOpenModal: true,
        tracks: failedTrackings,
      });
    }
  };

  const onDrop = useCallback((acceptedFiles) => {
    handleSplitFile(acceptedFiles);
  }, []);

  const { getRootProps, isDragActive } = useDropzone({
    onDrop,
    noClick: false,
  });

  const columns = [
    {
      title: 'consignor_item_id',
      dataIndex: 'consignor_item_id',
      key: 'consignor_item_id',
      fixed: 'left',
      width: 260,
      render: (_, record) => (
        <div className="flex items-center gap-1">
          <CopyButton content={record.consignor_item_id} size={14} className="flex-1" />

          <div className="flex-1 font-semibold cursor-pointer hover:text-primary transition-all duration-300 line-clamp-1">
            {record.consignor_item_id}
          </div>
        </div>
      ),
    },
    {
      title: 'receptacle_id',
      dataIndex: 'receptacle_id',
      key: 'receptacle_id',
      width: 240,
    },
    {
      title: 'recipient_first_name',
      dataIndex: 'recipient_first_name',
      key: 'recipient_first_name',
      width: 120,
    },
    {
      title: 'recipient_last_name',
      dataIndex: 'recipient_last_name',
      key: 'recipient_last_name',
      width: 120,
    },
    {
      title: 'recipient_address1',
      dataIndex: 'recipient_address1',
      key: 'recipient_address1',
      width: 240,
    },
    {
      title: 'recipient_city',
      dataIndex: 'recipient_city',
      key: 'recipient_city',
      width: 120,
    },
    {
      title: 'recipient_state',
      dataIndex: 'recipient_state',
      key: 'recipient_state',
      width: 120,
    },
    {
      title: 'recipient_zip5',
      dataIndex: 'recipient_zip5',
      key: 'recipient_zip5',
      width: 120,
    },
    {
      title: 'recipient_country',
      dataIndex: 'recipient_country',
      key: 'recipient_country',
      width: 120,
    },
    {
      title: 'recipient_phone',
      dataIndex: 'recipient_phone',
      key: 'recipient_phone',
      width: 120,
    },
    {
      title: 'weight',
      dataIndex: 'weight',
      key: 'weight',
      width: 360,
      fixed: 'right',
    },
    {
      title: 'url',
      dataIndex: 'url',
      key: 'url',
      render: (_, record) => (
        <div className="flex items-center gap-1">
          <CopyButton content={record.url} size={14} className="flex-1" />

          <div className="flex-1 font-semibold cursor-pointer hover:text-primary transition-all duration-300 line-clamp-1">
            {record.url}
          </div>
        </div>
      ),
      fixed: 'right',
      width: 240,
    },
  ];

  const ExportExcelFile = () => {
    const worksheet = XLSX.utils.json_to_sheet(trackings);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    XLSX.writeFile(workbook, `Logistic-${Date.now()}.xlsx`);
  };

  return (
    <div className="m-5">
      <Spin spinning={loading}>
        <div className="flex gap-1 justify-end items-center mb-3">
          <p className="font-semibold">Dropship orders</p>
          <Switch
            checked={isDropShipOrder}
            onChange={(e) => {
              setDropShipOrder(e);
            }}
          />
        </div>
        <div
          {...getRootProps({ className: `dropzone` })}
          className="cursor-pointer h-[150px] w-full bg-gray-50 border-dashed border-[1px] border-gray-300 rounded-md flex justify-center items-center relative flex-col gap-2 mb-3"
          onClick={() => document.querySelector('input[type="file"]')?.click()}
        >
          {isDragActive && (
            <div className="dropzone--isActive bg-blue-200 border-dashed border-[1px] border-primary h-[150px] w-full rounded-md absolute inset-0 opacity-50" />
          )}
          <CloudUpload size={36} className="text-primary" />
          <input
            type="file"
            style={{ display: 'none' }}
            className="hidden"
            onChange={(e) => {
              const files = e.target.files;
              if (files) {
                handleSplitFile(files);
              }
            }}
            accept=".txt"
            multiple
          />
          <p className="text-[#172b4d] font-semibold cursor-pointer">Click to upload or drag and drop</p>
          <div className="text-primary font-semibold text-[12px]">
            <p>Lưu lại các Tracking Number vào các file .txt, tên của mỗi file sẽ là tên của hộp hàng.</p>
          </div>
        </div>
      </Spin>

      {trackings && trackings.length ? (
        <div>
          <div className="flex justify-end mb-2">
            <Button type="primary" onClick={ExportExcelFile} icon={<DownloadIcon size={14} />}>
              Export data
            </Button>
          </div>
          <Table columns={columns} dataSource={trackings} pagination={false} scroll={{ x: 1500 }} bordered />
        </div>
      ) : null}

      {errorTracksData.isOpenModal && (
        <ModalShowErrorTracks setErrorTracksData={setErrorTracksData} errorTracksData={errorTracksData} />
      )}
    </div>
  );
}

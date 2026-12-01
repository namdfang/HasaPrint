import { Button, Tooltip, Table, type ColumnType } from '@/components/compat';
import { toast } from 'sonner';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExcelImportOrderTrackingZod } from 'shared';
import CopyButton from '../../../components/common/CopyButton';
import { PATHS } from '../../../constants/paths';
import { handleAxiosError } from '../../../utils';
import { RepositoryRemote } from '../../../services';

export default function PreviewOrders({ dataPreview, fileContent }: { dataPreview: any[]; fileContent: string }) {
  console.log('\u001B[36m 🚀 INFO: 🔥 PreviewOrders 🔥 dataPreview 👇\n \u001B[0m', dataPreview);

  const navigate = useNavigate();
  const dataSource2 = useRef(dataPreview);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dataSource2.current = dataPreview;
  }, [dataPreview]);

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      width: 40,
      fixed: 'left',
    },
    {
      title: 'Shipping Label URL',
      dataIndex: 'shippingLabelUrl',
      width: 40,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderTrackingZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('shippingLabelUrl');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div className="truncate">
              <div className="flex justify-between gap-2 items-center">
                <Tooltip title={record.shippingLabelUrl}>
                  <a href={record.shippingLabelUrl} target="_blank" rel="noreferrer" className="truncate w-fit">
                    {record.shippingLabelUrl}
                  </a>
                </Tooltip>
                <div className="shrink-0 flex justify-center items-center">
                  <CopyButton content={record.shippingLabelUrl} size={16} />
                </div>
              </div>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Tracking Number',
      dataIndex: 'trackingNumber',
      width: '230px',
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderTrackingZod.safeParse(record);

        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;

          console.log('\u001B[36m 🚀 INFO: 🔥 PreviewOrders 🔥 issues 👇\n \u001B[0m', record);

          const issue = issues.find((issue) => {
            return issue.path.includes('trackingNumber');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.trackingNumber}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
  ];

  function download(filename: string, text: string) {
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const element = document.createElement('a');
    element.setAttribute('href', url);
    element.setAttribute('download', filename);

    element.style.display = 'none';
    document.body.appendChild(element);

    element.click();

    document.body.removeChild(element);
    URL.revokeObjectURL(url);
  }

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.dropShipOrder.importTrackings({ fileContent });
      download('import result order trackings.csv', resp.data);

      toast.success('Success');
      navigate(PATHS.ALL_ORDER);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const countOrdersError = () => {
    let totalError = 0;
    dataSource2.current.forEach((item) => {
      const valid = ExcelImportOrderTrackingZod.safeParse(item);
      if (!valid.success) {
        totalError++;
      }
    });

    return totalError;
  };

  return (
    <div>
      <div className="flex gap-2 my-5 font-semibold justify-center">
        <p>
          <span className="text-green-500">Total</span>: {dataSource2.current.length}{' '}
          {dataSource2.current.length > 1 ? 'orders' : 'order'}
        </p>
        -
        <p>
          <span className="text-red-500">Invalid</span>: {countOrdersError()}{' '}
          {countOrdersError() > 1 ? 'orders' : 'order'}
        </p>
      </div>
      <Table
        // virtual
        scroll={{ x: 5000, y: 800 }}
        bordered
        dataSource={dataSource2.current}
        columns={columns as ColumnType<any>[]}
        pagination={false}
      />
      <Button
        type="primary"
        disabled={countOrdersError() > 0}
        className="mt-3 w-[300px] ml-auto block"
        onClick={handleSubmit}
        loading={loading}
      >
        Submit
      </Button>
    </div>
  );
}

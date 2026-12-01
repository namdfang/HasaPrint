import { Button, Table, Tooltip, type ColumnType } from '@/components/compat';
import { toast } from 'sonner';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExcelImportOrderTrackingZod } from 'shared';
import CopyButton from '../../../components/common/CopyButton';
import { PATHS } from '../../../constants/paths';
import { checkValidOrderTrackingImport, handleAxiosError } from '../../../utils';
import { RepositoryRemote } from '../../../services';

type EditableColumnType = ColumnType<any> & { editable?: boolean };

export default function PreviewOrders({ dataPreview, fileContent }: { dataPreview: any[]; fileContent: string }) {
  const navigate = useNavigate();
  const dataSource2 = useRef(dataPreview);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dataSource2.current = dataPreview;
  }, [dataPreview]);

  const defaultColumns: EditableColumnType[] = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      editable: true,
      width: '230px',
      fixed: 'left',
    },
    {
      title: 'Shipping Label URL',
      dataIndex: 'shippingLabelUrl',
      editable: true,
      width: '230px',
    },
    {
      title: 'Tracking Number',
      dataIndex: 'trackingNumber',
      editable: true,
      width: '230px',
    },
  ];

  // eslint-disable-next-line react/no-unstable-nested-components
  function EditableCellInline({ dataIndex, record }: { dataIndex: string; record: any }) {
    const [error, setError] = useState('');
    const itemDataSource = dataSource2?.current?.find((item) => item.id === record.id);

    useEffect(() => {
      const validData = ExcelImportOrderTrackingZod.safeParse(itemDataSource);

      if (!validData.success) {
        const issues = validData.error.issues;
        const issue = issues.find((issue) => {
          return issue.path.includes(dataIndex);
        });

        if (issue) setError(issue.message);
      }
    }, [itemDataSource[dataIndex]]);

    const isImage = dataIndex === 'shippingLabelUrl'; // dataIndex === 'frontArtworkUrl' || dataIndex === 'backArtworkUrl' ||

    const renderImageLink = (link: string) => {
      if (!link && error) return <span className="text-red-500">{error}</span>;
      if (!link) return null;

      return (
        <div>
          <div className="flex justify-between gap-2 items-center">
            <Tooltip title={link}>
              <a href={link} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
                {link}
              </a>
            </Tooltip>
            <div className="shrink-0 flex justify-center items-center">
              <CopyButton content={link} size={16} />
            </div>
          </div>
          {error && <span className="text-red-500">{error}</span>}
        </div>
      );
    };

    if (isImage) {
      return renderImageLink(itemDataSource[dataIndex]);
    }

    return (
      <div>
        <div className="flex gap-2 items-center">
          {itemDataSource[dataIndex] && (
            <div
              className={`editable-cell-value-wrap line-clamp-1 flex-1 pt-1 font-semibold ${dataIndex === 'image' ? 'hidden' : ''}`}
              style={{
                paddingRight: 24,
                height: '30px',
                borderRadius: '2px',
              }}
              title={itemDataSource[dataIndex]}
            >
              {itemDataSource[dataIndex]}
            </div>
          )}
        </div>
        {error && <span className="text-red-500">{error}</span>}
        {error && <span className="text-red-500">{error}</span>}
      </div>
    );
  }

  const columns: EditableColumnType[] = defaultColumns.map((col) => {
    if (!col.editable) {
      return col;
    }

    return {
      ...col,
      render: (_: any, record: any) => <EditableCellInline dataIndex={col.dataIndex as string} record={record} />,
    };
  });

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
      const resp = await RepositoryRemote.stockOrder.importTrackings({ fileContent });
      download('import result order trackings.csv', resp.data);

      toast.success('Success');
      navigate(PATHS.STOCK_ORDER);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const countOrdersError = () => {
    let totalError = 0;
    dataSource2.current.forEach((item) => {
      if (!checkValidOrderTrackingImport(item)) {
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
      <div className="mb-3">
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
      <Table
        rowClassName={() => 'editable-row'}
        bordered
        dataSource={dataSource2.current}
        columns={columns}
        pagination={false}
        scroll={{ x: 1500 }}
      />
    </div>
  );
}

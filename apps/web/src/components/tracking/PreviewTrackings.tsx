import { Button, Table, type ColumnType } from '@/components/compat';
import { toast } from 'sonner';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExcelImportTrackingZod } from 'shared';
import { checkValidTrackingImport } from '../../utils/trackings';
import { PATHS } from '../../constants/paths';
import { RepositoryRemote } from '../../services';
import { handleAxiosError } from '../../utils';

type EditableColumnType = ColumnType<any> & { editable?: boolean };

export default function PreviewTrackings({ dataPreview, fileContent }: { dataPreview: any[]; fileContent: string }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<boolean>(false);
  const dataSource2 = useRef(dataPreview);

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
      title: 'Tracking Number',
      dataIndex: 'trackingNumber',
      editable: true,
      width: '230px',
    },
    {
      title: 'PKD',
      dataIndex: 'department',
      editable: true,
      width: '230px',
    },
    {
      title: 'Shipping Label URL',
      dataIndex: 'shippingLabelUrl',
      editable: true,
      width: '230px',
    },
    {
      title: 'Start Date',
      dataIndex: 'startDate',
      editable: true,
      width: '170px',
    },
    {
      title: 'Provider',
      dataIndex: 'provider',
      editable: true,
      width: '230px',
    },
    {
      title: 'Weight',
      dataIndex: 'weight',
      editable: true,
      width: '230px',
    },
  ];

  // eslint-disable-next-line react/no-unstable-nested-components
  function EditableCellInline({ dataIndex, record }: { dataIndex: string; record: any }) {
    const [error, setError] = useState('');
    const itemDataSource = dataSource2?.current?.find((item) => item.id === record.id);

    useEffect(() => {
      const validData = ExcelImportTrackingZod.safeParse(itemDataSource);

      if (!validData.success) {
        const issues = validData.error.issues;

        const issue = issues.find((issue) => {
          return issue.path.includes(dataIndex);
        });

        if (issue) setError(issue.message);
      }
    }, [itemDataSource[dataIndex]]);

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
      const resp = await RepositoryRemote.trackings.importTrackings({ fileContent });
      download('import result trackings.csv', resp.data);
      toast.success('Success');
      navigate(PATHS.TRACKING);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const countTrackingsError = () => {
    let totalError = 0;
    dataSource2.current.forEach((item) => {
      if (!checkValidTrackingImport(item)) {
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
          {dataSource2.current.length > 1 ? 'trackings' : 'tracking'}
        </p>
        -
        <p>
          <span className="text-red-500">Invalid</span>: {countTrackingsError()}{' '}
          {countTrackingsError() > 1 ? 'trackings' : 'tracking'}
        </p>
      </div>
      <div className="flex justify-end">
        <Button
          type="primary"
          disabled={countTrackingsError() > 0}
          className="mt-3 my-3 w-[300px] block"
          onClick={handleSubmit}
        >
          Submit
        </Button>
      </div>

      <Table
        loading={loading}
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

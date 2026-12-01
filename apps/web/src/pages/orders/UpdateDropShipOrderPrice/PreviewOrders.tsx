import { Button, Tooltip, Modal, Table, type ColumnType } from '@/components/compat';
import { toast } from 'sonner';
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExcelImportOrderPriceZod } from 'shared';
import CopyButton from '../../../components/common/CopyButton';
import { handleAxiosError } from '../../../utils';
import { RepositoryRemote } from '../../../services';
import { PATHS } from '../../../constants/paths';

export default function PreviewOrders({ dataPreview, fileContent }: { dataPreview: any[]; fileContent: string }) {
  const navigate = useNavigate();
  const dataSource2 = useRef(dataPreview);
  const [importResult, setImportResult] = useState<
    {
      orderId: string;
      result: string;
    }[]
  >([]);
  const [isOpenResultImport, setIsOpenResultImport] = useState(false);
  const isProd = !!import.meta.env.VITE_PROD;

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dataSource2.current = dataPreview;
  }, [dataPreview]);

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      // width: '1000px',
      fixed: 'left',
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });

        let errors: string[] = [];

        if (!validData.success) {
          const issues = validData.error.issues;
          errors = issues.map((issue) => issue.message);
        }

        const className = `truncate font-semibold ${errors.length ? 'text-red-500' : ''}`;

        return (
          <div>
            <div>
              <Tooltip title={record.orderId}>
                <span className={className}>{record.orderId}</span>
              </Tooltip>
            </div>
            {errors
              .filter((error) => error !== 'Required2')
              .map((error) => {
                return <div>{error && <span className="text-red-500">{error}</span>}</div>;
              })}
          </div>
        );
      },
    },
    {
      title: 'Variant ID',
      dataIndex: 'variant',
      // width: 120,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });

        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('variant');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.variant}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    // {
    //   title: 'SKU',
    //   dataIndex: 'sku',
    //   editable: true,
    //   // width: 120,
    //   render: (_: any, record: any) => {
    //             const validData = ExcelImportOrderPriceZod.safeParse({
    //   ...record,
    //   isProd: !!import.meta.env.VITE_PROD,
    // });

    //     let error = '';

    //     if (!validData.success) {
    //       const issues = validData.error.issues;
    //       const issue = issues.find((issue) => {
    //         return issue.path.includes('sku');
    //       });

    //       if (issue) error = issue.message;
    //     }

    //     return (
    //       <div>
    //         <div>
    //           <span>{record.sku}$</span>
    //         </div>
    //         <div>{error && <span className="text-red-500">{error}</span>}</div>
    //       </div>
    //     );
    //   },
    // },
    {
      title: 'Weight (g)',
      dataIndex: 'weight',
      // width: 120,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });

        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('weight');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.weight}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Dimension (cm x cm x cm)',
      dataIndex: 'dimension',
      // width: 120,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });

        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('dimension');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.dimension}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Base cost ($)',
      dataIndex: 'baseCost',
      // width: 120,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });

        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('baseCost');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.baseCost}$</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'CNY Price (¥)',
      dataIndex: 'cnyPrice',
      // width: 120,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });

        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('cnyPrice');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.cnyPrice}¥</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Ship fee ($)',
      dataIndex: 'shipFee',
      // width: 120,
      render: (_: any, record: any) => {
        const validData = ExcelImportOrderPriceZod.safeParse({
          ...record,
          isProd,
        });
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('shipFee');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{validData.data?.shipFee}$</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Purchase Account',
      dataIndex: 'purchaseAccount',
      // width: 120,
    },
    {
      title: 'Purchase Order ID',
      dataIndex: 'purchaseOrderId',
      // width: 120,
    },
    // {
    //   title: 'Phí Label (nếu có) ($)',
    //   dataIndex: 'labelFee',
    //   editable: true,
    //   // width: 120,
    //   render: (_: any, record: any) => {
    //             const validData = ExcelImportOrderPriceZod.safeParse({
    //   ...record,
    //   isProd,
    // });

    //     let error = '';

    //     if (!validData.success) {
    //       const issues = validData.error.issues;
    //       const issue = issues.find((issue) => {
    //         return issue.path.includes('labelFee');
    //       });

    //       if (issue) error = issue.message;
    //     }

    //     return (
    //       <div>
    //         <div>
    //           <span>{record.labelFee}$</span>
    //         </div>
    //         <div>{error && <span className="text-red-500">{error}</span>}</div>
    //       </div>
    //     );
    //   },
    // },
    // {
    //   title: 'Tổng tiền ($)',
    //   dataIndex: 'total',
    //   editable: true,
    //   // width: 120,
    //   render: (_: any, record: any) => {
    //             const validData = ExcelImportOrderPriceZod.safeParse({
    //   ...record,
    //   isProd,
    // });

    //     let error = '';

    //     if (!validData.success) {
    //       const issues = validData.error.issues;
    //       const issue = issues.find((issue) => {
    //         return issue.path.includes('total');
    //       });

    //       if (issue) error = issue.message;
    //     }

    //     return (
    //       <div>
    //         <div>
    //           <span>{validData.data?.total}$</span>
    //         </div>
    //         <div>{error && <span className="text-red-500">{error}</span>}</div>
    //       </div>
    //     );
    //   },
    // },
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

  const extractDataFromCsv = (data: string) => {
    const rows = data.split('\n');
    const results: { orderId: string; result: string }[] = [];

    rows.forEach((row, index) => {
      if (index > 0) {
        const cells = row.split(',');
        results.push({
          orderId: cells[0],
          result: cells.pop() || '',
        });
      }
    });
    setImportResult(results);
    setIsOpenResultImport(true);
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.dropShipOrder.updatePrice({ fileContent });

      extractDataFromCsv(resp.data);

      download('import result orders.csv', resp.data);

      toast.success('Success');
      // navigate(PATHS.ALL_ORDER);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const countOrdersError = () => {
    let totalError = 0;
    dataSource2.current.forEach((item) => {
      const validData = ExcelImportOrderPriceZod.safeParse(item);

      if (!validData.success) {
        totalError++;
      }
    });

    return totalError;
  };

  const columnResults = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      key: 'orderId',
      align: 'left',
      width: 200,
      render: (text: string) => (
        <div>
          <p className="text-left font-semibold">
            <CopyButton content={text || ''} size={14} /> {text}
          </p>
        </div>
      ),
    },
    {
      title: 'Result',
      dataIndex: 'result',
      key: 'result',
      align: 'center',
      width: 200,
    },
  ];

  return (
    <div>
      <div className="flex gap-2 my-5 font-semibold justify-center">
        <p>
          <span className="text-green-500">Orders</span>:{' '}
          {[...new Set(dataSource2.current.map((item) => item.orderId))].length}{' '}
        </p>
        {/* -
        <p>
          <span className="text-green-500">Items</span>: {dataSource2.current.length}{' '}
        </p>
        -
        <p>
          <span className="text-green-500">Quantity</span>:{' '}
          {dataSource2.current.reduce((acc: any, item: any) => acc + parseInt(item.quantity), 0)}{' '}
        </p> */}
        -
        <p>
          <span className="text-red-500">Invalid</span>: {countOrdersError()}{' '}
        </p>
      </div>
      <Table
        // virtual
        // scroll={{ x: 5000, y: 800 }}
        bordered
        dataSource={dataSource2.current}
        columns={columns as ColumnType<any>[]}
        pagination={false}
      />

      <Modal
        title="Import Results"
        open={isOpenResultImport}
        onOk={() => {
          setIsOpenResultImport(false);
          setImportResult([]);
          navigate(PATHS.DROPSHIP_ORDER);
        }}
        onCancel={() => {
          setIsOpenResultImport(false);
          setImportResult([]);
          navigate(PATHS.DROPSHIP_ORDER);
        }}
        width={800}
      >
        <Table
          scroll={{ x: 400 }}
          columns={columnResults as ColumnType<any>[]}
          dataSource={importResult}
          className="font-normal"
          loading={loading}
          pagination={false}
          bordered
        />
      </Modal>

      <Button
        type="primary"
        disabled={countOrdersError() > 0}
        className="mt-3 w-[300px] mx-auto block"
        onClick={handleSubmit}
        loading={loading}
      >
        Submit
      </Button>
    </div>
  );
}

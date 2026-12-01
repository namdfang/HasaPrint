import { toast } from 'sonner';
import { Button, Tooltip, Modal, Table, type ColumnType } from '@/components/compat';
/* eslint-disable jsx-a11y/img-redundant-alt */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DROPSHIP_ORDER_TYPE, ExcelImportDropShipOrderZod } from 'shared';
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
  const [searchParams] = useSearchParams();
  const type = searchParams.get('type') || DROPSHIP_ORDER_TYPE.SYSTEM;
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    dataSource2.current = dataPreview;
  }, [dataPreview]);

  const columns = [
    {
      title: 'Order ID',
      dataIndex: 'orderId',
      // width: 20,
      fixed: 'left',
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);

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
            {errors.map((error) => {
              return <div>{error && <span className="text-red-500">{error}</span>}</div>;
            })}
          </div>
        );
      },
    },

    {
      title: 'Link Product',
      dataIndex: 'externalLink',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('externalLink');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <div className="flex justify-between gap-2 items-center">
                <Tooltip title={record.externalLink}>
                  <a href={record.externalLink} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
                    {record.externalLink}
                  </a>
                </Tooltip>
                <div className="shrink-0 flex justify-center items-center">
                  <CopyButton content={record.externalLink} size={16} />
                </div>
              </div>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Link Picture',
      dataIndex: 'imageLink',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';
        let imageUrl = '';

        if (record.imageLink) {
          try {
            imageUrl = new URL(record.imageLink).toString();
          } catch {
            error = 'Invalid URL';
          }
        }

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('imageLink');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <div className="flex justify-between gap-2 items-center">
                <Tooltip title={record.imageLink}>
                  <a href={record.imageLink} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
                    {record.imageLink}
                  </a>
                </Tooltip>
                <div className="shrink-0 flex justify-center items-center">
                  <CopyButton content={record.imageLink} size={16} />
                </div>
              </div>
              {imageUrl && <img src={imageUrl} alt="Image" width={100} />}
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Title',
      dataIndex: 'title',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('title');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <Tooltip title={record.title}>
                <span className="max-w-[10ch] break-words">{record.title}</span>
              </Tooltip>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Color',
      dataIndex: 'color',
      // width: 10,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('color');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <Tooltip title={record.color}>
                <span className="truncate">{record.color}</span>
              </Tooltip>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Size',
      dataIndex: 'size',
      // width: 10,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('size');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <Tooltip title={record.size}>
                <span className="truncate">{record.size}</span>
              </Tooltip>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Quantity',
      dataIndex: 'quantity',
      // width: 10,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('quantity');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <Tooltip title={record.quantity}>
                <span className="truncate">{record.quantity}</span>
              </Tooltip>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Date',
      dataIndex: 'createdDate',
      // width: 15,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('createdDate');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <Tooltip title={record.createdDate || ''}>
                <span className="truncate">{record.createdDate || ''}</span>
              </Tooltip>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Link Label',
      dataIndex: 'shippingLabelUrl',
      // width: 20,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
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
            <div>
              <div className="flex justify-between gap-2 items-center">
                <Tooltip title={record.shippingLabelUrl}>
                  <a href={record.shippingLabelUrl} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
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
      // width: 20,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('trackingNumber');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <div className="flex justify-between gap-2 items-center">
                <Tooltip title={record.trackingNumber}>
                  <a href={record.trackingNumber} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
                    {record.trackingNumber}
                  </a>
                </Tooltip>
                <div className="shrink-0 flex justify-center items-center">
                  <CopyButton content={record.trackingNumber} size={16} />
                </div>
              </div>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    ...(type === DROPSHIP_ORDER_TYPE.CUSTOM
      ? [
          {
            title: 'Local Tracking',
            dataIndex: 'localTracking',
            // width: 20,

            render: (_: any, record: any) => {
              const validData = ExcelImportDropShipOrderZod.safeParse(record);
              let error = '';

              if (!validData.success) {
                const issues = validData.error.issues;
                const issue = issues.find((issue) => {
                  return issue.path.includes('localTracking');
                });

                if (issue) error = issue.message;
              }

              return (
                <div>
                  <div>
                    <div className="flex justify-between gap-2 items-center">
                      <Tooltip title={record.trackingNumber}>
                        <a href={record.localTracking} target="_blank" rel="noreferrer" className="line-clamp-1 w-fit">
                          {record.localTracking}
                        </a>
                      </Tooltip>
                      <div className="shrink-0 flex justify-center items-center">
                        <CopyButton content={record.localTracking} size={16} />
                      </div>
                    </div>
                  </div>
                  <div>{error && <span className="text-red-500">{error}</span>}</div>
                </div>
              );
            },
          },
          {
            title: 'Weight',
            dataIndex: 'weight',
            // width: 20,

            render: (_: any, record: any) => {
              const validData = ExcelImportDropShipOrderZod.safeParse(record);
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
                    <div className="flex justify-between gap-2 items-center">
                      <Tooltip title={record.weight}>
                        <span className="line-clamp-1 w-fit">{record.weight}</span>
                      </Tooltip>
                    </div>
                  </div>
                  <div>{error && <span className="text-red-500">{error}</span>}</div>
                </div>
              );
            },
          },
        ]
      : []),
    {
      title: 'Seller Note',
      dataIndex: 'sellerNote',
      // width: 20,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('sellerNote');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span className="max-w-[10ch] break-words">{record.sellerNote}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Dịch vụ scan active tracking 48h (1.5$)',
      dataIndex: 'scanTracking',
      // width: 25,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        console.log('🚀 ~ PreviewOrders ~ validData:', validData);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('scanTracking');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>
                {validData.data?.scanTracking === true ? 'Yes' : validData.data?.scanTracking === false ? 'No' : ''}
              </span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'First Name',
      dataIndex: 'firstName',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('firstName');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.firstName}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Last Name',
      dataIndex: 'lastName',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('lastName');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.lastName}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Country',
      dataIndex: 'country',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('country');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.country}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Region',
      dataIndex: 'region',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('region');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.region}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Address Line 1',
      dataIndex: 'addressLine1',
      // width: 20,
      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('addressLine1');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.addressLine1}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'Address Line 2',
      dataIndex: 'addressLine2',
      // width: 20,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('addressLine2');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.addressLine2}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },
    {
      title: 'City',
      dataIndex: 'city',
      // width: 20,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('city');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.city}</span>
            </div>
            <div>{error && <span className="text-red-500">{error}</span>}</div>
          </div>
        );
      },
    },

    {
      title: 'Zip',
      dataIndex: 'zip',
      // width: 20,

      render: (_: any, record: any) => {
        const validData = ExcelImportDropShipOrderZod.safeParse(record);
        let error = '';

        if (!validData.success) {
          const issues = validData.error.issues;
          const issue = issues.find((issue) => {
            return issue.path.includes('zip');
          });

          if (issue) error = issue.message;
        }

        return (
          <div>
            <div>
              <span>{record.zip}</span>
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
      const resp = await RepositoryRemote.dropShipOrder.importDropShipOrders(type, { fileContent });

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
      const validData = ExcelImportDropShipOrderZod.safeParse(item);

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
        -
        <p>
          <span className="text-green-500">Items</span>: {dataSource2.current.length}{' '}
        </p>
        -
        <p>
          <span className="text-green-500">Quantity</span>:{' '}
          {dataSource2.current.reduce((acc: any, item: any) => acc + parseInt(item.quantity), 0)}{' '}
        </p>
        -
        <p>
          <span className="text-red-500">Invalid</span>: {countOrdersError()}{' '}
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

import React, { useEffect, useState } from 'react';
import { Button, Tooltip, Modal, Affix, Input, Table } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { toast } from 'sonner';
import { useLocation, useNavigate } from 'react-router-dom';
import { Trash2, Search, ImagePlus, Edit } from '@/components/icons';

import { ProviderCode, type Order, type Product, type ResArtwork } from 'shared';

import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';
import { CONFIG as C } from '../../../constants';

import BreadCrumb from '../../../components/common/BreadCrumb';
import SectionTitle from '../../../components/common/SectionTitle';
import ProductSystem from '../../../components/products/ProductSystem';
import SelectArtworkModal from '../../../components/products/selectArtworkModal';
import SelectProductModal from '../../../components/products/selectProductModal';
import { RepositoryRemote } from '../../../services';
import { handleAxiosError } from '../../../utils';

const { Column, ColumnGroup } = Table;

interface DataType {
  key: React.Key;
  firstName: string;
  lastName: string;
  age: number;
  address: string;
  tags: string[];
}

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.ALL_ORDER,
    title: 'Orders',
  },
  {
    path: PATHS.PRODUCT_MATCH,
    title: 'Duplicate Order',
  },
];

const ProductDuplicate: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { orderIds } = location.state;
  const [dataTable, setDataTable] = useState<Order[]>([]);
  const [orderProductDuplicate, setOrderProductDuplicate] = useState<any[]>([]);
  const [openPreviewImage, setOpenPreviewImage] = useState<boolean>(false);
  const [openModalSelectArtwork, setOpenModalSelectArtwork] = useState<boolean>(false);
  const [openModalSelectMockup, setOpenModalSelectMockup] = useState<boolean>(false);
  const [previewImage, setPreviewImage] = useState<ResArtwork | null>();
  const [loading, setLoadingOrder] = useState<boolean>(false);
  const [openModalSelectProduct, setOpenModalSelectProduct] = useState(false);
  const [orderSuccessItemChange, setOrderSuccessItemChange] = useState<any>([]);
  const [orderSelected, setOrderSelected] = useState(null);
  const [selectLineItem, setSelectLineItem] = useState<Order>({});
  const [openMatchProduct, setOpenMatchProduct] = useState(false);
  const [mockUpUrl, setMockUpUrl] = useState<string>('');
  const [prices, setPrices] = useState<{ id: string; price: number }[]>([]);

  const handlePreviewImage = (item: ResArtwork | null) => {
    if (item) {
      setPreviewImage(item);
      setOpenPreviewImage(true);
    }
  };

  const handleToggleDesign = (item: any, key: string, type: string) => {
    if (key === 'remove') {
      const newDataTable = dataTable.map((i: any) => {
        if (i.lineItemId === item.lineItemId) {
          return {
            ...item,
            [`${type}ArtworkId`]: undefined,
            [`${type}Artwork`]: {
              previewUrl: C.DEFAULT_IMAGE,
              thumbUrl: C.DEFAULT_IMAGE,
            },
          };
        }

        return i;
      });
      setDataTable(newDataTable);

      const oldOrderProductDuplicate = orderProductDuplicate.find((order: any) => order.orderId === item?.orderId);
      const oldLineItem = oldOrderProductDuplicate?.lineItems?.find(
        (lineItem: any) => lineItem.lineItemId === item?.lineItemId,
      );

      setOrderProductDuplicate([
        ...orderProductDuplicate.filter((order: any) => order.orderId !== item?.orderId),
        {
          ...oldOrderProductDuplicate,
          lineItems: [
            ...oldOrderProductDuplicate.lineItems.filter((lineItem: any) => lineItem.lineItemId !== item?.lineItemId),
            {
              ...oldLineItem,
              [`${type}ArtworkId`]: undefined,
            },
          ],
        },
      ]);
    } else {
      setSelectLineItem(item);
      setOpenModalSelectArtwork(true);
    }
  };

  const handleToggleMockups = (item: any, key: string, id: string) => {
    if (key === 'add') {
      setSelectLineItem(item);
      setOpenModalSelectMockup(true);
    } else {
      const newDataTable = dataTable.map((i: any) => {
        if (i.lineItemId === item.lineItemId) {
          return {
            ...item,
            mockupIds: [...item.mockupIds.filter((mockupId: string) => mockupId !== id)],
            mockups: [...item.mockups.filter((mockup: any) => mockup._id !== id)],
          };
        }

        return i;
      });
      setDataTable(newDataTable);
      const oldOrderProductDuplicate = orderProductDuplicate.find((order: any) => order.orderId === item?.orderId);
      const oldLineItem = oldOrderProductDuplicate?.lineItems?.find(
        (lineItem: any) => lineItem.lineItemId === item?.lineItemId,
      );
      setOrderProductDuplicate([
        ...orderProductDuplicate.filter((order: any) => order.orderId !== item?.orderId),
        {
          ...oldOrderProductDuplicate,
          lineItems: [
            ...oldOrderProductDuplicate.lineItems.filter((lineItem: any) => lineItem.lineItemId !== item?.lineItemId),
            {
              ...oldLineItem,
              mockupIds: [...oldLineItem.mockupIds.filter((mockupId: string) => mockupId !== id)],
            },
          ],
        },
      ]);
    }
  };

  const onSelectArtwork = (type: string, data: ResArtwork) => {
    const newDataTable = dataTable.map((item) => {
      if (item.lineItemId === selectLineItem.lineItemId) {
        return {
          ...item,
          [`${type}ArtworkId`]: data._id,
          [`${type}Artwork`]: {
            _id: data._id,
            previewUrl: data.previewUrl,
            thumbUrl: data.thumbUrl,
          },
        };
      }

      return item;
    });
    setDataTable(newDataTable);

    const oldOrderProductDuplicate = orderProductDuplicate.find(
      (order: any) => order.orderId === selectLineItem?.orderId,
    );
    const oldLineItem = oldOrderProductDuplicate?.lineItems?.find(
      (lineItem: any) => lineItem.lineItemId === selectLineItem?.lineItemId,
    );

    setOrderProductDuplicate([
      ...orderProductDuplicate.filter((order: any) => order.orderId !== selectLineItem?.orderId),
      {
        ...oldOrderProductDuplicate,
        lineItems: [
          ...oldOrderProductDuplicate.lineItems.filter(
            (lineItem: any) => lineItem.lineItemId !== selectLineItem?.lineItemId,
          ),
          {
            ...oldLineItem,
            [`${type}ArtworkId`]: data._id,
          },
        ],
      },
    ]);

    setOpenModalSelectArtwork(false);
  };

  const handleSelectMockup = async () => {
    try {
      const resp = await RepositoryRemote.order.uploadMockup({
        url: mockUpUrl,
        orderId: selectLineItem?.orderId,
      });
      onSelectMockup(resp?.data.data.id);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const onSelectMockup = (id: string) => {
    const newDataTable = dataTable.map((item) => {
      if (item.lineItemId === selectLineItem.lineItemId) {
        if (item.mockupIds.length === 2) {
          toast.error('You can not add more than 2 mockups');

          return item;
        }

        return {
          ...item,
          mockupIds: [...item.mockupIds, id],
          mockups: [
            ...item.mockups,
            {
              _id: id,
              url: mockUpUrl,
              previewUrl: mockUpUrl,
              thumbUrl: mockUpUrl,
            },
          ],
        };
      }

      return item;
    });
    setDataTable(newDataTable);

    const oldOrderProductDuplicate = orderProductDuplicate.find(
      (order: any) => order.orderId === selectLineItem?.orderId,
    );
    const oldLineItem = oldOrderProductDuplicate?.lineItems?.find(
      (lineItem: any) => lineItem.lineItemId === selectLineItem?.lineItemId,
    );

    setOrderProductDuplicate([
      ...orderProductDuplicate.filter((order: any) => order.orderId !== selectLineItem?.orderId),
      {
        ...oldOrderProductDuplicate,
        lineItems: [
          ...oldOrderProductDuplicate.lineItems.filter(
            (lineItem: any) => lineItem.lineItemId !== selectLineItem?.lineItemId,
          ),
          {
            ...oldLineItem,
            mockupIds: [...oldLineItem.mockupIds, id],
          },
        ],
      },
    ]);

    setOpenModalSelectMockup(false);
  };

  const handleRemoveOrderItem = (item: any) => {
    const orderMatch = orderProductDuplicate.find((order: any) => order.orderId === item.orderId);

    setOrderProductDuplicate([
      ...orderProductDuplicate.filter((order: any) => order.orderId !== item.orderId),
      {
        ...orderMatch,
        lineItems: [...orderMatch.lineItems.filter((lineItem: any) => lineItem.lineItemId !== item?.lineItemId)],
      },
    ]);
    setDataTable((prev: any) => prev.filter((i: any) => i._id !== item._id));
  };

  const handleMatchProduct = async () => {
    let lineItemUpdates: any[] = [];
    const onSuccess = (res: any) => {
      lineItemUpdates = [...lineItemUpdates, ...res.lineItemIds];
      if (res) toast.success(`Match order ${res.code} success 🎉`);
    };

    const handleMatch = async (item: any) => {
      setLoadingOrder(true);
      try {
        console.log('item', item);
        const resp = await RepositoryRemote.order.duplicateOrders(item);
        onSuccess(resp?.data.data);
      } catch (error) {
        handleAxiosError(error);
      }
      setLoadingOrder(false);
    };

    const promise = orderProductDuplicate.map((item: any) => handleMatch(item));

    await Promise.all(promise);

    setOrderSuccessItemChange([...new Set([...orderSuccessItemChange, ...lineItemUpdates])]);
  };

  useEffect(() => {
    let open = true;
    orderProductDuplicate.forEach((item: any) => {
      item.lineItems.forEach((lineItem: any) => {
        open = open && lineItem.variantId !== undefined;
        const orderItem = dataTable.find((i: any) => i.lineItemId === lineItem.lineItemId);

        const optionNames = orderItem.product.optionNames;

        if (orderItem.provider.code === ProviderCode.ONOS) {
          if (lineItem.mockupIds.length !== 1) {
            open = false;
          }
        }

        if (optionNames.includes('Print areas')) {
          let side = orderItem.variantLabel
            .split('/')
            .find((i: any) => i.trim().includes('1') || i.trim().includes('2'));

          if (side) side = side.trim();
          if (side && side.includes('2')) {
            if (orderItem.provider.code === ProviderCode.FLASHSHIP) {
              if (lineItem.mockupIds.length < 2) {
                open = false;
              }
            }

            if (lineItem.frontArtworkId === undefined || lineItem.backArtworkId === undefined) {
              open = false;
            }
            // if (lineItem.mockupIds.length < 2) {
            //   open = false;
            // }
          } else if (side && side.includes('1')) {
            if (orderItem.provider.code === ProviderCode.FLASHSHIP) {
              if (lineItem.mockupIds.length < 1) {
                open = false;
              }
            }

            if (lineItem.frontArtworkId && lineItem.backArtworkId) {
              open = false;
              toast.error(`Please select 1 side artwork for order item ${lineItem.lineItemId}`);
            } else if (!lineItem.frontArtworkId && !lineItem.backArtworkId) {
              open = false;
              toast.error(`Please select 1 side artwork for order item ${lineItem.lineItemId}`);
            }
          }
        }
      });
    });
    setOpenMatchProduct(open);
  }, [orderProductDuplicate]);

  useEffect(() => {
    let dataOrders: Order[] = [];
    const onSuccess = (order: Order) => {
      if (order) {
        dataOrders = [...dataOrders, order];
        const dataOrdersItems = dataOrders
          .map((item: Order) =>
            item.lineItems.map((product: any, index: number) => ({
              externalId: item.externalId,
              orderId: item._id,
              userId: item.userId,
              lineItemId: item.lineItemIds[index],
              shippingServices: `${item.labelService} ${item.shippingType}`,
              providerId: item?.provider?._id,
              ...product,
            })),
          )
          .flat();

        setOrderProductDuplicate([
          ...orderProductDuplicate,
          {
            orderId: order._id,
            externalId: order.externalId,
            lineItems: order.lineItems.map((lineItem: any) => {
              return {
                mockupIds: lineItem.mockupIds,
                lineItemId: lineItem._id,
                variantId: lineItem.variantId,
                frontArtworkId: lineItem?.frontArtworkId || undefined,
                backArtworkId: lineItem?.backArtworkId || undefined,
                quantity: lineItem.quantity,
              };
            }),
          },
        ]);

        setDataTable(dataOrdersItems);
      }
    };

    const handleGetDetailOrder = async (id: string) => {
      setLoadingOrder(true);
      try {
        const resp = await RepositoryRemote.order.getDetailOrder(id);
        onSuccess(resp.data.data);
      } catch (error) {
        handleAxiosError(error);
      }
      setLoadingOrder(false);
    };

    if (orderIds) {
      orderIds.map((id: string) => handleGetDetailOrder(id));
    }
  }, [orderIds]);

  const onChangeProduct = ({ id, key, value }: { id: string; key: string; value: Product }) => {
    let newDataTable = [];
    const dataChange = dataTable.find((item) => item._id === id);

    if (key === 'add') {
      const variants = new Set();
      for (const provider of value.providers) {
        for (const variant of provider.variants) {
          variants.add(variant);
        }
      }

      newDataTable = dataTable.map((item: any) => {
        if (item._id === id) {
          return {
            ...dataChange,
            productId: value._id,
            productTitle: value.title,
            product: { ...value },
            variants: [...variants],
            variantLabel: '',
            provider: undefined,
          };
        }

        return item;
      });
    }
    setDataTable(newDataTable);
  };

  const onSelectProduct = async (data: Product) => {
    try {
      const resp = await RepositoryRemote.catalog.productDetail(data._id);
      onChangeProduct({ id: orderSelected || '', key: 'add', value: resp?.data.data });
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const showProductPrice = (record: Order) => {
    const price = prices.find((price: any) => price.id === record.lineItemId)?.price;

    return price || 0;
  };

  const getRowClassName = (record: any) => {
    if (orderSuccessItemChange.includes(record.lineItemId)) return 'bg-green-200';

    return 'bg-white';
  };

  return (
    <div>
      <div className="">
        <BreadCrumb itemsProps={breadCrumbItems} />
        <SectionTitle title="Duplicate Order" className="mt-5" />

        <Table dataSource={dataTable} bordered loading={loading} rowClassName={getRowClassName} rowHoverable={false}>
          <ColumnGroup title="ORDER PRODUCTS">
            <Column
              align="center"
              title="Product name"
              key="productTitle"
              render={(_: any, record: any) => (
                <ul className="text-start">
                  <li className="py-2">
                    <span className="mr-2">Order (HasaPrint):</span>
                    <Input
                      placeholder="External ID"
                      value={record.externalId}
                      onChange={(e) => {
                        const newDataTable = dataTable.map((item: any) => {
                          if (item.orderId === record.orderId) {
                            return {
                              ...item,
                              externalId: e.target.value,
                            };
                          }

                          return item;
                        });
                        const newOrderDuplicate = orderProductDuplicate.map((order: any) => {
                          if (order.orderId === record.orderId) {
                            return {
                              ...order,
                              externalId: e.target.value,
                            };
                          }

                          return order;
                        });

                        setOrderProductDuplicate(newOrderDuplicate);
                        setDataTable(newDataTable);
                      }}
                    />
                    {/* <Link to={`/orders/${record.orderId}`}>{record.externalId}</Link> */}
                  </li>
                  <li className="py-2">
                    <span className="mr-2">Order Item (HasaPrint):</span>
                    <span>#{record.lineItemId}</span>
                  </li>
                  <li className="pt-2 border-0 border-t-[1px] border-solid border-[#cccccc]">
                    <span className="mr-2">Shipping service:</span>
                    <span>{record.shippingServices}</span>
                  </li>
                </ul>
              )}
            />
            <Column
              align="center"
              title="Image sample"
              key="image-sample"
              render={(_: any, record: any) => (
                <div>
                  <div className="relative inline-block group">
                    <ImagePeek src={record.product?.images?.[0]?.thumbUrl} size={100} />
                    <span
                      className="cursor-pointer absolute top-0 right-0 bottom-0 left-0 flex items-center justify-center bg-[rgba(0,0,0,.3)] opacity-0 group-hover:opacity-100 text-white"
                      onClick={() => {
                        setOpenModalSelectProduct(true);
                        setOrderSelected(record._id);
                      }}
                    >
                      <Edit size={17} />
                    </span>
                  </div>
                  <h3 className="mt-2 font-normal">{record.productTitle}</h3>
                  {openModalSelectProduct && (
                    <SelectProductModal
                      onClose={() => setOpenModalSelectProduct(false)}
                      isOpen={openModalSelectProduct}
                      onSelectProduct={onSelectProduct}
                      product={record.product}
                    />
                  )}
                </div>
              )}
            />
          </ColumnGroup>
          <ColumnGroup title="SYSTEM PRODUCTS">
            <Column
              align="center"
              title="Product info"
              key="system-product-name"
              render={(_: any, record: Order) => (
                <ProductSystem
                  dataOrder={record}
                  orderProductMatch={orderProductDuplicate}
                  setOrderProductMatch={setOrderProductDuplicate}
                  dataTable={dataTable}
                  setDataTable={setDataTable}
                  setPrices={setPrices}
                />
              )}
            />
            <Column
              align="center"
              title="Price"
              key="subTotal"
              dataIndex="subTotal"
              render={(_: any, record: Order) => <div>${showProductPrice(record)}</div>}
            />
            <Column
              align="center"
              title="Design"
              key="lastName"
              render={(_: any, record: Order) => {
                const optionNames = record.product.optionNames;

                let dataDesign: any[] = [];
                let side = '';

                if (optionNames.includes('Print areas')) {
                  side = record.variantLabel.split('/').find((i: string) => i.trim().toLowerCase().includes('side'));

                  if (side) {
                    side = side.trim();
                  }
                  if (side && side.includes('2')) {
                    dataDesign = [
                      {
                        thumbUrl: record?.frontArtwork?.thumbUrl || C.DEFAULT_IMAGE,
                        previewUrl: record?.frontArtwork?.previewUrl || C.DEFAULT_IMAGE,
                        fileName: 'Front',
                      },
                      {
                        thumbUrl: record?.backArtwork?.thumbUrl || C.DEFAULT_IMAGE,
                        previewUrl: record?.backArtwork?.previewUrl || C.DEFAULT_IMAGE,
                        fileName: 'Back',
                      },
                    ];
                  } else if (side && side.includes('1')) {
                    if (record?.frontArtworkId && record?.backArtworkId) {
                      dataDesign = [
                        {
                          thumbUrl: record?.frontArtwork?.thumbUrl,
                          previewUrl: record?.frontArtwork?.previewUrl,
                          fileName: 'Front',
                        },
                        {
                          thumbUrl: record?.backArtwork?.thumbUrl,
                          previewUrl: record?.backArtwork?.previewUrl,
                          fileName: 'Back',
                        },
                      ];
                    } else if (record?.frontArtworkId) {
                      dataDesign = [
                        {
                          thumbUrl: record?.frontArtwork?.thumbUrl,
                          previewUrl: record?.frontArtwork?.previewUrl,
                          fileName: 'Front',
                        },
                      ];
                    } else if (record?.backArtworkId) {
                      dataDesign = [
                        {
                          thumbUrl: record?.backArtwork?.thumbUrl,
                          previewUrl: record?.backArtwork?.previewUrl,
                          fileName: 'Back',
                        },
                      ];
                    } else {
                      dataDesign = [
                        {
                          thumbUrl: C.DEFAULT_IMAGE,
                          previewUrl: C.DEFAULT_IMAGE,
                          fileName: '',
                        },
                      ];
                    }
                  }
                } else if (record?.frontArtworkId && record?.backArtworkId) {
                  dataDesign = [
                    {
                      thumbUrl: record?.frontArtwork?.thumbUrl,
                      previewUrl: record?.frontArtwork?.previewUrl,
                      fileName: 'Front',
                    },
                    {
                      thumbUrl: record?.backArtwork?.thumbUrl,
                      previewUrl: record?.backArtwork?.previewUrl,
                      fileName: 'Back',
                    },
                  ];
                } else if (record?.frontArtworkId) {
                  dataDesign = [
                    {
                      thumbUrl: record?.frontArtwork?.thumbUrl,
                      previewUrl: record?.frontArtwork?.previewUrl,
                      fileName: 'Front',
                    },
                  ];
                } else if (record?.backArtworkId) {
                  dataDesign = [
                    {
                      thumbUrl: record?.backArtwork?.thumbUrl,
                      previewUrl: record?.backArtwork?.previewUrl,
                      fileName: 'Back',
                    },
                  ];
                } else {
                  dataDesign = [
                    {
                      thumbUrl: C.DEFAULT_IMAGE,
                      previewUrl: C.DEFAULT_IMAGE,
                      fileName: '',
                    },
                  ];
                }

                return (
                  <div>
                    {dataDesign.map((item: any) => {
                      const className = `py-4 last:border-0 ${side.includes('1') ? '' : 'last:border-t-[1px]'} last:border-solid last:border-[#cccccc] flex flex-wrap justify-center`;

                      return (
                        <div className={className}>
                          {item.thumbUrl !== C.DEFAULT_IMAGE && (
                            <Tooltip
                              placement="top"
                              title={`View large ${item.fileName.toLowerCase()}`}
                              className="cursor-pointer mr-4"
                            >
                              <Search size={17} onClick={() => handlePreviewImage(item)} />
                            </Tooltip>
                          )}
                          <div>
                            <div className="relative inline-block group">
                              <ImagePeek
                                src={item.thumbUrl}
                                size={100}
                                previewSrc={item.previewUrl}
                              />
                              <span
                                className="cursor-pointer absolute top-0 right-0 bottom-0 left-0 flex items-center justify-center bg-[rgba(0,0,0,.3)] opacity-0 group-hover:opacity-100 text-white"
                                onClick={() =>
                                  handleToggleDesign(
                                    record,
                                    item.thumbUrl === C.DEFAULT_IMAGE ? 'add' : 'remove',
                                    item.fileName.toLowerCase(),
                                  )
                                }
                              >
                                {item.thumbUrl === C.DEFAULT_IMAGE ? <ImagePlus size={17} /> : <Trash2 size={17} />}
                              </span>
                            </div>
                            <p className="font-semibold mt-1">{item.fileName}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }}
            />
            <Column
              align="center"
              title="Mockups"
              key="mockups"
              render={(_: any, record: Order) => {
                const mockups: any[] = [
                  {
                    thumbUrl: C.DEFAULT_IMAGE,
                    previewUrl: C.DEFAULT_IMAGE,
                    fileName: '',
                  },
                  ...record.mockups,
                ];

                return (
                  <div>
                    {mockups.map((item: any) => {
                      return (
                        <div className="py-4 last:border-0 last:border-solid last:border-[#cccccc] flex flex-wrap justify-center">
                          {item.thumbUrl !== C.DEFAULT_IMAGE && (
                            <Tooltip placement="top" className="cursor-pointer mr-4">
                              <Search size={17} onClick={() => handlePreviewImage(item)} />
                            </Tooltip>
                          )}
                          <div>
                            <div className="relative inline-block group">
                              {item.thumbUrl === C.DEFAULT_IMAGE ? (
                                <Button
                                  icon={<ImagePlus size={17} />}
                                  onClick={() =>
                                    handleToggleMockups(
                                      record,
                                      item.thumbUrl === C.DEFAULT_IMAGE ? 'add' : 'remove',
                                      item._id,
                                    )
                                  }
                                />
                              ) : (
                                <>
                                  <ImagePeek
                                    src={item.thumbUrl}
                                    size={100}
                                    previewSrc={item.previewUrl}
                                  />
                                  <span
                                    className="cursor-pointer absolute top-0 right-0 bottom-0 left-0 flex items-center justify-center bg-[rgba(0,0,0,.3)] opacity-0 group-hover:opacity-100 text-white"
                                    onClick={() =>
                                      handleToggleMockups(
                                        record,
                                        item.thumbUrl === C.DEFAULT_IMAGE ? 'add' : 'remove',
                                        item._id,
                                      )
                                    }
                                  >
                                    {item.thumbUrl === C.DEFAULT_IMAGE ? <ImagePlus size={17} /> : <Trash2 size={17} />}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="font-semibold mt-1">{item.fileName}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }}
            />
            <Column
              key="action"
              align="center"
              render={(_: any, record: DataType) => (
                <div>
                  <span onClick={() => handleRemoveOrderItem(record)} className="cursor-pointer">
                    <Trash2 size={17} />
                  </span>
                </div>
              )}
            />
          </ColumnGroup>
        </Table>
      </div>
      <Affix offsetBottom={0}>
        <div className="flex flex-wrap items-center justify-end gap-4 w-full bg-white border-0 border-solid border-t-[1px] border-[#eaecf0] px-10 py-2">
          <Button onClick={() => navigate('/orders/list')}>Cancel</Button>
          <Button type="primary" onClick={handleMatchProduct} disabled={!openMatchProduct}>
            Duplicate Order
          </Button>
        </div>
      </Affix>
      {previewImage?.previewUrl && (
        <Modal
          title={`${previewImage?.fileName ? previewImage?.fileName : ''} Design`}
          centered
          open={openPreviewImage}
          footer={false}
          onCancel={() => setOpenPreviewImage(false)}
          className="bg-[#fafafa]"
        >
          <div className="text-center w-full h-full">
            <ImagePeek
              src={previewImage?.previewUrl}
              alt={previewImage?.fileName ? previewImage?.fileName : ''}
            />
          </div>
        </Modal>
      )}

      {openModalSelectArtwork && (
        <SelectArtworkModal
          onClose={() => setOpenModalSelectArtwork(false)}
          isOpen={openModalSelectArtwork}
          onSelectArtwork={onSelectArtwork}
        />
      )}

      {openModalSelectMockup && (
        <Modal
          title="Mockup URL"
          open={openModalSelectMockup}
          onOk={handleSelectMockup}
          onCancel={() => setOpenModalSelectMockup(false)}
        >
          <p className="mb-4">Mockup URL?</p>
          <Input value={mockUpUrl} onChange={(e) => setMockUpUrl(e.target.value)} />
        </Modal>
      )}
    </div>
  );
};

export default ProductDuplicate;

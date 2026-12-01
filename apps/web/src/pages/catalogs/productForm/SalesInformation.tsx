import { Input, InputNumber, Typography, Button, Tooltip, Table, type ColumnsType } from '@/components/compat';
import { toast } from 'sonner';
import { ClipboardCopy, ClipboardPaste, Eye, Pencil, Plus } from '@/components/icons';
import React, { useState } from 'react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';
import { PAGE_SIZE_OPTIONS, ProviderType, type ProductVariant, type Provider } from 'shared';
import { v4 as uuidv4 } from 'uuid';
import { csvParse, tsvFormat, tsvParse } from 'd3-dsv';
import type { ProductFormValues, VariantSettingType } from '.';
import { getPathByIndex, handleAxiosError } from '../../../utils';
import BatchEdit from './BatchEdit';
import VariationItem from './variationItem';
import EditStockQuantity from './EditStockQuantity';
import { RepositoryRemote } from '@/services';
import ViewLogs from './ViewLogs';
export default function SalesInformation({
  form,
  dataTableRef,
  selectedProvider,
}: {
  form: UseFormReturn<ProductFormValues>;
  dataTableRef: any;
  selectedProvider: Provider;
}) {
  console.log('dataTableRef: ', dataTableRef);
  const productId = getPathByIndex(4);
  const [rerender, setRerender] = useState(false);
  const [modalEditStockQuantity, setModalEditStockQuantity] = useState({
    openModal: false,
    variantId: '',
    stockQuantity: 0,
  });
  const [modalViewLogs, setModalViewLogs] = useState({
    openModal: false,
    variantId: '',
  });

  const providers = form.watch('providers');
  const variantsSetting = form.watch('variantsSetting');
  const {
    fields: variantFields,
    append: appendVariant,
    remove: removeVariant,
  } = useFieldArray({ control: form.control, name: 'variantsSetting' });
  const selectedProviderData = providers?.find((provider: Provider) => provider._id === selectedProvider._id);
  const isBetaStock = selectedProvider?.type === ProviderType.Stock && import.meta.env.VITE_PROD;

  const handleDataTable = (variants: VariantSettingType[]) => {
    function generateCombinations(arrays: any[]) {
      return arrays?.reduce(
        (acc, curr) => acc.flatMap((c: any) => curr.map((n: ConcatArray<never>) => [].concat(c, n))),
        [[]],
      );
    }

    const validVariants = variants?.filter((v) => v.variantName.value !== '' && v.variantName !== null);

    const combinations = generateCombinations(validVariants?.map((v) => v.options));

    const getVariantExist = (index: number) => {
      if (!productId) return {};
      if (!selectedProviderData?.dataTable || !selectedProviderData.dataTable.length) return {};

      return selectedProviderData.dataTable[index];
    };

    const data = combinations?.map((combination: { id: string; value: string }[], index: number) => {
      const variantKeys = validVariants.reduce(
        (acc, variant, i) => {
          const key = `${variant.variantName?.id}-${combination[i].id || ''}`;

          return {
            ...acc,
            [variant.variantName.value]: combination[i].value || '',
            keys: [...acc.keys, key],
          };
        },
        { keys: [] } as { keys: string[] },
      );

      const key = variantKeys.keys.join('&');
      const variantExist = getVariantExist(index);
      // const variantExist = productId && dataTableRef.current ? dataTableRef.current[index] : {};

      return {
        key,
        price:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.price || '',
        providerPrice:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.providerPrice || '',
        weight:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.weight || '',
        shippingFee:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.shippingFee || '',
        extraItemFee:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.extraItemFee || '',
        providerSku:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.providerSku || '',
        sku:
          dataTableRef.current?.find(
            (data: ProductVariant) => data.key === key || key.includes(data.key) || data?.key?.includes(key),
          )?.sku || '',
        ...validVariants.reduce(
          (acc, variant, i) => ({
            ...acc,
            [variant.variantName.value]: combination[i].value || '',
          }),
          {},
        ),
        ...variantExist,
        options: combination.map((c) => c.value),
      };
    });

    const columns: ColumnsType<Record<string, any>> = validVariants?.map((variant) => ({
      title: variant.variantName.value,
      dataIndex: variant.variantName.value,
      key: variant.variantName.value,
      width: '140px',
    }));

    columns.push({
      title: 'Price',
      dataIndex: 'price',
      key: 'price',
      render: (text: string, record: { [key: string]: string }) => (
        <InputNumber
          type="number"
          min={0}
          value={record.price}
          onBlur={(e) => {
            const newData = dataTableRef?.current.map((data: ProductVariant) => {
              if (data.key === record.key) {
                return { ...data, price: e.target.value };
              }

              return data;
            });
            setRerender(!rerender);
            dataTableRef.current = newData;
            form.setValue(
              'providers',
              providers.map((provider: Provider) => {
                if (provider._id === selectedProvider._id) {
                  return {
                    ...provider,
                    dataTable: newData,
                  };
                }

                return provider;
              }),
            );
          }}
          className="rounded-sm"
        />
      ),
      width: '60px',
    });

    columns.push({
      title: 'Provider Price',
      dataIndex: 'providerPrice',
      key: 'providerPrice',
      render: (text: string, record: { [key: string]: string }) => (
        <InputNumber
          type="number"
          min={0}
          value={record.providerPrice}
          onBlur={(e) => {
            const newData = dataTableRef?.current.map((data: ProductVariant) => {
              if (data.key === record.key) {
                return { ...data, providerPrice: e.target.value };
              }

              return data;
            });
            setRerender(!rerender);
            dataTableRef.current = newData;
            form.setValue(
              'providers',
              providers.map((provider: Provider) => {
                if (provider._id === selectedProvider._id) {
                  return {
                    ...provider,
                    dataTable: newData,
                  };
                }

                return provider;
              }),
            );
          }}
          className="rounded-sm"
        />
      ),
      width: '60px',
    });

    if (isBetaStock) {
      columns.push({
        title: 'Weight',
        dataIndex: 'weight',
        key: 'weight',
        render: (text: string, record: { [key: string]: string }) => (
          <InputNumber
            type="number"
            min={0}
            value={record.weight}
            onBlur={(e) => {
              const newData = dataTableRef?.current.map((data: ProductVariant) => {
                if (data.key === record.key) {
                  return { ...data, weight: e.target.value };
                }

                return data;
              });
              setRerender(!rerender);
              dataTableRef.current = newData;
              form.setValue(
                'providers',
                providers.map((provider: Provider) => {
                  if (provider._id === selectedProvider._id) {
                    return {
                      ...provider,
                      dataTable: newData,
                    };
                  }

                  return provider;
                }),
              );
            }}
            className="rounded-sm"
          />
        ),
        width: '60px',
      });
    } else {
      columns.push({
        title: 'Shipping Fee',
        dataIndex: 'shippingFee',
        key: 'shippingFee',
        render: (text: string, record: { [key: string]: string }) => (
          <InputNumber
            type="number"
            min={0}
            value={record.shippingFee}
            onBlur={(e) => {
              const newData = dataTableRef?.current.map((data: ProductVariant) => {
                if (data.key === record.key) {
                  return { ...data, shippingFee: e.target.value };
                }

                return data;
              });
              setRerender(!rerender);
              dataTableRef.current = newData;
              form.setValue(
                'providers',
                providers.map((provider: Provider) => {
                  if (provider._id === selectedProvider._id) {
                    return {
                      ...provider,
                      dataTable: newData,
                    };
                  }

                  return provider;
                }),
              );
            }}
            className="rounded-sm"
          />
        ),
        width: '60px',
      });

      columns.push({
        title: 'Extra Item Fee',
        dataIndex: 'extraItemFee',
        key: 'extraItemFee',
        render: (text: string, record: { [key: string]: string }) => (
          <InputNumber
            type="number"
            min={0}
            value={record.extraItemFee}
            onBlur={(e) => {
              const newData = dataTableRef?.current.map((data: ProductVariant) => {
                if (data.key === record.key) {
                  return { ...data, extraItemFee: e.target.value || 0 };
                }

                return data;
              });
              setRerender(!rerender);
              dataTableRef.current = newData;
              form.setValue(
                'providers',
                providers.map((provider: Provider) => {
                  if (provider._id === selectedProvider._id) {
                    return {
                      ...provider,
                      dataTable: newData,
                    };
                  }

                  return provider;
                }),
              );
            }}
            className="rounded-sm"
          />
        ),
        width: '60px',
      });
    }

    columns.push({
      title: 'Stock Quantity',
      dataIndex: 'stockQuantity',
      key: 'stockQuantity',
      render: (text: string, record: { [key: string]: string }) =>
        isBetaStock ? (
          <div className="flex justify-center items-center gap-5">
            <div className="w-[50px] text-start">
              <span className="text-sm font-semibold text-gray-500">{record.stockQuantity}</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Tooltip title="Edit">
                <Pencil
                  size={14}
                  className="cursor-pointer"
                  color="#6b7280"
                  onClick={() =>
                    setModalEditStockQuantity({
                      openModal: true,
                      variantId: record._id,
                      stockQuantity: Number(record.stockQuantity),
                    })
                  }
                />
              </Tooltip>
              <Tooltip title="View history">
                <Eye size={14} className="cursor-pointer" color="#6b7280" onClick={() => setModalViewLogs({ openModal: true, variantId: record._id })} />
              </Tooltip>
            </div>
          </div>
        ) : (
          <InputNumber
            type="number"
            min={0}
            value={record.stockQuantity}
            disabled={isBetaStock}
            onBlur={(e) => {
              const newData = dataTableRef?.current.map((data: ProductVariant) => {
                if (data.key === record.key) {
                  return { ...data, stockQuantity: e.target.value || 0 };
                }

                return data;
              });
              setRerender(!rerender);
              dataTableRef.current = newData;
              form.setValue(
                'providers',
                providers.map((provider: Provider) => {
                  if (provider._id === selectedProvider._id) {
                    return {
                      ...provider,
                      dataTable: newData,
                    };
                  }

                  return provider;
                }),
              );
            }}
            className="rounded-sm"
          />
        ),
      width: isBetaStock ? '120px' : '60px',
    });

    // columns.push({
    //   title: 'Quantity',
    //   dataIndex: 'quantity',
    //   key: 'quantity',
    //   render: (text: string, record: { [key: string]: string }) => (
    //     <InputNumber
    //       type="number"
    //       min="0"
    //       value={record.quantity}
    //       onBlur={(e) => {
    //         const newData = dataTableRef?.current.map((data: ProductVariant) => {
    //           if (data.key === record.key) {
    //             return { ...data, quantity: e.target.value };
    //           }

    //           return data;
    //         });
    //         setRerender(!rerender);
    //         dataTableRef.current = newData;
    //         form.setFieldsValue({
    //           providers: providers.map((provider: Provider) => {
    //             if (provider._id === selectedProvider._id) {
    //               return {
    //                 ...provider,
    //                 dataTable: newData,
    //               };
    //             }

    //             return provider;
    //           }),
    //         });
    //       }}
    //       className="w-[130px] rounded-sm"
    //     />
    //   ),
    //   width: '150px',
    // });

    columns.push({
      // SKU public (khách nhìn thấy) — backend tự sinh từ typeCode + color/size, chỉ đọc
      title: 'Public SKU',
      dataIndex: 'sku',
      key: 'sku',
      render: (_: string, record: { [key: string]: string }) =>
        record.sku ? (
          <span className="inline-block font-mono text-[13px] font-medium text-ink-secondary">{record.sku}</span>
        ) : (
          <span className="text-[13px] italic text-ink-tertiary">auto on save</span>
        ),
      width: '180px',
    });

    columns.push({
      // Factory SKU (ẩn với user) — backend tự sinh SKU public từ typeCode + color/size
      title: 'Factory SKU',
      dataIndex: 'providerSku',
      key: 'providerSku',
      render: (text: string, record: { [key: string]: string }) => (
        <Input
          defaultValue={record.providerSku}
          placeholder="Factory SKU"
          onBlur={(e) => {
            const newData = dataTableRef?.current.map((data: ProductVariant) => {
              if (data.key === record.key) {
                return { ...data, providerSku: e.target.value };
              }

              return data;
            });
            setRerender(!rerender);
            dataTableRef.current = newData;
            form.setValue(
              'providers',
              providers.map((provider: Provider) => {
                if (provider._id === selectedProvider._id) {
                  return {
                    ...provider,
                    dataTable: newData,
                  };
                }

                return provider;
              }),
            );
          }}
          className="w-[240px] rounded-sm"
        />
      ),
      width: '200px',
    });

    return {
      data,
      columns,
    };
  };

  const handleApplyBatchEdit = (valueSelected: { [key: string]: string }, valueChanged: ProductVariant) => {
    const newData = dataTableRef?.current.map((data: ProductVariant) => {
      const shouldChange = Object.keys(valueSelected).every((key) => {
        return valueSelected[key] === 'All' || data[key] === valueSelected[key];
      });

      if (shouldChange) {
        return {
          ...data,
          price: Number(valueChanged.price || data.price),
          providerPrice: Number(valueChanged.providerPrice || data.providerPrice),
          weight: Number(valueChanged.weight || data.weight),
          shippingFee: Number(valueChanged.shippingFee || data.shippingFee),
          extraItemFee: Number(valueChanged.extraItemFee || data.extraItemFee),
          sku: valueChanged.sku || data.sku,
        };
      }

      return data;
    });

    dataTableRef.current = newData;
    form.setValue(
      'providers',
      providers.map((provider: Provider) => {
        if (provider._id === selectedProvider._id) {
          return {
            ...provider,
            dataTable: newData,
          };
        }

        return provider;
      }),
    );
    setRerender(!rerender);
  };

  const checkEmptyVariants = (variants: VariantSettingType[]) => {
    if (!variants) return true;

    if (variants && variants?.length === 1) {
      const item = variants[0];
      if (item.variantName.value === '' || item.options.every((option) => option.value === '')) {
        return true;
      }
    }

    return false;
  };

  const handleCopySaleInfo = async () => {
    const data = {
      dataTable: dataTableRef.current,
      variantsSetting: form.getValues('variantsSetting'),
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(data));
      toast.success('Copied');
    } catch (err) {
      toast.error(`${err} copy!`);
    }
  };

  const handleCopyExcel = async () => {
    const textData = tsvFormat(dataTableRef.current);

    try {
      await navigator.clipboard.writeText(textData);
      toast.success('Excel Copied');
    } catch (err) {
      toast.error(`${err} copy!`);
    }
  };

  const handlePasteExcel = () => {
    navigator.clipboard.readText().then((text) => {
      const data = tsvParse(text);

      const currentData = structuredClone(dataTableRef.current);

      for (let i = 0; i < currentData.length; i++) {
        for (const newVariant of data) {
          if (currentData[i].code === newVariant.code) {
            delete newVariant.code;
            delete newVariant.options;
            // delete newVariant.stockQuantity;

            currentData[i] = {
              ...currentData[i],
              ...newVariant,
            };
          }
        }
      }

      console.log('🚀 ~ navigator.clipboard.readText ~ currentData:', currentData);

      form.setValue(
        'providers',
        providers.map((provider: Provider) => {
          if (provider._id === selectedProvider._id) {
            return {
              ...provider,
              dataTable: currentData,
            };
          }

          return provider;
        }),
      );
      dataTableRef.current = currentData;
    });
  };

  const handlePasteSaleInfo = () => {
    navigator.clipboard.readText().then((text) => {
      const data = JSON.parse(text);
      form.setValue('variantsSetting', data.variantsSetting);
      form.setValue(
        'providers',
        providers.map((provider: Provider) => {
          if (provider._id === selectedProvider._id) {
            return {
              ...provider,
              dataTable: data.dataTable,
              variantsSetting: data.variantsSetting,
            };
          }

          return provider;
        }),
      );
      dataTableRef.current = data.dataTable;
    });
  };

  const handlePasteNewSaleInfo = () => {
    navigator.clipboard.readText().then((text) => {
      const data = JSON.parse(text);
      form.setValue('variantsSetting', data.variantsSetting);
      form.setValue(
        'providers',
        providers.map((provider: Provider) => {
          if (provider._id === selectedProvider._id) {
            return {
              ...provider,
              dataTable: data.dataTable.map((item: ProductVariant) => ({ ...item, _id: '' })),
              variantsSetting: data.variantsSetting,
            };
          }

          return provider;
        }),
      );
      dataTableRef.current = data.dataTable;
    });
  };

  const META_PASTE_KEYS = new Set([
    'key',
    'price',
    'providerPrice',
    'weight',
    'shippingFee',
    'extraItemFee',
    'sku',
    'providerSku',
    '_id',
    'productId',
    'providerId',
    'code',
    'options',
    'stockQuantity',
  ]);

  const handlePasteDataFromExcel = async () => {
    try {
      const raw = await navigator.clipboard.readText();
      const text = raw.replace(/\r/g, '').trim();
      if (!text) {
        toast.error('Clipboard is empty');
        return;
      }

      const firstLine = text.split('\n', 1)[0];
      const records = firstLine.includes('\t') ? tsvParse(text) : csvParse(text);
      if (!records.length) {
        toast.error('No data rows found');
        return;
      }

      const headers = (records.columns ?? []).map((h) => h.trim()).filter(Boolean);
      const variantColumns = headers.filter((h) => !META_PASTE_KEYS.has(h));
      if (!variantColumns.length) {
        toast.error('No variant columns detected');
        return;
      }

      const variantsSetting: VariantSettingType[] = variantColumns.map((col) => {
        const seen = new Set<string>();
        const options: { id: string; value: string }[] = [];
        for (const item of records) {
          const value = ((item as Record<string, string>)[col] ?? '').trim();
          if (value && !seen.has(value)) {
            seen.add(value);
            options.push({ id: `OP_${uuidv4().substring(0, 8)}`, value });
          }
        }
        return {
          variantName: { id: `VA_${uuidv4().substring(0, 8)}`, value: col },
          options,
          isDone: true,
        };
      });

      const findIds = (col: string, value: string) => {
        const variant = variantsSetting.find((v) => v.variantName.value === col);
        const option = variant?.options.find((o) => o.value === value);
        if (!variant || !option) return null;
        return { variantId: variant.variantName.id, optionId: option.id };
      };

      const transformedData = records.map((rawItem) => {
        const item = rawItem as Record<string, string>;
        const keyParts: string[] = [];
        const optionValues: string[] = [];
        const variantValues: Record<string, string> = {};
        for (const col of variantColumns) {
          const value = (item[col] ?? '').trim();
          const ids = findIds(col, value);
          if (ids) keyParts.push(`${ids.variantId}-${ids.optionId}`);
          optionValues.push(value);
          variantValues[col] = value;
        }

        return {
          key: keyParts.join('&'),
          price: item.price ?? '',
          providerPrice: item.providerPrice ?? '',
          weight: item.weight ?? '',
          shippingFee: item.shippingFee ?? '',
          extraItemFee: item.extraItemFee ?? '',
          sku: item.sku ?? '',
          ...variantValues,
          options: optionValues,
        };
      });

      form.setValue('variantsSetting', variantsSetting);
      form.setValue(
        'providers',
        providers.map((provider: Provider) => {
          if (provider._id === selectedProvider._id) {
            return {
              ...provider,
              dataTable: transformedData,
              variantsSetting,
            };
          }

          return provider;
        }),
      );
      dataTableRef.current = transformedData;
      toast.success(`Pasted ${transformedData.length} variants`);
    } catch (err) {
      toast.error('Failed to read clipboard contents');
    }
  };

  const onUpdateStockQuantity = async (variantId: string, stockQuantity: number, note: string) => {
    try {
      await RepositoryRemote.product.updateProductVariant(variantId, { stockQuantity, note });
      const newData = dataTableRef?.current.map((data: ProductVariant) => {
        if (data._id === variantId) {
          return { ...data, stockQuantity: stockQuantity || 0 };
        }

        return data;
      });
      // setRerender(!rerender);
      dataTableRef.current = newData;
      form.setValue(
        'providers',
        providers.map((provider: Provider) => {
          if (provider._id === selectedProvider._id) {
            return {
              ...provider,
              dataTable: newData,
            };
          }

          return provider;
        }),
      );
      toast.success('Update stock quantity successfully');
      setModalEditStockQuantity({
        openModal: false,
        variantId: '',
        stockQuantity: 0,
      });
    } catch (error) {
      handleAxiosError(error);
    }
  };

  return (
    <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
      <div className="flex justify-between items-center mb-5">
        <p className="text-[20px] font-semibold">Sale Information</p>
        <div className="flex gap-3">
          <Button className="flex gap-2 items-center" onClick={handleCopyExcel} size="small">
            <ClipboardPaste size={14} />
            <span>Copy Excel</span>
          </Button>
          <Button className="flex gap-2 items-center" onClick={handlePasteExcel} size="small">
            <ClipboardCopy size={14} />
            <span>Paste Excel</span>
          </Button>
          <Button className="flex gap-2 items-center" onClick={handleCopySaleInfo} size="small">
            <ClipboardPaste size={14} />
            <span>Copy</span>
          </Button>
          <Button className="flex gap-2 items-center" onClick={handlePasteSaleInfo} size="small">
            <ClipboardCopy size={14} />
            <span>Paste</span>
          </Button>
          <Button className="flex gap-2 items-center" onClick={handlePasteNewSaleInfo} size="small">
            <ClipboardCopy size={14} />
            <span>Paste New</span>
          </Button>
          <Button className="flex gap-2 items-center" onClick={handlePasteDataFromExcel} size="small">
            <ClipboardCopy size={14} />
            <span>Paste From Excel</span>
          </Button>
        </div>
      </div>

      {variantFields.map((variantField, index) => (
        <VariationItem
          form={form}
          key={variantField.id}
          index={index}
          fields={variantFields}
          remove={removeVariant}
          selectedProviderData={selectedProviderData}
          dataTableRef={dataTableRef.current}
        />
      ))}

      {/* Variant khoá 2 trục Color × Size — không cho thêm trục (Print Side/Type Print/Shipping tách ra Variation options) */}

      {!checkEmptyVariants(variantsSetting) && (
        <BatchEdit
          variantsSetting={variantsSetting}
          handleApplyBatchEdit={handleApplyBatchEdit}
          isBetaStock={isBetaStock}
        />
      )}

      {!checkEmptyVariants(variantsSetting) &&
        (() => {
          const tableData = handleDataTable(variantsSetting);
          dataTableRef.current = tableData?.data;

          return (
            <Typography>
              <Table
                columns={tableData?.columns}
                dataSource={dataTableRef.current}
                bordered
                pagination={{
                  pageSizeOptions: PAGE_SIZE_OPTIONS,
                  showSizeChanger: true,
                }}
              />
            </Typography>
          );
        })()}

      {modalEditStockQuantity.openModal && (
        <EditStockQuantity
          openModal={modalEditStockQuantity.openModal}
          setOpenModal={(openModal: boolean) => setModalEditStockQuantity((prev) => ({ ...prev, openModal }))}
          variantId={modalEditStockQuantity.variantId}
          stockQuantity={modalEditStockQuantity.stockQuantity}
          onUpdateStockQuantity={onUpdateStockQuantity}
        />
      )}

      {modalViewLogs.openModal && (
        <ViewLogs
          openModal={modalViewLogs.openModal}
          setOpenModal={(openModal: boolean) => setModalViewLogs((prev) => ({ ...prev, openModal }))}
          variantId={modalViewLogs.variantId}
        />
      )}
    </div>
  );
}

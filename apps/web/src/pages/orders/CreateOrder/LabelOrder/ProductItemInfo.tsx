import { Plus } from '@/components/icons';
import { Button, Tooltip, InputNumber, Select } from '@/components/compat';
import { ImagePeek } from '@/components/ui/ImagePeek';
import { toast } from 'sonner';
import { ImagePlus, Trash2 } from '@/components/icons';
import React, { useState } from 'react';
import { type ResArtwork, type Product, Status } from 'shared';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import SelectArtworkModal from '../../../../components/products/selectArtworkModal';
import SelectProductModal from '../../../../components/products/selectProductModal';
import { CONFIG } from '../../../../constants';
import { extractOptions, handleGetVariant, handleOptionVariantNames } from '../../../../utils/product';
import { convertDataColorSelect } from '../../../../utils/selectOption';
import { RepositoryRemote } from '../../../../services';
import { handleAxiosError } from '../../../../utils';

export default function ProductItemInfo({
  product,
  onDeleteProduct,
  onChangeProduct,
}: {
  product: any;
  onDeleteProduct: (id: string) => void;
  onChangeProduct: ({ id, key, value }: { id: string; key: string; value: any }) => void;
}) {
  const [openModalSelectProduct, setOpenModalSelectProduct] = useState(false);
  const [openModalSelectArtwork, setOpenModalSelectArtwork] = useState(false);

  const onSelectProduct = async (data: Product, isAddProduct: boolean) => {
    if (isAddProduct) {
      try {
        const resp = await RepositoryRemote.catalog.productDetail(data._id);
        const filterData = (rawData: any) => ({
          ...rawData,
          providers: rawData.providers.filter((provider: any) => provider.status === Status.Active),
        });

        const filteredData = filterData(resp?.data.data);

        onChangeProduct({
          id: data.id || '',
          key: 'add',
          value: filteredData,
        });
      } catch (error) {
        handleAxiosError(error);
      }
    } else
      onChangeProduct({
        id: data.id || '',
        key: 'update',
        value: data,
      });
  };

  const onSelectArtwork = (type: string, data: ResArtwork) => {
    onChangeProduct({ id: product.id, key: type, value: data });
    toast.success(`Apply side ${type} successfully`);
    setOpenModalSelectArtwork(false);
  };

  const onDeleteArtwork = (type: string) => {
    onChangeProduct({ id: product.id, key: type, value: {} });
  };

  const renderProductRow = () => {
    if (product?.isDefault)
      return (
        <div className="table table-auto border border-collapse w-full">
          <div className="table-row w-full">
            <div className="table-cell border w-[30%] text-center py-3 font-semibold border-solid border-gray-200 cursor-pointer">
              <Button
                type="primary"
                ghost
                className="block mx-auto"
                onClick={() => setOpenModalSelectProduct(true)}
                icon={<Plus size={16} />}
              >
                Add product
              </Button>
            </div>
            <div className="table-cell border w-[70%] text-center py-3 font-semibold border-solid border-gray-200" />
          </div>
        </div>
      );

    const { title, id, variants, images, optionNames, providerId } = product ?? {};
    const dataSelectVariants = handleOptionVariantNames(
      optionNames || [],
      variants.filter((variant: any) => variant.providerId === providerId) || [],
    );
    console.log('dataSelectVariants', dataSelectVariants);

    const showProductPrice = () => {
      const options = Object.values(extractOptions(product));

      return handleGetVariant(variants || [], options)?.price;
    };

    return (
      <div className="table table-auto border border-collapse w-full">
        <div className="table-row w-full">
          <div className="table-cell border w-[30%] text-center align-middle items-center justify-center py-3 font-semibold border-solid border-gray-200">
            <div>
              <div
                className="flex items-center justify-center gap-2 cursor-pointer"
                onClick={() => setOpenModalSelectProduct(true)}
              >
                <p className="text-[18px]">{title}</p>
                {/* <p className="text-xs text-gray-400">
                  ({size} - {color})
                </p> */}
              </div>
              <div
                className="flex flex-wrap  w-full mt-1 mb-1 max-w-[260px] mx-auto gap-2 justify-center"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex gap-1 flex-col w-[124px]">
                  <p className="text-[#475467]">{product?.providers?.length} Providers</p>
                  <Select
                    showSearch
                    filterOption={(input, option): boolean =>
                      option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                    }
                    defaultValue={product?.providerId}
                    onChange={(value) => onChangeProduct({ id, key: 'providerId', value })}
                    className="flex-1"
                    value={product?.providerId}
                    options={product?.providers?.map((provider: any) => ({
                      value: provider.providerId,
                      label: provider.name,
                    }))}
                  />
                </div>
                {product.providerId && dataSelectVariants && dataSelectVariants.length
                  ? dataSelectVariants.map((item, index) => {
                      return (
                        <div className="flex gap-1 flex-col w-[124px]" key={index}>
                          <p className="text-[#475467]">
                            {item.values.length} {item.name}
                          </p>
                          <Select
                            showSearch
                            filterOption={(input, option): boolean =>
                              option?.label?.toString().toLowerCase().includes(input.toLowerCase()) || false
                            }
                            defaultValue={product[item.key]}
                            onChange={(value) => onChangeProduct({ id, key: item.key, value })}
                            className="flex-1"
                            value={product[item.key]}
                            options={
                              item.name.toLocaleLowerCase() === 'color'
                                ? convertDataColorSelect(item.values)
                                : item.values.map((value) => ({ value, label: value }))
                            }
                          />
                        </div>
                      );
                    })
                  : null}
              </div>
              <InputNumber
                addonBefore="Quantity"
                defaultValue={1}
                className="mt-2"
                min={1}
                onChange={(value) => onChangeProduct({ id, key: 'quantity', value })}
              />
            </div>
          </div>
          <div className="table-cell align-middle border w-[15%] text-center py-3 font-semibold border-solid border-gray-200 ">
            <div className="flex justify-center items-center h-full my-auto">
              <ImagePeek
                src={images?.[0]?.thumbUrl || CONFIG.DEFAULT_IMAGE}
                alt="mockup"
                size={100}
                className="rounded-sm"
                previewSrc={images?.[0]?.previewUrl}
              />
            </div>
          </div>
          <div className="table-cell align-middle border w-[35%] text-center py-3 font-semibold border-solid border-gray-200">
            <div className="flex gap-10 justify-center">
              <div>
                <p className="mb-2">Front</p>
                {!product?.front?._id ? (
                  <Tooltip title="Choose front image">
                    <ImagePlus
                      size={40}
                      strokeWidth={1.35}
                      onClick={() => setOpenModalSelectArtwork(true)}
                      className="cursor-pointer text-[#77808f] font-normal rounded-sm"
                    />
                  </Tooltip>
                ) : (
                  <div>
                    <ImagePeek
                      src={product.front.thumbUrl}
                      alt="front"
                      size={80}
                      className="rounded-sm"
                      imgClassName="object-contain"
                      previewSrc={product.front.previewUrl}
                    />
                    <p className="text-red-500 font-semibold cursor-pointer" onClick={() => onDeleteArtwork('front')}>
                      Delete
                    </p>
                  </div>
                )}
              </div>
              <div>
                <p className="mb-2">Back</p>
                {!product?.back?._id ? (
                  <Tooltip title="Choose back image">
                    <ImagePlus
                      size={40}
                      strokeWidth={1.35}
                      onClick={() => setOpenModalSelectArtwork(true)}
                      className="cursor-pointer text-[#77808f] font-normal"
                    />
                  </Tooltip>
                ) : (
                  <div>
                    <ImagePeek
                      src={product.back.thumbUrl}
                      alt="back"
                      size={80}
                      className="rounded-sm"
                      imgClassName="object-contain"
                      previewSrc={product.back.previewUrl}
                    />
                    <p className="text-red-500 font-semibold cursor-pointer" onClick={() => onDeleteArtwork('back')}>
                      Delete
                    </p>
                  </div>
                )}
              </div>
            </div>
            {!product?.front?._id && !product?.back?._id && (
              <FormField
                name="validateProduct"
                render={() => (
                  <FormItem>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>
          <div className="table-cell align-middle border w-[10%] text-center py-3 font-semibold border-solid border-gray-200">
            ${showProductPrice()}
          </div>
          <div className="table-cell align-middle border w-[10%] text-center font-semibold border-solid border-gray-200 ">
            <Trash2
              className="cursor-pointer text-[#475467] hover:text-red-500"
              size="18px"
              onClick={() => onDeleteProduct(id)}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      {renderProductRow()}

      {openModalSelectProduct && (
        <SelectProductModal
          onClose={() => setOpenModalSelectProduct(false)}
          isOpen={openModalSelectProduct}
          onSelectProduct={onSelectProduct}
          product={product}
        />
      )}

      {openModalSelectArtwork && (
        <SelectArtworkModal
          onClose={() => setOpenModalSelectArtwork(false)}
          isOpen={openModalSelectArtwork}
          onSelectArtwork={onSelectArtwork}
        />
      )}
    </div>
  );
}

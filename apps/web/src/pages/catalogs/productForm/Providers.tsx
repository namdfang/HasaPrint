import { Popconfirm, Input, List, Button } from '@/components/compat';
import { Plus, SquareX, Mail, User, Edit, Trash2 } from '@/components/icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { ProviderType, Status, type Provider } from 'shared';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import type { ProductFormValues } from '.';
import { CONFIG } from '../../../constants';
import SalesInformation from './SalesInformation';
import SelectProviderModal from './SelectProviderModal';
import { getPathByIndex } from '../../../utils';
import { RepositoryRemote } from '@/services';
import { useDebounce } from '@/hooks/useDebounce';

const styleSelect = {
  backgroundColor: CONFIG.PRIMARY_BACKGROUND_COLOR,
  border: `2px solid ${CONFIG.PRIMARY_COLOR}`,
};

export default function Providers({
  form,
  providerList,
}: {
  form: UseFormReturn<ProductFormValues>;
  providerList: Provider[];
}) {
  const productId = getPathByIndex(4);
  const dataTableRef = useRef(null);
  const providers = form.watch('providers');
  const seller = form.watch('seller');
  const [selectedProvider, setSelectedProvider] = useState<Provider>();
  const [openModal, setOpenModal] = useState(false);
  const [emailsSearch, setEmailsSearch] = useState<string>('');
  const emailSearchDebounce = useDebounce(emailsSearch, 300);
  const [userSearchList, setUserSearchList] = useState<any[]>([]);
  const [editSeller, setEditSeller] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!emailSearchDebounce) {
      setUserSearchList([]);
      return;
    }
    (async () => {
      try {
        const response = await RepositoryRemote.users.getUsers(`?search=${emailSearchDebounce}&limit=10&page=1`);
        if (cancelled) return;
        setUserSearchList(
          response.data.data.map((item: any) => ({ name: item.fullName, email: item.email, _id: item._id })),
        );
      } catch (error) {
        console.log(error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [emailSearchDebounce]);

  useEffect(() => {
    // Auto-select provider đầu tiên khi providers đến từ reset (edit mode / prefill Hapix Clone)
    if (!selectedProvider && providers?.length) {
      setSelectedProvider(providers[0]);
      dataTableRef.current = providers[0].dataTable;
      form.setValue('variantsSetting', providers[0].variantsSetting);
    }
  }, [productId, providers]);

  const handleDeleteProvider = useCallback(
    (provider: Provider) => {
      const newProviders = providers.filter((item: Provider) => item._id !== provider._id);
      form.setValue('providers', newProviders);
      if (selectedProvider?._id === provider._id && newProviders.length) {
        setSelectedProvider(newProviders[0]);
        dataTableRef.current = newProviders[0].dataTable;
        form.setValue('variantsSetting', newProviders[0].variantsSetting);
      } else if (!newProviders.length) {
        setSelectedProvider(null);
        dataTableRef.current = null;
      }
    },
    [form, providers, selectedProvider],
  );

  const handleSelectProvider = useCallback(
    (provider: Provider) => {
      setSelectedProvider(provider);
      form.setValue('variantsSetting', provider.variantsSetting);
      dataTableRef.current = provider.dataTable;
    },
    [form],
  );

  const handleModalOk = useCallback(
    (providerData: any) => {
      form.setValue('providers', providerData);
      if (!selectedProvider && providerData.length) {
        setSelectedProvider(providerData[0]);
        form.setValue('variantsSetting', providerData[0].variantsSetting);
        dataTableRef.current = providerData[0].dataTable;
      }
      setOpenModal(false);
    },
    [form, selectedProvider],
  );

  // if (!providers || !providers.length) return null;

  return (
    <>
      <div className="bg-white rounded-md p-7" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
        <p className="text-[20px] font-semibold mb-5">Providers</p>
        <div>
          <div className="flex flex-wrap gap-4">
            {providers && providers.length
              ? providers.map((item: Provider, index: number) => (
                  <FormField
                    key={item.id}
                    control={form.control}
                    name={`providers.${index}`}
                    render={() => (
                      <FormItem className="mb-0">
                        <div
                          key={item.id}
                          onClick={() => item?.status === Status.Active && handleSelectProvider(item)}
                          className={`relative ${item?.status === Status.Active ? 'cursor-pointer hover:bg-orange-100' : 'cursor-not-allowed hover:bg-neutral-100 text-gray-300'} w-[224px] transition duration-300  text-center font-semibold p-4 border-solid border-gray-200 border-[1px] rounded-md `}
                          style={
                            selectedProvider?._id === item?._id || selectedProvider?._id === item?.providerId
                              ? styleSelect
                              : {}
                          }
                        >
                          {item.name}
                          <Popconfirm
                            className="absolute top-[-8px] right-[-11px] rounded-sm bg-gray-50"
                            title="Are you sure to delete this provider?"
                            onPopupClick={(e) => e.stopPropagation()}
                            onConfirm={() => handleDeleteProvider(item)}
                          >
                            <SquareX
                              onClick={(e) => e.stopPropagation()}
                              size={18}
                              color="red"
                              className="absolute top-2 right-2 cursor-pointer"
                            />
                          </Popconfirm>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))
              : null}
            <div
              className="flex w-[224px] gap-1 font-semibold px-4 py-4 rounded-md text-primary items-center text-[16px] cursor-pointer hover:text-primary-500 hover:bg-gray-100"
              onClick={() => setOpenModal(true)}
            >
              <Plus size={18} /> Add Provider
            </div>
          </div>
        </div>
        {import.meta.env.VITE_PROD &&
          providers.length > 0 &&
          providers.every((provider: Provider) => {
            const currentProvider = providerList.find((item) => item._id === provider._id);
            console.log('currentProvider: ', currentProvider);

            return currentProvider?.type === ProviderType.Stock;
          }) && (
            <>
              <div className="mt-8 pt-8 border-t border-gray-200">
                <div className="flex items-center gap-2">
                  <p className="text-[20px] font-semibold relative">Seller</p>
                  {!seller?._id && (
                    <Button
                      type="text"
                      icon={<Plus size={16} />}
                      className="text-primary-500 hover:text-primary hover:bg-gray-100 bg-gray-200"
                      onClick={() => setEditSeller(true)}
                    />
                  )}
                </div>
                <div className="max-w-md mt-3">
                  {seller?._id && (
                    <div className="flex items-center justify-between gap-4 mb-6 p-4 rounded-lg border border-solid border-gray-200 bg-white shadow-sm">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center border border-solid border-primary/20">
                          <User className="text-primary" size={24} />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-800">{seller.name}</p>
                          <p className="text-sm text-gray-600">{seller.email}</p>
                        </div>
                      </div>
                      <div>
                        <Button
                          type="text"
                          icon={<Edit size={16} />}
                          className="text-gray-500 hover:text-primary hover:bg-primary/10 mr-1"
                          onClick={() => setEditSeller(true)}
                        />
                        <Popconfirm
                          title="Are you sure to remove this seller?"
                          onConfirm={() => {
                            form.setValue('seller', { name: 'Unknown', email: 'Unknown', _id: '' });
                            form.setValue('sellerId', '');
                          }}
                        >
                          <Button
                            type="text"
                            icon={<Trash2 size={16} />}
                            className="text-gray-500 hover:text-red-500 hover:bg-red-50"
                          />
                        </Popconfirm>
                      </div>
                    </div>
                  )}
                  {editSeller && (
                    <>
                      <div className="relative">
                        <Input
                          value={emailsSearch}
                          prefix={<Mail className="text-gray-500 mr-2" size={20} />}
                          placeholder="Search seller by email..."
                          className="pr-12 h-11 border border-solid hover:border-primary/50 focus:border-primary"
                          onChange={(e) => setEmailsSearch(e.target.value)}
                        />
                      </div>
                      {userSearchList.length > 0 && (
                        <List
                          className="bg-white rounded-lg border border-solid border-gray-200 mt-1"
                          dataSource={userSearchList}
                          renderItem={(item) => (
                            <List.Item
                              className="p-3 hover:bg-gray-50 cursor-pointer"
                              onClick={() => {
                                form.setValue('seller', item);
                                form.setValue('sellerId', item._id);
                                setEmailsSearch('');
                                setUserSearchList([]);
                                setEditSeller(false);
                              }}
                            >
                              <div className="flex items-center gap-4 px-5">
                                <div>
                                  <p className="text-sm font-medium text-gray-900">{item.name}</p>
                                  <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <span>{item.email}</span>
                                  </div>
                                </div>
                              </div>
                            </List.Item>
                          )}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            </>
          )}
      </div>
      {selectedProvider && (
        <SalesInformation selectedProvider={selectedProvider} form={form} dataTableRef={dataTableRef} />
      )}
      {openModal && (
        <SelectProviderModal
          isOpen={openModal}
          setOpenModal={setOpenModal}
          providers={providers}
          initProviderData={providerList}
          handleOk={handleModalOk}
        />
      )}
    </>
  );
}

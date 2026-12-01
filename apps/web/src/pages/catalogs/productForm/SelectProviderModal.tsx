import React, { useState } from 'react';
import { Modal } from '@/components/compat';
import { Status, type Provider } from 'shared';
import { v4 as uuidv4 } from 'uuid';
import { CONFIG } from '../../../constants';

const styleSelect = (status: boolean) => ({
  backgroundColor: status ? CONFIG.PRIMARY_BACKGROUND_COLOR : CONFIG.DISABLE_BACKGROUND_COLOR,
  border: `2px solid ${status ? CONFIG.PRIMARY_COLOR : CONFIG.DISABLE_BORDER_COLOR}`,
});

export default function SelectProviderModal({
  isOpen,
  setOpenModal,
  providers,
  initProviderData,
  handleOk,
}: {
  isOpen: boolean;
  setOpenModal: (value: boolean) => void;
  providers: Provider[];
  initProviderData: Provider[];
  handleOk: (providerData: Provider[]) => void;
}) {
  const [providerData, setProviderData] = useState(providers || []);

  const handleSelectProvider = (provider: Provider) => {
    if (providerData && providerData.length && providerData.find((item) => item._id === provider._id)) {
      setProviderData(providerData.filter((item) => item._id !== provider._id));
    } else {
      setProviderData([...providerData, provider]);
    }
  };

  return (
    <Modal
      title="Select Provider"
      onOk={() => handleOk(providerData)}
      open={isOpen}
      onCancel={() => setOpenModal(false)}
      width={530}
    >
      <div className="flex flex-wrap gap-4">
        {initProviderData
          .map((item) => ({
            ...item,
            variantsSetting: [
              {
                variantName: {
                  id: `VA_${uuidv4().substring(0, 8)}`,
                  value: '',
                },
                options: [
                  {
                    id: `OP_${uuidv4().substring(0, 8)}`,
                    value: '',
                  },
                ],
              },
            ],
            dataTable: [],
          }))
          .map((store) => (
            <div
              key={store._id}
              onClick={() => handleSelectProvider(store)}
              className={`${store.status === Status.Active ? 'cursor-pointer hover:bg-orange-100' : 'cursor-not-allowed hover:bg-neutral-100 text-gray-300'} w-[150px] transition duration-300 text-center font-semibold p-4 border-solid border-gray-200 border-[1px] rounded-md `}
              style={
                providerData && providerData.length && providerData.find((item) => item._id === store._id)
                  ? styleSelect(store.status === Status.Active)
                  : {}
              }
            >
              {store.name}
            </div>
          ))}
      </div>
    </Modal>
  );
}

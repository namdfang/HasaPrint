import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Modal } from '@/components/compat';

import { DropshipOrderStatus, RoleType, type UpdateDropShipOrderInfoDto } from 'shared';
import { useAuthStore } from '@/store/authStore';
import { RepositoryRemote } from '../../../services';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { handleAxiosError } from '../../../utils';

interface ChangeDropShipItemFormModalProps {
  modalTitle: string;
  isOpenModal: any;
  itemData?: any;
  orderData?: any;
  reload: () => void;
}

const ChangeDropShipItemFormModal: React.FC<ChangeDropShipItemFormModalProps> = ({
  modalTitle,
  isOpenModal,
  itemData,
  orderData,
  reload,
}) => {
  const form = useForm<UpdateDropShipOrderInfoDto>({
    defaultValues: {
      sku: '',
      externalLink: '',
      localTracking: '',
      purchaseAccount: '',
      purchaseOrderId: '',
    },
  });
  const [openModal, setOpenModal] = isOpenModal;
  const { profile } = useAuthStore();

  const onFinish = async (values: UpdateDropShipOrderInfoDto) => {
    const dataSubmit = {
      sku: values.sku,
      externalLink: values.externalLink,
      barcode: values.barcode,
      localTracking: values.localTracking,
      cnyPrice: values.cnyPrice,
      purchaseOrderId: values.purchaseOrderId,
      purchaseAccount: values.purchaseAccount,
    };

    try {
      await RepositoryRemote.dropShipOrder.updateDropShipOrderInfo(itemData._id, dataSubmit);
      reload();
      setOpenModal(false);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  useEffect(() => {
    if (itemData) {
      form.reset({
        sku: itemData.sku ?? '',
        externalLink: itemData.externalLink ?? '',
        cnyPrice: itemData.cnyPrice,
        localTracking: itemData.localTracking ?? '',
        purchaseAccount: itemData.purchaseAccount ?? '',
        purchaseOrderId: itemData.purchaseOrderIds?.[itemData.purchaseOrderIds.length - 1] || '',
      });
    }
  }, [itemData]);

  return (
    <Modal
      title={modalTitle}
      open={openModal}
      footer={false}
      onCancel={() => {
        setOpenModal(false);
      }}
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onFinish)}
          autoComplete="off"
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="sku"
            render={({ field }) => (
              <FormItem>
                <FormLabel>SKU</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ''}
                    disabled={
                      ![DropshipOrderStatus.Processing, DropshipOrderStatus.ShipOut].includes(orderData.status) ||
                      profile?.role.name === RoleType.Seller ||
                      profile?.role.name === RoleType.SellerManager
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="externalLink"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Product Link</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} disabled={orderData.isPaid} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="cnyPrice"
            render={({ field }) => (
              <FormItem>
                <FormLabel>CNY Price</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ''}
                    disabled={profile?.role.name !== RoleType.Logistics}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="localTracking"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Local Tracking</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    value={field.value ?? ''}
                    disabled={
                      ![
                        DropshipOrderStatus.Processing,
                        DropshipOrderStatus.ShipOut,
                        DropshipOrderStatus.Fulfillment,
                        DropshipOrderStatus.ShipmentReceived,
                        DropshipOrderStatus.Adjustment,
                        DropshipOrderStatus.AdjustmentCompleted,
                      ].includes(orderData.status)
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="purchaseAccount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase Account</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="purchaseOrderId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Purchase Order ID</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value ?? ''} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {itemData?.purchaseOrderIds?.length > 0 && (
            <div className="mb-4 px-2">
              <div className="text-sm font-medium mb-1">Purchase Order ID History:</div>
              <div className="bg-gray-50 p-2 rounded">
                {itemData.purchaseOrderIds.map((id: string, index: number) => (
                  <div key={index} className="text-sm text-ink-secondary mb-1">
                    {index + 1}. {id}
                  </div>
                ))}
              </div>
            </div>
          )}

          <Button type="primary" htmlType="submit" className="w-full">
            Save
          </Button>
        </form>
      </Form>
    </Modal>
  );
};

export { ChangeDropShipItemFormModal };

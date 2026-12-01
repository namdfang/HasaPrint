import React, { useEffect, useState } from 'react';
import { Tag, Button, Divider } from '@/components/compat';
import { toast } from 'sonner';
import { TriangleAlert, Wallet } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

import { handleAxiosError, maskEmail } from '../../../utils';
import type { BreadCrumbItem } from '../../../types';
import { PATHS } from '../../../constants/paths';
import { useAuthStore } from '../../../store/authStore';

import BreadCrumb from '../../../components/common/BreadCrumb';
import SectionTitle from '../../../components/common/SectionTitle';
import MakePaymentTable from '../../../components/Orders/MakePaymentTable';
import { RepositoryRemote } from '../../../services';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.DROPSHIP_ORDER,
    title: 'Drop Shipping orders',
  },
  {
    path: PATHS.MAKE_PAYMENT_DROP_SHIP,
    title: 'Make payment',
  },
];

const MakePayment = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { orders } = location.state;
  const [ordersNotPayment, setOrdersNotPayment] = useState<any>({});
  const [calculateOrders, setCalculateOrders] = useState<any>({});
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [enablePayNowButton, setEnablePayNowButton] = useState<boolean>(false);
  const [loading, setLoadingOrder] = useState<boolean>(false);
  const { profile, setProfile, setLoading } = useAuthStore();

  const fetchProfile = async () => {
    try {
      const resp = await RepositoryRemote.auth.getMe();
      setProfile(resp.data.data);
    } catch (error) {
      handleAxiosError(error);
    }
  };

  const handlePayNow = async () => {
    const payOrderIds = {
      orderIds: calculateOrders?.map((item: any) => item.orderId),
    };

    setLoading(true);
    try {
      await RepositoryRemote.dropShipOrder.payOrders(payOrderIds);
      toast.success('Payment success');
      fetchProfile();
      navigate(PATHS.DROPSHIP_ORDER);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  const getProfileInfo = async () => {
    setLoading(true);
    try {
      const resp = await RepositoryRemote.auth.getMe();
      setProfile(resp?.data?.data);
    } catch (error) {
      handleAxiosError(error);
    }
    setLoading(false);
  };

  useEffect(() => {
    const onSuccess = (res: any) => {
      if (res) {
        setTotalAmount(res.totalAmount);
        const orderErr = res.orders.filter((item: any) => item.message);
        const orderPayment = res.orders.filter((item: any) => !item.message);
        if (orderErr.length) setOrdersNotPayment(orderErr);
        if (orderPayment.length) setCalculateOrders(orderPayment);
        setEnablePayNowButton(true);
      }
    };

    const handleCalculatePaymentOrders = async () => {
      setLoadingOrder(true);
      try {
        const resp = await RepositoryRemote.dropShipOrder.calculatePaymentOrders(orders);
        onSuccess(resp?.data?.data);
      } catch (error) {
        handleAxiosError(error);
      }
      setLoadingOrder(false);
    };

    handleCalculatePaymentOrders();
    getProfileInfo();
  }, [orders]);

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />
      <SectionTitle title="Make payment" className="my-5" />

      <div className="flex flex-wrap gap-6">
        <div className="w-full md:flex-1 bg-[#F5F5F5] p-10 rounded-lg">
          <h3>Order not ready for payment</h3>
          <Tag color="orange" className="flex flex-wrap py-2 gap-2 my-5">
            <TriangleAlert size={17} />
            <strong>
              The following orders can not be processed due to some reasons, please resolve them and re-try.
            </strong>
          </Tag>
          {ordersNotPayment?.length > 0 && <MakePaymentTable data={ordersNotPayment} loading={loading} />}
        </div>

        <div className="w-full md:w-[30%]">
          <div className="bg-[#F5F5F5] p-10 rounded-lg mb-6">
            <h3>Payment information</h3>
            <div className="flex flex-wrap items-center gap-3 mt-5">
              <Wallet className="text-primary-500" />
              <div className="font-medium">
                <p>{maskEmail(profile?.email)}</p>
                <p>${profile?.balance}</p>
              </div>
            </div>
          </div>

          <div className="bg-[#F5F5F5] p-10 rounded-lg">
            <h3>My orders</h3>
            <p>{calculateOrders?.length} orders</p>
            <Divider />
            <div className="flex flex-wrap items-center">
              <span className="flex-1">Total</span>
              <strong className="text-primary-500 text-lg">${totalAmount}</strong>
            </div>
            <Divider />
            <Button type="primary" className="w-full" onClick={() => handlePayNow()} disabled={!enablePayNowButton}>
              Pay now
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MakePayment;

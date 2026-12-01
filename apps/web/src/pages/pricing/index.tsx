import React, { useState } from 'react';
import { Tabs } from '@/components/compat';

import type { BreadCrumbItem } from '../../types';
import { PATHS } from '../../constants/paths';
import BreadCrumb from '../../components/common/BreadCrumb';
import SectionTitle from '../../components/common/SectionTitle';
import PriceGroupTab from './PriceGroupTab';
import CustomerOverrideTab from './CustomerOverrideTab';

const breadCrumbItems: BreadCrumbItem[] = [
  {
    path: PATHS.PRICING,
    title: 'Pricing Management',
  },
];

const PricingPage = () => {
  const [activeTab, setActiveTab] = useState('price-groups');

  const tabItems = [
    {
      key: 'price-groups',
      label: 'Price Groups',
      children: <PriceGroupTab />,
    },
    {
      key: 'customer-overrides',
      label: 'Customer Overrides',
      children: <CustomerOverrideTab />,
    },
  ];

  return (
    <div className="px-10 py-5">
      <BreadCrumb itemsProps={breadCrumbItems} />

      <div className="my-5">
        <SectionTitle title="Pricing Management" className="text-2xl" />
      </div>

      <Tabs
        items={tabItems}
        activeKey={activeTab}
        onChange={setActiveTab}
        size="large"
        className="font-semibold"
      />
    </div>
  );
};

export default PricingPage;

import React from 'react';

import CopyButton from '@/components/common/CopyButton';

interface OrderTableMobileItemProps {
  isCopy?: boolean;
  label: string;
  value: any;
  subValue?: string;
  onClick?: () => void;
}

const OrderTableMobileItem = ({ isCopy, label, value, subValue, onClick }: OrderTableMobileItemProps) => {
  return (
    <div className="mb-2 flex flex-wrap">
      <span className={`w-[110px]${isCopy ? ' relative' : ''}`}>
        {isCopy && (
          <div className="absolute right-[100%]">
            <CopyButton content={value} size={14} />
          </div>
        )}
        <span className="font-bold mx-2">{label}</span>
      </span>
      <span className={`break-words w-[calc(100%-110px)]${onClick ? ' text-blue-500' : ''}`} onClick={onClick}>
        {value} {subValue}
      </span>
    </div>
  );
};

export default OrderTableMobileItem;

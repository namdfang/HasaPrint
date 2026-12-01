import React from 'react';

interface ProductTimeProps {
  productionTime?: string;
  shippingTime?: string;
  className?: string;
}

function ProductTime({ productionTime, shippingTime, className }: ProductTimeProps) {
  return (
    <div
      className={`absolute top-[10px] right-0 left-0 z-[1] px-4 flex flex-wrap justify-end items-center gap-2${className ? ` ${className}` : ''}`}
    >
      {productionTime && (
        <p className="bg-[#f06022] text-white px-2 py-1 rounded shadow-[0_1px_2px_0_rgba(0,0,0,.1)]">
          Production in {productionTime} days
        </p>
      )}
      {shippingTime && (
        <p className="bg-[green] text-white px-2 py-1 rounded shadow-[0_1px_2px_0_rgba(0,0,0,.1)]">
          Shipping in {shippingTime} days
        </p>
      )}
    </div>
  );
}

export default ProductTime;

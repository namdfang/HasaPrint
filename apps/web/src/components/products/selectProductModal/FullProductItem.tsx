import React, { useEffect, useState } from 'react';
import type { Product } from 'shared';
import { CONFIG } from '../../../constants';

const styleSelect = {
  backgroundColor: CONFIG.PRIMARY_BACKGROUND_COLOR,
  border: `2px solid ${CONFIG.PRIMARY_COLOR}`,
};

export default function FullProductItem({
  product,
  setSelectedProduct,
  selectedProduct,
}: {
  product: Product;
  setSelectedProduct: (data: Product) => void;
  selectedProduct: Product;
}) {
  const [productInfo, setProductInfo] = useState<Product>({ ...product, providerId: product.providers[0]?.providerId });

  useEffect(() => {
    setProductInfo(() => ({
      ...productInfo,
    }));
  }, []);

  return (
    <div
      className="bg-white rounded-lg overflow-hidden shadow-lg hover:shadow-md hover:shadow-orange-400 duration-300 h-full"
      onClick={() => {
        setSelectedProduct({ ...productInfo, id: selectedProduct.id });
      }}
      style={selectedProduct?._id === product._id ? styleSelect : { border: '2px solid transparent' }}
    >
      <div className="w-[100%] h-[13vw] relative">
        <img
          src={product?.images?.[0]?.thumbUrl || CONFIG.DEFAULT_IMAGE}
          alt="Main"
          className="w-full h-full object-contain cursor-pointer"
          loading="lazy"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.onerror = null;
            target.src = CONFIG.DEFAULT_IMAGE;
          }}
        />
        <input
          type="checkbox"
          name={product._id}
          checked={!!setSelectedProduct && selectedProduct?._id === product._id}
          defaultChecked={!!setSelectedProduct && selectedProduct?._id === product._id}
          className="absolute top-2 left-2 cursor-pointer w-6 h-6 accent-primary"
        />
      </div>
      <div className="px-4 py-2">
        <p className="h-[30px] webkit-box text-black line-clamp-1 text-[18px] font-semibold">{product.title}</p>

        <div className="flex gap-2 items-end mt-2">
          <p className="font-semibold text-primary text-[15px]">
            ${product.minPrice} - ${product.maxPrice}
          </p>
        </div>
        <div className="flex w-full mt-1 mb-1 gap-2 text-gray-500" onClick={(e) => e.stopPropagation()}>
          {`${Object.entries(product.summary)
            .map(([key, value]) => `${value} ${key}`)
            .join(' - ')} ${Object.keys(product.summary).length !== 0 ? ' - ' : ''} ${product.providers} Providers`}
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { FormField, FormItem, FormMessage } from '@/components/ui/form';
import ProductItemInfo from './ProductItemInfo';

type ProductType = {
  id?: string;
  _id?: string;
  quantity: number;
  mockup: string;
  price: number;
  isDefault?: boolean;
  front?: any;
  back?: any;
};

export default function ProductsInfo({
  products,
  onChangeProduct,
  onDeleteProduct,
}: {
  products: ProductType[];
  onChangeProduct: ({ id, key, value }: { id: string; key: string; value: any }) => void;
  onDeleteProduct: (id: string) => void;
}) {
  return (
    <div className="bg-white rounded-md p-7 mt-8 mb-8" style={{ boxShadow: '0 1px 4px rgba(0,0,0,.12)' }}>
      <div>
        <h4 className="mb-4">Products information</h4>
        <p className="p-3 px-4 border-solid rounded-lg border-[1px] border-gray-300">
          An extra fee will be applied for the second-side print of <span className="font-semibold">Clothing</span>{' '}
          products
        </p>
      </div>
      <div className="table table-auto border border-collapse w-full mt-6 bg-[#FAFAFA]">
        <div className="table-row w-full">
          <div className="table-cell border w-[30%] text-center py-3 font-semibold border-solid border-gray-200">
            Product name
          </div>
          <div className="table-cell border w-[15%] text-center py-3 font-semibold border-solid border-gray-200">
            Product Image
          </div>
          <div className="table-cell border w-[35%] text-center py-3 font-semibold border-solid border-gray-200">
            Artwork
          </div>
          <div className="table-cell border w-[10%] text-center py-3 font-semibold border-solid border-gray-200">
            Price
          </div>
          <div className="table-cell border w-[10%] text-center py-3 font-semibold border-solid border-gray-200">
            Action
          </div>
        </div>
      </div>
      {products.map((product) => (
        <ProductItemInfo
          key={product.id}
          product={product}
          onDeleteProduct={onDeleteProduct}
          onChangeProduct={onChangeProduct}
        />
      ))}
      <FormField
        name="validateProduct"
        render={() => (
          <FormItem>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const CURL = `curl "https://api.hasaprint.com/api/v1/partner/product-variants?page=1&limit=20" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`;

const NODE = `const res = await callApi('GET', '/api/v1/partner/product-variants?page=1&limit=20');
console.log(res.data.items);`;

const PYTHON = `print(call('GET', '/api/v1/partner/product-variants?page=1&limit=20'))`;

const PHP = `print_r(call('GET', '/api/v1/partner/product-variants?page=1&limit=20'));`;

const SUCCESS = `{
  "success": true,
  "data": {
    "items": [
      {
        "variantCode": "VAR_ABC123",
        "variantId": "ABCD1234EFGH5678",
        "productCode": "PROD_T_SHIRT",
        "productTitle": "Classic T-Shirt",
        "optionNames": ["Color", "Size"],
        "options": ["Red", "M"],
        "price": 12.99,
        "shippingFee": 4.5
      }
    ],
    "total": 234,
    "page": 1,
    "limit": 20
  }
}`;

const ListVariants: React.FC = () => (
  <EndpointTemplate
    method="GET"
    path="/product-variants"
    title="List Product Variants"
    description="Lấy danh sách product variants có sẵn để đặt hàng. Hỗ trợ filter theo productCode + search."
    scope="products.read"
    queryParams={[
      { name: 'page', type: 'integer', description: 'Page number, default 1, min 1' },
      { name: 'limit', type: 'integer', description: 'Items per page, default 20, max 100' },
      { name: 'search', type: 'string', description: 'Tìm theo variantCode (regex case-insensitive)' },
      { name: 'productCode', type: 'string', description: 'Filter variants thuộc 1 product cụ thể' },
    ]}
    responseFields={[
      { name: 'data.items[].variantCode', type: 'string', description: 'Unique code. Dùng cho POST /orders.' },
      { name: 'data.items[].productCode', type: 'string', description: 'Code của product cha' },
      { name: 'data.items[].price', type: 'number', description: 'Giá bán USD' },
      { name: 'data.items[].shippingFee', type: 'number', description: 'Shipping fee USD per item' },
      { name: 'data.total', type: 'integer', description: 'Total matching items' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
  />
);

export default ListVariants;

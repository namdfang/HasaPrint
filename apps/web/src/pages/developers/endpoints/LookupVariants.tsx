import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const BODY = `{
  "variantCodes": ["VAR_ABC123", "VAR_XYZ456", "VAR_NOT_EXIST"]
}`;

const CURL = `curl -X POST "https://api.hasaprint.com/api/v1/partner/product-variants/lookup" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG" \\
  -H "Content-Type: application/json" \\
  -d '${BODY}'`;

const NODE = `const res = await callApi('POST', '/api/v1/partner/product-variants/lookup', ${BODY});
console.log(res.data.found);     // valid variants
console.log(res.data.notFound);  // codes không tồn tại`;

const PYTHON = `res = call('POST', '/api/v1/partner/product-variants/lookup', body=${BODY})
print(res['data']['found'])
print(res['data']['notFound'])`;

const PHP = `$res = call('POST', '/api/v1/partner/product-variants/lookup', ${BODY});
print_r($res['data']['found']);
print_r($res['data']['notFound']);`;

const SUCCESS = `{
  "success": true,
  "data": {
    "found": [
      {
        "variantCode": "VAR_ABC123",
        "variantId": "ABCD1234EFGH5678",
        "productCode": "PROD_TSHIRT",
        "productTitle": "Classic T-Shirt",
        "optionNames": ["Color", "Size"],
        "options": ["Red", "M"],
        "price": 12.99,
        "shippingFee": 4.5,
        "available": true
      },
      {
        "variantCode": "VAR_XYZ456",
        "variantId": "WXYZ9876EFGH5432",
        "productCode": "PROD_MUG",
        "productTitle": "White Coffee Mug",
        "optionNames": ["Color"],
        "options": ["White"],
        "price": 8.5,
        "shippingFee": 3.0,
        "available": true
      }
    ],
    "notFound": ["VAR_NOT_EXIST"]
  }
}`;

const LookupVariants: React.FC = () => (
  <EndpointTemplate
    method="POST"
    path="/product-variants/lookup"
    title="Lookup Product Variants (Bulk Preview)"
    description={
      <>
        <p>
          Validate <b>nhiều variantCodes</b> trong 1 call. Trả về thông tin đầy đủ (title, price, shipping fee, options)
          cho variants hợp lệ và danh sách codes không tồn tại.
        </p>
        <p className="mt-2">
          <b>Use case:</b> dùng để build shopping cart, preview prices cho user trước khi gọi{' '}
          <code>POST /orders</code>. Tiết kiệm round-trip vs gọi <code>GET /product-variants/&#123;code&#125;</code> nhiều
          lần.
        </p>
        <p className="mt-2 text-amber-300">
          <b>Lưu ý:</b> max 100 codes/call. Input duplicate sẽ được dedupe tự động.
        </p>
      </>
    }
    scope="products.read"
    bodyParams={[
      { name: 'variantCodes', type: 'string[]', required: true, description: 'Array of variantCode. Min 1, max 100.' },
    ]}
    responseFields={[
      { name: 'data.found', type: 'array', description: 'Variants tìm thấy với đầy đủ thông tin' },
      { name: 'data.found[].variantCode', type: 'string', description: 'Code đã pass — dùng cho POST /orders' },
      { name: 'data.found[].price', type: 'number', description: 'Giá bán USD per unit' },
      { name: 'data.found[].shippingFee', type: 'number', description: 'Shipping fee USD per unit' },
      { name: 'data.found[].available', type: 'boolean', description: 'true nếu variant active. false → đừng dùng tạo order.' },
      { name: 'data.notFound', type: 'string[]', description: 'Codes không tồn tại trong DB (typo hoặc deleted)' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
  />
);

export default LookupVariants;

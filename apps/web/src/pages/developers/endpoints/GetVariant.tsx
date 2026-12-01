import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const CURL = `curl "https://api.hasaprint.com/api/v1/partner/product-variants/VAR_ABC123" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`;

const NODE = `const res = await callApi('GET', '/api/v1/partner/product-variants/VAR_ABC123');
console.log(res.data);`;

const PYTHON = `print(call('GET', '/api/v1/partner/product-variants/VAR_ABC123'))`;

const PHP = `print_r(call('GET', '/api/v1/partner/product-variants/VAR_ABC123'));`;

const SUCCESS = `{
  "success": true,
  "data": {
    "variantCode": "VAR_ABC123",
    "variantId": "ABCD1234EFGH5678",
    "productCode": "PROD_T_SHIRT",
    "productTitle": "Classic T-Shirt",
    "optionNames": ["Color", "Size"],
    "options": ["Red", "M"],
    "price": 12.99,
    "shippingFee": 4.5
  }
}`;

const GetVariant: React.FC = () => (
  <EndpointTemplate
    method="GET"
    path="/product-variants/{variantCode}"
    title="Get Variant Detail"
    description="Lấy chi tiết 1 variant theo variantCode."
    scope="products.read"
    pathParams={[
      { name: 'variantCode', type: 'string', required: true, description: 'Unique variant code' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
    errorResponses={[
      {
        status: 404,
        body: `{
  "success": false,
  "error": {
    "code": "VARIANT_NOT_FOUND",
    "message": "Variant 'VAR_XXX' not found"
  }
}`,
      },
    ]}
  />
);

export default GetVariant;

import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const CURL = `curl "https://api.hasaprint.com/api/v1/partner/orders/ORD-A1B2C3" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`;

const NODE = `const res = await callApi('GET', '/api/v1/partner/orders/ORD-A1B2C3');
console.log(res.data);`;

const PYTHON = `print(call('GET', '/api/v1/partner/orders/ORD-A1B2C3'))`;

const PHP = `print_r(call('GET', '/api/v1/partner/orders/ORD-A1B2C3'));`;

const SUCCESS = `{
  "success": true,
  "data": {
    "orderCode": "ORD-A1B2C3",
    "externalRef": "PARTNER-SHOP-12345",
    "status": "Processing",
    "paymentStatus": "paid",
    "total": 25.99,
    "currency": "USD",
    "shippingType": "Customer Label",
    "shippingMethod": "Standard",
    "shippingAddress": {
      "firstName": "John",
      "lastName": "Doe",
      "addressLine1": "123 Main St",
      "city": "LEWISVILLE",
      "region": "TX",
      "country": "US",
      "zip": "75067"
    },
    "lineItems": [{
      "variantCode": "VAR_ABC123",
      "productTitle": "Classic T-Shirt",
      "quantity": 2,
      "frontArtworkUrl": "https://cdn.hasaprint.com/..."
    }],
    "trackingNumber": "1Z999AA1...",
    "trackingStatus": "InTransit",
    "createdAt": "2026-05-21T10:00:00.000Z",
    "updatedAt": "2026-05-21T11:30:00.000Z"
  }
}`;

const GetOrder: React.FC = () => (
  <EndpointTemplate
    method="GET"
    path="/orders/{orderCode}"
    title="Get Order Detail"
    description="Lấy chi tiết 1 order theo orderCode."
    scope="orders.read"
    pathParams={[
      { name: 'orderCode', type: 'string', required: true, description: 'Order code do HasaPrint tạo (vd ORD-A1B2C3)' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
    errorResponses={[
      {
        status: 404,
        body: `{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Order 'ORD-XXX' not found"
  }
}`,
      },
    ]}
  />
);

export default GetOrder;

import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const CURL = `curl "https://api.hasaprint.com/api/v1/partner/orders?page=1&status=Pending" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`;

const NODE = `const res = await callApi('GET', '/api/v1/partner/orders?page=1&status=Pending');
console.log(res.data.items);`;

const PYTHON = `print(call('GET', '/api/v1/partner/orders?page=1&status=Pending'))`;

const PHP = `print_r(call('GET', '/api/v1/partner/orders?page=1&status=Pending'));`;

const SUCCESS = `{
  "success": true,
  "data": {
    "items": [
      {
        "orderCode": "ORD-A1B2C3",
        "externalRef": "PARTNER-SHOP-12345",
        "status": "Pending",
        "paymentStatus": "pending",
        "total": 25.99,
        "currency": "USD",
        "lineItems": [{
          "variantCode": "VAR_ABC123",
          "productTitle": "Classic T-Shirt",
          "quantity": 2
        }],
        "trackingNumber": null,
        "createdAt": "2026-05-21T10:00:00.000Z"
      }
    ],
    "total": 42,
    "page": 1,
    "limit": 20
  }
}`;

const ListOrders: React.FC = () => (
  <EndpointTemplate
    method="GET"
    path="/orders"
    title="List Orders"
    description="Lấy danh sách orders của bạn, paginate + filter."
    scope="orders.read"
    queryParams={[
      { name: 'page', type: 'integer', description: 'Default 1' },
      { name: 'limit', type: 'integer', description: 'Default 20, max 100' },
      { name: 'status', type: 'string', description: 'Filter theo status (Pending, Processing, Shipped, ...)' },
      { name: 'from', type: 'ISO date', description: 'Filter createdAt' },
      { name: 'to', type: 'ISO date', description: 'Filter createdAt' },
      { name: 'externalRef', type: 'string', description: 'Tìm chính xác đơn theo externalRef của bạn' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
  />
);

export default ListOrders;

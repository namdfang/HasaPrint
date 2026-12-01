import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const CURL = `curl -X POST "https://api.hasaprint.com/api/v1/partner/orders/ORD-A1B2C3/cancel" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`;

const NODE = `const res = await callApi('POST', '/api/v1/partner/orders/ORD-A1B2C3/cancel');
console.log(res.data);`;

const PYTHON = `print(call('POST', '/api/v1/partner/orders/ORD-A1B2C3/cancel'))`;

const PHP = `print_r(call('POST', '/api/v1/partner/orders/ORD-A1B2C3/cancel'));`;

const SUCCESS = `{
  "success": true,
  "data": {
    "orderCode": "ORD-A1B2C3",
    "status": "Canceled"
  }
}`;

const CancelOrder: React.FC = () => (
  <EndpointTemplate
    method="POST"
    path="/orders/{orderCode}/cancel"
    title="Cancel Order"
    description={
      <>
        Hủy đơn đang ở status Pending / Processing. Đơn đã InProduction không thể hủy qua API — liên hệ support.
      </>
    }
    scope="orders.cancel"
    pathParams={[
      { name: 'orderCode', type: 'string', required: true, description: 'Order code' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
    errorResponses={[
      {
        status: 403,
        body: `{
  "success": false,
  "error": {
    "code": "ORDER_IMMUTABLE",
    "message": "Order in status 'Shipped' cannot be cancelled via API"
  }
}`,
      },
    ]}
  />
);

export default CancelOrder;

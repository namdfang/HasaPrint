import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const BODY = `{
  "orders": [
    {
      "externalRef": "PARTNER-SHOP-12345",
      "lineItems": [{
        "variantCode": "VAR_ABC123",
        "quantity": 2,
        "frontArtworkUrl": "https://your-cdn.com/artwork.png"
      }],
      "shippingAddress": {
        "firstName": "John",
        "lastName": "Doe",
        "addressLine1": "123 Main St",
        "city": "LEWISVILLE",
        "region": "TX",
        "country": "US",
        "zip": "75067",
        "phone": "+15551234",
        "email": "john@example.com"
      },
      "shippingLabelUrl": "https://your-cdn.com/shipping-label.pdf",
      "trackingNumber": "1Z999AA10123456784",
      "shippingType": "Customer Label",
      "shippingMethod": "Standard",
      "note": "Gift wrap please"
    }
  ]
}`;

const CURL = `curl -X POST "https://api.hasaprint.com/api/v1/partner/orders" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG" \\
  -H "Content-Type: application/json" \\
  -d '${BODY}'`;

const NODE = `const res = await callApi('POST', '/api/v1/partner/orders', ${BODY});
console.log(res.data.created);`;

const PYTHON = `res = call('POST', '/api/v1/partner/orders', body=${BODY})
print(res['data']['created'])`;

const PHP = `$res = call('POST', '/api/v1/partner/orders', ${BODY});
print_r($res['data']['created']);`;

const SUCCESS = `{
  "success": true,
  "data": {
    "created": [
      {
        "index": 0,
        "externalRef": "PARTNER-SHOP-12345",
        "orderCode": "ORD-A1B2C3",
        "status": "Pending"
      }
    ]
  }
}`;

const VALIDATION_ERROR = `{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "2 orders không hợp lệ. Không có order nào được tạo.",
    "details": {
      "errors": [
        {
          "index": 0,
          "externalRef": "REF-001",
          "issues": [
            {
              "field": "shippingAddress.zip",
              "code": "invalid_type",
              "message": "Required"
            },
            {
              "field": "lineItems[0].variantCode",
              "code": "VARIANT_NOT_FOUND",
              "message": "Variant 'VAR_XXX' không tồn tại hoặc inactive"
            }
          ]
        },
        {
          "index": 2,
          "externalRef": "REF-003",
          "issues": [
            {
              "field": "lineItems[0].frontArtworkUrl",
              "code": "GDRIVE_LINK_INVALID",
              "message": "Google Drive link cần được set public."
            }
          ]
        }
      ]
    }
  }
}`;

const CreateOrder: React.FC = () => (
  <EndpointTemplate
    method="POST"
    path="/orders"
    title="Create Order(s) — Single or Bulk"
    description={
      <>
        <p>
          Tạo <b>1 hoặc nhiều đơn</b> trong 1 call. Max 50 orders/batch.
        </p>
        <p className="mt-2">
          <b>Validation-first:</b> server validate <b>tất cả</b> orders trước. Nếu <b>bất kỳ</b> order nào lỗi → trả về 400 với danh sách lỗi
          chi tiết theo từng index.
        </p>
        {/* <p className="mt-2">
          <b>Idempotent</b> theo <code>externalRef</code>: gửi lại cùng externalRef → 400 DUPLICATE_EXTERNAL_REF.
        </p> */}
        {/* <p className="mt-2 text-amber-300">
          <b>Lưu ý ảnh:</b> URL phải public-accessible, trả Content-Type ảnh. Google Drive sharing link
          (<code>/file/d/.../view</code>) được auto-convert sang direct download nhưng file phải set public.
        </p> */}
      </>
    }
    scope="orders.write"
    bodyParams={[
      { name: 'orders', type: 'array', required: true, description: 'Mảng 1-50 orders' },
      { name: 'orders[].externalRef', type: 'string', required: true, description: 'Unique ref of yours, max 100 chars' },
      { name: 'orders[].lineItems', type: 'array', required: true, description: 'Min 1 line item' },
      { name: 'orders[].lineItems[].variantCode', type: 'string', required: true, description: 'From List Variants endpoint. Không duplicate trong cùng order.' },
      { name: 'orders[].lineItems[].quantity', type: 'integer', required: true, description: 'Min 1, max 120' },
      { name: 'orders[].lineItems[].frontArtworkUrl', type: 'URL', description: 'Either front or back required' },
      { name: 'orders[].lineItems[].backArtworkUrl', type: 'URL', description: 'Either front or back required' },
      { name: 'orders[].lineItems[].leftArtworkUrl', type: 'URL', description: 'Left Design' },
      { name: 'orders[].lineItems[].rightArtworkUrl', type: 'URL', description: 'Right Design' },
      { name: 'orders[].lineItems[].collarArtworkUrl', type: 'URL', description: 'Collar Design' },
      { name: 'orders[].lineItems[].mockupUrls', type: 'URL[]', description: 'Max 2' },
      { name: 'orders[].lineItems[].sellerNote', type: 'string', description: 'Optional, 2-255 chars' },
      { name: 'orders[].lineItems[].printSide', type: 'string', description: "Optional. Omit to auto-detect from the artworks sent ('1 side', '2 side', '+ sleeves'); if sent, it must be one of the product's print side options" },
      { name: 'orders[].lineItems[].printType', type: 'string', description: "Optional. One of the product's print type options (e.g. DTG / DTF) when the product has them" },
      { name: 'orders[].shippingAddress', type: 'object', required: true, description: 'Shipping Address — xem chi tiết các field bên dưới' },
      { name: 'orders[].shippingAddress.firstName', type: 'string', required: true, description: 'First name' },
      { name: 'orders[].shippingAddress.lastName', type: 'string', required: true, description: 'Last name' },
      { name: 'orders[].shippingAddress.addressLine1', type: 'string', required: true, description: 'Address Line 1' },
      { name: 'orders[].shippingAddress.addressLine2', type: 'string', required: false, description: 'Address Line 2' },
      { name: 'orders[].shippingAddress.city', type: 'string', required: true, description: 'City' },
      { name: 'orders[].shippingAddress.region', type: 'string', required: true, description: 'Region/State' },
      { name: 'orders[].shippingAddress.country', type: 'string', required: true, description: 'Country code' },
      { name: 'orders[].shippingAddress.zip', type: 'string', required: true, description: 'Zip Code' },
      { name: 'orders[].shippingAddress.phone', type: 'string', required: false, description: 'Phone' },
      { name: 'orders[].shippingAddress.email', type: 'email', required: false, description: 'Email' },
      { name: 'orders[].shippingLabelUrl', type: 'URL', required: false, description: "Customer's shipping label url. Sent → Customer Label order; omitted → Factory Label order (the factory buys the label, shipping fee is added)" },
      { name: 'orders[].trackingNumber', type: 'string', required: false, description: 'Tracking number of the label. Required when shippingLabelUrl is sent' },
      { name: 'orders[].shippingType', type: 'string', required: false, description: "Optional. 'Customer Label' (only with shippingLabelUrl) or 'Factory Label' (only without it); omit to set it from the label" },
      { name: 'orders[].shippingMethod', type: 'string', description: 'Shipping method, default: Standard' },
      { name: 'orders[].note', type: 'string', description: 'Optional, max 1000' },
    ]}
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
    errorResponses={[
      {
        status: 400,
        body: VALIDATION_ERROR,
      },
    ]}
  />
);

export default CreateOrder;

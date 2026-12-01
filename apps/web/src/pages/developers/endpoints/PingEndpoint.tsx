import React from 'react';

import EndpointTemplate from '@/components/developers/EndpointTemplate';

const CURL = `curl "https://api.hasaprint.com/api/v1/partner/auth/ping" \\
  -H "X-Partner-Key: $KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`;

const NODE = `const res = await callApi('GET', '/api/v1/partner/auth/ping');
console.log(res.data);`;

const PYTHON = `print(call('GET', '/api/v1/partner/auth/ping'))`;

const PHP = `print_r(call('GET', '/api/v1/partner/auth/ping'));`;

const SUCCESS = `{
  "success": true,
  "data": {
    "name": "John Doe",
    "email": "john@example.com",
    "env": "test",
    "scopes": ["products.read", "orders.read", "orders.write"]
  }
}`;

const PingEndpoint: React.FC = () => (
  <EndpointTemplate
    method="GET"
    path="/api/v1/partner/auth/ping"
    title="Verify API key"
    description={
      <>
        Test endpoint để verify key của bạn hợp lệ. Trả về user owner name, email, env, và scopes
      </>
    }
    examples={{ curl: CURL, nodejs: NODE, python: PYTHON, php: PHP }}
    successResponse={SUCCESS}
  />
);

export default PingEndpoint;

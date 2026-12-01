import React from 'react';

import CodeBlock from '@/components/developers/CodeBlock';
import CodeTabs from '@/components/developers/CodeTabs';

const CURL_EXAMPLE = `#!/bin/bash
# Replace with your actual key + secret
KEY="pk_test_yourPublicKeyHere"
SECRET="sk_test_yourSecretHere"
METHOD="GET"
PATH_ONLY="/api/v1/partner/auth/ping"
QUERY=""
BODY=""
TIMESTAMP=$(date +%s)
NONCE=$(uuidgen)

BODY_HASH=$(printf "%s" "$BODY" | openssl dgst -sha256 -hex | awk '{print $2}')
CANONICAL=$(printf "%s\\n%s\\n%s\\n%s\\n%s\\n%s" "$METHOD" "$PATH_ONLY" "$QUERY" "$BODY_HASH" "$TIMESTAMP" "$NONCE")
SIGNATURE=$(printf "%s" "$CANONICAL" | openssl dgst -sha256 -hmac "$SECRET" -hex | awk '{print $2}')

curl -s "https://api.hasaprint.com\${PATH_ONLY}" \\
  -H "X-Partner-Key: \${KEY}" \\
  -H "X-Timestamp: \${TIMESTAMP}" \\
  -H "X-Nonce: \${NONCE}" \\
  -H "X-Signature: \${SIGNATURE}"`;

const NODE_EXAMPLE = `import crypto from 'node:crypto';
import { randomUUID } from 'node:crypto';

const KEY = 'pk_test_yourPublicKeyHere';
const SECRET = 'sk_test_yourSecretHere';
const BASE = 'https://api.hasaprint.com';

function sign({ method, path, query = '', body = '', timestamp, nonce, secret }) {
  const bodyHash = crypto.createHash('sha256').update(body).digest('hex');
  const canonical = [method.toUpperCase(), path, query, bodyHash, timestamp, nonce].join('\\n');
  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

async function callApi(method, path, body) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const nonce = randomUUID();
  const bodyStr = body ? JSON.stringify(body) : '';
  const signature = sign({ method, path, body: bodyStr, timestamp, nonce, secret: SECRET });

  const res = await fetch(BASE + path, {
    method,
    headers: {
      'X-Partner-Key': KEY,
      'X-Timestamp': timestamp,
      'X-Nonce': nonce,
      'X-Signature': signature,
      'Content-Type': 'application/json',
    },
    body: body ? bodyStr : undefined,
  });
  return res.json();
}

console.log(await callApi('GET', '/api/v1/partner/auth/ping'));`;

const PYTHON_EXAMPLE = `import hashlib, hmac, time, uuid, requests, json

KEY = 'pk_test_yourPublicKeyHere'
SECRET = 'sk_test_yourSecretHere'
BASE = 'https://api.hasaprint.com'

def sign(method, path, query='', body='', timestamp='', nonce=''):
    body_hash = hashlib.sha256(body.encode()).hexdigest()
    canonical = '\\n'.join([method.upper(), path, query, body_hash, timestamp, nonce])
    return hmac.new(SECRET.encode(), canonical.encode(), hashlib.sha256).hexdigest()

def call(method, path, body=None):
    ts = str(int(time.time()))
    nonce = str(uuid.uuid4())
    body_str = json.dumps(body) if body else ''
    sig = sign(method, path, body=body_str, timestamp=ts, nonce=nonce)
    return requests.request(method, BASE + path, headers={
        'X-Partner-Key': KEY,
        'X-Timestamp': ts,
        'X-Nonce': nonce,
        'X-Signature': sig,
        'Content-Type': 'application/json',
    }, data=body_str if body else None).json()

print(call('GET', '/api/v1/partner/auth/ping'))`;

const PHP_EXAMPLE = `<?php
$KEY = 'pk_test_yourPublicKeyHere';
$SECRET = 'sk_test_yourSecretHere';
$BASE = 'https://api.hasaprint.com';

function sign($method, $path, $query, $body, $timestamp, $nonce, $secret) {
    $bodyHash = hash('sha256', $body);
    $canonical = strtoupper($method) . "\\n" . $path . "\\n" . $query . "\\n" . $bodyHash . "\\n" . $timestamp . "\\n" . $nonce;
    return hash_hmac('sha256', $canonical, $secret);
}

function call($method, $path, $body = null) {
    global $KEY, $SECRET, $BASE;
    $ts = (string) time();
    $nonce = bin2hex(random_bytes(16));
    $bodyStr = $body ? json_encode($body) : '';
    $sig = sign($method, $path, '', $bodyStr, $ts, $nonce, $SECRET);

    $ch = curl_init($BASE . $path);
    curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        "X-Partner-Key: $KEY",
        "X-Timestamp: $ts",
        "X-Nonce: $nonce",
        "X-Signature: $sig",
        'Content-Type: application/json',
    ]);
    if ($body) curl_setopt($ch, CURLOPT_POSTFIELDS, $bodyStr);
    $res = curl_exec($ch);
    curl_close($ch);
    return json_decode($res, true);
}

print_r(call('GET', '/api/v1/partner/auth/ping'));`;

const Authentication: React.FC = () => {
  return (
    <article className="max-w-4xl">
      <h1 className="text-3xl font-bold text-white mb-2">Authentication</h1>
      <p className="text-stone-400 mb-6">
        Mọi request vào <code>/api/v1/partner/*</code> phải được ký bằng <b>HMAC-SHA256</b>.
      </p>

      <h2 className="text-xl font-bold text-white mt-8 mb-3">1. Required headers</h2>
      <p className="text-sm text-stone-300 mb-3">Send 4 headers với mỗi request:</p>
      <CodeBlock
        code={`X-Partner-Key:   pk_live_abc...        (public key — identifier)
X-Timestamp:     1716537600              (Unix seconds)
X-Nonce:         <random uuid or hex>    (single-use)
X-Signature:     <hex of HMAC-SHA256>    (computed below)`}
        language="text"
        filename="headers"
      />

      <h2 className="text-xl font-bold text-white mt-8 mb-3">2. Signature formula</h2>
      <p className="text-sm text-stone-300 mb-3">Build canonical string:</p>
      <CodeBlock
        code={`canonical = METHOD + "\\n" +
            PATH + "\\n" +                    e.g. "/api/v1/partner/orders"
            QUERY_STRING + "\\n" +            sorted alphabetically; "" if no query
            SHA256(BODY).hex + "\\n" +        SHA256 of empty string if no body
            TIMESTAMP + "\\n" +
            NONCE

signature = HMAC-SHA256(secret, canonical).hex_lowercase`}
        language="text"
        filename="canonical"
      />

      <h2 className="text-xl font-bold text-white mt-8 mb-3">3. Code examples</h2>
      <CodeTabs
        examples={{
          curl: CURL_EXAMPLE,
          nodejs: NODE_EXAMPLE,
          python: PYTHON_EXAMPLE,
          php: PHP_EXAMPLE,
        }}
      />

      <h2 className="text-xl font-bold text-white mt-8 mb-3">4. Validation rules (server)</h2>
      <ul className="text-sm text-stone-300 list-disc ml-5 space-y-1">
        <li>
          <b>Timestamp window</b>: ±300 seconds (5 minutes). Lệch hơn → <code>TIMESTAMP_OUT_OF_RANGE</code>.
        </li>
        <li>
          <b>Nonce</b>: single-use trong 10 phút. Reuse → <code>NONCE_REPLAY</code>.
        </li>
        <li>
          <b>Signature</b>: constant-time compare. Mismatch → <code>INVALID_SIGNATURE</code>.
        </li>
      </ul>

      <h2 className="text-xl font-bold text-white mt-8 mb-3">5. Best practices</h2>
      <ul className="text-sm text-stone-300 list-disc ml-5 space-y-1">
        <li>Lưu secret trong vault / env var.</li>
        <li>Sync server time bằng NTP để tránh timestamp lệch.</li>
        <li>Sinh nonce mới mỗi request (UUID v4 hoặc random 16 bytes hex).</li>
        <li>Implement retry logic với exponential backoff cho 429 / 5xx.</li>
        <li>Set IP whitelist cho production key.</li>
      </ul>
    </article>
  );
};

export default Authentication;

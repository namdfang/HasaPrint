import React from 'react';

import CodeBlock from '@/components/developers/CodeBlock';

const RateLimits: React.FC = () => {
  return (
    <article className="max-w-4xl">
      <h1 className="text-3xl font-bold text-white mb-2">Rate Limits</h1>
      <p className="text-stone-400 mb-6">Rate limit áp dụng per-API-key (test + live tách biệt).</p>

      <h2 className="text-xl font-bold text-white mb-3">Default limits</h2>
      <table className="w-full text-sm border border-stone-700 rounded mb-6">
        <thead>
          <tr className="bg-stone-800">
            <th className="p-3 text-left text-stone-300">Window</th>
            <th className="p-3 text-left text-stone-300">Limit</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-stone-700">
            <td className="p-3 text-stone-300">Per minute</td>
            <td className="p-3 text-stone-300">60 requests</td>
          </tr>
          <tr className="border-t border-stone-700">
            <td className="p-3 text-stone-300">Per day</td>
            <td className="p-3 text-stone-300">10,000 requests</td>
          </tr>
        </tbody>
      </table>

      <p className="text-sm text-stone-300 mb-3">
        Cần limit cao hơn? Liên hệ support để được bump per-key.
      </p>

      <h2 className="text-xl font-bold text-white mt-8 mb-3">Response headers</h2>
      <p className="text-sm text-stone-300 mb-3">Mỗi response có 3 headers báo trạng thái rate limit:</p>
      <CodeBlock
        code={`X-RateLimit-Limit: 60
X-RateLimit-Remaining: 42
X-RateLimit-Reset: 1716537660`}
        language="text"
        filename="headers"
      />

      <h2 className="text-xl font-bold text-white mt-8 mb-3">When you hit the limit</h2>
      <p className="text-sm text-stone-300 mb-3">Server trả <code>429 Too Many Requests</code>:</p>
      <CodeBlock
        code={`{
  "success": false,
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests"
  }
}`}
        language="json"
        filename="429"
      />

      <h2 className="text-xl font-bold text-white mt-8 mb-3">Best practices</h2>
      <ul className="text-sm text-stone-300 list-disc ml-5 space-y-1">
        <li>Implement exponential backoff cho 429.</li>
        <li>Read <code>X-RateLimit-Remaining</code> để biết khi nào sắp hit.</li>
        <li>Spread requests đều — tránh burst nhanh.</li>
        <li>Cache product data ở client side khi có thể.</li>
      </ul>
    </article>
  );
};

export default RateLimits;

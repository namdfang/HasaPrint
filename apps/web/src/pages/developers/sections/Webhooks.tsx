import React from 'react';

const Webhooks: React.FC = () => (
  <article className="max-w-4xl">
    <h1 className="text-3xl font-bold text-white mb-2">Webhooks</h1>
    <p className="text-stone-400 mb-6">
      Nhận push notifications real-time khi order đổi status. <span className="text-amber-400">Coming soon (Phase 2).</span>
    </p>

    <div className="border border-stone-700 rounded-md p-6 bg-stone-800/30">
      <p className="text-sm text-stone-300 mb-3">Planned events:</p>
      <ul className="text-xs text-stone-400 list-disc ml-5 space-y-1">
        <li><code>order.created</code></li>
        <li><code>order.paid</code></li>
        <li><code>order.in_production</code></li>
        <li><code>order.shipped</code> — kèm tracking number</li>
        <li><code>order.delivered</code></li>
        <li><code>order.cancelled</code></li>
      </ul>

      <p className="text-sm text-stone-300 mt-4 mb-3">Planned signature scheme:</p>
      <code className="block bg-stone-950 border border-stone-700 rounded p-3 text-xs text-stone-200">
        X-HasaPrint-Signature: HMAC-SHA256(webhookSecret, body)
      </code>

      <p className="text-sm text-stone-400 mt-4 mb-0">
        Hiện tại để track order status, hãy poll <code>GET /orders/&#123;orderCode&#125;</code> mỗi vài phút.
      </p>
    </div>
  </article>
);

export default Webhooks;

import React from 'react';

import CodeBlock from '@/components/developers/CodeBlock';

const Introduction: React.FC = () => {
  return (
    <article className="max-w-4xl">
      <h1 className="text-4xl font-bold text-white mb-2">HasaPrint Partner API</h1>
      <p className="text-lg text-stone-400 mb-6">
        Tích hợp hệ thống của bạn với HasaPrint để đẩy đơn hàng, lấy danh mục sản phẩm và quản lý orders qua REST API.
      </p>

      <div className="bg-primary-500/10 border border-primary-500/30 rounded-md p-4 mb-8">
        <p className="text-sm text-stone-200 mb-0">
          API này được thiết kế cho <b>backend integration</b>. Mọi request đều cần xác thực bằng HMAC signature.
          API chấp nhận và trả về JSON (UTF-8).
        </p>
      </div>

      <h2 className="text-xl font-bold text-white mt-10 mb-3">Base URL</h2>
      <p className="text-sm text-stone-300 mb-2">Cùng 1 URL cho cả 2 môi trường — phân biệt bằng API key:</p>
      <CodeBlock code="https://api.hasaprint.com/api/v1/partner" language="text" filename="base-url" />

      <h2 className="text-xl font-bold text-white mt-10 mb-3">Order Flow — Luồng tổng thể đẩy đơn hàng</h2>
      {/* <p className="text-sm text-stone-300 mb-4">
        Đây là sequence chuẩn để đi từ "có cart" → "đơn hàng được fulfill". Tuân thủ thứ tự này để tránh fail giữa
        chừng.
      </p> */}

      <div className="space-y-4 mb-6">
        <FlowStep
          step="1"
          color="indigo"
          title="Lookup product variants"
          method="POST"
          path="/product-variants/lookup"
          description={
            <>
              Gửi tất cả <code>variantCode</code> bên partner đang định bán → nhận về thông tin đầy đủ (title, price,
              shipping fee, available). Validate <b>trước</b> khi build order.
              <div className="mt-2 text-xs text-stone-400">
                ✓ Phát hiện sớm code typo / variant inactive
                <br />
                ✓ Lấy giá hiện tại để tính total chính xác
                <br />
                ✓ Show preview cho user xác nhận cart
              </div>
            </>
          }
        />

        <FlowStep
          step="2"
          color="indigo"
          title="Check thông tin sản phẩm + order"
          description={
            <>
              Đối chiếu <code>notFound</code> array → nếu có code không tồn tại, dừng + báo user. Tính tổng tiền bên
              partner (price × quantity + shippingFee) để show cho user confirm.
              <div className="mt-2 text-xs text-amber-300">
                ⚠ Đảm bảo artwork URLs public-accessible.
              </div>
            </>
          }
        />

        <FlowStep
          step="3"
          color="indigo"
          title="Import order(s)"
          method="POST"
          path="/orders"
          description={
            <>
              Gửi 1 hoặc nhiều orders trong 1 call (max 50).
              <div className="mt-2 text-xs text-stone-400">
                ✓ Response trả về <code>orderCode</code> cho mỗi order tạo thành công
                <br />✓ Lưu <code>externalRef</code> để mapping với hệ thống của partner
              </div>
            </>
          }
        />

        <FlowStep
          step="4"
          color="amber"
          title="Vào hệ thống HasaPrint để Make Payment"
          description={
            <>
              <div className="bg-amber-500/10 border border-amber-500/30 rounded p-3 text-sm">
                <p className="font-bold text-amber-200 mb-2">⚠ BẮT BUỘC — không có API endpoint thay thế</p>
                <p className="text-stone-300 mb-2">
                  Đăng nhập vào <a href="https://hasaprint.com" target="_blank" rel="noreferrer" className="text-primary-400">hasaprint.com</a>{' '}
                  → Orders → tick chọn đơn vừa tạo → <b>Make Payment</b>.
                </p>
                <p className="text-stone-300 mb-0">
                  Đơn chỉ được tính là <b>đặt thành công</b> khi <code>isPaid = true</code>. Trước đó đơn ở status{' '}
                  <code>Pending</code> → KHÔNG được fulfill, không xuống factory.
                </p>
              </div>
              <div className="mt-2 text-xs text-stone-400">
                Wallet bị trừ khi thanh toán. Top-up wallet trước nếu không đủ số dư.
                <br />
              </div>
            </>
          }
        />

        {/* <FlowStep
          step="5"
          color="slate"
          title="(Optional) Track order status"
          method="GET"
          path="/orders/{orderCode}"
          description={
            <>
              Poll endpoint này để check tracking number, shipping status. Phase 2 sẽ có webhook tự push status update
              → bớt cần poll.
            </>
          }
        /> */}
      </div>

      <div className="bg-stone-800/50 border border-stone-700 rounded-md p-4 mb-8 text-sm text-stone-300">
        <p className="font-semibold text-white mb-2">📌 Tóm tắt sequence</p>
        <CodeBlock
          code={`[Partner]
   ↓ 1. POST /product-variants/lookup
[HasaPrint API] → return { found, notFound }
   ↓ 2. Validate & build orders
   ↓ 3. POST /orders → return { created: [{orderCode}] }
[Partner User vào hasaprint.com]
   ↓ 4. Login → Orders → Make Payment
[HasaPrint]
   ↓ Charge wallet, set isPaid=true, status=Processing
`}
          language="text"
          filename="flow"
        />
      </div>

      <h2 className="text-xl font-bold text-white mt-10 mb-3">Quickstart</h2>
      <ol className="list-decimal text-sm text-stone-300 ml-5 space-y-2">
        <li>
          Tạo tài khoản HasaPrint (nếu chưa có) tại{' '}
          <a href="/app/login" className="text-primary-400">hasaprint.com</a>.
        </li>
        <li>
          Vào{' '}
          <a href="/app/account/api-keys" className="text-primary-400">
            Account → API Keys
          </a>{' '}
          → Tạo key mới. Chọn môi trường <b>Test</b> trước. Lưu secret ngay.
        </li>
        <li>
          Thử{' '}
          <a href="/developers/endpoints/ping" className="text-primary-400">
            GET /auth/ping
          </a>{' '}
          để verify key chạy đúng.
        </li>
        <li>
          Đọc{' '}
          <a href="/developers/authentication" className="text-primary-400">
            Authentication
          </a>{' '}
          để hiểu cách compute HMAC signature.
        </li>
        <li>Khi mọi thứ chạy ngon → tạo key Live và go production.</li>
      </ol>

      <h2 className="text-xl font-bold text-white mt-10 mb-3">Response format</h2>
      <p className="text-sm text-stone-300 mb-2">Mọi response thành công có shape:</p>
      <CodeBlock
        code={`{
  "success": true,
  "data": { ... },
  "meta": { "requestId": "uuid" }
}`}
        language="json"
        filename="success"
      />

      <p className="text-sm text-stone-300 mt-4 mb-2">Lỗi:</p>
      <CodeBlock
        code={`{
  "success": false,
  "error": {
    "code": "VARIANT_NOT_FOUND",
    "message": "Variant 'VAR_XXX' not found"
  }
}`}
        language="json"
        filename="error"
      />

      <h2 className="text-xl font-bold text-white mt-10 mb-3"></h2>
      <ul className="list-disc text-sm text-stone-300 ml-5 space-y-1">
        {/* <li>HTTPS bắt buộc. HTTP request bị reject.</li>
        <li>API không bao giờ trả thông tin wallet / balance / debit.</li>
        <li>Đơn tạo qua key <b>Test</b> tách hoàn toàn — không xuất hiện trong production flow.</li>
        <li>Mọi request được audit log (giữ 90 ngày).</li> */}
      </ul>
    </article>
  );
};

const FeatureCard: React.FC<{ title: string; desc: string }> = ({ title, desc }) => (
  <div className="border border-stone-700 rounded-md p-4 bg-stone-800/30">
    <h3 className="text-white font-semibold text-sm mb-1">{title}</h3>
    <p className="text-xs text-stone-400 m-0">{desc}</p>
  </div>
);

interface FlowStepProps {
  step: string;
  color: 'indigo' | 'amber' | 'slate' | 'green';
  title: string;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path?: string;
  description: React.ReactNode;
}

const FlowStep: React.FC<FlowStepProps> = ({ step, color, title, method, path, description }) => {
  const colorClass = {
    indigo: 'bg-primary-500 border-primary-400',
    amber: 'bg-amber-500 border-amber-400',
    slate: 'bg-stone-600 border-stone-500',
    green: 'bg-green-500 border-green-400',
  }[color];

  const methodColor = {
    GET: 'bg-blue-500/20 text-blue-300',
    POST: 'bg-green-500/20 text-green-300',
    PATCH: 'bg-purple-500/20 text-purple-300',
    DELETE: 'bg-red-500/20 text-red-300',
  };

  return (
    <div className="flex gap-3">
      <div
        className={`${colorClass} w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white font-bold text-sm border-2`}
      >
        {step}
      </div>
      <div className="flex-1 border border-stone-700 rounded-md p-3 bg-stone-800/30">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <h3 className="text-white font-semibold text-sm m-0">{title}</h3>
          {method && (
            <span className={`${methodColor[method]} text-[10px] px-1.5 py-0.5 rounded font-bold uppercase`}>
              {method}
            </span>
          )}
          {path && <code className="text-xs text-stone-300 bg-stone-900 px-1.5 py-0.5 rounded">{path}</code>}
        </div>
        <div className="text-sm text-stone-300">{description}</div>
      </div>
    </div>
  );
};

export default Introduction;

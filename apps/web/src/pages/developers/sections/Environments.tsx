import React from 'react';

const Environments: React.FC = () => {
  return (
    <article className="max-w-4xl">
      <h1 className="text-3xl font-bold text-white mb-2">Environments</h1>
      <p className="text-stone-400 mb-6">2 môi trường tách biệt — phân biệt qua API key, không qua URL.</p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div className="border border-orange-500/40 bg-orange-500/5 rounded-md p-5">
          <h3 className="text-orange-400 font-bold text-lg uppercase tracking-wide mb-2">Test (sandbox)</h3>
          <p className="text-sm text-stone-300 mb-3">
            Dùng để dev / test integration. Không ảnh hưởng production.
          </p>
          <ul className="text-xs text-stone-400 list-disc ml-4 space-y-1">
            <li>Orders KHÔNG charge wallet</li>
            <li>Orders KHÔNG gửi xuống factory</li>
            <li>Orders KHÔNG xuất hiện ở web admin (production)</li>
            {/* <li>Auto-cleanup sau 30 ngày</li> */}
          </ul>
          <code className="block mt-3 text-xs text-orange-300">pk_test_xxx / sk_test_xxx</code>
        </div>

        <div className="border border-green-500/40 bg-green-500/5 rounded-md p-5">
          <h3 className="text-green-400 font-bold text-lg uppercase tracking-wide mb-2">Live (production)</h3>
          <p className="text-sm text-stone-300 mb-3">Orders thật, charge wallet thật, gửi xuống factory.</p>
          <ul className="text-xs text-stone-400 list-disc ml-4 space-y-1">
            <li>Charge user wallet khi đơn được paid</li>
            <li>Gửi xuống provider để fulfill</li>
            <li>Hiển thị ở web admin bình thường</li>
            <li>Lưu vĩnh viễn (audit + analytics)</li>
          </ul>
          <code className="block mt-3 text-xs text-green-300">pk_live_xxx / sk_live_xxx</code>
        </div>
      </div>

      <h2 className="text-xl font-bold text-white mt-8 mb-3">Switching environments</h2>
      <p className="text-sm text-stone-300 mb-3">
        Để chuyển môi trường, đơn giản chỉ đổi key trong client của bạn. Base URL không đổi:
      </p>
      <div className="bg-stone-800 border border-stone-700 rounded p-3 text-xs text-stone-300 font-mono">
        https://api.hasaprint.com/api/v1/partner/...
      </div>

      {/* <h2 className="text-xl font-bold text-white mt-8 mb-3">Wallet behavior</h2>
      <p className="text-sm text-stone-300 mb-2">
        Cả test và live đều dùng <b>chung user account</b> + <b>chung wallet</b>. Nhưng:
      </p>
      <ul className="text-sm text-stone-300 list-disc ml-5 space-y-1">
        <li>Test orders KHÔNG trừ balance (transaction bị bypass).</li>
        <li>Live orders trừ balance bình thường khi đơn được paid.</li>
        <li>API KHÔNG bao giờ trả thông tin balance — kiểm tra wallet tại web admin.</li>
      </ul> */}

      <h2 className="text-xl font-bold text-white mt-8 mb-3">Recommended workflow</h2>
      <ol className="text-sm text-stone-300 list-decimal ml-5 space-y-1">
        <li>Develop và test toàn bộ flow với key Test.</li>
        <li>Khi ổn → tạo key Live, swap trong production config.</li>
        <li>Đặt IP whitelist cho key Live (Account → API Keys → Edit).</li>
        {/* <li>Monitor audit log trong vài ngày đầu để spot issues.</li> */}
      </ol>
    </article>
  );
};

export default Environments;

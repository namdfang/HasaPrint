import React from 'react';

const ERROR_CODES: Array<{ code: string; http: number; mean: string }> = [
  { code: 'UNAUTHORIZED', http: 401, mean: 'Missing one of required headers.' },
  { code: 'INVALID_KEY', http: 401, mean: 'Key not found or has been revoked.' },
  { code: 'INVALID_SIGNATURE', http: 401, mean: 'HMAC signature mismatch.' },
  { code: 'TIMESTAMP_OUT_OF_RANGE', http: 401, mean: 'X-Timestamp lệch >5 phút so với server time.' },
  { code: 'NONCE_REPLAY', http: 401, mean: 'Nonce đã được dùng trước đó.' },
  { code: 'API_ACCESS_DISABLED', http: 403, mean: 'Tài khoản chưa được bật quyền dùng API (liên hệ HasaPrint để mở).' },
  { code: 'FORBIDDEN_SCOPE', http: 403, mean: 'Key không có quyền (scope) cho endpoint này.' },
  { code: 'RATE_LIMITED', http: 429, mean: 'Vượt rate limit. Đợi và retry.' },
  { code: 'VALIDATION_ERROR', http: 400, mean: 'Request body / params không hợp lệ.' },
  { code: 'VARIANT_NOT_FOUND', http: 404, mean: 'variantCode không tồn tại, inactive hoặc sản phẩm đang ẩn.' },
  { code: 'PRODUCT_NOT_AVAILABLE', http: 400, mean: 'Sản phẩm của variantCode không mở cho tài khoản này (trong details.errors).' },
  { code: 'INVALID_PRINT_SIDE', http: 400, mean: 'printSide không thuộc các lựa chọn mặt in của sản phẩm (trong details.errors).' },
  { code: 'INVALID_PRINT_TYPE', http: 400, mean: 'printType không thuộc các lựa chọn kiểu in của sản phẩm (trong details.errors).' },
  { code: 'SHIPPING_TYPE_NOT_SUPPORTED', http: 400, mean: 'Sản phẩm không hỗ trợ Customer Label (có label) hoặc Factory Label (không có label) (trong details.errors).' },
  { code: 'MOCKUP_REQUIRED', http: 400, mean: 'Sản phẩm này cần ít nhất 1 mockup URL (MOCKUP_REQUIRED_2_SIDE: in 2 mặt cần 2 mockup; MOCKUP_MAX_1: tối đa 1 mockup).' },
  { code: 'LEFT_ARTWORK_NOT_SUPPORTED', http: 400, mean: 'Sản phẩm này không in tay trái/phải (RIGHT_ARTWORK_NOT_SUPPORTED tương tự).' },
  { code: 'NOT_FOUND', http: 404, mean: 'Resource không tồn tại hoặc không thuộc về user.' },
  { code: 'DUPLICATE_EXTERNAL_REF', http: 409, mean: 'externalRef đã được dùng cho đơn trước đó.' },
  { code: 'PAYMENT_PENDING', http: 200, mean: 'Đơn tạo thành công.' },
  { code: 'ORDER_IMMUTABLE', http: 403, mean: 'Đơn ở status không cho phép action này (vd: cancel đơn đã shipped).' },
  { code: 'INTERNAL_ERROR', http: 500, mean: 'Lỗi server không xác định. Retry hoặc liên hệ support.' },
];

const Errors: React.FC = () => {
  return (
    <article className="max-w-4xl">
      <h1 className="text-3xl font-bold text-white mb-2">Error Codes</h1>
      <p className="text-stone-400 mb-6">Catalog đầy đủ các error code API có thể trả về.</p>

      <h2 className="text-xl font-bold text-white mb-3">Error response shape</h2>
      <div className="bg-stone-950 border border-stone-700 rounded p-3 mb-6">
        <pre className="text-xs text-stone-200 m-0">
{`{
  "success": false,
  "error": {
    "code": "VARIANT_NOT_FOUND",
    "message": "Variant 'VAR_XXX' not found",
    "details": { "variantCode": "VAR_XXX" }
  },
  "meta": { "requestId": "uuid" }
}`}
        </pre>
      </div>

      <h2 className="text-xl font-bold text-white mb-3">Error code catalog</h2>
      <div className="border border-stone-700 rounded overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-stone-800">
              <th className="p-3 text-left text-stone-300 text-xs uppercase tracking-wider">Code</th>
              <th className="p-3 text-left text-stone-300 text-xs uppercase tracking-wider w-20">HTTP</th>
              <th className="p-3 text-left text-stone-300 text-xs uppercase tracking-wider">Meaning</th>
            </tr>
          </thead>
          <tbody>
            {ERROR_CODES.map((e, i) => (
              <tr
                key={e.code}
                className={i < ERROR_CODES.length - 1 ? 'border-b border-stone-700' : ''}
              >
                <td className="p-3">
                  <code className="text-primary-300 text-xs">{e.code}</code>
                </td>
                <td className="p-3">
                  <span className={e.http >= 500 ? 'text-red-400' : e.http >= 400 ? 'text-amber-400' : 'text-green-400'}>
                    {e.http}
                  </span>
                </td>
                <td className="p-3 text-stone-300 text-xs">{e.mean}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="text-xl font-bold text-white mt-8 mb-3"></h2>
      <p className="text-sm text-stone-300">
        {/* Khác với các provider khác, HasaPrint <b>không reject đơn</b> khi wallet không đủ. Đơn vẫn được tạo với status{' '}
        <code>Pending</code> và <code>isPaid: false</code>. User cần top-up wallet qua web admin để đơn chạy tiếp.
        API không trả số dư còn lại — bảo mật. */}
      </p>
    </article>
  );
};

export default Errors;

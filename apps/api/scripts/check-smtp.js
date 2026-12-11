/**
 * Kiểm tra SMTP (dùng cho mã xác thực đăng ký, mail thanh toán...) với đúng cấu hình transport của API.
 *
 *   node scripts/check-smtp.js                       # chỉ kết nối + đăng nhập SMTP
 *   node scripts/check-smtp.js you@example.com       # thêm gửi 1 mail thử tới địa chỉ này
 *   node scripts/check-smtp.js --env .env.production you@example.com
 *
 * Mặc định đọc apps/api/.env.production, không có thì .env. Không in mật khẩu.
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const nodemailer = require('nodemailer');

const args = process.argv.slice(2);
const envIdx = args.indexOf('--env');
const envFile = envIdx >= 0 ? args.splice(envIdx, 2)[1] : ['.env.production', '.env'].find((f) => fs.existsSync(path.join(__dirname, '..', f)));
const to = args[0];

if (!envFile) {
  console.error('Không thấy file env (.env.production / .env) trong apps/api');
  process.exit(1);
}

const env = dotenv.parse(fs.readFileSync(path.join(__dirname, '..', envFile)));
const host = env.SMTP_HOST;
const port = Number(env.SMTP_PORT);
const user = env.SMTP_USERNAME;
const from = env.SMTP_FROM || 'no-reply@hasaprint.com';
const implicitTls = [465, 2465].includes(port);
const mask = (v) => (v ? `*** (${v.length} ký tự)` : '(trống)');

console.log(`File env      : ${envFile}`);
console.log(`SMTP_HOST     : ${host || '(trống)'}`);
console.log(`SMTP_PORT     : ${env.SMTP_PORT || '(trống)'} → ${implicitTls ? 'SSL (secure)' : 'STARTTLS (requireTLS)'}`);
console.log(`SMTP_USERNAME : ${user || '(trống)'}`);
console.log(`SMTP_PASSWORD : ${mask(env.SMTP_PASSWORD)}`);
console.log(`SMTP_FROM     : ${from}`);

const missing = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USERNAME', 'SMTP_PASSWORD'].filter((k) => !env[k]);

if (missing.length) {
  console.error(`\nThiếu biến: ${missing.join(', ')} → API không khởi tạo được mailer`);
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host,
  port,
  secure: implicitTls,
  requireTLS: !implicitTls,
  auth: { user, pass: env.SMTP_PASSWORD },
  tls: { rejectUnauthorized: false },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
});

(async () => {
  try {
    await transporter.verify();
    console.log('\n✔ Kết nối + đăng nhập SMTP OK');
  } catch (e) {
    console.error(`\n✘ Kết nối/đăng nhập SMTP lỗi: ${e.code || ''} ${e.message}`);
    process.exit(1);
  }

  if (!to) return;

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject: '123456 is your HasaPrint verification code (test)',
      html: '<p>Mail thử từ scripts/check-smtp.js</p>',
    });
    console.log(`✔ Đã gửi tới ${to}: ${info.response}`);
  } catch (e) {
    console.error(`✘ Gửi mail lỗi: ${e.code || ''} ${e.responseCode || ''} ${e.message}`);
    process.exit(1);
  }
})();

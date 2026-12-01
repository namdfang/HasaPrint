// Khôi phục đơn import CSV bị mất khi Mongo mất data (vd replica set bị reset, restore nhầm bản backup cũ).
// Tách từng block "importOrders" (nguyên file CSV gốc trong body.fileContent) từ log PM2 (console.log/Winston
// in ra console trước khi ghi Mongo — xem order.controller.ts createOrder/importOrders) ra file .csv riêng,
// để ADMIN RE-UPLOAD LẠI qua đúng chức năng Import Orders trên UI (KHÔNG insert tay vào DB).
// An toàn re-import: checkForExistingOrder (order.service.ts:3272-3285) tự báo lỗi "already exists" và
// SKIP đơn đã có sẵn trong DB — chỉ đơn thật sự thiếu mới được tạo lại, với đầy đủ logic giá/SKU/variant.
//
// Chạy trên VPS:
//   node apps/api/scripts/extract-import-csv.mjs ~/.pm2/logs/<app>-out-0.log <start-line> <end-line> /tmp/recovered-csv
//
// <start-line>/<end-line>: lấy từ `grep -n "\[Nest\]" <log>` để khoanh vùng theo thời điểm — xem
// documents/FunctionDescription/Scripts.md để biết cách tìm mốc giờ gần nhất.
import fs from 'fs';
import readline from 'readline';

const [, , logFile, startLine, endLine, outDir] = process.argv;

if (!logFile || !startLine || !endLine || !outDir) {
  console.error('Usage: node extract-import-csv.mjs <log-file> <start-line> <end-line> <out-dir>');
  process.exit(1);
}

const start = Number(startLine);
const end = Number(endLine);

fs.mkdirSync(outDir, { recursive: true });

const rl = readline.createInterface({ input: fs.createReadStream(logFile), crlfDelay: Infinity });
let lineNo = 0;
let count = 0;

rl.on('line', (line) => {
  lineNo += 1;

  if (lineNo < start || lineNo > end) {
    return;
  }

  if (!line.startsWith('info: ') || !line.includes('"action":"importOrders"')) {
    return;
  }

  const jsonPart = line.slice('info: '.length).replace(/\s*\{"service":"user-service"\}\s*$/, '');

  let parsed;

  try {
    parsed = JSON.parse(jsonPart);
  } catch {
    console.error(`SKIP line ${lineNo}: JSON parse failed`);
    return;
  }

  const csv = parsed?.body?.fileContent;

  if (!csv) {
    return;
  }

  count += 1;
  const outPath = `${outDir}/import_line${lineNo}_user${parsed.userId || 'unknown'}.csv`;
  fs.writeFileSync(outPath, csv);
  console.log(`wrote ${outPath} (${csv.split('\n').length - 1} order rows)`);
});

rl.on('close', () => {
  console.log(`\nDone — extracted ${count} CSV files to ${outDir}`);
});

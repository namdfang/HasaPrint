/**
 * Migrate Product.modifiers.printSide sang hệ SỐ MẶT: 'no print' | '1 side' | '2 side' | '3 side'.
 *
 * Mapping:
 *   'Blank'            -> 'no print'
 *   'no print'         -> 'no print'   (giữ)
 *   '2 Side' / '2 side'-> '2 side'
 *   '1 side' / '3 side'-> giữ nguyên
 *   'Front' / 'Back'   -> '1 side'  CHỈ cho product shirt & washed shirt (title khớp SHIRT_TITLES)
 *                         → product khác vẫn giữ Front/Back và được BÁO CÁO để xử lý tay.
 *   Tên lạ khác        -> giữ nguyên + báo cáo.
 * Sau map: gộp trùng theo name (giữ priceDelta lớn nhất).
 *
 * Chạy:
 *   DB_URI="mongodb://..." node scripts/migrate-printside.mjs           # dry-run (chỉ in, KHÔNG ghi)
 *   DB_URI="mongodb://..." node scripts/migrate-printside.mjs --apply   # ghi thật
 *   ... --shirt-codes=CODE1,CODE2   # thêm product coi như shirt (ngoài title match)
 */
import mongoose from 'mongoose';

const DB_URI = process.env.DB_URI;
if (!DB_URI) {
  console.error('❌ Thiếu env DB_URI. Ví dụ: DB_URI="mongodb://..." node scripts/migrate-printside.mjs');
  process.exit(1);
}

const APPLY = process.argv.includes('--apply');
const shirtCodesArg = (process.argv.find((a) => a.startsWith('--shirt-codes=')) || '').split('=')[1] || '';
const EXTRA_SHIRT_CODES = new Set(shirtCodesArg.split(',').map((s) => s.trim()).filter(Boolean));

// Title (lowercase, trim) coi là "1 mặt" → Front/Back gộp thành '1 side'.
const SHIRT_TITLES = new Set(['shirt', 'washed shirt']);

const CANON = new Set(['no print', '1 side', '2 side', '3 side']);
const REMAP = {
  blank: 'no print',
  'no print': 'no print',
  '1 side': '1 side',
  '2 side': '2 side',
  '3 side': '3 side',
};

/** @returns {string|null} tên chuẩn, hoặc null nếu chưa map được (giữ nguyên + báo cáo) */
function mapName(name, isShirt) {
  const k = String(name ?? '').trim().toLowerCase();
  if (k === 'front' || k === 'back') return isShirt ? '1 side' : null;
  return REMAP[k] ?? null;
}

function dedupeByName(arr) {
  const byName = new Map();
  for (const m of arr) {
    const ex = byName.get(m.name);
    const d = Number(m.priceDelta ?? 0);
    if (!ex || d > Number(ex.priceDelta ?? 0)) byName.set(m.name, { name: m.name, priceDelta: d });
  }
  return [...byName.values()];
}

const main = async () => {
  await mongoose.connect(DB_URI);
  const products = mongoose.connection.db.collection('products');

  const cursor = products.find(
    { 'modifiers.printSide.0': { $exists: true } },
    { projection: { code: 1, title: 1, 'modifiers.printSide': 1 } },
  );

  let scanned = 0;
  let changed = 0;
  const unresolvedReport = []; // { code, title, names: [] }

  console.log(`\n=== migrate-printside  (${APPLY ? '⚠️  APPLY — GHI THẬT' : 'DRY-RUN — chỉ in'}) ===\n`);

  for await (const p of cursor) {
    scanned++;
    const orig = p.modifiers?.printSide || [];
    const title = String(p.title ?? '').trim().toLowerCase();
    const isShirt = SHIRT_TITLES.has(title) || EXTRA_SHIRT_CODES.has(p.code);

    const mapped = [];
    const unresolved = [];
    for (const m of orig) {
      const nn = mapName(m.name, isShirt);
      if (nn == null) {
        unresolved.push(m.name);
        mapped.push({ name: m.name, priceDelta: Number(m.priceDelta ?? 0) }); // giữ nguyên
      } else {
        mapped.push({ name: nn, priceDelta: Number(m.priceDelta ?? 0) });
      }
    }
    const next = dedupeByName(mapped);

    const before = JSON.stringify(orig.map((m) => ({ name: m.name, priceDelta: Number(m.priceDelta ?? 0) })));
    const after = JSON.stringify(next);

    if (unresolved.length) {
      unresolvedReport.push({ code: p.code, title: p.title, names: unresolved });
    }

    if (before !== after) {
      changed++;
      console.log(`• [${p.code}] ${p.title}${isShirt ? '  (shirt→1 side)' : ''}`);
      console.log(`    trước: ${orig.map((m) => m.name).join(', ')}`);
      console.log(`    sau  : ${next.map((m) => m.name).join(', ')}`);
      if (APPLY) {
        await products.updateOne({ _id: p._id }, { $set: { 'modifiers.printSide': next } });
      }
    }
  }

  console.log(`\n--- Tổng kết ---`);
  console.log(`Quét product có printSide : ${scanned}`);
  console.log(`Product ${APPLY ? 'đã cập nhật' : 'sẽ cập nhật'} : ${changed}`);

  if (unresolvedReport.length) {
    console.log(`\n⚠️  Product còn giá trị KHÔNG map tự động (giữ nguyên — xử lý tay trong form Edit):`);
    for (const r of unresolvedReport) {
      console.log(`   [${r.code}] ${r.title} → ${[...new Set(r.names)].join(', ')}`);
    }
    console.log(`   (Front/Back ở product KHÔNG phải shirt sẽ nằm ở đây — mở product, tick lại đúng số mặt.)`);
  } else {
    console.log(`\n✓ Không còn giá trị lạ nào.`);
  }

  if (!APPLY) console.log(`\nĐây là DRY-RUN. Thêm --apply để ghi thật.\n`);

  await mongoose.disconnect();
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

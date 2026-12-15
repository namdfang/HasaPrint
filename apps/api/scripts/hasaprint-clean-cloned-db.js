// Dọn + chuẩn hoá DB HasaPrint SAU KHI clone toàn bộ từ DB PrintVerse.
// CHỈ thao tác trên MongoDB — KHÔNG xoá/ghi file trên R2/S3 (bucket nguồn PrintVerse còn dùng).
// Chạy TRƯỚC lần khởi động API đầu tiên trên DB clone (DB clone còn đơn thật — xem
// documents/Plans/white-label-clone-vps.md mục 2).
//
// Mặc định CHẠY THỬ: chỉ in số document sẽ đổi/xoá. Chỉ ghi khi APPLY=true.
//
// Chạy thử (không đổi gì):
//   mongosh "mongodb://localhost:27017/hasaprint" \
//     --eval "var TARGET_DB='hasaprint', DELETE_ORDERS=true, DELETE_USERS=true" \
//     apps/api/scripts/hasaprint-clean-cloned-db.js
// Chạy thật: thêm APPLY=true vào --eval.
//
// Tham số:
//   TARGET_DB      (bắt buộc) tên DB đích — phải trùng DB đang kết nối, và KHÔNG được là 'printverse'.
//   DELETE_ORDERS  xoá toàn bộ đơn (POD/Dropship/Stock) + dữ liệu đi kèm, reset counter mã đơn, số dư ví về 0.
//   DELETE_USERS   xoá mọi user trừ KEEP_EMAILS + dữ liệu thuộc về user bị xoá.
//   KEEP_EMAILS    mặc định ['namdfang@gmail.com'].
//   APPLY          true = ghi thật.
// Phần chuẩn hoá (SKU PV- -> HS-, provider code, key system-config) LUÔN chạy.

/* global db, print, TARGET_DB, DELETE_ORDERS, DELETE_USERS, KEEP_EMAILS, APPLY */

const opt = {
  targetDb: typeof TARGET_DB === 'undefined' ? '' : String(TARGET_DB),
  deleteOrders: typeof DELETE_ORDERS !== 'undefined' && DELETE_ORDERS === true,
  deleteUsers: typeof DELETE_USERS !== 'undefined' && DELETE_USERS === true,
  keepEmails: typeof KEEP_EMAILS === 'undefined' ? ['namdfang@gmail.com'] : KEEP_EMAILS,
  apply: typeof APPLY !== 'undefined' && APPLY === true,
};

const SOURCE_DB_NAME = 'printverse';
const currentDb = db.getName();

function abort(message) {
  print(`\n[DỪNG] ${message}\nKhông có gì bị thay đổi.`);
  quit(1);
}

if (!opt.targetDb) abort('Thiếu TARGET_DB. Truyền --eval "var TARGET_DB=\'<tên db>\'".');
if (opt.targetDb !== currentDb) abort(`TARGET_DB='${opt.targetDb}' khác DB đang kết nối '${currentDb}'.`);
if (currentDb.toLowerCase() === SOURCE_DB_NAME) abort(`Từ chối chạy trên DB '${SOURCE_DB_NAME}' (DB nguồn PrintVerse).`);
if (!Array.isArray(opt.keepEmails) || opt.keepEmails.length === 0) abort('KEEP_EMAILS phải là mảng có ít nhất 1 email.');

print(`DB: ${currentDb} | chế độ: ${opt.apply ? 'GHI THẬT' : 'CHẠY THỬ'}`);
print(`DELETE_ORDERS=${opt.deleteOrders} DELETE_USERS=${opt.deleteUsers} KEEP_EMAILS=${JSON.stringify(opt.keepEmails)}\n`);

const existing = new Set(db.getCollectionNames());
const report = [];

function note(section, collection, action, count) {
  report.push({ section, collection, action, count });
}

// Xoá theo filter (hoặc chỉ đếm khi chạy thử). Bỏ qua collection không tồn tại.
function remove(section, collection, filter) {
  if (!existing.has(collection)) return note(section, collection, 'không có collection', 0);
  const count = db.getCollection(collection).countDocuments(filter);
  if (opt.apply && count > 0) db.getCollection(collection).deleteMany(filter);
  return note(section, collection, opt.apply ? 'đã xoá' : 'sẽ xoá', count);
}

// Update theo filter (hoặc chỉ đếm khi chạy thử).
function update(section, collection, filter, updateDoc, label) {
  if (!existing.has(collection)) return note(section, collection, 'không có collection', 0);
  const count = db.getCollection(collection).countDocuments(filter);
  if (opt.apply && count > 0) db.getCollection(collection).updateMany(filter, updateDoc);
  return note(section, collection, `${opt.apply ? 'đã' : 'sẽ'} ${label}`, count);
}

// ============================ 1. CHUẨN HOÁ (luôn chạy) ============================

// SKU public PV-... -> HS-... (giữ nguyên phần sau prefix). Quét cả các collection giá phòng khi có lưu sku.
const SKU_TARGETS = [
  ['productVariants', 'sku'],
  ['price_group_items', 'sku'],
  ['price_group_items', 'variantSku'],
  ['customer_prices', 'sku'],
  ['customer_prices', 'variantSku'],
  ['modifier_prices', 'sku'],
  ['modifier_prices', 'variantSku'],
];
SKU_TARGETS.forEach(([collection, field]) => {
  update(
    'chuẩn hoá',
    collection,
    { [field]: /^PV-/ },
    [{ $set: { [field]: { $concat: ['HS-', { $substrCP: [`$${field}`, 3, { $strLenCP: `$${field}` }] }] } } }],
    `đổi ${field} PV- -> HS-`,
  );
});

update('chuẩn hoá', 'providers', { code: 'PRINTVERSE' }, { $set: { code: 'HASAPRINT' } }, 'đổi code PRINTVERSE -> HASAPRINT');

// system_configs: map PE -> HS (đổi key + đổi field pvProductId -> hsProductId trong từng phần tử)
if (existing.has('system_configs')) {
  const oldMap = db.system_configs.findOne({ key: 'pe_to_pv_product_map' });
  const newMapExists = db.system_configs.countDocuments({ key: 'pe_to_hs_product_map' }) > 0;
  if (oldMap && newMapExists) {
    note('chuẩn hoá', 'system_configs', 'BỎ QUA: đã có cả key pe_to_pv_product_map lẫn pe_to_hs_product_map — tự xử lý tay', 1);
  } else if (oldMap) {
    const items = Array.isArray(oldMap.value) ? oldMap.value : [];
    const newItems = items.map((item) => {
      if (!item || typeof item !== 'object' || !('pvProductId' in item)) return item;
      const { pvProductId, ...rest } = item;
      return { ...rest, hsProductId: pvProductId };
    });
    if (opt.apply) {
      db.system_configs.updateOne({ _id: oldMap._id }, { $set: { key: 'pe_to_hs_product_map', value: newItems } });
    }
    note('chuẩn hoá', 'system_configs', `${opt.apply ? 'đã' : 'sẽ'} đổi key pe_to_pv_product_map -> pe_to_hs_product_map (${newItems.length} dòng map)`, 1);
  } else {
    note('chuẩn hoá', 'system_configs', 'không có key pe_to_pv_product_map', 0);
  }

  // tool_visibility: đổi id tool trong value (cấu trúc bất kỳ -> thay trên chuỗi JSON)
  const visibility = db.system_configs.findOne({ key: 'tool_visibility' });
  if (visibility) {
    const before = JSON.stringify(visibility.value);
    const after = before
      .split('pe-to-pv').join('pe-to-hs')
      .split('cotik-to-pv').join('cotik-to-hs')
      .split('pv-to-pv').join('pv-to-hs');
    if (after !== before) {
      if (opt.apply) db.system_configs.updateOne({ _id: visibility._id }, { $set: { value: JSON.parse(after) } });
      note('chuẩn hoá', 'system_configs', `${opt.apply ? 'đã' : 'sẽ'} đổi id tool trong tool_visibility`, 1);
    } else {
      note('chuẩn hoá', 'system_configs', 'tool_visibility không cần đổi', 0);
    }
  }
}

// ============================ 2. XOÁ ĐƠN HÀNG (tuỳ chọn) ============================

if (opt.deleteOrders) {
  [
    // Đơn POD + dữ liệu đi kèm
    'orders', 'lineItems', 'providerOrders', 'trackings', 'imports', 'issues', 'orbitUploads', 'labelMerges', 'exports',
    // Đơn Dropship / Stock (chỉ xoá dữ liệu)
    'dropShipOrders', 'dropshipOrderItems', 'stockOrders', 'stockOrderItems',
    // Giao dịch + lịch sử gắn với đơn
    'transactions', 'mailHistory', 'notifications', 'apiAuditLogs', 'actions',
  ].forEach((collection) => remove('xoá đơn', collection, {}));

  // Counter sinh mã đơn (CounterType.OrderCode) -> mã HS_... bắt đầu lại từ 1. Giữ ProductVariantCode.
  remove('xoá đơn', 'counters', { type: 'OrderCode' });

  // Toàn bộ giao dịch đã xoá -> số dư ví không còn căn cứ, đặt về 0.
  update('xoá đơn', 'users', { balance: { $ne: 0 } }, { $set: { balance: 0 } }, 'đặt balance = 0');
}

// ============================ 3. XOÁ USER (tuỳ chọn) ============================

if (opt.deleteUsers) {
  const keepers = db.users.find({ email: { $in: opt.keepEmails } }).toArray();
  const missing = opt.keepEmails.filter((email) => !keepers.some((u) => u.email === email));
  if (missing.length) abort(`Không tìm thấy user cần giữ: ${missing.join(', ')}.`);

  // Phải còn ít nhất 1 SuperAdmin trong số user được giữ, nếu không sẽ tự khoá khỏi hệ thống.
  const superAdminRole = db.roles.findOne({ name: 'SuperAdmin' });
  if (!superAdminRole) abort("Không tìm thấy role 'SuperAdmin' trong collection roles.");
  const superAdmin = keepers.find((u) => String(u.roleId) === String(superAdminRole._id));
  if (!superAdmin) abort(`Không user nào trong KEEP_EMAILS có role SuperAdmin (roleId=${superAdminRole._id}).`);

  const keepIds = keepers.map((u) => u._id);
  const keeperId = superAdmin._id;
  const notKept = { $nin: keepIds };
  print(`Giữ ${keepers.length} user: ${keepers.map((u) => u.email).join(', ')} | gán lại tham chiếu về ${superAdmin.email}\n`);

  // Dữ liệu thuộc về user bị xoá
  ['stores', 'apiKeys', 'webhooks', 'customer_prices', 'feedbacks', 'userLogs', 'folders'].forEach((collection) =>
    remove('xoá user', collection, { userId: notKept }),
  );

  // Ảnh: chỉ xoá ảnh của user bị xoá mà KHÔNG được product / category / user được giữ tham chiếu.
  const referenced = new Set();
  db.products.find({}, { imageIds: 1 }).forEach((p) => (p.imageIds || []).forEach((id) => referenced.add(String(id))));
  db.categories.find({ imageId: { $exists: true, $ne: null } }, { imageId: 1 }).forEach((c) => referenced.add(String(c.imageId)));
  keepers.forEach((u) => u.avatarId && referenced.add(String(u.avatarId)));
  // Ảnh print-ready trỏ về ảnh gốc -> giữ luôn ảnh gốc của ảnh đang được tham chiếu.
  db.images.find({ sourceImageId: { $exists: true, $ne: null } }, { sourceImageId: 1 }).forEach((img) => {
    if (referenced.has(String(img._id))) referenced.add(String(img.sourceImageId));
  });
  const deletableImageIds = [];
  db.images.find({ userId: notKept }, { _id: 1 }).forEach((img) => {
    if (!referenced.has(String(img._id))) deletableImageIds.push(img._id);
  });
  note('xoá user', 'images', `ảnh sản phẩm/category/avatar được giữ`, referenced.size);
  for (let i = 0; i < deletableImageIds.length; i += 5000) {
    const chunk = deletableImageIds.slice(i, i + 5000);
    if (opt.apply) db.images.deleteMany({ _id: { $in: chunk } });
  }
  note('xoá user', 'images', opt.apply ? 'đã xoá' : 'sẽ xoá', deletableImageIds.length);
  // uniqueImages là kho khử trùng lặp dùng chung — không xoá để tránh làm hỏng ảnh được giữ.
  if (existing.has('uniqueImages')) {
    note('xoá user', 'uniqueImages', 'GIỮ NGUYÊN (của user bị xoá, chỉ báo cáo)', db.uniqueImages.countDocuments({ userId: notKept }));
  }

  // Tham chiếu tới user bị xoá trong dữ liệu được giữ -> gán về user được giữ
  [['products', 'createdById'], ['products', 'updatedById'], ['productVariants', 'createdById'], ['productVariants', 'updatedById'], ['folders', 'createdById'], ['folders', 'updatedById']].forEach(
    ([collection, field]) => {
      update('xoá user', collection, { [field]: { $exists: true, $nin: keepIds } }, { $set: { [field]: keeperId } }, `gán ${field} về user được giữ`);
    },
  );
  // Product gắn riêng cho 1 seller đã bị xoá: chỉ báo cáo, không tự sửa.
  note('xoá user', 'products', 'CẦN XEM TAY: sellerId trỏ tới user bị xoá', db.products.countDocuments({ sellerId: { $exists: true, $nin: [...keepIds, null, ''] } }));

  // Quan hệ giữa user được giữ và user bị xoá
  update('xoá user', 'users', { _id: { $in: keepIds }, referrerId: { $exists: true, $nin: keepIds } }, { $unset: { referrerId: '' } }, 'bỏ referrerId trỏ tới user bị xoá');
  update('xoá user', 'users', { _id: { $in: keepIds }, managedUserIds: { $exists: true, $ne: [] } }, { $set: { managedUserIds: [] } }, 'xoá managedUserIds');

  // Cuối cùng mới xoá user
  remove('xoá user', 'users', { _id: notKept });
}

// ============================ 4. BÁO CÁO ============================

print('\n===== BÁO CÁO =====');
let lastSection = '';
report.forEach((row) => {
  if (row.section !== lastSection) {
    print(`\n[${row.section}]`);
    lastSection = row.section;
  }
  print(`  ${String(row.count).padStart(8)}  ${row.collection.padEnd(20)} ${row.action}`);
});

print(opt.apply ? '\n[số document sau khi chạy]' : '\n[số document hiện tại — chưa đổi]');
['users', 'products', 'productVariants', 'categories', 'providers', 'images', 'orders', 'transactions'].forEach((collection) => {
  if (existing.has(collection)) print(`  ${String(db.getCollection(collection).countDocuments({})).padStart(8)}  ${collection}`);
});

print(
  opt.apply
    ? '\nĐÃ GHI THẬT. Bước tiếp: Phase 7D (copy file ảnh sang bucket riêng) — xem upgrate/hasaprint-rebrand-plan.md.'
    : '\nCHẠY THỬ — chưa đổi gì. Soát bảng trên, rồi thêm APPLY=true vào --eval để ghi thật.',
);

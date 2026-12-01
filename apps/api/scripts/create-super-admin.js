/* eslint-disable */
// Tạo role SuperAdmin (nếu chưa có) và gán cho tài khoản chỉ định.
// Chạy: mongosh <DB_URI> apps/api/scripts/create-super-admin.js
//   - Local:  mongosh mongodb://localhost:27017/hasaprint apps/api/scripts/create-super-admin.js
//   - Đổi email bằng biến EMAIL bên dưới nếu cần.
// Sau khi chạy PHẢI xóa cache Redis của user (user:<id> và user:info:<id> — TTL theo JWT nên login lại KHÔNG đủ,
// auth guard + getMe vẫn đọc role cũ từ cache) rồi logout + login lại. Trên VPS:
//   cd /var/www/hasaprint
//   RP=$(grep '^REDIS_PASSWORD=' apps/api/.env.production | cut -d= -f2-)
//   RD=$(grep '^REDIS_DB=' apps/api/.env.production | cut -d= -f2-)
//   docker exec redis sh -c "redis-cli -a '$RP' -n ${RD:-0} --scan --pattern 'user:*' | xargs -r redis-cli -a '$RP' -n ${RD:-0} DEL"

const EMAIL = 'namdfang@gmail.com';

// 1) Role SuperAdmin
let role = db.roles.findOne({ name: 'SuperAdmin' });

if (!role) {
  const now = new Date();
  db.roles.insertOne({
    _id: 'ROLE_SUPERADMIN_1',
    name: 'SuperAdmin',
    status: '1',
    permissionIds: [],
    createdAt: now,
    updatedAt: now,
  });
  role = db.roles.findOne({ name: 'SuperAdmin' });
  print('Đã tạo role SuperAdmin: ' + role._id);
} else {
  print('Role SuperAdmin đã tồn tại: ' + role._id);
}

// 2) Gán cho user
const user = db.users.findOne({ email: EMAIL });

if (!user) {
  print('KHÔNG tìm thấy user ' + EMAIL + ' — chưa gán role.');
} else {
  db.users.updateOne({ _id: user._id }, { $set: { roleId: role._id, updatedAt: new Date() } });
  print('Đã gán SuperAdmin cho ' + EMAIL + ' (userId=' + user._id + ').');
  print('LƯU Ý: user này cần logout + login lại để token/cache nhận role mới.');
}

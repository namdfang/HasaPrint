// Làm tròn các field tiền tệ của users về 2 chữ số thập phân — sửa sai số float tích luỹ
// từ $inc double (vd balance 13.099999999999998 → 13.1).
// Code hiện tại đã cộng/trừ tiền qua UserRepository.adjustMoney ($round pipeline) nên không phát sinh lại;
// script này chỉ cần chạy 1 lần để dọn data cũ (chạy lại bất kỳ lúc nào cũng an toàn — idempotent).
// Chạy local: mongosh mongodb://localhost:27017/hasaprint apps/api/scripts/round-money-fields.js
// Chạy VPS:   docker exec -i hasaprint-mongodb mongosh hasaprint < apps/api/scripts/round-money-fields.js

const FIELDS = ['balance', 'totalSpent', 'totalTopup'];
let fixed = 0;

db.users.find({}).forEach((user) => {
  const set = {};

  for (const field of FIELDS) {
    const value = user[field];

    if (typeof value === 'number' && Number(value.toFixed(2)) !== value) {
      set[field] = Number(value.toFixed(2));
    }
  }

  if (Object.keys(set).length > 0) {
    db.users.updateOne({ _id: user._id }, { $set: set });
    fixed++;
    print(`${user.email}: ${JSON.stringify(set)}`);
  }
});

print(`Fixed users: ${fixed}`);

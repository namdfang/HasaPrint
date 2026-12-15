# Đồng bộ chi phí nhà máy & Thống kê Tài chính — Orders

> Hướng dẫn đọc số / dùng tính năng (narrative, có ví dụ minh hoạ). Mô tả kỹ thuật chính xác (field, pipeline,
> role-gate) nằm ở `FunctionDescription/AllOrders.md` §3–4.1a — file này KHÔNG lặp lại chi tiết kỹ thuật, chỉ
> diễn giải cách đọc/dùng cho người không đọc code.
>
> Phạm vi quyền: **Admin / SuperAdmin**. Module: **Orders → Xem thống kê**. Cập nhật: 11/2026.

---

## Tổng quan

Mục tiêu chung: nhìn được **đủ** chi phí nhà máy (basecost) của mọi đơn, và có một chỗ tổng hợp **thu — hoàn — cancel — vốn** ra lãi/lỗ thật, thay vì phải tự cộng tay từ nhiều bảng.

- **Đồng bộ basecost/tracking/carrier** — thêm lượt dò theo mã đơn hậu tố `-1` (đơn reship), và quét thêm các trạng thái sau InProduction để không bị "kẹt" null vĩnh viễn.
- **Export "By Time Selected"** — thêm 2 cột *Subtotal Order* và *Factory Price* cạnh cột Order Total, tính đúng 1 lần/đơn dù đơn có nhiều sản phẩm.
- **Tab "Tài chính"** (mới) trong modal "Xem thống kê" — doanh thu, hoàn tiền, cancel, chi phí, lãi/lỗ ròng, và danh sách đơn còn thiếu basecost.
- **Đã phát hiện & sửa 1 lỗi tính sai** ngay trong lúc làm — xem mục "Đã sửa" ở phần 3.3.

---

## 1. Đồng bộ dữ liệu nền (basecost · tracking · carrier)

Ba job này tự động điền các trường mà hệ thống không nhận được ngay lúc tạo đơn, lấy từ nhà máy (orbit). Cả nút bấm tay ("Sync base cost" / "Sync tracking" / "Sync carrier") và cron chạy mỗi giờ đều dùng chung logic dưới đây.

### 1.1 Fallback mã đơn hậu tố "-1"

Đơn reship/tách lô đôi khi nhà máy lưu dưới mã `<externalId>-1` thay vì đúng mã gốc. Nếu lượt dò theo mã gốc không khớp, hệ thống tự dò thêm lượt 2 theo mã có hậu tố `-1` và ghi kết quả về đúng đơn gốc.

### 1.2 Mở rộng trạng thái được quét

Trước đây basecost chỉ được dò khi đơn còn đúng `InProduction` — đơn trôi qua trạng thái khác trước khi nhà máy trả dữ liệu thì bị kẹt `null` vĩnh viễn. Đã mở rộng sang 1 danh sách dùng chung:

| Job | Mục đích | Trạng thái được quét |
|---|---|---|
| `OrbitBaseCostSyncJob` | Điền `order.baseCost` từ orbit funds | `InProduction · InTransit · Delivered · Canceled · Refunded` |

Danh sách trạng thái dùng chung qua hằng số `IN_PRODUCTION_ONWARD_STATUSES` (`packages/shared/constants/order.ts`) — cũng chính là tiêu chí xác định "đơn thiếu basecost" ở mục 3.5.

> **Chưa triển khai**: `OrbitTrackingSyncJob` và `OrbitCarrierSyncJob` (điền `tracking.trackingNumber`/`carrierCode` tự động từ orbit). Lý do: `orbit.service.ts` hiện chỉ có API tra **funds** (`fetchOrderFundsByPlatformOids`) cho basecost, chưa có API tra tracking number/carrier — cần spec API orbit thực tế (endpoint, request/response) trước khi code. Khi có spec, implement theo đúng mẫu `orbit-base-cost-sync.job.ts`.

---

## 2. Export "By Time Selected" — 2 cột mới

File export mỗi **dòng = 1 sản phẩm** (line item) — đơn nhiều sản phẩm thì ra nhiều dòng. Hai cột mới đặt cạnh nhau, ngay bên trái cột *Order Total*:

- **Subtotal Order** — tổng tiền của đơn (`order.subTotal`).
- **Factory Price** — chi phí nhà máy của đơn (`order.baseCost`), chỉ Admin/SuperAdmin thấy số thật.

Cả 2 cột là giá trị **cấp đơn**, không phải cấp sản phẩm — nên chỉ điền ở dòng sản phẩm đầu tiên, các dòng sau của cùng đơn để `0`. Nhờ vậy khi SUM cả cột trong Excel sẽ ra đúng tổng, không bị nhân theo số sản phẩm:

| Đơn | Sản phẩm | Subtotal Order | Factory Price |
|---|---|---:|---:|
| #1001 | Áo thun trắng | $42.00 | $9.50 |
| | Áo thun đen | 0 | 0 |
| #1002 | Mũ lưỡi trai | $18.00 | $4.20 |
| **SUM Excel** | | **$60.00** | **$13.70** |

> ✅ **Đã sửa** — Cột *Subtotal Order* ban đầu luôn ra `0`. Nguyên nhân: câu truy vấn đơn (`getOrders`) chưa lấy field `subTotal` từ database. Đã bổ sung field này vào truy vấn.

---

## 3. Tab "Tài chính" — hướng dẫn chi tiết

### 3.1 Mở tab

1. Vào trang **Orders**, lọc theo khoảng thời gian / điều kiện bạn muốn xem (tab chỉ tính đúng trên dữ liệu đang lọc).
2. Bấm nút **"Xem thống kê"** (icon biểu đồ, cạnh nút Export) — chỉ Admin/SuperAdmin thấy nút này.
3. Trong modal vừa mở, chọn tab **"Tài chính"** (cạnh "Theo sản phẩm" và "Theo người dùng").

### 3.2 Các chỉ số

| Chỉ số | Ý nghĩa |
|---|---|
| **Tổng item** | Số sản phẩm (line item) khớp filter — không phải số lượng (quantity). |
| **Tổng doanh thu** | Gộp `order.total` của mọi đơn đã thu tiền (isPaid=true, khác Pending) — kể cả đơn Cancel/Refund. |
| **Tổng tiền refund** | Σ `order.refundAmount` — số tiền **đã thực sự hoàn**. Trừ vào Net profit. |
| **Tổng tiền cancel** | Σ `order.total` của đơn Canceled — **chỉ để tham khảo**, KHÔNG trừ vào Net profit (xem lý do ở 3.3). |
| **Tổng cost (factory)** | Σ `order.baseCost` của mọi đơn đã có dữ liệu. |
| **Net profit** | Lãi/lỗ ròng = Doanh thu − Refund − Cost. Kèm **Margin %** = Net profit / Doanh thu × 100. Số âm hiện màu đỏ. |
| **Cost ratio** | Cost / Doanh thu × 100 — tỷ lệ chi phí nhà máy trên doanh thu. |
| **Đơn thiếu basecost** | Số đơn đáng lẽ đã có basecost nhưng vẫn trống — bấm để xem danh sách. |

### 3.3 Công thức Net profit

```
Net profit = Tổng doanh thu − Tổng tiền refund − Tổng cost
             (KHÔNG trừ Tổng tiền cancel)

Margin %     = Net profit / Tổng doanh thu × 100
Cost ratio % = Tổng cost  / Tổng doanh thu × 100
```

> ✅ **Đã sửa — lỗi tính sai phát hiện trong lúc làm**
>
> Bản đầu tiên trừ luôn `Tổng tiền cancel` vào Net profit, coi như đơn Cancel = mất hết tiền. **Sai**: khi Admin cancel một đơn đã thu tiền mà KHÔNG chọn hoàn tiền, hệ thống KHÔNG hoàn lại — công ty vẫn giữ tiền đó (quy ước đã có từ trước, dùng chung với Dashboard). Nếu vẫn trừ thì Net profit bị tính thấp hơn thực tế một cách sai lệch. Đã sửa: cột "Tổng tiền cancel" giờ chỉ hiển thị để theo dõi, không trừ vào công thức.

### 3.4 Ví dụ minh hoạ — 3 đơn

Theo dõi cách 1 đơn bình thường, 1 đơn refund 100%, và 1 đơn bị cancel (không hoàn tiền) đóng góp vào từng cột:

| Đơn | Trạng thái | Total | Refund | → Doanh thu | → Refund fund | → Cancel fund | → Cost | → Net profit |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| A | Delivered | $100 | — | +$100 | 0 | 0 | −$20 | **+$80** |
| B | Refunded 100% | $50 | $50 | +$50 | −$50 | 0 | −$10 | **−$10** |
| C | Canceled, không hoàn tiền | $80 | — | +$80 | 0 | $80 *(chỉ hiển thị)* | −$15 | **+$65** |
| **Tổng 3 đơn** | | **$230** | **$50** | **$230** | **$50** | **$80\*** | **−$45** | **$135** |

\* Cột Cancel fund của đơn C hiển thị $80 chỉ để biết "có bao nhiêu tiền đơn đã cancel" — số này **không** được cộng vào phép trừ Net profit, vì tiền đó công ty chưa từng hoàn lại cho khách.

### 3.5 Đơn thiếu basecost

Tính là "thiếu" khi đơn đã ở trạng thái **đáng lẽ phải có basecost** (từ InProduction trở đi: InProduction / InTransit / Delivered / Canceled / Refunded) nhưng `baseCost` vẫn trống — nghĩa là job đồng bộ ở mục 1 chưa lấy được dữ liệu, cần kiểm tra tay.

1. Bấm vào số **"Đơn thiếu basecost"** trong tab Tài chính.
2. Modal tự đóng, trang Orders tự bật filter **"Thiếu basecost"** — danh sách hiện đúng các đơn này.
3. Breakdown theo trạng thái (chip nhỏ dưới các ô số liệu) cho biết đơn đang kẹt ở giai đoạn nào nhiều nhất.

**Cost theo Provider / Factory**: bảng riêng so sánh tổng `baseCost` và số đơn giữa các nhà máy (provider) — chỉ tính đơn đã có basecost, sắp xếp giảm dần theo chi phí.

---

## 4. Phân quyền

| Chức năng | Vai trò được dùng |
|---|---|
| Nút Sync base cost / tracking / carrier | Admin, SuperAdmin |
| Tab "Tài chính" (modal thống kê) | Admin, SuperAdmin |
| Quick-filter "Thiếu basecost" | Admin, SuperAdmin |
| Cột "Factory Price" khi export | Admin, SuperAdmin (role khác thấy 0) |

---

## Tham chiếu code (cho dev)

- `apps/api/src/modules/cronjob/jobs/orbit-base-cost-sync.job.ts` (`orbit-tracking-sync.job.ts`/`orbit-carrier-sync.job.ts` — chưa triển khai, xem §1.2)
- `apps/api/src/modules/order/order.service.ts` — `getProductStatistics` (pipeline `financialAggPipeline`, `missingBaseCostAggPipeline`, `costByProviderAggPipeline`), `getOrders` (filter `missingBaseCost`)
- `apps/api/src/modules/export/export.consumer.ts` — cột `subTotalOrder` / `factoryPrice`
- `packages/shared/constants/order.ts` — `IN_PRODUCTION_ONWARD_STATUSES`
- `apps/web/src/pages/orders/allOrders/ProductStatisticsModal.tsx` — tab "Tài chính"
- Mô tả kỹ thuật đầy đủ: `documents/FunctionDescription/AllOrders.md` §3–4.1a

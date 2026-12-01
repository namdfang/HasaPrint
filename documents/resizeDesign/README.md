# Print Prep — Công cụ chuẩn hoá design cho in (HasaPrint)

> Mục đích: thay thế thao tác Photoshop thủ công mỗi lần đi đơn. Tự động resize + set DPI + cắt viền cho file design chuẩn khổ in.

## Nó giải quyết vấn đề gì

Trước đây mỗi đơn phải: tải design từ Google Drive → mở Photoshop → chỉnh width 42cm / height ≤58cm / 300 DPI → kéo tay cho hình sát mép. Công cụ này làm **tất cả tự động** bằng 1 lệnh.

## Vị trí

```
~/print-prep/
├── prepare_print.py   # script chính (Python + Pillow)
├── prep               # lệnh wrapper (gọi python trong venv)
├── .venv/             # môi trường riêng: Pillow + gdown
└── README.md          # file này
```

Lệnh `prep` đã symlink vào `/opt/homebrew/bin/prep` → gọi được từ bất kỳ đâu trong terminal.

## Cách dùng

```bash
prep "https://drive.google.com/file/d/XXXX/view"   # dán link Drive của đơn
prep ./design.png                                  # 1 file local
prep ./folder_designs                              # cả folder (hàng loạt)
prep ./design.png -o ~/Desktop/ra                  # chọn nơi xuất
```

Mặc định file kết quả ra folder `print_ready/` tại thư mục đang đứng.
Tên file ra: `<tên>_42xauto_300dpi.png` hoặc `<tên>_42xcrop58_300dpi.png` (nếu bị crop chiều cao).

## Quy tắc xử lý (theo đúng yêu cầu nghiệp vụ)

1. **Auto-trim** — tự cắt viền trong suốt / nền trơn thừa quanh hình để hình sát mép.
   - Ảnh có alpha (PNG): cắt theo **kênh alpha** (xử lý đúng cả viền "trong suốt trắng ẩn" 255,255,255,0).
   - Ảnh nền trơn (JPG): dò màu nền ở 4 góc → cắt phần trùng màu nền.
2. **Width = đúng 42cm** = 4961px @ 300 DPI. Hình ăn hết khổ ngang.
3. **Height** co theo tỉ lệ, **không bóp méo**.
4. Nếu height > **58cm** (6850px) → **crop cân giữa** (cắt đều trên + dưới) về đúng 58cm.
5. Xuất **300 DPI**, resample LANCZOS (nét nhất).
6. **Giữ nền trong suốt** (PNG) và **giữ ICC color profile** nếu file có. JPEG tự chuyển RGB, quality 95.

### Hằng số

| Thông số | Giá trị |
|---|---|
| Target width | 42 cm = **4961 px** |
| Max height | 58 cm = **6850 px** |
| DPI | **300** |
| Công thức | px = cm ÷ 2.54 × 300 |

## Tuỳ chọn dòng lệnh

| Cờ | Ý nghĩa |
|---|---|
| `-o, --out <dir>` | Thư mục xuất (mặc định `./print_ready`) |
| `--no-trim` | Tắt auto-trim (khi design cố ý chừa khoảng trống, không muốn full-bleed) |
| `--pad <px>` | Chừa safe-margin quanh hình sau khi trim (phòng in lẹm mép) |
| `--trim-tol <0-255>` | Ngưỡng nhận diện viền. Cao = cắt mạnh tay hơn (nền lem/noise). Mặc định 12 |

## Cảnh báo tự động

- `⚠ PHÓNG TO`: hình gốc (sau khi trim) nhỏ hơn 4961px → phóng lên 42cm có thể mờ/bể. Nên xin file gốc lớn hơn thay vì cố in.
- `đã trim viền` / `đã crop về 58cm`: cho biết ảnh đã bị cắt gì.

## Yêu cầu / giới hạn

- Link Drive phải ở chế độ **"Anyone with the link"** thì `prep` mới tự tải được. Link riêng tư sẽ báo lỗi.
- Định dạng nhận: png, jpg/jpeg, webp, tif/tiff, bmp.
- Không đụng Photoshop, không đụng Python hệ thống (dùng venv riêng).

## Bảo trì

- Cập nhật thư viện: `~/print-prep/.venv/bin/pip install -U pillow gdown`
- Đây là công cụ ops cá nhân, **nằm ngoài** repo HasaPrint (`apps/`, `packages/`) — không thuộc tài liệu codebase.

## Ghi chú cho Claude (khi được đọc lại file này)

Toàn bộ logic ở `prepare_print.py`. Điểm mấu chốt cần giữ khi sửa:
- Trim ảnh alpha phải dùng `getchannel("A")`, KHÔNG dùng `Image.getbbox()` trực tiếp (sẽ sai với viền trong suốt-trắng).
- Trim/crop tính bằng px, mọi thứ neo theo `TARGET_W=4961` và `MAX_H=6850`.
- Giữ `icc_profile` và `dpi=(300,300)` khi save. PNG DPI có thể hiển thị 299.9994 do pHYs làm tròn pixel/mét — chấp nhận được.

#!/usr/bin/env python3
"""
prepare_print.py — Chuẩn hoá file design cho in ấn HasaPrint.

Quy tắc:
  - Auto-trim: tự cắt viền trong suốt / nền trơn thừa quanh hình cho hình sát mép
  - Width cố định 42cm  -> 4961px @ 300 DPI (hình ăn hết khổ ngang)
  - Height co theo tỉ lệ (không bóp méo)
  - Nếu height > 58cm (6850px) -> crop cân giữa (cắt đều trên + dưới) về đúng 58cm
  - Xuất 300 DPI, giữ nền trong suốt (PNG), giữ ICC profile nếu có

Dùng:
  prepare_print.py <link-drive | file-id | đường-dẫn-ảnh | folder> [-o thư_mục_ra]

Ví dụ:
  prepare_print.py "https://drive.google.com/file/d/XXXX/view"
  prepare_print.py ./design.png
  prepare_print.py ./folder_design -o ./output
  prepare_print.py ./design.png --no-trim     # tắt cắt viền
  prepare_print.py ./design.png --pad 30      # chừa 30px safe-margin quanh hình
"""
import argparse
import os
import re
import sys
import tempfile

from PIL import Image, ImageChops

Image.MAX_IMAGE_PIXELS = None  # cho phép ảnh in độ phân giải cao

DPI = 300
CM_TO_IN = 1 / 2.54
TARGET_W = round(42 * CM_TO_IN * DPI)   # 4961 px  (42cm)
MAX_H = round(58 * CM_TO_IN * DPI)      # 6850 px  (58cm)

VALID_EXT = {".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".bmp"}


def is_drive_ref(s: str) -> bool:
    return s.startswith("http") or ("drive.google.com" in s) or (
        re.fullmatch(r"[A-Za-z0-9_-]{25,}", s) is not None and not os.path.exists(s)
    )


def download_from_drive(ref: str, dest_dir: str) -> str:
    import gdown
    m = re.search(r"/d/([A-Za-z0-9_-]+)", ref) or re.search(r"[?&]id=([A-Za-z0-9_-]+)", ref)
    file_id = m.group(1) if m else ref
    out = os.path.join(dest_dir, "download.bin")
    path = gdown.download(id=file_id, output=out, quiet=False)
    if not path:
        raise RuntimeError(
            "Không tải được từ Drive. Kiểm tra link có ở chế độ 'Anyone with the link' không."
        )
    return path


def _corner_bg(rgb: Image.Image):
    w, h = rgb.size
    pts = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    cols = [rgb.getpixel(p) for p in pts]
    return max(set(cols), key=cols.count)


def content_bbox(img: Image.Image, tol: int):
    """Khung bao quanh nội dung thật (bỏ viền trong suốt / nền trơn)."""
    has_alpha = img.mode in ("RGBA", "LA") or "transparency" in img.info
    if has_alpha:
        alpha = img.convert("RGBA").getchannel("A")
        mask = alpha.point(lambda a: 255 if a > tol else 0)
        return mask.getbbox()
    rgb = img.convert("RGB")
    bg = Image.new("RGB", rgb.size, _corner_bg(rgb))
    diff = ImageChops.difference(rgb, bg).convert("L")
    mask = diff.point(lambda p: 255 if p > tol else 0)
    return mask.getbbox()


def process_one(src_path: str, out_dir: str, orig_name: str,
                trim: bool = True, tol: int = 12, pad: int = 0) -> dict:
    img = Image.open(src_path)
    icc = img.info.get("icc_profile")
    src_w, src_h = img.size

    # 0) Auto-trim: cắt viền thừa để hình sát mép
    trimmed = False
    if trim:
        bbox = content_bbox(img, tol)
        if bbox and bbox != (0, 0, src_w, src_h):
            l, t, r, b = bbox
            if pad:
                l = max(0, l - pad); t = max(0, t - pad)
                r = min(src_w, r + pad); b = min(src_h, b + pad)
            img = img.crop((l, t, r, b))
            trimmed = True
    src_w, src_h = img.size  # kích thước sau trim làm mốc tính tỉ lệ

    # 1) Resize width về đúng 42cm, height theo tỉ lệ
    new_h = round(src_h * TARGET_W / src_w)
    resample = Image.LANCZOS
    img = img.resize((TARGET_W, new_h), resample)

    upscaled = src_w < TARGET_W
    cropped = False

    # 2) Nếu cao quá 58cm -> crop cân giữa
    if new_h > MAX_H:
        top = (new_h - MAX_H) // 2
        img = img.crop((0, top, TARGET_W, top + MAX_H))
        cropped = True

    # 3) Xuất file — giữ format gốc, giữ trong suốt cho PNG
    base = os.path.splitext(orig_name)[0]
    ext = os.path.splitext(orig_name)[1].lower()
    if ext not in VALID_EXT:
        ext = ".png"

    save_kwargs = {"dpi": (DPI, DPI)}
    if icc:
        save_kwargs["icc_profile"] = icc

    if ext in {".jpg", ".jpeg"}:
        if img.mode in ("RGBA", "P", "LA"):
            img = img.convert("RGB")  # JPEG không có alpha
        save_kwargs["quality"] = 95
        save_kwargs["subsampling"] = 0
    elif ext == ".png":
        if img.mode == "P":
            img = img.convert("RGBA")
        save_kwargs["compress_level"] = 6

    out_name = f"{base}_42x{'crop58' if cropped else 'auto'}_300dpi{ext}"
    out_path = os.path.join(out_dir, out_name)
    img.save(out_path, **save_kwargs)

    final_w, final_h = img.size
    return {
        "out": out_path,
        "final_px": (final_w, final_h),
        "final_cm": (round(final_w / DPI / CM_TO_IN, 1), round(final_h / DPI / CM_TO_IN, 1)),
        "cropped": cropped,
        "trimmed": trimmed,
        "upscaled": upscaled,
        "src_px": (src_w, src_h),
    }


def main():
    ap = argparse.ArgumentParser(description="Chuẩn hoá design cho in (42cm width, max 58cm, 300 DPI)")
    ap.add_argument("source", help="Link Drive / file-id / đường dẫn ảnh / folder")
    ap.add_argument("-o", "--out", default=None, help="Thư mục xuất (mặc định: ./print_ready)")
    ap.add_argument("--no-trim", action="store_true", help="Tắt auto-trim (không cắt viền thừa)")
    ap.add_argument("--pad", type=int, default=0, help="Chừa safe-margin quanh hình sau khi trim (px)")
    ap.add_argument("--trim-tol", type=int, default=12,
                    help="Ngưỡng nhận diện viền 0-255 (cao = cắt mạnh tay hơn). Mặc định 12")
    args = ap.parse_args()

    out_dir = args.out or os.path.join(os.getcwd(), "print_ready")
    os.makedirs(out_dir, exist_ok=True)

    jobs = []  # (path_to_process, original_name)
    tmp = tempfile.mkdtemp(prefix="printprep_")

    if is_drive_ref(args.source):
        print("→ Đang tải từ Google Drive...")
        dl = download_from_drive(args.source, tmp)
        # cố gắng lấy tên gốc từ file tải về
        name = os.path.basename(dl)
        if name == "download.bin":
            with Image.open(dl) as probe:
                name = "design." + (probe.format or "PNG").lower().replace("jpeg", "jpg")
        jobs.append((dl, name))
    elif os.path.isdir(args.source):
        for f in sorted(os.listdir(args.source)):
            if os.path.splitext(f)[1].lower() in VALID_EXT:
                jobs.append((os.path.join(args.source, f), f))
        if not jobs:
            print(f"Không tìm thấy ảnh trong folder: {args.source}", file=sys.stderr)
            sys.exit(1)
    elif os.path.isfile(args.source):
        jobs.append((args.source, os.path.basename(args.source)))
    else:
        print(f"Không nhận diện được nguồn: {args.source}", file=sys.stderr)
        sys.exit(1)

    print(f"→ Xử lý {len(jobs)} ảnh | Target: {TARGET_W}px (42cm) × ≤{MAX_H}px (58cm) @ {DPI}DPI\n")
    ok = 0
    for path, name in jobs:
        try:
            r = process_one(path, out_dir, name,
                            trim=not args.no_trim, tol=args.trim_tol, pad=args.pad)
            flags = []
            if r["trimmed"]:
                flags.append("đã trim viền")
            if r["cropped"]:
                flags.append("đã crop về 58cm")
            if r["upscaled"]:
                flags.append(f"⚠ PHÓNG TO từ {r['src_px'][0]}px (chất lượng in có thể giảm)")
            tag = "  [" + ", ".join(flags) + "]" if flags else ""
            print(f"✓ {name}")
            print(f"   {r['final_px'][0]}×{r['final_px'][1]}px = {r['final_cm'][0]}×{r['final_cm'][1]}cm{tag}")
            print(f"   → {r['out']}")
            ok += 1
        except Exception as e:
            print(f"✗ {name}: {e}", file=sys.stderr)

    print(f"\nXong: {ok}/{len(jobs)} ảnh → {out_dir}")


if __name__ == "__main__":
    main()

# Xoá dấu thương hiệu PrintVerse khỏi ảnh sản phẩm đã backup (bước giữa của hasaprint-brand-images.mjs).
# Tài liệu: documents/FunctionDescription/Scripts.md (mục hasaprint-brand-images).
#
# Ảnh nào có dấu PV và loại gì (chest/corner/center/replace) do người soát ghi trong <dir>/pv-plan.json
# ({imageId: {index, kind}}); script tìm vị trí logo qua phần màu vàng đặc trưng (chữ V vàng của biểu tượng + chữ V trong "VERSE"):
#   - corner: logo PV 3D ở góc trên trái/phải (nền trơn) → xoá, lấp bằng nền xung quanh.
#   - center: biểu tượng PV giữa ảnh ghép nhiều ô → xoá, lấp.
#   - replace: ảnh hỏng/chỉ có logo PV → bỏ qua, cần thay ảnh khác bằng tay.
#   - chest : chữ "PV PRINT VERSE" in trên áo → xoá, lấp bằng màu vải, in logo "biểu tượng + Hasa" vào chỗ đó
#             (chữ trắng trên vải tối, chữ đen trên vải sáng; nhân theo bóng vải cho giống in thật).
# Chạy (cần numpy, Pillow, scipy) — ghi <dir>/cleaned/<imageId>.png + <dir>/cleaned/report.json:
#   python -I apps/api/scripts/hasaprint-clean-pv-images.py [--dir D] [--only 0,5,12] [--skip 8,135] [--dry]
# --only/--skip nhận số thứ tự dòng trong <dir>/product-images.txt (ảnh soát ở review-all-*.jpg).
# Trước đó: `node scripts/hasaprint-brand-images.mjs assets` để có <dir>/assets/hasa-{light,dark}.png.
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('--dir', default=os.path.join(os.path.expanduser('~'), 'hasaprint-local', 'printverse-r2-backup'))
ap.add_argument('--only', default='')
ap.add_argument('--skip', default='')
ap.add_argument('--dry', action='store_true')
A = ap.parse_args()
D = A.dir
ids = lambda s: {int(x) for x in s.split(',') if x.strip()}
ONLY, SKIP = ids(A.only), ids(A.skip)


def gold_mask(a):
    """Vàng kim của logo PV: hue ~30–55°, bão hoà cao (loại da người — da bão hoà thấp hơn)."""
    f = a.astype(np.float32) / 255
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    mx, mn = f.max(-1), f.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    hue = np.where(mx == r, 60 * ((g - b) / np.maximum(mx - mn, 1e-6)), 0)
    return (mx == r) & (hue > 28) & (hue < 56) & (sat > 0.58) & (mx > 0.45) & (g > b)


def detect(a, kind):
    """Tìm vùng logo PV theo loại đã soát tay (pv-plan.json). Trả về list (kind, box) với box = (x0, y0, x1, y1)."""
    h, w = a.shape[:2]
    gm = gold_mask(a)
    lab, _ = ndimage.label(ndimage.binary_dilation(gm, iterations=max(2, w // 120)))
    comps = []
    for k, sl in enumerate(ndimage.find_objects(lab), 1):
        ys, xs = sl
        x0, x1, y0, y1 = xs.start, xs.stop, ys.start, ys.stop
        area = int((gm[sl] & (lab[sl] == k)).sum())
        if area >= w * h * 0.0002 and x1 - x0 < 0.45 * w and y1 - y0 < 0.45 * h:
            comps.append((area, x0, y0, x1, y1))
    out = []
    if kind == 'corner':  # logo 3D góc trên trái (và/hoặc trên phải)
        for area, x0, y0, x1, y1 in comps:
            pad = int(0.6 * max(x1 - x0, y1 - y0))
            if x0 < 0.12 * w and y0 < 0.12 * h and x1 < 0.35 * w:
                out.append(('corner', (x0 - pad, y0 - pad, x1 + pad // 2, y1 + pad // 2)))
            elif x1 > 0.88 * w and y0 < 0.12 * h and x0 > 0.65 * w:
                out.append(('corner', (x0 - pad, y0 - pad, x1 + pad, y1 + pad // 2)))
    elif kind == 'center':  # biểu tượng PV ở giữa ảnh ghép
        near = [c for c in comps if abs((c[1] + c[3]) / 2 - w / 2) < 0.25 * w and abs((c[2] + c[4]) / 2 - h / 2) < 0.25 * h]
        if near:
            _, x0, y0, x1, y1 = max(near)
            pad = int(0.35 * max(x1 - x0, y1 - y0))
            out.append(('center', (x0 - pad, y0 - pad, x1 + pad, y1 + pad)))
    elif kind == 'chest':  # "PV PRINT VERSE" trên ngực áo: gộp các mảng vàng cùng hàng với mảng lớn nhất
        mid = [c for c in comps if 0.15 * w < (c[1] + c[3]) / 2 < 0.85 * w and 0.12 * h < (c[2] + c[4]) / 2 < 0.8 * h]
        if mid:
            _, x0, y0, x1, y1 = max(mid)
            bh = y1 - y0
            for _, a0, b0, a1, b1 in mid:
                if abs((b0 + b1) / 2 - (y0 + y1) / 2) < bh and a0 < x1 + 3 * bh and a1 > x0 - 3 * bh:
                    x0, y0, x1, y1 = min(x0, a0), min(y0, b0), max(x1, a1), max(y1, b1)
            bh = y1 - y0
            out.append(('chest', (int(x0 - 0.8 * bh), int(y0 - 1.0 * bh), int(x0 + 5.6 * bh), int(y1 + 0.6 * bh))))
    # gộp các khung chồng nhau (một logo có thể tách thành nhiều mảng vàng) → xử lý một lần
    merged = []
    for kind_, box in out:
        for m in merged:
            mb = m[1]
            if m[0] == kind_ and box[0] < mb[2] and mb[0] < box[2] and box[1] < mb[3] and mb[1] < box[3]:
                m[1] = (min(box[0], mb[0]), min(box[1], mb[1]), max(box[2], mb[2]), max(box[3], mb[3]))
                break
        else:
            merged.append([kind_, box])
    return [tuple(m) for m in merged]


def clamp(box, w, h):
    x0, y0, x1, y1 = box
    return max(0, x0), max(0, y0), min(w, x1), min(h, y1)


def harmonic_fill(region, mask, iters):
    """Lấp vùng mask bằng nội suy điều hoà từ viền (đa tỉ lệ để hội tụ nhanh)."""
    reg = region.copy()
    reg[mask] = reg[~mask].mean(axis=0)  # không để màu logo cũ lọt vào tầng thô
    if mask.shape[0] > 64 and mask.shape[1] > 64:
        small = np.array(Image.fromarray(np.clip(reg, 0, 255).astype(np.uint8)).resize((mask.shape[1] // 4, mask.shape[0] // 4)), np.float32)
        smask = np.array(Image.fromarray(mask.astype(np.uint8) * 255).resize((mask.shape[1] // 4, mask.shape[0] // 4), Image.BOX)) > 0
        small = harmonic_fill(small, smask, iters)
        up = np.array(Image.fromarray(np.clip(small, 0, 255).astype(np.uint8)).resize((mask.shape[1], mask.shape[0]), Image.BILINEAR), np.float32)
        reg[mask] = up[mask]
    for _ in range(iters):
        p = np.pad(reg, ((1, 1), (1, 1), (0, 0)), mode='edge')
        avg = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4
        reg[mask] = avg[mask]
    return reg


def clean_region(a, box, kind, logos):
    h, w = a.shape[:2]
    x0, y0, x1, y1 = clamp(box, w, h)
    ring = max(6, (y1 - y0) // 8)
    X0, Y0, X1, Y1 = clamp((x0 - ring, y0 - ring, x1 + ring, y1 + ring), w, h)
    big = a[Y0:Y1, X0:X1].astype(np.float32)
    inner = np.zeros(big.shape[:2], bool)
    inner[y0 - Y0 : y1 - Y0, x0 - X0 : x1 - X0] = True
    bgpx = big[~inner]
    bg = np.median(bgpx, axis=0)
    dist = np.sqrt(((big - bg) ** 2).sum(-1))
    # vải loang/hạt (heather, acid wash) → nâng ngưỡng theo độ nhiễu của viền
    noise = float(np.sqrt(((bgpx - bg) ** 2).sum(-1)).std())
    thr = min(110, max({"chest": 70, "corner": 25}.get(kind, 45), 3.5 * noise))
    if kind == 'chest':
        mask = (dist > thr) & inner
    else:
        # logo PV 3D = khối vàng kim + khối đen: chỉ lấy đúng các pixel đó (dính với phần vàng), không đụng nền/ảnh khác
        # corner (nền trơn): mọi pixel khác nền; center (ảnh ghép, nền lẫn): chỉ pixel đen khối. Giữ mảng dính phần vàng.
        gm = gold_mask(big.astype(np.uint8)) & inner
        other = (dist > thr) if kind == 'corner' else (big.max(-1) < 75)
        lab, _ = ndimage.label(ndimage.binary_dilation(gm | (other & inner), iterations=2) & inner)
        keep = [k for k in np.unique(lab[gm]) if k] if gm.any() else []
        mask = ndimage.binary_fill_holes(np.isin(lab, keep)) if keep else np.zeros_like(inner)
    mask = ndimage.binary_opening(mask, iterations=1)
    if kind == 'chest':
        # bỏ mảng chạm mép khung (mép áo / nền ngoài áo / dây mũ) — chữ in nằm gọn bên trong
        lab, _ = ndimage.label(mask)
        edge = set(np.unique(np.concatenate([lab[y0 - Y0, :], lab[y1 - Y0 - 1, :], lab[:, x0 - X0], lab[:, x1 - X0 - 1]]))) - {0}
        if edge:
            mask &= ~np.isin(lab, list(edge))
        # chỉ giữ nét chữ: bỏ hạt vải lẻ (quá nhỏ) và mảng cao bất thường (đường may, nếp gấp)
        lab, n = ndimage.label(mask)
        lh_ = (y1 - y0) / 2.6
        for k, sl in enumerate(ndimage.find_objects(lab), 1):
            area = int((lab[sl] == k).sum())
            if area < (lh_ * 0.1) ** 2 or (sl[0].stop - sl[0].start) > 1.1 * lh_:
                mask[sl][lab[sl] == k] = False
    if mask.sum() == 0:
        return None
    mask = ndimage.binary_dilation(mask, iterations=max(3, (y1 - y0) // 14))
    filled = harmonic_fill(big, mask, 200)
    # thêm hạt vải nhẹ để vùng lấp không phẳng lì
    smooth = filled.copy()  # bóng vải mượt (trước khi thêm hạt) — dùng để nhân logo
    # mượn hạt vải thật (thành phần tần số cao) từ dải ngay bên dưới vùng logo
    hp = big - ndimage.gaussian_filter(big, (3, 3, 0))
    ys_, _ = np.nonzero(mask)
    shift = int(ys_.max() - ys_.min()) + 4
    tex = np.roll(hp, -shift, axis=0)
    # không mượn từ chỗ cũng là logo hoặc bị cuộn vòng (np.roll) → tránh in lại viền logo cũ
    bad = np.roll(mask, -shift, axis=0)
    bad[big.shape[0] - shift :] = True
    tex[bad] = 0
    filled[mask] += np.clip(tex[mask], -40, 40)
    ys, xs = np.nonzero(mask)
    info = {'kind': kind, 'box': [int(X0 + xs.min()), int(Y0 + ys.min()), int(X0 + xs.max()), int(Y0 + ys.max())]}
    if kind == 'chest':
        lum = float(0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]) / 255
        logo = logos['dark' if lum < 0.5 else 'light']
        bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        lw = int((bx1 - bx0) * 0.7)
        lh = int(lw * logo.height / logo.width)
        if lh > (by1 - by0) * 1.05:
            lh = int((by1 - by0) * 1.05)
            lw = int(lh * logo.width / logo.height)
        lg = np.array(logo.resize((lw, lh), Image.LANCZOS), np.float32)
        ox = int((bx0 + bx1 - lw) / 2)
        oy = int((by0 + by1 - lh) / 2)
        ox, oy = max(0, ox), max(0, oy)
        lg = lg[: filled.shape[0] - oy, : filled.shape[1] - ox]
        patch = filled[oy : oy + lg.shape[0], ox : ox + lg.shape[1]]
        base = ndimage.gaussian_filter(smooth[oy : oy + lg.shape[0], ox : ox + lg.shape[1]].mean(-1), max(2, lh / 6))
        shade = base[..., None] / max(1.0, float(np.mean(bg)))
        shade = np.clip(shade, 0.6, 1.25) ** 0.6
        alpha = lg[..., 3:4] / 255 * 0.95
        patch[:] = patch * (1 - alpha) + np.clip(lg[..., :3] * shade, 0, 255) * alpha
        info['logo'] = 'dark' if lum < 0.5 else 'light'
    a[Y0:Y1, X0:X1] = np.clip(filled, 0, 255).astype(np.uint8)
    return info


def main():
    rows = [l.split() for l in open(os.path.join(D, 'product-images.txt')) if l.strip()]
    plan = json.load(open(os.path.join(D, 'pv-plan.json'), encoding='utf-8'))
    logos = {k: Image.open(os.path.join(D, 'assets', f'hasa-{k}.png')).convert('RGBA') for k in ('light', 'dark')}
    for k in logos:  # cắt khoảng trống quanh logo
        logos[k] = logos[k].crop(logos[k].getbbox())
    out_dir = os.path.join(D, 'cleaned')
    os.makedirs(out_dir, exist_ok=True)
    report = []
    for i, (img_id, key) in enumerate(rows):
        if (ONLY and i not in ONLY) or i in SKIP:
            continue
        kind = plan.get(img_id, {}).get('kind')
        if kind not in ('chest', 'corner', 'center'):
            continue
        im = Image.open(os.path.join(D, key))
        has_alpha = im.mode in ('RGBA', 'LA', 'P')
        a = np.array(im.convert('RGB'))
        found = detect(a, kind)
        if not found:
            print(i, img_id, kind, 'KHÔNG tìm thấy logo — kiểm tra tay')
            continue
        if A.dry:
            print(i, img_id, [(k, [int(v) for v in b]) for k, b in found])
            continue
        infos = [x for x in (clean_region(a, b, k, logos) for k, b in found) if x]
        if not infos:
            continue
        res = Image.fromarray(a)
        if has_alpha:
            res.putalpha(im.convert('RGBA').getchannel('A'))
        res.save(os.path.join(out_dir, f'{img_id}.png'))
        report.append({'index': i, 'imageId': img_id, 'key': key, 'regions': infos})
        print(i, img_id, [r['kind'] for r in infos])
    if not A.dry:
        with open(os.path.join(out_dir, 'report.json'), 'w', encoding='utf-8') as f:
            json.dump(report, f, indent=2)
        print(f'cleaned {len(report)} ảnh → {out_dir}')


sys.stdout.reconfigure(encoding="utf-8")
main()

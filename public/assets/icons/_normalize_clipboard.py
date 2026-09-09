"""
归一化剪贴板 logo：去白底 + bbox 紧贴 + 长边统一到 180px
用法：
  python _normalize_clipboard.py <源png路径> <目标文件名.png> [cba|nba|euroleague]
"""
import sys
from PIL import Image
import numpy as np
TARGET = 180

def main():
    if len(sys.argv) < 3:
        print("用法: python _normalize_clipboard.py <源png> <目标名> [cba|nba|euroleague]")
        sys.exit(1)
    src, dst = sys.argv[1], sys.argv[2]
    bucket = sys.argv[3] if len(sys.argv) > 3 else "cba"
    out = f"public/assets/icons/teams/{bucket}/{dst}"
    im = Image.open(src).convert("RGBA")
    arr = np.array(im)
    white = (arr[..., 0] > 235) & (arr[..., 1] > 235) & (arr[..., 2] > 235)
    arr[white, 3] = 0
    mask = arr[..., 3] > 8
    if not mask.any():
        print("全透明或全白，放弃"); return
    rows = np.where(mask.any(axis=1))[0]
    cols = np.where(mask.any(axis=0))[0]
    main = Image.fromarray(arr).crop((cols.min(), rows.min(), cols.max()+1, rows.max()+1))
    mw, mh = main.size
    scale = TARGET / max(mw, mh)
    nw, nh = int(round(mw*scale)), int(round(mh*scale))
    main = main.resize((nw, nh), Image.LANCZOS)
    main.save(out)
    print(f"OK {dst}: {mw}x{mh} -> {nw}x{nh} (alpha) -> {out}")

if __name__ == "__main__":
    main()

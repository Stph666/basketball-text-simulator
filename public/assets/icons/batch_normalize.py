"""
通用批量归一化脚本：去白底 + bbox 紧贴 + 长边归一到 180px。
支持 cba / nba / euroleague / trophies / leagues / players 六个目标子目录。

用法：
  python batch_normalize.py <源目录> <目标子目录> [white_threshold]
  python batch_normalize.py D:/Users/Desktop/LOGO/cba cba
  python batch_normalize.py D:/Users/Desktop/LOGO/nba nba
  python batch_normalize.py D:/Users/Desktop/LOGO/trophies trophies
"""
import os
import sys
from pathlib import Path
from PIL import Image
import numpy as np

TARGET = 180
# 目标子目录 → public/assets/icons/ 下的子路径
BUCKET_PATH = {
    'cba':        'teams/cba',
    'nba':        'teams/nba',
    'euroleague': 'teams/euroleague',
    'trophies':   'trophies',
    'leagues':    'leagues',
    'players':    'players',
}

def normalize_one(src: Path, out: Path, white_thr: int = 235) -> tuple[int, int] | None:
    im = Image.open(src).convert('RGBA')
    arr = np.array(im)
    # 白底 → 透明
    white = (arr[..., 0] > white_thr) & (arr[..., 1] > white_thr) & (arr[..., 2] > white_thr)
    arr[white, 3] = 0
    mask = arr[..., 3] > 8
    if not mask.any():
        print(f"  SKIP {src.name}: 全透明/全白")
        return None
    rows = np.where(mask.any(axis=1))[0]
    cols = np.where(mask.any(axis=0))[0]
    main = Image.fromarray(arr).crop((cols.min(), rows.min(), cols.max() + 1, rows.max() + 1))
    mw, mh = main.size
    scale = TARGET / max(mw, mh)
    nw, nh = int(round(mw * scale)), int(round(mh * scale))
    main = main.resize((nw, nh), Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    main.save(out)
    print(f"  OK  {src.name} -> {out.relative_to(Path.cwd())}  ({mw}x{mh} -> {nw}x{nh})")
    return (mw, mh)

def main():
    if len(sys.argv) < 3:
        print("用法: python batch_normalize.py <源目录> <目标子目录> [white_threshold]")
        print("目标子目录可选: cba / nba / euroleague / trophies / leagues / players")
        sys.exit(1)
    src_dir = Path(sys.argv[1])
    bucket = sys.argv[2]
    white_thr = int(sys.argv[3]) if len(sys.argv) > 3 else 235
    if bucket not in BUCKET_PATH:
        print(f"未知目标子目录: {bucket}，可选: {list(BUCKET_PATH.keys())}")
        sys.exit(1)
    if not src_dir.is_dir():
        print(f"源目录不存在: {src_dir}")
        sys.exit(1)
    out_root = Path.cwd() / 'public' / 'assets' / 'icons' / BUCKET_PATH[bucket]
    pngs = sorted(src_dir.glob('*.png'))
    if not pngs:
        print(f"源目录无 PNG: {src_dir}")
        sys.exit(1)
    print(f"源目录: {src_dir}  →  目标: {out_root}  (共 {len(pngs)} 张, 白底阈值 >{white_thr})")
    ok, skip = 0, 0
    for p in pngs:
        r = normalize_one(p, out_root / p.name, white_thr)
        if r: ok += 1
        else: skip += 1
    print(f"\n完成: {ok} 成功, {skip} 跳过")

if __name__ == '__main__':
    main()

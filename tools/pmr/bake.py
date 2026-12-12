"""Build each independent 6 x 6 pose sheet, keeping WebKit dimensions under 4096."""

import sys
from pathlib import Path

from PIL import Image
from render import build, frame, scenes

dest = Path(__file__).resolve().parents[2] / "public" / "pmr"
dest.mkdir(exist_ok=True, parents=True)
for key in sys.argv[1:] or scenes:
    model = build(key)
    w, h = 560, 392
    sheet = Image.new("RGBA", (w * 6, h * 6))
    for i in range(36):
        im = frame(key, model, i / 35, w, h, ss=2)
        sheet.paste(im, (i % 6 * w, i // 6 * h))
    path = dest / (key + ".webp")
    sheet.save(path, quality=83, method=4)
    print(key, path.stat().st_size, flush=True)
    assert path.stat().st_size < 2 * 1024**2

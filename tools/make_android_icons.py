"""بيولّد أيقونات تطبيق الأندرويد من android-app/icon-source.png (بيشتغل جوه GitHub Actions)."""
import os, sys
from PIL import Image, ImageDraw
res = sys.argv[1]                      # android-app/android/app/src/main/res
src = Image.open("android-app/icon-source.png").convert("RGBA")
dens = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

def make_stat(src, px, mode):
    """أيقونة الإشعارات الصغيرة بتتعمل من لوجو التطبيق نفسه (أبيض على شفاف) بدل الأفعى القديمة"""
    im = src.resize((px, px), Image.LANCZOS); pix = im.load()
    out = Image.new("RGBA", (px, px), (0, 0, 0, 0)); po = out.load(); c = px / 2
    for y in range(px):
        for x in range(px):
            r, g, b, a = pix[x, y]
            if a < 40 or ((x - c) ** 2 + (y - c) ** 2) ** .5 > c - 1: continue
            lum = (r * 299 + g * 587 + b * 114) / 1000
            if mode == "cust":      # لوجو فاتح: الحبر (أحمر/كحلي) بيتفرّغ والخلفية البيضا بتفضل
                po[x, y] = (255, 255, 255, 0 if (lum < 190 or (r - g) > 70) else 255)
            else:                   # لوجو غامق: العناصر الفاتحة/الملوّنة هي الي بتظهر
                po[x, y] = (255, 255, 255, 255 if (lum > 95 or (max(r, g, b) - min(r, g, b)) > 110) else 0)
    if mode == "cust":
        ring = Image.new("L", (px, px), 0); dr = ImageDraw.Draw(ring)
        dr.ellipse((0, 0, px - 1, px - 1), fill=255); dr.ellipse((px * .06, px * .06, px * .94, px * .94), fill=0)
        out.alpha_composite(Image.merge("RGBA", (Image.new("L", (px, px), 255),) * 3 + (ring,)))
    return out

def circle(im):
    m = Image.new("L", im.size, 0); ImageDraw.Draw(m).ellipse((0, 0) + im.size, fill=255)
    o = im.copy(); o.putalpha(m); return o

for d, k in dens.items():
    folder = os.path.join(res, f"mipmap-{d}")
    if not os.path.isdir(folder): continue
    legacy = int(48 * k); fg = int(108 * k)
    sq = src.resize((legacy, legacy), Image.LANCZOS)
    sq.save(os.path.join(folder, "ic_launcher.png"))
    circle(sq).save(os.path.join(folder, "ic_launcher_round.png"))
    canvas = Image.new("RGBA", (fg, fg), (0, 0, 0, 0))
    inner = int(fg * 0.667)   # الدايرة بتملا القناع الدائري بالظبط
    t = src.resize((inner, inner), Image.LANCZOS)
    canvas.paste(t, ((fg - inner) // 2, (fg - inner) // 2), t)
    canvas.save(os.path.join(folder, "ic_launcher_foreground.png"))

# خلفية الأيقونة المتكيّفة = شفافة: الأيقونة دايرة كاملة من غير مربع
vals = os.path.join(res, "values"); os.makedirs(vals, exist_ok=True)
with open(os.path.join(vals, "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#00000000</color>\n</resources>\n')
# ===== أيقونة الإشعارات الصغيرة (لازم أبيض على شفاف علشان مايبقاش مربع أسود) + لون الإشعار =====
for d, px in (("mdpi", 24), ("hdpi", 36), ("xhdpi", 48), ("xxhdpi", 72), ("xxxhdpi", 96)):
    dd = os.path.join(res, "drawable-" + d); os.makedirs(dd, exist_ok=True)
    make_stat(src, 4 * px, "cust").resize((px, px), Image.LANCZOS).save(os.path.join(dd, "ic_stat_ouf.png"))
with open(os.path.join(vals, "ouf_notif.xml"), "w", encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ouf_notif">#E30613</color>\n</resources>\n')
print("icons done")

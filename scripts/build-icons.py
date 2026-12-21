"""สร้างไอคอนและภาพตัวละครทั้งหมดจากภาพต้นฉบับใน assets/phi-raw/

รัน:  python scripts/build-icons.py           สร้างใหม่ทั้งหมด (ไอคอน + ตัวละคร + GIF)
      python scripts/build-icons.py --icons   สร้างเฉพาะไอคอน (ไม่แตะภาพตัวละคร)

ภาพตัวละคร: ถ้าสร้างใหม่ ต้องรัน scripts/build-sprite-registration.py ต่อทุกครั้ง
เพราะไฟล์ PNG ถูกเข้ารหัสใหม่ ค่า sha256 ในไฟล์ล็อกพื้นยืนจะไม่ตรง
"""
import os
import sys

from PIL import Image, ImageDraw, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
raw = os.path.join(ROOT, 'assets', 'phi-raw')
icons = os.path.join(ROOT, 'extension', 'icons')
agents = os.path.join(ROOT, 'extension', 'agents')

# มุมมนโปร่งใสแบบ "ตัดขอบ" — ภาพต้นฉบับ ผี 1 บาท เป็นสี่เหลี่ยมเต็มภาพ (ไม่ได้ตัดมุมมา) จึงตัดมุมที่ ~21% ให้ตรงกับไอคอนแอปทั่วไป
RADIUS = 0.211


def rounded(img, size, radius=RADIUS):
    """ย่อภาพเป็นสี่เหลี่ยมจัตุรัสขนาด size แล้วตัดมุมให้โปร่งใส (ขอบเนียนด้วยการวาด 4x)"""
    im = img.convert('RGBA').resize((size, size), Image.LANCZOS)
    ss = 4
    mask = Image.new('L', (size * ss, size * ss), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, size * ss - 1, size * ss - 1], radius=int(size * ss * radius), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def build_icons():
    src = Image.open(os.path.join(raw, 'app-icon.png')).convert('RGBA')
    for s in (16, 24, 32, 48, 64, 128, 256, 512):
        rounded(src, s).save(os.path.join(icons, f'icon-{s}.png'))
    rounded(src, 256).save(os.path.join(icons, 'mangaauto.ico'),
                           sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    rounded(src, 128).save(os.path.join(icons, 'icon-128.ico'),
                           sizes=[(16, 16), (32, 32), (48, 48), (128, 128)])
    # ไอคอนหมวด — ใช้ภาพเดียวกับไอคอนแอป ให้ทุกที่หน้าตาเดียวกัน
    rounded(src, 512).save(os.path.join(icons, 'category-phi.png'))
    rounded(src, 256).save(os.path.join(icons, 'category-phi.ico'),
                           sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    rounded(src, 256).save(os.path.join(icons, 'category-phi-transparent.ico'),
                           sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print('ไอคอน: icon-16..512.png · mangaauto.ico · icon-128.ico · category-phi.png/.ico')


def build_agents():
    os.makedirs(agents, exist_ok=True)
    with Image.open(os.path.join(raw, 'manga-studio.png')) as world:
        world = world.convert('RGB')
        world.thumbnail((1000, 1500), Image.LANCZOS)
        world.save(os.path.join(agents, 'manga-studio.webp'), quality=87, method=6)
    gifdir = os.path.join(agents, 'gif')
    os.makedirs(gifdir, exist_ok=True)
    size = 320
    for a in ('chatgpt', 'flow', 'meta', 'voice', 'edit'):
        with Image.open(os.path.join(raw, f'manga-atlas-{a}.png')) as source:
            sheet = source.convert('RGBA')
        w, h = sheet.size
        frames = []
        atlas = Image.new('RGBA', (size*4, size*3))
        for index in range(12):
            row, col = divmod(index, 4)
            cell = sheet.crop((round(col*w/4), round(row*h/3), round((col+1)*w/4), round((row+1)*h/3)))
            cell.putalpha(cell.getchannel('A').point(lambda alpha: alpha if alpha > 24 else 0))
            if not cell.getchannel('A').getbbox():
                raise ValueError(f'ภาพตัวละคร {a} เฟรม {index + 1} ว่าง')
            fitted = ImageOps.contain(cell, (size, size), Image.LANCZOS)
            frame = Image.new('RGBA', (size, size))
            frame.alpha_composite(fitted, ((size-fitted.width)//2, size-fitted.height))
            frames.append(frame.resize((160, 160), Image.LANCZOS))
            atlas.alpha_composite(frame, (col*size, row*size))
        atlas.save(os.path.join(agents, f'phi-{a}.png'), optimize=True)
        conv = []
        for f in frames:
            p = f.convert('RGBA')
            q = p.convert('P', palette=Image.ADAPTIVE, colors=255)
            mask = p.getchannel('A').point(lambda v: 255 if v < 128 else 0)
            q.paste(255, mask)
            conv.append(q)
        conv[0].save(os.path.join(gifdir, f'phi-{a}.gif'), save_all=True, append_images=conv[1:],
                     duration=[80, 80, 90] * 4, loop=0, transparency=255, disposal=2, optimize=False)
    print('ตัวละคร + GIF: สร้างใหม่แล้ว — อย่าลืมรัน scripts/build-sprite-registration.py')


if __name__ == '__main__':
    build_icons()
    if '--icons' not in sys.argv:
        build_agents()
    print('ok')


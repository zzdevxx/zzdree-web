from PIL import Image, ImageEnhance, ImageOps, ImageDraw

from pathlib import Path
PUBLIC_DIR = Path(__file__).resolve().parent.parent / 'public'
img = Image.open(PUBLIC_DIR / 'avatar_cutout.png').convert('RGBA')
w, h = img.size
pixels = img.load()

# Erase only the stray flag artifact (x > 215 and y < 155)
for y in range(0, 155):
    for x in range(215, w):
        pixels[x, y] = (0, 0, 0, 0)

# Clean lower edge noise outside the body
for x in range(w):
    for y in range(h - 10, h):
        if x < 40 or x > 280:
            pixels[x, y] = (0, 0, 0, 0)

img.save(PUBLIC_DIR / 'avatar_cutout_clean.png')

# Convert RGB channels to high-contrast punchy black and white while keeping transparent alpha
r, g, b, alpha = img.split()
rgb = Image.merge('RGB', (r, g, b))
gray = ImageOps.grayscale(rgb)

contrast = ImageEnhance.Contrast(gray).enhance(1.4)
sharp = ImageEnhance.Sharpness(contrast).enhance(1.3)

bw_cutout = Image.merge('RGBA', (sharp, sharp, sharp, alpha))
bw_cutout.save(PUBLIC_DIR / 'avatar_cutout_bw.png')
print('Created public/avatar_cutout_bw.png')

# Create the Qurifolio Hero Composite:
canvas_w, canvas_h = 560, 560
hero_comp = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
draw = ImageDraw.Draw(hero_comp)

# Qurifolio orange diamond backdrop
cx, cy = canvas_w // 2, (canvas_h // 2) - 15
d_rad = 225
draw.polygon([
    (cx, cy - d_rad),
    (cx + d_rad, cy),
    (cx, cy + d_rad),
    (cx - d_rad, cy)
], fill=(255, 98, 0, 255))

# Scale bw_cutout to fit nicely
target_h = 470
scale = target_h / float(h)
target_w = int(w * scale)
bw_resized = bw_cutout.resize((target_w, target_h), Image.Resampling.LANCZOS)

paste_x = (canvas_w - target_w) // 2
paste_y = canvas_h - target_h
hero_comp.paste(bw_resized, (paste_x, paste_y), bw_resized)

hero_comp.save(PUBLIC_DIR / 'hero_portrait.png')
print('Created public/hero_portrait.png')

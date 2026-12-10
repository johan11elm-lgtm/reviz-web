# Recadre chaque rendu sur son contenu (marge 5 %) dans un carré 1024 transparent.
import glob, os
from PIL import Image
os.makedirs('masters', exist_ok=True)
for f in glob.glob('sortie/pose-*.png'):
    im = Image.open(f).convert('RGBA'); bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop(bb); cote = 1024 - 2 * 52; k = min(cote / im.width, cote / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); out.paste(im, ((1024 - im.width) // 2, (1024 - im.height) // 2), im)
    out.save('masters/' + os.path.basename(f))

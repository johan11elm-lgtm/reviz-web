"""Réviz en pastille : les calques du Pantin (public/pantin/) refaits d'après le logo.

Le visage vient de visage.json (le logo public/logo/pastille.png vectorisé : nuage, pli, sourcils,
yeux, pupilles, reflets, en unités du logo 384 px). On le pose dans le repère des calques (px HD,
2508) : les pupilles prennent l'écartement des iris de l'ancien pantin (même échelle K pour le
moteur), le visage descend de DESCENTE px pour que le corps recouvre le haut des jambes.

Bras, mains, jambes et pieds : les images de l'argile, repeintes à plat (crème, plis et contour
orange), lues dans le commit ORIGINE pour que le script se relance sans repeindre deux fois.
Pas de bouche : toutes les bouches sont vides (choix de Johan, 10/12).

    python3 assets-src/pastille/construire.py
"""
import io, json, re, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

RACINE = Path(__file__).resolve().parents[2]
PANTIN = RACINE / 'public/pantin'
ORIGINE = '63b267d'  # dernier commit avec le pantin en argile
V = json.loads((Path(__file__).parent / 'visage.json').read_text())

CREME, ORANGE, BRUN, PLI = '#FDE0B9', '#FA5C1A', '#481E0F', '#FB6235'
CREME_RGB, ORANGE_RGB = (253, 224, 185), (250, 92, 26)
import os
DESCENTE = 195      # px HD
# Membres : couleur à plat et couleur des plis (VARIANTE=creme|brun|orange pour comparer).
MEMBRES = {'creme': ('#FDE0B9', '#EDB98A'), 'brun': ('#481E0F', '#6E3A24'), 'orange': ('#FA5C1A', '#C8440F')}[os.environ.get('VARIANTE', 'creme')]
OMBRE_CORPS = '#F6CB98'  # ombre plate dans le bas du nuage
hexrgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
DECALE_BRAS = 110   # px HD : les épaules rentrent sous le nuage, plus étroit que l'ancien corps
# La tête du logo est plus grosse que l'ancien corps : bras plus longs et plus épais, mains plus grandes.
ALLONGE, EPAIS, MAIN = 1.3, 1.45, 1.6
T = 2508

def git_bytes(chemin):
    return subprocess.run(['git', 'show', f'{ORIGINE}:{chemin}'], cwd=RACINE, capture_output=True, check=True).stdout

def git_json(chemin):
    return json.loads(git_bytes(chemin))

ANCIEN = git_json('public/pantin/pantin3d.json')
iris_g = [ANCIEN['yeux']['g']['x'] + ANCIEN['yeux']['g']['iris']['centre'][0]]
iris_d = [ANCIEN['yeux']['d']['x'] + ANCIEN['yeux']['d']['iris']['centre'][0]]
PUP = [e['pup'] for e in V['yeux']]          # [g, d] dans le logo
S = (iris_d[0] - iris_g[0]) / (PUP[1][0] - PUP[0][0])
Y0 = (ANCIEN['yeux']['g']['y'] + ANCIEN['yeux']['g']['iris']['centre'][1]
      + ANCIEN['yeux']['d']['y'] + ANCIEN['yeux']['d']['iris']['centre'][1]) / 2 + DESCENTE
TX, TY = iris_g[0] - PUP[0][0] * S, Y0 - PUP[0][1] * S
hd = lambda x, y: (TX + x * S, TY + y * S)
MAT = f'matrix({S:.5f} 0 0 {S:.5f} {TX:.3f} {TY:.3f})'

def points(d):
    n = [float(v) for v in re.findall(r'-?\d+\.?\d*', d)]
    return list(zip(n[0::2], n[1::2]))

def rendre_svg(svg, sortie, w, h):
    png = subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h)], input=svg.encode(), capture_output=True, check=True).stdout
    Image.open(io.BytesIO(png)).convert('RGBA').save(sortie, 'WEBP', quality=92, method=6)

def svg(contenu, vb, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"><defs>{defs}</defs>{contenu}</svg>'

# ---------- Corps : nuage crème cerné d'orange, le pli, les trous des yeux ----------
trous = ''.join(f'<path d="{e["oeil"]}" fill="#000"/>' for e in V['yeux'])
def nuage_lisse(d, sigma=1.6, zoom=6):
    """Le contour tracé du logo tremble un peu : on le redessine en courbes douces."""
    import cv2
    png = subprocess.run(['rsvg-convert', '-w', str(384 * zoom), '-h', str(384 * zoom)],
                         input=svg(f'<path d="{d}" fill="#000"/>', '0 0 384 384').encode(), capture_output=True, check=True).stdout
    m = (np.array(Image.open(io.BytesIO(png)).convert('RGBA'))[..., 3] > 127).astype(np.uint8)
    c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0, :].astype(float) / zoom
    c = np.stack([ndimage.gaussian_filter1d(c[:, k], sigma * zoom, mode='wrap') for k in (0, 1)], 1)[::zoom]
    n = len(c); out = f'M{c[0][0]:.2f} {c[0][1]:.2f}'
    for i in range(n):
        p0, p1, p2, p3 = c[i - 1], c[i], c[(i + 1) % n], c[(i + 2) % n]
        a1, a2 = p1 + (p2 - p0) / 6, p2 - (p3 - p1) / 6
        out += f'C{a1[0]:.2f} {a1[1]:.2f} {a2[0]:.2f} {a2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}'
    return out + 'Z'
NUAGE = nuage_lisse(V['nuage'])
corps = svg(f'''<g mask="url(#m)"><g transform="{MAT}">
  <clipPath id="n"><path d="{NUAGE}"/></clipPath>
  <path d="{NUAGE}" fill="{CREME}"/>
  <g clip-path="url(#n)"><path d="{NUAGE}" fill="{OMBRE_CORPS}" transform="translate(4 9)"/><path d="{NUAGE}" fill="{CREME}" transform="translate(-5 -7)"/></g>
  <path d="{V['pli']}" fill="none" stroke="{PLI}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g></g>''',
  f'0 0 {T} {T}', f'<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="{T}" height="{T}"><rect width="{T}" height="{T}" fill="#fff"/><g transform="{MAT}">{trous}</g></mask>')
rendre_svg(corps, PANTIN / 'corps.webp', T // 2, T // 2)
# Sourcils au repos : le logo les fronce (déterminé) ; le moteur, lui, part de sourcils neutres et
# les fronce lui-même. On les redresse de REDRESSE degrés autour de leur centre.
REDRESSE = 20
def sourcil(i, d):
    cx, cy = np.array(points(d)).mean(0)
    return f'<path d="{d}" fill="{BRUN}" transform="rotate({-REDRESSE if i == 0 else REDRESSE} {cx:.1f} {cy:.1f})"/>'
rendre_svg(svg(f'<g transform="{MAT}">' + ''.join(sourcil(i, d) for i, d in enumerate(V['sourcils'])) + '</g>', f'0 0 {T} {T}'),
           PANTIN / 'sourcils.webp', T // 2, T // 2)
vide = Image.new('RGBA', (T // 2, T // 2), (0, 0, 0, 0))
for f in ['sous-sourcils'] + [p.stem for p in PANTIN.glob('bouche-*.webp')]:
    vide.save(PANTIN / f'{f}.webp', 'WEBP', lossless=True)

# ---------- Yeux : globe, iris, paupières, yeux spéciaux, dans le cadre de chaque œil ----------
W, H = 900, 740
nouveau = json.loads(json.dumps(ANCIEN))
for i, cote in enumerate(['g', 'd']):
    e = V['yeux'][i]
    px, py, pr = e['pup']; hx, hy, hr = e['ref']
    cx, cy = hd(px, py)
    ox, oy = round(cx - W / 2), round(cy - H / 2)
    mat = f'matrix({S:.5f} 0 0 {S:.5f} {TX - ox:.3f} {TY - oy:.3f})'
    dossier = PANTIN / ANCIEN['yeux'][cote]['dossier']
    pts = np.array(points(e['oeil']))
    gx0, gy0 = pts.min(0); gx1, gy1 = pts.max(0)
    cadre = lambda c, defs='': svg(f'<g transform="{mat}">{c}</g>', f'0 0 {W} {H}', defs)
    rendre_svg(cadre(f'<path d="{e["oeil"]}" fill="#fff" stroke="#fff" stroke-width="2"/>'), dossier / 'globe.webp', W // 2, H // 2)
    rendre_svg(cadre(f'<circle cx="{px}" cy="{py}" r="{pr}" fill="{BRUN}"/><circle cx="{hx}" cy="{hy}" r="{hr}" fill="#fff"/>'), dossier / 'iris.webp', W // 2, H // 2)
    for etape, f in [('p25', .3), ('p50', .5), ('p75', .7), ('p100', 1.0)]:
        if f < 1:
            yb = gy0 + (gy1 - gy0) * f
            lid = f'M{gx0 - 10} {gy0 - 10} H{gx1 + 10} V{yb} Q{(gx0 + gx1) / 2} {yb + 7} {gx0 - 10} {yb} Z'
            trait = f'<path d="M{gx0 - 10} {yb} Q{(gx0 + gx1) / 2} {yb + 7} {gx1 + 10} {yb}" fill="none" stroke="{BRUN}" stroke-width="7"/>'
        else:  # fermé : un trait arrondi vers le bas, aux deux tiers
            yb = gy0 + (gy1 - gy0) * .58
            lid = f'M{gx0 - 10} {gy0 - 10} H{gx1 + 10} V{gy1 + 10} H{gx0 - 10} Z'
            trait = f'<path d="M{gx0 + 6} {yb} Q{(gx0 + gx1) / 2} {yb + 16} {gx1 - 6} {yb}" fill="none" stroke="{BRUN}" stroke-width="9" stroke-linecap="round"/>'
        # La paupière déborde un peu de l'œil (trait crème le long du bord) : sinon le liseré blanc du
        # globe, sous le trou du corps, se voit autour de l'œil fermé.
        clip = f'<clipPath id="l"><path d="{lid}"/></clipPath><clipPath id="o"><path d="{e["oeil"]}"/></clipPath>'
        rendre_svg(cadre(f'<g clip-path="url(#l)"><path d="{e["oeil"]}" fill="{CREME}" stroke="{CREME}" stroke-width="6"/></g>'
                         f'<g clip-path="url(#o)">{trait}</g>', clip), dossier / f'paupiere-{etape}.webp', W // 2, H // 2)
    # Paupières basses : le bas de l'œil remonte en arc (yeux qui sourient), et l'œil rieur fermé.
    hh = gy1 - gy0
    for etape, f in [('b25', .3), ('b40', .45)]:
        yc, ys = gy1 - hh * f, gy1 - hh * f * .3
        bas = f'M{gx0 - 10} {gy1 + 10} V{ys} Q{(gx0 + gx1) / 2} {2 * yc - ys} {gx1 + 10} {ys} V{gy1 + 10} Z'
        rendre_svg(cadre(f'<g clip-path="url(#l)"><path d="{e["oeil"]}" fill="{CREME}" stroke="{CREME}" stroke-width="6"/></g>',
                         f'<clipPath id="l"><path d="{bas}"/></clipPath>'), dossier / f'paupiere-{etape}.webp', W // 2, H // 2)
    yj = gy0 + hh * .62
    rendre_svg(cadre(f'<path d="{e["oeil"]}" fill="{CREME}" stroke="{CREME}" stroke-width="6"/>'
                     f'<path d="M{gx0 + 8} {yj} Q{(gx0 + gx1) / 2} {yj - hh * .62} {gx1 - 8} {yj}" fill="none" stroke="{BRUN}" stroke-width="10" stroke-linecap="round"/>'),
               dossier / 'paupiere-joie.webp', W // 2, H // 2)
    r = pr * 1.05
    etoile = ' '.join(f'{px + (r if k % 2 == 0 else r * .45) * np.sin(k * np.pi / 5):.1f},{py - (r if k % 2 == 0 else r * .45) * np.cos(k * np.pi / 5):.1f}' for k in range(10))
    coeur = f'M{px} {py + r * .85} C{px - r * 1.3} {py - r * .1} {px - r * .75} {py - r * 1.05} {px} {py - r * .35} C{px + r * .75} {py - r * 1.05} {px + r * 1.3} {py - r * .1} {px} {py + r * .85} Z'
    spirale = 'M' + ' L'.join(f'{px + t * r / 12 * np.cos(t):.1f} {py + t * r / 12 * np.sin(t):.1f}' for t in np.linspace(0, 11.5, 80))
    rendre_svg(cadre(f'<polygon points="{etoile}" fill="#FFC83D" stroke="{ORANGE}" stroke-width="4" stroke-linejoin="round"/>'), dossier / 'special-etoiles.webp', W // 2, H // 2)
    rendre_svg(cadre(f'<path d="{coeur}" fill="{ORANGE}"/>'), dossier / 'special-coeurs.webp', W // 2, H // 2)
    rendre_svg(cadre(f'<path d="{spirale}" fill="none" stroke="{BRUN}" stroke-width="5" stroke-linecap="round"/>'), dossier / 'special-spirale.webp', W // 2, H // 2)
    y = nouveau['yeux'][cote]
    y.update(x=ox, y=oy, origine=[ox, oy])
    y['ouverture'] = [[round(TX + a * S - ox, 1), round(TY + b * S - oy, 1)] for a, b in points(e['oeil'])]
    y['globe'] = {'centre': [round(TX + (gx0 + gx1) / 2 * S - ox, 2), round(TY + (gy0 + gy1) / 2 * S - oy, 2)], 'rayon': round((gx1 - gx0) / 2 * S, 2)}
    y['iris'] = {'centre': [round(cx - ox, 2), round(cy - oy, 2)], 'rayon': round(pr * S, 2)}
    y['peau'] = list(CREME_RGB)

sy = np.mean([np.array(points(d))[:, 1].mean() for d in V['sourcils']])
nouveau['sourcils']['y'] = round(TY + sy * S, 1)
nouveau['larmes']['y'] = ANCIEN['larmes']['y'] + DESCENTE
nouveau['paupBas'] = True
nouveau['attaches']['bras-g'][0] += DECALE_BRAS
nouveau['attaches']['bras-d'][0] -= DECALE_BRAS
# Couleurs lues par reviz-rig3d.js (absentes : celles de l'argile).
nouveau['couleurs'] = {'bras': MEMBRES[0], 'jambe': MEMBRES[0], 'lisere': MEMBRES[0], 'ombre': '#D99A62', 'ombreJambe': 0}
(PANTIN / 'pantin3d.json').write_text(json.dumps(nouveau, indent=1, ensure_ascii=False))

# ---------- Bras : les épaules rentrent sous le nuage ----------
ca = git_json('public/pantin/bras/caoutchouc.json')
for cote, sens in [('g', 1), ('d', -1)]:
    for k in ('S', 'W'):
        ca[cote][k][0] += sens * DECALE_BRAS
def grossir_main(m):
    m['taille'] = [round(v * MAIN, 1) for v in m['taille']]
    for k in ('poignet', 'cheville'):
        if k in m:
            m[k] = [round(v * MAIN, 1) for v in m[k]]
def epaissir_tube(t):
    t['taille'][0] = round(t['taille'][0] * EPAIS)
    t['largeur'] = round(t['largeur'] * EPAIS, 2)
for cote in ('g', 'd'):
    S0, W0 = ca[cote]['S'], ca[cote]['W']
    ca[cote]['W'] = [round(S0[k] + (W0[k] - S0[k]) * ALLONGE, 1) for k in (0, 1)]
    epaissir_tube(ca[cote]['tube']); grossir_main(ca[cote]['main'])
for cote, j in ca.get('coucou', {}).items():
    epaissir_tube(j['tube']); grossir_main(j['main'])
(PANTIN / 'bras/caoutchouc.json').write_text(json.dumps(ca, indent=1))
br = git_json('public/pantin/bras/bras.json')
for m in br['pieces'].values():
    grossir_main(m)
(PANTIN / 'bras/bras.json').write_text(json.dumps(br, indent=1))
ja = git_json('public/pantin/jambes/jambes.json')
for cote in ('g', 'd'):
    epaissir_tube(ja[cote]['tube'])
    for k in ('pied', 'pointe'):
        if k in ja[cote]:
            grossir_main(ja[cote][k])
(PANTIN / 'jambes/jambes.json').write_text(json.dumps(ja, indent=1))
for f in sorted((PANTIN / 'bras/grandes').glob('*.json')):
    if f.name == 'index.json':
        continue
    j = git_json(f'public/pantin/bras/grandes/{f.name}')
    epaissir_tube(j['tube']); grossir_main(j['main'])
    if 'axe_hd' in j:
        sens = 1 if '-g.' in f.name else -1
        j['axe_hd'] = [[round(a + sens * DECALE_BRAS, 1), b] for a, b in j['axe_hd']]
    f.write_text(json.dumps(j))

# ---------- Membres repeints à plat ----------
def repeindre(chemin, tube=False):
    """L'image d'argile repeinte à plat : une couleur, les plis (creux de l'argile) d'un ton plus foncé."""
    im = Image.open(io.BytesIO(git_bytes(f'public/pantin/{chemin}'))).convert('RGBA')
    a = np.array(im).astype(float)
    alpha = a[..., 3]
    m = alpha > 110
    lum = a[..., 0] * 0.3 + a[..., 1] * 0.59 + a[..., 2] * 0.11
    out = np.zeros_like(a)
    out[..., :3] = hexrgb(MEMBRES[0])
    out[..., 3] = alpha
    if not tube:
        flou = ndimage.gaussian_filter(lum, max(1.5, max(im.size) / 60))
        pli = m & ndimage.binary_erosion(m, iterations=max(2, round(max(im.size) * 0.03))) & ((flou - lum) > 16)
        out[ndimage.binary_opening(pli, iterations=1), :3] = hexrgb(MEMBRES[1])
    im2 = Image.fromarray(out.clip(0, 255).astype(np.uint8))
    if tube:
        im2 = im2.resize((round(im2.width * EPAIS), im2.height), Image.LANCZOS)
    im2.save(PANTIN / chemin, 'WEBP', quality=92, method=6)

for p in sorted(PANTIN.glob('bras/*.webp')) + sorted(PANTIN.glob('bras/grandes/*.webp')) + sorted(PANTIN.glob('jambes/*.webp')) + [PANTIN / 'jambes.webp']:
    rel = p.relative_to(PANTIN).as_posix()
    repeindre(rel, tube='tube' in p.name)
print('échelle', round(S, 4), 'yeux', [(nouveau['yeux'][c]['x'], nouveau['yeux'][c]['y']) for c in 'gd'], 'sourcils', nouveau['sourcils']['y'])

# Écrit src/utils/pictos.js : chaque dessin recadré pour un même poids visuel.
# Échelle = compromis entre la surface peinte (AIRE) et la plus grande dimension (COTE),
# plafonnée à MAXI pour ne jamais toucher les bords ; centrée sur sa zone peinte.
import json, math
from pathlib import Path
ICONES = json.load(open('icones.json')); CAD = json.load(open('cadrage.json'))
AIRE, COTE, MAXI, POIDS_AIRE = 900, 40, 44, 0.6
def cadre(k):
    c = CAD[k]; grand = max(c['l'], c['h'])
    s = (AIRE / c['aire']) ** (POIDS_AIRE / 2) * (COTE / grand) ** (1 - POIDS_AIRE)
    s = min(s, MAXI / grand)
    cx, cy = c['x'] + c['l'] / 2, c['y'] + c['h'] / 2
    return f'<g transform="translate({24 - cx * s:.2f} {24 - cy * s:.2f}) scale({s:.3f})">'
corps = ''.join(f'  {k}: {json.dumps(cadre(k) + v + "</g>", ensure_ascii=False)},\n' for k, v in ICONES.items())
js = Path('../../../src/utils/pictos.js'); s = js.read_text()
a, b = s.index('export const PICTOS = {'), s.index('};', s.index('export const PICTOS = {'))
s = s[:a] + 'export const PICTOS = {\n' + corps + s[b:]
s = s.replace('// Sources de dessin : assets-src/pastille/pictos/icones.py.', '// Sources de dessin : assets-src/pastille/pictos/ (icones.py → exporter.py → mesurer.mjs → generer.py),\n// qui recadre chaque dessin pour un même poids visuel.')
js.write_text(s)

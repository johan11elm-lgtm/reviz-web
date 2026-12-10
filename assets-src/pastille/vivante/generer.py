# Écrit src/components/pastilleDessin.js : la pastille du logo en pièces vectorielles (geo.json),
# animées par src/components/PastilleVivante.css. Depuis ce dossier : python3 generer.py
import json
g = json.load(open('geo.json'))
EYE = [(128.5, 221.5), (251, 221.5)]; BROW = [(137, 166), (243, 166)]
yeux = ''
for i, (ex, ey) in enumerate(EYE):
    p = g['yeux'][i]; px, py, pr = p['pup']; hx, hy, hr = p['ref']; c = 'GD'[i]
    yeux += (f'<g class="pv-oeil" style="transform-origin:{ex}px {ey}px">'
             f'<path d="{p["oeil"]}" fill="#fff"/>'
             f'<g class="pv-pup" style="transform-origin:{px}px {py}px"><g class="pv-regard">'
             f'<circle cx="{px}" cy="{py}" r="{pr}" fill="#481E0F"/><circle cx="{hx}" cy="{hy}" r="{hr}" fill="#fff"/></g></g>'
             f'<clipPath id="ID-o{i}"><path d="{p["oeil"]}"/></clipPath>'
             f'<g clip-path="url(#ID-o{i})"><g class="pv-paup pv-paup{c}" style="transform-origin:{ex}px {ey}px">'
             f'<rect x="{ex-60}" y="168" width="120" height="104" fill="#FDE0B9"/><path d="M{ex-60} 271 H{ex+60}" stroke="#481E0F" stroke-width="8"/></g></g></g>')
sourcils = ''.join(f'<path class="pv-s{"GD"[i]}" style="transform-origin:{BROW[i][0]}px {BROW[i][1]}px" d="{d}" fill="#481E0F"/>' for i, d in enumerate(g['sourcils']))
svg = (f'<svg viewBox="0 0 384 384" width="100%" height="100%" aria-hidden="true" focusable="false">'
       f'<clipPath id="ID-rond"><circle cx="192" cy="192" r="190"/></clipPath>'
       f'<circle cx="192" cy="192" r="190" fill="#FA5C1A"/>'
       f'<g clip-path="url(#ID-rond)"><g class="pv-corps" style="transform-origin:192px 384px"><g class="pv-saut" style="transform-origin:192px 384px"><g class="pv-respire" style="transform-origin:192px 384px">'
       f'<path d="{g["nuage"]}" fill="#FDE0B9"/>'
       f'<path d="{g["pli"]}" fill="none" stroke="#FB6235" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
       f'{yeux}{sourcils}</g></g></g></g></svg>')
open('../../../src/components/pastilleDessin.js', 'w').write(
    '// Généré par assets-src/pastille/vivante/generer.py (pièces vectorisées du logo). « ID » est remplacé\n'
    '// par un identifiant propre à chaque pastille (clipPath).\n'
    f'export const PASTILLE_SVG = {json.dumps(svg)};\n')

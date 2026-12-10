import sys; sys.path.insert(0,'.')
from icones import I
svg=lambda k,s: f'<svg width="{s}" height="{s}" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">{I[k]}</svg>'
TEINTE={'Maths':'#FEEBE4','Français':'#FDE7EF','Histoire':'#E9EAFD','Géographie':'#E0F4F7','SVT':'#E3F4EB','Physique-chimie':'#E5EFFE','Technologie':'#EEF0F4','Sciences et techno':'#E0F6F3','Anglais':'#FCE5E7','Espagnol':'#FEF6DE','Allemand':'#F1ECEA','Latin':'#F8F2EB','Arts plastiques':'#F5EBFE','Musique':'#FBE9FD','EMC':'#E5F6FE','EPS':'#F0F9E2','Philosophie':'#F2ECFD','NSI':'#E2EFEE','SES':'#FEF3E2'}
MAT=list(TEINTE); SIT=['Quiz','Contrôle','Flashcards','Coach','Trophée','Série','Scan','Lecture']
carte=lambda k: f'<div class="carte">{svg(k,56)}<span>{k}</span></div>'
html=f'''<!doctype html><html><head><style>
@font-face{{font-family:P;src:url(file:///Users/johan/Documents/Mes%20Projets/.worktrees/da-pastille/public/fonts/poppins/poppins-latin-600-normal.woff2)}}
@font-face{{font-family:P;font-weight:800;src:url(file:///Users/johan/Documents/Mes%20Projets/.worktrees/da-pastille/public/fonts/poppins/poppins-latin-800-normal.woff2)}}
body{{margin:0;background:#F5EFEB;font-family:P,Poppins,sans-serif;color:#042A65;padding:36px 44px;width:1400px}}
h2{{font-weight:800;font-size:26px;margin:8px 0 18px}} p.sous{{margin:-10px 0 20px;color:#5B6B8A;font-size:15px}}
.grille{{display:grid;grid-template-columns:repeat(8,1fr);gap:16px;margin-bottom:34px}}
.carte{{background:#FCFAF8;border-radius:18px;box-shadow:0 2px 0 rgba(4,42,101,.05),0 8px 20px -12px rgba(4,42,101,.18);height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-size:15px;font-weight:600;text-align:center}}
.ligne{{display:flex;gap:40px;align-items:flex-start}}
.bloc{{background:#fff;border-radius:22px;padding:22px;width:560px}}
.ronds{{display:flex;gap:14px;flex-wrap:wrap}} .rond{{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;width:76px;text-align:center}}
.rond i{{width:60px;height:60px;border-radius:16px;display:flex;align-items:center;justify-content:center}}
.item{{display:flex;align-items:center;gap:16px;background:#fff;border-radius:16px;padding:12px 14px;margin-bottom:10px;box-shadow:0 6px 16px -12px rgba(4,42,101,.3);font-size:17px}}
.item i{{width:58px;height:58px;border-radius:14px;background:#F4F0FF;display:flex;align-items:center;justify-content:center}} .item b{{margin-left:auto;font-size:18px;opacity:.6}}
.violet{{background:#B9A6FB;border-radius:22px;padding:22px;width:520px}}
</style></head><body>
<h2>Matières</h2><p class="sous">Petits objets illustrés : la teinte de la matière domine, avec encre, orange et crème en accents.</p>
<div class="grille">{''.join(carte(k) for k in MAT)}</div>
<h2>Situations</h2><div class="grille">{''.join(carte(k) for k in SIT)}</div>
<h2>Dans l’app</h2><div class="ligne">
<div class="bloc"><div style="font-weight:800;font-size:19px;margin-bottom:16px">Tes matières</div><div class="ronds">{''.join(f'<div class="rond"><i style="background:{TEINTE[k]}">{svg(k,40)}</i>{k.split("-")[0].split(" ")[0]}</div>' for k in ['Maths','Français','Histoire','Géographie','SVT','Physique-chimie','Anglais','Technologie','EPS','Musique','Arts plastiques','Espagnol'])}</div></div>
<div class="violet"><div style="font-weight:800;font-size:21px;margin-bottom:14px">On révise quoi ce soir ?</div>
<div class="item"><i>{svg('Quiz',40)}</i>Fais un quiz<b>→</b></div>
<div class="item"><i>{svg('Contrôle',40)}</i>Prépare ton contrôle de SVT<b>→</b></div>
<div class="item"><i>{svg('Scan',40)}</i>Scanne ta leçon<b>→</b></div>
<div class="item"><i>{svg('Flashcards',40)}</i>Révise tes flashcards<b>→</b></div></div>
</div></body></html>'''
open('planche.html','w').write(html)

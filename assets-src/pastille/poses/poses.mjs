// Poses fixes de la mascotte (masters 1024 de assets-src/mascot/) rendues par le pantin animé.
// Serveur de dev lancé (npx vite --port 5291), puis depuis ce dossier :
//   node poses.mjs [filtre…] && python3 cadrer.py && cp masters/pose-*.png ../../mascot/ && (cd ../../.. && node scripts/process-mascots.mjs)
import { chromium } from 'playwright';
import { OBJETS } from './objets.mjs';
import { RECETTES } from './recettes.mjs';
const NM = decodeURIComponent(new URL('../../../node_modules/', import.meta.url).pathname);
import { mkdirSync } from 'node:fs'; mkdirSync('sortie', { recursive: true });
const T = Number(process.env.TAILLE || 1500);
const seules = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' });
const rapport = [];
for (const [nom, r] of Object.entries(RECETTES)) {
  if (seules.length && !seules.some(s => nom.includes(s))) continue;
  const p = await b.newPage({ viewport: { width: T, height: T }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log(nom, 'ERR', e.message));
  await p.goto('http://localhost:5291/robots.txt');
  await p.evaluate(([t, vb]) => { document.open(); document.write(`<!doctype html><html><body style="margin:0;background:transparent"><svg id="s" xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${t}" height="${t}" style="overflow:hidden"><g id="arriere"></g><g id="h"></g><g id="devant"></g></svg></body></html>`); document.close(); }, [T, r.vb || '-560 -420 3650 3650']);
  await p.addScriptTag({ path: NM + 'gsap/dist/gsap.min.js' });
  for (const s of ['reviz-d1-pieces.js', 'reviz-rig.js', 'reviz-rig3d.js', 'gestes3d/enlair.js', 'gestes3d/tempe.js', 'gestes3d/menton.js', 'gestes3d/hanche.js', 'gestes3d/reactions.js', 'reviz-anim.js'])
    await p.addScriptTag({ url: '/pantin/moteur/' + s });
  const res = await p.evaluate(async ([r, OBJETS]) => {
    const NS = 'http://www.w3.org/2000/svg', s = document.getElementById('s');
    const rig = await window.RevizD1_3D.creer(document.getElementById('h'), { base: '/pantin/', repereHD: true });
    const a = window.RevizAnim.creer(rig, { gsap: window.gsap });
    a.demarrerVie(); a.expression(r.expr || 'neutre');
    await new Promise(ok => setTimeout(ok, 1400));
    if (r.geste) { const tl = a.geste(r.geste[0]); a.pause(); tl.pause(); tl.progress(r.geste[1]); } else a.pause();
    const FIXE = Object.assign({ clin: 0 }, r.fixe || {});
    const r0 = rig.rendre; rig.rendre = () => { Object.assign(rig.etat, FIXE); r0(); };
    rig.rendre();
    const versScene = (el) => s.getScreenCTM().inverse().multiply(el.getScreenCTM());
    const centre = (c) => { const br = rig.brasEl[c], vis = [...br.main.querySelectorAll(':scope > *')].filter(e => e.tagName !== 'defs' && getComputedStyle(e).display !== 'none' && (e.getAttribute('opacity') ?? '1') !== '0' && e.getBBox().width > 0); const el = vis.length === 1 ? vis[0] : (br.mains[rig.etat['bras' + c.toUpperCase() + 'main']] || br.main), bb = el.getBBox(), q = new DOMPoint(bb.x + bb.width / 2, bb.y + bb.height / 2).matrixTransform(versScene(el)); return [q.x, q.y]; };
    const erreurs = [];
    for (const [c, cible, o = {}] of r.viser || []) {
      const P = 'bras' + c.toUpperCase();
      let t = [cible[0] / rig.K, cible[1] / rig.K], err = 0;
      for (let i = 0; i < 10; i++) {
        Object.assign(FIXE, rig.atteindre(c, t, o.plie ?? 1, 'face', !!o.devant), { [P + 'main']: o.main || 'ouverte', [P + 'devant']: o.devant ? 1 : 0, [P + 'poignet']: o.poignet || 0 });
        rig.rendre();
        const m = centre(c), dx = cible[0] - m[0], dy = cible[1] - m[1]; err = Math.hypot(dx, dy);
        if (err < 6) break;
        t = [t[0] + dx / rig.K, t[1] + dy / rig.K];
      }
      if (err > 40) erreurs.push(`${c} manque de ${Math.round(err)}`);
    }
    rig.rendre();
    document.querySelectorAll('#h .ombre').forEach(e => e.style.display = 'none');
    const corps2d = document.querySelector('#h .corps2d');
    const corpsImg = [...corps2d.querySelectorAll('image')].find(i => /pantin\/corps\.webp$/.test(i.getAttribute('href')));
    let masqueFait = false;
    const conteneur = (dans, c) => {
      if (dans === 'devant') return document.getElementById('devant');
      if (dans === 'arriere') return document.getElementById('arriere');
      if (dans === 'tete') return corps2d;
      if (dans === 'teteDerriere') { const g = document.createElementNS(NS, 'g'); corps2d.insertBefore(g, corps2d.firstChild); return g; }
      if (dans === 'main') { const br = rig.brasEl[c]; br.g.appendChild(br.main); const g = document.createElementNS(NS, 'g'); br.main.insertBefore(g, br.main.firstChild); return g; }
      if (dans === 'mainDevant') { const br = rig.brasEl[c]; br.g.appendChild(br.main); return br.main; }
    };
    const poser = (contenu, dans, c, masque) => {
      const parent = conteneur(dans, c), g = document.createElementNS(NS, 'g'), M = parent.getScreenCTM().inverse().multiply(s.getScreenCTM());
      g.setAttribute('transform', `matrix(${M.a} ${M.b} ${M.c} ${M.d} ${M.e} ${M.f})`); g.setAttribute('class', 'prop');
      g.innerHTML = contenu;
      if (masque) {
        if (!masqueFait) {
          const Mi = corps2d.getScreenCTM().inverse().multiply(corpsImg.getScreenCTM());
          const m = document.createElementNS(NS, 'mask'); m.id = 'mTete'; m.setAttribute('style', 'mask-type:alpha'); m.setAttribute('maskUnits', 'userSpaceOnUse');
          Object.entries({ x: -5000, y: -5000, width: 10000, height: 10000 }).forEach(([k, v]) => m.setAttribute(k, v));
          const cl = corpsImg.cloneNode(); cl.setAttribute('transform', `matrix(${Mi.a} ${Mi.b} ${Mi.c} ${Mi.d} ${Mi.e} ${Mi.f})`); cl.setAttribute('opacity', 1); m.appendChild(cl);
          corps2d.appendChild(m); masqueFait = true;
        }
        const w = document.createElementNS(NS, 'g'); w.setAttribute('mask', 'url(#mTete)'); w.appendChild(g); parent.appendChild(w); return;
      }
      parent.appendChild(g);
    };
    const url = (svg, w, h) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${svg}</svg>`)));
    for (const [nom, x0, y0, larg, o = {}] of r.objets || []) {
      if (nom === 'brut') { poser(x0, y0 || 'tete', null, larg); continue; }
      if (nom === 'pupitre') { // buzzer sous le poing droit, sur une colonne jusqu'au sol
        const m = centre('d'), w = 640, h = w * OBJETS.buzzer.h / OBJETS.buzzer.w, haut = m[1] + 60 + h * 0.55, sol = 2240;
        poser(`<rect x="${m[0] - w * 0.36}" y="${haut}" width="${w * 0.72}" height="${sol - haut}" rx="26" fill="#0B3C85"/><rect x="${m[0] - w * 0.36}" y="${haut + 90}" width="${w * 0.72}" height="44" fill="#FA5C1A"/>
          <image href="${url(OBJETS.buzzer.svg, OBJETS.buzzer.w, OBJETS.buzzer.h)}" x="${m[0] - w / 2}" y="${m[1] + 60 + h * 0.3 - h / 2}" width="${w}" height="${h}"/>`, 'arriere');
        continue;
      }
      const P = OBJETS[nom]; if (!P) { erreurs.push('objet inconnu ' + nom); continue; }
      const h = larg * P.h / P.w, [ax, ay] = o.ancre || [0.5, 0.5];
      let x = x0, y = y0;
      if (o.rel) { const m = centre(o.rel); x += m[0]; y += m[1]; }
      const rot = o.rot || 0;
      const im = `<g transform="translate(${x} ${y}) rotate(${rot}) ${o.miroir ? 'scale(-1 1)' : ''}"><image href="${url(P.svg, P.w, P.h)}" x="${-ax * larg}" y="${-ay * h}" width="${larg}" height="${h}"/></g>`;
      poser(im, o.dans || 'devant', o.rel || o.cote, o.masque);
    }
    await new Promise(ok => setTimeout(ok, 120));
    return { erreurs, mains: { g: centre('g').map(Math.round), d: centre('d').map(Math.round) } };
  }, [r, OBJETS]);
  await p.waitForTimeout(150);
  await p.screenshot({ path: `sortie/${nom}.png`, omitBackground: true });
  rapport.push(`${nom}: ${res.erreurs.join(', ') || 'ok'} mains ${JSON.stringify(res.mains)}`);
  await p.close();
}
await b.close();
console.log(rapport.join('\n'));

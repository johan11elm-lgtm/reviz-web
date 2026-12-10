// Objets à plat, palette du logo. Chaque objet : { w, h, svg } (contenu dans un viewBox w×h).
const O = '#FA5C1A', OF = '#C8440F', OL = '#FF8A57', E = '#042A65', E2 = '#0B3C85', EL = '#2E5BA8', C = '#FDE0B9', C2 = '#F6CB98',
  B = '#481E0F', B2 = '#7A3B1E', W = '#FFFFFF', W2 = '#E3EAF3', J = '#FFC83D', J2 = '#E8A317', V = '#2FA36B', V2 = '#1F7A4D',
  R = '#E63946', R2 = '#B8262F', G = '#AEB8C6', G2 = '#6B7A90', BL = '#7EC8F2';
const T = (txt, x, y, taille, fill, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${taille}" fill="${fill}" ${extra}>${txt}</text>`;
const etoile5 = (cx, cy, r, fill) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); }
  return `<polygon points="${p.join(' ')}" fill="${fill}" stroke="${fill}" stroke-width="${r * 0.12}" stroke-linejoin="round"/>`; };
const eclat = (x, y, r, fill = J) => `<path d="M${x} ${y - r} Q${x + r * .16} ${y - r * .16} ${x + r} ${y} Q${x + r * .16} ${y + r * .16} ${x} ${y + r} Q${x - r * .16} ${y + r * .16} ${x - r} ${y} Q${x - r * .16} ${y - r * .16} ${x} ${y - r}Z" fill="${fill}"/>`;
const note = (x, y, s, fill = O) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="34" ry="26" transform="rotate(-22)" fill="${fill}"/><rect x="22" y="-150" width="16" height="150" fill="${fill}"/><path d="M30 -150 Q80 -120 70 -60 Q60 -100 30 -110Z" fill="${fill}"/></g>`;
const livre = (couv, couv2) => ({ w: 560, h: 420, svg: `<path d="M20 60 Q140 20 280 70 Q420 20 540 60 V390 Q420 350 280 400 Q140 350 20 390 Z" fill="${couv}"/>
    <path d="M45 70 Q150 40 270 85 V375 Q150 335 45 365 Z" fill="${W}"/><path d="M515 70 Q410 40 290 85 V375 Q410 335 515 365 Z" fill="${W}"/>
    ${[0, 1, 2, 3].map(i => `<path d="M85 ${130 + i * 55} Q160 ${112 + i * 55} 235 ${135 + i * 55}" stroke="${C2}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M325 ${135 + i * 55} Q400 ${112 + i * 55} 475 ${130 + i * 55}" stroke="${C2}" stroke-width="16" fill="none" stroke-linecap="round"/>`).join('')}
    <rect x="268" y="75" width="24" height="320" rx="12" fill="${couv2}"/>` });
const drapeau = (bandes) => ({ w: 520, h: 660, svg: `<defs><clipPath id="dr"><path d="M46 40 Q160 0 275 40 T500 40 V330 Q390 290 275 330 T46 330 Z"/></clipPath></defs>
    <rect x="20" y="10" width="26" height="650" rx="13" fill="${B2}"/><circle cx="33" cy="18" r="24" fill="${J}"/>
    <g clip-path="url(#dr)">${bandes}</g>
    <path d="M46 40 Q160 0 275 40 T500 40 V330 Q390 290 275 330 T46 330 Z" fill="#000" opacity="0" />
    <path d="M275 40 Q390 80 500 40 V330 Q390 290 275 330Z" fill="#000" opacity=".08"/>` });
const H = (cs) => cs.map((c, i) => `<rect x="40" y="${i * 340 / cs.length}" width="470" height="${340 / cs.length + 1}" fill="${c}"/>`).join('');
const Vb = (cs) => cs.map((c, i) => `<rect x="${46 + i * 455 / cs.length}" y="0" width="${455 / cs.length + 1}" height="340" fill="${c}"/>`).join('');

export const OBJETS = {
  livre: livre(E, O), livreRouge: livre(R, J),
  telephone: { w: 300, h: 520, svg: `<rect x="10" y="10" width="280" height="500" rx="56" fill="${E}"/><rect x="34" y="62" width="232" height="390" rx="22" fill="${W}"/>
    <rect x="62" y="100" width="176" height="210" rx="14" fill="${C}"/>${[0, 1, 2].map(i => `<rect x="86" y="${130 + i * 50}" width="${128 - i * 30}" height="20" rx="10" fill="${O}"/>`).join('')}
    <rect x="34" y="232" width="232" height="16" fill="${O}"/><circle cx="150" cy="384" r="36" fill="${O}"/><circle cx="150" cy="384" r="18" fill="${W}"/><rect x="115" y="28" width="70" height="14" rx="7" fill="${E2}"/>` },
  buzzer: { w: 640, h: 380, svg: `<ellipse cx="320" cy="320" rx="300" ry="56" fill="${E}"/><rect x="20" y="230" width="600" height="90" fill="${E}"/><ellipse cx="320" cy="230" rx="300" ry="56" fill="${E2}"/>
    <ellipse cx="320" cy="200" rx="200" ry="44" fill="${OF}"/><rect x="120" y="120" width="400" height="80" fill="${OF}"/><ellipse cx="320" cy="120" rx="200" ry="44" fill="${O}"/><ellipse cx="260" cy="108" rx="70" ry="14" fill="${OL}"/>` },
  confettis: { w: 2300, h: 1500, svg: [[180, 300, O, 20], [420, 120, E, -30], [300, 620, J, 40], [2050, 260, E, 25], [1850, 90, O, -20], [2120, 640, J, -35], [650, 40, J, 15], [1650, 40, E, 60], [120, 900, E, -50], [2200, 980, O, 30], [520, 420, O, 70], [1780, 480, O, -60]].map(([x, y, c, r], i) => i % 3 === 2
      ? `<circle cx="${x}" cy="${y}" r="34" fill="${c}"/>` : `<rect x="${x - 50}" y="${y - 22}" width="100" height="44" rx="14" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('') },
  etincelles: { w: 2300, h: 1500, svg: [[160, 380, 70], [2140, 300, 90], [330, 80, 50], [1980, 760, 55], [90, 900, 45], [2240, 1060, 40]].map(([x, y, r]) => eclat(x, y, r)).join('') },
  bulleQ: { w: 420, h: 420, svg: `<circle cx="210" cy="190" r="170" fill="${W}"/><path d="M110 330 L80 410 L190 350 Z" fill="${W}"/>${T('?', 210, 268, 230, O)}` },
  interro: { w: 520, h: 460, svg: `${T('?', 150, 400, 380, O, 'transform="rotate(-12 150 300)"')}${T('?', 390, 300, 280, J2, 'transform="rotate(14 390 220)"')}` },
  bulle: { w: 640, h: 480, svg: `<rect x="20" y="20" width="600" height="340" rx="170" fill="${W}"/><path d="M150 330 L90 460 L280 350Z" fill="${W}"/>${T('Hello!', 320, 232, 130, E)}` },
  toque: { w: 900, h: 560, svg: `<path d="M210 250 V420 Q450 520 690 420 V250 Z" fill="${E2}"/><polygon points="450,40 880,190 450,340 20,190" fill="${E}"/>
    <polygon points="450,190 880,190 450,340" fill="#000" opacity=".12"/><path d="M450 190 L770 250 V420" stroke="${O}" stroke-width="18" fill="none" stroke-linecap="round"/>
    <rect x="744" y="410" width="52" height="120" rx="14" fill="${O}"/><circle cx="450" cy="190" r="24" fill="${O}"/>` },
  diplome: { w: 600, h: 220, svg: `<rect x="50" y="50" width="500" height="120" rx="60" fill="${W}"/><ellipse cx="70" cy="110" rx="34" ry="60" fill="${W2}"/><ellipse cx="70" cy="110" rx="14" ry="30" fill="${C2}"/>
    <rect x="270" y="44" width="60" height="132" fill="${O}"/><path d="M280 170 L250 215 L290 200Z M320 170 L350 215 L310 200Z" fill="${OF}"/>` },
  flamme: { w: 420, h: 600, svg: `<path d="M210 590 C60 590 10 470 40 360 C60 290 110 260 120 180 C170 240 170 300 170 300 C190 200 230 110 300 20 C320 140 400 230 400 380 C400 500 330 590 210 590Z" fill="${O}"/>
    <path d="M210 560 C130 560 100 490 120 420 C140 370 170 350 180 300 C220 350 230 400 240 380 C260 350 270 330 280 300 C320 370 330 420 320 470 C310 530 270 560 210 560Z" fill="${J}"/>` },
  loupe: { w: 440, h: 760, svg: `<rect x="185" y="400" width="70" height="340" rx="35" fill="${B}"/><rect x="172" y="380" width="96" height="76" rx="18" fill="${E2}"/>
    <circle cx="220" cy="220" r="200" fill="${E}"/><circle cx="220" cy="220" r="160" fill="#DDEFFB" opacity=".45"/>
    <path d="M110 180 A120 120 0 0 1 190 100" stroke="${W}" stroke-width="26" fill="none" stroke-linecap="round" opacity=".9"/>` },
  carte: { w: 380, h: 480, svg: `<rect x="10" y="10" width="360" height="460" rx="34" fill="${W}"/>${etoile5(190, 200, 110, O)}<rect x="90" y="360" width="200" height="22" rx="11" fill="${C2}"/><rect x="120" y="400" width="140" height="22" rx="11" fill="${C2}"/>` },
  bonnetNuit: { w: 1000, h: 760, svg: `<path d="M120 580 Q170 200 520 120 Q800 70 900 280 Q930 370 880 430 Q830 300 690 320 Q800 450 880 580 Z" fill="${E}"/>
    <path d="M520 120 Q800 70 900 280 Q930 370 880 430 Q830 300 690 320 Q620 220 520 120Z" fill="#000" opacity=".12"/>
    ${[[380, 330], [560, 250], [470, 470], [700, 420]].map(([x, y]) => etoile5(x, y, 26, J)).join('')}
    <path d="M70 560 Q500 470 930 560 L940 690 Q500 600 60 690 Z" fill="${W}"/><circle cx="880" cy="450" r="78" fill="${W}"/>` },
  pileLivres: { w: 760, h: 480, svg: `<rect x="40" y="330" width="680" height="130" rx="22" fill="${V}"/><rect x="60" y="352" width="620" height="22" fill="${W}" opacity=".9"/>
    <rect x="90" y="200" width="620" height="130" rx="22" fill="${O}"/><rect x="110" y="222" width="560" height="22" fill="${W}" opacity=".9"/>
    <rect x="20" y="70" width="660" height="130" rx="22" fill="${E}"/><rect x="40" y="92" width="600" height="22" fill="${W}" opacity=".9"/>
    <rect x="90" y="140" width="80" height="40" rx="8" fill="${J}"/><rect x="560" y="270" width="80" height="40" rx="8" fill="${J}"/><rect x="140" y="400" width="80" height="40" rx="8" fill="${J}"/>` },
  zzz: { w: 460, h: 420, svg: `${T('z', 90, 400, 150, E)}${T('z', 230, 270, 200, E)}${T('Z', 380, 170, 230, E)}` },
  crayon: { w: 620, h: 110, svg: `<rect x="90" y="15" width="440" height="80" fill="${O}"/><rect x="90" y="42" width="440" height="26" fill="${OF}" opacity=".5"/>
    <polygon points="90,15 90,95 10,55" fill="${C}"/><polygon points="10,55 38,41 38,69" fill="${B}"/><rect x="530" y="15" width="30" height="80" fill="${G}"/><rect x="560" y="15" width="50" height="80" rx="12" fill="${E}"/>` },
  carnet: { w: 440, h: 540, svg: `<rect x="20" y="40" width="400" height="480" rx="26" fill="${E}"/><rect x="42" y="64" width="356" height="434" rx="16" fill="${W}"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="80" y="${150 + i * 64}" width="${i === 4 ? 140 : 280}" height="16" rx="8" fill="${i < 3 ? O : C2}"/>`).join('')}
    ${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${80 + i * 56}" y="20" width="22" height="70" rx="11" fill="${G2}"/>`).join('')}` },
  trophee: { w: 520, h: 660, svg: `<path d="M120 150 Q20 150 30 240 Q40 320 150 320" stroke="${J2}" stroke-width="36" fill="none"/><path d="M400 150 Q500 150 490 240 Q480 320 370 320" stroke="${J2}" stroke-width="36" fill="none"/>
    <path d="M110 70 H410 Q410 330 260 370 Q110 330 110 70Z" fill="${J}"/><path d="M260 70 H410 Q410 330 260 370Z" fill="${J2}" opacity=".6"/>
    <rect x="228" y="360" width="64" height="110" fill="${J2}"/><rect x="150" y="460" width="220" height="60" rx="14" fill="${E2}"/><rect x="110" y="510" width="300" height="110" rx="18" fill="${E}"/>
    ${etoile5(255, 190, 60, W)}` },
  goutte: { w: 140, h: 200, svg: `<path d="M70 10 C110 80 130 110 130 140 A60 60 0 0 1 10 140 C10 110 30 80 70 10Z" fill="${BL}"/><ellipse cx="48" cy="140" rx="14" ry="24" fill="${W}" opacity=".8"/>` },
  equerre: { w: 620, h: 520, svg: `<path fill-rule="evenodd" d="M40 480 V40 L580 480 Z M130 400 V250 L310 400 Z" fill="${J}"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${70 + i * 60}" y="440" width="12" height="${i % 2 ? 30 : 44}" fill="${J2}"/>`).join('')}` },
  compas: { w: 300, h: 660, svg: `<polygon points="128,90 152,90 62,610 40,600" fill="${G2}"/><polygon points="148,90 172,90 262,600 240,610" fill="${G}"/><polygon points="240,610 262,600 268,650" fill="${O}"/>
    <circle cx="150" cy="80" r="44" fill="${O}"/><rect x="138" y="10" width="24" height="40" rx="10" fill="${OF}"/>` },
  pi: { w: 300, h: 300, svg: T('π', 150, 250, 300, O) },
  casqueColonial: { w: 1000, h: 560, svg: `<ellipse cx="500" cy="455" rx="490" ry="92" fill="#C99A5B"/><path d="M150 440 Q150 60 500 50 Q850 60 850 440 Z" fill="#E6BF80"/>
    <path d="M500 50 Q850 60 850 440 H600 Q640 200 500 50Z" fill="#000" opacity=".08"/><path d="M152 350 Q500 320 848 350 L850 430 Q500 400 150 430Z" fill="${B2}"/><circle cx="500" cy="58" r="32" fill="#C99A5B"/>` },
  carteMonde: { w: 760, h: 520, svg: `<polygon points="20,60 260,20 260,480 20,500" fill="#5DADE2"/><polygon points="260,20 500,60 500,500 260,480" fill="#4A9BD1"/><polygon points="500,60 740,20 740,480 500,500" fill="#5DADE2"/>
    <path d="M80 140 Q160 90 230 150 Q250 250 170 300 Q90 280 80 140Z M300 120 Q420 80 470 160 Q430 230 360 220 Q300 190 300 120Z M330 280 Q420 260 450 360 Q400 440 340 400Z M560 150 Q680 110 710 220 Q650 300 580 260Z" fill="${V}"/>
    <path d="M150 220 Q300 330 400 320 T640 200" stroke="${O}" stroke-width="16" stroke-dasharray="30 22" fill="none" stroke-linecap="round"/>${etoile5(640, 200, 34, R)}` },
  ampoule: { w: 360, h: 520, svg: `${[[-60, 60], [-20, 10], [30, 10], [70, 60]].map(([dx, dy], i) => `<rect x="170" y="0" width="22" height="70" rx="11" fill="${J}" transform="rotate(${-60 + i * 40} 180 190) translate(0 -${30 + dy * 0})"/>`).join('')}
    <circle cx="180" cy="200" r="120" fill="${J}"/><path d="M120 280 H240 V340 H120Z" fill="${J}"/><circle cx="145" cy="170" r="30" fill="${W}" opacity=".7"/>
    <rect x="115" y="340" width="130" height="34" rx="10" fill="${G}"/><rect x="115" y="380" width="130" height="34" rx="10" fill="${G2}"/><rect x="140" y="418" width="80" height="34" rx="14" fill="${G}"/>` },
  plante: { w: 360, h: 540, svg: `<path d="M180 320 Q170 200 180 120" stroke="${V2}" stroke-width="18" fill="none"/>
    <ellipse cx="110" cy="200" rx="90" ry="46" transform="rotate(-30 110 200)" fill="${V}"/><ellipse cx="250" cy="170" rx="90" ry="46" transform="rotate(30 250 170)" fill="${V2}"/><ellipse cx="185" cy="80" rx="46" ry="80" fill="${V}"/>
    <polygon points="80,320 280,320 255,520 105,520" fill="${O}"/><rect x="60" y="296" width="240" height="56" rx="14" fill="${OF}"/>` },
  engrenage: { w: 320, h: 320, svg: `${Array.from({ length: 8 }, (_, i) => `<rect x="135" y="0" width="50" height="80" rx="12" fill="${J2}" transform="rotate(${i * 45} 160 160)"/>`).join('')}<circle cx="160" cy="160" r="110" fill="${J2}"/><circle cx="160" cy="160" r="44" fill="${W}"/>` },
  drapeauFR: drapeau(Vb(['#1F4FB5', W, '#EF4135'])), drapeauES: drapeau(H(['#C8102E', '#FFC400', '#FFC400', '#C8102E'])), drapeauDE: drapeau(H(['#1B1B1B', '#DD0000', '#FFCE00'])),
  drapeauUK: drapeau(`<rect x="40" y="0" width="470" height="340" fill="#012169"/><path d="M46 20 L500 330 M500 20 L46 330" stroke="${W}" stroke-width="56"/><path d="M46 20 L500 330 M500 20 L46 330" stroke="#C8102E" stroke-width="18"/>
    <path d="M273 0 V340 M40 175 H510" stroke="${W}" stroke-width="90"/><path d="M273 0 V340 M40 175 H510" stroke="#C8102E" stroke-width="52"/>`),
  balance: { w: 560, h: 520, svg: `<rect x="268" y="70" width="24" height="360" fill="${J2}"/><path d="M180 470 Q280 400 380 470Z" fill="${J2}"/><rect x="160" y="465" width="240" height="40" rx="12" fill="${J2}"/>
    <rect x="60" y="90" width="440" height="22" rx="11" fill="${J}"/><circle cx="280" cy="70" r="30" fill="${J}"/>
    <path d="M80 105 L30 290 M80 105 L130 290 M480 105 L430 290 M480 105 L530 290" stroke="${J2}" stroke-width="8"/>
    <path d="M10 290 H150 Q140 350 80 350 Q20 350 10 290Z M410 290 H550 Q540 350 480 350 Q420 350 410 290Z" fill="${J}"/>` },
  guitare: { w: 340, h: 880, svg: `<rect x="150" y="60" width="40" height="420" fill="${B2}"/><rect x="132" y="6" width="76" height="100" rx="16" fill="${B}"/>
    ${[0, 1, 2].map(i => `<circle cx="${i % 2 ? 222 : 118}" cy="${30 + i * 30}" r="12" fill="${G}"/>`).join('')}
    <circle cx="170" cy="460" r="112" fill="${O}"/><circle cx="170" cy="660" r="150" fill="${O}"/><path d="M170 360 A112 112 0 0 1 282 460 Q300 560 320 660 A150 150 0 0 1 170 810Z" fill="${OF}" opacity=".45"/>
    <circle cx="170" cy="545" r="48" fill="${B}"/><rect x="120" y="680" width="100" height="26" rx="8" fill="${B}"/>
    ${[-12, -4, 4, 12].map(d => `<path d="M${170 + d} 80 V690" stroke="${W}" stroke-width="4" opacity=".8"/>`).join('')}${[130, 200, 270, 340, 410].map(y => `<rect x="150" y="${y}" width="40" height="6" fill="${C2}"/>`).join('')}` },
  bretzel: { w: 520, h: 480, svg: `<path d="M130 420 L330 170 Q380 90 300 70 Q230 60 240 170 Q250 260 380 420 M390 420 L190 170 Q140 90 220 70 Q290 60 280 170 Q270 260 140 420" stroke="#C26A23" stroke-width="64" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -10) scale(1 1)"/>
    <path d="M60 300 Q20 150 140 90 M460 300 Q500 150 380 90" stroke="#C26A23" stroke-width="64" fill="none" stroke-linecap="round"/>
    ${[[110, 200], [170, 120], [330, 110], [420, 220], [260, 300], [200, 380], [330, 370]].map(([x, y]) => `<rect x="${x}" y="${y}" width="16" height="10" rx="4" fill="${W}"/>`).join('')}` },
  laurier: { w: 1300, h: 460, svg: Array.from({ length: 16 }, (_, i) => { const cote = i < 8 ? -1 : 1, k = i % 8, a = (200 - k * 16) * Math.PI / 180;
      const x = 650 + cote * Math.cos(a) * -560, y = 430 - Math.sin(a) * 380 * 0.9 - 40; const rot = cote * (k * 14 - 40);
      return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="70" ry="34" transform="rotate(${rot} ${x.toFixed(0)} ${y.toFixed(0)})" fill="${k % 2 ? J2 : J}"/>`; }).join('') },
  colonne: { w: 320, h: 760, svg: `<rect x="10" y="20" width="300" height="70" rx="20" fill="${W2}"/><rect x="40" y="86" width="240" height="30" fill="${W2}"/><rect x="60" y="110" width="200" height="560" fill="${W}"/>
    ${[95, 135, 175, 215].map(x => `<rect x="${x}" y="120" width="14" height="540" rx="7" fill="${W2}"/>`).join('')}<rect x="30" y="660" width="260" height="40" fill="${W2}"/><rect x="10" y="700" width="300" height="50" rx="12" fill="${G}"/>` },
  tablette: { w: 460, h: 560, svg: `<rect x="10" y="10" width="440" height="540" rx="36" fill="${B2}"/><rect x="50" y="50" width="360" height="460" rx="18" fill="#D9A441"/>
    ${[0, 1, 2, 3].map(i => `<path d="M90 ${130 + i * 90} Q160 ${110 + i * 90} 230 ${130 + i * 90} T370 ${125 + i * 90}" stroke="${B2}" stroke-width="12" fill="none" stroke-linecap="round" opacity=".7"/>`).join('')}` },
  notes: { w: 2300, h: 1300, svg: `${note(230, 420, 1.9)}${note(420, 180, 1.4, J2)}${note(2050, 300, 1.8)}${note(1900, 820, 1.3, E2)}${note(160, 900, 1.2, E2)}` },
  flute: { w: 140, h: 760, svg: `<path d="M40 20 H100 V80 Q100 110 80 120 V640 Q120 700 120 740 H20 Q20 700 60 640 V120 Q40 110 40 80Z" fill="${W}"/><rect x="40" y="20" width="60" height="60" rx="12" fill="${C2}"/>
    ${[200, 270, 340, 410, 480, 550].map(y => `<circle cx="70" cy="${y}" r="16" fill="${B}"/>`).join('')}` },
  ballon: { w: 420, h: 420, svg: `<circle cx="210" cy="210" r="200" fill="#F28C28"/><path d="M210 10 V410 M10 210 H410 M70 70 Q210 210 70 350 M350 70 Q210 210 350 350" stroke="${B}" stroke-width="14" fill="none"/>` },
  plume: { w: 300, h: 720, svg: `<path d="M150 600 Q40 420 70 220 Q100 60 240 10 Q260 200 220 380 Q190 520 150 600Z" fill="${W}"/><path d="M150 600 Q170 350 240 10" stroke="${W2}" stroke-width="14" fill="none"/>
    <path d="M150 600 Q170 350 240 10 Q260 200 220 380 Q190 520 150 600Z" fill="${W2}" opacity=".7"/><polygon points="138,590 162,600 140,710" fill="${B}"/>` },
  parchemin: { w: 480, h: 640, svg: `<rect x="50" y="60" width="380" height="520" fill="#F6E3B8"/><rect x="20" y="20" width="440" height="70" rx="35" fill="#E9CC8E"/><rect x="20" y="550" width="440" height="70" rx="35" fill="#E9CC8E"/>
    ${[0, 1, 2, 3, 4].map(i => `<rect x="100" y="${150 + i * 75}" width="${i === 4 ? 160 : 280}" height="16" rx="8" fill="${B2}" opacity=".45"/>`).join('')}` },
  bonnetPhrygien: { w: 1000, h: 700, svg: `<path d="M120 640 Q90 300 380 150 Q620 30 790 150 Q900 230 870 360 Q800 230 660 250 Q860 400 900 640 Z" fill="#D62828"/>
    <path d="M380 150 Q620 30 790 150 Q900 230 870 360 Q800 230 660 250 Q520 160 380 150Z" fill="${R2}"/>
    <path d="M100 600 Q500 520 920 600 L930 680 Q500 610 90 680Z" fill="${R2}"/><circle cx="260" cy="520" r="76" fill="#1F4FB5"/><circle cx="260" cy="520" r="50" fill="${W}"/><circle cx="260" cy="520" r="26" fill="#EF4135"/>` },
  ordinateur: { w: 920, h: 640, svg: `<rect x="90" y="20" width="740" height="460" rx="32" fill="${E}"/><rect x="122" y="52" width="676" height="396" rx="14" fill="#0B1E3F"/>
    ${[[160, 100, 200, O], [380, 100, 120, J], [190, 160, 260, EL], [190, 220, 180, W], [400, 220, 140, O], [160, 280, 140, J], [190, 340, 300, EL], [160, 400, 100, W]].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="${c}"/>`).join('')}
    <path d="M20 490 H900 L860 580 Q850 610 815 610 H105 Q70 610 60 580Z" fill="${G}"/><rect x="380" y="510" width="160" height="40" rx="12" fill="${G2}"/>` },
  chevrons: { w: 560, h: 300, svg: T('&lt;/&gt;', 280, 230, 240, O) },
  palette: { w: 640, h: 480, svg: `<path fill-rule="evenodd" d="M320 30 C520 30 630 140 620 260 C610 360 520 360 470 340 C420 320 380 360 400 410 C420 460 360 470 300 470 C120 470 20 370 20 250 C20 120 140 30 320 30Z M200 330 A50 50 0 1 0 200.1 330Z" fill="#F3E3C3"/>
    <circle cx="170" cy="190" r="48" fill="${O}"/><circle cx="320" cy="130" r="48" fill="${E2}"/><circle cx="470" cy="170" r="48" fill="${J}"/><circle cx="520" cy="270" r="40" fill="${V}"/><circle cx="330" cy="270" r="40" fill="${R}"/>` },
  pinceau: { w: 140, h: 700, svg: `<rect x="50" y="240" width="40" height="440" rx="20" fill="${B2}"/><rect x="42" y="180" width="56" height="80" rx="8" fill="${G}"/><path d="M42 186 Q40 80 70 10 Q100 80 98 186Z" fill="${B}"/><path d="M58 60 Q70 10 70 10 Q80 40 84 70 Q70 60 58 60Z" fill="${O}"/>` },
  beret: { w: 900, h: 400, svg: `<rect x="420" y="20" width="40" height="80" rx="14" fill="${E}"/><path d="M40 300 Q40 90 450 80 Q880 90 870 260 Q860 330 700 320 Q450 300 200 340 Q40 360 40 300Z" fill="${E2}"/>
    <path d="M450 80 Q880 90 870 260 Q860 330 700 320 Q760 180 450 80Z" fill="#000" opacity=".15"/>` },
  fusee: { w: 420, h: 820, svg: `<path d="M210 600 Q150 700 210 810 Q270 700 210 600Z" fill="${J}"/><path d="M210 590 Q170 660 210 730 Q250 660 210 590Z" fill="${O}"/>
    <path d="M110 430 L30 560 L120 560Z M310 430 L390 560 L300 560Z" fill="${O}"/><path d="M210 20 Q330 140 320 560 H100 Q90 140 210 20Z" fill="${W}"/><path d="M210 20 Q330 140 320 560 H230 Q260 200 210 20Z" fill="${W2}"/>
    <path d="M210 20 Q270 80 296 160 H124 Q150 80 210 20Z" fill="${O}"/><circle cx="210" cy="300" r="62" fill="${E}"/><circle cx="210" cy="300" r="40" fill="${BL}"/><rect x="150" y="555" width="120" height="40" rx="10" fill="${G2}"/>` },
  lampe: { w: 560, h: 700, svg: `<path d="M380 250 L560 640 L360 640Z" fill="${J}" opacity=".25"/><ellipse cx="200" cy="660" rx="170" ry="34" fill="${E}"/><path d="M200 650 L150 380 L380 200" stroke="${E2}" stroke-width="34" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="150" cy="380" r="30" fill="${E}"/><path d="M300 120 L500 200 L420 360 Q330 360 270 250Z" fill="${O}"/><circle cx="445" cy="310" r="40" fill="${J}"/>` },
  lune: { w: 320, h: 320, svg: `<path d="M200 20 A150 150 0 1 0 300 240 A120 120 0 1 1 200 20Z" fill="${J}"/>${eclat(90, 70, 26)}` },
  panneau: { w: 560, h: 440, svg: `<rect x="20" y="20" width="520" height="400" rx="40" fill="${W}"/>${etoile5(280, 220, 150, J)}` },
  schema: { w: 720, h: 470, svg: `<rect x="10" y="10" width="700" height="450" rx="24" fill="${W}"/><circle cx="200" cy="230" r="140" fill="${E2}"/><path d="M200 230 V90 A140 140 0 0 1 333 270Z" fill="${O}"/><path d="M200 230 L333 270 A140 140 0 0 1 240 364Z" fill="${J}"/>
    ${[[420, 300, 70, E2], [510, 220, 150, O], [600, 260, 110, J]].map(([x, y, h, c]) => `<rect x="${x}" y="${y + 100 - h}" width="60" height="${h + 40}" rx="10" fill="${c}"/>`).join('')}<rect x="400" y="400" width="280" height="10" fill="${C2}"/>` },
  haltere: { w: 680, h: 240, svg: `<rect x="80" y="100" width="520" height="40" rx="20" fill="${G}"/><rect x="40" y="20" width="90" height="200" rx="24" fill="${E}"/><rect x="130" y="50" width="50" height="140" rx="14" fill="${E2}"/>
    <rect x="550" y="20" width="90" height="200" rx="24" fill="${E}"/><rect x="500" y="50" width="50" height="140" rx="14" fill="${E2}"/>` },
  fiole: { w: 340, h: 520, svg: `<rect x="120" y="20" width="100" height="40" rx="12" fill="${B2}"/><path d="M130 60 H210 V200 L320 440 Q330 500 270 500 H70 Q10 500 20 440 L130 200Z" fill="${W}" opacity=".95"/>
    <path d="M78 330 H262 L318 450 Q326 495 270 495 H70 Q14 495 22 450Z" fill="${V}"/><circle cx="140" cy="400" r="20" fill="${W}" opacity=".7"/><circle cx="210" cy="440" r="14" fill="${W}" opacity=".7"/><circle cx="190" cy="270" r="16" fill="${V}"/><circle cx="160" cy="220" r="10" fill="${V}"/>` },
  atome: { w: 420, h: 420, svg: `${[0, 60, 120].map(r => `<ellipse cx="210" cy="210" rx="190" ry="70" fill="none" stroke="${E2}" stroke-width="18" transform="rotate(${r} 210 210)"/>`).join('')}<circle cx="210" cy="210" r="40" fill="${O}"/>` },
  lunettesProtection: { w: 1100, h: 360, svg: `<rect x="60" y="120" width="980" height="80" rx="40" fill="${E}"/><rect x="170" y="40" width="360" height="260" rx="120" fill="${E2}"/><rect x="570" y="40" width="360" height="260" rx="120" fill="${E2}"/>
    <rect x="200" y="70" width="300" height="200" rx="100" fill="#DDEFFB"/><rect x="600" y="70" width="300" height="200" rx="100" fill="#DDEFFB"/><path d="M250 120 Q290 90 340 90 M650 120 Q690 90 740 90" stroke="${W}" stroke-width="24" stroke-linecap="round" fill="none"/>` },
};

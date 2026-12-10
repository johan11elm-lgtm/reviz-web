// -------------------------------------------------------
// Réviz — Pictos (direction F : trait encre + tache de couleur)
// Remplacent les anciennes mascottes aux petites tailles (cf. Mascot.jsx).
// Tracés 24×24 au trait de Icons.jsx ; les matières ont leur teinte.
// -------------------------------------------------------

const ENCRE = '#042A65';
export const ORANGE = '#FA5C1A';

/** Tracés des matières (même grammaire que Icons.jsx). */
export const PICTOS_MATIERES = {
  maths: '<path d="M5 8.5h14"/><path d="M9.5 8.5V18"/><path d="M15 8.5v7.5c0 1.4.7 2 2 2"/>',
  francais: '<path d="M19.5 4C12 5 7.5 10.5 6.5 18"/><path d="M19.5 4c-.6 5.6-4.4 9.6-10.6 10.5"/><path d="M11.5 9.5H16"/><path d="M6.5 18 4.5 20"/>',
  histoire: '<path d="M7 3.5h10"/><path d="M7 20.5h10"/><path d="M8 3.5c0 4 3 5.5 4 8.5-1 3-4 4.5-4 8.5"/><path d="M16 3.5c0 4-3 5.5-4 8.5 1 3 4 4.5 4 8.5"/><path d="M10 17.5h4"/>',
  geo: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5Z"/>',
  svt: '<path d="M5 19C5 10.5 10.5 5 19 5c0 8.5-5.5 14-14 14Z"/><path d="M5 19l8.5-8.5"/>',
  physique: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>',
  techno: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/><circle cx="12" cy="12" r="6.5"/>',
  sciences: '<path d="M9 17.5h6"/><path d="M10 20.5h4"/><path d="M8.5 14.5C7 13.3 6 11.6 6 9.6 6 6.2 8.7 3.5 12 3.5s6 2.7 6 6.1c0 2-1 3.7-2.5 4.9-.6.5-1 1.2-1 2v.5h-5v-.5c0-.8-.4-1.5-1-2Z"/>',
  anglais: '<path d="M4 7.5h5M4 7.5v9M4 12h4M4 16.5h5"/><path d="M13 16.5v-9l6 9v-9"/>',
  espagnol: '<path d="M4 7.5h5M4 7.5v9M4 12h4M4 16.5h5"/><path d="M19.5 8.6c-.6-.8-1.6-1.3-2.7-1.3-1.6 0-2.8.9-2.8 2.2 0 3 5.8 1.8 5.8 4.8 0 1.4-1.3 2.4-3 2.4-1.2 0-2.3-.5-3-1.4"/>',
  allemand: '<path d="M4 7.5v9h2.4c2.7 0 4.4-1.8 4.4-4.5S9.1 7.5 6.4 7.5Z"/><path d="M14 7.5h5M14 7.5v9M14 12h4M14 16.5h5"/>',
  latin: '<path d="M4 7.5 12 3.5l8 4"/><path d="M4 7.5h16"/><path d="M6.5 10.5v7M10 10.5v7M14 10.5v7M17.5 10.5v7"/><path d="M4 20.5h16"/>',
  arts: '<path d="M12 3.5c-4.9 0-8.5 3.6-8.5 8.2 0 4.4 3.6 8.8 8.1 8.8 1.4 0 2-.8 2-1.7 0-1.4-1.4-1.6-1.4-2.8 0-1 .8-1.7 1.9-1.7h2.2c2.4 0 4.2-1.7 4.2-4.2 0-3.7-3.7-6.6-8.5-6.6Z"/><circle cx="8" cy="11" r="1.1"/><circle cx="11" cy="7.6" r="1.1"/><circle cx="15.3" cy="8.4" r="1.1"/>',
  musique: '<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M9 9.5l10-2"/>',
  emc: '<path d="M12 4v16"/><path d="M8 20h8"/><path d="M5 7h14"/><path d="M5 7 2.5 13a2.6 2.6 0 0 0 5 0L5 7Z"/><path d="M19 7l-2.5 6a2.6 2.6 0 0 0 5 0L19 7Z"/>',
  eps: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/><path d="M6 6c2.6 3.2 2.6 8.8 0 12M18 6c-2.6 3.2-2.6 8.8 0 12"/>',
  philo: '<path d="M5 15.5C3.4 14.4 2.5 12.8 2.5 11c0-3.6 4.3-6.5 9.5-6.5s9.5 2.9 9.5 6.5-4.3 6.5-9.5 6.5c-1 0-2-.1-2.9-.3L5 19.5v-4Z"/><path d="M10 9.3c.2-1 1-1.6 2-1.6 1.2 0 2 .7 2 1.7 0 1.5-2 1.6-2 3"/><path d="M12 14.6v.1"/>',
  nsi: '<path d="M8 7.5 3.5 12 8 16.5"/><path d="M16 7.5 20.5 12 16 16.5"/><path d="M13.5 5.5l-3 13"/>',
  ses: '<path d="M4 4v16h16"/><path d="M7.5 15l3.5-4 3 2.5 5-6.5"/><path d="M15.5 7h3.5v3.5"/>',
};

/** Tracés des situations (repris de Icons.jsx, + coucou, triste, question). */
export const PICTOS_SITUATIONS = {
  livre: '<path d="M2 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2V5Z" /> <path d="M22 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7V5Z" />',
  cartes: '<rect x="6" y="3" width="14" height="18" rx="2.5" transform="rotate(6 13 12)" /> <rect x="4" y="5" width="14" height="18" rx="2.5" />',
  etincelle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /> <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />',
  lune: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />',
  ampoule: '<path d="M9 18h6" /> <path d="M10 21h4" /> <path d="M12 3a6 6 0 0 0-4 10.5c.7.6 1 1.4 1 2.5h6c0-1.1.3-1.9 1-2.5A6 6 0 0 0 12 3Z" />',
  crayon: '<path d="M4 20l4.5-1L19 8.5a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z" /><path d="M14.5 7l3 3" />',
  trophee: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /> <path d="M8 6H5a2 2 0 0 0 0 4h3" /> <path d="M16 6h3a2 2 0 0 1 0 4h-3" /> <path d="M12 13v4" /> <path d="M8 21h8" /> <path d="M10 17h4v4" />',
  photo: '<path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z" /> <circle cx="12" cy="13.5" r="3.5" />',
  flamme: '<path d="M12 22c4.4 0 7-2.9 7-7 0-3.1-1.7-5.3-3.5-7.2-.4 1.5-1.2 2.5-2.3 3C13.5 8.4 12.9 5.7 10.5 3 9.9 6.1 8 8.1 6.6 9.8 5.6 11 5 12.7 5 15c0 4.1 2.6 7 7 7Z" /> <path d="M12 22c-1.8 0-3-1.4-3-3.1 0-1.6 1.2-2.5 1.8-3.9.8 1 1.5 1.6 2.3 2.4.6.6 1 1.2 1 1.9 0 1.5-1 2.7-2.1 2.7Z" />',
  toque: '<path d="M2 9l10-5 10 5-10 5L2 9Z" /> <path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5" /> <path d="M22 9v6" />',
  loupe: '<circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />',
  cible: '<circle cx="12" cy="12" r="9" /> <circle cx="12" cy="12" r="5" /> <circle cx="12" cy="12" r="1.2" fill="current-color" />',
  quiz: '<circle cx="12" cy="12" r="9" /> <path d="M9.5 9.2a2.5 2.5 0 0 1 4.9.5c0 1.7-2.4 1.8-2.4 3.3" /> <circle cx="12" cy="16.5" r="0.6" fill="current-color" />',
  bulle: '<path d="M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />',
  fusee: '<path d="M12 2c3 3 4 7 3 11l-3 3-3-3C8 9 9 5 12 2Z" /> <path d="M9 13l-4 2 2-5" /> <path d="M15 13l4 2-2-5" /> <circle cx="12" cy="8" r="1.4" /> <path d="M10 19l2 3 2-3" />',
  retour: '<path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 4v5h-5" />',
  copie: '<rect x="5" y="4" width="14" height="17" rx="2.5" /> <rect x="9" y="2" width="6" height="4" rx="1.2" /> <path d="M9 11h6" /> <path d="M9 15h6" />',
  eclair: '<path d="M13 2 4.5 14H11l-1 8 8.5-12H12l1-8Z" />',
  etoile: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" />',
  coucou: '<path d="M8 13V6.8a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V5.3a1.5 1.5 0 0 1 3 0V11"/><path d="M14 10.5V6.8a1.5 1.5 0 0 1 3 0v6.7c0 4-2.6 7-6.2 7-2.4 0-4-1.1-5.3-3.1l-1.9-3a1.5 1.5 0 0 1 2.5-1.6L8 14.6"/><path d="M19.5 4.5 21 3.5M20.2 8H22"/>',
  triste: '<circle cx="12" cy="12" r="9"/><path d="M8.5 16.2c1-1.1 2.2-1.7 3.5-1.7s2.5.6 3.5 1.7"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  question: '<path d="M5 15.5C3.4 14.4 2.5 12.8 2.5 11c0-3.6 4.3-6.5 9.5-6.5s9.5 2.9 9.5 6.5-4.3 6.5-9.5 6.5c-1 0-2-.1-2.9-.3L5 19.5v-4Z"/><path d="M10 9.3c.2-1 1-1.6 2-1.6 1.2 0 2 .7 2 1.7 0 1.5-2 1.6-2 3"/><path d="M12 14.6v.1"/>',
};

/** Teinte de chaque matière (tache du picto, pastille de couleur des listes). */
export const TEINTES = {
  maths: '#FA5C1A', francais: '#F0507F', histoire: '#6366F1', geo: '#14A3B8', svt: '#2FA36B', physique: '#3B82F6',
  techno: '#7C8AA5', sciences: '#14B8A6', anglais: '#E63946', espagnol: '#F5B700', allemand: '#8D6E63', latin: '#C8A27A',
  arts: '#A855F7', musique: '#D946EF', emc: '#38BDF8', eps: '#84CC16', philo: '#9F7AEA', nsi: '#0F766E', ses: '#F59E0B',
};

/** Picto de chaque pose de mascotte : [tracé, teinte de la tache]. */
const M = (k) => [PICTOS_MATIERES[k], TEINTES[k]];
const S = (k) => [PICTOS_SITUATIONS[k], ORANGE];
export const PICTO_DE_POSE = {
  reading: S('livre'), flashcard: S('cartes'), celebration: S('etincelle'), sleeping: S('lune'), thinking: S('ampoule'),
  writing: S('crayon'), trophy: S('trophee'), confused: S('question'), hello: S('coucou'), scan: S('photo'), fire: S('flamme'),
  graduation: S('toque'), sad: S('triste'), search: S('loupe'), pointing: S('cible'),
  maths: M('maths'), francais: M('francais'), svt: M('svt'), physique: M('physique'), histgeo: M('histoire'), langues: M('anglais'),
  technonsi: M('techno'), philo: M('philo'), arts: M('arts'), geo: M('geo'), sciences: M('sciences'), emc: M('emc'),
  espagnol: M('espagnol'), allemand: M('allemand'), latin: M('latin'), musique: M('musique'), eps: M('eps'), nsi: M('nsi'), ses: M('ses'),
  quiz: S('quiz'), coach: S('bulle'), levelup: S('fusee'), retour: S('coucou'), soir: S('lune'), examen: S('copie'),
  scanphone: S('photo'), muscu: S('eclair'),
};

const cache = new Map();
/** URL data: d'un picto (SVG autonome, affiché dans un <img> comme les mascottes). */
export function pictoUrl(trace, teinte = ORANGE) {
  const cle = trace + teinte;
  if (!cache.has(cle)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="65" cy="35" r="21" fill="${teinte}" fill-opacity=".85"/>`
      + `<g transform="translate(11 11) scale(3.25)" fill="none" stroke="${ENCRE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${trace}</g></svg>`;
    cache.set(cle, 'data:image/svg+xml,' + encodeURIComponent(svg));
  }
  return cache.get(cle);
}

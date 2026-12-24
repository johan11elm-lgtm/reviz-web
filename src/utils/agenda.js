// -------------------------------------------------------
// Réviz — Agenda : emploi du temps Pronote et contrôles (fonctions pures)
// Les dates sont des chaînes locales « AAAA-MM-JJ » (jour) ou
// « AAAA-MM-JJTHH:MM » (cours) : pas d'objet Date stocké, pas de fuseau.
// -------------------------------------------------------

/** Matières d'un contrôle : celles de Mon programme (le bouton « Réviser » y mène). */
export const MATIERES_CONTROLE = [
  { slug: 'maths', label: 'Maths', mascot: 'maths' },
  { slug: 'francais', label: 'Français', mascot: 'francais' },
  { slug: 'histoire', label: 'Histoire', mascot: 'histgeo' },
  { slug: 'geographie', label: 'Géographie', mascot: 'geo' },
  { slug: 'svt', label: 'SVT', mascot: 'svt' },
  { slug: 'physique-chimie', label: 'Physique-chimie', mascot: 'physique' },
  { slug: 'technologie', label: 'Technologie', mascot: 'technonsi' },
  { slug: 'anglais', label: 'Anglais', mascot: 'langues' },
  { slug: 'autre', label: 'Autre matière', mascot: 'reading' },
]

/** Les matières propres au lycée (mêmes slugs que public/programme/<classe>/index.json).
 *  `court` : le nom sur les pastilles de choix, quand le nom entier en sort sur téléphone. */
export const MATIERES_LYCEE = [
  { slug: 'philosophie', label: 'Philosophie', mascot: 'philo' },
  { slug: 'ses', label: 'SES', mascot: 'ses' },
  { slug: 'snt', label: 'SNT', mascot: 'nsi' },
  { slug: 'enseignement-scientifique', label: 'Enseignement scientifique', mascot: 'sciences' },
  { slug: 'hggsp', label: 'HGGSP', mascot: 'histgeo' },
  { slug: 'hlp', label: 'HLP', mascot: 'philo' },
  { slug: 'llcer-anglais', label: 'LLCER anglais', mascot: 'langues' },
  { slug: 'nsi', label: 'NSI', mascot: 'nsi' },
  { slug: 'sciences-de-l-ingenieur', label: 'Sciences de l’ingénieur', mascot: 'technonsi' },
  { slug: 'maths-automatismes', label: 'Automatismes de maths', court: 'Automat. maths', mascot: 'maths' },
  { slug: 'maths-integrees', label: 'Maths intégrées', mascot: 'maths' },
  { slug: 'maths-complementaires', label: 'Maths complémentaires', court: 'Maths compl.', mascot: 'maths' },
  { slug: 'maths-expertes', label: 'Maths expertes', mascot: 'maths' },
  { slug: 'grand-oral', label: 'Grand oral', mascot: 'graduation' },
]
export const TOUTES_MATIERES_CONTROLE = [...MATIERES_CONTROLE.slice(0, -1), ...MATIERES_LYCEE, MATIERES_CONTROLE.at(-1)]

// Au lycée, les matières de la classe : d'abord celles que tout le monde a, puis les spécialités.
const CONTROLES_LYCEE = {
  '2nde': ['maths', 'francais', 'histoire', 'geographie', 'physique-chimie', 'svt', 'ses', 'anglais', 'snt'],
  '1ère': ['francais', 'histoire', 'geographie', 'anglais', 'enseignement-scientifique', 'maths', 'physique-chimie', 'svt', 'ses', 'hggsp', 'hlp', 'llcer-anglais', 'nsi', 'sciences-de-l-ingenieur', 'maths-integrees', 'maths-automatismes'],
  'Terminale': ['philosophie', 'histoire', 'geographie', 'anglais', 'enseignement-scientifique', 'maths', 'physique-chimie', 'svt', 'ses', 'hggsp', 'hlp', 'llcer-anglais', 'nsi', 'sciences-de-l-ingenieur', 'maths-complementaires', 'maths-expertes', 'grand-oral'],
}

/** Les matières d'un contrôle proposées à une classe, « Autre matière » en dernier. */
export function matieresControle(classe) {
  const slugs = CONTROLES_LYCEE[classe]
  return slugs ? [...slugs, 'autre'].map(matiereControle) : MATIERES_CONTROLE
}

export function matiereControle(slug) {
  return TOUTES_MATIERES_CONTROLE.find(m => m.slug === slug) ?? MATIERES_CONTROLE.at(-1)
}

const sansAccents = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Titre d'un cours Pronote (« MATHEMATIQUES - M. DUPONT », « HISTOIRE-GEOGRAPHIE »…)
// → matière de Mon programme. Ordre : du plus précis au plus général.
const REGLES_MATIERE = [
  // EPS d'abord : « éducation physique » n'est pas de la physique-chimie.
  [/education physique|\beps\b|sportive/, null],
  // Lycée, avant les matières générales : « géopolitique » n'est pas la géographie, « SNT » pas la techno.
  [/\bhggsp\b|geopol/, 'hggsp'],
  [/\bhlp\b|humanites/, 'hlp'],
  [/philo/, 'philosophie'],
  [/\bses\b|\becono/, 'ses'],
  [/\bsnt\b|sciences? numerique|sc\W*numeri/, 'snt'],
  [/\bnsi\b|numerique.*informatique|numerique.*inform/, 'nsi'],
  [/ingenieur/, 'sciences-de-l-ingenieur'],
  [/enseign\w*\W*scientifique/, 'enseignement-scientifique'],
  [/\bllcer?\b.*anglais|anglais.*\bllcer?\b/, 'llcer-anglais'],
  [/math.*complementaire/, 'maths-complementaires'],
  [/math.*experte/, 'maths-expertes'],
  [/math.*integree/, 'maths-integrees'],
  [/math.*automatisme|automatisme.*math/, 'maths-automatismes'],
  [/grand oral/, 'grand-oral'],
  [/physique|chimie/, 'physique-chimie'],
  [/sciences? de la vie|\bsvt\b/, 'svt'],
  [/math/, 'maths'],
  [/francais|lettres/, 'francais'],
  [/histoire/, 'histoire'],
  [/geographie|\bgeo\b/, 'geographie'],
  [/techno/, 'technologie'],
  [/anglais|\blv1\b/, 'anglais'],
]

/** Matière de Mon programme d'un cours, ou null (EPS, musique, vie de classe…). */
export function matiereDuCours(titre) {
  // Le nom du professeur suit souvent « - » : on ne regarde que la matière.
  const t = sansAccents(String(titre ?? '').split(/\s[-–]\s/)[0])
  const regle = REGLES_MATIERE.find(([re]) => re.test(t))
  return regle ? regle[1] : null
}

// Pronote écrit souvent les matières en capitales sans accents : on rend
// les accents des mots courants et on abrège les intitulés à rallonge.
const NOMS_COURTS = [
  [/^education physique et sportive$/, 'EPS'],
  [/^sciences de la vie et de la terre$/, 'SVT'],
  [/^enseignement moral et civique$/, 'EMC'],
]
const ACCENTS = {
  francais: 'français', mathematiques: 'mathématiques', geographie: 'géographie',
  education: 'éducation', 'physique-chimie': 'physique-chimie', etude: 'étude',
  lv1: 'LV1', lv2: 'LV2', emc: 'EMC', eps: 'EPS', svt: 'SVT', epi: 'EPI', ap: 'AP',
}

/** Nom lisible d'un cours : « HISTOIRE-GEOGRAPHIE - MOREAU C. » → « Histoire-géographie ». */
export function nomDuCours(titre) {
  const brut = String(titre ?? '').split(/\s[-–]\s/)[0].trim()
  if (!brut) return 'Cours'
  if (brut !== brut.toUpperCase()) return brut
  const bas = brut.toLowerCase()
  const court = NOMS_COURTS.find(([re]) => re.test(sansAccents(bas)))
  if (court) return court[1]
  const accentue = bas.replace(/[a-zà-ÿ0-9]+/g, mot => ACCENTS[mot] ?? mot)
  return accentue.charAt(0).toUpperCase() + accentue.slice(1)
}

/** Professeur ou détail après le premier « - » du titre, s'il y en a. */
export function detailDuCours(titre) {
  return String(titre ?? '').split(/\s[-–]\s/).slice(1).join(' - ').trim()
}

// --- Jours ---

const pad = n => String(n).padStart(2, '0')

/** Jour local « AAAA-MM-JJ » d'une Date. */
export function jourIso(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function versDate(jour) {
  const [a, m, j] = jour.split('-').map(Number)
  return new Date(a, m - 1, j)
}

export function ajouterJours(jour, n) {
  const d = versDate(jour)
  d.setDate(d.getDate() + n)
  return jourIso(d)
}

/** Lundi de la semaine d'un jour (le dimanche appartient à la semaine qui finit). */
export function lundiDe(jour) {
  const d = versDate(jour)
  const decalage = (d.getDay() + 6) % 7
  return ajouterJours(jour, -decalage)
}

/** Jours d'école d'une semaine (lundi → vendredi, samedi s'il y a cours). */
export function joursDeLaSemaine(lundi, cours = []) {
  const jours = [0, 1, 2, 3, 4].map(i => ajouterJours(lundi, i))
  const samedi = ajouterJours(lundi, 5)
  if (cours.some(c => c.debut.startsWith(samedi))) jours.push(samedi)
  return jours
}

/** Nombre de jours entre deux jours « AAAA-MM-JJ » (positif si `a` est après `depuis`). */
export function joursEntre(depuis, a) {
  return Math.round((versDate(a) - versDate(depuis)) / 86_400_000)
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** « lundi 13 octobre » */
export function jourEnClair(jour) {
  const d = versDate(jour)
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`
}

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

/** « oct. » */
export function moisCourt(jour) {
  return MOIS_COURTS[versDate(jour).getMonth()]
}

/** « lun. » */
export function jourCourt(jour) {
  return `${JOURS[versDate(jour).getDay()].slice(0, 3)}.`
}

export function heure(debut) {
  return debut.slice(11, 16).replace(':', 'h')
}

// --- Contrôles ---

/** Contrôles d'aujourd'hui et à venir, du plus proche au plus lointain. */
export function controlesAVenir(controles = [], aujourdhui = jourIso()) {
  return controles
    .filter(c => c?.date >= aujourdhui)
    .sort((x, y) => x.date.localeCompare(y.date))
}

/** « aujourd'hui », « demain », « dans 3 jours », « dans 2 semaines » */
export function compteARebours(date, aujourdhui = jourIso()) {
  const n = joursEntre(aujourdhui, date)
  if (n <= 0) return "aujourd'hui"
  if (n === 1) return 'demain'
  if (n < 14) return `dans ${n} jours`
  return `dans ${Math.round(n / 7)} semaines`
}

/** Intitulé d'un contrôle : « Contrôle de maths », « Contrôle d'anglais ». */
export function intituleControle(c) {
  const m = matiereControle(c?.matiere)
  if (m.slug === 'autre') return 'Contrôle'
  if (m.slug === 'grand-oral') return 'Grand oral'
  // Les sigles restent en capitales (« Contrôle de SVT »).
  const nom = m.label === m.label.toUpperCase() || /^[A-Z]{3}/.test(m.label) ? m.label : m.label.toLowerCase()
  return /^[aeiouyh]/.test(sansAccents(nom)) && !/^[A-Z]{2}/.test(nom) ? `Contrôle d'${nom}` : `Contrôle de ${nom}`
}

/** Intitulé tiré des chapitres choisis : « Thalès », « Thalès et Pythagore », « Thalès + 2 chapitres ». */
export function intituleChapitres(chapitres = []) {
  const t = chapitres.map(c => String(c?.titre ?? '').trim()).filter(Boolean)
  if (!t.length) return ''
  if (t.length === 1) return t[0]
  // Court pour tenir sur la carte du contrôle (les chapitres y sont aussi en puces).
  if (t.length === 2 && `${t[0]} et ${t[1]}`.length <= 40) return `${t[0]} et ${t[1]}`
  return `${t[0]} + ${t.length - 1} ${t.length > 2 ? 'chapitres' : 'chapitre'}`
}

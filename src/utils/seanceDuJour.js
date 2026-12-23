// -------------------------------------------------------
// Réviz — La séance du jour (22/12) : ce qu'elle contient et comment elle se dit
//
// Une séance déjà prête, environ 5 minutes, en deux étapes courtes sur le même cours : de
// quoi réviser sans rien choisir. Par ordre de priorité : le contrôle noté le plus proche
// (l'étape de son plan ce jour-là), les cartes à revoir, le dernier cours, puis un chapitre
// du programme. La première étape faite, la journée est faite ; la deuxième est un plus.
// Ce fichier ne lit rien : le stockage, le catalogue et le lancement sont dans
// services/seanceDuJourService.js.
//
//   séance = { source, cours, etapes: [{ type, nb, cours }], controle? }
//   cours  = { id (de la leçon), titre, matiere, chapitre? } — chapitre : à ouvrir depuis le programme
// -------------------------------------------------------

/** Nombre d'exercices, de cartes ou de questions, à la première puis à la deuxième étape. */
export const TAILLES = {
  exercices: [8, 5],
  cartes: [10, 6],
  erreurs: [8, 5],
  quiz: [8, 5],
  blanc: [10, 10],
}
// Relevé à la louche sur les formats : une carte va plus vite qu'un exercice corrigé.
const MINUTES = { exercices: 0.4, cartes: 0.25, erreurs: 0.4, quiz: 0.4, blanc: 1 }

/** Au-delà, le contrôle reste dans l'agenda : la séance ne le prépare pas encore. */
export const JOURS_CONTROLE = 14

// L'étape du plan de révision (utils/planRevision.js) → les formats, du plus indiqué au repli.
const ORDRE_CONTROLE = {
  flash: ['cartes', 'exercices', 'quiz'],
  quiz: ['erreurs', 'exercices', 'quiz', 'cartes'],
  blanc: ['blanc', 'exercices', 'quiz', 'cartes'],
  avance: ['exercices', 'quiz', 'cartes'],
  fini: ['cartes', 'exercices', 'quiz'],
}
const ORDRE_COURS = ['exercices', 'quiz', 'cartes']
const ORDRE_CARTES = ['cartes']
// Exercices et quiz font la même chose : jamais l'un après l'autre.
const MEME_FAMILLE = { exercices: 'questions', quiz: 'questions', erreurs: 'questions', blanc: 'questions', cartes: 'cartes' }

/** Combien d'exercices, cartes… cette étape peut vraiment proposer sur ce cours (0 : impossible). */
function quantite(type, cours, rang, { contenu, resteExercices }) {
  const c = contenu(cours)
  const max = TAILLES[type][rang]
  if (type === 'exercices') return c.exercices && resteExercices > 0 ? max : 0
  if (type === 'cartes') return Math.min(max, c.cartes)
  if (type === 'erreurs') return Math.min(max, c.erreurs)
  if (type === 'quiz') return c.exercices ? 0 : Math.min(max, c.quiz)
  return c.blanc ? max : 0
}

function etapesDe(cours, ordre, ctx) {
  const choisir = (types, rang) => {
    for (const type of types) {
      const nb = quantite(type, cours, rang, ctx)
      if (nb > 0) return { type, nb, cours }
    }
    return null
  }
  const premiere = choisir(ordre, 0)
  if (!premiere) return []
  const suite = choisir(['cartes', 'erreurs', 'exercices', 'quiz'].filter(t => MEME_FAMILLE[t] !== MEME_FAMILLE[premiere.type]), 1)
  return suite ? [premiere, suite] : [premiere]
}

/**
 * La séance du jour, ou null si rien n'est possible.
 * @param {{
 *   controle?: { id: string, etape: string, date: string, intitule: string, cours: object|null }|null,
 *   cartesDues?: object|null, dernier?: object|null, programme?: object|null,
 *   contenu: (cours: object) => { exercices: boolean, cartes: number, erreurs: number, quiz: number, blanc?: boolean },
 *   resteExercices?: number,
 * }} p
 *   cartesDues : le cours qui a le plus de cartes à revoir ; resteExercices : séances d'exercices
 *   encore gratuites aujourd'hui (Infinity avec Réviz+). À zéro, la séance passe par les cartes :
 *   elle ne mène jamais à la limite.
 */
export function composerSeance({ controle = null, cartesDues = null, dernier = null, programme = null, contenu, resteExercices = Infinity }) {
  const ctx = { contenu, resteExercices }
  const essais = [
    controle?.cours && ['controle', controle.cours, ORDRE_CONTROLE[controle.etape] ?? ORDRE_CONTROLE.avance],
    cartesDues && ['cartes', cartesDues, ORDRE_CARTES],
    dernier && ['cours', dernier, ORDRE_COURS],
    programme && ['programme', programme, ORDRE_COURS],
  ].filter(Boolean)
  for (const [source, cours, ordre] of essais) {
    const etapes = etapesDe(cours, ordre, ctx)
    if (etapes.length) return { source, cours, etapes, ...(source === 'controle' ? { controle: { id: controle.id, etape: controle.etape, date: controle.date, intitule: controle.intitule } } : {}) }
  }
  return null
}

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`

/** « 8 exercices », « 6 cartes », « Contrôle blanc »… */
export function nomEtape({ type, nb }) {
  if (type === 'exercices') return pluriel(nb, 'exercice', 'exercices')
  if (type === 'cartes') return pluriel(nb, 'carte', 'cartes')
  if (type === 'erreurs') return pluriel(nb, 'question ratée', 'questions ratées')
  if (type === 'quiz') return pluriel(nb, 'question', 'questions')
  return 'Contrôle blanc'
}

/** Durée annoncée, en minutes entières (jamais zéro). */
export function minutesEtapes(etapes) {
  return Math.max(1, Math.round(etapes.reduce((s, e) => s + e.nb * (MINUTES[e.type] ?? 0), 0)))
}
export const enMinutes = n => `${n} minute${n > 1 ? 's' : ''}`

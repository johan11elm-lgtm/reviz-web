import { subjectKey, subjectMascot } from './subjects'

/** Les cours ajoutés par l'élève (photo ou texte collé), sans les chapitres du programme. */
export const coursScannes = lessons => lessons.filter(l => l.source !== 'programme')

// En 6e, le programme réunit ces matières dans « Sciences et technologie ».
const SCIENCES_6E = ['svt', 'physique', 'technonsi']

/**
 * La matière du programme où ranger un cours scanné, d'après le sujet lu par l'IA
 * (« Physique », « Mathématiques », « Histoire-géo »…) : celle qui porte la même icône ;
 * null si la classe n'a pas cette matière.
 * @param {string} sujet
 * @param {{ matiere: string, slug: string }[]} matieres
 */
export function matiereDuCours(sujet, matieres) {
  if (!subjectKey(sujet)) return null
  const icone = subjectMascot(sujet)
  const de = i => matieres.find(m => subjectMascot(m.matiere) === i)?.slug ?? null
  return de(icone) ?? (SCIENCES_6E.includes(icone) ? de('sciences') : null)
}

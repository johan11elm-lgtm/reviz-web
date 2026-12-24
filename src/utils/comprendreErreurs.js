// -------------------------------------------------------
// Réviz — « Comprendre mes erreurs » : ce qui part à Réviz IA en fin de séance (24/12)
// Trois erreurs au plus, dans un seul message de l'élève (une question du quota) : Réviz IA en
// explique une, repose une question proche, puis passe à la suivante.
// -------------------------------------------------------
import { CHAT_MAX_MESSAGE_LENGTH } from './chatPrompts.js'

export const ERREURS_MAX = 3
// Longueurs gardées (énoncé, réponse) : les premières qui font tenir le message, pour ne couper
// une bonne réponse que s'il n'y a vraiment plus de place.
const TAILLES = [[400, 200], [250, 120], [180, 80], [120, 50]]
const couper = (t, max) => {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim()
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}

/**
 * @param {Array<{ question: string, bonne: string, prise?: string|null }>} erreurs
 * @returns {string} le message de l'élève, toujours sous la limite du serveur ; '' sans erreur
 */
export function messageErreurs(erreurs) {
  const gardees = erreurs.filter(e => e?.question).slice(0, ERREURS_MAX)
  if (!gardees.length) return ''
  const seule = gardees.length === 1
  const debut = seule ? 'J’ai raté cette question :' : `J’ai raté ces ${gardees.length} questions :`
  const fin = seule
    ? 'Explique-moi simplement, puis pose-moi une question du même genre pour vérifier que j’ai compris.'
    : 'On les prend une par une. Explique-moi la première simplement, puis pose-moi une question du même genre avant de passer à la suivante.'
  const cite = (t, max) => `«\u00a0${couper(t, max)}\u00a0»`
  const ecrire = ([enonce, reponse]) => `${debut}\n${gardees.map((e, i) => {
    const prise = e.prise ? `j’ai répondu ${cite(e.prise, reponse)}, ` : ''
    return `${seule ? '' : `${i + 1}. `}${cite(e.question, enonce)} (${prise}la bonne réponse : ${cite(e.bonne, reponse)})`
  }).join('\n')}\n${fin}`
  const essais = TAILLES.map(ecrire)
  return essais.find(m => m.length <= CHAT_MAX_MESSAGE_LENGTH) ?? essais.at(-1).slice(0, CHAT_MAX_MESSAGE_LENGTH)
}

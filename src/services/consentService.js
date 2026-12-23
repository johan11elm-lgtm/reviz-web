// -------------------------------------------------------
// Réviz — Envoi de la demande de consentement parental
// L'uid est dérivé côté serveur du token Firebase (jamais envoyé en clair).
// -------------------------------------------------------
import { auth } from './firebaseConfig'
import { apiFetch } from './apiClient.js'
import { track } from './statsService'
import { mesurer } from './mesure'

const ERROR_MESSAGES = {
  PARENT_EMAIL_IS_CHILD: "Utilise l'adresse d'un parent, pas la tienne.",
  INVALID_PARENT_EMAIL:  'Cette adresse ne peut pas recevoir d\'e-mail. Vérifie-la.',
  EMAIL_NOT_SENT:        'L\'e-mail n\'a pas pu partir. Réessaie dans quelques minutes.',
  RATE_LIMITED:          'Un email vient déjà d\'être envoyé. Patiente une minute avant de réessayer.',
  UNAUTHORIZED:          'Ta session a expiré. Reconnecte-toi puis réessaie.',
  PARENT_A_REFUSE:       'Ton parent a déjà dit non. C\'est à lui de donner son accord maintenant.',
}

export function consentErrorMessage(code) {
  return ERROR_MESSAGES[code] ?? 'Impossible d\'envoyer l\'email. Réessaie.'
}

/**
 * Envoie la demande de consentement parental. Avec `resultat`
 * ({ score, total, chapitre?: { classe, matiere (slug), id } }), le mail montre
 * aussi au parent le score d'un quiz (carte « Montre ça à tes parents »).
 * @returns {Promise<{ok:boolean, alreadyApproved?:boolean}>}
 * @throws {Error} avec un code serveur (PARENT_EMAIL_IS_CHILD, RATE_LIMITED, …)
 */
export async function sendParentalConsent(parentEmail, childName, resultat = null) {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')

  const res = await apiFetch('/api/send-parental-consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, parentEmail, childName, ...(resultat ? { resultat } : {}) }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const err = new Error(body.error || `HTTP_${res.status}`)
    // INVALID_PARENT_EMAIL : la correction probable (« …@gmail.com »), à proposer sous le champ.
    if (body.suggestion) err.suggestion = body.suggestion
    throw err
  }
  return res.json().catch(() => ({ ok: true }))
}

/**
 * L'élève a coché « Un de mes parents est d'accord » : le serveur garde la date.
 * @throws {Error} avec un code serveur (PARENT_A_REFUSE, UNAUTHORIZED, …)
 */
export async function declarerAccord() {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')
  const res = await apiFetch('/api/send-parental-consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, op: 'declarer' }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `HTTP_${res.status}`)
  }
}

// Refus qui viennent de l'adresse tapée : l'élève peut la corriger, ou vider le champ.
const ERREURS_ADRESSE = new Set(['PARENT_EMAIL_IS_CHILD', 'INVALID_PARENT_EMAIL'])

/**
 * Case cochée et, si l'élève l'a donnée, l'adresse de son parent (facultative) : le parent reçoit
 * l'e-mail où il peut confirmer ou refuser. Un e-mail qui ne part pas ne retient pas l'élève.
 * @returns {Promise<{ prevenu: boolean }>}
 * @throws {Error} déclaration refusée ou impossible ; `adresse: true` si seule l'adresse est à revoir
 */
export async function donnerAccord(parentEmail, childName, lieu) {
  await declarerAccord()
  const adresse = parentEmail.trim()
  let prevenu = false
  if (adresse) {
    try {
      await sendParentalConsent(adresse, childName)
      prevenu = true
    } catch (err) {
      if (ERREURS_ADRESSE.has(err.message)) throw Object.assign(err, { adresse: true })
      mesurer('consent_mail_rate', { lieu, code: err.message })
    }
  }
  track('consent_declare')
  if (prevenu) track('consent_envoye')
  return { prevenu }
}

/**
 * Le lien que l'élève envoie à son parent par message quand il ne connaît pas
 * son adresse : le parent la saisit lui-même sur la page du lien, puis reçoit
 * l'e-mail d'autorisation habituel (api/_accordParent.js). Avec `resultat`
 * ({ score, total }), la page montre aussi ce score.
 * @returns {Promise<{ lien?: string, alreadyApproved?: boolean }>}
 * @throws {Error} avec un code serveur (UNAUTHORIZED, LIEN_INDISPONIBLE, …)
 */
export async function lienPourParent(resultat = null) {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')

  const res = await apiFetch('/api/send-parental-consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, op: 'lien', ...(resultat ? { resultat: { score: resultat.score, total: resultat.total } } : {}) }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `HTTP_${res.status}`)
  }
  const body = await res.json().catch(() => ({}))
  if (!body.alreadyApproved && !body.lien) throw new Error('LIEN_INDISPONIBLE')
  return body
}

/** Le message que l'élève envoie avec le lien, écrit à sa place (il peut le changer). */
export function messagePourParent(resultat = null) {
  const debut = resultat
    ? `Coucou, j'ai eu ${resultat.score}/${resultat.total} à un quiz sur Réviz, l'appli avec laquelle je révise.`
    : 'Coucou, je révise mes cours avec Réviz.'
  return `${debut} Comme j'ai moins de 15 ans, Réviz demande l'accord d'un parent. Ça prend une minute :`
}

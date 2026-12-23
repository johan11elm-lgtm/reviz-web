// -------------------------------------------------------
// Réviz — Accès au portail de facturation Stripe (gérer / résilier Réviz+)
// Le customerId est résolu côté serveur depuis le token vérifié.
// -------------------------------------------------------
import { auth } from './firebaseConfig'
import { apiFetch } from './apiClient.js'

/**
 * Ouvre le portail Stripe Billing (redirection pleine page).
 * @throws {Error} 'UNAUTHORIZED' | 'NO_SUBSCRIPTION' | 'HTTP_xxx'
 */
export async function openBillingPortal() {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')

  const res = await apiFetch('/api/create-billing-portal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.url) throw new Error(data.error || `HTTP_${res.status}`)
  window.location.href = data.url
}

/**
 * Lance le checkout Stripe Réviz+ (redirection pleine page).
 * @param {'annuel'|'mensuel'|'pass'} [formule] formule choisie (annuel par défaut côté serveur)
 * @param {{ lieu?: string }} [options] lieu : le bouton d'origine (api/_lieuxOffre.js), gardé
 *   par Stripe jusqu'au retour (mesure du paiement) ; ignoré par le serveur s'il est inconnu
 * @throws {Error} 'UNAUTHORIZED' | 'EMAIL_NOT_VERIFIED' | 'HTTP_xxx'
 */
export async function startCheckout(formule, { lieu } = {}) {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')

  const res = await apiFetch('/api/create-checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, formule, ...(lieu && { lieu }) }),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status === 403 && data.error === 'EMAIL_NOT_VERIFIED') throw new Error('EMAIL_NOT_VERIFIED')
  if (!res.ok || !data.url) throw new Error(data.error || `HTTP_${res.status}`)
  window.location.href = data.url
}

/**
 * L'élève demande Réviz+ à un parent : le parent reçoit un e-mail avec un lien pour l'offrir
 * (api/_demandePlus.js). Jamais dans l'app iOS (règle 3.1.1).
 * @throws {Error} 'UNAUTHORIZED' | 'EMAIL_INVALIDE' | 'EMAIL_ELEVE' | 'DEJA_DEMANDE' | 'ABONNE' | 'HTTP_xxx'
 */
export async function demanderAuParent(email) {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')
  const res = await apiFetch('/api/track?op=demande-plus', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, email }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `HTTP_${res.status}`)
}

/**
 * Le lien « Offrir Réviz+ » que l'élève envoie lui-même à un parent, par message
 * (api/_demandePlus.js, ?op=lien-plus). Jamais dans l'app iOS (règle 3.1.1).
 * @returns {Promise<string>}
 * @throws {Error} 'UNAUTHORIZED' | 'ABONNE' | 'LIEN_INDISPONIBLE' | 'HTTP_xxx'
 */
export async function lienPourOffrir() {
  const idToken = await auth.currentUser?.getIdToken().catch(() => null)
  if (!idToken) throw new Error('UNAUTHORIZED')
  const res = await apiFetch('/api/track?op=lien-plus', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `HTTP_${res.status}`)
  if (!data.lien) throw new Error('LIEN_INDISPONIBLE')
  return data.lien
}

/** Le message qui part avec le lien, écrit à la place de l'élève (il peut le changer). */
export const MESSAGE_OFFRIR = 'Coucou, je révise mes cours avec Réviz. Tu pourrais m’offrir Réviz+ pour que je m’entraîne sans limite ? C’est ici, sans créer de compte :'

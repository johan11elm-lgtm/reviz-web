// -------------------------------------------------------
// Réviz — Accès d'un mineur <15 ans selon le consentement parental
//
// L'élève entre dans l'app dès l'inscription. Il coche « Un de mes parents est
// d'accord » (décision de Johan, 22/12) ; l'email du parent est facultatif, et
// sert à prévenir le parent, qui peut confirmer ou refuser. Tant que la case n'est
// pas cochée (« Plus tard »), il a DELAI_ADRESSE_MS, puis l'accès est suspendu
// jusqu'à ce qu'il la coche. Un refus du parent suspend l'accès et l'emporte
// toujours sur la case.
// Demandes d'avant le 22/12 (email envoyé, pas de case) : le parent garde
// DELAI_REPONSE_MS pour répondre, et la case débloque aussi ces comptes.
// -------------------------------------------------------

export const JOUR_MS = 24 * 60 * 60 * 1000
export const DELAI_ADRESSE_MS = 15 * JOUR_MS
export const DELAI_REPONSE_MS = 10 * JOUR_MS
// Affiché avant le bouton de paiement d'un parent : payer vaut accord (api/_accordParent.js).
export const TEXTE_ACCORD_PAIEMENT = 'En payant, vous confirmez être son parent ou responsable légal et vous autorisez son compte Réviz.'

// La phrase cochée par l'élève, et sa version : gardée avec la date (api/send-parental-consent.js),
// pour savoir ce qu'il a déclaré. Changer la phrase = changer la version.
export const TEXTE_ACCORD_DECLARE = 'Un de mes parents est d’accord pour que j’utilise Réviz.'
export const VERSION_ACCORD_DECLARE = 1

/** L'élève a-t-il coché l'accord d'un parent (sans refus du parent depuis) ? */
export const accordDeclare = consent => consent?.status === 'pending' && Number.isFinite(consent?.declareLe) && !consent?.refusedAt

/** Accord d'un parent : donné par le parent lui-même, ou déclaré par l'élève. */
export const accordDonne = consent => consent?.status === 'approved' || accordDeclare(consent)

/**
 * @param {{ under15:boolean, consent:object|null, inscritLe?:number|null, now?:number }} p
 *   consent = données de users/{uid}/parentalConsent/consent (ou null)
 *   inscritLe = création du compte (ms), si le doc consent n'existe pas
 * @returns {{ status:'ok'|'a-fournir'|'a-demander'|'en-attente'|'sans-reponse'|'refuse',
 *   blocked:boolean, parentEmail:string|null, joursRestants:number|null, declare?:boolean, aPrevenir?:boolean }}
 *   - ok           : 15 ans et plus, parent d'accord, ou accord déclaré par l'élève
 *   - a-fournir    : case pas cochée, délai en cours → accès ouvert
 *   - a-demander   : case pas cochée, délai écoulé (ou date inconnue) → bloqué
 *   - en-attente   : email parti, délai de réponse en cours → accès ouvert
 *   - sans-reponse : délai de réponse écoulé → bloqué
 *   - refuse       : le parent a refusé → bloqué
 */
export function consentGate({ under15, consent, inscritLe = null, now = Date.now() }) {
  const parentEmail = typeof consent?.parentEmail === 'string' ? consent.parentEmail : null
  const res = (status, blocked, joursRestants = null) => ({ status, blocked, parentEmail, joursRestants })

  if (!under15 || consent?.status === 'approved') return res('ok', false)
  // Case cochée. aPrevenir : pas d'adresse donnée, on propose encore 15 jours de montrer un score
  // à un parent (MontreParent), sans rien bloquer.
  if (accordDeclare(consent)) {
    return { ...res('ok', false), declare: true, aPrevenir: !parentEmail && now - consent.declareLe < DELAI_ADRESSE_MS }
  }
  // Refus, même si l'élève a renvoyé une demande depuis (refusedAt gardé) : seul un oui du parent rouvre l'accès.
  if (consent?.status === 'refused' || consent?.refusedAt) return res('refuse', true)
  // Pas d'email parent : le doc 'pending' posé à l'inscription date le début
  // du délai d'adresse ; à défaut (compte Google), la création du compte.
  if (!parentEmail) {
    const debut = consent?.createdAt ?? inscritLe
    const resteAdresse = debut ? DELAI_ADRESSE_MS - (now - debut) : 0
    if (resteAdresse <= 0) return res('a-demander', true)
    return res('a-fournir', false, Math.ceil(resteAdresse / JOUR_MS))
  }

  const depuis = consent.firstRequestedAt ?? consent.createdAt ?? now
  const reste = DELAI_REPONSE_MS - (now - depuis)
  if (reste <= 0) return res('sans-reponse', true)
  return res('en-attente', false, Math.ceil(reste / JOUR_MS))
}

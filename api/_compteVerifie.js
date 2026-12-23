// -------------------------------------------------------
// Réviz — « Compte vérifié » (scans, coach, paiement)
// Anti-abus des quotas gratuits : pas de comptes jetables à la chaîne.
// Vérifié = e-mail confirmé (Google et Apple le sont d'office), ou compte
// ouvert via un fournisseur qui vérifie déjà la personne, sans e-mail de
// confirmation à cliquer : Microsoft (popup web) et le claim `reviz_social`
// posé par /api/auth (TikTok, Microsoft dans l'app iOS).
// Tout vient du jeton signé, jamais du client.
// -------------------------------------------------------
import { CONFIRMATION_EXIGEE } from '../src/utils/essaiIA.js'

export function compteVerifie(decoded) {
  if (decoded?.email_verified === true) return true
  if (decoded?.firebase?.sign_in_provider === 'microsoft.com') return true
  return decoded?.reviz_social === true
}

/**
 * Ce compte est-il limité (ou refusé) tant que son e-mail n'est pas confirmé ? Depuis le 22/12,
 * seulement les comptes anonymes de la Battle, créés à volonté : pour les autres, la confirmation
 * n'est plus exigée (CONFIRMATION_EXIGEE, src/utils/essaiIA.js).
 */
export function limiteSansEmail(decoded, { exigee = CONFIRMATION_EXIGEE } = {}) {
  if (decoded?.firebase?.sign_in_provider === 'anonymous') return true
  return exigee && !compteVerifie(decoded)
}

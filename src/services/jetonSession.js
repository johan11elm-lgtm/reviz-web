// -------------------------------------------------------
// Réviz — Le jeton de la session, une fois la session rendue par Firebase
//
// Au chargement de la page (ouverture de l'app, page rechargée), l'écran s'affiche avant que
// Firebase ait relu la session : auth.currentUser est encore vide, et un appel parti à ce moment
// n'a pas de jeton. Le serveur répond 401, et l'élève lisait « Connexion expirée » alors qu'il
// était connecté (127 scans en 28 jours au 22/12, presque tous partis
// au rechargement de la page).
// -------------------------------------------------------
import { auth } from './firebaseConfig.js'

const ATTENTE_MS = 10_000

/**
 * @param {boolean} [neuf]  true : demande un jeton neuf à Firebase
 * @returns {Promise<string|null>} null si personne n'est connecté (ou session illisible)
 */
export async function jetonSession(neuf = false) {
  try {
    if (!auth.currentUser && typeof auth.authStateReady === 'function') {
      let t
      await Promise.race([auth.authStateReady(), new Promise(r => { t = setTimeout(r, ATTENTE_MS) })])
      clearTimeout(t)
    }
    return (await auth.currentUser?.getIdToken(neuf)) ?? null
  } catch { return null }
}

// -------------------------------------------------------
// Réviz — Demande de note App Store (app iPhone uniquement)
//
// La feuille native d'Apple (étoiles, sans quitter l'app), proposée après une
// bonne séance : jamais à la première, jamais deux fois en moins de quatre mois.
// Apple décide seul de l'afficher (trois fois par an au plus par appareil), et
// rien ne dit à l'app si elle s'est montrée : on note seulement qu'on a demandé.
// -------------------------------------------------------
import { Capacitor } from '@capacitor/core'
import { InAppReview } from '@capacitor-community/in-app-review'

const CLE = 'reviz-demande-note'
/** Bonnes séances à avoir faites avant la première demande. */
export const SEANCES_AVANT_NOTE = 3
/** Part d'exercices réussis qui fait une « bonne séance ». */
export const SEUIL_BONNE_SEANCE = 0.8
/** Délai entre deux demandes. */
export const PAUSE_NOTE_MS = 120 * 24 * 3600 * 1000
/** Le temps de voir son score avant que la feuille ne monte. */
export const DELAI_NOTE_MS = 2500

function lire() {
  try { return JSON.parse(localStorage.getItem(CLE) || 'null') ?? {} }
  catch { return {} }
}
function ecrire(etat) {
  try { localStorage.setItem(CLE, JSON.stringify(etat)) } catch { /* stockage plein ou privé */ }
}

export function noteDisponible() {
  return Capacitor.getPlatform?.() === 'ios'
}

/**
 * À appeler en fin de séance. Compte les bonnes séances et, quand les conditions
 * sont réunies, demande la note après un court délai.
 * @returns {boolean} vrai si la demande est partie
 */
export function apresSeance({ score, total, premiere = false, maintenant = Date.now() } = {}) {
  if (!noteDisponible() || premiere || !total) return false
  if (score / total < SEUIL_BONNE_SEANCE) return false
  const etat = lire()
  const bonnes = (etat.bonnes ?? 0) + 1
  const attendre = etat.demandee && maintenant - etat.demandee < PAUSE_NOTE_MS
  if (bonnes < SEANCES_AVANT_NOTE || attendre) {
    ecrire({ ...etat, bonnes })
    return false
  }
  ecrire({ bonnes, demandee: maintenant })
  setTimeout(() => {
    try { Promise.resolve(InAppReview.requestReview()).catch(() => {}) } catch { /* plugin absent */ }
  }, DELAI_NOTE_MS)
  return true
}

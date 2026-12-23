// -------------------------------------------------------
// Réviz — Battement des tâches planifiées (12/12)
//
// Chaque tâche laisse une trace dans taches/{nom} (collection fermée aux clients par la règle par
// défaut de firestore.rules ; seul firebase-admin y accède). Le pilotage la lit et alerte :
//   ROUGE si enCours est resté vrai plus de 10 min, si ok === false, ou si dernierSucces a plus de
//   26 h (ou manque alors que debut a plus de 26 h) ; ORANGE si erreursEtapes n'est pas vide ou si
//   tempsEpuise est vrai. budgetEpuise seul n'alerte pas.
// Champs : jour, debut, fin, enCours, ok, duree, etape, etapeLe, dernierSucces, compteurs,
// erreursEtapes, tempsEpuise, budgetEpuise. Que des dates (ms), des nombres, des booléens et des
// noms d'étapes : jamais d'uid ni d'adresse.
// Une panne de Firestore sur le battement n'empêche jamais la tâche de travailler, sauf le verrou
// du début (debutTache avec verrou) : s'il ne peut pas être lu, la tâche ne tourne pas.
// -------------------------------------------------------
import { jourParis } from '../src/utils/retour.js'

export const COLLECTION = 'taches'
export const RETARD_EN_COURS_MS = 10 * 60 * 1000
export const RETARD_SUCCES_MS = 26 * 60 * 60 * 1000

export const jourDe = ms => jourParis(new Date(ms))

const refDe = (db, nom) => db.collection(COLLECTION).doc(nom)

const champsDebut = (jour, maintenant) => ({
  jour, debut: maintenant, fin: null, enCours: true, ok: null, duree: null,
  etape: 'debut', etapeLe: maintenant, compteurs: {}, erreursEtapes: [], tempsEpuise: false, budgetEpuise: false,
})

/**
 * Début d'une tâche. Avec `verrou`, une seule fois par jour de Paris : si le document dit déjà
 * aujourd'hui, rend { dejaFait: true } sans rien écrire (Vercel peut livrer un cron deux fois).
 * Avec verrou, une panne de Firestore remonte (la tâche ne doit pas tourner à l'aveugle) ;
 * sans verrou, elle est avalée.
 * @returns {Promise<{ dejaFait: boolean }>}
 */
export async function debutTache(db, nom, { maintenant = Date.now(), verrou = true } = {}) {
  const jour = jourDe(maintenant)
  if (!verrou) {
    try {
      await refDe(db, nom).set(champsDebut(jour, maintenant), { merge: true })
    } catch (err) {
      console.error('[battement]', nom, 'debut', err?.message || err)
    }
    return { dejaFait: false }
  }
  const ref = refDe(db, nom)
  return db.runTransaction(async t => {
    const snap = await t.get(ref)
    if (snap.exists && snap.data()?.jour === jour) return { dejaFait: true }
    t.set(ref, champsDebut(jour, maintenant), { merge: true })
    return { dejaFait: false }
  })
}

/** Étape en cours : en cas de coupure, on sait où elle a eu lieu. Ne lève jamais. */
export async function noterEtape(db, nom, etape, { maintenant = Date.now() } = {}) {
  try {
    await refDe(db, nom).set({ etape, etapeLe: maintenant }, { merge: true })
  } catch (err) {
    console.error('[battement]', nom, etape, err?.message || err)
  }
}

/**
 * Fin de la tâche. dernierSucces n'avance que si ok est vrai. Ne lève jamais.
 * @param {{ maintenant?: number, debut: number, ok: boolean, compteurs?: object, erreursEtapes?: string[],
 *   tempsEpuise?: boolean, budgetEpuise?: boolean, etape?: string }} f
 */
export async function finTache(db, nom, { maintenant = Date.now(), debut, ok, compteurs = {}, erreursEtapes = [], tempsEpuise = false, budgetEpuise = false, etape }) {
  try {
    await refDe(db, nom).set({
      fin: maintenant, enCours: false, ok: Boolean(ok), duree: maintenant - debut,
      // En échec, on garde l'étape notée en dernier (là où ça a cassé) au lieu d'écrire « fin ».
      ...(ok || etape ? { etape: etape ?? 'fin', etapeLe: maintenant } : {}),
      compteurs: compteursPropres(compteurs), erreursEtapes: [...erreursEtapes],
      tempsEpuise: Boolean(tempsEpuise), budgetEpuise: Boolean(budgetEpuise),
      ...(ok ? { dernierSucces: maintenant } : {}),
    }, { merge: true })
  } catch (err) {
    console.error('[battement]', nom, 'fin', err?.message || err)
  }
}

/** Que des nombres et des booléens dans les compteurs (rien d'autre ne part dans le battement). */
export function compteursPropres(c) {
  return Object.fromEntries(Object.entries(c ?? {}).filter(([, v]) => typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))))
}

/**
 * Tâches en retard ou coupées, d'après leurs documents de battement (fonction pure).
 * Un document absent (premier déploiement) n'alerte pas.
 * @param {Record<string, object|null|undefined>} docs  nom → données du document
 * @returns {string[]} noms des tâches à signaler
 */
export function tachesEnRetard(docs, maintenant = Date.now()) {
  const enRetard = []
  for (const [nom, d] of Object.entries(docs ?? {})) {
    if (!d) continue
    const coupee = d.enCours === true && Number.isFinite(d.debut) && maintenant - d.debut > RETARD_EN_COURS_MS
    const vieux = Number.isFinite(d.dernierSucces)
      ? maintenant - d.dernierSucces > RETARD_SUCCES_MS
      : Number.isFinite(d.debut) && maintenant - d.debut > RETARD_SUCCES_MS
    if (coupee || vieux) enRetard.push(nom)
  }
  return enRetard
}

/** Lit les documents de battement des tâches nommées (null si absent ou illisible). */
export async function lireBattements(db, noms) {
  const lus = await Promise.all(noms.map(nom => refDe(db, nom).get().then(s => (s.exists ? s.data() : null), () => null)))
  return Object.fromEntries(noms.map((nom, i) => [nom, lus[i]]))
}

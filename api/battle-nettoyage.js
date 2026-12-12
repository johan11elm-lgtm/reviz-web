// -------------------------------------------------------
// Réviz — Nettoyage quotidien des Battles (cron Vercel, voir vercel.json)
//
// Supprime les salons de Realtime Database créés il y a plus d'une heure
// (une partie dure quelques minutes) et les marques de comptage Firestore
// (battlesComptees) de plus de 48 heures. C'est la promesse de la politique
// de confidentialité : une partie disparaît au plus tard 48 heures après sa
// création. Purge aussi les essais sans révision depuis 13 mois (essais/,
// voir api/track.js). Seul Vercel peut l'appeler : il envoie CRON_SECRET dans
// l'en-tête Authorization de ses appels de cron.
// Laisse son battement dans taches/battle-nettoyage (api/_battement.js), même quand tout va
// bien : avant le 12/12, un passage réussi ne laissait aucune trace. Pas de verrou : la
// rejouer le même jour ne fait rien de mal.
// -------------------------------------------------------
import { getDb, getRtdb } from './_firebaseAdmin.js'
import { debutTache, finTache } from './_battement.js'
import { signalerErreur } from './_sentry.js'

export const config = { maxDuration: 60 }

export const AGE_SALON_MS = 60 * 60 * 1000
export const AGE_MARQUE_MS = 48 * 60 * 60 * 1000
const LOT_FIRESTORE = 400
// Durée de vie d'un identifiant de mesure d'audience selon la CNIL : 13 mois.
export const AGE_ESSAI_MS = 395 * 24 * 60 * 60 * 1000

/** @returns {Promise<{ salons: number, marques: number, essais: number }>} ce qui a été supprimé */
export async function nettoyer({ rtdb, db, maintenant = Date.now() }) {
  // Index sur creeLe : database.rules.json (.indexOn).
  const vieux = await rtdb.ref('battles').orderByChild('creeLe').endAt(maintenant - AGE_SALON_MS).get()
  const suppressions = {}
  vieux.forEach(salon => { suppressions[salon.key] = null })
  const salons = Object.keys(suppressions).length
  if (salons) await rtdb.ref('battles').update(suppressions)

  const marques = await db.collection('battlesComptees')
    .where('compteLe', '<', new Date(maintenant - AGE_MARQUE_MS)).get()
  for (let i = 0; i < marques.docs.length; i += LOT_FIRESTORE) {
    const lot = db.batch()
    marques.docs.slice(i, i + LOT_FIRESTORE).forEach(doc => lot.delete(doc.ref))
    await lot.commit()
  }

  const essais = await db.collection('essais')
    .where('derniereRevisionAt', '<', maintenant - AGE_ESSAI_MS).limit(LOT_FIRESTORE).get()
  for (const doc of essais.docs) await db.recursiveDelete(doc.ref)
  return { salons, marques: marques.docs.length, essais: essais.docs.length }
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'UNAUTHORIZED' })
  const debut = Date.now()
  let db = null
  try {
    db = getDb()
    await debutTache(db, 'battle-nettoyage', { maintenant: debut, verrou: false })
    const resultat = await nettoyer({ rtdb: await getRtdb(), db })
    await finTache(db, 'battle-nettoyage', { debut, ok: true, compteurs: resultat })
    return res.status(200).json(resultat)
  } catch (err) {
    console.error('[battle-nettoyage]', err)
    await signalerErreur(err, 'tache:battle-nettoyage')
    if (db) await finTache(db, 'battle-nettoyage', { debut, ok: false, erreursEtapes: ['nettoyer'] })
    return res.status(500).json({ error: 'CLEANUP_FAILED' })
  }
}

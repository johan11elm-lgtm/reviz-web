// -------------------------------------------------------
// Réviz — Quota de scans CÔTÉ SERVEUR (source de vérité)
// Free : 3 scans / semaine (lundi → dimanche, UTC ; 5 jusqu'au 04/12/2026). Premium : illimité.
// Logique pure (testable) + wrappers transaction Firestore.
// -------------------------------------------------------

export const FREE_LIMIT = 3

// Scan d'essai : un compte dont l'email n'est pas encore confirmé peut analyser
// une leçon (une seule fois, jamais remise à zéro) avant qu'on lui demande de
// confirmer. Compté à part dans le même doc usage/{uid} (`sansEmail`).
export const SCANS_SANS_EMAIL = 1

// Début de semaine (lundi 00:00 UTC) pour un timestamp donné.
export function weekStartUTC(nowMs) {
  const d = new Date(nowMs)
  const day = d.getUTCDay() // 0 = dimanche … 6 = samedi
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  d.setUTCHours(0, 0, 0, 0)
  return d.getTime()
}

// Logique PURE : à partir de l'état courant du doc usage, calcule le prochain état.
// current = { count, weekStart, sansEmail? } | null
// sansEmail : compte à l'email non confirmé → seul le scan d'essai passe
// (refus marqué `sansEmail: true` pour répondre EMAIL_NOT_VERIFIED).
export function nextUsageState(current, nowMs, limit = FREE_LIMIT, { sansEmail = false } = {}) {
  const weekStart = weekStartUTC(nowMs)
  const sameWeek = current && current.weekStart === weekStart
  let count = sameWeek ? (current.count || 0) : 0
  const essais = current?.sansEmail || 0
  if (sansEmail && essais >= SCANS_SANS_EMAIL) {
    return { allowed: false, sansEmail: true, used: count, remaining: 0, data: { count, weekStart } }
  }
  if (count >= limit) {
    return { allowed: false, used: count, remaining: 0, data: { count, weekStart } }
  }
  count += 1
  const data = sansEmail ? { count, weekStart, sansEmail: essais + 1 } : { count, weekStart }
  return { allowed: true, used: count, remaining: Math.max(0, limit - count), data }
}

// Wrapper transactionnel : vérifie ET consomme atomiquement (anti double-scan simultané).
export async function consumeQuota({ db, uid, limit = FREE_LIMIT, nowMs = Date.now(), sansEmail = false }) {
  const ref = db.collection('usage').doc(uid)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const state = nextUsageState(snap.exists ? snap.data() : null, nowMs, limit, { sansEmail })
    if (state.allowed) tx.set(ref, state.data, { merge: true })
    return state
  })
}

// Rembourse un scan si l'appel IA échoue pour une raison non imputable à l'élève
// (et le scan d'essai avec, s'il en était un).
export async function refundQuota({ db, uid, nowMs = Date.now(), sansEmail = false }) {
  const ref = db.collection('usage').doc(uid)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists) return
    const data = snap.data()
    const maj = {}
    if (data.weekStart === weekStartUTC(nowMs) && (data.count || 0) > 0) {
      Object.assign(maj, { count: data.count - 1, weekStart: data.weekStart })
    }
    if (sansEmail && (data.sansEmail || 0) > 0) maj.sansEmail = data.sansEmail - 1
    if (Object.keys(maj).length) tx.set(ref, maj, { merge: true })
  })
}

// -------------------------------------------------------
// Ajouts de pages à une leçon existante (04/12) : ils ne coûtent pas de scan,
// mais chacun est une analyse. Compteur à part dans usage/{uid} (`ajouts`,
// `ajoutsSemaine`), remis à zéro chaque lundi : il borne un client modifié,
// l'écran s'arrêtant de lui-même au nombre de pages de l'offre.
// -------------------------------------------------------
export function nextAjoutState(current, nowMs, limit) {
  const semaine = weekStartUTC(nowMs)
  const ajouts = current?.ajoutsSemaine === semaine ? (current.ajouts || 0) : 0
  if (ajouts >= limit) return { allowed: false, data: { ajouts, ajoutsSemaine: semaine } }
  return { allowed: true, data: { ajouts: ajouts + 1, ajoutsSemaine: semaine } }
}

export async function consumeAjout({ db, uid, limit, nowMs = Date.now() }) {
  const ref = db.collection('usage').doc(uid)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const state = nextAjoutState(snap.exists ? snap.data() : null, nowMs, limit)
    if (state.allowed) tx.set(ref, state.data, { merge: true })
    return state
  })
}

export async function refundAjout({ db, uid, nowMs = Date.now() }) {
  const ref = db.collection('usage').doc(uid)
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    const data = snap.exists ? snap.data() : null
    if (data?.ajoutsSemaine === weekStartUTC(nowMs) && (data.ajouts || 0) > 0) tx.set(ref, { ajouts: data.ajouts - 1 }, { merge: true })
  })
}

// -------------------------------------------------------
// Réviz — Lire les profils des élèves par paquets (12/12)
//
// Les étapes de la tâche du soir lisaient users/{uid} un par un, en série : ~100 ms par lecture
// depuis Washington, et des centaines de lectures par soir (api/_tacheSoir.js). db.getAll les lit
// par paquets de PAQUET_PROFILS au plus. Le résultat est une Map uid → instantané ; un uid absent
// de la Map (paquet en panne, ou faux Firestore sans getAll) se relit un par un, comme avant.
// Après une écriture sur un profil, l'appelant retire l'uid de la Map (oublier) : une deuxième
// lecture du même élève dans la boucle voit alors la valeur à jour, comme avant.
// -------------------------------------------------------

export const PAQUET_PROFILS = 300

/**
 * @param {{ collection, getAll? }} db
 * @param {string[]} uids
 * @returns {Promise<Map<string, { exists: boolean, data: () => object }>>}
 */
export async function lireProfils(db, uids) {
  const profils = new Map()
  if (typeof db?.getAll !== 'function') return profils
  const uniques = [...new Set(uids)]
  for (let i = 0; i < uniques.length; i += PAQUET_PROFILS) {
    const paquet = uniques.slice(i, i + PAQUET_PROFILS)
    try {
      const instantanes = await db.getAll(...paquet.map(uid => db.collection('users').doc(uid)))
      instantanes.forEach((s, k) => profils.set(s?.id ?? paquet[k], s))
    } catch { /* ce paquet sera relu un par un dans la boucle */ }
  }
  return profils
}

/** Le profil lu d'avance, sinon une lecture comme avant. */
export function profilDe(profils, uid, ref) {
  return profils.has(uid) ? profils.get(uid) : ref.get()
}

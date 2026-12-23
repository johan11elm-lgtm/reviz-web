// Outils de test pour la lecture des profils par paquets (api/_lireProfils.js).
// Pas un fichier de test : importé par fin-essai, bilan-parent et limite-parent.

/** Instantané figé au moment de la lecture, comme dans Firestore (une écriture ultérieure ne le change pas). */
async function figer(lecture) {
  const s = await lecture
  const copie = s.exists ? structuredClone(s.data()) : undefined
  return { exists: s.exists, data: () => copie }
}

/**
 * Habille un faux Firestore : getAll (lecture par paquets) si demandé, journal des lectures de
 * profils une par une (lus) et par paquets (paquets), et accords en double si demandé (le même
 * élève vu deux fois dans la boucle : la deuxième fois doit voir l'écriture de la première).
 */
export function habiller(db, { getAll = false, doublons = false } = {}) {
  const lus = []
  const paquets = []
  const habille = {
    collectionGroup: nom => ({
      get: async () => {
        const s = await db.collectionGroup(nom).get()
        return { docs: doublons ? [...s.docs, ...s.docs] : s.docs }
      },
    }),
    collection: nom => {
      const c = db.collection(nom)
      return {
        ...c,
        doc: uid => {
          const d = c.doc(uid)
          return { ...d, id: uid, lire: d.get, get: async () => { lus.push(uid); return figer(d.get()) } }
        },
      }
    },
  }
  if (getAll) {
    habille.getAll = async (...refs) => {
      paquets.push(refs.map(r => r.id))
      return Promise.all(refs.map(r => figer(r.lire())))
    }
  }
  return { db: habille, lus, paquets }
}

// -------------------------------------------------------
// Réviz — Profil utilisateur (Firestore)
// -------------------------------------------------------
import { doc, getDoc, setDoc, serverTimestamp, waitForPendingWrites } from 'firebase/firestore';
import { db } from './firebaseConfig';

// Jamais de `plan` ici (sans plan = gratuit) : c'est un champ de facturation, que les règles
// interdisent au client de modifier. Quand la fiche existe déjà (essai devenu compte : lierEssai
// passe avant), l'écriture devient une mise à jour, et elle était refusée en entier (26-29/10).
export async function createUserProfile(uid, profile) {
  const { prenom, email, birthDate, level } = profile;
  await setDoc(
    doc(db, 'users', uid),
    {
      prenom: prenom ?? null,
      email: email ?? null,
      birthDate: birthDate ?? null,
      level: level ?? null,
      createdAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// Au-delà, la fiche reste incertaine (réseau coupé) : lecture ratée, jamais « profil incomplet ».
const ATTENTE_ECRITURES_MS = 5_000;

/** Une lecture simple de la fiche : null si Firestore dit qu'elle n'existe pas. */
export async function lireFiche(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * La fiche de l'élève, relue en cas de doute. Quand l'app écrit dans la fiche au moment où elle la
 * lit (jour d'ouverture, quêtes, agenda), Firestore peut la rendre inexistante ou réduite au champ
 * écrit, sans le signaler. L'app redemandait alors sa date de naissance à un élève inscrit (22/12).
 * Sans date de naissance : on laisse finir les écritures, et la seconde lecture fait foi.
 * Lance si la fiche ne peut pas être lue ou reste incertaine.
 */
export async function getUserProfile(uid) {
  const fiche = await lireFiche(uid);
  if (fiche?.birthDate) return fiche;
  let t;
  const finies = await Promise.race([
    // Refusée au changement de compte : plus rien à attendre, on relit aussi.
    waitForPendingWrites(db).then(() => true, () => true),
    new Promise(r => { t = setTimeout(() => r(false), ATTENTE_ECRITURES_MS); }),
  ]);
  clearTimeout(t);
  if (!finies) throw new Error('FICHE_INCERTAINE');
  return lireFiche(uid);
}

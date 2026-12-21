// Vercel Serverless Function (Node runtime)
// POST /api/send-parental-consent
// Body: { idToken, parentEmail, childName, resultat? } (resultat : score d'un quiz que l'élève montre)
// L'uid est dérivé du token Firebase vérifié — JAMAIS du body.
// Génère un token, le stocke dans Firestore, envoie l'email au parent (Resend, Brevo en secours : api/_fournisseurMail.js).
// L'élève utilise déjà l'app : le parent donne son autorisation depuis l'email.
// Sans case cochée ni autorisation, l'accès finit par être suspendu (src/utils/consent.js).
//
// POST /api/send-parental-consent  Body: { idToken, op: 'lien', resultat? }
// Rend le lien que l'élève envoie à son parent par message quand il ne connaît
// pas son adresse (api/_accordParent.js) : le parent la saisit lui-même sur la
// page de api/approve-consent.js, puis reçoit le même e-mail d'autorisation.
//
// POST /api/send-parental-consent  Body: { idToken, op: 'declarer' }
// L'élève a coché « Un de mes parents est d'accord » (22/12) : la date et la version de la
// phrase sont gardées sur sa demande (declareLe, declareVersion). L'app ne peut pas l'écrire
// elle-même (firestore.rules). L'e-mail du parent devient facultatif : s'il est donné, le
// parent est prévenu et peut confirmer ou refuser ; son refus l'emporte sur la case.
//
// La tâche du soir (relances, rappel du lendemain, bilans…) qui passait par GET ici est
// découpée en trois lots depuis le 12/12 : api/_tacheSoir.js et api/tache-soir-*.js. Elle
// importe d'ici relancerParents, relancerEleves et lienAutorisation. GET répond désormais 405.

import { envoyeurMail } from './_fournisseurMail.js';
import { getDb, getAuthAdmin } from './_firebaseAdmin.js';
import { verifierAdresseParent } from './_adresseParent.js';
import { nouvelleDemande, demandeEnCours, jetonDe, lienPartage, scorePartage, MAX_ENVOIS_LIEN } from './_accordParent.js';
import { DELAI_ADRESSE_MS, DELAI_REPONSE_MS, VERSION_ACCORD_DECLARE, accordDeclare } from '../src/utils/consent.js';
import { isUnder15 } from '../src/utils/levels.js';
import { signalerErreur } from './_sentry.js';

// Un envoi d'email par minute maximum (anti-spam / quota Resend).
const RESEND_THROTTLE_MS = 60 * 1000;
const JOUR_MS = 24 * 60 * 60 * 1000;
// Relance unique, deux jours après la demande : tant que l'élève a encore
// l'app en tête, et 8 jours avant la suspension de l'accès.
export const RELANCE_APRES_MS = 2 * JOUR_MS;
const EXPEDITEUR = 'Réviz <noreply@revizapp.fr>';
// Relances de l'élève sans email parent, en jours depuis l'inscription.
export const PALIERS_ELEVE = [3, 10, 14];

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

/**
 * Prénom affiché dans les e-mails : il vient du client (corps de la requête
 * ou profil users/{uid}, modifiable par l'élève), donc on n'en
 * garde que des lettres, espaces, tirets et apostrophes, 20 caractères au plus.
 * Sinon n'importe quel compte enverrait le texte de son choix (lien compris)
 * signé noreply@revizapp.fr.
 */
export function prenomPourEmail(brut) {
  const propre = String(brut ?? '').normalize('NFC')
    .replace(/[^\p{L}\p{M} '’-]/gu, '')
    .replace(/\s+/g, ' ').trim().slice(0, 20).trim();
  return propre || null;
}

const CLASSE_RE = /^(6|5|4|3)ème$/;
const ID_RE = /^[a-z0-9-]{1,80}$/;

/**
 * Score de quiz envoyé par l'app ({ score, total, chapitre?: { classe, matiere, id } }),
 * validé. Le titre du chapitre est relu dans le catalogue public, jamais pris dans
 * la requête : personne ne fait écrire son propre texte dans un e-mail signé Réviz.
 * @returns {Promise<{ score:number, total:number, titre:string|null }|null>}
 */
export async function resultatQuiz(brut, lireCatalogue = lireCatalogueEnLigne) {
  const score = Number(brut?.score), total = Number(brut?.total);
  if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || total > 50 || score < 0 || score > total) return null;
  let titre = null;
  const ch = brut?.chapitre;
  if (ch && CLASSE_RE.test(ch.classe ?? '') && ID_RE.test(ch.matiere ?? '') && ID_RE.test(ch.id ?? '')) {
    try {
      const cat = await lireCatalogue(ch.classe);
      const m = cat?.matieres?.find(x => x.slug === ch.matiere);
      titre = m?.chapitres?.find(x => x.id === ch.id)?.titre ?? null;
    } catch { titre = null; }
  }
  return { score, total, titre: titre ? String(titre).slice(0, 100) : null };
}

async function lireCatalogueEnLigne(classe) {
  const slug = classe.replace('ème', 'eme');
  const res = await fetch(`https://app.revizapp.fr/programme/${slug}/index.json`, { signal: AbortSignal.timeout(3000) });
  return res.ok ? res.json() : null;
}

export const lienAutorisation = (token, uid) => `https://app.revizapp.fr/api/approve-consent?token=${token}&uid=${uid}`;

/**
 * Email au parent : première demande, ou relance (avec les jours restants).
 * Avec `resultat` ({ score, total, titre? }), l'élève envoie aussi son score de
 * quiz (carte « Montre ça à tes parents ») : il ouvre le mail, la demande
 * d'autorisation suit, inchangée. Avec `declare`, l'élève a coché l'accord de son parent :
 * le mail le dit, demande de confirmer, et n'annonce aucune suspension faute de réponse.
 */
export function mailParent({ prenom, lien, joursRestants = null, resultat = null, declare = false }) {
  const prenomPropre = prenomPourEmail(prenom);
  const safeName = escapeHtml(prenomPropre || 'Votre enfant');
  const relance = joursRestants != null;
  const jours = `${joursRestants} jour${joursRestants > 1 ? 's' : ''}`;
  const score = !relance && resultat ? resultat : null;
  const titre = score?.titre ? escapeHtml(score.titre) : null;
  return {
    subject: relance
      ? `Rappel : votre autorisation pour Réviz (plus que ${jours})`
      : score
        ? `${prenomPropre || 'Votre enfant'} vient d'avoir ${score.score}/${score.total} à un quiz sur Réviz`
        : 'Votre enfant utilise Réviz : votre autorisation',
    html: `
        <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h1 style="font-size: 24px; color: #1A1A1A;">Réviz</h1>
          ${score ? `
          <div style="background: #FFE6D2; border-radius: 14px; padding: 18px 20px; margin: 8px 0 20px;">
            <p style="margin: 0 0 6px; font-size: 13px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; color: #8A5A36;">${safeName} voulait vous montrer ça</p>
            <p style="margin: 0; font-size: 30px; font-weight: 800; color: #1B1A23;">${score.score} / ${score.total}</p>
            <p style="margin: 4px 0 0; font-size: 15px; color: #444;">${titre ? `au quiz sur <strong>${titre}</strong>` : 'à son quiz'}, juste maintenant.</p>
          </div>` : ''}
          <p style="color: #444; font-size: 16px; line-height: 1.5;">
            ${relance
              ? `<strong>${safeName}</strong> utilise <strong>Réviz</strong>, une application d'aide à la révision pour les collégiens et les lycéens, et attend toujours votre autorisation.`
              : `<strong>${safeName}</strong> vient de commencer à utiliser <strong>Réviz</strong>,
            une application d'aide à la révision pour les collégiens et les lycéens.`}
          </p>
          <p style="color: #444; font-size: 15px; line-height: 1.5;">
            ${relance
              ? `Sans votre autorisation d'ici ${jours}, son accès sera suspendu. Un clic suffit.`
              : declare
                ? `Votre enfant a indiqué avoir moins de 15 ans, et que vous étiez d'accord. La réglementation française
            (RGPD et loi Informatique et Libertés) demande l'autorisation d'un parent :
            confirmez-la d'un clic. Vous n'êtes pas d'accord ? Dites-le sur la même page, et son accès sera suspendu.`
                : `Votre enfant a indiqué avoir moins de 15 ans. La réglementation française
            (RGPD et loi Informatique et Libertés) demande l'autorisation d'un parent.
            Un clic suffit.`}
          </p>
          <div style="background: #F7F7F5; border-radius: 12px; padding: 16px; margin: 24px 0;">
            <p style="margin: 0; font-size: 14px; color: #666;">
              <strong>Ce que l'application collecte :</strong><br/>
              Prénom, adresse email, date de naissance, classe et leçons scannées (texte uniquement).
            </p>
          </div>
          <a href="${lien}" style="display: inline-block; background: #1A1A1A; color: white; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 15px;">Donner mon autorisation</a>
          <p style="color: #888; font-size: 13px; margin-top: 24px;">
            ${relance
              ? 'Vous confirmerez sur la page qui s\'ouvre.<br/>'
              : declare
                ? 'Vous confirmerez sur la page qui s\'ouvre. Ce lien est valable 10 jours.<br/>'
                : 'Vous confirmerez sur la page qui s\'ouvre. Ce lien est valable 10 jours.<br/>Sans votre autorisation sous 10 jours, l\'accès de votre enfant à Réviz est suspendu.<br/>'}<br/>
            <a href="https://app.revizapp.fr/legal/confidentialite" style="color: #888;">Politique de confidentialité</a>
          </p>
        </div>
      `,
  };
}

/**
 * Relance une fois chaque parent sans réponse depuis RELANCE_APRES_MS, tant que
 * l'accès de l'enfant n'est pas encore suspendu. Le lien de la demande reste
 * valable (10 jours depuis le dernier envoi), on le renvoie tel quel.
 * @returns {Promise<{ relances: number }>}
 */
export async function relancerParents({ db, envoyer, maintenant = Date.now() }) {
  // Pas de filtre côté Firestore : une requête de groupe filtrée demanderait un
  // index à publier. Les demandes en cours se comptent en dizaines.
  const demandes = await db.collectionGroup('parentalConsent').get();
  let relances = 0;
  for (const doc of demandes.docs) {
    if (envoyer.epuise?.()) break;
    const d = doc.data();
    if (d.status !== 'pending' || !demandeEnCours(d) || !d.parentEmail || d.relanceLe) continue;
    // Accord coché par l'élève : rien n'est suspendu sans réponse, donc pas de rappel au parent.
    // Parent qui a déjà dit non (demande renvoyée depuis) : on n'insiste pas.
    if (accordDeclare(d) || d.refusedAt) continue;
    const age = maintenant - (d.firstRequestedAt ?? d.createdAt ?? maintenant);
    if (age < RELANCE_APRES_MS || age >= DELAI_REPONSE_MS) continue;
    // Adresse rejetée (rebond, blocage) : rien ne partira, inutile de lire le profil.
    if (envoyer.ecartee?.(d.parentEmail)) continue;

    const uid = doc.ref.parent.parent.id;
    const profil = await db.collection('users').doc(uid).get().catch(() => null);
    const mail = mailParent({
      prenom: profil?.exists ? profil.data()?.prenom : null,
      lien: lienAutorisation(jetonDe(uid, d), uid),
      joursRestants: Math.ceil((DELAI_REPONSE_MS - age) / JOUR_MS),
    });
    try {
      await envoyer({ from: EXPEDITEUR, to: d.parentEmail, ...mail });
      await doc.ref.update({ relanceLe: maintenant });
      relances++;
    } catch (err) {
      console.error('[relance-parent]', uid, err?.message || err);
    }
  }
  return { relances };
}

/** Email à l'élève qui n'a pas encore coché l'accord d'un parent. */
export function mailEleve({ prenom, joursRestants }) {
  const safeName = escapeHtml(prenomPourEmail(prenom) || '');
  const dernier = joursRestants <= 1;
  const jours = `${joursRestants} jour${joursRestants > 1 ? 's' : ''}`;
  return {
    subject: dernier
      ? 'Dernier jour : ton compte Réviz sera mis en pause demain'
      : `Plus que ${jours} pour garder ton compte Réviz`,
    html: `
        <div style="font-family: -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h1 style="font-size: 24px; color: #1A1A1A;">Réviz</h1>
          <p style="color: #444; font-size: 16px; line-height: 1.5;">
            ${safeName ? `Salut <strong>${safeName}</strong>,` : 'Salut,'}
          </p>
          <p style="color: #444; font-size: 16px; line-height: 1.5;">
            Comme tu as moins de 15 ans, un de tes parents doit être d'accord pour que tu utilises Réviz.
            ${dernier
              ? 'C\'est le <strong>dernier jour</strong> pour nous le confirmer : sinon, ton compte sera mis en pause demain.'
              : `Il te reste <strong>${jours}</strong> pour nous le confirmer. Sinon, ton compte sera mis en pause.`}
          </p>
          <p style="color: #444; font-size: 15px; line-height: 1.5;">
            Demande-lui, puis confirme-le dans Réviz. Ça prend dix secondes, et tu gardes tout ce que tu as révisé.
          </p>
          <a href="https://app.revizapp.fr/consent-pending" style="display: inline-block; background: #1A1A1A; color: white; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 15px;">Confirmer l'accord de mon parent</a>
          <p style="color: #888; font-size: 13px; margin-top: 24px;">
            <a href="https://app.revizapp.fr/legal/confidentialite" style="color: #888;">Politique de confidentialité</a>
          </p>
        </div>
      `,
  };
}

/**
 * Relance les élèves de moins de 15 ans qui n'ont pas encore coché l'accord
 * d'un parent (ni donné son email) : un email par palier (PALIERS_ELEVE) atteint, jamais deux le
 * même jour (un palier manqué est rattrapé par le suivant, pas en double).
 * @param {{ db, envoyer, emailDe:(uid:string)=>Promise<string|null>, maintenant?:number }} p
 * @returns {Promise<{ relancesEleves: number }>}
 */
export async function relancerEleves({ db, envoyer, emailDe, maintenant = Date.now() }) {
  const demandes = await db.collectionGroup('parentalConsent').get();
  let relancesEleves = 0;
  for (const doc of demandes.docs) {
    if (envoyer.epuise?.()) break;
    const d = doc.data();
    if (d.status !== 'pending' || d.parentEmail || !d.createdAt || accordDeclare(d)) continue;
    const age = maintenant - d.createdAt;
    if (age >= DELAI_ADRESSE_MS) continue;
    const faits = Array.isArray(d.relancesEleve) ? d.relancesEleve : [];
    const atteints = PALIERS_ELEVE.filter(p => age >= p * JOUR_MS);
    const palier = atteints[atteints.length - 1];
    if (palier == null || faits.includes(palier)) continue;

    const uid = doc.ref.parent.parent.id;
    try {
      const profil = await db.collection('users').doc(uid).get().catch(() => null);
      // Le rappel du lendemain (api/_rappels.js) a déjà demandé l'adresse du
      // parent : pas de deuxième demande à J+3, la suivante attend J+10.
      if (palier === 3 && profil?.exists && profil.data()?.rappelJ1Le) {
        await doc.ref.update({ relancesEleve: [...new Set([...faits, ...atteints])] });
        continue;
      }
      const to = await emailDe(uid);
      if (!to) continue;
      const mail = mailEleve({
        prenom: profil?.exists ? profil.data()?.prenom : null,
        joursRestants: Math.ceil((DELAI_ADRESSE_MS - age) / JOUR_MS),
      });
      await envoyer({ from: EXPEDITEUR, to, ...mail });
      await doc.ref.update({ relancesEleve: [...new Set([...faits, ...atteints])] });
      relancesEleves++;
    } catch (err) {
      console.error('[relance-eleve]', uid, err?.message || err);
    }
  }
  return { relancesEleves };
}

/**
 * Enregistre une demande d'autorisation et envoie l'e-mail au parent. Sert à la
 * demande faite par l'élève (il tape l'adresse) comme à celle du lien partagé
 * (le parent tape la sienne, api/approve-consent.js).
 * @param {{ db, uid:string, email:string, prenom?:string|null, resultat?:object|null,
 *   envoyer:(mail:object)=>Promise<any>, maintenant?:number, secret?:string, viaLien?:boolean }} p
 * @returns {Promise<{ ok?:true, alreadyApproved?:true, rateLimited?:true, tropDEnvois?:true, echec?:'adresse'|'envoi' }>}
 */
export async function enregistrerDemande({ db, uid, email, prenom = null, resultat = null, envoyer, maintenant = Date.now(), secret = process.env.CRON_SECRET, viaLien = false }) {
  const docRef = db.collection('users').doc(uid)
    .collection('parentalConsent').doc('consent');
  const existing = await docRef.get();
  const d = existing.exists ? existing.data() : null;

  if (d) {
    // Déjà approuvé : ne JAMAIS réinitialiser à 'pending' (anti-lockout), ni renvoyer d'email.
    if (d.status === 'approved') return { alreadyApproved: true };
    // Throttle anti-spam : un envoi par minute maximum. Uniquement si un
    // email a réellement été envoyé (demande en cours) : le doc 'pending' posé
    // au signup (AuthContext) n'en a pas et ne doit pas retarder
    // le tout premier envoi du tunnel d'inscription.
    if (demandeEnCours(d) && d.createdAt && maintenant - d.createdAt < RESEND_THROTTLE_MS) return { rateLimited: true };
    // Le lien partagé circule hors de l'app : nombre d'e-mails plafonné.
    if (viaLien && (d.lienEnvois ?? 0) >= MAX_ENVOIS_LIEN) return { tropDEnvois: true };
  }

  const { champs, jeton } = nouvelleDemande(uid, { secret });
  // Accord coché par l'élève : gardé, sauf après un refus du parent (c'est lui qui décide alors).
  const declare = accordDeclare(d);
  await docRef.set({
    parentEmail: email,
    status: 'pending',
    ...champs,
    createdAt: maintenant,
    // Début du délai de réponse : conservé d'un renvoi à l'autre, sinon
    // chaque renvoi (ou un refus suivi d'un renvoi) rouvrirait le délai.
    firstRequestedAt: d?.firstRequestedAt ?? maintenant,
    // Une seule relance par demande, même si l'élève renvoie entre-temps.
    ...(d?.relanceLe ? { relanceLe: d.relanceLe } : {}),
    // Suivi du lien partagé : quand il a été préparé pour l'élève, combien d'e-mails en sont partis.
    ...(d?.lienCreeLe ? { lienCreeLe: d.lienCreeLe } : {}),
    ...(viaLien || d?.lienEnvois ? { lienEnvois: (d?.lienEnvois ?? 0) + (viaLien ? 1 : 0) } : {}),
    ...(declare ? { declareLe: d.declareLe, declareVersion: d.declareVersion ?? null } : {}),
    // Un parent a déjà dit non : gardé, pour que l'élève ne puisse plus répondre à sa place.
    ...(d?.refusedAt ? { refusedAt: d.refusedAt } : {}),
  });

  // L'envoyeur ne lève pas d'exception : il rend { data, error } (api/_fournisseurMail.js).
  // Avant le 09/12, une erreur passait inaperçue : l'élève lisait « e-mail envoyé » pour rien.
  let envoi;
  try {
    envoi = await envoyer({
      from: EXPEDITEUR,
      to: email,
      ...mailParent({ prenom, lien: lienAutorisation(jeton, uid), resultat, declare }),
    });
  } catch (err) {
    envoi = { error: { name: 'exception', message: err?.message || String(err) } };
  }
  if (envoi?.error) {
    console.error('[send-parental-consent:envoi]', uid, envoi.error.name, envoi.error.message);
    // La demande redevient ce qu'elle était : sinon l'élève attendrait un e-mail jamais parti,
    // et le délai de réponse courrait sans que le parent ait rien reçu.
    await (d ? docRef.set(d) : docRef.delete()).catch(() => {});
    return { echec: REFUS_ADRESSE.has(envoi.error.name) ? 'adresse' : 'envoi' };
  }
  return { ok: true };
}

/**
 * L'élève a coché « Un de mes parents est d'accord ». Jamais après un refus du parent : lui seul
 * peut revenir dessus. La première déclaration est gardée, une nouvelle ne la réécrit pas.
 * @returns {Promise<'declare'|'deja'|'refuse'|'sans-objet'>}
 */
export async function declarerAccord({ db, uid, maintenant = Date.now() }) {
  const refEleve = db.collection('users').doc(uid);
  const ref = refEleve.collection('parentalConsent').doc('consent');
  const snap = await ref.get();
  const declaration = { declareLe: maintenant, declareVersion: VERSION_ACCORD_DECLARE };
  if (!snap.exists) {
    // Pas de trace 'pending' (écriture ratée à l'inscription) : la date de naissance dit s'il en faut une.
    const profil = await refEleve.get();
    if (!isUnder15(profil.exists ? profil.data()?.birthDate : null)) return 'sans-objet';
    await ref.set({ status: 'pending', createdAt: maintenant, ...declaration });
    return 'declare';
  }
  const d = snap.data() ?? {};
  if (d.status === 'approved' || accordDeclare(d)) return 'deja';
  if (d.status === 'refused' || d.refusedAt) return 'refuse';
  await ref.update(declaration);
  return 'declare';
}

// Refus des fournisseurs qui viennent de l'adresse elle-même.
const REFUS_ADRESSE = new Set(['validation_error', 'invalid_to_address']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });

  const { idToken, parentEmail, childName, resultat: resultatBrut, op } = req.body ?? {};
  if (!idToken) return res.status(401).json({ error: 'UNAUTHORIZED' });
  const lien = op === 'lien';
  const declarer = op === 'declarer';
  if (!lien && !declarer && (!parentEmail || !childName)) return res.status(400).json({ error: 'MISSING_FIELDS' });

  const email = String(parentEmail ?? '').trim();
  if (!lien && !declarer && !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'INVALID_PARENT_EMAIL' });

  // 1. Authentification : l'uid provient du token vérifié, jamais du body.
  let decoded;
  try {
    decoded = await getAuthAdmin().verifyIdToken(idToken);
  } catch {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
  const uid = decoded.uid;
  // Les invités de la Battle sont des comptes anonymes jetables : ils ne
  // doivent pas pouvoir envoyer d'e-mails.
  if (decoded.firebase?.sign_in_provider === 'anonymous') {
    return res.status(403).json({ error: 'ANONYMOUS' });
  }

  // Case « Un de mes parents est d'accord ».
  if (declarer) {
    try {
      const r = await declarerAccord({ db: getDb(), uid });
      if (r === 'refuse') return res.status(403).json({ error: 'PARENT_A_REFUSE' });
      return res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[send-parental-consent:declarer]', err?.message || err);
      await signalerErreur(err, 'send-parental-consent:declarer');
      return res.status(500).json({ error: 'INTERNAL' });
    }
  }

  // Lien à partager : rien n'est envoyé ici, le parent saisira son adresse sur la page du lien.
  if (lien) {
    try {
      const docRef = getDb().collection('users').doc(uid).collection('parentalConsent').doc('consent');
      const existing = await docRef.get();
      const d = existing.exists ? existing.data() : null;
      if (d?.status === 'approved') return res.status(200).json({ ok: true, alreadyApproved: true });
      const url = lienPartage(uid, { resultat: scorePartage(resultatBrut) });
      if (!url) return res.status(503).json({ error: 'LIEN_INDISPONIBLE' });
      // Trace pour la mesure : la première fois que le lien a été préparé pour cet élève (l'app
      // le demande à l'affichage du bouton, pas au toucher). Seulement si le document existe :
      // en créer un ici sans date de départ fausserait le délai des 15 jours.
      if (d && !d.lienCreeLe) await docRef.update({ lienCreeLe: Date.now() }).catch(() => {});
      return res.status(200).json({ ok: true, lien: url });
    } catch (err) {
      console.error('[send-parental-consent:lien]', err?.message || err);
      await signalerErreur(err, 'send-parental-consent:lien');
      return res.status(500).json({ error: 'INTERNAL' });
    }
  }

  // 2. Effort raisonnable (art. 8(2) RGPD) : le parent ne peut pas être l'enfant.
  if (decoded.email && decoded.email.toLowerCase() === email.toLowerCase()) {
    return res.status(400).json({ error: 'PARENT_EMAIL_IS_CHILD' });
  }

  // 3. Une adresse qui ne peut rien recevoir (« gmail..com », domaine inexistant) : refusée tout de suite.
  const verif = await verifierAdresseParent(email);
  if (!verif.ok) return res.status(400).json({ error: 'INVALID_PARENT_EMAIL', raison: verif.raison, suggestion: verif.suggestion });

  try {
    const r = await enregistrerDemande({
      db: getDb(), uid, email, prenom: childName, resultat: await resultatQuiz(resultatBrut),
      envoyer: envoyeurMail(),
    });
    if (r.alreadyApproved) return res.status(200).json({ ok: true, alreadyApproved: true });
    if (r.rateLimited) return res.status(429).json({ error: 'RATE_LIMITED' });
    if (r.echec === 'adresse') return res.status(400).json({ error: 'INVALID_PARENT_EMAIL', raison: 'refusee' });
    if (r.echec) return res.status(502).json({ error: 'EMAIL_NOT_SENT' });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[send-parental-consent]', err?.message || err);
    await signalerErreur(err, 'send-parental-consent');
    return res.status(500).json({ error: 'INTERNAL' });
  }
}

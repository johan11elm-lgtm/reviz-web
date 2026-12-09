// Vercel Serverless Function (Node runtime)
// POST /api/send-parental-consent
// Body: { idToken, parentEmail, childName, resultat? } (resultat : score d'un quiz que l'élève montre)
// L'uid est dérivé du token Firebase vérifié — JAMAIS du body.
// Génère un token, le stocke dans Firestore, envoie l'email au parent (Resend, Brevo en secours : api/_fournisseurMail.js).
// L'élève utilise déjà l'app : le parent donne son autorisation depuis l'email.
// Sans autorisation sous 10 jours (src/utils/consent.js), l'accès est suspendu.
//
// POST /api/send-parental-consent  Body: { idToken, op: 'lien', resultat? }
// Rend le lien que l'élève envoie à son parent par message quand il ne connaît
// pas son adresse (api/_accordParent.js) : le parent la saisit lui-même sur la
// page de api/approve-consent.js, puis reçoit le même e-mail d'autorisation.
//
// GET /api/send-parental-consent (cron Vercel quotidien, voir vercel.json)
// Relance une fois les parents qui n'ont pas répondu au bout de 2 jours, et
// relance les élèves qui n'ont pas encore donné l'email d'un parent (« Plus
// tard ») à J+3, J+10 et J+14 avant la mise en pause du compte (J+3 sauté si
// le rappel du lendemain l'a déjà demandée). Envoie aussi
// le rappel du lendemain : première session ou compte créé la veille
// (api/_rappels.js), et le bilan des premiers jours au parent, à J+3
// (api/_bilanParent.js). Greffé
// ici plutôt que dans une 13e fonction (limite du plan Vercel Hobby). Seul
// Vercel peut l'appeler : il envoie CRON_SECRET dans l'en-tête Authorization.

import { finirPassExpires } from './_passFin.js';
import { envoyerBlackFridayParents } from './_blackFridayParent.js';
// Mails du Black Friday par passage du cron (le quota quotidien est partagé, voir BUDGET_*).
const PLAFOND_BLACK_FRIDAY = 60;
import { envoyeurMail } from './_fournisseurMail.js';
import { envoiBorne, adressesRejetees, adressesBloqueesBrevo, BUDGET_PAR_DEFAUT, BUDGET_AVEC_BREVO, PLAFOND_RELANCES_PARENTS, PLAFOND_RELANCES_ELEVES, PART_RELANCES_SANS_BREVO } from './_envoiMails.js';
import { getDb, getAuthAdmin } from './_firebaseAdmin.js';
import { verifierAdresseParent } from './_adresseParent.js';
import { nouvelleDemande, demandeEnCours, jetonDe, lienPartage, scorePartage, MAX_ENVOIS_LIEN } from './_accordParent.js';
import { DELAI_ADRESSE_MS, DELAI_REPONSE_MS } from '../src/utils/consent.js';
import { relancerLendemain } from './_rappels.js';
import { envoyerBilansParent } from './_bilanParent.js';
import { envoyerLimitesParent } from './_limiteParent.js';
import { envoyerFinsEssai } from './_finEssai.js';
import { lienEspaceParent, versionLiens } from './_espaceParent.js';
import { envoyerNotifs, preparerEnvoi } from './_push.js';
import { lienOffrir } from './_demandePlus.js'
import { VENTES_OUVERTES } from './_lancement.js'

export const config = { maxDuration: 60 };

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
 * d'autorisation suit, inchangée.
 */
export function mailParent({ prenom, lien, joursRestants = null, resultat = null }) {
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
    const age = maintenant - (d.firstRequestedAt ?? d.createdAt ?? maintenant);
    if (age < RELANCE_APRES_MS || age >= DELAI_REPONSE_MS) continue;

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

/** Email à l'élève qui n'a pas encore donné l'adresse d'un parent. */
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
            Comme tu as moins de 15 ans, un de tes parents doit donner son accord pour que tu utilises Réviz.
            ${dernier
              ? 'C\'est le <strong>dernier jour</strong> pour nous donner son email : sans lui, ton compte sera mis en pause demain.'
              : `Il te reste <strong>${jours}</strong> pour nous donner son email. Sans lui, ton compte sera mis en pause.`}
          </p>
          <p style="color: #444; font-size: 15px; line-height: 1.5;">
            Ça prend 30 secondes : tu tapes son adresse, il reçoit un email avec un bouton pour accepter. Tu gardes tout ce que tu as révisé.
            Tu ne connais pas son adresse ? Tu peux aussi lui envoyer un lien par message, depuis le même écran.
          </p>
          <a href="https://app.revizapp.fr/consent-pending" style="display: inline-block; background: #1A1A1A; color: white; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 15px;">Donner l'email de mon parent</a>
          <p style="color: #888; font-size: 13px; margin-top: 24px;">
            <a href="https://app.revizapp.fr/legal/confidentialite" style="color: #888;">Politique de confidentialité</a>
          </p>
        </div>
      `,
  };
}

/**
 * Relance les élèves de moins de 15 ans qui n'ont pas encore donné l'email
 * d'un parent : un email par palier (PALIERS_ELEVE) atteint, jamais deux le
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
    if (d.status !== 'pending' || d.parentEmail || !d.createdAt) continue;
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
  });

  // L'envoyeur ne lève pas d'exception : il rend { data, error } (api/_fournisseurMail.js).
  // Avant le 09/12, une erreur passait inaperçue : l'élève lisait « e-mail envoyé » pour rien.
  let envoi;
  try {
    envoi = await envoyer({
      from: EXPEDITEUR,
      to: email,
      ...mailParent({ prenom, lien: lienAutorisation(jeton, uid), resultat }),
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

// Refus des fournisseurs qui viennent de l'adresse elle-même.
const REFUS_ADRESSE = new Set(['validation_error', 'invalid_to_address']);

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers?.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'UNAUTHORIZED' });
    try {
      // Borné (api/_envoiMails.js) : le quota de Resend doit laisser passer les e-mails de la soirée.
      // Avec Brevo (api/_fournisseurMail.js), le lot part chez Brevo (300/jour) et Resend reste libre.
      const avecBrevo = Boolean(process.env.BREVO_API_KEY);
      const budget = Number(process.env.BUDGET_MAILS_CRON) || (avecBrevo ? BUDGET_AVEC_BREVO : BUDGET_PAR_DEFAUT);
      const [rejeteesResend, bloqueesBrevo] = await Promise.all([adressesRejetees(), adressesBloqueesBrevo()]);
      const envoyer = envoiBorne(envoyeurMail({ lot: true }), {
        budget,
        rejetees: new Set([...rejeteesResend, ...bloqueesBrevo]),
      });
      // Priorités (18/11) : les relances de l'accord parental sont nombreuses (jusqu'à ~200 par jour)
      // et passaient en premier sans limite. Chacune a désormais son plafond, et le reste du budget
      // revient aux envois rares qui suivent.
      const partRelances = n => avecBrevo ? n : Math.floor(budget * PART_RELANCES_SANS_BREVO);
      const db = getDb();
      // Les notifications d'abord : elles ne coûtent rien et ne dépendent pas du quota de Resend.
      // Jusqu'au 15/11 elles venaient en dernier et la tâche, coupée à 60 s, ne les atteignait
      // jamais. Le rappel J+1 par e-mail saute ensuite qui a été notifié aujourd'hui.
      // Pass brevet arrivés à leur fin (api/_passFin.js) : avant le reste, sans e-mail.
      const passFin = await finirPassExpires({ db }).catch(err => { console.error('[pass]', err?.message || err); return { passFinis: 0 }; });
      const pousser = await preparerEnvoi();
      const push = pousser
        ? await envoyerNotifs({ db, envoyer: pousser }).catch(err => { console.error('[push]', err?.message || err); return { notifs: 0 }; })
        : { notifs: 0, pushSansCle: true };
      // Fin de l'essai Réviz+ en tête des e-mails : c'est le seul jour possible pour ce mot (quelques
      // envois par jour), et il ne touche que des parents ayant donné leur accord, jamais relancés.
      // Le bilan et la limite, plus bas, se taisent le jour où il part.
      const finsEssai = await envoyerFinsEssai({ db, envoyer, auth: getAuthAdmin(), lienOffrir: VENTES_OUVERTES ? uid => lienOffrir(uid) : null })
        .catch(err => { console.error('[fin-essai]', err?.message || err); return { finsEssaiParent: 0 }; });
      const parents = await relancerParents({ db, envoyer: envoyer.plafond(partRelances(PLAFOND_RELANCES_PARENTS)) });
      const emailDe = uid => getAuthAdmin().getUser(uid).then(u => u.email || null, () => null);
      const eleves = await relancerEleves({ db, envoyer: envoyer.plafond(partRelances(PLAFOND_RELANCES_ELEVES)), emailDe });
      // Un échec du rappel J+1 ne doit pas masquer les relances déjà faites.
      const lendemain = await relancerLendemain({ db, envoyer, emailDe, auth: getAuthAdmin() })
        .catch(err => { console.error('[rappel-j1]', err?.message || err); return { rappelsJ1: 0 }; });
      // Après les relances : un parent relancé aujourd'hui n'a pas son bilan le même jour.
      const bilans = await envoyerBilansParent({ db, envoyer, lienAutorisation, lienEspace: (uid, u) => lienEspaceParent(uid, { version: versionLiens(u) }), lienOffrir: VENTES_OUVERTES ? uid => lienOffrir(uid) : null, auth: getAuthAdmin() })
        .catch(err => { console.error('[bilan-parent]', err?.message || err); return { bilansParent: 0 }; });
      // Après le bilan : un parent qui l'a reçu aujourd'hui n'a pas ce mot le même jour.
      const limites = await envoyerLimitesParent({ db, envoyer, auth: getAuthAdmin() })
        .catch(err => { console.error('[limite-parent]', err?.message || err); return { limitesParent: 0 }; });
      // Black Friday (27-30/11, api/_blackFridayParent.js) : une fois par parent, en dernier (après les
      // mails attendus : relances, bilans, limites) et plafonné ; le reste part les jours suivants.
      const blackFriday = await envoyerBlackFridayParents({ db, envoyer: envoyer.plafond(PLAFOND_BLACK_FRIDAY), auth: getAuthAdmin(), lienOffrir: VENTES_OUVERTES ? uid => lienOffrir(uid) : null })
        .catch(err => { console.error('[black-friday]', err?.message || err); return { blackFridayParents: 0 }; });
      const bilan = { ...passFin, ...blackFriday, ...parents, ...eleves, ...lendemain, ...finsEssai, ...bilans, ...limites, ...push, emails: envoyer.compte(), budget, budgetEpuise: envoyer.epuise(), adressesEcartees: rejeteesResend.size + bloqueesBrevo.size };
      // Une ligne par passage dans les journaux de Vercel : jusqu'ici, un budget épuisé coupait la suite sans laisser de trace.
      console.log('[tache-17h]', JSON.stringify(bilan));
      return res.status(200).json(bilan);
    } catch (err) {
      console.error('[relance-parent]', err?.message || err);
      return res.status(500).json({ error: 'RELANCE_FAILED' });
    }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });

  const { idToken, parentEmail, childName, resultat: resultatBrut, op } = req.body ?? {};
  if (!idToken) return res.status(401).json({ error: 'UNAUTHORIZED' });
  const lien = op === 'lien';
  if (!lien && (!parentEmail || !childName)) return res.status(400).json({ error: 'MISSING_FIELDS' });

  const email = String(parentEmail ?? '').trim();
  if (!lien && !/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'INVALID_PARENT_EMAIL' });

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
    return res.status(500).json({ error: 'INTERNAL' });
  }
}

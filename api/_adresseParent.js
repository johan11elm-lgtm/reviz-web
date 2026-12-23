// -------------------------------------------------------
// Réviz — L'adresse du parent peut-elle recevoir un e-mail ? (09/12)
// Une adresse tapée de travers (« gmail..com », « hotamil.fr », « gmail.vom ») était acceptée :
// l'e-mail d'autorisation ne partait nulle part, l'élève voyait « envoyé » et son compte se
// bloquait au bout de 10 jours. On refuse ce qui ne peut rien recevoir : une forme impossible,
// ou un domaine qui n'existe pas ou n'a aucun serveur de messagerie. Un DNS lent ou en panne ne
// bloque jamais : dans le doute, l'adresse passe.
// -------------------------------------------------------

import { promises as dnsParDefaut } from 'node:dns';
import { adresseImpossible, domaineConnu, suggererEmail } from '../src/utils/adresseEmail.js';

const DELAI_DNS_MS = 1500;
// Réponses qui disent « ce domaine n'existe pas » ou « il n'a pas cet enregistrement ».
const ABSENT = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

/** 'absent' si le DNS répond qu'il n'y a rien, 'present' s'il trouve, 'inconnu' sinon (délai, panne). */
async function chercher(resoudre, domaine) {
  let minuteur;
  const delai = new Promise(r => { minuteur = setTimeout(() => r('inconnu'), DELAI_DNS_MS); });
  const reponse = resoudre(domaine).then(
    l => (Array.isArray(l) && l.length ? 'present' : 'absent'),
    err => (ABSENT.has(err?.code) ? 'absent' : 'inconnu'),
  );
  try { return await Promise.race([reponse, delai]); } finally { clearTimeout(minuteur); }
}

/**
 * @param {string} email
 * @param {{ dns?: { resolveMx: Function, resolve4: Function, resolve6: Function } }} [o]
 * @returns {Promise<{ ok: true } | { ok: false, raison: 'forme'|'gmail'|'domaine', suggestion: string|null }>}
 */
export async function verifierAdresseParent(email, { dns = dnsParDefaut } = {}) {
  const suggestion = suggererEmail(email);
  const raison = adresseImpossible(email);
  if (raison) return { ok: false, raison, suggestion };
  if (domaineConnu(email)) return { ok: true };

  const domaine = String(email).trim().toLowerCase().split('@').pop();
  const mx = await chercher(d => dns.resolveMx(d), domaine);
  if (mx !== 'absent') return { ok: true };
  // Sans MX, la messagerie se rabat sur l'adresse du domaine lui-même (RFC 5321).
  const [a, aaaa] = await Promise.all([
    chercher(d => dns.resolve4(d), domaine),
    chercher(d => dns.resolve6(d), domaine),
  ]);
  if (a === 'absent' && aaaa === 'absent') return { ok: false, raison: 'domaine', suggestion };
  return { ok: true };
}

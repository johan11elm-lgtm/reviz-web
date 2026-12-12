// -------------------------------------------------------
// Réviz — Erreurs serveur et battements de tâches vers Sentry, sans SDK (fetch seul, 12/12)
//
// Muet sans SENTRY_DSN. Ne lève jamais, n'attend jamais plus de 1,5 s.
// Ne jamais lui passer d'uid, d'adresse ni de corps de requête : seulement l'erreur et une
// étiquette fixe écrite dans le code. Le message de l'erreur passe quand même par nettoyer(),
// car une erreur Firestore peut citer un chemin users/<uid>.
// Pas de champ user, request, en-têtes ni IP dans l'événement.
// On n'intercepte PAS console.error : plusieurs lignes du code y écrivent l'uid en clair.
// -------------------------------------------------------
import { randomUUID } from 'node:crypto'

const DELAI_MS = 1500

/**
 * DSN lu à chaque appel (pas au chargement du module) : https://<clé>@<hôte>/<projet>.
 * Accepte un chemin avant l'identifiant du projet et l'ancien format « clé:secret@ ».
 * @returns {{ base: string, cle: string }|null}
 */
export function lireDsn(dsn = process.env.SENTRY_DSN) {
  const m = String(dsn ?? '').trim().match(/^(https?):\/\/([^@:/]+)(?::[^@/]*)?@([^/]+)((?:\/[^/]+)*?)\/(\d+)\/?$/)
  return m ? { base: `${m[1]}://${m[3]}${m[4]}/api/${m[5]}`, cle: m[2] } : null
}

const environnement = () => process.env.VERCEL_ENV || 'development'

/**
 * Masque ce qui pourrait désigner un élève : adresses, chemins users/<id>, uid Firebase
 * (28 caractères) et autres jetons de 20 caractères ou plus, longs nombres.
 * On masque AVANT de couper : une adresse coupée en deux échapperait au masque.
 */
export function nettoyer(s, max = 500) {
  return String(s ?? '')
    .replace(/[^\s@<>"'(),;:]+@[^\s@<>"'(),;:]+/g, '<adresse>')
    .replace(/[^\s@<>"'(),;:&?=/]+%40[^\s@<>"'(),;:&?=/]+/gi, '<adresse>')
    .replace(/users\/[^/\s"')]+/g, 'users/<id>')
    .replace(/[A-Za-z0-9_-]{20,}/g, '<id>')
    .replace(/\d{6,}/g, '<n>')
    .slice(0, max)
}

async function envoyer(url, init = {}) {
  try {
    if (typeof fetch !== 'function') return null
    return await fetch(url, { ...init, signal: AbortSignal.timeout(DELAI_MS) })
  } catch {
    return null
  }
}

/** Pile d'appels : fichiers ramenés à api/… (jamais le chemin complet), la plus ancienne d'abord. */
function pile(err) {
  return String(err?.stack || '').split('\n').slice(1, 30)
    .map(l => l.match(/\(?(?:file:\/\/)?([^()\s]+):(\d+):(\d+)\)?$/)).filter(Boolean)
    .map(x => ({ filename: nettoyer(x[1].replace(/^.*\/(api|src|node_modules)\//, '$1/'), 200), lineno: +x[2], colno: +x[3] }))
    .reverse()
}

/**
 * Envoie une erreur à Sentry. Ne lève jamais.
 * @param {unknown} err
 * @param {string} etiquette  texte fixe, par exemple 'etape:bilan-parent' ou 'tache:battle-nettoyage'
 */
export async function signalerErreur(err, etiquette) {
  try {
    const dsn = lireDsn()
    if (!dsn) return
    const id = randomUUID().replaceAll('-', '')
    const frames = pile(err)
    const evenement = {
      event_id: id,
      timestamp: Date.now() / 1000,
      platform: 'node',
      level: 'error',
      environment: environnement(),
      release: process.env.VERCEL_GIT_COMMIT_SHA || undefined,
      // Une valeur d'étiquette Sentry ne dépasse pas 200 caractères.
      tags: { etiquette: nettoyer(etiquette, 64) },
      exception: {
        values: [{
          type: nettoyer(err?.name || 'Error', 64),
          value: nettoyer(err instanceof Error ? err.message : err),
          ...(frames.length ? { stacktrace: { frames } } : {}),
        }],
      },
    }
    await envoyer(`${dsn.base}/envelope/`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-sentry-envelope',
        'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${dsn.cle}, sentry_client=reviz-api/1`,
      },
      body: [
        JSON.stringify({ event_id: id, sent_at: new Date().toISOString() }),
        JSON.stringify({ type: 'event' }),
        JSON.stringify(evenement),
      ].join('\n'),
    })
  } catch { /* jamais d'erreur à cause du signalement */ }
}

const STATUTS = new Set(['in_progress', 'ok', 'error'])

/**
 * Sentry Crons : 'in_progress' au début, 'ok' ou 'error' à la fin, avec le même checkInId.
 * Le moniteur (slug `tache`) doit exister dans Sentry : il est créé à la main par le fondateur.
 */
export async function battementSentry(tache, status, checkInId) {
  try {
    const dsn = lireDsn()
    if (!dsn || !STATUTS.has(status)) return
    const q = new URLSearchParams({ status, environment: environnement() })
    if (checkInId) q.set('check_in_id', String(checkInId))
    await envoyer(`${dsn.base}/cron/${encodeURIComponent(tache)}/${dsn.cle}/?${q}`)
  } catch { /* jamais d'erreur à cause du battement */ }
}

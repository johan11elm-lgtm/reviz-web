// -------------------------------------------------------
// Réviz — La tâche du soir, en trois lots (12/12)
//
// Jusqu'au 12/12, tout tenait dans GET /api/send-parental-consent (cron 16:00 UTC), à Washington,
// en série, avec un budget d'e-mails en mémoire. Coupée à 300 s tous les soirs depuis le 01/12 :
// les bilans au parent partaient à moitié, les limites au parent plus du tout depuis le 22/11.
// Désormais trois fonctions, trois crons espacés de 10 minutes (vercel.json, heures UTC) :
//   debut    (api/tache-soir-debut.js,    0 16 * * *)  : Pass arrivés à leur fin, notifications push, fins d'essai ;
//   relances (api/tache-soir-relances.js, 10 16 * * *) : relances des parents, relances des élèves, rappel du lendemain ;
//   parents  (api/tache-soir-parents.js,  20 16 * * *) : bilans au parent, puis limites au parent.
// L'étape Black Friday (campagne finie le 30/11) n'est plus appelée ; ses modules restent.
//
// Règles d'ordre (elles tiennent grâce aux marqueurs Firestore, fenêtres de 24 h) :
//   - le push passe avant le rappel du lendemain : le rappel saute un élève notifié aujourd'hui
//     (push.dernierLe, api/_rappels.js), et le push saute un élève qui a reçu le rappel (rappelJ1Le) ;
//   - la fin d'essai passe avant le bilan et la limite : ils se taisent si finEssaiParentLe < 24 h ;
//   - la relance du parent passe avant le bilan et la limite : ils sautent si relanceLe < 24 h sur
//     l'accord (relancerParents, lui, ne regarde pas bilanParentLe) ;
//   - le bilan passe avant la limite : la limite saute si bilanParentLe < 24 h ;
//   - pas de 2e demande à J+3 après le rappel J+1 (profil.rappelJ1Le) : jours différents, sans effet ici.
// Les lots ne se chevauchent pas : 240 s de travail au plus (garde-temps), 10 min d'écart.
//
// Budget d'e-mails partagé entre les trois invocations : taches/mails { jour, envoyes, majLe }.
// Chaque lot part de « budget du jour − déjà envoyés aujourd'hui » et ajoute ses envois au
// compteur après CHAQUE étape : une coupure ne perd que le compte de l'étape en cours.
// Verrou : un lot ne tourne qu'une fois par jour de Paris (api/_battement.js).
// -------------------------------------------------------
import { randomUUID } from 'node:crypto'
import { finirPassExpires } from './_passFin.js'
import { envoyeurMail } from './_fournisseurMail.js'
import { envoiBorne, adressesRejetees, adressesBloqueesBrevo, BUDGET_PAR_DEFAUT, BUDGET_AVEC_BREVO, PLAFOND_RELANCES_PARENTS, PLAFOND_RELANCES_ELEVES, PART_RELANCES_SANS_BREVO } from './_envoiMails.js'
import { getDb, getAuthAdmin } from './_firebaseAdmin.js'
import { relancerParents, relancerEleves, lienAutorisation } from './send-parental-consent.js'
import { relancerLendemain } from './_rappels.js'
import { envoyerBilansParent } from './_bilanParent.js'
import { envoyerLimitesParent } from './_limiteParent.js'
import { envoyerFinsEssai } from './_finEssai.js'
import { lienEspaceParent, versionLiens } from './_espaceParent.js'
import { envoyerNotifs, preparerEnvoi } from './_push.js'
import { lienOffrir } from './_demandePlus.js'
import { VENTES_OUVERTES } from './_lancement.js'
import { debutTache, noterEtape, finTache, tachesEnRetard, lireBattements, compteursPropres, jourDe, COLLECTION } from './_battement.js'
import { signalerErreur, battementSentry, nettoyer } from './_sentry.js'

/** L'ordre des étapes de chaque lot (voir les règles d'ordre plus haut). */
export const LOTS = {
  debut: ['pass', 'push', 'fin-essai'],
  relances: ['relance-parent', 'relance-eleve', 'rappel-j1'],
  parents: ['bilan-parent', 'limite-parent'],
}

/** Nom du document de battement de chaque lot (taches/<nom>). */
export const NOMS = { debut: 'tache-soir-debut', relances: 'tache-soir-relances', parents: 'tache-soir-parents' }
/** Tâches relues par la vérification croisée du lot « debut ». */
export const TACHES_SURVEILLEES = [...Object.values(NOMS), 'battle-nettoyage']

/** Le lot s'arrête proprement à 240 s (Vercel coupe à 300 s). */
export const GARDE_TEMPS_MS = 240 * 1000

/**
 * Réserve pour les parents : le lot « relances » ne descend pas le budget du jour en dessous.
 * Sans elle, le rappel du lendemain, sans plafond, prenait 144 à 182 envois par soir, et les bilans
 * au parent tombaient à zéro (journaux du 23 au 30/11). Les plafonds des relances des parents et des
 * élèves ne changent pas : c'est le rappel du lendemain qui prend ce qui reste au-dessus.
 * Un rappel qui ne part pas faute de budget est perdu pour de bon (fenêtre d'un seul soir,
 * api/_rappels.js), même si les parents n'utilisent pas toute la réserve ensuite.
 */
export const RESERVE_PARENTS = 60

const DOC_MAILS = 'mails'

/** Compteurs d'une étape qui a planté : 0, comme les anciens .catch. */
const COMPTEURS_VIDES = {
  pass: { passFinis: 0 },
  push: { notifs: 0 },
  'fin-essai': { finsEssaiParent: 0 },
  'relance-parent': { relances: 0 },
  'relance-eleve': { relancesEleves: 0 },
  'rappel-j1': { rappelsJ1: 0 },
  'bilan-parent': { bilansParent: 0 },
  'limite-parent': { limitesParent: 0 },
}

/** Budget d'e-mails du jour, même calcul qu'avant le découpage. */
export function budgetDuJour(env = process.env) {
  const avecBrevo = Boolean(env.BREVO_API_KEY)
  return { avecBrevo, budgetJour: Number(env.BUDGET_MAILS_CRON) || (avecBrevo ? BUDGET_AVEC_BREVO : BUDGET_PAR_DEFAUT) }
}

/**
 * Réserve effective : RESERVE_PARENTS, mais jamais plus de la moitié du budget du jour (sans
 * Brevo, le budget est de 60 : une réserve de 60 ne laisserait rien aux relances).
 */
export const reserveParents = budgetJour => Math.min(RESERVE_PARENTS, Math.floor(budgetJour / 2))

/** Fins d'essai gardées quand le compteur du jour est illisible (quelques envois par soir, 7 au plus vus). */
export const SECOURS_DEBUT = 20

/** Budget d'un lot quand taches/mails est illisible : le strict nécessaire, jamais le budget entier. */
export function budgetSansCompteur(lot, budgetJour) {
  if (lot === 'parents') return reserveParents(budgetJour)
  if (lot === 'debut') return Math.min(SECOURS_DEBUT, reserveParents(budgetJour))
  return 0
}

/** Ce que le lot peut envoyer, compte tenu de ce qui est déjà parti aujourd'hui. */
export function budgetDuLot(lot, budgetJour, dejaEnvoyes) {
  const reserve = lot === 'relances' ? reserveParents(budgetJour) : 0
  return Math.max(0, budgetJour - dejaEnvoyes - reserve)
}

/** E-mails déjà partis aujourd'hui (jour de Paris), d'après taches/mails. */
export async function envoyesDuJour(db, jour) {
  const s = await db.collection(COLLECTION).doc(DOC_MAILS).get()
  const d = s.exists ? s.data() ?? {} : {}
  return d.jour === jour ? Number(d.envoyes) || 0 : 0
}

/** Ajoute n envois au compteur du jour (repart de 0 si le document est d'un autre jour). */
export async function ajouterEnvoyes(db, jour, n, maintenant = Date.now()) {
  if (!n) return
  const ref = db.collection(COLLECTION).doc(DOC_MAILS)
  await db.runTransaction(async t => {
    const s = await t.get(ref)
    const d = s.exists ? s.data() ?? {} : {}
    const avant = d.jour === jour ? Number(d.envoyes) || 0 : 0
    t.set(ref, { jour, envoyes: avant + n, majLe: maintenant })
  })
}

/** Les étapes réelles. Chacune reçoit le contexte du lot et rend ses compteurs. */
export function etapesParDefaut() {
  const offrir = () => (VENTES_OUVERTES ? uid => lienOffrir(uid) : null)
  return {
    pass: ({ db }) => finirPassExpires({ db }),
    push: async ({ db, envoyer }) => {
      // Les notifications ne coûtent rien et ne dépendent pas du quota d'e-mails.
      const pousser = await preparerEnvoi()
      return pousser
        ? envoyerNotifs({ db, envoyer: pousser, arreter: envoyer.tempsEpuise })
        : { notifs: 0, pushSansCle: true }
    },
    // Fin de l'essai Réviz+ en tête des e-mails : c'est le seul jour possible pour ce mot.
    'fin-essai': ({ db, envoyer, auth }) => envoyerFinsEssai({ db, envoyer, auth, lienOffrir: offrir() }),
    'relance-parent': ({ db, envoyer, partRelances }) =>
      relancerParents({ db, envoyer: envoyer.plafond(partRelances(PLAFOND_RELANCES_PARENTS)) }),
    'relance-eleve': ({ db, envoyer, partRelances, emailDe }) =>
      relancerEleves({ db, envoyer: envoyer.plafond(partRelances(PLAFOND_RELANCES_ELEVES)), emailDe }),
    'rappel-j1': ({ db, envoyer, emailDe, auth }) => relancerLendemain({ db, envoyer, emailDe, auth }),
    'bilan-parent': ({ db, envoyer, auth }) => envoyerBilansParent({
      db, envoyer, lienAutorisation, auth, lienOffrir: offrir(),
      lienEspace: (uid, u) => lienEspaceParent(uid, { version: versionLiens(u) }),
    }),
    'limite-parent': ({ db, envoyer, auth }) => envoyerLimitesParent({ db, envoyer, auth }),
  }
}

async function toutesAdressesEcartees() {
  const [resend, brevo] = await Promise.all([adressesRejetees(), adressesBloqueesBrevo()])
  return new Set([...resend, ...brevo])
}

/**
 * Lance un lot. Dépendances injectables pour les tests.
 * @param {'debut'|'relances'|'parents'} lot
 * @param {{
 *   db, envoyeur?: (message) => Promise<{ data?, error? }>, horloge?: () => number,
 *   etapes?: Record<string, (ctx) => Promise<object>>, auth?: object|null,
 *   adressesEcartees?: () => Promise<Set<string>>, budgetJour?: number, avecBrevo?: boolean,
 *   signaler?: (err, etiquette: string) => Promise<void>, sentry?: (tache, status, id) => Promise<void>,
 *   journal?: (...l) => void,
 * }} deps
 * @returns {Promise<{ status: number, body: object }>}
 */
export async function executerLot(lot, deps) {
  const {
    db,
    envoyeur = envoyeurMail({ lot: true }),
    horloge = Date.now,
    etapes = etapesParDefaut(),
    auth = null,
    adressesEcartees = toutesAdressesEcartees,
    signaler = signalerErreur,
    sentry = battementSentry,
    journal = (...l) => console.log(...l),
  } = deps
  const { budgetJour, avecBrevo } = deps.budgetJour != null
    ? { budgetJour: deps.budgetJour, avecBrevo: deps.avecBrevo ?? true }
    : budgetDuJour()
  const ordre = LOTS[lot]
  if (!ordre) return { status: 400, body: { error: 'LOT_INCONNU' } }
  const nom = NOMS[lot]
  const debut = horloge()
  const jour = jourDe(debut)

  // 1. Verrou : une fois par jour de Paris. Illisible : on ne tourne pas à l'aveugle.
  try {
    const { dejaFait } = await debutTache(db, nom, { maintenant: debut })
    if (dejaFait) {
      journal('[tache-soir]', lot, 'deja fait aujourd\'hui')
      return { status: 200, body: { dejaFait: true, lot } }
    }
  } catch (err) {
    console.error('[tache-soir]', lot, 'verrou illisible', nettoyer(err?.message || err))
    await signaler(err, `verrou:${lot}`)
    return { status: 500, body: { error: 'VERROU_ILLISIBLE', lot } }
  }

  // Moniteur Sentry sur le dernier lot : s'il ne dit pas « ok » à temps, Sentry prévient.
  const checkInId = lot === 'parents' ? randomUUID() : null
  if (checkInId) await sentry('tache-soir', 'in_progress', checkInId)

  try {
    // 2. Vérification croisée (lot « debut ») : une tâche restée en cours ou sans succès depuis 26 h.
    if (lot === 'debut') {
      try {
        const docs = await lireBattements(db, TACHES_SURVEILLEES.filter(t => t !== nom))
        for (const t of tachesEnRetard(docs, debut)) {
          journal('[tache-soir]', lot, 'en retard ou coupee :', t)
          await signaler(new Error('tache en retard ou coupee'), `tache:${t}`)
        }
      } catch (err) {
        console.error('[tache-soir]', lot, 'verification croisee', nettoyer(err?.message || err))
      }
    }

    // 3. Budget du lot : budget du jour − déjà envoyés (− réserve des parents pour les relances).
    let dejaEnvoyes = 0
    let compteurIllisible = false
    try {
      dejaEnvoyes = await envoyesDuJour(db, jour)
    } catch (err) {
      compteurIllisible = true
      console.error('[tache-soir]', lot, 'compteur des e-mails illisible', nettoyer(err?.message || err))
    }
    // Compteur illisible : pas d'envoi à l'aveugle. Le lot parents garde sa réserve ; le lot debut,
    // premier de la soirée, garde de quoi envoyer les fins d'essai (un seul soir possible) ; les relances rien.
    const budget = compteurIllisible
      ? budgetSansCompteur(lot, budgetJour)
      : budgetDuLot(lot, budgetJour, dejaEnvoyes)
    const rejetees = await adressesEcartees().catch(() => new Set())
    const envoyer = envoiBorne(envoyeur, { budget, rejetees, echeance: debut + GARDE_TEMPS_MS, horloge })
    const partRelances = n => (avecBrevo ? n : Math.floor(budgetJour * PART_RELANCES_SANS_BREVO))
    const emailDe = uid => (auth?.getUser ? auth.getUser(uid).then(u => u.email || null, () => null) : Promise.resolve(null))
    const ctx = { db, envoyer, auth, emailDe, partRelances, maintenant: debut }

    // 4. Les étapes, dans l'ordre. Une étape qui plante n'arrête pas le lot.
    const compteurs = {}
    const erreursEtapes = []
    const sautees = []
    for (const etape of ordre) {
      if (envoyer.tempsEpuise()) { sautees.push(etape); continue }
      await noterEtape(db, nom, etape, { maintenant: horloge() })
      const t0 = horloge()
      const avant = envoyer.compte()
      let c
      try {
        c = compteursPropres(await etapes[etape](ctx))
      } catch (err) {
        erreursEtapes.push(etape)
        console.error('[tache-soir]', lot, etape, 'erreur', nettoyer(err?.message || err))
        await signaler(err, `etape:${etape}`)
        c = { ...(COMPTEURS_VIDES[etape] ?? {}) }
      }
      const parties = envoyer.compte() - avant
      if (parties) {
        await ajouterEnvoyes(db, jour, parties, horloge())
          .catch(err => console.error('[tache-soir]', lot, 'compteur des e-mails', nettoyer(err?.message || err)))
      }
      Object.assign(compteurs, c)
      journal(`[tache-soir] ${lot} ${etape}`, JSON.stringify({ duree: horloge() - t0, envoyes: parties, ...c }))
    }

    // 5. Bilan : la ligne [tache-17h] est cherchée dans les journaux depuis des semaines.
    const fin = horloge()
    const bilan = {
      lot, ...compteurs,
      emails: envoyer.compte(), budget, budgetJour, dejaEnvoyes,
      // Temps épuisé seulement si une étape s'est arrêtée dessus, pas si tout a fini après 240 s.
      budgetEpuise: envoyer.budgetEpuise(), tempsEpuise: envoyer.tempsArrete(),
      adressesEcartees: rejetees.size, duree: fin - debut,
      ...(compteurIllisible ? { compteurIllisible } : {}),
      sautees, erreursEtapes,
    }
    journal('[tache-17h]', JSON.stringify({ ...bilan, region: process.env.VERCEL_REGION ?? null }))
    // ok reste vrai avec un temps épuisé ou une étape en erreur : le lot a fini proprement et l'a
    // noté (alerte orange). ok:false est réservé à un lot qui n'a pas pu finir (alerte rouge).
    await finTache(db, nom, {
      maintenant: fin, debut, ok: true, compteurs: bilan, erreursEtapes,
      tempsEpuise: bilan.tempsEpuise, budgetEpuise: bilan.budgetEpuise,
    })
    if (checkInId) await sentry('tache-soir', erreursEtapes.length || sautees.length ? 'error' : 'ok', checkInId)
    return { status: 200, body: bilan }
  } catch (err) {
    console.error('[tache-soir]', lot, 'echec', nettoyer(err?.message || err))
    await signaler(err, `lot:${lot}`)
    await finTache(db, nom, { maintenant: horloge(), debut, ok: false, erreursEtapes: ['lot'] })
    if (checkInId) await sentry('tache-soir', 'error', checkInId)
    return { status: 500, body: { error: 'TACHE_ECHOUEE', lot } }
  }
}

/**
 * Le gestionnaire HTTP d'un lot : GET seulement, et seul Vercel peut l'appeler
 * (il envoie CRON_SECRET dans l'en-tête Authorization).
 */
export function tacheSoir(lot) {
  if (!LOTS[lot]) throw new Error(`lot inconnu : ${lot}`)
  return async function handler(req, res) {
    if (req.method !== 'GET') return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' })
    const secret = process.env.CRON_SECRET
    if (!secret || req.headers?.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: 'UNAUTHORIZED' })
    let db, auth
    try {
      db = getDb()
      auth = getAuthAdmin()
    } catch (err) {
      console.error('[tache-soir]', lot, 'firebase', nettoyer(err?.message || err))
      await signalerErreur(err, `lot:${lot}`)
      return res.status(500).json({ error: 'TACHE_ECHOUEE', lot })
    }
    const { status, body } = await executerLot(lot, { db, auth })
    return res.status(status).json(body)
  }
}

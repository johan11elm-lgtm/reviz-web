// -------------------------------------------------------
// Réviz — Envoi des e-mails de la tâche de 17 h (12/11)
//
// Resend gratuit : 100 e-mails par jour, validations d'adresse et demandes d'accord comprises.
// Le 11/11, la tâche de 17 h en a envoyé ~80 d'un coup, puis tout a échoué jusqu'à minuit (heure
// de Londres), validations d'adresse comprises. Désormais :
//   - au plus BUDGET envois par passage (le reste attend demain : rien n'est marqué envoyé) ;
//   - pas d'envoi aux adresses qui ont déjà rebondi ou que Resend bloque (taux de rebond > 4 %
//     = risque de suspension du compte) ;
//   - un refus de Resend ({ error }, que le SDK ne lève pas) devient une erreur : l'envoi n'est
//     pas noté comme fait et sera retenté.
// L'ordre des envois de la tâche fait la priorité : accord parental d'abord, rappels ensuite.
// -------------------------------------------------------

export const BUDGET_PAR_DEFAUT = 60
// Brevo gratuit : 300 par jour ; on garde de la marge pour les secours des envois immédiats (qui
// passent d'abord par Resend, 100 par jour, dont ~40 servis le 17/11). 220 jusqu'au 18/11.
export const BUDGET_AVEC_BREVO = 270
// Plafonds des relances (accord parental) dans un passage, avec Brevo (18/11) : le 17/11, relances
// parents et élèves ont pris les 220 envois à elles seules, et le rappel J+1, la fin d'essai, le bilan
// J+3 et le mot « limite » ont sauté sans un mot. Ce qui dépasse part au passage suivant.
export const PLAFOND_RELANCES_PARENTS = 50
export const PLAFOND_RELANCES_ELEVES = 70
// Sans Brevo (budget de 60) : la moitié au plus pour chaque relance.
export const PART_RELANCES_SANS_BREVO = 0.5
const ETATS_REJETES = new Set(['bounced', 'suppressed', 'complained'])
const RETENTION_MS = 30 * 86_400_000

/** Les adresses à ne plus écrire, d'après l'historique Resend (30 jours). Vide si Resend ne répond pas. */
export async function adressesRejetees({ cle = process.env.RESEND_API_KEY, fetch: f = globalThis.fetch, maintenant = Date.now(), pagesMax = 40 } = {}) {
  const rejetees = new Set()
  if (!cle) return rejetees
  let apres = null
  try {
    for (let i = 0; i < pagesMax; i++) {
      const url = `https://api.resend.com/emails?limit=100${apres ? `&after=${apres}` : ''}`
      const r = await f(url, { headers: { Authorization: `Bearer ${cle}` } })
      if (!r.ok) break
      const { data = [], has_more: plus } = await r.json()
      for (const e of data) {
        if (ETATS_REJETES.has(e.last_event)) for (const a of [].concat(e.to ?? [])) rejetees.add(String(a).toLowerCase())
      }
      const dernier = data.at(-1)
      if (!plus || !dernier || maintenant - Date.parse(String(dernier.created_at).replace(' ', 'T').replace(/\+00$/, 'Z')) > RETENTION_MS) break
      apres = dernier.id
    }
  } catch { /* Resend injoignable : on envoie quand même, le plafond protège */ }
  return rejetees
}

/**
 * Un `envoyer` borné : budget par passage, adresses rejetées écartées, refus de Resend levés.
 * `echeance` (ms, facultative) : passé ce moment, plus rien ne part et epuise() rend vrai, pour que
 * chaque boucle s'arrête d'elle-même avant que Vercel ne coupe la fonction (api/_tacheSoir.js).
 */
export function envoiBorne(envoyer, { budget = BUDGET_PAR_DEFAUT, rejetees = new Set(), echeance = null, horloge = Date.now } = {}) {
  let envoyes = 0
  const ecartee = adresse => rejetees.has(String(adresse ?? '').toLowerCase())
  // tempsArrete : une boucle (ou un envoi) a vu le temps écoulé, donc s'est arrêtée avant la fin.
  let tempsArrete = false
  const tempsEpuise = () => {
    const fini = echeance != null && horloge() >= echeance
    if (fini) tempsArrete = true
    return fini
  }
  const borne = async message => {
    const to = [].concat(message.to ?? [])
    if (to.some(ecartee)) throw new Error('ADRESSE_REJETEE')
    if (envoyes >= budget) throw new Error('BUDGET_ATTEINT')
    if (tempsEpuise()) throw new Error('TEMPS_ECOULE')
    envoyes++
    const r = await envoyer(message)
    if (r?.error) throw new Error(r.error.message || 'envoi refusé')
    return r
  }
  borne.compte = () => envoyes
  borne.budgetEpuise = () => envoyes >= budget
  borne.tempsEpuise = tempsEpuise
  borne.tempsArrete = () => tempsArrete
  // Budget épuisé : les boucles s'arrêtent au lieu de tenter chaque élève (le 13/11, ces essais
  // vains faisaient dépasser les 60 s de la tâche, et rien après le rappel J+1 ne partait).
  // Le temps écoulé arrête les boucles de la même façon.
  borne.epuise = () => envoyes >= budget || tempsEpuise()
  /**
   * Adresse qu'on n'écrira pas (rebond, blocage) : les boucles la sautent AVANT de lire le profil de
   * l'élève, au lieu de tout préparer pour que l'envoi lève ADRESSE_REJETEE.
   */
  borne.ecartee = ecartee
  /**
   * Une part du même budget, plafonnée à `max` envois : une boucle volumineuse (les relances) ne peut
   * plus priver les envois qui viennent après elle. Seuls les vrais envois comptent (une adresse
   * rejetée ne consomme rien).
   */
  borne.plafond = max => {
    let pris = 0
    const part = async message => {
      if (pris >= max) throw new Error('BUDGET_ATTEINT')
      const avant = envoyes
      try {
        return await borne(message)
      } finally {
        pris += envoyes - avant
      }
    }
    part.compte = () => pris
    part.epuise = () => pris >= max || borne.epuise()
    part.tempsEpuise = tempsEpuise
    part.ecartee = ecartee
    return part
  }
  return borne
}

/** Les adresses que Brevo bloque (rebonds définitifs, désinscriptions, plaintes). Vide si Brevo ne répond pas. */
export async function adressesBloqueesBrevo({ cle = process.env.BREVO_API_KEY, fetch: f = globalThis.fetch, pagesMax = 20 } = {}) {
  const bloquees = new Set()
  if (!cle) return bloquees
  try {
    for (let i = 0; i < pagesMax; i++) {
      const r = await f(`https://api.brevo.com/v3/smtp/blockedContacts?limit=100&offset=${i * 100}`, {
        headers: { 'api-key': cle, accept: 'application/json' },
      })
      if (!r.ok) break
      const { contacts = [] } = await r.json()
      for (const c of contacts) if (c?.email) bloquees.add(String(c.email).toLowerCase())
      if (contacts.length < 100) break
    }
  } catch { /* Brevo injoignable : le plafond protège */ }
  return bloquees
}

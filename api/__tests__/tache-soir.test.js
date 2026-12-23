import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Le gestionnaire HTTP lit Firestore par getDb() : on lui donne le faux ci-dessous.
let dbCourante = null
vi.mock('../_firebaseAdmin.js', () => ({ getDb: () => dbCourante, getAuthAdmin: () => ({}) }))

const { LOTS, NOMS, RESERVE_PARENTS, SECOURS_DEBUT, GARDE_TEMPS_MS, executerLot, tacheSoir, budgetDuLot, reserveParents } = await import('../_tacheSoir.js')
const { tachesEnRetard } = await import('../_battement.js')
const { default: handlerDebut } = await import('../tache-soir-debut.js')
const { default: handlerRelances } = await import('../tache-soir-relances.js')
const { default: handlerParents } = await import('../tache-soir-parents.js')
const { relancerParents } = await import('../send-parental-consent.js')

const MIN = 60 * 1000
const H = 60 * MIN
// Lundi 14/12/2026, 17 h à Paris (16 h UTC, heure du premier cron).
const SOIR = Date.parse('2026-12-14T16:00:00Z')
const UID = 'AbCdEfGhIjKlMnOpQrStUvWxYz12' // 28 caractères, comme un uid Firebase

/** Faux Firestore : documents par chemin, set (avec merge), get, transactions ; pannes au choix. */
function fauxFirestore() {
  const docs = {}
  const panne = { set: false, get: false, transaction: false }
  const ecrire = (chemin, m, o) => { docs[chemin] = o?.merge ? { ...docs[chemin], ...m } : { ...m } }
  const snap = chemin => ({ exists: chemin in docs, data: () => (docs[chemin] ? structuredClone(docs[chemin]) : undefined) })
  const ref = chemin => ({
    chemin,
    get: async () => { if (panne.get) throw new Error('UNAVAILABLE'); return snap(chemin) },
    set: async (m, o) => { if (panne.set) throw new Error('UNAVAILABLE'); ecrire(chemin, m, o) },
  })
  return {
    docs, panne,
    collection: c => ({ doc: id => ref(`${c}/${id}`) }),
    runTransaction: async fn => {
      if (panne.transaction) throw new Error('UNAVAILABLE')
      const ecritures = []
      const r = await fn({ get: async x => snap(x.chemin), set: (x, m, o) => ecritures.push([x.chemin, m, o]) })
      for (const e of ecritures) ecrire(...e)
      return r
    },
  }
}

let db, t, envoyeur, signaler, sentry, journal, appels
const horloge = () => t

/** Une étape factice qui tente `n` envois (s'arrête quand le budget ou le temps est épuisé). */
const envoie = (etape, n, { avant = null } = {}) => async ctx => {
  appels.push(etape)
  if (avant) await avant(ctx)
  let k = 0
  for (let i = 0; i < n; i++) {
    if (ctx.envoyer.epuise()) break
    try { await ctx.envoyer({ to: `${etape}-${i}@test.fr` }); k++ } catch { /* refus : pas compté */ }
  }
  return { [`n_${etape}`]: k }
}
/** Toutes les étapes, chacune tentant `n` envois sauf indication contraire. */
function etapes(spec = {}) {
  const toutes = Object.values(LOTS).flat()
  return Object.fromEntries(toutes.map(e => [e, typeof spec[e] === 'function' ? spec[e] : envoie(e, spec[e] ?? 0)]))
}
const lancer = (lot, extra = {}) => executerLot(lot, {
  db, envoyeur, horloge, etapes: etapes(), budgetJour: 270, avecBrevo: true,
  adressesEcartees: async () => new Set(), signaler, sentry, journal, ...extra,
})
const envoyesDuJour = () => db.docs['taches/mails']

beforeEach(() => {
  db = fauxFirestore()
  dbCourante = db
  t = SOIR
  appels = []
  envoyeur = vi.fn(async () => ({ data: { id: 'x' } }))
  signaler = vi.fn(async () => {})
  sentry = vi.fn(async () => {})
  journal = vi.fn()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

function mockRes() {
  return { statusCode: 0, body: null, status(c) { this.statusCode = c; return this }, json(b) { this.body = b; return this } }
}

describe('tâche du soir — accès', () => {
  const lots = [['debut', handlerDebut], ['relances', handlerRelances], ['parents', handlerParents]]

  it.each(lots)('lot %s : 401 sans le bon secret', async (_lot, handler) => {
    vi.stubEnv('CRON_SECRET', 'cron-secret')
    for (const headers of [{}, { authorization: 'Bearer faux' }]) {
      const res = mockRes()
      await handler({ method: 'GET', headers }, res)
      expect(res.statusCode).toBe(401)
    }
    vi.stubEnv('CRON_SECRET', '')
    const res = mockRes()
    await handler({ method: 'GET', headers: { authorization: 'Bearer ' } }, res)
    expect(res.statusCode).toBe(401)
    expect(Object.keys(db.docs)).toEqual([])
  })

  it.each(lots)('lot %s : une méthode autre que GET est refusée (405)', async (_lot, handler) => {
    vi.stubEnv('CRON_SECRET', 'cron-secret')
    const res = mockRes()
    await handler({ method: 'POST', headers: { authorization: 'Bearer cron-secret' } }, res)
    expect(res.statusCode).toBe(405)
    expect(Object.keys(db.docs)).toEqual([])
  })

  it('avec le secret, le gestionnaire passe par le verrou (déjà fait aujourd’hui : rien ne tourne)', async () => {
    vi.stubEnv('CRON_SECRET', 'cron-secret')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(SOIR)
    db.docs[`taches/${NOMS.relances}`] = { jour: '2026-12-14' }
    const res = mockRes()
    await handlerRelances({ method: 'GET', headers: { authorization: 'Bearer cron-secret' } }, res)
    vi.useRealTimers()
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ dejaFait: true, lot: 'relances' })
  })

  it('un lot inconnu ne fabrique pas de gestionnaire', () => {
    expect(() => tacheSoir('blackfriday')).toThrow()
  })
})

describe('tâche du soir — ordre des étapes', () => {
  it('chaque lot garde l’ordre d’avant ; le Black Friday n’est plus appelé', () => {
    expect(LOTS).toEqual({
      debut: ['pass', 'push', 'fin-essai'],
      relances: ['relance-parent', 'relance-eleve', 'rappel-j1'],
      parents: ['bilan-parent', 'limite-parent'],
    })
    expect(Object.values(LOTS).flat().some(e => /black|friday/i.test(e))).toBe(false)
  })

  it('les étapes tournent dans cet ordre, lot par lot', async () => {
    for (const lot of ['debut', 'relances', 'parents']) {
      appels = []
      await lancer(lot)
      expect(appels).toEqual(LOTS[lot])
      t += 10 * MIN
    }
  })
})

describe('tâche du soir — verrou (une fois par jour de Paris)', () => {
  it('deuxième appel le même jour : dejaFait, aucune étape ; le lendemain, la tâche tourne', async () => {
    expect((await lancer('debut')).status).toBe(200)
    expect(appels).toEqual(LOTS.debut)
    appels = []
    t = SOIR + 3 * MIN
    expect(await lancer('debut')).toEqual({ status: 200, body: { dejaFait: true, lot: 'debut' } })
    expect(appels).toEqual([])
    t = SOIR + 24 * H
    expect((await lancer('debut')).status).toBe(200)
    expect(appels).toEqual(LOTS.debut)
  })

  it('verrou illisible : 500, aucune étape, l’erreur est signalée', async () => {
    db.panne.transaction = true
    const r = await lancer('parents')
    expect(r.status).toBe(500)
    expect(appels).toEqual([])
    expect(signaler).toHaveBeenCalledWith(expect.any(Error), 'verrou:parents')
  })
})

describe('tâche du soir — budget d’e-mails partagé', () => {
  it('sur les trois lots d’une soirée, jamais plus que le budget du jour ; la réserve des parents tient', async () => {
    const tout = etapes({ 'fin-essai': 10, 'relance-parent': 50, 'relance-eleve': 70, 'rappel-j1': 500, 'bilan-parent': 500, 'limite-parent': 500 })
    const d = await lancer('debut', { etapes: tout })
    expect(d.body.emails).toBe(10)
    t += 10 * MIN
    const r = await lancer('relances', { etapes: tout })
    // 270 − 10 déjà partis − 60 de réserve.
    expect(r.body.budget).toBe(270 - 10 - RESERVE_PARENTS)
    expect(r.body.emails).toBe(200)
    expect(envoyesDuJour()).toMatchObject({ jour: '2026-12-14', envoyes: 210 })
    t += 10 * MIN
    const p = await lancer('parents', { etapes: tout })
    expect(p.body.budget).toBe(RESERVE_PARENTS)
    expect(p.body.emails).toBe(RESERVE_PARENTS)
    expect(envoyeur).toHaveBeenCalledTimes(270)
    expect(envoyesDuJour().envoyes).toBe(270)
  })

  it('le rappel du lendemain prend ce qui reste au-dessus de la réserve ; les plafonds des relances sont ceux d’avant', async () => {
    const r = await lancer('relances', { etapes: etapes({ 'relance-parent': 50, 'relance-eleve': 70, 'rappel-j1': 500 }) })
    expect(r.body).toMatchObject({ 'n_relance-parent': 50, 'n_relance-eleve': 70, 'n_rappel-j1': 270 - RESERVE_PARENTS - 120 })
  })

  it('le compteur repart de 0 le lendemain', async () => {
    db.docs['taches/mails'] = { jour: '2026-12-13', envoyes: 270, majLe: SOIR - 24 * H }
    const r = await lancer('parents', { etapes: etapes({ 'bilan-parent': 5 }) })
    expect(r.body).toMatchObject({ dejaEnvoyes: 0, budget: 270, emails: 5 })
    expect(envoyesDuJour()).toMatchObject({ jour: '2026-12-14', envoyes: 5 })
  })

  it('après un lot coupé au milieu d’une étape, le lot suivant voit ce qui est parti aux étapes finies', async () => {
    // Le lot « debut » envoie 4 e-mails au push (fini), puis 2 à la fin d'essai et reste bloqué (coupure).
    let bloque = null
    const coupe = etapes({
      push: 4,
      'fin-essai': envoie('fin-essai', 2, { avant: () => {} }),
    })
    const finEssai = coupe['fin-essai']
    coupe['fin-essai'] = async ctx => { await finEssai(ctx); await new Promise(r => { bloque = r }) }
    const enCours = lancer('debut', { etapes: coupe })
    await vi.waitFor(() => expect(bloque).not.toBeNull())
    expect(db.docs[`taches/${NOMS.debut}`]).toMatchObject({ enCours: true, etape: 'fin-essai' })
    t += 10 * MIN
    const r = await lancer('relances')
    expect(r.body.dejaEnvoyes).toBe(4)
    expect(r.body.budget).toBe(270 - 4 - RESERVE_PARENTS)
    bloque()
    await enCours
  })

  it('compteur illisible : le lot parents prend au plus la réserve, le lot debut de quoi finir les essais, les relances rien', async () => {
    db.docs['taches/mails'] = { jour: '2026-12-14', envoyes: 210, majLe: SOIR }
    db.panne.get = true
    const tout = etapes({ 'fin-essai': 500, 'relance-parent': 500, 'rappel-j1': 500, 'bilan-parent': 500 })
    const d = await lancer('debut', { etapes: tout })
    expect(d.body).toMatchObject({ compteurIllisible: true, budget: SECOURS_DEBUT, emails: SECOURS_DEBUT })
    const r = await lancer('relances', { etapes: tout })
    expect(r.body).toMatchObject({ compteurIllisible: true, budget: 0, emails: 0 })
    const p = await lancer('parents', { etapes: tout })
    expect(p.body).toMatchObject({ compteurIllisible: true, budget: RESERVE_PARENTS, emails: RESERVE_PARENTS })
    expect(envoyeur).toHaveBeenCalledTimes(SECOURS_DEBUT + RESERVE_PARENTS)
  })

  it('sans Brevo (budget de 60), la réserve ne prend que la moitié du budget', () => {
    expect(reserveParents(270)).toBe(60)
    expect(reserveParents(60)).toBe(30)
    expect(budgetDuLot('relances', 60, 0)).toBe(30)
    expect(budgetDuLot('parents', 60, 50)).toBe(10)
    expect(budgetDuLot('relances', 270, 250)).toBe(0)
  })
})

describe('tâche du soir — une étape qui plante', () => {
  it('les suivantes tournent, erreursEtapes la nomme, l’erreur est signalée sans uid', async () => {
    const casse = etapes({ 'relance-eleve': 3, 'rappel-j1': 2 })
    casse['relance-parent'] = async () => { appels.push('relance-parent'); throw new Error(`No document to update: users/${UID}`) }
    const r = await lancer('relances', { etapes: casse })
    expect(r.status).toBe(200)
    expect(appels).toEqual(LOTS.relances)
    expect(r.body).toMatchObject({ relances: 0, 'n_relance-eleve': 3, 'n_rappel-j1': 2, erreursEtapes: ['relance-parent'] })
    expect(signaler).toHaveBeenCalledTimes(1)
    expect(signaler.mock.calls[0][1]).toBe('etape:relance-parent')
    const battement = db.docs[`taches/${NOMS.relances}`]
    expect(battement).toMatchObject({ ok: true, enCours: false, erreursEtapes: ['relance-parent'] })
    // Rien dans les journaux ni dans le battement ne contient l'uid.
    const tout = JSON.stringify([journal.mock.calls, console.error.mock.calls, battement, signaler.mock.calls[0][1]])
    expect(tout).not.toContain(UID)
  })
})

describe('tâche du soir — garde-temps (240 s)', () => {
  it('passé l’échéance, les envois s’arrêtent et les étapes restantes sont sautées', async () => {
    // La première étape envoie 3 e-mails, puis le temps passe à 250 s : le 4e ne part pas.
    const lent = etapes({ 'relance-eleve': 5, 'rappel-j1': 5 })
    lent['relance-parent'] = async ctx => {
      appels.push('relance-parent')
      let k = 0
      for (let i = 0; i < 10; i++) {
        if (i === 3) t = SOIR + 250 * 1000
        if (ctx.envoyer.epuise()) break
        await ctx.envoyer({ to: `p${i}@test.fr` }); k++
      }
      return { relances: k }
    }
    const r = await lancer('relances', { etapes: lent })
    expect(GARDE_TEMPS_MS).toBe(240 * 1000)
    expect(r.body).toMatchObject({ relances: 3, emails: 3, tempsEpuise: true, sautees: ['relance-eleve', 'rappel-j1'] })
    expect(appels).toEqual(['relance-parent'])
    expect(envoyeur).toHaveBeenCalledTimes(3)
    // ok reste vrai : le lot a fini proprement et l'a noté (alerte orange, pas rouge).
    expect(db.docs[`taches/${NOMS.relances}`]).toMatchObject({ ok: true, enCours: false, tempsEpuise: true })
  })

  it('dernière étape finie après 240 s sans rien sauter ni refuser : pas de « temps épuisé »', async () => {
    const e = etapes({ 'bilan-parent': 2 })
    const limite = envoie('limite-parent', 1)
    e['limite-parent'] = async ctx => { const c = await limite(ctx); t = SOIR + 241 * 1000; return c }
    const r = await lancer('parents', { etapes: e })
    expect(r.body).toMatchObject({ emails: 3, tempsEpuise: false, sautees: [] })
    expect(db.docs[`taches/${NOMS.parents}`]).toMatchObject({ ok: true, tempsEpuise: false })
  })

  it('une vraie boucle d’envoi (relance des parents) n’envoie rien après l’échéance', async () => {
    const { envoiBorne } = await import('../_envoiMails.js')
    let maintenant = 1000
    const envoyer = envoiBorne(envoyeur, { budget: 10, echeance: 2000, horloge: () => maintenant })
    maintenant = 2000
    const demandes = { docs: [{ data: () => ({ status: 'pending', token: 't', parentEmail: 'p@f.fr', createdAt: 0, firstRequestedAt: 0 }), ref: { parent: { parent: { id: 'u1' } }, update: vi.fn() } }] }
    const faux = { collectionGroup: () => ({ get: async () => demandes }), collection: () => ({ doc: () => ({ get: async () => ({ exists: false }) }) }) }
    expect(await relancerParents({ db: faux, envoyer, maintenant: 3 * 86_400_000 })).toEqual({ relances: 0 })
    expect(envoyeur).not.toHaveBeenCalled()
  })
})

describe('tâche du soir — battement', () => {
  it('début puis fin : jour, enCours, étape, compteurs, durée, dernier succès', async () => {
    let pendant = null
    const e = etapes({ 'bilan-parent': 2 })
    const bilan = e['bilan-parent']
    e['bilan-parent'] = async ctx => { pendant = { ...db.docs[`taches/${NOMS.parents}`] }; t += 5000; return bilan(ctx) }
    await lancer('parents', { etapes: e })
    expect(pendant).toMatchObject({ jour: '2026-12-14', debut: SOIR, enCours: true, ok: null, etape: 'bilan-parent' })
    const b = db.docs[`taches/${NOMS.parents}`]
    expect(b).toMatchObject({
      jour: '2026-12-14', debut: SOIR, fin: SOIR + 5000, duree: 5000, enCours: false, ok: true,
      dernierSucces: SOIR + 5000, etape: 'fin', erreursEtapes: [], tempsEpuise: false, budgetEpuise: false,
    })
    expect(b.compteurs).toMatchObject({ 'n_bilan-parent': 2, emails: 2, budget: 270 })
    // Que des nombres et des booléens dans les compteurs.
    expect(Object.values(b.compteurs).every(v => ['number', 'boolean'].includes(typeof v))).toBe(true)
  })

  it('le moniteur Sentry : « in_progress » au début du lot parents, « ok » à la fin, même identifiant', async () => {
    await lancer('parents')
    expect(sentry).toHaveBeenCalledTimes(2)
    expect(sentry.mock.calls[0].slice(0, 2)).toEqual(['tache-soir', 'in_progress'])
    expect(sentry.mock.calls[1].slice(0, 2)).toEqual(['tache-soir', 'ok'])
    expect(sentry.mock.calls[0][2]).toBe(sentry.mock.calls[1][2])
    t += 24 * H
    await lancer('debut')
    expect(sentry).toHaveBeenCalledTimes(2)
  })

  it('panne de Firestore sur noterEtape et finTache : la tâche finit quand même et envoie ses e-mails', async () => {
    const r0 = lancer('parents', { etapes: etapes({ 'bilan-parent': 3, 'limite-parent': 1 }) })
    db.panne.set = true // le verrou (transaction) est déjà pris ; les set du battement échouent
    const r = await r0
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ 'n_bilan-parent': 3, 'n_limite-parent': 1, emails: 4 })
    expect(envoyeur).toHaveBeenCalledTimes(4)
    expect(sentry.mock.calls.at(-1)[1]).toBe('ok')
  })

  it('lot qui plante hors de ses étapes : le battement garde l’étape où il était, pas « fin »', async () => {
    const casse = vi.fn((...l) => { if (l[0] === '[tache-17h]') throw new Error('journal en panne') })
    const r = await lancer('parents', { journal: casse })
    expect(r.status).toBe(500)
    expect(db.docs[`taches/${NOMS.parents}`]).toMatchObject({ ok: false, enCours: false, etape: 'limite-parent' })
  })

  it('vérification croisée au début du lot « debut » : une tâche coupée hier est signalée', async () => {
    db.docs[`taches/${NOMS.parents}`] = { jour: '2026-12-13', debut: SOIR - 24 * H + 20 * MIN, enCours: true, dernierSucces: SOIR - 48 * H }
    db.docs['taches/battle-nettoyage'] = { debut: SOIR - 13 * H, enCours: false, ok: true, dernierSucces: SOIR - 13 * H }
    await lancer('debut')
    expect(signaler).toHaveBeenCalledTimes(1)
    expect(signaler.mock.calls[0][1]).toBe(`tache:${NOMS.parents}`)
    expect(signaler.mock.calls[0][0].message).toBe('tache en retard ou coupee')
  })
})

describe('tachesEnRetard', () => {
  const N = SOIR
  it('en cours depuis 11 min : signalée ; depuis 5 min : non', () => {
    expect(tachesEnRetard({ a: { enCours: true, debut: N - 11 * MIN, dernierSucces: N - H } }, N)).toEqual(['a'])
    expect(tachesEnRetard({ a: { enCours: true, debut: N - 5 * MIN, dernierSucces: N - 24 * H } }, N)).toEqual([])
  })
  it('dernier succès vieux de 27 h : signalée ; de 25 h : non', () => {
    expect(tachesEnRetard({ a: { enCours: false, debut: N - 25 * H, dernierSucces: N - 27 * H } }, N)).toEqual(['a'])
    expect(tachesEnRetard({ a: { enCours: false, debut: N - 25 * H, dernierSucces: N - 25 * H } }, N)).toEqual([])
  })
  it('sans dernier succès : signalée seulement si le début a plus de 26 h', () => {
    expect(tachesEnRetard({ a: { enCours: false, ok: false, debut: N - 27 * H } }, N)).toEqual(['a'])
    expect(tachesEnRetard({ a: { enCours: false, ok: false, debut: N - 2 * H } }, N)).toEqual([])
  })
  it('document absent (premier déploiement) : rien', () => {
    expect(tachesEnRetard({ a: null, b: undefined }, N)).toEqual([])
  })
})

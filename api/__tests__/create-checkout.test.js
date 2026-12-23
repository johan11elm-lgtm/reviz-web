import { describe, it, expect, vi, beforeEach } from 'vitest'

const verifyIdToken = vi.fn()
const getUser = vi.fn()
const sessionsCreate = vi.fn()
const pricesList = vi.fn()

const profilFirestore = vi.hoisted(() => ({ valeur: null }))
vi.mock('../_firebaseAdmin.js', () => ({
  getAuthAdmin: () => ({ verifyIdToken, getUser }),
  getDb: () => ({ collection: () => ({ doc: () => ({ get: async () => (profilFirestore.valeur ? { exists: true, data: () => profilFirestore.valeur } : { exists: false }) }) }) }),
}))
vi.mock('stripe', () => ({
  default: class { constructor() { this.checkout = { sessions: { create: sessionsCreate } }; this.prices = { list: pricesList } } },
}))

const reglage = vi.hoisted(() => ({ ventes: true, fondateur: true }))
vi.mock('../_lancement.js', async importOriginal => ({
  ...(await importOriginal()),
  get VENTES_OUVERTES() { return reglage.ventes },
  tarifFondateurOuvert: () => reglage.fondateur,
}))

const { default: handler } = await import('../_checkout.js')

function mockRes() {
  return {
    statusCode: 0,
    payload: null,
    status(c) { this.statusCode = c; return this },
    json(b) { this.payload = b; return this },
    end() { return this },
  }
}

describe('create-checkout — authentification', () => {
  beforeEach(() => {
    verifyIdToken.mockReset(); sessionsCreate.mockReset(); getUser.mockReset(); pricesList.mockReset()
    getUser.mockResolvedValue({ metadata: { creationTime: '2026-10-01T10:00:00Z' } })
    pricesList.mockImplementation(async ({ lookup_keys }) => ({ data: [{ id: `price_${lookup_keys[0]}` }] }))
  })

  it('refuse (401) sans idToken', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: {} }, res)
    expect(res.statusCode).toBe(401)
    expect(sessionsCreate).not.toHaveBeenCalled()
  })

  it('refuse (401) si le token est invalide', async () => {
    verifyIdToken.mockRejectedValue(new Error('invalid'))
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'x' } }, res)
    expect(res.statusCode).toBe(401)
    expect(sessionsCreate).not.toHaveBeenCalled()
  })

  it('e-mail pas confirmé : la caisse s’ouvre quand même (22/12)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'eleve@test.fr', email_verified: false, firebase: { sign_in_provider: 'password' } })
    sessionsCreate.mockResolvedValue({ url: 'https://stripe.test/session' })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good' } }, res)
    expect(res.statusCode).toBe(200)
    expect(res.payload.url).toBe('https://stripe.test/session')
  })

  it('refuse (403) un compte anonyme (invité de la Battle)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', firebase: { sign_in_provider: 'anonymous' } })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good' } }, res)
    expect(res.statusCode).toBe(403)
    expect(res.payload.error).toBe('EMAIL_NOT_VERIFIED')
    expect(sessionsCreate).not.toHaveBeenCalled()
  })

  it('utilise l’uid du token vérifié, pas celui du body', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'real-uid', email: 'eleve@test.fr', email_verified: true })
    sessionsCreate.mockResolvedValue({ url: 'https://stripe.test/session' })
    const res = mockRes()
    await handler(
      { method: 'POST', body: { idToken: 'good', uid: 'ATTACKER', email: 'attacker@evil.fr' } },
      res,
    )
    expect(res.statusCode).toBe(200)
    expect(res.payload.url).toBe('https://stripe.test/session')
    expect(sessionsCreate).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: expect.objectContaining({ firebaseUid: 'real-uid' }) }),
    )
  })
})

describe('create-checkout — formules et tarif fondateur', () => {
  beforeEach(() => {
    verifyIdToken.mockReset(); sessionsCreate.mockReset(); getUser.mockReset(); pricesList.mockReset()
    reglage.ventes = true; reglage.fondateur = true
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'eleve@test.fr', email_verified: true })
    sessionsCreate.mockResolvedValue({ url: 'https://stripe.test/session' })
    pricesList.mockImplementation(async ({ lookup_keys }) => ({ data: [{ id: `price_${lookup_keys[0]}` }] }))
  })

  const session = () => sessionsCreate.mock.calls[0][0]
  const prixEnvoye = () => session().line_items[0].price

  it('ventes fermées : 403, aucune session', async () => {
    reglage.ventes = false
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good' } }, res)
    expect(res.statusCode).toBe(403)
    expect(res.payload.error).toBe('VENTES_FERMEES')
    expect(sessionsCreate).not.toHaveBeenCalled()
  })

  it('avant le 26 : annuel fondateur, rien de prélevé avant le 26 octobre', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good' } }, res)
    expect(res.statusCode).toBe(200)
    expect(prixEnvoye()).toBe('price_revizplus_fondateur_annuel')
    expect(session().subscription_data.billing_cycle_anchor).toBe(Date.parse('2026-10-26T00:00:00+01:00') / 1000)
    expect(session().subscription_data.proration_behavior).toBe('none')
    expect(session().success_url).toContain('formule=annuel&fondateur=1')
  })

  it('mensuel si demandé', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'mensuel' } }, res)
    expect(prixEnvoye()).toBe('price_revizplus_fondateur_mensuel')
  })

  it('formule inconnue → annuel', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'hebdo' } }, res)
    expect(prixEnvoye()).toBe('price_revizplus_fondateur_annuel')
  })

  it('après le 26 : prix public, prélevé tout de suite, « fondateur » du client ignoré', async () => {
    reglage.fondateur = false
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good', fondateur: true } }, res)
    expect(prixEnvoye()).toBe('price_revizplus_annuel')
    expect(session().subscription_data.billing_cycle_anchor).toBeUndefined()
  })

  it('500 PRICE_NOT_FOUND si le prix n’existe pas dans Stripe', async () => {
    pricesList.mockResolvedValue({ data: [] })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good' } }, res)
    expect(res.statusCode).toBe(500)
    expect(res.payload.error).toBe('PRICE_NOT_FOUND')
    expect(sessionsCreate).not.toHaveBeenCalled()
  })
})

describe('create-checkout — Pass brevet et remises (26/11)', () => {
  const H = 3_600_000
  beforeEach(() => {
    verifyIdToken.mockReset(); sessionsCreate.mockReset(); pricesList.mockReset()
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'eleve@test.fr', email_verified: true })
    pricesList.mockImplementation(async ({ lookup_keys }) => ({ data: [{ id: `price_${lookup_keys[0]}` }] }))
    sessionsCreate.mockResolvedValue({ url: 'https://checkout.stripe.test/s' })
    reglage.fondateur = false
    profilFirestore.valeur = null
    vi.useRealTimers()
  })
  const envoyee = () => sessionsCreate.mock.calls[0][0]

  it('Pass brevet : paiement unique, métadonnées pour le webhook, pas d’abonnement', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-11-26T12:00:00+01:00'), toFake: ['Date'] })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'pass' } }, res)
    expect(res.statusCode).toBe(200)
    expect(envoyee()).toMatchObject({ mode: 'payment', line_items: [{ price: 'price_revizplus_pass_brevet', quantity: 1 }], allow_promotion_codes: true })
    expect(envoyee().metadata).toMatchObject({ firebaseUid: 'u1', formule: 'pass' })
    expect(envoyee().subscription_data).toBeUndefined()
    expect(envoyee().success_url).toContain('formule=pass')
  })

  it('Black Friday : coupon sur l’annuel et sur le Pass, prix payé dans le retour', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-11-28T12:00:00+01:00'), toFake: ['Date'] })
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'annuel' } }, mockRes())
    expect(envoyee().discounts).toEqual([{ coupon: 'bf2026-annuel' }])
    expect(envoyee().allow_promotion_codes).toBeUndefined()
    expect(envoyee().success_url).toContain('prix=29%20%E2%82%AC')
    sessionsCreate.mockClear()
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'pass' } }, mockRes())
    expect(envoyee().discounts).toEqual([{ coupon: 'bf2026-pass' }])
  })

  it('fin d’essai : coupon du mensuel lu dans le profil Firestore, jamais dans la requête', async () => {
    const t = Date.parse('2026-11-26T12:00:00+01:00')
    vi.useFakeTimers({ now: t, toFake: ['Date'] })
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'mensuel', remise: 'fin_essai' } }, mockRes())
    expect(envoyee().discounts).toBeUndefined()
    sessionsCreate.mockClear()
    profilFirestore.valeur = { essaiPlus: { fin: t - 2 * H } }
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'mensuel' } }, mockRes())
    expect(envoyee().discounts).toEqual([{ coupon: 'fin-essai-mensuel' }])
    expect(envoyee().metadata.remise).toBe('fin_essai')
  })

  it('lieu (12/12) : gardé par Stripe (session, abonnement, retours) s’il est dans la liste', async () => {
    const t = Date.parse('2026-12-12T12:00:00+01:00')
    vi.useFakeTimers({ now: t, toFake: ['Date'] })
    profilFirestore.valeur = { essaiPlus: { fin: t - 2 * H } }
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'mensuel', lieu: 'fin_essai' } }, mockRes())
    expect(envoyee().metadata).toMatchObject({ lieu: 'fin_essai', remise: 'fin_essai' })
    expect(envoyee().subscription_data.metadata.lieu).toBe('fin_essai')
    expect(envoyee().success_url).toBe('https://app.revizapp.fr/upgrade-success?formule=mensuel&prix=2%2C99%20%E2%82%AC&lieu=fin_essai')
    expect(envoyee().cancel_url).toBe('https://app.revizapp.fr/scan?revizplus=annule&lieu=fin_essai')
  })

  it('lieu hors liste : ignoré sans erreur, rien dans Stripe', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-12T12:00:00+01:00'), toFake: ['Date'] })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'mensuel', lieu: '<script>' } }, res)
    expect(res.statusCode).toBe(200)
    expect(envoyee().metadata.lieu).toBeUndefined()
    expect(envoyee().subscription_data.metadata.lieu).toBeUndefined()
    expect(envoyee().success_url).not.toContain('lieu=')
    expect(envoyee().cancel_url).toBe('https://app.revizapp.fr/scan?revizplus=annule')
  })

  it('lieu sur le Pass brevet : metadata du paiement et retours', async () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-12T12:00:00+01:00'), toFake: ['Date'] })
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'pass', lieu: 'limite_exercices' } }, mockRes())
    expect(envoyee().metadata.lieu).toBe('limite_exercices')
    expect(envoyee().payment_intent_data.metadata.lieu).toBe('limite_exercices')
    expect(envoyee().success_url).toContain('formule=pass&lieu=limite_exercices')
    expect(envoyee().cancel_url).toContain('&lieu=limite_exercices')
  })

  it('après le brevet, le Pass ne se vend plus (410)', async () => {
    vi.useFakeTimers({ now: Date.parse('2027-07-11T12:00:00+02:00'), toFake: ['Date'] })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'good', formule: 'pass' } }, res)
    expect(res.statusCode).toBe(410)
    expect(sessionsCreate).not.toHaveBeenCalled()
  })
})

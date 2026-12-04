// Leçon en plusieurs pages : forme de la requête, limite par offre, un seul scan décompté.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const verifyIdToken = vi.fn()
const consumeQuota = vi.fn()
const refundQuota = vi.fn()
const etat = { plan: 'free', offert: false }

vi.mock('../_firebaseAdmin.js', () => ({
  getAuthAdmin: () => ({ verifyIdToken }),
  getDb: () => ({ collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ plan: etat.plan }) }) }) }) }),
}))
vi.mock('../_quota.js', () => ({
  FREE_LIMIT: 3,
  consumeQuota: (...a) => consumeQuota(...a),
  refundQuota: (...a) => refundQuota(...a),
}))
vi.mock('../_offert.js', () => ({ revizPlusOffertServeur: async () => etat.offert }))
vi.mock('../_limiteParent.js', () => ({ marquerLimite: vi.fn() }))

const { default: handler } = await import('../analyse-image.js')

function mockRes() {
  return { statusCode: 0, payload: null, status(c) { this.statusCode = c; return this }, send(b) { this.payload = b; return this }, setHeader() { return this } }
}
const anthropicFetch = vi.fn()
const pages = n => Array.from({ length: n }, (_, i) => ({ data: `page${i + 1}`, mediaType: 'image/jpeg' }))
const appel = body => { const res = mockRes(); return handler({ method: 'POST', body: { level: { cycle: 'college' }, idToken: 'good', ...body } }, res).then(() => res) }
const contenuEnvoye = () => JSON.parse(anthropicFetch.mock.calls[0][1].body).messages[0].content

describe('analyse-image — leçon en plusieurs pages', () => {
  beforeEach(() => {
    etat.plan = 'free'; etat.offert = false
    verifyIdToken.mockReset().mockResolvedValue({ uid: 'u1', email_verified: true })
    consumeQuota.mockReset().mockResolvedValue({ allowed: true })
    refundQuota.mockReset()
    anthropicFetch.mockReset().mockResolvedValue({ ok: true, json: async () => ({ content: [{ text: 'RESULT' }] }) })
    vi.stubGlobal('fetch', anthropicFetch)
  })

  it('3 pages en gratuit : toutes envoyées dans un seul appel, un seul scan décompté', async () => {
    const res = await appel({ images: pages(3) })
    expect(res.statusCode).toBe(200)
    expect(anthropicFetch).toHaveBeenCalledTimes(1)
    const contenu = contenuEnvoye()
    expect(contenu.filter(b => b.type === 'image').map(b => b.source.data)).toEqual(['page1', 'page2', 'page3'])
    expect(contenu.at(-1).text).toContain('Les 3 images')
    expect(consumeQuota).toHaveBeenCalledTimes(1)
  })

  it('4 pages en gratuit : refus (403 TOO_MANY_PAGES), sans scan ni appel IA', async () => {
    const res = await appel({ images: pages(4) })
    expect(res.statusCode).toBe(403)
    expect(res.payload).toBe('TOO_MANY_PAGES')
    expect(consumeQuota).not.toHaveBeenCalled()
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('10 pages avec Réviz+ (abonné) ou pendant l’essai : acceptées', async () => {
    etat.plan = 'premium'
    expect((await appel({ images: pages(10) })).statusCode).toBe(200)
    etat.plan = 'free'; etat.offert = true
    expect((await appel({ images: pages(10) })).statusCode).toBe(200)
    expect(contenuEnvoye().filter(b => b.type === 'image')).toHaveLength(10)
  })

  it('11 pages : refus (400) même avec Réviz+', async () => {
    etat.plan = 'premium'
    const res = await appel({ images: pages(11) })
    expect(res.statusCode).toBe(400)
    expect(res.payload).toBe('TOO_MANY_PAGES')
    expect(verifyIdToken).not.toHaveBeenCalled()
  })

  it('le poids se compte toutes pages réunies (413 IMAGE_TOO_LARGE)', async () => {
    const lourdes = [1, 2, 3].map(() => ({ data: 'a'.repeat(1.5 * 1024 * 1024), mediaType: 'image/jpeg' }))
    const res = await appel({ images: lourdes })
    expect(res.statusCode).toBe(413)
    expect(res.payload).toBe('IMAGE_TOO_LARGE')
  })

  it('forme invalide : liste vide, page sans données, type refusé', async () => {
    expect((await appel({ images: [] })).statusCode).toBe(400)
    expect((await appel({ images: [{ data: { evil: true }, mediaType: 'image/jpeg' }] })).statusCode).toBe(400)
    const res = await appel({ images: [...pages(1), { data: 'x', mediaType: 'image/svg+xml' }] })
    expect(res.payload).toBe('INVALID_MEDIA_TYPE')
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('l’ancien format à une image marche toujours, avec la consigne d’origine', async () => {
    const res = await appel({ imageData: 'seule', mediaType: 'image/png' })
    expect(res.statusCode).toBe(200)
    const contenu = contenuEnvoye()
    expect(contenu.filter(b => b.type === 'image')).toHaveLength(1)
    expect(contenu.at(-1).text).toContain("L'image ci-dessus")
  })
})

// Pages ajoutées à une leçon existante : pas de scan décompté, limite de pages au total.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const verifyIdToken = vi.fn()
const consumeQuota = vi.fn()
const refundQuota = vi.fn()
const consumeAjout = vi.fn()
const refundAjout = vi.fn()
const etat = { plan: 'free', offert: false }

vi.mock('../_firebaseAdmin.js', () => ({
  getAuthAdmin: () => ({ verifyIdToken }),
  getDb: () => ({ collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ plan: etat.plan }) }) }) }) }),
}))
vi.mock('../_quota.js', () => ({
  FREE_LIMIT: 5,
  consumeQuota: (...a) => consumeQuota(...a),
  refundQuota: (...a) => refundQuota(...a),
  consumeAjout: (...a) => consumeAjout(...a),
  refundAjout: (...a) => refundAjout(...a),
}))
vi.mock('../_offert.js', () => ({ revizPlusOffertServeur: async () => etat.offert }))
vi.mock('../_limiteParent.js', () => ({ marquerLimite: vi.fn() }))

const { default: handler } = await import('../analyse-image.js')

function mockRes() {
  return { statusCode: 0, payload: null, status(c) { this.statusCode = c; return this }, send(b) { this.payload = b; return this }, setHeader() { return this } }
}
const anthropicFetch = vi.fn()
const pages = n => Array.from({ length: n }, (_, i) => ({ data: `page${i + 1}`, mediaType: 'image/jpeg' }))
const contexte = { titre: 'La Première Guerre mondiale', matiere: 'Histoire', cartes: ['Qui sont les poilus ?'] }
const appel = body => { const res = mockRes(); return handler({ method: 'POST', body: { level: { cycle: 'college' }, idToken: 'good', ...body } }, res).then(() => res) }

describe('analyse-image — pages ajoutées à une leçon', () => {
  beforeEach(() => {
    etat.plan = 'free'; etat.offert = false
    verifyIdToken.mockReset().mockResolvedValue({ uid: 'u1', email_verified: true })
    consumeQuota.mockReset().mockResolvedValue({ allowed: true })
    consumeAjout.mockReset().mockResolvedValue({ allowed: true })
    refundQuota.mockReset().mockResolvedValue(); refundAjout.mockReset().mockResolvedValue()
    anthropicFetch.mockReset().mockResolvedValue({ ok: true, json: async () => ({ content: [{ text: 'RESULT' }] }) })
    vi.stubGlobal('fetch', anthropicFetch)
  })

  it('gratuit, 1 page déjà là + 2 nouvelles : accepté, aucun scan décompté', async () => {
    const res = await appel({ images: pages(2), complement: { pages: 1, contexte } })
    expect(res.statusCode).toBe(200)
    expect(consumeQuota).not.toHaveBeenCalled()
    expect(consumeAjout).toHaveBeenCalledTimes(1)
    const texte = JSON.parse(anthropicFetch.mock.calls[0][1].body).messages[0].content.at(-1).text
    expect(texte).toContain('nouvelles pages')
    expect(texte).toContain('« La Première Guerre mondiale »')
    expect(texte).toContain('- Qui sont les poilus ?')
  })

  it('gratuit, 2 pages déjà là + 2 nouvelles : refus (403 TOO_MANY_PAGES), sans appel IA', async () => {
    const res = await appel({ images: pages(2), complement: { pages: 2, contexte } })
    expect(res.statusCode).toBe(403)
    expect(res.payload).toBe('TOO_MANY_PAGES')
    expect(consumeAjout).not.toHaveBeenCalled()
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('Réviz+ : jusqu’à 10 pages au total, sans compteur', async () => {
    etat.plan = 'premium'
    expect((await appel({ images: pages(7), complement: { pages: 3, contexte } })).statusCode).toBe(200)
    expect(consumeAjout).not.toHaveBeenCalled()
    expect((await appel({ images: pages(8), complement: { pages: 3, contexte } })).statusCode).toBe(400)
  })

  it('un nombre de pages déjà là absent ou farfelu compte pour 1', async () => {
    expect((await appel({ images: pages(3), complement: { pages: -4, contexte } })).statusCode).toBe(403)
    expect((await appel({ images: pages(2), complement: { contexte } })).statusCode).toBe(200)
  })

  it('trop d’ajouts dans la semaine (client modifié) : 429, sans appel IA', async () => {
    consumeAjout.mockResolvedValue({ allowed: false })
    const res = await appel({ images: pages(1), complement: { pages: 1, contexte } })
    expect(res.statusCode).toBe(429)
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('e-mail non confirmé : il faut confirmer avant de compléter', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email_verified: false, firebase: { sign_in_provider: 'password' } })
    const res = await appel({ images: pages(1), complement: { pages: 1, contexte } })
    expect(res.statusCode).toBe(403)
    expect(res.payload).toBe('EMAIL_NOT_VERIFIED')
  })

  it('page refusée (illisible) ou IA en panne : l’ajout est rendu', async () => {
    anthropicFetch.mockResolvedValue({ ok: true, json: async () => ({ content: [{ text: '{"error":"ILLISIBLE","raison":"floue"}' }] }) })
    await appel({ images: pages(1), complement: { pages: 1, contexte } })
    expect(refundAjout).toHaveBeenCalledTimes(1)
    expect(refundQuota).not.toHaveBeenCalled()
    anthropicFetch.mockResolvedValue({ ok: false, status: 500 })
    await appel({ images: pages(1), complement: { pages: 1, contexte } })
    expect(refundAjout).toHaveBeenCalledTimes(2)
  })
})

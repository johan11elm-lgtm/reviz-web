import { describe, it, expect, vi, beforeEach } from 'vitest'

const verifyIdToken = vi.fn()
const consumeQuota = vi.fn()
const refundQuota = vi.fn()
const profil = { plan: 'premium' }

vi.mock('../_firebaseAdmin.js', () => ({
  getAuthAdmin: () => ({ verifyIdToken }),
  getDb: () => ({
    collection: () => ({
      doc: () => ({
        get: async () => ({ exists: true, data: () => ({ ...profil }) }),
      }),
    }),
  }),
}))
vi.mock('../_quota.js', () => ({
  FREE_LIMIT: 3,
  consumeQuota: (...a) => consumeQuota(...a),
  refundQuota: (...a) => refundQuota(...a),
}))
vi.mock('../_systemPrompt.js', () => ({
  MODEL: 'test-model',
  MODEL_PHOTO: 'photo-model',
  buildSystemPrompt: () => 'sys',
  buildLessonUserMessage: (t) => t,
  LESSON_IMAGE_INSTRUCTION: 'img',
}))

const { default: analyseHandler } = await import('../analyse.js')
const { default: analyseImageHandler } = await import('../analyse-image.js')

function mockRes() {
  return {
    statusCode: 0,
    payload: null,
    status(c) { this.statusCode = c; return this },
    send(b) { this.payload = b; return this },
    setHeader() { return this },
  }
}

const anthropicFetch = vi.fn()

const CASES = [
  {
    name: 'analyse',
    handler: analyseHandler,
    body: { text: 'ma leçon', level: { cycle: 'college' } },
  },
  {
    name: 'analyse-image',
    handler: analyseImageHandler,
    body: { imageData: 'abc123', mediaType: 'image/png', level: { cycle: 'college' } },
  },
]

describe.each(CASES)('$name — email pas confirmé', ({ handler, body }) => {
  beforeEach(() => {
    verifyIdToken.mockReset()
    consumeQuota.mockReset()
    refundQuota.mockReset()
    anthropicFetch.mockReset()
    vi.stubGlobal('fetch', anthropicFetch)
    profil.plan = 'premium'
  })

  it('refuse (401) sans idToken', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body } }, res)
    expect(res.statusCode).toBe(401)
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('refuse (401) si le token est invalide', async () => {
    verifyIdToken.mockRejectedValue(new Error('invalid'))
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body, idToken: 'x' } }, res)
    expect(res.statusCode).toBe(401)
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('refuse (401) un compte anonyme (invité de la Battle), sans quota ni appel IA', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'anon1', firebase: { sign_in_provider: 'anonymous' } })
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body, idToken: 'good' } }, res)
    expect(res.statusCode).toBe(401)
    expect(consumeQuota).not.toHaveBeenCalled()
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('email non vérifié : le scan passe, avec les mêmes limites que les autres (22/12)', async () => {
    profil.plan = 'free'
    verifyIdToken.mockResolvedValue({ uid: 'u1', email_verified: false, firebase: { sign_in_provider: 'password' } })
    consumeQuota.mockResolvedValue({ allowed: true })
    anthropicFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ text: 'RESULT' }] }),
    })
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body, idToken: 'good' } }, res)
    expect(res.statusCode).toBe(200)
    expect(consumeQuota).toHaveBeenCalledWith(expect.objectContaining({ uid: 'u1', sansEmail: false }))
  })

  it('email non vérifié, scans de la semaine utilisés : la limite habituelle (429)', async () => {
    profil.plan = 'free'
    verifyIdToken.mockResolvedValue({ uid: 'u1', email_verified: false, firebase: { sign_in_provider: 'password' } })
    consumeQuota.mockResolvedValue({ allowed: false })
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body, idToken: 'good' } }, res)
    expect(res.statusCode).toBe(429)
    expect(res.payload).toBe('RATE_LIMIT')
    expect(anthropicFetch).not.toHaveBeenCalled()
  })

  it('rembourse et répond TIMEOUT (504) si l’IA dépasse le délai', async () => {
    profil.plan = 'free'
    verifyIdToken.mockResolvedValue({ uid: 'u1', email_verified: false })
    consumeQuota.mockResolvedValue({ allowed: true })
    refundQuota.mockResolvedValue()
    anthropicFetch.mockRejectedValue(Object.assign(new Error('timeout'), { name: 'TimeoutError' }))
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body, idToken: 'good' } }, res)
    expect(res.statusCode).toBe(504)
    expect(res.payload).toBe('TIMEOUT')
    expect(refundQuota).toHaveBeenCalledWith(expect.objectContaining({ uid: 'u1', sansEmail: false }))
  })

  it('laisse passer (200) quand l’email est vérifié', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email_verified: true })
    anthropicFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ text: 'RESULT' }] }),
    })
    const res = mockRes()
    await handler({ method: 'POST', body: { ...body, idToken: 'good' } }, res)
    expect(res.statusCode).toBe(200)
    expect(res.payload).toBe('RESULT')
  })
})

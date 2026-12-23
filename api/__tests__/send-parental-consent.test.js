import { describe, it, expect, vi, beforeEach } from 'vitest'

const verifyIdToken = vi.fn()
const docGet = vi.fn()
const docSet = vi.fn()
const docUpdate = vi.fn()
const emailsSend = vi.fn()
const docDelete = vi.fn()

function makeDb() {
  const docRef = { get: docGet, set: docSet, update: docUpdate, delete: docDelete }
  const sub = { doc: () => docRef }
  const userDoc = { collection: () => sub }
  return { collection: () => ({ doc: () => userDoc }) }
}

vi.mock('../_firebaseAdmin.js', () => ({
  getAuthAdmin: () => ({ verifyIdToken }),
  getDb: () => makeDb(),
}))
// Pas de réseau dans les tests : tout domaine a un serveur de messagerie, sauf « nexistepas.fr ».
vi.mock('node:dns', () => {
  const absent = () => Promise.reject(Object.assign(new Error('x'), { code: 'ENOTFOUND' }))
  const selon = ok => d => (d === 'nexistepas.fr' ? absent() : Promise.resolve([ok]))
  const promises = { resolveMx: selon({ exchange: 'mx' }), resolve4: selon('1.2.3.4'), resolve6: selon('::1') }
  return { promises, default: { promises } }
})
vi.mock('resend', () => ({
  Resend: class { constructor() { this.emails = { send: emailsSend } } },
}))

const { default: handler, relancerParents, relancerEleves, RELANCE_APRES_MS, prenomPourEmail } = await import('../send-parental-consent.js')

function mockRes() {
  return {
    statusCode: 0, payload: null, body: null,
    status(c) { this.statusCode = c; return this },
    json(b) { this.payload = b; return this },
    send(b) { this.body = b; return this },
  }
}

beforeEach(() => {
  verifyIdToken.mockReset(); docGet.mockReset(); docSet.mockReset(); docUpdate.mockReset(); emailsSend.mockReset()
  docSet.mockResolvedValue(); docUpdate.mockResolvedValue(); docDelete.mockReset(); docDelete.mockResolvedValue()
  emailsSend.mockResolvedValue({ data: { id: 'e1' }, error: null })
})

describe('send-parental-consent — sécurité', () => {
  it('refuse (401) sans idToken', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { parentEmail: 'p@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(401)
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('refuse (401) si le token est invalide', async () => {
    verifyIdToken.mockRejectedValue(new Error('bad'))
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'x', parentEmail: 'p@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(401)
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('refuse (403) un compte anonyme (invité de la Battle)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'anon', firebase: { sign_in_provider: 'anonymous' } })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'p@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(403)
    expect(emailsSend).not.toHaveBeenCalled()
    expect(docSet).not.toHaveBeenCalled()
  })

  it('refuse (400) si l\'email parent est celui de l\'enfant', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'KID@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(400)
    expect(res.payload.error).toBe('PARENT_EMAIL_IS_CHILD')
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('refuse (400) un email parent mal formé', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'pasunemail', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(400)
    expect(res.payload.error).toBe('INVALID_PARENT_EMAIL')
  })

  it('happy path : envoie l\'email et stocke un consentement pending', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'real-uid', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(200)
    expect(res.payload.ok).toBe(true)
    expect(docSet).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending', parentEmail: 'parent@test.fr' }))
    expect(emailsSend).toHaveBeenCalledWith(expect.objectContaining({ to: 'parent@test.fr' }))
  })

  it('le délai de réponse démarre au premier envoi et survit aux renvois (même après un refus)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, mockRes())
    expect(docSet.mock.calls[0][0].firstRequestedAt).toEqual(expect.any(Number))

    docSet.mockClear()
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'refused', token: null, createdAt: 1000, firstRequestedAt: 1000 }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(200)
    expect(docSet).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending', firstRequestedAt: 1000 }))
  })

  it('l\'email propose seulement de donner son autorisation', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, mockRes())
    const html = emailsSend.mock.calls[0][0].html
    expect(html).toContain('Donner mon autorisation')
    expect(html).toMatch(/approve-consent\?token=[^"]+&uid=u1"/)
    expect(html).not.toContain('refuse')
  })

  it('échappe childName dans le HTML de l\'email (anti-injection)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: '<img src=x onerror=alert(1)>' } }, res)
    const html = emailsSend.mock.calls[0][0].html
    expect(html).not.toContain('<img src=x')
    expect(html).not.toContain('onerror=')
  })

  it('ne laisse pas un texte libre (lien, phrase) passer pour un prénom', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    const res = mockRes()
    const childName = 'Votre compte est bloqué, allez sur https://arnaque.example/login'
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName } }, res)
    const html = emailsSend.mock.calls[0][0].html
    expect(html).not.toContain('arnaque')
    expect(html).not.toContain('https://arnaque')
    expect(html).toContain('<strong>Votre compte est blo</strong>')
  })

  it('ne réinitialise pas un consentement déjà approuvé (anti-lockout)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'approved' }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(200)
    expect(res.payload.alreadyApproved).toBe(true)
    expect(docSet).not.toHaveBeenCalled()
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('throttle (429) un renvoi trop rapproché (email déjà parti = token présent)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', token: 'tok-1', createdAt: Date.now() }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(429)
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('ne throttle PAS le doc pending posé au signup (sans token, aucun email envoyé)', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', createdAt: Date.now() }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(200)
    expect(emailsSend).toHaveBeenCalledWith(expect.objectContaining({ to: 'parent@test.fr' }))
  })
})

describe('send-parental-consent — jeton protégé (clé serveur présente)', () => {
  const avecCle = async fn => {
    process.env.CRON_SECRET = 'cron-secret'
    try { await fn() } finally { delete process.env.CRON_SECRET }
  }

  it('le document garde un germe ; le jeton du lien n’y figure nulle part', () => avecCle(async () => {
    verifyIdToken.mockResolvedValue({ uid: 'real-uid', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(200)
    const doc = docSet.mock.calls[0][0]
    expect(doc).toMatchObject({ status: 'pending', parentEmail: 'parent@test.fr', token: null })
    expect(doc.germe).toMatch(/^[0-9a-f]{32}$/)
    const jeton = emailsSend.mock.calls[0][0].html.match(/approve-consent\?token=([0-9a-f]+)&(?:amp;)?uid=real-uid/)[1]
    expect(jeton).toHaveLength(32)
    expect(JSON.stringify(doc)).not.toContain(jeton)
  }))

  it('throttle (429) aussi quand la demande en cours est un germe', () => avecCle(async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', germe: 'a'.repeat(32), token: null, createdAt: Date.now() }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(429)
    expect(emailsSend).not.toHaveBeenCalled()
  }))

  it('la relance renvoie le même lien, recalculé depuis le germe', () => avecCle(async () => {
    const now = 1_800_000_000_000
    const DAY = 24 * 60 * 60 * 1000
    const { jetonDe } = await import('../_accordParent.js')
    const d = { status: 'pending', germe: 'b'.repeat(32), token: null, parentEmail: 'p@f.fr', createdAt: now - 3 * DAY, firstRequestedAt: now - 3 * DAY }
    const ref = { parent: { parent: { id: 'u1' } }, update: vi.fn(async () => {}) }
    const db = {
      collectionGroup: () => ({ get: async () => ({ docs: [{ data: () => d, ref }] }) }),
      collection: () => ({ doc: () => ({ get: async () => ({ exists: true, data: () => ({ prenom: 'Léa' }) }) }) }),
    }
    const envoyer = vi.fn(async () => {})
    expect(await relancerParents({ db, envoyer, maintenant: now })).toEqual({ relances: 1 })
    expect(envoyer.mock.calls[0][0].html).toContain(`approve-consent?token=${jetonDe('u1', d)}&uid=u1`)
    expect(envoyer.mock.calls[0][0].html).not.toContain('b'.repeat(32))
  }))
})

describe('send-parental-consent — lien à partager (op: lien)', () => {
  const avecCle = async fn => {
    process.env.CRON_SECRET = 'cron-secret'
    try { await fn() } finally { delete process.env.CRON_SECRET }
  }
  const UID = 'AbCdEfGhIjKlMnOpQrStUvWxYz12'

  it('rend un lien signé, sans adresse à fournir, et n’envoie aucun e-mail', () => avecCle(async () => {
    verifyIdToken.mockResolvedValue({ uid: UID, email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', createdAt: 1000 }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'lien' } }, res)
    expect(res.statusCode).toBe(200)
    const url = new URL(res.payload.lien)
    expect(url.pathname).toBe('/api/approve-consent')
    expect(url.searchParams.get('uid')).toBe(UID)
    const { partageValide } = await import('../_accordParent.js')
    expect(partageValide(UID, url.searchParams.get('e'), url.searchParams.get('s'))).toBe(true)
    expect(emailsSend).not.toHaveBeenCalled()
    expect(docSet).not.toHaveBeenCalled()
    // La première création est notée, pour mesurer le parcours.
    expect(docUpdate).toHaveBeenCalledWith({ lienCreeLe: expect.any(Number) })
  }))

  it('le score à montrer suit le lien ; la trace n’est posée qu’une fois', () => avecCle(async () => {
    verifyIdToken.mockResolvedValue({ uid: UID, email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', createdAt: 1000, lienCreeLe: 5 }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'lien', resultat: { score: 4, total: 5 } } }, res)
    const url = new URL(res.payload.lien)
    expect(url.searchParams.get('n')).toBe('4')
    expect(url.searchParams.get('t')).toBe('5')
    expect(docUpdate).not.toHaveBeenCalled()
  }))

  it('sans document d’accord (compte Google) : le lien, sans rien écrire', () => avecCle(async () => {
    verifyIdToken.mockResolvedValue({ uid: UID, email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'lien' } }, res)
    expect(res.payload.lien).toContain('approve-consent?uid=')
    expect(docUpdate).not.toHaveBeenCalled()
    expect(docSet).not.toHaveBeenCalled()
  }))

  it('accord déjà donné : pas de lien', () => avecCle(async () => {
    verifyIdToken.mockResolvedValue({ uid: UID, email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'approved' }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'lien' } }, res)
    expect(res.payload).toEqual({ ok: true, alreadyApproved: true })
  }))

  it('refuse sans jeton (401), un compte anonyme (403), et sans clé serveur (503)', async () => {
    let res = mockRes()
    await handler({ method: 'POST', body: { op: 'lien' } }, res)
    expect(res.statusCode).toBe(401)

    verifyIdToken.mockResolvedValue({ uid: 'anon', firebase: { sign_in_provider: 'anonymous' } })
    res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'lien' } }, res)
    expect(res.statusCode).toBe(403)

    verifyIdToken.mockResolvedValue({ uid: UID, email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
    res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'lien' } }, res)
    expect(res.statusCode).toBe(503)
    expect(res.payload.error).toBe('LIEN_INDISPONIBLE')
  })
})

describe('send-parental-consent — accord coché par l’élève (op: declarer, 22/12)', () => {
  const declarer = async (d, decoded = { uid: 'u1', email: 'kid@test.fr' }) => {
    verifyIdToken.mockResolvedValue(decoded)
    docGet.mockResolvedValue(d ? { exists: true, data: () => d } : { exists: false })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', op: 'declarer' } }, res)
    return res
  }

  it('garde la date et la version de la phrase, sans adresse ni e-mail', async () => {
    const res = await declarer({ status: 'pending', createdAt: 1 })
    expect(res.statusCode).toBe(200)
    expect(docUpdate).toHaveBeenCalledWith({ declareLe: expect.any(Number), declareVersion: 1 })
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('déjà coché ou déjà autorisé : rien n’est réécrit', async () => {
    expect((await declarer({ status: 'pending', createdAt: 1, declareLe: 5 })).statusCode).toBe(200)
    expect((await declarer({ status: 'approved' })).statusCode).toBe(200)
    expect(docUpdate).not.toHaveBeenCalled()
  })

  it('un parent a refusé : la case ne passe pas outre, même après une nouvelle demande', async () => {
    for (const d of [{ status: 'refused', refusedAt: 5 }, { status: 'pending', parentEmail: 'p@f.fr', refusedAt: 5 }]) {
      const res = await declarer(d)
      expect(res.statusCode).toBe(403)
      expect(res.payload.error).toBe('PARENT_A_REFUSE')
    }
    expect(docUpdate).not.toHaveBeenCalled()
  })

  it('refuse sans jeton (401) et un compte anonyme (403)', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { op: 'declarer' } }, res)
    expect(res.statusCode).toBe(401)
    expect((await declarer(null, { uid: 'anon', firebase: { sign_in_provider: 'anonymous' } })).statusCode).toBe(403)
    expect(docUpdate).not.toHaveBeenCalled()
  })

  it('puis l’adresse du parent : l’accord coché est gardé, le mail le dit et n’annonce pas de suspension faute de réponse', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', createdAt: 1, declareLe: 5, declareVersion: 1 }) })
    const res = mockRes()
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, res)
    expect(res.statusCode).toBe(200)
    expect(docSet).toHaveBeenCalledWith(expect.objectContaining({ status: 'pending', parentEmail: 'parent@test.fr', declareLe: 5, declareVersion: 1 }))
    const { html } = emailsSend.mock.calls[0][0]
    expect(html).toContain('que vous étiez d\'accord')
    expect(html).toContain('Donner mon autorisation')
    expect(html).not.toContain('Sans votre autorisation sous 10 jours')
  })

  it('demande renvoyée après un refus : le refus reste noté, l’accord coché tombe', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'refused', refusedAt: 7, createdAt: 1, declareLe: 5 }) })
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, mockRes())
    expect(docSet.mock.calls[0][0]).toMatchObject({ status: 'pending', refusedAt: 7 })
    expect(docSet.mock.calls[0][0]).not.toHaveProperty('declareLe')
  })
})

describe('send-parental-consent — relance quotidienne (cron)', () => {
  const DAY = 24 * 60 * 60 * 1000
  const now = 1_800_000_000_000
  // Faux Firestore : demandes (collectionGroup) + profils users/{uid}.
  function fakeDb(demandes, profils = {}) {
    const docs = Object.entries(demandes).map(([uid, data]) => ({
      data: () => data,
      ref: { parent: { parent: { id: uid } }, update: vi.fn(async () => {}) },
    }))
    return {
      docs,
      collectionGroup: () => ({ get: async () => ({ docs }) }),
      collection: () => ({ doc: uid => ({ get: async () => ({ exists: !!profils[uid], data: () => profils[uid] }) }) }),
    }
  }
  const enAttente = (depuis, extra = {}) => ({ status: 'pending', token: 'tok', parentEmail: 'p@f.fr', createdAt: now - depuis, firstRequestedAt: now - depuis, ...extra })

  it('relance une fois les parents sans réponse depuis 2 jours, avec le prénom et le même lien', async () => {
    const db = fakeDb({ u1: enAttente(RELANCE_APRES_MS + DAY / 2) }, { u1: { prenom: 'Léa' } })
    const envoyer = vi.fn(async () => {})
    expect(await relancerParents({ db, envoyer, maintenant: now })).toEqual({ relances: 1 })
    const mail = envoyer.mock.calls[0][0]
    expect(mail.to).toBe('p@f.fr')
    expect(RELANCE_APRES_MS).toBe(2 * DAY)
    expect(mail.subject).toContain('plus que 8 jours')
    expect(mail.html).toContain('Léa')
    expect(mail.html).toContain('approve-consent?token=tok&uid=u1')
    expect(db.docs[0].ref.update).toHaveBeenCalledWith({ relanceLe: now })
  })

  it('ne relance pas : trop tôt, déjà relancé, accès déjà suspendu, autorisé, ou rien d\'envoyé', async () => {
    const db = fakeDb({
      tot: enAttente(DAY),
      deja: enAttente(8 * DAY, { relanceLe: now - DAY }),
      tard: enAttente(10 * DAY),
      ok: { ...enAttente(8 * DAY), status: 'approved' },
      vide: { status: 'pending', createdAt: now - 8 * DAY },
      coche: enAttente(3 * DAY, { declareLe: now - 3 * DAY }),
      dejaNon: enAttente(3 * DAY, { refusedAt: now - 5 * DAY }),
    })
    const envoyer = vi.fn(async () => {})
    expect(await relancerParents({ db, envoyer, maintenant: now })).toEqual({ relances: 0 })
    expect(envoyer).not.toHaveBeenCalled()
  })

  it('adresse rejetée : sautée avant toute lecture du profil (12/12)', async () => {
    const db = fakeDb({ u1: enAttente(8 * DAY, { parentEmail: 'mort@f.fr' }), u2: enAttente(8 * DAY) }, { u1: { prenom: 'A' }, u2: { prenom: 'B' } })
    const lus = []
    const collection = db.collection
    db.collection = () => ({ doc: uid => { lus.push(uid); return collection().doc(uid) } })
    const envoyer = Object.assign(vi.fn(async () => {}), { ecartee: a => a === 'mort@f.fr' })
    expect(await relancerParents({ db, envoyer, maintenant: now })).toEqual({ relances: 1 })
    expect(lus).toEqual(['u2'])
    expect(envoyer.mock.calls.map(c => c[0].to)).toEqual(['p@f.fr'])
  })

  it('un envoi en échec n\'est pas marqué relancé (réessayé le lendemain)', async () => {
    const db = fakeDb({ u1: enAttente(8 * DAY) })
    const envoyer = vi.fn(async () => { throw new Error('resend down') })
    expect(await relancerParents({ db, envoyer, maintenant: now })).toEqual({ relances: 0 })
    expect(db.docs[0].ref.update).not.toHaveBeenCalled()
  })

  it('GET ne lance plus la tâche du soir (découpée en lots, api/_tacheSoir.js) : 405, même avec le secret', async () => {
    process.env.CRON_SECRET = 'cron-secret'
    for (const authorization of ['Bearer faux', 'Bearer cron-secret']) {
      const res = mockRes()
      await handler({ method: 'GET', headers: { authorization } }, res)
      expect(res.statusCode).toBe(405)
    }
    expect(emailsSend).not.toHaveBeenCalled()
    expect(docGet).not.toHaveBeenCalled()
    delete process.env.CRON_SECRET
  })

  it('un renvoi par l\'élève garde la trace de la relance', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: true, data: () => ({ status: 'pending', token: 't', createdAt: 0, firstRequestedAt: 0, relanceLe: 5 }) })
    await handler({ method: 'POST', body: { idToken: 'ok', parentEmail: 'parent@test.fr', childName: 'Léa' } }, mockRes())
    expect(docSet).toHaveBeenCalledWith(expect.objectContaining({ relanceLe: 5, firstRequestedAt: 0 }))
  })
})


describe('send-parental-consent — relance des élèves sans email parent (cron)', () => {
  const DAY = 24 * 60 * 60 * 1000
  const now = 1_800_000_000_000
  function fakeDb(demandes, profils = {}) {
    const docs = Object.entries(demandes).map(([uid, data]) => ({
      data: () => data,
      ref: { parent: { parent: { id: uid } }, update: vi.fn(async () => {}) },
    }))
    return {
      docs,
      collectionGroup: () => ({ get: async () => ({ docs }) }),
      collection: () => ({ doc: uid => ({ get: async () => ({ exists: !!profils[uid], data: () => profils[uid] }) }) }),
    }
  }
  const sansAdresse = (depuis, extra = {}) => ({ status: 'pending', createdAt: now - depuis, ...extra })
  const emailDe = async uid => `${uid}@eleve.fr`

  it('J+3 : un email à l\'élève avec les jours restants et le lien vers l\'écran parent', async () => {
    const db = fakeDb({ u1: sansAdresse(3 * DAY + DAY / 2) }, { u1: { prenom: 'Léa' } })
    const envoyer = vi.fn(async () => {})
    expect(await relancerEleves({ db, envoyer, emailDe, maintenant: now })).toEqual({ relancesEleves: 1 })
    const mail = envoyer.mock.calls[0][0]
    expect(mail.to).toBe('u1@eleve.fr')
    expect(mail.subject).toContain('Plus que 12 jours')
    expect(mail.html).toContain('Léa')
    expect(mail.html).toContain('app.revizapp.fr/consent-pending')
    expect(db.docs[0].ref.update).toHaveBeenCalledWith({ relancesEleve: [3] })
  })

  it('J+14 : dernier jour ; un palier manqué n\'est pas envoyé en double', async () => {
    const db = fakeDb({ u1: sansAdresse(14 * DAY + DAY / 2, { relancesEleve: [3] }) })
    const envoyer = vi.fn(async () => {})
    expect(await relancerEleves({ db, envoyer, emailDe, maintenant: now })).toEqual({ relancesEleves: 1 })
    expect(envoyer.mock.calls[0][0].subject).toContain('Dernier jour')
    expect(db.docs[0].ref.update).toHaveBeenCalledWith({ relancesEleve: [3, 10, 14] })
  })

  it('ne relance pas : trop tôt, palier déjà fait, délai écoulé, email parent donné, autorisé, sans email', async () => {
    const db = fakeDb({
      tot: sansAdresse(2 * DAY),
      fait: sansAdresse(4 * DAY, { relancesEleve: [3] }),
      tard: sansAdresse(15 * DAY),
      parent: sansAdresse(4 * DAY, { parentEmail: 'p@f.fr', token: 't' }),
      ok: sansAdresse(4 * DAY, { status: 'approved' }),
      coche: sansAdresse(4 * DAY, { declareLe: now - DAY }),
      anonyme: sansAdresse(4 * DAY),
    })
    const envoyer = vi.fn(async () => {})
    const emailSauf = async uid => (uid === 'anonyme' ? null : `${uid}@eleve.fr`)
    expect(await relancerEleves({ db, envoyer, emailDe: emailSauf, maintenant: now })).toEqual({ relancesEleves: 0 })
    expect(envoyer).not.toHaveBeenCalled()
  })

  it('J+3 sauté si le rappel du lendemain a déjà demandé l\'adresse ; J+10 part quand même', async () => {
    const db = fakeDb({ u1: sansAdresse(3 * DAY + DAY / 2), u2: sansAdresse(10 * DAY + DAY / 2, { relancesEleve: [3] }) }, { u1: { rappelJ1Le: now - 2 * DAY }, u2: { rappelJ1Le: now - 9 * DAY } })
    const envoyer = vi.fn(async () => {})
    expect(await relancerEleves({ db, envoyer, emailDe, maintenant: now })).toEqual({ relancesEleves: 1 })
    expect(envoyer.mock.calls.map(c => c[0].to)).toEqual(['u2@eleve.fr'])
    expect(db.docs[0].ref.update).toHaveBeenCalledWith({ relancesEleve: [3] })
    expect(db.docs[1].ref.update).toHaveBeenCalledWith({ relancesEleve: [3, 10] })
  })

  it('un envoi en échec n\'est pas marqué (réessayé le lendemain)', async () => {
    const db = fakeDb({ u1: sansAdresse(3 * DAY) })
    const envoyer = vi.fn(async () => { throw new Error('resend down') })
    expect(await relancerEleves({ db, envoyer, emailDe, maintenant: now })).toEqual({ relancesEleves: 0 })
    expect(db.docs[0].ref.update).not.toHaveBeenCalled()
  })
})

describe('prenomPourEmail', () => {
  it('garde un prénom composé avec accents, tiret et apostrophe', () => {
    expect(prenomPourEmail('  Marie-Ève  ')).toBe('Marie-Ève')
    expect(prenomPourEmail("N'Golo")).toBe("N'Golo")
  })
  it('retire chiffres, ponctuation, liens et coupe à 20 caractères', () => {
    expect(prenomPourEmail('www.arnaque.fr')).toBe('wwwarnaquefr')
    expect(prenomPourEmail('a'.repeat(50))).toHaveLength(20)
  })
  it('renvoie null quand il ne reste rien', () => {
    expect(prenomPourEmail('<>123')).toBeNull()
    expect(prenomPourEmail(undefined)).toBeNull()
  })
})

// 09/12 : « …@gmail..com » acceptée, e-mail jamais parti, l'élève lisait « envoyé ».
describe('send-parental-consent — adresse qui ne peut rien recevoir', () => {
  const demande = parentEmail => ({ method: 'POST', body: { idToken: 'ok', parentEmail, childName: 'Sarah' } })
  beforeEach(() => {
    verifyIdToken.mockResolvedValue({ uid: 'u1', email: 'kid@test.fr' })
    docGet.mockResolvedValue({ exists: false })
  })

  it.each(['jean-marie.poncharville@gmail..com', 'jean-marie.poncharville@gmail.com'])('refuse (400) %s sans rien écrire ni envoyer', async e => {
    const res = mockRes()
    await handler(demande(e), res)
    expect(res.statusCode).toBe(400)
    expect(res.payload.error).toBe('INVALID_PARENT_EMAIL')
    expect(docSet).not.toHaveBeenCalled()
    expect(emailsSend).not.toHaveBeenCalled()
  })

  it('refuse (400) un domaine qui n’existe pas', async () => {
    const res = mockRes()
    await handler(demande('papa@nexistepas.fr'), res)
    expect(res.statusCode).toBe(400)
    expect(res.payload).toEqual(expect.objectContaining({ error: 'INVALID_PARENT_EMAIL', raison: 'domaine' }))
  })

  it('signale (502) un envoi refusé et remet la demande comme avant', async () => {
    const avant = { status: 'pending', createdAt: 1 }
    docGet.mockResolvedValue({ exists: true, data: () => avant })
    emailsSend.mockResolvedValue({ data: null, error: { name: 'daily_quota_exceeded', message: 'quota' } })
    const res = mockRes()
    await handler(demande('papa@test.fr'), res)
    expect(res.statusCode).toBe(502)
    expect(res.payload.error).toBe('EMAIL_NOT_SENT')
    expect(docSet).toHaveBeenLastCalledWith(avant)
  })

  it('efface la demande créée si l’envoi échoue et qu’il n’y en avait pas', async () => {
    emailsSend.mockResolvedValue({ data: null, error: { name: 'validation_error', message: 'bad to' } })
    const res = mockRes()
    await handler(demande('papa@test.fr'), res)
    expect(res.statusCode).toBe(400)
    expect(docDelete).toHaveBeenCalled()
  })

  it('répond ok quand l’e-mail est parti', async () => {
    const res = mockRes()
    await handler(demande('jeanmarieponcharville@gmail.com'), res)
    expect(res.statusCode).toBe(200)
    expect(emailsSend).toHaveBeenCalledWith(expect.objectContaining({ to: 'jeanmarieponcharville@gmail.com' }))
  })
})

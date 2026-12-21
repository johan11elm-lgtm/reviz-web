import { describe, it, expect, vi, beforeEach } from 'vitest'

const api = vi.hoisted(() => ({ fetch: vi.fn() }))
const track = vi.hoisted(() => vi.fn())
vi.mock('../firebaseConfig', () => ({ auth: { currentUser: { getIdToken: async () => 'jeton' } } }))
vi.mock('../apiClient.js', () => ({ apiFetch: (...a) => api.fetch(...a) }))
vi.mock('../statsService', () => ({ track }))
vi.mock('../mesure', () => ({ mesurer: vi.fn() }))

const { donnerAccord } = await import('../consentService.js')

const rep = (status, body = { ok: true }) => ({ ok: status < 400, status, json: async () => body })
const corps = () => api.fetch.mock.calls.map(c => JSON.parse(c[1].body))
beforeEach(() => { api.fetch.mockReset().mockResolvedValue(rep(200)); track.mockReset() })

describe('donnerAccord (case « Un de mes parents est d’accord », 22/12)', () => {
  it('sans adresse : la déclaration seule', async () => {
    expect(await donnerAccord('  ', 'Léa', 'inscription')).toEqual({ prevenu: false })
    expect(corps()).toEqual([{ idToken: 'jeton', op: 'declarer' }])
    expect(track.mock.calls).toEqual([['consent_declare']])
  })

  it('avec une adresse : la déclaration, puis l’e-mail au parent', async () => {
    expect(await donnerAccord(' p@f.fr ', 'Léa', 'inscription')).toEqual({ prevenu: true })
    expect(corps()).toEqual([{ idToken: 'jeton', op: 'declarer' }, { idToken: 'jeton', parentEmail: 'p@f.fr', childName: 'Léa' }])
    expect(track.mock.calls).toEqual([['consent_declare'], ['consent_envoye']])
  })

  it('e-mail qui ne part pas : l’élève entre quand même', async () => {
    api.fetch.mockResolvedValueOnce(rep(200)).mockResolvedValueOnce(rep(502, { error: 'EMAIL_NOT_SENT' }))
    expect(await donnerAccord('p@f.fr', 'Léa', 'inscription')).toEqual({ prevenu: false })
  })

  it('adresse refusée : à corriger, avec la suggestion', async () => {
    api.fetch.mockResolvedValueOnce(rep(200)).mockResolvedValueOnce(rep(400, { error: 'INVALID_PARENT_EMAIL', suggestion: 'p@gmail.com' }))
    await expect(donnerAccord('p@gmial.com', 'Léa', 'accord')).rejects.toMatchObject({ message: 'INVALID_PARENT_EMAIL', adresse: true, suggestion: 'p@gmail.com' })
    expect(track).not.toHaveBeenCalled()
  })

  it('déclaration refusée (le parent a dit non) : pas d’e-mail', async () => {
    api.fetch.mockResolvedValue(rep(403, { error: 'PARENT_A_REFUSE' }))
    await expect(donnerAccord('p@f.fr', 'Léa', 'accord')).rejects.toThrow('PARENT_A_REFUSE')
    expect(api.fetch).toHaveBeenCalledTimes(1)
  })
})

import { describe, it, expect, vi, afterEach } from 'vitest'

const api = vi.hoisted(() => ({ apiFetch: vi.fn(async () => ({})), IS_NATIVE: false }))
vi.mock('../apiClient', () => api)
vi.mock('../guestService', () => ({ GUEST_KEY: 'reviz-guest' }))
vi.mock('../interne', () => ({ INTERNE: false }))
const mesure = vi.hoisted(() => ({ mesurer: vi.fn() }))
vi.mock('../mesure', () => mesure)

const { readVia, scanErrorCode, readCodeVideo, track, setProvenance } = await import('../statsService')

afterEach(() => { vi.unstubAllEnvs(); setProvenance(null, null) })

describe('readVia', () => {
  it('lit la provenance dans la chaîne de requête', () => {
    expect(readVia('?via=tiktok')).toBe('tiktok')
    expect(readVia('?utm=x&via=Pinterest')).toBe('pinterest')
  })
  it('renvoie null sans provenance ou avec une valeur vide', () => {
    expect(readVia('')).toBeNull()
    expect(readVia('?via=')).toBeNull()
    expect(readVia('?via=%20')).toBeNull()
  })
  it('tronque une valeur trop longue (le serveur ne garde que la liste fermée)', () => {
    expect(readVia(`?via=${'a'.repeat(50)}`)).toHaveLength(20)
  })
  it('garde le compte TikTok entier, en minuscules', () => {
    expect(readVia('?via=TikTok-Astuces')).toBe('tiktok-astuces')
  })
})

describe('track : provenance d’un compte TikTok', () => {
  it('« tiktok-lecons » part en via « tiktok » + tiktok « lecons », au compteur comme à PostHog', () => {
    vi.stubEnv('MODE', 'production')
    setProvenance('tiktok-lecons', null)
    track('compte_cree', { classe: '4ème' })
    expect(mesure.mesurer).toHaveBeenLastCalledWith('compte_cree', expect.objectContaining({ via: 'tiktok', tiktok: 'lecons', classe: '4ème' }))
    const corps = JSON.parse(api.apiFetch.mock.calls.at(-1)[1].body)
    expect(corps.props).toMatchObject({ via: 'tiktok', tiktok: 'lecons', classe: '4ème' })
  })
  it('une autre provenance part telle quelle, sans compte TikTok', () => {
    vi.stubEnv('MODE', 'production')
    setProvenance('instagram', null)
    track('compte_cree')
    const props = mesure.mesurer.mock.calls.at(-1)[1]
    expect(props.via).toBe('instagram')
    expect(props).not.toHaveProperty('tiktok')
  })
})

describe('scanErrorCode', () => {
  it("garde un code d'erreur en majuscules", () => {
    expect(scanErrorCode('NON_SCOLAIRE')).toBe('NON_SCOLAIRE')
    expect(scanErrorCode('API_ERROR_504')).toBe('API_ERROR_504')
  })
  it('remplace un message libre ou absent par « AUTRE »', () => {
    expect(scanErrorCode('Unexpected token < in JSON')).toBe('AUTRE')
    expect(scanErrorCode('Le théorème de Pythagore')).toBe('AUTRE')
    expect(scanErrorCode(undefined)).toBe('AUTRE')
  })
})

describe('readCodeVideo', () => {
  it('lit le code de la vidéo, en minuscules', () => {
    expect(readCodeVideo('?via=tiktok&v=VF6')).toBe('vf6')
  })
  it('refuse un code mal formé ou absent', () => {
    expect(readCodeVideo('?v=fiches')).toBeNull()
    expect(readCodeVideo('?via=tiktok')).toBeNull()
  })
})

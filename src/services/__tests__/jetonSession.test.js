import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const auth = vi.hoisted(() => ({ currentUser: null }))
vi.mock('../firebaseConfig.js', () => ({ auth }))
const { jetonSession } = await import('../jetonSession.js')

const eleve = { getIdToken: vi.fn(async neuf => (neuf ? 'neuf' : 'jeton')) }

beforeEach(() => { auth.currentUser = null; auth.authStateReady = vi.fn(async () => {}); eleve.getIdToken.mockClear() })
afterEach(() => vi.useRealTimers())

describe('jetonSession', () => {
  it('session déjà là : le jeton tout de suite, sans attendre', async () => {
    auth.currentUser = eleve
    expect(await jetonSession()).toBe('jeton')
    expect(auth.authStateReady).not.toHaveBeenCalled()
    expect(await jetonSession(true)).toBe('neuf')
  })

  it('page qui vient de se charger : attend que Firebase rende la session', async () => {
    let rendre
    auth.authStateReady = vi.fn(() => new Promise(r => { rendre = () => { auth.currentUser = eleve; r() } }))
    const p = jetonSession()
    rendre()
    expect(await p).toBe('jeton')
  })

  it('personne de connecté : null', async () => {
    expect(await jetonSession()).toBeNull()
  })

  it('Firebase ne répond jamais : null au bout de 10 s, l’écran ne reste pas bloqué', async () => {
    vi.useFakeTimers()
    auth.authStateReady = vi.fn(() => new Promise(() => {}))
    const p = jetonSession()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await p).toBeNull()
  })

  it('jeton illisible : null, sans lever', async () => {
    auth.currentUser = { getIdToken: async () => { throw new Error('auth/network-request-failed') } }
    expect(await jetonSession()).toBeNull()
  })
})

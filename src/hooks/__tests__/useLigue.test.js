import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

const auth = vi.hoisted(() => ({ currentUser: null }))
const apiFetch = vi.hoisted(() => vi.fn())
vi.mock('../../services/firebaseConfig', () => ({ auth }))
vi.mock('../../services/apiClient', () => ({ apiFetch }))
vi.mock('../../services/revisionService', () => ({ loadRevisions: () => [] }))
const { useLigue } = await import('../useLigue.js')

beforeEach(() => { sessionStorage.clear(); auth.currentUser = null; apiFetch.mockReset() })

describe('useLigue', () => {
  it('app qui s’ouvre : attend la session avant de demander la ligue', async () => {
    let rendre
    auth.authStateReady = () => new Promise(r => { rendre = () => { auth.currentUser = { getIdToken: async () => 'jeton' }; r() } })
    apiFetch.mockResolvedValue({ ok: true, json: async () => ({ ligue: 'bronze', rang: 4 }) })
    const { result } = renderHook(() => useLigue('u1'))
    await waitFor(() => expect(rendre).toBeTypeOf('function'))
    expect(apiFetch).not.toHaveBeenCalled()
    rendre()
    await waitFor(() => expect(result.current[0]).toEqual({ ligue: 'bronze', rang: 4 }))
    expect(JSON.parse(apiFetch.mock.calls[0][1].body).idToken).toBe('jeton')
  })
})

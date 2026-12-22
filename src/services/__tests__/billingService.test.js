// Caisse Stripe (12/12) : le bouton d'origine (« lieu ») part avec la demande seulement s'il
// est donné ; sans lui, la demande reste celle d'avant.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const apiFetch = vi.fn()
vi.mock('../firebaseConfig', () => ({ auth: { currentUser: { getIdToken: async () => 'jeton' } } }))
vi.mock('../apiClient.js', () => ({ apiFetch: (...a) => apiFetch(...a) }))

const { startCheckout } = await import('../billingService.js')
const corps = () => JSON.parse(apiFetch.mock.calls[0][1].body)

describe('startCheckout', () => {
  beforeEach(() => {
    apiFetch.mockReset()
    // Réponse en échec : la page n'est pas redirigée, seule la demande nous intéresse.
    apiFetch.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'HTTP_500' }) })
  })

  it('avec un lieu : il part dans le corps de la demande', async () => {
    await expect(startCheckout('mensuel', { lieu: 'fin_essai' })).rejects.toThrow('HTTP_500')
    expect(apiFetch).toHaveBeenCalledWith('/api/create-checkout', expect.objectContaining({ method: 'POST' }))
    expect(corps()).toEqual({ idToken: 'jeton', formule: 'mensuel', lieu: 'fin_essai' })
  })

  it('sans lieu : le corps d’avant, sans clé « lieu »', async () => {
    await expect(startCheckout('annuel')).rejects.toThrow('HTTP_500')
    expect(corps()).toEqual({ idToken: 'jeton', formule: 'annuel' })
    expect('lieu' in corps()).toBe(false)
  })

  it('e-mail pas vérifié : l’erreur est rendue telle quelle', async () => {
    apiFetch.mockResolvedValue({ ok: false, status: 403, json: async () => ({ error: 'EMAIL_NOT_VERIFIED' }) })
    await expect(startCheckout('mensuel', { lieu: 'fin_essai' })).rejects.toThrow('EMAIL_NOT_VERIFIED')
  })
})

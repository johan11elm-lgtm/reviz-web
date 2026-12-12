// Le plugin Capacitor est un Proxy qui répond à toute propriété, `then` compris (18/11 :
// l'écran restait sur « Prix de l'App Store… » car l'await du plugin ne se résolvait jamais).
import { describe, it, expect, vi } from 'vitest'

const appels = []
const PRODUITS = [
  { identifier: 'com.reviz.app.plus.annuel', priceString: '49,00 €', price: 49, currencyCode: 'EUR', introPrice: { priceString: '29,00 €', price: 29 } },
  { identifier: 'com.reviz.app.plus.mensuel', priceString: '6,99 €', price: 6.99, currencyCode: 'EUR',
    discounts: [{ identifier: 'fin_essai_299', priceString: '2,99 €', price: 2.99 }] },
  { identifier: 'com.reviz.app.passbrevet', priceString: '29,00 €', price: 29, currencyCode: 'EUR' },
]
const signature = { ok: true }
const natif = { configure: async () => {}, logIn: async () => {},
  getProducts: async ({ productIdentifiers }) => ({ products: PRODUITS.filter(p => productIdentifiers.includes(p.identifier)) }),
  getPromotionalOffer: async () => { if (!signature.ok) throw new Error('signature'); return { signee: true } },
  purchaseDiscountedProduct: async () => ({}), purchaseStoreProduct: async () => ({}) }
// Comme registerPlugin : toute propriété est une méthode, y compris `then` (qui ne répond jamais).
const Purchases = new Proxy({}, { get: (_, prop) => (...a) => { appels.push(prop); return prop in natif ? natif[prop](...a) : new Promise(() => {}) } })

vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'ios' } }))
vi.mock('@revenuecat/purchases-capacitor', () => ({ Purchases }))
vi.mock('../firebaseConfig', () => ({ auth: { currentUser: { uid: 'u1', getIdToken: async () => 't' } } }))
vi.mock('../apiClient.js', () => ({ apiFetch: vi.fn() }))
vi.stubEnv('VITE_REVENUECAT_IOS', 'appl_test')

const { formulesApple, acheterApple, formulesAppleEnCache, formulesAppleDejaLues } = await import('../achatApple.js')

describe('achatApple', () => {
  it('lit les prix sans prendre le plugin pour une promesse', async () => {
    const f = await formulesApple()
    expect(f.annuel.prix).toBe('49,00 €')
    expect(f.mensuel.centimes).toBe(699)
    expect(appels).toEqual(['configure', 'getProducts', 'getProducts'])
  })

  it('lit le Pass brevet, l’offre de lancement de l’annuel et l’offre de fin d’essai du mensuel', async () => {
    const f = await formulesApple()
    expect(f.pass).toMatchObject({ prix: '29,00 €', centimes: 2900 })
    expect(f.annuel.intro).toEqual({ prix: '29,00 €', centimes: 2900 })
    expect(f.mensuel.promo).toMatchObject({ identifier: 'fin_essai_299', priceString: '2,99 €' })
    expect(f.mensuel.intro).toBeNull()
  })

  // 12/12 : avant, une signature en échec faisait acheter au prix plein sans rien dire.
  it('offre promo pas signée : PROMO_INDISPONIBLE, rien n’est acheté', async () => {
    const f = await formulesApple()
    appels.length = 0
    signature.ok = false
    await expect(acheterApple('mensuel', f, { promo: true })).rejects.toThrow('PROMO_INDISPONIBLE')
    expect(appels).not.toContain('purchaseStoreProduct')
    expect(appels).not.toContain('purchaseDiscountedProduct')
    signature.ok = true
  })

  it('offre promo signée : achat au prix remisé', async () => {
    const f = await formulesApple()
    appels.length = 0
    await expect(acheterApple('mensuel', f, { promo: true })).resolves.toBe('achete')
    expect(appels).toContain('purchaseDiscountedProduct')
    expect(appels).not.toContain('purchaseStoreProduct')
  })

  // 12/12 : la fenêtre de fin d'essai affiche le prix dès l'ouverture s'il a déjà été lu.
  it('formules déjà lues : null avant la réponse de l’App Store, puis sans attente', async () => {
    expect(formulesAppleDejaLues()).toBeNull()
    const f = await formulesAppleEnCache()
    expect(formulesAppleDejaLues()).toBe(f)
    expect(formulesAppleDejaLues().mensuel.prix).toBe('6,99 €')
  })
})

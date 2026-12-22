// Réviz+ dans l'app iOS (18/11) : prix de l'App Store, achat intégré, « Demander l'achat »
// (Partage familial), « Restaurer mes achats », et jamais de lien vers le paiement Stripe.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

const refreshPremium = vi.fn(async () => {})
const auth = { consent: {}, isGuest: false, refreshPremium }
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../../../services/billingService', () => ({ startCheckout: vi.fn(), demanderAuParent: vi.fn(), lienPourOffrir: vi.fn(), MESSAGE_OFFRIR: '' }))
vi.mock('../../../services/mesure', () => ({ mesurer: vi.fn() }))
vi.mock('../../../../api/_lancement.js', async orig => ({ ...(await orig()), tarifFondateurOuvert: () => false }))
vi.mock('../../../utils/achat', () => ({ ACHAT_DANS_L_APP: true, ACHAT_APPLE: true, ACHAT_STRIPE: false }))
const FORMULES = {
  annuel: { prix: '54,99 €', centimes: 5499, devise: 'EUR', produit: { identifier: 'com.reviz.app.plus.annuel' } },
  mensuel: { prix: '7,99 €', centimes: 799, devise: 'EUR', produit: { identifier: 'com.reviz.app.plus.mensuel' } },
}
const formulesApple = vi.fn(async () => FORMULES)
const acheterApple = vi.fn()
const restaurerApple = vi.fn()
const prixDejaLus = { valeur: null } // formules déjà reçues de l'App Store (carte de l'accueil)
vi.mock('../../../services/achatApple', () => ({ formulesApple: () => formulesApple(), acheterApple: (...a) => acheterApple(...a), restaurerApple: () => restaurerApple(), introEligible: async () => ({}), formulesAppleEnCache: () => formulesApple(), formulesAppleDejaLues: () => prixDejaLus.valeur }))

const { DecouvrirRevizPlus, DemanderParent, FinEssaiPlus } = await import('../RevizPlusOffre')
const { mesurer } = await import('../../../services/mesure')
function Bienvenue() { const l = useLocation(); return <p>bienvenue {l.search}</p> }
const ecrire = el => render(<MemoryRouter><Routes><Route path="/" element={el} /><Route path="/upgrade-success" element={<Bienvenue />} /></Routes></MemoryRouter>)

describe('Réviz+ dans l’app iOS', () => {
  beforeEach(() => { acheterApple.mockReset(); restaurerApple.mockReset(); refreshPremium.mockClear() })

  it('affiche les prix de l’App Store, les conditions et « Restaurer »', async () => {
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    expect(await screen.findByText('54,99 €')).toBeInTheDocument()
    expect(screen.getByText('7,99 €')).toBeInTheDocument()
    expect(screen.getByText(/renouvelé automatiquement au même prix/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conditions d’utilisation' })).toHaveAttribute('href', '/legal/cgu')
    expect(screen.getByRole('button', { name: 'Restaurer mes achats' })).toBeInTheDocument()
    expect(screen.queryByText(/Stripe/)).not.toBeInTheDocument()
  })

  it('achat réussi : Réviz+ relu, page de bienvenue complète (formule et prix App Store)', async () => {
    acheterApple.mockResolvedValue('achete')
    const onClose = vi.fn()
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={onClose} />)
    fireEvent.click(await screen.findByRole('radio', { name: /Au mois/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    const page = await screen.findByText(/^bienvenue/)
    const q = new URLSearchParams(page.textContent.replace('bienvenue ', ''))
    expect(Object.fromEntries(q)).toEqual({ magasin: 'apple', formule: 'mensuel', prix: '7,99 €' })
    expect(onClose).toHaveBeenCalled()
    expect(acheterApple).toHaveBeenCalledWith('mensuel', FORMULES, { promo: false })
    expect(refreshPremium).toHaveBeenCalled()
  })

  it('« Demander l’achat » : le parent valide, l’élève est prévenu', async () => {
    acheterApple.mockResolvedValue('en_attente')
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    await screen.findByText('54,99 €')
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    expect(await screen.findByRole('heading', { name: 'Demande envoyée' })).toBeInTheDocument()
  })

  it('achat annulé : l’offre reste là, sans message', async () => {
    acheterApple.mockResolvedValue('annule')
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    await screen.findByText('54,99 €')
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Passer à Réviz+' })).not.toBeDisabled())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('restaurer sans abonnement : le dit', async () => {
    restaurerApple.mockResolvedValue(false)
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer mes achats' }))
    expect(await screen.findByText('Aucun achat Réviz+ trouvé sur ce compte Apple.')).toBeInTheDocument()
  })

  it('App Store injoignable : message, pas de bouton actif', async () => {
    formulesApple.mockRejectedValueOnce(new Error('INDISPONIBLE'))
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('L’App Store ne répond pas')
    expect(screen.getByRole('button', { name: 'Passer à Réviz+' })).toBeDisabled()
  })

  it('pas de « demander à un parent » par lien (paiement Stripe)', () => {
    const { container } = ecrire(<DemanderParent lieu="coach" enBouton />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('offre du moment dans l’app iOS : les prix de l’App Store, jamais ceux du site', async () => {
  const { offreDuMoment } = await import('../RevizPlusOffre')
  const BF = Date.parse('2026-11-28T12:00:00+01:00')
  const APPLE = {
    annuel: { prix: '54,99 €', intro: { prix: '32,99 €' } },
    mensuel: { prix: '7,99 €', promo: { identifier: 'fin_essai_299', priceString: '3,49 €' } },
  }

  it('Black Friday : le prix de lancement d’Apple', () => {
    expect(offreDuMoment({ classe: '3ème', apple: APPLE, maintenant: BF })).toMatchObject({ raison: 'black_friday', titre: 'Réviz+ à 32,99 € la 1re année', texte: expect.stringContaining('Au lieu de 54,99 €') })
  })
  it('sans offre de lancement dans App Store Connect, aucune carte', () => {
    expect(offreDuMoment({ apple: { annuel: { prix: '54,99 €' } }, maintenant: BF })).toBeNull()
    expect(offreDuMoment({ apple: null, maintenant: BF })).toBeNull()
  })
  it('fin d’essai : l’offre promotionnelle d’Apple', () => {
    const t = Date.parse('2026-11-26T12:00:00+01:00')
    expect(offreDuMoment({ apple: APPLE, finEssaiJusquau: t + 5 * 3_600_000, maintenant: t })).toMatchObject({ raison: 'fin_essai', bouton: 'Garder Réviz+ à 3,49 €', base: '7,99 €' })
    expect(offreDuMoment({ apple: { mensuel: { prix: '7,99 €' } }, finEssaiJusquau: t + 5 * 3_600_000, maintenant: t })).toBeNull()
  })
  it('sur le site : les prix du site', () => {
    expect(offreDuMoment({ classe: '4ème', apple: undefined, maintenant: BF })).toMatchObject({ titre: 'Réviz+ à 29 € la 1re année' })
    expect(offreDuMoment({ classe: '3ème', apple: undefined, maintenant: BF })).toMatchObject({ titre: 'Pass brevet à 19 €' })
  })
})

describe('fin d’essai en un geste dans l’app iOS (12/12)', () => {
  // Le prix et sa durée sont insécables sur le bouton : le nom accessible garde ces espaces.
  const bouton = t => new RegExp(`^${t.replace(/[+.]/g, '\\$&').replace(/ /g, '\\s')}$`)
  const H = 3_600_000
  const PROMO = { ...FORMULES, mensuel: { ...FORMULES.mensuel, promo: { identifier: 'fin_essai_299', priceString: '3,49 €' } } }
  const evenements = etape => mesurer.mock.calls.filter(([nom, p]) => nom === 'offre' && p.etape === etape)
  beforeEach(() => {
    localStorage.clear()
    acheterApple.mockReset(); refreshPremium.mockClear(); mesurer.mockClear()
    formulesApple.mockImplementation(async () => PROMO)
    auth.offreFinEssaiJusquau = Date.now() + 46 * H // essai fini depuis 2 h
  })
  afterEach(() => { formulesApple.mockImplementation(async () => FORMULES); delete auth.offreFinEssaiJusquau; prixDejaLus.valeur = null })

  it('le prix de l’App Store sur le bouton, les conditions d’Apple dans la fenêtre, puis l’achat', async () => {
    acheterApple.mockResolvedValue('achete')
    const onClose = vi.fn()
    ecrire(<FinEssaiPlus uid="u1" onClose={onClose} />)
    const garder = await screen.findByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') })
    expect(screen.getByText(/3,49 € le 1er mois, puis abonnement d’un mois à 7,99 €, renouvelé automatiquement, payé avec le compte Apple\. Il se résilie/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Conditions d’utilisation' })).toHaveAttribute('href', '/legal/cgu')
    expect(screen.getByRole('link', { name: 'Confidentialité' })).toHaveAttribute('href', '/legal/confidentialite')
    expect(screen.queryByText(/Stripe/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Demander à un parent/ })).not.toBeInTheDocument()
    fireEvent.click(garder)
    expect(acheterApple).toHaveBeenCalledWith('mensuel', PROMO, { promo: true })
    const page = await screen.findByText(/^bienvenue/)
    expect(Object.fromEntries(new URLSearchParams(page.textContent.replace('bienvenue ', '')))).toEqual({ magasin: 'apple', formule: 'mensuel', prix: '3,49 €' })
    expect(refreshPremium).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse', lieu: 'fin_essai', formule: 'mensuel', magasin: 'apple', geste: 'direct', moment: 'fin', remise: 'fin_essai' })
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'payee', lieu: 'fin_essai', formule: 'mensuel', magasin: 'apple' })
  })

  it('affichage mesuré une fois, au montage, sans attendre les prix d’Apple (prix_lu: false)', async () => {
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', remise: 'fin_essai', magasin: 'apple', prix_lu: false })
    // Les prix arrivent ensuite : pas de second événement.
    await screen.findByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') })
    expect(evenements('fin_essai')).toHaveLength(1)
  })

  it('prix d’Apple déjà lus (carte de l’accueil) : sur le bouton dès l’ouverture (prix_lu: true)', () => {
    prixDejaLus.valeur = PROMO
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    expect(screen.getByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') })).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', remise: 'fin_essai', magasin: 'apple', prix_lu: true })
  })

  it('hors offre : le mensuel au prix de l’App Store, renouvelé au même prix', async () => {
    delete auth.offreFinEssaiJusquau
    acheterApple.mockResolvedValue('annule')
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', magasin: 'apple', prix_lu: false })
    const garder = await screen.findByRole('button', { name: bouton('Garder Réviz+ · 7,99 € par mois') })
    expect(screen.getByText(/Abonnement d’un mois à 7,99 €, renouvelé automatiquement au même prix/)).toBeInTheDocument()
    fireEvent.click(garder)
    expect(acheterApple).toHaveBeenCalledWith('mensuel', PROMO, { promo: false })
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse', lieu: 'fin_essai', formule: 'mensuel', magasin: 'apple', geste: 'direct', moment: 'fin' })
    // Annulé : la fenêtre reste, sans message.
    await waitFor(() => expect(garder).not.toBeDisabled())
    expect(screen.getByRole('heading', { name: 'Ta semaine de Réviz+ est finie' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('l’offre finit entre l’affichage et le toucher : le libellé change, rien n’est acheté sur ce toucher', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    auth.offreFinEssaiJusquau = Date.now() + 60_000
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    const garder = await screen.findByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') })
    vi.setSystemTime(new Date(Date.now() + 120_000)) // l'offre est passée
    fireEvent.click(garder)
    expect(acheterApple).not.toHaveBeenCalled()
    expect(garder).toHaveAccessibleName(bouton('Garder Réviz+ · 7,99 € par mois'))
    vi.useRealTimers()
  })

  it('« Demander l’achat » : la demande attend le parent', async () => {
    acheterApple.mockResolvedValue('en_attente')
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') }))
    expect(await screen.findByRole('heading', { name: 'Demande envoyée' })).toBeInTheDocument()
  })

  it('offre promo pas signée : rien au prix plein sans prévenir, la feuille s’ouvre au prix normal, mensuel coché', async () => {
    acheterApple.mockRejectedValueOnce(new Error('PROMO_INDISPONIBLE')).mockResolvedValueOnce('annule')
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') }))
    expect(await screen.findByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('L’offre n’a pas pu être appliquée. Le prix normal est affiché')
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse_echec', lieu: 'fin_essai', formule: 'mensuel', magasin: 'apple', raison: 'PROMO_INDISPONIBLE' })
    const mensuel = await screen.findByRole('radio', { name: /Au mois/ })
    expect(mensuel).toHaveAttribute('aria-checked', 'true')
    expect(mensuel).toHaveTextContent('7,99 €')
    expect(mensuel).not.toHaveTextContent('3,49 €')
    expect(screen.queryByRole('note')).not.toBeInTheDocument() // plus de bandeau d'offre
    expect(screen.getByText(/Abonnement d’un mois à 7,99 €, renouvelé automatiquement au même prix/)).toBeInTheDocument()
    // Le toucher suivant achète au prix affiché, sans redemander l'offre : pas de boucle.
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    await waitFor(() => expect(acheterApple).toHaveBeenCalledTimes(2))
    expect(acheterApple).toHaveBeenLastCalledWith('mensuel', PROMO, { promo: false })
  })

  it('autre échec de l’achat : repli sur la feuille, l’offre toujours proposée', async () => {
    acheterApple.mockRejectedValue(new Error('ECHEC'))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: bouton('Garder Réviz+ · 3,49 € le 1er mois') }))
    expect(await screen.findByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('L’achat n’a pas abouti')
    expect(await screen.findByRole('radio', { name: /Au mois/ })).toHaveTextContent('3,49 €')
  })

  it('prix de l’App Store pas encore lus : le bouton n’annonce aucun prix et ouvre la feuille', async () => {
    formulesApple.mockImplementation(() => new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Garder Réviz+' }))
    expect(await screen.findByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
    expect(acheterApple).not.toHaveBeenCalled()
  })
})

describe('feuille d’offre dans l’app iOS : offre promo pas signée (12/12)', () => {
  const PROMO = { ...FORMULES, mensuel: { ...FORMULES.mensuel, promo: { identifier: 'fin_essai_299', priceString: '3,49 €' } } }
  beforeEach(() => {
    acheterApple.mockReset(); mesurer.mockClear()
    formulesApple.mockImplementation(async () => PROMO)
    auth.offreFinEssaiJusquau = Date.now() + 46 * 3_600_000
  })
  afterEach(() => { formulesApple.mockImplementation(async () => FORMULES); delete auth.offreFinEssaiJusquau })

  it('après PROMO_INDISPONIBLE, la remise n’est plus proposée : prix plein, message, pas de boucle', async () => {
    acheterApple.mockRejectedValueOnce(new Error('PROMO_INDISPONIBLE')).mockResolvedValueOnce('annule')
    ecrire(<DecouvrirRevizPlus lieu="carte_fin_essai" onClose={() => {}} />)
    const mensuel = await screen.findByRole('radio', { name: /Au mois/ })
    expect(mensuel).toHaveAttribute('aria-checked', 'true')
    expect(mensuel).toHaveTextContent('3,49 €')
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('L’offre n’a pas pu être appliquée. Le prix normal est affiché')
    expect(acheterApple).toHaveBeenNthCalledWith(1, 'mensuel', PROMO, { promo: true })
    expect(mensuel).not.toHaveTextContent('3,49 €')
    expect(screen.getByText(/Abonnement d’un mois à 7,99 €, renouvelé automatiquement au même prix/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    await waitFor(() => expect(acheterApple).toHaveBeenCalledTimes(2))
    expect(acheterApple).toHaveBeenLastCalledWith('mensuel', PROMO, { promo: false })
  })
})

// Paiement Réviz+ (11/11) : le titre reprend ce qui a bloqué l'élève, l'annuel ramené à la
// semaine, et le compte à rebours jusqu'au retour du quota. (Le DOM de test lit les espaces
// insécables comme des espaces simples.)
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

const auth = { consent: {}, isGuest: false }
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }))
const lienPourOffrir = vi.fn(async () => 'https://app.revizapp.fr/api/abonnement?op=offrir&u=x')
vi.mock('../../../services/billingService', () => ({ startCheckout: vi.fn(), demanderAuParent: vi.fn(), lienPourOffrir, MESSAGE_OFFRIR: 'Coucou :' }))
const mesurer = vi.fn()
vi.mock('../../../services/mesure', () => ({ mesurer: (...a) => mesurer(...a) }))
vi.mock('../../../../api/_lancement.js', async orig => ({ ...(await orig()), tarifFondateurOuvert: () => false }))

const { DecouvrirRevizPlus, LimiteAtteinte, FinEssaiPlus, PaiementPasAbouti, DemanderParent, CarteOffreDuMoment, finEssaiVue, veilleFinEssaiVue, joursAvantBrevet, quandFinitEssai } = await import('../RevizPlusOffre')
const { startCheckout } = await import('../../../services/billingService')
const ecrire = el => render(<MemoryRouter>{el}</MemoryRouter>)

describe('offres du 26/11 : Pass brevet, Black Friday, fin d’essai', () => {
  afterEach(() => { vi.useRealTimers(); delete auth.getUserLevel; delete auth.offreFinEssaiJusquau })

  it('en 3e, le Pass brevet est proposé et choisi d’abord', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-26T12:00:00+01:00'))
    auth.getUserLevel = () => ({ classe: '3ème' })
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    expect(screen.getByRole('radio', { name: /Jusqu’au brevet/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('29 €')).toBeInTheDocument()
    expect(screen.getByText(/rien à résilier/)).toBeInTheDocument()
  })

  it('en 4e, pas de Pass brevet', () => {
    auth.getUserLevel = () => ({ classe: '4ème' })
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    expect(screen.queryByRole('radio', { name: /Jusqu’au brevet/ })).not.toBeInTheDocument()
  })

  it('Black Friday : bandeau, annuel à 29 € la 1re année au lieu de 49 €', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-28T12:00:00+01:00'))
    ecrire(<DecouvrirRevizPlus lieu="black_friday" onClose={() => {}} />)
    expect(screen.getByRole('note')).toHaveTextContent('Black Friday')
    expect(screen.getByRole('radio', { name: /À l’année/ })).toHaveTextContent('la 1re année, au lieu de 49 €')
    expect(screen.getByRole('radio', { name: /À l’année/ })).toHaveTextContent('29 €')
    expect(screen.getByText('Ensuite 49 € par an, résiliable à tout moment.')).toBeInTheDocument()
  })

  it('fin d’essai : le mensuel à 2,99 € est présenté d’abord', () => {
    const t = Date.parse('2026-11-26T12:00:00+01:00')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(t))
    auth.offreFinEssaiJusquau = t + 30 * 3_600_000
    ecrire(<DecouvrirRevizPlus lieu="fin_essai" onClose={() => {}} />)
    const mensuel = screen.getByRole('radio', { name: /Au mois/ })
    expect(mensuel).toHaveAttribute('aria-checked', 'true')
    expect(mensuel).toHaveTextContent('2,99 €')
    expect(screen.getByRole('note')).toHaveTextContent('encore 30 h')
  })
})

describe('paiement Réviz+', () => {
  afterEach(() => vi.useRealTimers())

  it('le titre reprend ce qui a bloqué l’élève', () => {
    ecrire(<DecouvrirRevizPlus lieu="limite_exercices" onClose={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Continue tes exercices' })).toBeInTheDocument()
    expect(screen.getByText(/Tes 3 séances du jour sont faites/)).toBeInTheDocument()
  })
  it('sans blocage connu, le titre habituel', () => {
    ecrire(<DecouvrirRevizPlus lieu="badge" onClose={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Réviz+' })).toBeInTheDocument()
  })
  it('l’annuel ramené à la semaine', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-26T12:00:00+01:00')) // hors Black Friday
    ecrire(<DecouvrirRevizPlus lieu="coach" onClose={() => {}} />)
    expect(screen.getByText('soit 0,94 € par semaine')).toBeInTheDocument()
  })
  it('la limite d’exercices dit dans combien de temps les séances reviennent', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-11T19:48:00+01:00'))
    ecrire(<LimiteAtteinte type="exercices" onClose={() => {}} />)
    expect(screen.getByText('Tu as fait tes 3 séances d’exercices du jour. Elles reviennent dans 4 h 12 min.')).toBeInTheDocument()
  })
  it('les scans de la semaine : « lundi » tant que c’est loin, puis le compte à rebours', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-11T10:00:00+01:00'))
    const { unmount } = ecrire(<LimiteAtteinte type="scan" onClose={() => {}} />)
    expect(screen.getByText(/Ils reviennent lundi\./)).toBeInTheDocument()
    unmount()
    vi.setSystemTime(new Date('2026-11-15T22:30:00+01:00'))
    ecrire(<LimiteAtteinte type="scan" onClose={() => {}} />)
    expect(screen.getByText(/Ils reviennent dans 1 h 30 min\./)).toBeInTheDocument()
  })
  it('depuis la limite, l’offre garde le blocage dans son titre', () => {
    ecrire(<LimiteAtteinte type="ia" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '50 questions par jour avec Réviz+' }))
    expect(screen.getByRole('heading', { name: 'Pose toutes tes questions' })).toBeInTheDocument()
  })

  it('l’offre s’adresse à l’élève et rappelle le brevet en 3e', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-17T12:00:00+01:00'))
    auth.currentUser = { displayName: 'Ethan Martin' }
    auth.getUserLevel = () => ({ classe: '3ème' })
    const { unmount } = ecrire(<DecouvrirRevizPlus lieu="badge" onClose={() => {}} />)
    expect(screen.getByText('Pour Ethan · brevet dans 219 jours')).toBeInTheDocument()
    unmount()
    auth.getUserLevel = () => ({ classe: '5ème' })
    ecrire(<DecouvrirRevizPlus lieu="badge" onClose={() => {}} />)
    expect(screen.getByText('Pour Ethan')).toBeInTheDocument()
    delete auth.currentUser; delete auth.getUserLevel
  })
  it('pas de brevet hors 3e ni une fois passé', () => {
    expect(joursAvantBrevet('4ème')).toBeNull()
    expect(joursAvantBrevet('3ème', Date.parse('2027-07-01'))).toBeNull()
  })
  it('rassure et explique pourquoi ce n’est pas gratuit', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-26T12:00:00+01:00')) // hors Black Friday
    ecrire(<DecouvrirRevizPlus lieu="badge" onClose={() => {}} />)
    expect(screen.getByText('Sans publicité')).toBeInTheDocument()
    expect(screen.getByText('Pourquoi Réviz+ n’est pas gratuit ?')).toBeInTheDocument()
    expect(screen.getByText(/moins cher que deux heures de cours particulier/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /Au mois/ }))
    expect(screen.queryByText(/deux heures de cours particulier/)).not.toBeInTheDocument()
  })
  it('fin d’essai : dit ce qui revient, une seule fois, et « Voir les autres formules » mène à l’offre', () => {
    localStorage.clear()
    expect(finEssaiVue('u1')).toBe(false)
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Ta semaine de Réviz+ est finie' })).toBeInTheDocument()
    expect(finEssaiVue('u1')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Voir les autres formules' }))
    expect(screen.getByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
  })
  it('paiement pas terminé : le lieu rendu par Stripe est repris dans la mesure', () => {
    mesurer.mockClear()
    ecrire(<PaiementPasAbouti lieu="fin_essai" onClose={() => {}} />)
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'paiement_annule', lieu: 'fin_essai' })
  })
  it('paiement pas terminé : rien ne part tout seul, réessayer ou envoyer le lien au parent', () => {
    mesurer.mockClear()
    ecrire(<PaiementPasAbouti onClose={() => {}} />)
    expect(screen.getByRole('heading', { name: 'Le paiement n’est pas allé au bout' })).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'paiement_annule' })
    expect(mesurer).not.toHaveBeenCalledWith('offre', expect.objectContaining({ etape: 'demande_parent' }))
    expect(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(screen.getByRole('heading', { name: 'On réessaie' })).toBeInTheDocument()
  })
})

describe('demander à un parent, par message', () => {
  const LIEN = 'https://app.revizapp.fr/api/abonnement?op=offrir&u=x'
  // Écran de téléphone par défaut (le DOM de test se dit large de 1 024 px, donc « ordinateur »).
  const ecran = large => { window.matchMedia = q => ({ matches: large && q.includes('min-width: 1024px'), addEventListener() {}, removeEventListener() {} }) }
  const matchMediaAvant = window.matchMedia
  beforeEach(() => ecran(false))
  afterEach(() => { delete navigator.share; mesurer.mockClear(); lienPourOffrir.mockClear(); window.matchMedia = matchMediaAvant })

  it('sur téléphone : le lien part par la feuille de partage, et la demande est mesurée', async () => {
    const share = vi.fn(async () => {})
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    ecrire(<DemanderParent lieu="limite_exercices" />)
    fireEvent.click(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' }))
    await waitFor(() => expect(lienPourOffrir).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Lui envoyer par message' }))
    await waitFor(() => expect(share).toHaveBeenCalledWith({ text: 'Coucou :', url: LIEN }))
    expect(await screen.findByText(/Ton parent n’a plus qu’à ouvrir le lien/)).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'demande_parent', lieu: 'limite_exercices', moyen: 'message' })
    expect(lienPourOffrir).toHaveBeenCalledTimes(1)
  })
  it('partage annulé : le lien reste affiché et l’e-mail reste possible', async () => {
    Object.defineProperty(navigator, 'share', { value: vi.fn(async () => { throw new Error('AbortError') }), configurable: true })
    ecrire(<DemanderParent lieu="badge" />)
    fireEvent.click(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Lui envoyer par message' }))
    expect(await screen.findByLabelText('Lien à envoyer à ton parent')).toHaveValue(LIEN)
    expect(screen.getByRole('button', { name: 'Envoyer la demande' })).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'demande_parent_annulee', lieu: 'badge' })
  })
  it('sur ordinateur : le message se copie', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    ecrire(<DemanderParent lieu="badge" />)
    fireEvent.click(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Copier le message à lui envoyer' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`Coucou : ${LIEN}`))
    expect(await screen.findByText(/Message copié/)).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'demande_parent', lieu: 'badge', moyen: 'copie' })
  })
  it('sur ordinateur, même si le navigateur sait partager : le message se copie', async () => {
    const share = vi.fn(async () => {})
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    ecran(true)
    ecrire(<DemanderParent lieu="badge" />)
    fireEvent.click(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Copier le message à lui envoyer' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(share).not.toHaveBeenCalled()
  })
  it('lien indisponible : l’erreur s’affiche, l’e-mail reste', async () => {
    lienPourOffrir.mockRejectedValue(new Error('HTTP_500'))
    ecrire(<DemanderParent lieu="badge" />)
    fireEvent.click(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Copier le message à lui envoyer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Le lien n’a pas pu être créé')
    expect(screen.getByLabelText('L’adresse e-mail d’un parent')).toBeInTheDocument()
    lienPourOffrir.mockImplementation(async () => LIEN)
  })
})

describe('fin d’essai en un geste (12/12, A2-01)', () => {
  // Le prix et sa durée sont insécables sur le bouton : le nom accessible garde ces espaces.
  const bouton = t => new RegExp(`^${t.replace(/[+.]/g, '\\$&').replace(/ /g, '\\s')}$`)
  const H = 3_600_000
  const t = Date.parse('2026-12-12T12:00:00+01:00')
  function Ailleurs() { const l = useLocation(); return <p>ailleurs {l.pathname}</p> }
  const ecrireAvecRoutes = el => render(<MemoryRouter><Routes><Route path="/" element={el} /><Route path="*" element={<Ailleurs />} /></Routes></MemoryRouter>)
  const evenements = etape => mesurer.mock.calls.filter(([nom, p]) => nom === 'offre' && p.etape === etape)
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(t))
    startCheckout.mockReset()
    mesurer.mockClear()
  })
  afterEach(() => { vi.useRealTimers(); delete auth.offreFinEssaiJusquau; delete auth.getUserLevel; delete auth.refreshPremium })

  it('pendant l’offre : le prix sur le bouton, la caisse du mensuel s’ouvre sans la feuille', async () => {
    auth.offreFinEssaiJusquau = t + 46 * H // essai fini depuis 2 h
    startCheckout.mockReturnValue(new Promise(() => {})) // redirection vers Stripe en cours
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    const garder = screen.getByRole('button', { name: bouton('Garder Réviz+ · 2,99 € le 1er mois') })
    expect(garder).toHaveClass('rpo-btn', 'rpo-btn--prix')
    expect(screen.getByText('Puis 6,99 € par mois, sans engagement, résiliable à tout moment.')).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', remise: 'fin_essai', magasin: 'web' })
    fireEvent.click(garder)
    expect(startCheckout).toHaveBeenCalledWith('mensuel', { lieu: 'fin_essai' })
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse', lieu: 'fin_essai', formule: 'mensuel', geste: 'direct', moment: 'fin', remise: 'fin_essai' }, { send_instantly: true })
    expect(screen.queryByRole('heading', { name: 'Garde Réviz+' })).not.toBeInTheDocument()
  })

  it('double toucher avant le nouveau rendu : le verrou n’ouvre qu’une caisse', () => {
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    const garder = screen.getByRole('button', { name: /^Garder\sRéviz\+\s·\s/ })
    // Les deux touchers dans le même act : le bouton n'est pas encore désactivé au second.
    act(() => { garder.click(); garder.click() })
    expect(startCheckout).toHaveBeenCalledTimes(1)
    expect(evenements('caisse')).toHaveLength(1)
  })

  it('pendant l’attente : « Un instant… », occupé, et annoncé au lecteur d’écran', () => {
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    const garder = screen.getByRole('button', { name: /^Garder\sRéviz\+\s·\s/ })
    expect(garder).toHaveAttribute('aria-busy', 'false')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    fireEvent.click(garder)
    expect(garder).toBeDisabled()
    expect(garder).toHaveTextContent('Un instant…')
    expect(garder).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveTextContent('Ouverture du paiement, un instant.')
    expect(screen.getByRole('status')).toHaveClass('rpo-lecteur')
  })

  it('retour arrière depuis Stripe (page rendue par le cache) : le bouton revient, la caisse peut se rouvrir', () => {
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    const garder = screen.getByRole('button', { name: /^Garder\sRéviz\+\s·\s/ })
    fireEvent.click(garder)
    expect(garder).toBeDisabled()
    // Une page ordinaire (pas du cache) ne change rien.
    act(() => { window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false })) })
    expect(garder).toBeDisabled()
    act(() => { window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true })) })
    expect(garder).not.toBeDisabled()
    expect(garder).not.toHaveTextContent('Un instant…')
    fireEvent.click(garder)
    expect(startCheckout).toHaveBeenCalledTimes(2)
  })

  it('retour arrière depuis Stripe : la feuille d’offre aussi remet son bouton à zéro', () => {
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<DecouvrirRevizPlus lieu="badge" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    expect(screen.getByRole('button', { name: /Ouverture du paiement/ })).toBeDisabled()
    act(() => { window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true })) })
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    expect(startCheckout).toHaveBeenCalledTimes(2)
  })

  it('hors offre : le mensuel à 6,99 € par mois, sans remise (absente des événements)', () => {
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    expect(screen.getByText('Sans engagement, résiliable à tout moment.')).toBeInTheDocument()
    expect(screen.queryByText(/2,99/)).not.toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', magasin: 'web' })
    fireEvent.click(screen.getByRole('button', { name: bouton('Garder Réviz+ · 6,99 € par mois') }))
    expect(startCheckout).toHaveBeenCalledWith('mensuel', { lieu: 'fin_essai' })
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse', lieu: 'fin_essai', formule: 'mensuel', geste: 'direct', moment: 'fin' }, { send_instantly: true })
  })

  it('l’événement d’affichage part une seule fois, même si la fenêtre se redessine', () => {
    auth.offreFinEssaiJusquau = t + 46 * H
    const { rerender } = ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    rerender(<MemoryRouter><FinEssaiPlus uid="u1" onClose={() => {}} /></MemoryRouter>)
    rerender(<MemoryRouter><FinEssaiPlus uid="u1" onClose={vi.fn()} /></MemoryRouter>)
    expect(evenements('fin_essai')).toHaveLength(1)
  })

  it('l’offre finit entre l’affichage et le toucher : le libellé se met à jour, la caisse ne s’ouvre pas', () => {
    auth.offreFinEssaiJusquau = t + H // plus qu'une heure d'offre
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    const garder = screen.getByRole('button', { name: bouton('Garder Réviz+ · 2,99 € le 1er mois') })
    vi.setSystemTime(new Date(t + 2 * H))
    fireEvent.click(garder)
    expect(startCheckout).not.toHaveBeenCalled()
    expect(evenements('caisse')).toHaveLength(0)
    expect(garder).toHaveAccessibleName(bouton('Garder Réviz+ · 6,99 € par mois'))
    expect(screen.queryByText(/Puis 6,99/)).not.toBeInTheDocument()
    // Le toucher suivant, au prix affiché, ouvre la caisse.
    fireEvent.click(garder)
    expect(startCheckout).toHaveBeenCalledTimes(1)
  })

  it('profil lu avant la fin de l’essai : l’offre se déduit de la fin de l’essai, le profil est relu', () => {
    auth.offreFinEssaiJusquau = null // calculée par AuthContext pendant l'essai
    auth.refreshPremium = vi.fn(() => new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" fin={t - 2 * H} onClose={() => {}} />)
    expect(screen.getByRole('button', { name: bouton('Garder Réviz+ · 2,99 € le 1er mois') })).toBeInTheDocument()
    expect(screen.getByText(/encore 46 h/)).toBeInTheDocument()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', remise: 'fin_essai', magasin: 'web' })
    expect(auth.refreshPremium).toHaveBeenCalledTimes(1)
  })

  it('profil lu avant la fin de l’essai : la feuille ouverte depuis la fenêtre garde l’offre déduite', () => {
    auth.offreFinEssaiJusquau = null
    auth.refreshPremium = vi.fn(() => new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" fin={t - 2 * H} onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Voir les autres formules' }))
    expect(screen.getByRole('radio', { name: /Au mois/ })).toHaveAccessibleName(/2,99/)
  })

  it('profil relu sans offre (déjà abonné une fois) : le prix normal, sans caisse sur le toucher qui suit', async () => {
    auth.offreFinEssaiJusquau = null
    let relire
    auth.refreshPremium = vi.fn(() => new Promise(r => { relire = r }))
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" fin={t - 2 * H} onClose={() => {}} />)
    const garder = screen.getByRole('button', { name: bouton('Garder Réviz+ · 2,99 € le 1er mois') })
    await act(async () => { relire() })
    expect(garder).toHaveAccessibleName(bouton('Garder Réviz+ · 6,99 € par mois'))
    fireEvent.click(garder)
    expect(startCheckout).toHaveBeenCalledWith('mensuel', { lieu: 'fin_essai' })
  })

  it('essai fini depuis plus de 48 h : rien à déduire, pas de relecture du profil', () => {
    auth.offreFinEssaiJusquau = null
    auth.refreshPremium = vi.fn(async () => {})
    ecrire(<FinEssaiPlus uid="u1" fin={t - 50 * H} onClose={() => {}} />)
    expect(screen.getByRole('button', { name: bouton('Garder Réviz+ · 6,99 € par mois') })).toBeInTheDocument()
    expect(auth.refreshPremium).not.toHaveBeenCalled()
  })

  it('en 3e aussi, le geste propose le mensuel ; le Pass reste dans les autres formules', () => {
    auth.getUserLevel = () => ({ classe: '3ème' })
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: bouton('Garder Réviz+ · 6,99 € par mois') }))
    expect(startCheckout).toHaveBeenCalledWith('mensuel', { lieu: 'fin_essai' })
  })

  it('la caisse ne s’ouvre pas : échec mesuré, puis la feuille d’offre avec le message', async () => {
    auth.offreFinEssaiJusquau = t + 46 * H
    startCheckout.mockRejectedValue(new Error('HTTP_500'))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: bouton('Garder Réviz+ · 2,99 € le 1er mois') }))
    expect(await screen.findByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible d’ouvrir le paiement')
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse_echec', lieu: 'fin_essai', formule: 'mensuel', geste: 'direct', moment: 'fin', remise: 'fin_essai', raison: 'HTTP_500' })
    expect(screen.getByRole('radio', { name: /Au mois/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('en 3e, le repli coche le mensuel, pas le Pass brevet', async () => {
    auth.getUserLevel = () => ({ classe: '3ème' })
    startCheckout.mockRejectedValue(new Error('HTTP_500'))
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: bouton('Garder Réviz+ · 6,99 € par mois') }))
    expect(await screen.findByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Jusqu’au brevet/ })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: /Au mois/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('« Voir les autres formules » garde le choix habituel (le Pass en 3e)', () => {
    auth.getUserLevel = () => ({ classe: '3ème' })
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Voir les autres formules' }))
    expect(screen.getByRole('radio', { name: /Jusqu’au brevet/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('e-mail pas vérifié : échec mesuré, la fenêtre se ferme et mène à la vérification', async () => {
    startCheckout.mockRejectedValue(new Error('EMAIL_NOT_VERIFIED'))
    const onClose = vi.fn()
    ecrireAvecRoutes(<FinEssaiPlus uid="u1" onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /^Garder\sRéviz\+\s·\s/ }))
    expect(await screen.findByText('ailleurs /verify-email')).toBeInTheDocument()
    expect(onClose).toHaveBeenCalled()
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse_echec', lieu: 'fin_essai', formule: 'mensuel', geste: 'direct', moment: 'fin', raison: 'EMAIL_NOT_VERIFIED' })
  })

  it('« Demander à un parent » en vrai bouton, puis les liens discrets', () => {
    ecrire(<FinEssaiPlus uid="u1" onClose={() => {}} />)
    expect(screen.getByRole('button', { name: 'Demander à un parent de me l’offrir' })).toHaveClass('rpo-btn--second')
    expect(screen.getByRole('button', { name: 'Voir les autres formules' })).toHaveClass('rpo-lien')
    expect(screen.getByRole('button', { name: 'Continuer en gratuit' })).toHaveClass('rpo-lien')
  })

  it('la veille : prévient seulement, l’heure réelle de la fin, aucun chemin de paiement', () => {
    const onClose = vi.fn()
    ecrire(<FinEssaiPlus uid="u1" moment="veille" fin={t + 3 * H} onClose={onClose} />)
    expect(screen.getByRole('dialog', { name: 'Dernier jour de Réviz+ offert' })).toBeInTheDocument()
    expect(screen.getByText('Ton essai se termine aujourd’hui à 15 h')).toBeInTheDocument()
    expect(screen.getByText(/Ensuite, la version gratuite reprend ses limites/)).toBeInTheDocument()
    expect(screen.queryByText(/€/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Encore un jour/)).not.toBeInTheDocument()
    expect(veilleFinEssaiVue('u1')).toBe(true)
    expect(finEssaiVue('u1')).toBe(false)
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'veille_fin_essai', lieu: 'veille_fin_essai', magasin: 'web' })
    expect(evenements('fin_essai')).toHaveLength(0)
    // Un seul bouton : « Compris ». Ni feuille d'offre, ni parent, ni caisse.
    expect(screen.getAllByRole('button').filter(b => b.getAttribute('aria-label') !== 'Fermer').map(b => b.textContent)).toEqual(['Compris'])
    fireEvent.click(screen.getByRole('button', { name: 'Compris' }))
    expect(onClose).toHaveBeenCalled()
    expect(startCheckout).not.toHaveBeenCalled()
  })

  it('la veille, fin le lendemain : « demain à 8 h »', () => {
    ecrire(<FinEssaiPlus uid="u1" moment="veille" fin={t + 20 * H} onClose={() => {}} />)
    expect(screen.getByText('Ton essai se termine demain à 8 h')).toBeInTheDocument()
  })

  it('l’heure de fin, à Paris : le jour et les minutes', () => {
    expect(quandFinitEssai(t + 3.5 * H, t)).toBe('aujourd’hui à\u00a015\u00a0h\u00a030')
    expect(quandFinitEssai(Date.parse('2026-12-12T23:59:00+01:00'), t)).toBe('aujourd’hui à\u00a023\u00a0h\u00a059')
    // Fin dans la nuit, vue l'après-midi ou le soir : « demain » ferait croire à un jour de plus.
    expect(quandFinitEssai(Date.parse('2026-12-13T00:05:00+01:00'), t)).toBe('cette nuit à\u00a00\u00a0h\u00a005')
    expect(quandFinitEssai(Date.parse('2026-12-13T00:00:00+01:00'), Date.parse('2026-12-12T20:00:00+01:00'))).toBe('cette nuit à\u00a0minuit')
    expect(quandFinitEssai(Date.parse('2026-12-13T02:00:00+01:00'), Date.parse('2026-12-12T03:00:00+01:00'))).toBe('demain à\u00a02\u00a0h')
    expect(quandFinitEssai(Date.parse('2026-12-13T08:00:00+01:00'), Date.parse('2026-12-12T20:00:00+01:00'))).toBe('demain à\u00a08\u00a0h')
  })

  it('la feuille d’offre envoie son lieu jusqu’à la caisse', () => {
    startCheckout.mockReturnValue(new Promise(() => {}))
    ecrire(<DecouvrirRevizPlus lieu="limite_exercices" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    expect(startCheckout).toHaveBeenCalledWith('annuel', { lieu: 'limite_exercices' })
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'caisse', lieu: 'limite_exercices', formule: 'annuel' }, { send_instantly: true })
  })

  it('paiement pas terminé : « Réessayer » garde le lieu d’origine pour la feuille', () => {
    ecrire(<PaiementPasAbouti lieu="fin_essai" onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'vue', lieu: 'fin_essai', achat: true })
    startCheckout.mockReturnValue(new Promise(() => {}))
    fireEvent.click(screen.getByRole('button', { name: 'Passer à Réviz+' }))
    expect(startCheckout).toHaveBeenCalledWith(expect.any(String), { lieu: 'fin_essai' })
  })

  it('paiement pas terminé sans lieu connu : la feuille garde « paiement_annule »', () => {
    ecrire(<PaiementPasAbouti onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'vue', lieu: 'paiement_annule', achat: true })
  })

  it('la carte de l’accueil ouvre la feuille avec son propre lieu', () => {
    auth.offreFinEssaiJusquau = t + 46 * H
    ecrire(<CarteOffreDuMoment classe="4ème" />)
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'carte', lieu: 'fin_essai' })
    fireEvent.click(screen.getByRole('button', { name: 'Garder Réviz+ à 2,99 €' }))
    expect(mesurer).toHaveBeenCalledWith('offre', { etape: 'vue', lieu: 'carte_fin_essai', achat: true })
    expect(screen.getByRole('heading', { name: 'Garde Réviz+' })).toBeInTheDocument()
  })
})

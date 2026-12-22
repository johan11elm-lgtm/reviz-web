import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

const nav = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => nav,
}))
const google = { uid: 'u1', displayName: 'Maman Dupont', email: 'parent@exemple.fr', providerData: [{ providerId: 'google.com' }] }
const lea = { uid: 'u2', displayName: 'Léa', email: 'lea@exemple.fr', providerData: [{ providerId: 'password' }] }
const auth = vi.hoisted(() => ({
  currentUser: null, needsProfileSetup: true, getUserLevel: vi.fn(),
  setUserLevel: vi.fn(), refreshGate: vi.fn(), updateDisplayName: vi.fn(), logout: vi.fn(async () => {}),
}))
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('../../services/firebaseConfig', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({ doc: vi.fn(), setDoc: vi.fn(async () => {}) }))
vi.mock('../../services/userProfileService', () => ({ createUserProfile: vi.fn(async () => {}) }))
const stats = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('../../services/statsService', () => stats)

const { default: FinishSetup } = await import('../FinishSetup')

beforeEach(() => {
  nav.mockClear(); auth.logout.mockClear(); stats.track.mockClear()
  auth.currentUser = google
  auth.needsProfileSetup = true
  auth.getUserLevel.mockReturnValue(null)
})

describe('<FinishSetup /> — fin d’inscription Google, Apple…', () => {
  it('nouveau compte Google : naissance, puis classe et CGU (deux étapes)', () => {
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    expect(screen.getByText('Étape 1 sur 2')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Continuer' })).toBeInTheDocument()
  })

  it('compte e-mail au profil vide, classe connue : seulement la naissance, sans CGU, en une étape', () => {
    auth.currentUser = lea
    auth.getUserLevel.mockReturnValue({ cycle: 'college', classe: '4ème', specialites: [] })
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    expect(screen.getAllByText(/Content de te revoir, Léa/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Il me manque ta date de naissance/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Quand es-tu né·e/)).toBeInTheDocument()
    expect(screen.queryByText(/Étape/)).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.queryByLabelText('Ton prénom')).toBeNull()
  })

  it('compte e-mail sans classe connue : naissance puis classe, toujours sans CGU', () => {
    auth.currentUser = lea
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    expect(screen.getAllByText(/Il me manque deux infos/).length).toBeGreaterThan(0)
    expect(screen.getByText('Étape 1 sur 2')).toBeInTheDocument()
  })

  it('connecté avec le mauvais compte : « Me déconnecter » sort vers la bienvenue', async () => {
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    expect(screen.getByText(/Ce n’est pas ton compte/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Me déconnecter' }))
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/welcome', { replace: true }))
    expect(auth.logout).toHaveBeenCalledTimes(1)
  })

  // Naissance choisie dans les trois listes (année adulte : pas de détour par l'accord parental).
  const naissance = () => {
    fireEvent.change(screen.getByLabelText('Jour'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Mois'), { target: { value: '5' } })
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '1990' } })
  }

  it('nouveau compte Google : compté à part (compte_cree_social), avec sa classe', async () => {
    auth.getUserLevel.mockReturnValue({ cycle: 'college', classe: '4ème', specialites: [] })
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    naissance()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/', { replace: true }))
    expect(stats.track).toHaveBeenCalledTimes(1)
    expect(stats.track).toHaveBeenCalledWith('compte_cree_social', { classe: '4ème' })
  })

  it('renvoyé après une erreur : compte_cree_social ne part qu’une fois', async () => {
    const signaler = vi.fn()
    vi.stubGlobal('reportError', signaler)
    auth.getUserLevel.mockReturnValue({ cycle: 'college', classe: '4ème', specialites: [] })
    auth.refreshGate.mockRejectedValueOnce(new Error('réseau'))
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    naissance()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await screen.findByText('Une erreur est survenue. Réessaie.')
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/', { replace: true }))
    expect(signaler).toHaveBeenCalledTimes(1)
    expect(stats.track).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })

  it('compte e-mail qui complète son profil : pas compté une deuxième fois', async () => {
    auth.currentUser = lea
    auth.getUserLevel.mockReturnValue({ cycle: 'college', classe: '4ème', specialites: [] })
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    naissance()
    fireEvent.click(screen.getByRole('button', { name: 'Continuer' }))
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/', { replace: true }))
    expect(stats.track).not.toHaveBeenCalled()
  })

  it('ouverte à tort (session gardée), puis fiche complète : retour à l’accueil sans rien demander', () => {
    auth.currentUser = lea
    const ecran = () => (
      <MemoryRouter initialEntries={['/finish-setup']}>
        <Routes><Route path="/finish-setup" element={<FinishSetup />} /><Route path="/" element={<p>Accueil</p>} /></Routes>
      </MemoryRouter>
    )
    const { rerender } = render(ecran())
    expect(screen.queryByText('Accueil')).toBeNull()
    auth.needsProfileSetup = false
    rerender(ecran())
    expect(screen.getByText('Accueil')).toBeInTheDocument()
  })

  it('formulaire envoyé : la page choisit la suite, même si la fiche devient complète entre-temps', async () => {
    auth.getUserLevel.mockReturnValue({ cycle: 'college', classe: '4ème', specialites: [] })
    auth.refreshGate.mockImplementationOnce(async () => { auth.needsProfileSetup = false })
    render(<MemoryRouter><FinishSetup /></MemoryRouter>)
    naissance()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }))
    await waitFor(() => expect(nav).toHaveBeenCalledWith('/', { replace: true }))
    expect(nav).toHaveBeenCalledTimes(1)
  })
})

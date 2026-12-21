import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'

const auth = { current: null }
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth.current }))
const service = vi.hoisted(() => ({ donner: vi.fn(), envoyer: vi.fn() }))
vi.mock('../../services/consentService', () => ({
  donnerAccord: (...a) => service.donner(...a),
  sendParentalConsent: (...a) => service.envoyer(...a),
  consentErrorMessage: c => `erreur ${c}`,
}))
vi.mock('../../services/statsService', () => ({ track: vi.fn() }))
vi.mock('../../services/mesure', () => ({ mesurer: vi.fn() }))
vi.mock('../../hooks/useMediaQuery', () => ({ useIsDesktop: () => false }))

const { default: ConsentPending } = await import('../ConsentPending.jsx')
const { ConsentBanner } = await import('../../components/ConsentBanner.jsx')

function SuiteConnexion() {
  const { search } = useLocation()
  return <p>Connexion, puis {new URLSearchParams(search).get('next')}</p>
}

function monter(element, chemin = '/consent-pending') {
  return render(
    <MemoryRouter initialEntries={[chemin]}>
      <Routes>
        <Route path="/consent-pending" element={element} />
        <Route path="/" element={<p>Accueil</p>} />
        <Route path="/connexion" element={<SuiteConnexion />} />
      </Routes>
    </MemoryRouter>,
  )
}

const connecte = (consent, consentBlocked = false) => ({
  currentUser: { uid: 'u1', displayName: 'Léa' },
  consentBlocked, consent, refreshGate: vi.fn(async () => {}), logout: vi.fn(),
})

beforeEach(() => {
  auth.current = null
  service.donner.mockReset().mockResolvedValue({ prevenu: false })
  service.envoyer.mockReset().mockResolvedValue({ ok: true })
})
const cocher = () => fireEvent.click(screen.getByRole('checkbox', { name: /Un de mes parents est d’accord/ }))

describe('Écran de l\'accord d\'un parent', () => {
  it('pendant les 15 jours : reste affiché et propose « Plus tard »', () => {
    auth.current = connecte({ status: 'a-fournir', parentEmail: null, joursRestants: 12 })
    monter(<ConsentPending />)
    // Dans le texte de la carte et sous « Plus tard ».
    expect(screen.getAllByText(/il te reste 12 jours/i)).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: /plus tard/i }))
    expect(screen.getByText('Accueil')).toBeInTheDocument()
  })

  it('case cochée, sans adresse : l’élève entre', async () => {
    auth.current = connecte({ status: 'a-fournir', parentEmail: null, joursRestants: 12 })
    monter(<ConsentPending />)
    cocher()
    fireEvent.click(screen.getByRole('button', { name: 'Commencer à réviser' }))
    await waitFor(() => expect(screen.getByText('Accueil')).toBeInTheDocument())
    expect(service.donner).toHaveBeenCalledWith('', 'Léa', 'accord')
    expect(auth.current.refreshGate).toHaveBeenCalled()
  })

  it('case pas cochée : rien ne part, on le dit', () => {
    auth.current = connecte({ status: 'a-fournir', parentEmail: null, joursRestants: 12 })
    monter(<ConsentPending />)
    fireEvent.click(screen.getByRole('button', { name: 'Commencer à réviser' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Demande à un parent, puis coche la case.')
    expect(service.donner).not.toHaveBeenCalled()
  })

  it('avec l’adresse du parent : elle part avec l’accord ; refusée, elle se corrige ou se vide', async () => {
    service.donner.mockRejectedValueOnce(Object.assign(new Error('PARENT_EMAIL_IS_CHILD'), { adresse: true }))
    auth.current = connecte({ status: 'a-fournir', parentEmail: null, joursRestants: 12 })
    monter(<ConsentPending />)
    cocher()
    const champ = screen.getByLabelText('E-mail de ton parent (facultatif)')
    fireEvent.change(champ, { target: { value: 'lea@famille.fr' } })
    fireEvent.click(screen.getByRole('button', { name: 'Commencer à réviser' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('erreur PARENT_EMAIL_IS_CHILD'))
    expect(service.donner).toHaveBeenCalledWith('lea@famille.fr', 'Léa', 'accord')
    fireEvent.change(champ, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Commencer à réviser' }))
    await waitFor(() => expect(screen.getByText('Accueil')).toBeInTheDocument())
  })

  it('compte en pause : la case le rouvre tout de suite', async () => {
    auth.current = connecte({ status: 'a-demander', parentEmail: null, joursRestants: null }, true)
    monter(<ConsentPending />)
    cocher()
    fireEvent.click(screen.getByRole('button', { name: 'Reprendre mes révisions' }))
    await waitFor(() => expect(screen.getByText('Accueil')).toBeInTheDocument())
  })

  it('ancienne demande restée sans réponse : la case aussi, l’adresse déjà remplie', () => {
    auth.current = connecte({ status: 'sans-reponse', parentEmail: 'p@f.fr', joursRestants: null }, true)
    monter(<ConsentPending />)
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    expect(screen.getByLabelText('E-mail de ton parent (facultatif)')).toHaveValue('p@f.fr')
  })

  it('refus du parent : pas de case, seulement renvoyer la demande', async () => {
    auth.current = connecte({ status: 'refuse', parentEmail: 'p@f.fr', joursRestants: null }, true)
    monter(<ConsentPending />)
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer la demande' }))
    await waitFor(() => expect(service.envoyer).toHaveBeenCalledWith('p@f.fr', 'Léa'))
    expect(service.donner).not.toHaveBeenCalled()
  })

  it('délai écoulé : compte en pause, sans « Plus tard »', () => {
    auth.current = connecte({ status: 'a-demander', parentEmail: null, joursRestants: null }, true)
    monter(<ConsentPending />)
    // La phrase est dans la bulle de Réviz (texte lu + lettres tapées).
    expect(screen.getAllByText(/ton compte est en pause/i).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /plus tard/i })).toBeNull()
  })

  it('lien du rappel ouvert sans session : la connexion, puis retour sur cet écran', () => {
    auth.current = { currentUser: null, consentBlocked: false, consent: null, refreshGate: vi.fn(), logout: vi.fn() }
    monter(<ConsentPending />, '/consent-pending?via=rappel')
    expect(screen.getByText('Connexion, puis /consent-pending?via=rappel')).toBeInTheDocument()
  })

  it('email parti, accès ouvert : renvoie vers l\'accueil', () => {
    auth.current = connecte({ status: 'en-attente', parentEmail: 'p@f.fr', joursRestants: 9 })
    monter(<ConsentPending />)
    expect(screen.getByText('Accueil')).toBeInTheDocument()
  })
})

describe('Bandeau de l\'accueil', () => {
  it('compte à rebours avec un lien vers l\'écran parent', () => {
    auth.current = connecte({ status: 'a-fournir', parentEmail: null, joursRestants: 1 })
    render(<MemoryRouter><ConsentBanner /></MemoryRouter>)
    expect(screen.getByText(/plus que 1 jour/i)).toBeInTheDocument()
    expect(screen.getByText(/montre tes révisions à un parent/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /le faire/i })).toHaveAttribute('href', '/consent-pending')
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { LESSON_TEXT_MAX } from '../../utils/lessonText'

const nav = vi.hoisted(() => vi.fn())
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => nav,
}))
const auth = vi.hoisted(() => ({ guest: false, plus: false }))
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ isPremium: false, isGuest: auth.guest, hasRevizPlus: auth.plus, getUserLevel: () => ({ cycle: 'college', classe: '3ème' }) }),
}))
const quota = vi.hoisted(() => ({ statut: null }))
vi.mock('../../services/scanLimitService', () => ({ getScanStatus: () => quota.statut }))
vi.mock('../../services/billingService', () => ({ startCheckout: vi.fn() }))
const ai = vi.hoisted(() => ({ startAnalysis: vi.fn(), startAnalysisFromImage: vi.fn(), startAnalysisFromImages: vi.fn(), startComplement: vi.fn() }))
const histoire = vi.hoisted(() => ({ lecons: [] }))
vi.mock('../../services/historyService', () => ({ loadLessons: () => histoire.lecons }))
// happy-dom ne décode pas les images : la réduction rend la page telle quelle.
vi.mock('../../utils/downscaleImage', () => ({ downscaleDataUrl: async d => d }))
vi.mock('../../components/revizplus/RevizPlusOffre', () => ({
  DecouvrirRevizPlus: ({ lieu }) => <div role="dialog" aria-label={`offre ${lieu}`} />,
  PaiementPasAbouti: ({ lieu }) => <div role="dialog" aria-label={`paiement pas abouti ${lieu ?? 'sans lieu'}`} />,
}))
vi.mock('../../services/aiService', () => ai)
// happy-dom fait 1024 px de large : on choisit explicitement mobile ou ordinateur par test.
const screenMode = vi.hoisted(() => ({ desktop: false }))
vi.mock('../../hooks/useMediaQuery', () => ({ useIsDesktop: () => screenMode.desktop, useMediaQuery: () => screenMode.desktop }))

const { default: Scan } = await import('../Scan')

const renderAt = (path = '/scan') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/scan" element={<Scan />} /></Routes>
  </MemoryRouter>
)

const LIBRE = { canScan: true, remaining: 2, used: 1, limit: 3, isPremium: false }
const colle = (texte) => {
  fireEvent.click(screen.getByRole('button', { name: /Écrire ma leçon/ }))
  fireEvent.change(screen.getByLabelText('Texte de ta leçon'), { target: { value: texte } })
}

describe('<Scan /> — Scanner une leçon', () => {
  beforeEach(() => {
    localStorage.clear()
    nav.mockReset(); ai.startAnalysis.mockReset(); ai.startAnalysisFromImage.mockReset(); ai.startAnalysisFromImages.mockReset()
    screenMode.desktop = false
    auth.guest = false; auth.plus = false
    quota.statut = LIBRE
    histoire.lecons = []; ai.startComplement.mockReset()
  })

  it('choix : photo, import, texte et le quota de la semaine', () => {
    renderAt()
    expect(screen.getByRole('heading', { name: 'Scanner une leçon' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Prendre une photo/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Importer une photo/ })).toBeInTheDocument()
    expect(screen.getByText('2 scans restants cette semaine')).toBeInTheDocument()
  })

  it('caméra : une photo nette est demandée (sinon l’iPhone filme en 640 × 480)', async () => {
    // Refusée : seule la demande compte ici (happy-dom n'a pas de vrai flux vidéo).
    const getUserMedia = vi.fn(async () => { throw Object.assign(new Error('refus'), { name: 'NotAllowedError' }) })
    const avant = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
    try {
      renderAt()
      fireEvent.click(screen.getByRole('button', { name: /Prendre une photo/ }))
      await waitFor(() => expect(getUserMedia).toHaveBeenCalled())
      const { video } = getUserMedia.mock.calls[0][0]
      expect(video.facingMode).toBe('environment')
      expect(video.width.ideal).toBeGreaterThanOrEqual(1568)
      expect(video.height.ideal).toBeGreaterThanOrEqual(1080)
      expect(await screen.findByText('Accès caméra refusé')).toBeInTheDocument()
    } finally {
      if (avant) Object.defineProperty(navigator, 'mediaDevices', avant)
      else delete navigator.mediaDevices
    }
  })

  it('texte trop court : le bouton attend 200 caractères', () => {
    renderAt()
    colle('Une leçon trop courte.')
    expect(screen.getByRole('button', { name: /Analyser ce texte/ })).toBeDisabled()
    expect(screen.getByText(/sur 200/)).toBeInTheDocument()
  })

  it('texte assez long : « Assez long », puis l’analyse part avec le texte tel quel', () => {
    const texte = 'La photosynthèse. '.repeat(15)
    renderAt()
    colle(texte)
    expect(screen.getByText('Assez long')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Analyser ce texte/ }))
    expect(ai.startAnalysis).toHaveBeenCalledWith(texte, expect.anything())
    expect(nav).toHaveBeenCalledWith('/analyse', { replace: true, state: { depuisScan: true, ensuite: 'fiche' } })
  })

  it('texte trop long : prévient, et n’envoie que le début coupé proprement', () => {
    const texte = 'Phrase de leçon. '.repeat(Math.ceil(LESSON_TEXT_MAX / 17) + 50)
    renderAt()
    colle(texte)
    expect(screen.getByText(/j’analyse les 15.000 premiers caractères/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Analyser les 15.000 premiers caractères/ }))
    const envoye = ai.startAnalysis.mock.calls[0][0]
    expect(envoye.length).toBeLessThanOrEqual(LESSON_TEXT_MAX)
    expect(texte.startsWith(envoye.trimEnd().slice(0, 100))).toBe(true)
  })

  it('?mode=texte : le texte collé revient, prêt à corriger', () => {
    localStorage.setItem('reviz-lesson-text', 'Texte à corriger')
    renderAt('/scan?mode=texte')
    expect(screen.getByLabelText('Texte de ta leçon')).toHaveValue('Texte à corriger')
  })

  it('ordinateur : zone de dépôt, texte et conseils côte à côte', () => {
    screenMode.desktop = true
    renderAt()
    expect(screen.getByText('Glisse la photo de ta leçon ici, ou choisis-la')).toBeInTheDocument()
    expect(screen.getByLabelText('Texte de ta leçon')).toBeInTheDocument()
    expect(screen.getByText('Pour un bon scan')).toBeInTheDocument()
    expect(screen.getByText('Cadre droit.')).toBeInTheDocument()
  })

  it('Réviz+ : scans illimités', () => {
    auth.plus = true
    quota.statut = { canScan: true, remaining: Infinity, used: 0, limit: 3, isPremium: true }
    renderAt()
    expect(screen.getByText('Scans illimités')).toBeInTheDocument()
  })

  it('quota atteint : la carte calme remplace le choix', () => {
    quota.statut = { canScan: false, remaining: 0, used: 3, limit: 3, isPremium: false }
    renderAt()
    expect(screen.getByRole('heading', { name: 'Tu as utilisé tes scans de la semaine.' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Réviser mon programme en attendant' }))
    expect(nav).toHaveBeenCalledWith('/programme')
  })

  it('mode essai : le scan demande un compte gratuit', () => {
    auth.guest = true
    renderAt()
    expect(screen.getByRole('heading', { name: 'Garde tes leçons' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte gratuit' }))
    expect(nav).toHaveBeenCalledWith('/inscription')
  })

  // ── Leçon en plusieurs pages ──
  const photos = n => Array.from({ length: n }, (_, i) => new File([`page${i + 1}`], `p${i + 1}.png`, { type: 'image/png' }))
  const importe = (n) => fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: photos(n) } })

  it('une photo : « Vérifie ta photo », et la case pour ajouter une page', async () => {
    renderAt()
    importe(1)
    expect(await screen.findByRole('heading', { name: 'Vérifie ta photo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ajouter une page' })).toBeInTheDocument()
    expect(screen.getByText('Ce scan utilise 1 de tes 2 scans restants.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'C’est bon, analyse' }))
    expect(ai.startAnalysisFromImages.mock.calls[0][0]).toHaveLength(1)
    expect(nav).toHaveBeenCalledWith('/analyse', { replace: true, state: { depuisScan: true, ensuite: 'fiche' } })
  })

  it('gratuit : 3 pages au plus, la 4e ouvre l’offre Réviz+', async () => {
    renderAt()
    importe(4)
    expect(await screen.findByRole('heading', { name: 'Vérifie tes pages' })).toBeInTheDocument()
    expect(screen.getByText('3 sur 3')).toBeInTheDocument()
    expect(screen.getByText(/J’ai gardé les 3 premières pages/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajouter une page' })).toBeNull()
    expect(screen.getByText('Tes 3 pages comptent pour 1 seul scan.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Plus de pages/ }))
    expect(screen.getByRole('dialog', { name: 'offre scan_pages' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Analyser les 3 pages' }))
    expect(ai.startAnalysisFromImages.mock.calls[0][0]).toHaveLength(3)
  })

  it('retirer une page : la leçon repasse à 2 pages, on peut en ajouter', async () => {
    renderAt()
    importe(3)
    await screen.findByRole('heading', { name: 'Vérifie tes pages' })
    fireEvent.click(screen.getByRole('button', { name: 'Voir la page 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Retirer la page 2' }))
    await waitFor(() => expect(screen.getByText('2 sur 3')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Ajouter une page' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Analyser les 2 pages' }))
    expect(ai.startAnalysisFromImages.mock.calls[0][0]).toHaveLength(2)
  })

  it('Réviz+ : jusqu’à 10 pages, sans offre', async () => {
    auth.plus = true
    renderAt()
    importe(12)
    expect(await screen.findByText('10 sur 10')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Plus de pages/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Ajouter une page' })).toBeNull()
  })

  it('retour avec plusieurs pages : on demande avant de tout retirer', async () => {
    renderAt()
    importe(2)
    await screen.findByRole('heading', { name: 'Vérifie tes pages' })
    fireEvent.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByRole('dialog', { name: 'Recommencer la leçon ?' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Garder mes pages' }))
    expect(screen.getByText('2 sur 3')).toBeInTheDocument()
  })

  // ── Ajouter des pages à une leçon déjà créée ──
  const LECON = { id: 'L1', source: 'scan', pages: 1, metadata: { title: 'La Première Guerre mondiale' }, aiData: {} }

  it('?completer : la leçon est nommée, ni texte ni quota, et l’ajout ne compte pas de scan', async () => {
    histoire.lecons = [LECON]
    renderAt('/scan?completer=L1')
    expect(screen.getByRole('heading', { name: 'Ajouter des pages' })).toBeInTheDocument()
    expect(screen.getByText('La Première Guerre mondiale')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Écrire ma leçon/ })).toBeNull()
    expect(screen.getByText(/Cette leçon a 1 page sur 3/)).toBeInTheDocument()
    importe(1)
    expect(await screen.findByRole('heading', { name: 'Pages à ajouter' })).toBeInTheDocument()
    expect(screen.getByText('2 sur 3')).toBeInTheDocument()
    expect(screen.getByText('Page 2')).toBeInTheDocument()
    expect(screen.getByText('Ajouter des pages ne compte pas comme un scan.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter à ma leçon' }))
    expect(ai.startComplement).toHaveBeenCalledTimes(1)
    expect(ai.startComplement.mock.calls[0][0]).toHaveLength(1)
    expect(ai.startComplement.mock.calls[0][2]).toBe(LECON)
    expect(ai.startAnalysisFromImages).not.toHaveBeenCalled()
    expect(localStorage.getItem('reviz-complement')).toBe('L1')
    expect(nav).toHaveBeenCalledWith('/analyse', { replace: true, state: { depuisScan: true } })
  })

  it('?completer en gratuit : 3 pages au total, la suite demande Réviz+', async () => {
    histoire.lecons = [LECON]
    renderAt('/scan?completer=L1')
    importe(4)
    expect(await screen.findByText('3 sur 3')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Voir la page/ })).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Ajouter les 2 pages' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Plus de pages/ }))
    expect(screen.getByRole('dialog', { name: 'offre scan_pages' })).toBeInTheDocument()
  })

  it('?completer : la limite de scans de la semaine ne bloque pas l’ajout', () => {
    histoire.lecons = [LECON]
    quota.statut = { canScan: false, remaining: 0, used: 3, limit: 3, isPremium: false }
    renderAt('/scan?completer=L1')
    expect(screen.getByRole('heading', { name: 'Ajouter des pages' })).toBeInTheDocument()
  })

  it('?completer avec une leçon inconnue : le scan ordinaire', () => {
    renderAt('/scan?completer=nulle')
    expect(screen.getByRole('heading', { name: 'Scanner une leçon' })).toBeInTheDocument()
  })

  // 12/12 : Stripe rend le bouton d'origine dans l'adresse d'annulation (api/_checkout.js).
  it('retour de Stripe sans payer : le lieu de l’adresse va jusqu’à « paiement pas abouti »', () => {
    renderAt('/scan?revizplus=annule&lieu=fin_essai')
    expect(screen.getByRole('dialog', { name: 'paiement pas abouti fin_essai' })).toBeInTheDocument()
  })

  it('retour de Stripe avec un lieu inconnu : ignoré', () => {
    renderAt('/scan?revizplus=annule&lieu=nimporte')
    expect(screen.getByRole('dialog', { name: 'paiement pas abouti sans lieu' })).toBeInTheDocument()
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const ia = vi.hoisted(() => ({ analyseImages: vi.fn(), analyseLesson: vi.fn() }))
const ecran = vi.hoisted(() => ({ garder: vi.fn(), relacher: vi.fn() }))
const track = vi.hoisted(() => vi.fn())
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ getUserLevel: () => ({ cycle: 'college', classe: '4ème' }), isGuest: false }) }))
vi.mock('firebase/firestore', () => ({
  setDoc: vi.fn(async () => {}), deleteDoc: vi.fn(), doc: vi.fn(() => ({})), collection: vi.fn(), getDocs: vi.fn(), query: vi.fn(), orderBy: vi.fn(),
}))
vi.mock('../../services/firebaseConfig', () => ({ db: {}, auth: {} }))
vi.mock('../../services/scanLimitService', () => ({ incrementScanCount: vi.fn(), getScanStatus: () => ({ canScan: true }) }))
vi.mock('../../services/challengeService', () => ({ updateChallengeProgress: vi.fn() }))
vi.mock('../../services/ecranAllume', () => ({ garderEcranAllume: () => { ecran.garder(); return ecran.relacher } }))
vi.mock('../../services/aiService', async importOriginal => ({ ...(await importOriginal()), ...ia, popPendingAnalysis: () => null, pagesEnCours: () => null, complementEnCours: () => null }))
vi.mock('../../services/statsService', async importOriginal => ({ ...(await importOriginal()), track }))

const { default: Analyse } = await import('../Analyse')

const lecon = {
  metadata: { title: 'La photosynthèse', subject: 'SVT', excerpt: 'Lumière.' },
  flashcards: [{ front: 'Q', back: 'R' }], quiz: [{ question: 'q', choices: ['a', 'b'], correct: 0, explanation: 'e' }],
  resume: { intro: 'i', keyPoints: ['Point.'], sections: [], keyTerms: [] }, mindmap: { branches: [] },
}
let visible = 'visible'
const passer = async etat => { visible = etat; await act(async () => { document.dispatchEvent(new Event('visibilitychange')) }) }
// Une analyse dont le test décide la fin.
const enAttente = () => { let fin; const p = new Promise((ok, ko) => { fin = { ok, ko } }); return [p, fin] }
const couper = fin => act(async () => { fin.ko(new Error('NETWORK_ERROR')) })
const erreurs = () => track.mock.calls.filter(([e]) => e === 'scan_erreur')

beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); ia.analyseImages.mockReset()
  visible = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible)
  localStorage.setItem('reviz-captured-image', 'data:image/jpeg;base64,AAAA')
})
afterEach(() => vi.restoreAllMocks())

describe('<Analyse /> app mise en veille pendant l’analyse', () => {
  it('requête coupée en veille : relancée toute seule au retour, sans écran d’erreur', async () => {
    const [premiere, fin] = enAttente()
    ia.analyseImages.mockReturnValueOnce(premiere).mockResolvedValueOnce(lecon)
    render(<MemoryRouter><Analyse /></MemoryRouter>)
    expect(ecran.garder).toHaveBeenCalledTimes(1)
    await passer('hidden')
    await couper(fin)
    // Encore en arrière-plan : on attend le retour de l'élève.
    expect(ia.analyseImages).toHaveBeenCalledTimes(1)
    await passer('visible')
    expect(await screen.findByRole('heading', { level: 1, name: 'La photosynthèse' })).toBeInTheDocument()
    expect(ia.analyseImages).toHaveBeenCalledTimes(2)
    expect(erreurs()).toEqual([])
    await waitFor(() => expect(ecran.relacher).toHaveBeenCalledTimes(ecran.garder.mock.calls.length))
  })

  it('vraie panne, app restée ouverte : écran d’erreur, rien n’est relancé', async () => {
    const [premiere, fin] = enAttente()
    ia.analyseImages.mockReturnValueOnce(premiere)
    render(<MemoryRouter><Analyse /></MemoryRouter>)
    await couper(fin)
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(ia.analyseImages).toHaveBeenCalledTimes(1)
    expect(erreurs()).toHaveLength(1)
  })

  it('la relance échoue aussi : écran d’erreur, une seule relance', async () => {
    const [premiere, fin] = enAttente()
    ia.analyseImages.mockReturnValueOnce(premiere).mockRejectedValue(new Error('NETWORK_ERROR'))
    render(<MemoryRouter><Analyse /></MemoryRouter>)
    await passer('hidden'); await passer('visible')
    await couper(fin)
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
    expect(ia.analyseImages).toHaveBeenCalledTimes(2)
    expect(erreurs()).toHaveLength(1)
  })

  it('page quittée pendant la veille : rien n’est relancé', async () => {
    const [premiere, fin] = enAttente()
    ia.analyseImages.mockReturnValueOnce(premiere)
    const { unmount } = render(<MemoryRouter><Analyse /></MemoryRouter>)
    await passer('hidden')
    unmount()
    await couper(fin)
    await passer('visible')
    expect(ia.analyseImages).toHaveBeenCalledTimes(1)
    expect(ecran.relacher).toHaveBeenCalled()
  })
})

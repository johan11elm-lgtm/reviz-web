import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// La fenêtre de fin d'essai sur l'accueil (12/12) : « fin » quand Réviz+ offert est fini,
// « veille » entre 24 h et 2 h avant la fin, rien sinon ; jamais pour un abonné ni un invité,
// jamais par-dessus une autre annonce du jour.
const auth = vi.hoisted(() => ({ valeur: null }))
vi.mock('../../services/firebaseConfig', () => ({ db: {}, auth: {} }))
vi.mock('firebase/firestore', () => ({
  doc: (_db, ...c) => c.join('/'), updateDoc: async () => {}, getDoc: async () => ({ data: () => null }), arrayUnion: (...j) => ({ j }),
}))
vi.mock('../../services/statsService', () => ({ track: () => {} }))
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth.valeur }))
vi.mock('../../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'defaut' }) }))
vi.mock('../../services/historyService', () => ({ loadLessons: () => [], restoreLesson: () => {}, syncFromFirestore: async () => [] }))
vi.mock('../../services/agendaService', () => ({ agendaLocal: () => ({ controles: [] }), chargerAgenda: async () => ({ controles: [] }) }))
vi.mock('../../services/programmeService', () => ({ loadCatalogue: async () => ({}) }))
vi.mock('../../services/reminderService', async importOriginal => ({ ...(await importOriginal()), refreshReminder: () => {}, planifierRappelFinEssai: () => {} }))
vi.mock('../../components/ConsentBanner', () => ({ ConsentBanner: () => null }))
vi.mock('../../components/EmailBanner', () => ({ EmailBanner: () => null }))
vi.mock('../../components/GuestBanner', () => ({ GuestBanner: () => null }))
vi.mock('../../components/BottomNav', () => ({ BottomNav: () => null, EtoileIA: () => null }))
vi.mock('../../components/Pantin', () => ({ Pantin: () => null, tempsLettres: () => 0 }))
vi.mock('../../components/reviz/BulleReviz', () => ({ BulleReviz: () => null }))
vi.mock('../../services/revisionService', async importOriginal => ({ ...(await importOriginal()), loadRevisions: () => [] }))
// La fenêtre elle-même est testée à part (RevizPlusOffre.test.jsx) : ici, qui la voit et quand.
vi.mock('../../components/revizplus/RevizPlusOffre', async importOriginal => ({
  ...(await importOriginal()),
  FinEssaiPlus: ({ moment, fin }) => <div role="dialog" aria-label={`fin essai ${moment}`} data-fin={fin ?? ''} />,
}))

const { default: Home } = await import('../Home')

const H = 3_600_000
const T = Date.parse('2026-12-12T12:00:00+01:00')
const UID = 'eleve-test'
// L'annonce Réviz Games est déjà vue : sinon elle passe avant tout.
const profil = (p = {}) => ({
  currentUser: { uid: UID, displayName: 'Léa', isGuest: false }, isGuest: false, getUserLevel: () => null,
  hasRevizPlus: false, revizPlusOffert: false, isPremium: false, essaiPlusPris: true, essaiPlusFin: null, ...p,
})
const rendre = () => render(<MemoryRouter><Home /></MemoryRouter>)
const fenetre = moment => screen.queryByRole('dialog', { name: `fin essai ${moment}` })

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(`reviz-onboarded-${UID}`, '1')
  localStorage.setItem(`reviz-annonce-jeux-${UID}`, '1')
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(T))
})
afterEach(() => vi.useRealTimers())

describe('<Home /> — fin de l’essai et veille', () => {
  it('essai fini : la fenêtre de fin', () => {
    auth.valeur = profil()
    rendre()
    expect(fenetre('fin')).toBeInTheDocument()
    expect(fenetre('veille')).toBeNull()
  })

  it('essai fini, fenêtre déjà vue : rien', () => {
    localStorage.setItem(`reviz-fin-essai-vue-${UID}`, '1')
    auth.valeur = profil()
    rendre()
    expect(fenetre('fin')).toBeNull()
    expect(fenetre('veille')).toBeNull()
  })

  it('l’essai finit dans 12 h : la veille, avec la date de fin', () => {
    auth.valeur = profil({ hasRevizPlus: true, essaiPlusFin: T + 12 * H })
    rendre()
    expect(fenetre('veille')).toHaveAttribute('data-fin', String(T + 12 * H))
    expect(fenetre('fin')).toBeNull()
  })

  it('l’essai finit dans 30 h : ni l’une ni l’autre', () => {
    auth.valeur = profil({ hasRevizPlus: true, essaiPlusFin: T + 30 * H })
    rendre()
    expect(fenetre('veille')).toBeNull()
    expect(fenetre('fin')).toBeNull()
  })

  it('moins de 2 h avant la fin : pas de veille', () => {
    auth.valeur = profil({ hasRevizPlus: true, essaiPlusFin: T + 90 * 60_000 })
    rendre()
    expect(fenetre('veille')).toBeNull()
  })

  it('veille déjà vue : rien', () => {
    localStorage.setItem(`reviz-fin-essai-veille-${UID}`, '1')
    auth.valeur = profil({ hasRevizPlus: true, essaiPlusFin: T + 12 * H })
    rendre()
    expect(fenetre('veille')).toBeNull()
  })

  it('élève abonné : ni fin ni veille', () => {
    auth.valeur = profil({ hasRevizPlus: true, isPremium: true, essaiPlusFin: null })
    rendre()
    expect(fenetre('veille')).toBeNull()
    expect(fenetre('fin')).toBeNull()
  })

  it('invité : ni fin ni veille', () => {
    auth.valeur = profil({ isGuest: true, currentUser: { uid: UID, displayName: 'Léa', isGuest: true } })
    rendre()
    expect(fenetre('fin')).toBeNull()
    auth.valeur = profil({ isGuest: true, hasRevizPlus: true, essaiPlusFin: T + 12 * H, currentUser: { uid: UID, displayName: 'Léa', isGuest: true } })
    rendre()
    expect(fenetre('veille')).toBeNull()
  })

  it('essai jamais pris : rien', () => {
    auth.valeur = profil({ essaiPlusPris: false })
    rendre()
    expect(fenetre('fin')).toBeNull()
  })

  it('une autre annonce du jour passe d’abord (Réviz Games)', () => {
    localStorage.removeItem(`reviz-annonce-jeux-${UID}`)
    auth.valeur = profil()
    rendre()
    expect(screen.getByRole('dialog', { name: 'Réviz Games' })).toBeInTheDocument()
    expect(fenetre('fin')).toBeNull()
    expect(fenetre('veille')).toBeNull()
  })

  it('fin d’essai pendant que l’accueil est ouvert : la fenêtre reçoit la fin connue pendant l’essai', () => {
    auth.valeur = profil({ hasRevizPlus: true, essaiPlusFin: T + 30 * H })
    const { rerender } = rendre()
    expect(fenetre('fin')).toBeNull()
    // Réviz+ offert est fini : AuthContext ne donne plus la date (essaiPlusFin repasse à null).
    vi.setSystemTime(new Date(T + 31 * H))
    auth.valeur = profil({ hasRevizPlus: false, essaiPlusFin: null })
    rerender(<MemoryRouter><Home /></MemoryRouter>)
    expect(fenetre('fin')).toHaveAttribute('data-fin', String(T + 30 * H))
  })
})

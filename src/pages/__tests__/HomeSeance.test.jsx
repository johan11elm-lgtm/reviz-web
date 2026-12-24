import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { jourIso, ajouterJours } from '../../utils/agenda'

// La séance du jour (22/12) : la seule action principale de « On fait quoi aujourd'hui ? ».
const agenda = vi.hoisted(() => ({ courant: { controles: [] }, marquer: null }))
const programme = vi.hoisted(() => ({ ouvrir: null, catalogue: null }))
vi.mock('../../services/firebaseConfig', () => ({ db: {}, auth: {} }))
vi.mock('firebase/firestore', () => ({
  doc: (_db, ...c) => c.join('/'), updateDoc: async () => {}, getDoc: async () => ({ data: () => null }), arrayUnion: (...j) => ({ j }),
}))
vi.mock('../../services/statsService', () => ({ track: () => {} }))
vi.mock('../../services/mesure', () => ({ mesurer: () => {} }))
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ currentUser: { uid: 'abc' }, isGuest: false, getUserLevel: () => null, hasRevizPlus: false, revizPlusOffert: false }),
}))
vi.mock('../../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'defaut' }) }))
vi.mock('../../services/historyService', () => ({ loadLessons: () => [], restoreLesson: () => false, syncFromFirestore: async () => [] }))
vi.mock('../../services/agendaService', () => ({
  agendaLocal: () => agenda.courant,
  chargerAgenda: async () => agenda.courant,
  marquerEtape: (...a) => agenda.marquer(...a),
}))
vi.mock('../../services/programmeService', async importOriginal => ({
  ...(await importOriginal()), loadCatalogue: () => programme.catalogue(), openChapter: (...a) => programme.ouvrir(...a),
}))
vi.mock('../../services/reminderService', async importOriginal => ({ ...(await importOriginal()), refreshReminder: () => {} }))
vi.mock('../../components/ConsentBanner', () => ({ ConsentBanner: () => null }))
vi.mock('../../components/EmailBanner', () => ({ EmailBanner: () => null }))
vi.mock('../../components/GuestBanner', () => ({ GuestBanner: () => null }))
vi.mock('../../components/BottomNav', () => ({ BottomNav: () => null, EtoileIA: () => null }))
vi.mock('../../components/Pantin', () => ({ Pantin: () => null, tempsLettres: () => 0 }))
vi.mock('../../components/reviz/BulleReviz', () => ({ BulleReviz: () => null }))

const { default: Home } = await import('../Home')
// Le bouton attend la page de l'étape avant de changer d'écran : on la charge ici, sinon son premier
// chargement dépasse parfois la seconde laissée aux tests.
await Promise.all([import('../Exercices'), import('../Flashcards')])

const Ailleurs = () => { const l = useLocation(); return <p>page {l.pathname}{l.search}</p> }
const rendre = () => render(
  <MemoryRouter initialEntries={['/']}>
    <Routes><Route path="/" element={<Home />} /><Route path="*" element={<Ailleurs />} /></Routes>
  </MemoryRouter>,
)
const chapitre = id => ({ id, titre: `Chapitre ${id}`, ordre: 1, periode: 1, pret: true, flashcards: 8, quiz: 7 })
const CATALOGUE = { matieres: [
  { slug: 'maths', matiere: 'Maths', chapitres: [chapitre('m1')] },
  { slug: 'anglais', matiere: 'Anglais', chapitres: [chapitre('a1')] },
] }
const dans = n => ajouterJours(jourIso(), n)
const controle = (jours, plus = {}) => ({ id: 'c1', matiere: 'maths', titre: 'Théorème de Thalès', date: dans(jours), cree: jourIso(), chapitres: [{ id: 'thales', titre: 'Théorème de Thalès' }], ...plus })
const carte = () => within(screen.getByRole('region', { name: 'Ta séance du jour' }))
const raccourcis = () => within(screen.getByRole('group', { name: 'Démarre en un clic' })).getAllByRole('button')

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('reviz-annonce-jeux-abc', '1')
  localStorage.setItem('reviz-onboarded-abc', '1')
  agenda.courant = { controles: [] }
  agenda.marquer = vi.fn(async () => ({}))
  programme.ouvrir = vi.fn(async () => ({}))
  programme.catalogue = async () => CATALOGUE
})

describe('<Home /> — la séance du jour', () => {
  it('élève sans rien : un chapitre de sa classe, ce qu’il va faire et la durée, lancé en un geste', async () => {
    rendre()
    expect(await carte().findByText('Chapitre m1')).toBeInTheDocument()
    expect(carte().getByText('Dans ton programme de 3e')).toBeInTheDocument()
    expect(carte().getByText('8 exercices, puis 6 cartes')).toBeInTheDocument()
    expect(carte().getByText('5 minutes')).toBeInTheDocument()
    expect(raccourcis()[0]).toHaveTextContent('Prépare un contrôle')
    expect(screen.queryByText(/^Ton plan pour/)).toBeNull()
    fireEvent.click(carte().getByRole('button', { name: 'C’est parti' }))
    expect(await screen.findByText('page /exercices?seance=1')).toBeInTheDocument()
    expect(programme.ouvrir).toHaveBeenCalledWith('3ème', 'Maths', expect.objectContaining({ id: 'm1' }))
  })

  it('contrôle dans 3 jours : la séance le prépare, son plan ne propose pas un second bouton', async () => {
    agenda.courant = { controles: [controle(3)] }
    rendre()
    expect(carte().getByText('Contrôle de maths · dans 3 jours')).toBeInTheDocument()
    expect(carte().getByText('Théorème de Thalès')).toBeInTheDocument()
    expect(screen.queryByText('Prépare un contrôle')).toBeNull()
    expect(screen.getByText('Dans ta séance du jour')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'C’est parti' })).toHaveLength(1)
    fireEvent.click(carte().getByRole('button', { name: 'C’est parti' }))
    expect(await screen.findByText('page /flashcards?seance=1')).toBeInTheDocument()
    // L'étape du plan se coche à la fin de la séance, pas au lancement.
    expect(agenda.marquer).not.toHaveBeenCalled()
  })

  it('séance faite : l’accueil le dit, annonce demain et ne propose que la suite', async () => {
    const etapes = [{ type: 'exercices', nb: 8, cours: { id: 'x' } }, { type: 'cartes', nb: 6, cours: { id: 'x', chapitre: { classe: '3ème', matiere: 'Maths', id: 'm1' } } }]
    localStorage.setItem('reviz-seance-abc', JSON.stringify({ jour: jourIso(), source: 'cours', cours: { id: 'x' }, etapes, faites: 1 }))
    rendre()
    expect(carte().getByText('C’est fait pour aujourd’hui')).toBeInTheDocument()
    expect(await screen.findByText(/^Demain : 8 exercices sur « Chapitre m1 »/)).toBeInTheDocument()
    expect(carte().queryByRole('button', { name: 'C’est parti' })).toBeNull()
    fireEvent.click(carte().getByRole('button', { name: 'Encore 2 minutes : 6 cartes' }))
    expect(await screen.findByText('page /flashcards?seance=2')).toBeInTheDocument()
  })

  it('tout est fait : plus rien à lancer ; hier ne compte pas', async () => {
    const seance = { jour: jourIso(), source: 'cours', cours: { id: 'x' }, etapes: [{ type: 'exercices', nb: 8 }, { type: 'cartes', nb: 6 }], faites: 2 }
    localStorage.setItem('reviz-seance-abc', JSON.stringify(seance))
    const { unmount } = rendre()
    await waitFor(() => expect(carte().queryAllByRole('button')).toHaveLength(0))
    unmount()
    localStorage.setItem('reviz-seance-abc', JSON.stringify({ ...seance, jour: dans(-1) }))
    rendre()
    expect(await screen.findByRole('button', { name: 'C’est parti' })).toBeInTheDocument()
  })

  it('hors ligne et sans leçon : le programme, pas un bouton mort', async () => {
    programme.catalogue = async () => { throw new Error('hors ligne') }
    rendre()
    fireEvent.click(await screen.findByRole('button', { name: 'Voir le programme' }))
    expect(await screen.findByText('page /programme')).toBeInTheDocument()
  })
})

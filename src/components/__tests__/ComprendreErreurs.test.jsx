import { StrictMode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const chat = vi.hoisted(() => ({ send: vi.fn() }))
const auth = vi.hoisted(() => ({ isGuest: false }))
const mesure = vi.hoisted(() => ({ mesurer: vi.fn() }))
vi.mock('../../services/chatService', () => ({ CHAT_MAX_MESSAGE_LENGTH: 1000, sendCoachMessage: chat.send }))
vi.mock('../../services/billingService', () => ({ startCheckout: vi.fn() }))
vi.mock('../../services/mesure', () => mesure)
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ isGuest: auth.isGuest, currentUser: { uid: 'u1' }, isPremium: false, getUserLevel: () => ({ cycle: 'college', classe: '4ème' }) }),
}))
const { ComprendreErreurs } = await import('../ComprendreErreurs')

const ERREURS = [{ question: 'Que vaut 5⁰ ?', bonne: '1', prise: '0' }, { question: 'Que vaut 2³ ?', bonne: '8', prise: '6' }]
const rendre = (p = {}) => render(<StrictMode><MemoryRouter><ComprendreErreurs erreurs={ERREURS} lessonId="l1" titre="Puissances" format="quiz" {...p} /></MemoryRouter></StrictMode>)

describe('<ComprendreErreurs />', () => {
  beforeEach(() => {
    sessionStorage.clear(); localStorage.clear()
    auth.isGuest = false
    mesure.mesurer.mockReset()
    chat.send.mockReset().mockResolvedValue({ text: 'Tout nombre à la puissance 0 vaut 1.', remaining: 9 })
  })

  it('un toucher : la question part toute seule, une seule fois, et la réponse s’affiche', async () => {
    rendre()
    expect(chat.send).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Comprendre mes erreurs' }))
    expect(await screen.findByText('Tout nombre à la puissance 0 vaut 1.')).toBeInTheDocument()
    expect(chat.send).toHaveBeenCalledTimes(1)
    const { lessonId, history } = chat.send.mock.calls[0][0]
    expect(lessonId).toBe('l1')
    expect(history.at(-1).content).toContain('Que vaut 5⁰ ?')
    expect(mesure.mesurer).toHaveBeenCalledWith('pourquoi', { lieu: 'fin_seance', format: 'quiz', erreurs: 2 })
  })

  it('rouvrir retrouve la discussion, sans reposer la question (elle compte dans le quota)', async () => {
    rendre()
    fireEvent.click(screen.getByRole('button', { name: 'Comprendre mes erreurs' }))
    await screen.findByText('Tout nombre à la puissance 0 vaut 1.')
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Comprendre mes erreurs' }))
    expect(await screen.findByText('Tout nombre à la puissance 0 vaut 1.')).toBeInTheDocument()
    await new Promise(r => setTimeout(r, 20))
    expect(chat.send).toHaveBeenCalledTimes(1)
  })

  it('l’élève voit une phrase courte, Réviz IA reçoit le détail ; puis relances et suite', async () => {
    const action = vi.fn()
    rendre({ suite: { nom: 'Refaire mes erreurs', action } })
    fireEvent.click(screen.getByRole('button', { name: 'Comprendre mes erreurs' }))
    expect(await screen.findByText('Explique-moi mes 2 erreurs')).toBeInTheDocument()
    expect(screen.queryByText(/J’ai raté ces 2 questions/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Pose-moi ta question, je/)).not.toBeInTheDocument()

    // Deux erreurs : « Erreur suivante » une fois, puis la suite prend sa place.
    fireEvent.click(await screen.findByRole('button', { name: 'J’ai pas compris' }))
    await waitFor(() => expect(chat.send).toHaveBeenCalledTimes(2))
    expect(chat.send.mock.calls[1][0].history.at(-1).content).toMatch(/Explique-moi autrement/)
    fireEvent.click(await screen.findByRole('button', { name: 'Erreur suivante' }))
    await waitFor(() => expect(chat.send).toHaveBeenCalledTimes(3))
    fireEvent.click(await screen.findByRole('button', { name: 'Refaire mes erreurs' }))
    expect(screen.queryByRole('button', { name: 'Erreur suivante' })).not.toBeInTheDocument()
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('pas de réseau : « Réessayer » renvoie la demande, le champ reste vide', async () => {
    chat.send.mockRejectedValueOnce(new Error('NETWORK_ERROR'))
    rendre()
    fireEvent.click(screen.getByRole('button', { name: 'Comprendre mes erreurs' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('Tout nombre à la puissance 0 vaut 1.')).toBeInTheDocument()
    expect(screen.getByLabelText('Ta question sur la leçon')).toHaveValue('')
    expect(chat.send).toHaveBeenCalledTimes(2)
  })

  it('rien sans erreur, sans leçon ou en mode essai', () => {
    for (const p of [{ erreurs: [] }, { lessonId: null }]) {
      const { container, unmount } = rendre(p)
      expect(container).toBeEmptyDOMElement()
      unmount()
    }
    auth.isGuest = true
    expect(rendre().container).toBeEmptyDOMElement()
  })
})

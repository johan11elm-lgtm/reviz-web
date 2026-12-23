// Plan de révision : la note estimée en tête (11/11), ou l'invitation à faire une séance.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const auth = vi.hoisted(() => ({ currentUser: null }))
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }))
const { PlanRevision } = await import('../PlanRevision')

const dans = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const controle = { id: 'c1', matiere: 'maths', date: dans(4), chapitres: [
  { id: '3eme-maths-theoreme-de-thales', titre: 'Le théorème de Thalès' },
  { id: '3eme-maths-pythagore', titre: 'Le théorème de Pythagore' },
] }

describe('<PlanRevision /> : note estimée', () => {
  beforeEach(() => { localStorage.clear(); auth.currentUser = null })

  it('sans séance : l’invitation', () => {
    render(<PlanRevision controle={controle} agenda={{}} hasRevizPlus onLancer={() => {}} />)
    expect(screen.getByText(/Fais une séance sur ce contrôle/)).toBeInTheDocument()
  })
  it('avec des séances : la note, ce sur quoi elle repose, le chapitre à revoir', () => {
    localStorage.setItem('reviz-revisions', JSON.stringify([
      { type: 'exercices', lessonId: 'prog-3eme-maths-theoreme-de-thales', score: 9, total: 10, revisedAt: Date.now() - 3_600_000 },
    ]))
    render(<PlanRevision controle={controle} agenda={{}} hasRevizPlus onLancer={() => {}} />)
    expect(screen.getByText('Note estimée')).toBeInTheDocument()
    expect(screen.getByText('13,5')).toBeInTheDocument()
    expect(screen.getByText(/D’après ta séance\./)).toBeInTheDocument()
    expect(screen.getByText(/Revois « Le théorème de Pythagore » : tu peux viser 17,5\./)).toBeInTheDocument()
  })
  it('la note visée se demande une fois la note connue, puis reste (24/12)', () => {
    auth.currentUser = { uid: 'u1' }
    localStorage.setItem('reviz-entree-u1', JSON.stringify({ controle: 'c1' }))
    const { unmount } = render(<PlanRevision controle={controle} agenda={{}} hasRevizPlus onLancer={() => {}} />)
    expect(screen.queryByRole('group', { name: 'Ta note visée' })).not.toBeInTheDocument()
    unmount()
    const seance = [{ type: 'exercices', lessonId: 'prog-3eme-maths-theoreme-de-thales', score: 9, total: 10, revisedAt: Date.now() - 3_600_000 }]
    localStorage.setItem('reviz-revisions', JSON.stringify(seance))
    localStorage.setItem('reviz-revisions-u1', JSON.stringify(seance))
    render(<PlanRevision controle={controle} agenda={{}} hasRevizPlus onLancer={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Viser 16 et plus' }))
    expect(screen.queryByRole('group', { name: 'Ta note visée' })).not.toBeInTheDocument()
    expect(screen.getByText(/Ton objectif\s: 16\/20/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('reviz-entree-u1'))).toEqual({ controle: 'c1', objectif: 'haut' })
  })
})

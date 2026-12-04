// Mémory : les cartes se montrent quelques secondes avant de se retourner (avis d'élève du 08/11).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.mock('../../../components/Mascot', () => ({ Mascot: () => null }))
vi.mock('../../../utils/sons', () => ({ jouerSon: vi.fn() }))

const { Memory, MEMORY_APERCU_MS } = await import('../formats')

const ex = {
  id: 'm1', type: 'memory', pose: 'flashcard', consigne: 'Mémory', bulle: 'Retourne deux cartes.', erreursPermises: 3,
  cartes: [
    { paire: 0, cote: 'mot', texte: 'Pharaon' }, { paire: 1, cote: 'mot', texte: 'Scribe' }, { paire: 2, cote: 'mot', texte: 'Vizir' },
    { paire: 0, cote: 'definition', texte: 'Roi d’Égypte' }, { paire: 1, cote: 'definition', texte: 'Il sait écrire' }, { paire: 2, cote: 'definition', texte: 'Il aide le roi' },
  ],
}

describe('<Memory />', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('montre toutes les cartes au départ, sans qu’on puisse jouer, puis les retourne', () => {
    const onValider = vi.fn()
    render(<Memory ex={ex} onValider={onValider} />)
    expect(screen.getByRole('button', { name: 'Pharaon' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Il aide le roi' })).toBeInTheDocument()
    expect(screen.getByText('Regarde bien, elles vont se retourner.')).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(MEMORY_APERCU_MS) })
    expect(screen.queryByRole('button', { name: 'Pharaon' })).toBeNull()
    expect(screen.getAllByRole('button', { name: /face cachée/ })).toHaveLength(6)
    expect(screen.getByText('0 paire sur 3')).toBeInTheDocument()

    // Une paire juste : elle reste visible, sans erreur.
    fireEvent.click(screen.getByRole('button', { name: 'Carte 1, face cachée' }))
    fireEvent.click(screen.getByRole('button', { name: 'Carte 4, face cachée' }))
    expect(screen.getByText('1 paire sur 3')).toBeInTheDocument()
    expect(onValider).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const lire = c => JSON.parse(readFileSync(join(process.cwd(), `public/programme/${c}/index.json`), 'utf8'))
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ currentUser: null, getUserLevel: () => null }) }))
vi.mock('../../services/agendaService', () => ({ ajouterControle: vi.fn() }))
vi.mock('../../services/statsService', () => ({ track: vi.fn() }))
vi.mock('../../services/historyService', () => ({ loadLessons: () => [] }))
vi.mock('../../services/programmeService', () => ({ loadCatalogue: async classe => lire(classe.replace('è', 'e')) }))
vi.mock('../Mascot', () => ({ Mascot: () => null }))
const { AjoutControle } = await import('../AjoutControle')

// Demande du 04/12 : à l'ajout d'un contrôle, un chapitre d'une autre classe se trouve si on le cherche.
describe('<AjoutControle /> : chapitres des autres classes', () => {
  async function ouvrir() {
    const onChoisi = vi.fn()
    render(<AjoutControle sansCompte={{ classe: '6ème', onChoisi }} onClose={() => {}} onSaved={() => {}} />)
    const feuille = screen.getByRole('dialog', { name: 'Ajouter un contrôle' })
    fireEvent.click(within(feuille).getByRole('button', { name: 'Maths' }))
    const champ = await within(feuille).findByLabelText('Chercher un chapitre')
    return { feuille, champ, onChoisi }
  }

  it('rien d’une autre classe tant qu’on ne cherche pas ; la recherche filtre la liste de la classe', async () => {
    const { feuille, champ } = await ouvrir()
    expect(within(feuille).queryByRole('list', { name: 'Chapitres des autres classes' })).toBeNull()
    const avant = within(feuille).getAllByRole('checkbox').length
    fireEvent.change(champ, { target: { value: 'fractions' } })
    expect(within(feuille).getAllByRole('checkbox').length).toBeLessThan(avant)
    expect(within(within(feuille).getByRole('list', { name: 'Chapitres du programme' })).getAllByRole('checkbox').every(c => /fraction/i.test(c.textContent))).toBe(true)
  })

  it('un chapitre de 4e se trouve, se coche, reste affiché, et part avec sa classe', async () => {
    const { feuille, champ, onChoisi } = await ouvrir()
    fireEvent.change(champ, { target: { value: 'pythagore' } })
    const ailleurs = await within(feuille).findByRole('list', { name: 'Chapitres des autres classes' })
    const ligne = within(ailleurs).getByRole('checkbox', { name: /Pythagore.*Programme de 4e/ })
    fireEvent.click(ligne)
    fireEvent.change(champ, { target: { value: '' } })
    expect(within(feuille).getByRole('checkbox', { name: /Pythagore.*Programme de 4e/ })).toHaveAttribute('aria-checked', 'true')
    // Une date : la première tuile, ou un jour du calendrier (« Demain » n'existe pas la veille d'un week-end).
    fireEvent.click(feuille.querySelector('.ag-date-tuile, .ag-cal-jour:not([disabled])'))
    fireEvent.click(within(feuille).getByRole('button', { name: 'Ajouter', exact: true }))
    expect(onChoisi).toHaveBeenCalledWith(expect.objectContaining({
      matiere: 'maths', classe: '6ème',
      chapitres: [{ id: 'theoreme-de-pythagore', titre: expect.stringContaining('Pythagore'), classe: '4ème', programme: 'Maths' }],
    }))
  })

  it('aucun chapitre nulle part : on le dit', async () => {
    const { feuille, champ } = await ouvrir()
    fireEvent.change(champ, { target: { value: 'zzzzqq' } })
    expect(await within(feuille).findByText(/Aucun chapitre pour « zzzzqq »/)).toBeInTheDocument()
  })
})

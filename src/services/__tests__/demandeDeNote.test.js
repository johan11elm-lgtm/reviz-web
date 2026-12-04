import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const plateforme = vi.hoisted(() => ({ nom: 'ios' }))
const requestReview = vi.hoisted(() => vi.fn(() => Promise.resolve()))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => plateforme.nom } }))
vi.mock('@capacitor-community/in-app-review', () => ({ InAppReview: { requestReview } }))

import { apresSeance, PAUSE_NOTE_MS, DELAI_NOTE_MS } from '../demandeDeNote'

const bonne = { score: 9, total: 10 }

describe('demande de note App Store', () => {
  beforeEach(() => {
    localStorage.clear()
    requestReview.mockClear()
    plateforme.nom = 'ios'
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('demande à la troisième bonne séance, après le temps de voir son score', () => {
    expect(apresSeance(bonne)).toBe(false)
    expect(apresSeance(bonne)).toBe(false)
    expect(apresSeance(bonne)).toBe(true)
    expect(requestReview).not.toHaveBeenCalled()
    vi.advanceTimersByTime(DELAI_NOTE_MS)
    expect(requestReview).toHaveBeenCalledTimes(1)
  })

  it('ne compte ni la première séance ni une séance ratée', () => {
    apresSeance(bonne)
    apresSeance(bonne)
    expect(apresSeance({ ...bonne, premiere: true })).toBe(false)
    expect(apresSeance({ score: 5, total: 10 })).toBe(false)
    expect(apresSeance({ score: 0, total: 0 })).toBe(false)
    vi.runAllTimers()
    expect(requestReview).not.toHaveBeenCalled()
  })

  it('ne redemande pas avant quatre mois', () => {
    const t0 = 1_800_000_000_000
    for (let i = 0; i < 3; i++) apresSeance({ ...bonne, maintenant: t0 })
    expect(apresSeance({ ...bonne, maintenant: t0 + PAUSE_NOTE_MS - 1 })).toBe(false)
    expect(apresSeance({ ...bonne, maintenant: t0 + PAUSE_NOTE_MS + 1 })).toBe(true)
    vi.runAllTimers()
    expect(requestReview).toHaveBeenCalledTimes(2)
  })

  it('ne fait rien hors de l’app iPhone', () => {
    plateforme.nom = 'web'
    for (let i = 0; i < 5; i++) expect(apresSeance(bonne)).toBe(false)
    vi.runAllTimers()
    expect(requestReview).not.toHaveBeenCalled()
    expect(localStorage.getItem('reviz-demande-note')).toBeNull()
  })
})

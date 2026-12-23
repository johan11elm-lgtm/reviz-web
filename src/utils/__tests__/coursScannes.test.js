import { describe, it, expect } from 'vitest'
import { coursScannes, matiereDuCours } from '../coursScannes'

const m = (matiere, slug) => ({ matiere, slug })
const TROISIEME = [m('Maths', 'maths'), m('Histoire', 'histoire'), m('Géographie', 'geographie'), m('SVT', 'svt'), m('Physique-Chimie', 'physique-chimie')]
const SIXIEME = [m('Maths', 'maths'), m('Sciences et technologie', 'sciences')]

describe('matiereDuCours', () => {
  it('range un cours dans la matière du programme, quel que soit le mot de l’IA', () => {
    expect(matiereDuCours('Physique', TROISIEME)).toBe('physique-chimie')
    expect(matiereDuCours('Chimie', TROISIEME)).toBe('physique-chimie')
    expect(matiereDuCours('Mathématiques', TROISIEME)).toBe('maths')
    expect(matiereDuCours('Histoire-Géographie', TROISIEME)).toBe('histoire')
    expect(matiereDuCours('Géographie', TROISIEME)).toBe('geographie')
  })
  it('6e : SVT et physique vont dans « Sciences et technologie »', () => {
    expect(matiereDuCours('SVT', SIXIEME)).toBe('sciences')
    expect(matiereDuCours('Physique-Chimie', SIXIEME)).toBe('sciences')
  })
  it('null quand la classe n’a pas la matière', () => {
    expect(matiereDuCours('Espagnol', TROISIEME)).toBeNull()
    expect(matiereDuCours('Autre', TROISIEME)).toBeNull()
    expect(matiereDuCours(undefined, TROISIEME)).toBeNull()
  })
})

it('coursScannes écarte les chapitres du programme', () => {
  expect(coursScannes([{ id: 'a', source: 'scan' }, { id: 'b' }, { id: 'c', source: 'programme' }]).map(l => l.id)).toEqual(['a', 'b'])
})

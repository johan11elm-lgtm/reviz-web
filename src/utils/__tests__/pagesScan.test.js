import { describe, it, expect } from 'vitest'
import { pagesMax, PAGES_GRATUIT, PAGES_PLUS, reglagePages, consignePages, consigneComplement } from '../pagesScan.js'
import { LESSON_IMAGE_INSTRUCTION, REGLE_LISIBLE } from '../aiPrompts.js'

describe('pagesScan — leçon en plusieurs pages', () => {
  it('3 pages en gratuit, 10 avec Réviz+', () => {
    expect(pagesMax(false)).toBe(PAGES_GRATUIT)
    expect(pagesMax(true)).toBe(PAGES_PLUS)
    expect([PAGES_GRATUIT, PAGES_PLUS]).toEqual([3, 10])
  })

  it('plus il y a de pages, plus chacune est compressée', () => {
    const r = [1, 3, 6, 10].map(reglagePages)
    for (let i = 1; i < r.length; i++) {
      expect(r[i].quality).toBeLessThan(r[i - 1].quality)
      expect(r[i].maxEdge).toBeLessThanOrEqual(r[i - 1].maxEdge)
    }
    expect(reglagePages(1)).toEqual({ maxEdge: 1568, quality: 0.85 })
  })

  it('une page garde la consigne d’origine ; plusieurs pages = un seul cours, dans l’ordre', () => {
    expect(consignePages(1)).toBe(LESSON_IMAGE_INSTRUCTION)
    const c = consignePages(4)
    expect(c).toContain('Les 4 images')
    expect(c).toContain('UN SEUL cours')
    expect(c).toContain('ILLISIBLE')
    expect(c).toContain('NON_SCOLAIRE')
    expect(c).toContain(REGLE_LISIBLE)
    expect(consigneComplement(1, {})).toContain(REGLE_LISIBLE)
  })
})

// Compléter une leçon déjà créée : limites, consigne, et fusion qui ne déplace rien.
import { describe, it, expect } from 'vitest'
import { pagesDeLecon, pagesRestantes, contexteDe, consigneComplement, fusionnerLecon } from '../pagesScan'

const ancien = {
  metadata: { title: 'La Première Guerre mondiale', subject: 'Histoire', excerpt: 'x' },
  flashcards: [{ front: 'Quand commence la guerre ?', back: '1914' }, { front: 'Qui sont les poilus ?', back: 'Les soldats français' }],
  quiz: [{ question: 'Où a lieu l’attentat de 1914 ?', choices: ['Sarajevo', 'Paris'], correct: 0, explanation: '' }],
  resume: {
    intro: 'Une guerre mondiale.',
    keyPoints: ['1914 : début'],
    sections: [{ title: '1. Une guerre mondiale', content: 'a' }, { title: '2. Les tranchées', content: 'b' }],
    methode: null,
    pieges: ['Ne pas confondre armistice et traité.'],
    keyTerms: [{ term: 'Alliance', def: 'accord' }],
  },
  mindmap: { branches: [{ id: 'a', label: 'Causes' }, { id: 'b', label: 'Tranchées' }] },
}
const nouveau = {
  metadata: { title: 'Autre titre', subject: 'Histoire', excerpt: 'y' },
  flashcards: [{ front: 'qui sont les poilus ?', back: 'doublon' }, { front: 'Quand est signé l’armistice ?', back: '11 novembre 1918' }],
  quiz: [{ question: 'Quel traité termine la guerre ?', choices: ['Versailles', 'Rome'], correct: 0, explanation: '' }],
  resume: {
    intro: 'La suite.',
    keyPoints: ['1918 : armistice', '1914 : début'],
    sections: [{ title: '1. Une guerre totale', content: 'c' }, { title: '2. Le bilan', content: 'd' }],
    methode: { titre: 'Comment dater', etapes: ['a'] },
    pieges: ['Verdun, c’est 1916.'],
    keyTerms: [{ term: 'alliance', def: 'doublon' }, { term: 'Armistice', def: 'arrêt des combats' }],
  },
  mindmap: { branches: [{ id: 'a', label: 'Causes' }, { id: 'b', label: 'Tranchées' }, { id: 'c', label: 'Guerre totale' }, { id: 'd', label: 'Bilan' }] },
}

describe('pages d’une leçon existante', () => {
  it('une leçon d’avant le 04/12 compte pour une page', () => {
    expect(pagesDeLecon({})).toBe(1)
    expect(pagesDeLecon({ pages: 2 })).toBe(2)
    expect(pagesDeLecon(null)).toBe(1)
  })
  it('gratuit : 3 pages en tout ; Réviz+ : 10', () => {
    expect(pagesRestantes({ pages: 1 }, false)).toBe(2)
    expect(pagesRestantes({ pages: 3 }, false)).toBe(0)
    expect(pagesRestantes({ pages: 3 }, true)).toBe(7)
    expect(pagesRestantes({ pages: 10 }, true)).toBe(0)
  })
})

describe('consigne des pages ajoutées', () => {
  it('rappelle ce que la leçon couvre déjà et demande seulement la suite', () => {
    const c = consigneComplement(2, contexteDe(ancien))
    expect(c).toContain('Les 2 images')
    expect(c).toContain('« La Première Guerre mondiale » (Histoire)')
    expect(c).toContain('- Qui sont les poilus ?')
    expect(c).toContain('- 2. Les tranchées')
    expect(c).toContain('EXACTEMENT 4 branches')
    expect(consigneComplement(1, {})).toContain("L'image ci-dessus est une nouvelle page")
  })
  it('borne le contexte reçu (texte venu du client)', () => {
    const c = consigneComplement(1, { titre: 'T'.repeat(500), cartes: Array.from({ length: 200 }, (_, i) => `carte ${i} ${'x'.repeat(500)}`) })
    expect(c.length).toBeLessThan(9000)
  })
})

describe('fusion de la leçon', () => {
  const f = fusionnerLecon(ancien, nouveau)
  it('les cartes et les questions d’avant gardent leur place, les nouvelles suivent, sans doublon', () => {
    expect(f.flashcards.map(c => c.front)).toEqual(['Quand commence la guerre ?', 'Qui sont les poilus ?', 'Quand est signé l’armistice ?'])
    expect(f.flashcards.slice(0, 2)).toEqual(ancien.flashcards)
    expect(f.quiz.map(q => q.question)).toEqual(['Où a lieu l’attentat de 1914 ?', 'Quel traité termine la guerre ?'])
  })
  it('le titre reste celui de la leçon', () => {
    expect(f.metadata).toEqual(ancien.metadata)
  })
  it('le résumé s’allonge, sections renumérotées à la suite', () => {
    expect(f.resume.intro).toBe('Une guerre mondiale.')
    expect(f.resume.sections.map(s => s.title)).toEqual(['1. Une guerre mondiale', '2. Les tranchées', '3. Une guerre totale', '4. Le bilan'])
    expect(f.resume.keyPoints).toEqual(['1914 : début', '1918 : armistice'])
    expect(f.resume.keyTerms.map(t => t.term)).toEqual(['Alliance', 'Armistice'])
    expect(f.resume.pieges).toHaveLength(2)
    expect(f.resume.methode).toEqual(nouveau.resume.methode)
  })
  it('la carte mentale est celle qui couvre toute la leçon', () => {
    expect(f.mindmap.branches).toHaveLength(4)
    expect(fusionnerLecon(ancien, { ...nouveau, mindmap: null }).mindmap).toEqual(ancien.mindmap)
  })
  it('ne modifie pas la leçon d’origine', () => {
    expect(ancien.flashcards).toHaveLength(2)
    expect(ancien.resume.sections).toHaveLength(2)
  })
})

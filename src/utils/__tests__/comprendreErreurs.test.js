import { describe, it, expect } from 'vitest'
import { messageErreurs } from '../comprendreErreurs'
import { CHAT_MAX_MESSAGE_LENGTH } from '../chatPrompts'

describe('messageErreurs (« Comprendre mes erreurs »)', () => {
  it('une erreur : la question, sa réponse, la bonne, et une question du même genre', () => {
    const m = messageErreurs([{ question: 'Que vaut 5⁰ ?', bonne: '1', prise: '0' }])
    expect(m).toContain('«\u00a0Que vaut 5⁰ ?\u00a0» (j’ai répondu «\u00a00\u00a0», la bonne réponse : «\u00a01\u00a0»)')
    expect(m).toContain('une question du même genre')
    expect(m).not.toContain('1. ')
  })

  it('trois erreurs au plus, une par une ; sans la réponse de l’élève quand on ne l’a pas', () => {
    const m = messageErreurs([1, 2, 3, 4].map(n => ({ question: `Q${n} ?`, bonne: `B${n}` })))
    expect(m).toContain('ces 3 questions')
    expect(m).toContain('3. «\u00a0Q3 ?\u00a0» (la bonne réponse : «\u00a0B3\u00a0»)')
    expect(m).not.toContain('Q4')
  })

  it('des énoncés très longs restent sous la limite du serveur, consigne comprise', () => {
    const long = 'x'.repeat(900)
    const m = messageErreurs([1, 2, 3].map(() => ({ question: long, bonne: long, prise: long })))
    expect(m.length).toBeLessThan(CHAT_MAX_MESSAGE_LENGTH)
    expect(m).toMatch(/passer à la suivante\.$/)
  })

  it('une bonne réponse n’est pas coupée tant qu’il reste de la place', () => {
    const bonne = 'Deux droites parallèles coupant deux droites sécantes, dans cet ordre'
    const m = messageErreurs([1, 2].map(n => ({ question: `Question ${n} ?`, bonne, prise: 'Un cercle' })))
    expect(m.split(bonne)).toHaveLength(3)
  })

  it('sans erreur : rien', () => expect(messageErreurs([])).toBe(''))
})

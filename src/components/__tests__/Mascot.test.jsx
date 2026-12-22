import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Mascot, MASCOT_POSES } from '../Mascot'
import { PICTOS, PICTO_DE_POSE } from '../../utils/pictos'
import { SUBJECT_MAP } from '../../utils/subjects'

const estIcone = ui => render(ui).container.querySelector('.mascot--picto') !== null

describe('<Mascot /> : icône en petit, mascotte en grand', () => {
  it('suit la taille', () => {
    expect(estIcone(<Mascot pose="maths" size={44} alt="" />)).toBe(true)
    expect(estIcone(<Mascot pose="hello" size={118} alt="" />)).toBe(false)
  })
  it('la prop icone force le choix', () => {
    expect(estIcone(<Mascot pose="confused" size={52} icone={false} alt="" />)).toBe(false)
    expect(estIcone(<Mascot pose="trophy" size={104} icone alt="" />)).toBe(true)
  })
  it('chaque pose et chaque matière a son icône', () => {
    for (const pose of Object.keys(MASCOT_POSES)) expect(PICTOS[PICTO_DE_POSE[pose]], pose).toBeTruthy()
    for (const { mascot } of Object.values(SUBJECT_MAP)) expect(MASCOT_POSES[mascot], mascot).toBeTruthy()
  })
})

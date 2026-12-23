import { describe, it, expect, vi, beforeEach } from 'vitest'

const fs = vi.hoisted(() => ({ getDoc: vi.fn(), setDoc: vi.fn(async () => {}), waitForPendingWrites: vi.fn(async () => {}) }))
vi.mock('../firebaseConfig', () => ({ auth: {}, db: {} }))
vi.mock('firebase/firestore', () => ({ doc: (db, ...path) => path.join('/'), serverTimestamp: vi.fn(), ...fs }))
vi.mock('../reminderService', () => ({ planifierRappelsControles: vi.fn(async () => {}) }))

const { chargerAgenda } = await import('../agendaService')
const snap = data => ({ exists: () => data != null, data: () => data })
const lea = { uid: 'u1' }

describe('chargerAgenda : agenda du compte', () => {
  beforeEach(() => {
    localStorage.clear()
    fs.getDoc.mockReset()
    fs.setDoc.mockClear()
  })

  it('fiche lue inexistante pendant une écriture : l’agenda du compte n’est pas remplacé par celui de l’appareil', async () => {
    const ici = { pronote: null, controles: [{ id: 'ici', matiere: 'svt', date: '2099-01-10' }] }
    const compte = { pronote: null, controles: [{ id: 'compte', matiere: 'maths', date: '2099-01-12' }] }
    localStorage.setItem('reviz-agenda-u1', JSON.stringify(ici))
    fs.getDoc.mockResolvedValueOnce(snap(null)).mockResolvedValueOnce(snap({ birthDate: '2012-05-04', agenda: compte }))
    const a = await chargerAgenda(lea)
    expect(a.controles.map(c => c.id)).toEqual(['compte'])
    expect(fs.setDoc).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'

const getDoc = vi.hoisted(() => vi.fn())
vi.mock('../firebaseConfig', () => ({ db: {} }))
vi.mock('firebase/firestore', () => ({
  doc: (db, ...path) => path.join('/'), getDoc,
  setDoc: vi.fn(), increment: vi.fn(), serverTimestamp: vi.fn(), waitForPendingWrites: async () => {},
}))

const { lireEspaceParent } = await import('../espaceParentService')
const snap = data => ({ exists: () => data != null, data: () => data })

describe('lireEspaceParent', () => {
  beforeEach(() => getDoc.mockReset())

  it('ouvert tant que l’élève ne l’a pas coupé', async () => {
    getDoc.mockResolvedValue(snap({ birthDate: '2012-05-04' }))
    expect(await lireEspaceParent('u1')).toBe(true)
  })

  it('coupé, mais fiche lue incomplète pendant une écriture : relue, toujours affiché coupé', async () => {
    getDoc.mockResolvedValueOnce(snap({ joursActifs: ['2026-12-22'] }))
      .mockResolvedValueOnce(snap({ birthDate: '2012-05-04', espaceParent: false }))
    expect(await lireEspaceParent('u1')).toBe(false)
  })
})

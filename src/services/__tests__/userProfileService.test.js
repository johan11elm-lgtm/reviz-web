import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const fs = vi.hoisted(() => ({ setDoc: vi.fn(async () => {}), getDoc: vi.fn(), waitForPendingWrites: vi.fn() }))
vi.mock('firebase/firestore', () => ({
  doc: (db, ...path) => path.join('/'),
  ...fs,
  serverTimestamp: () => 'maintenant',
}))
vi.mock('../firebaseConfig', () => ({ db: {} }))

import { createUserProfile, getUserProfile } from '../userProfileService'

describe('createUserProfile', () => {
  it('écrit le profil sans champ de facturation (refusé par les règles si la fiche existe déjà)', async () => {
    const level = { cycle: 'college', classe: '4ème', specialites: [] }
    await createUserProfile('u1', { prenom: 'Léa', email: 'l@f.fr', birthDate: '2012-05-04', level })
    expect(fs.setDoc).toHaveBeenCalledWith('users/u1', {
      prenom: 'Léa', email: 'l@f.fr', birthDate: '2012-05-04', level, createdAt: 'maintenant',
    }, { merge: true })
    expect(fs.setDoc.mock.calls[0][1]).not.toHaveProperty('plan')
  })
})

describe('getUserProfile', () => {
  const snap = data => ({ exists: () => data != null, data: () => data })
  const complete = { prenom: 'Léa', birthDate: '2012-05-04', joursActifs: ['2026-12-22'] }
  beforeEach(() => {
    fs.getDoc.mockReset()
    fs.waitForPendingWrites.mockReset().mockResolvedValue()
  })
  afterEach(() => vi.useRealTimers())

  it('fiche complète : une seule lecture, sans attente', async () => {
    fs.getDoc.mockResolvedValue(snap(complete))
    expect(await getUserProfile('u1')).toEqual(complete)
    expect(fs.getDoc).toHaveBeenCalledTimes(1)
    expect(fs.waitForPendingWrites).not.toHaveBeenCalled()
  })

  it.each([
    ['inexistante', null],
    ['réduite au champ en cours d’écriture', { joursActifs: ['2026-12-22'] }],
  ])('lue %s pendant une écriture : relue une fois les écritures finies', async (_, premiere) => {
    let finir
    fs.waitForPendingWrites.mockReturnValue(new Promise(r => { finir = r }))
    fs.getDoc.mockResolvedValueOnce(snap(premiere)).mockResolvedValueOnce(snap(complete))
    const lecture = getUserProfile('u1')
    await vi.waitFor(() => expect(fs.waitForPendingWrites).toHaveBeenCalled())
    expect(fs.getDoc).toHaveBeenCalledTimes(1)
    finir()
    expect(await lecture).toEqual(complete)
  })

  it('compte vraiment sans fiche : null', async () => {
    fs.getDoc.mockResolvedValue(snap(null))
    expect(await getUserProfile('u1')).toBeNull()
  })

  it('attente refusée (changement de compte) : relue quand même', async () => {
    fs.waitForPendingWrites.mockRejectedValue(new Error('cancelled'))
    fs.getDoc.mockResolvedValueOnce(snap(null)).mockResolvedValueOnce(snap(complete))
    expect(await getUserProfile('u1')).toEqual(complete)
  })

  it('écritures bloquées (réseau coupé) : lecture ratée, jamais « pas de fiche »', async () => {
    vi.useFakeTimers()
    fs.waitForPendingWrites.mockReturnValue(new Promise(() => {}))
    fs.getDoc.mockResolvedValue(snap(null))
    const lecture = expect(getUserProfile('u1')).rejects.toThrow('FICHE_INCERTAINE')
    await vi.advanceTimersByTimeAsync(5_000)
    await lecture
  })
})

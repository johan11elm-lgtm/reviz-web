import { describe, it, expect, vi } from 'vitest'
import { verifierAdresseParent } from '../_adresseParent.js'

const absent = () => Promise.reject(Object.assign(new Error('x'), { code: 'ENOTFOUND' }))
const sansDonnee = () => Promise.reject(Object.assign(new Error('x'), { code: 'ENODATA' }))
const dnsDe = o => ({ resolveMx: vi.fn(o.mx ?? absent), resolve4: vi.fn(o.a ?? absent), resolve6: vi.fn(o.aaaa ?? absent) })

describe('verifierAdresseParent', () => {
  it('refuse une forme impossible sans interroger le DNS', async () => {
    const dns = dnsDe({})
    expect(await verifierAdresseParent('jean-marie.x@gmail..com', { dns })).toEqual({ ok: false, raison: 'forme', suggestion: 'jean-marie.x@gmail.com' })
    expect(dns.resolveMx).not.toHaveBeenCalled()
  })
  it('accepte une messagerie connue sans DNS', async () => {
    const dns = dnsDe({})
    expect(await verifierAdresseParent('lea@gmail.com', { dns })).toEqual({ ok: true })
    expect(dns.resolveMx).not.toHaveBeenCalled()
  })
  it('refuse un domaine qui n’existe pas, avec la correction', async () => {
    expect(await verifierAdresseParent('lea@gmail.vom', { dns: dnsDe({}) })).toEqual({ ok: false, raison: 'domaine', suggestion: 'lea@gmail.com' })
  })
  it('accepte un domaine avec serveur de messagerie', async () => {
    expect(await verifierAdresseParent('a@ac-lyon.fr', { dns: dnsDe({ mx: async () => [{ exchange: 'mx' }] }) })).toEqual({ ok: true })
  })
  it('accepte un domaine sans MX mais avec une adresse', async () => {
    expect(await verifierAdresseParent('a@petit.fr', { dns: dnsDe({ mx: sansDonnee, a: async () => ['1.2.3.4'] }) })).toEqual({ ok: true })
  })
  it('laisse passer quand le DNS est en panne ou trop lent', async () => {
    const panne = () => Promise.reject(Object.assign(new Error('x'), { code: 'ETIMEOUT' }))
    expect(await verifierAdresseParent('a@ac-lyon.fr', { dns: dnsDe({ mx: panne }) })).toEqual({ ok: true })
    vi.useFakeTimers()
    const p = verifierAdresseParent('a@ac-lyon.fr', { dns: dnsDe({ mx: () => new Promise(() => {}) }) })
    await vi.advanceTimersByTimeAsync(2000)
    expect(await p).toEqual({ ok: true })
    vi.useRealTimers()
  })
})

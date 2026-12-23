import { describe, it, expect, vi, afterEach } from 'vitest'
import { signalerErreur, battementSentry, nettoyer, lireDsn } from '../_sentry.js'

const DSN = 'https://cle0public@o123.ingest.de.sentry.io/456'
const UID = 'AbCdEfGhIjKlMnOpQrStUvWxYz12'

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('Sentry côté serveur (fetch seul)', () => {
  it('muet sans SENTRY_DSN : aucun appel réseau', async () => {
    vi.stubEnv('SENTRY_DSN', '')
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    await signalerErreur(new Error('x'), 'etape:test')
    await battementSentry('tache-soir', 'ok', 'id')
    expect(f).not.toHaveBeenCalled()
  })

  it('lit le DSN : point d’entrée et clé publique', () => {
    expect(lireDsn(DSN)).toEqual({ base: 'https://o123.ingest.de.sentry.io/api/456', cle: 'cle0public' })
    expect(lireDsn('https://cle:secret@hote.io/chemin/7')).toEqual({ base: 'https://hote.io/chemin/api/7', cle: 'cle' })
    expect(lireDsn('pas un dsn')).toBeNull()
  })

  it('nettoyer() masque une adresse, un identifiant de 28 caractères, un chemin users/<id>', () => {
    const s = nettoyer(`Echec pour parent.dupont@gmail.com (uid ${UID}) sur users/abc123/parentalConsent/consent`)
    expect(s).not.toContain('dupont')
    expect(s).not.toContain('gmail')
    expect(s).not.toContain(UID)
    expect(s).not.toContain('abc123')
    expect(s).toContain('<adresse>')
    expect(s).toContain('<id>')
    expect(s).toContain('users/<id>')
  })

  it('nettoyer() masque une adresse encodée dans une URL (%40)', () => {
    const s = nettoyer('lien ?email=jean.dupont%40gmail.com&x=1')
    expect(s).not.toContain('dupont')
    expect(s).toContain('<adresse>')
  })

  it('nettoyer() masque avant de couper : une adresse coupée ne fuit pas', () => {
    const s = nettoyer(`${'x'.repeat(10)} jean.dupont@gmail.com`, 20)
    expect(s).not.toContain('jean')
  })

  it('envoie l’erreur nettoyée, sans uid ni adresse, avec l’étiquette', async () => {
    vi.stubEnv('SENTRY_DSN', DSN)
    const f = vi.fn(async () => ({ ok: true }))
    vi.stubGlobal('fetch', f)
    await signalerErreur(new Error(`No document to update: users/${UID} (a@b.fr)`), 'etape:bilan-parent')
    expect(f).toHaveBeenCalledTimes(1)
    const [url, init] = f.mock.calls[0]
    expect(url).toBe('https://o123.ingest.de.sentry.io/api/456/envelope/')
    expect(init.headers['x-sentry-auth']).toContain('sentry_key=cle0public')
    expect(init.body).not.toContain(UID)
    expect(init.body).not.toContain('a@b.fr')
    const evenement = JSON.parse(init.body.split('\n')[2])
    expect(evenement.tags.etiquette).toBe('etape:bilan-parent')
    expect(evenement.user).toBeUndefined()
    expect(evenement.request).toBeUndefined()
  })

  it('un fetch qui échoue (ou absent) ne lève pas', async () => {
    vi.stubEnv('SENTRY_DSN', DSN)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('réseau') }))
    await expect(signalerErreur(new Error('x'), 'e')).resolves.toBeUndefined()
    await expect(battementSentry('tache-soir', 'in_progress', 'id')).resolves.toBeUndefined()
    vi.stubGlobal('fetch', undefined)
    await expect(signalerErreur(new Error('x'), 'e')).resolves.toBeUndefined()
    vi.stubGlobal('fetch', () => { throw new Error('synchrone') })
    await expect(signalerErreur('pas une Error', 'e')).resolves.toBeUndefined()
  })

  it('battement de tâche : URL de check-in Sentry Crons', async () => {
    vi.stubEnv('SENTRY_DSN', DSN)
    vi.stubEnv('VERCEL_ENV', 'production')
    const f = vi.fn(async () => ({ ok: true }))
    vi.stubGlobal('fetch', f)
    await battementSentry('tache-soir', 'in_progress', 'abc')
    await battementSentry('tache-soir', 'inconnu', 'abc')
    expect(f).toHaveBeenCalledTimes(1)
    expect(f.mock.calls[0][0]).toBe('https://o123.ingest.de.sentry.io/api/456/cron/tache-soir/cle0public/?status=in_progress&environment=production&check_in_id=abc')
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'

const set = vi.fn(async () => {})
const docFn = vi.fn(() => ({ set }))
vi.mock('../_firebaseAdmin.js', () => ({
  getDb: () => ({ collection: () => ({ doc: docFn }) }),
}))
vi.mock('firebase-admin/firestore', () => ({ FieldValue: { increment: n => ({ inc: n }) } }))

const { default: handler, buildUpdate, parisDay } = await import('../track.js')

function mockRes() {
  return {
    statusCode: 0, payload: null,
    status(c) { this.statusCode = c; return this },
    send(b) { this.payload = b; return this },
  }
}

beforeEach(() => { set.mockClear(); docFn.mockClear() })

describe('buildUpdate', () => {
  it('compte le total et les propriétés autorisées', () => {
    expect(buildUpdate('chapitre_ouvert', { classe: '3ème', matiere: 'Maths', mode: 'essai', device: 'ordinateur' })).toEqual({
      chapitre_ouvert: { total: 1, classe: { '3ème': 1 }, matiere: { Maths: 1 }, mode: { essai: 1 }, device: { ordinateur: 1 } },
    })
  })
  it("compte les installations de l'app par plateforme", () => {
    expect(buildUpdate('app_installee', { plateforme: 'android', device: 'mobile' })).toEqual({
      app_installee: { total: 1, device: { mobile: 1 }, plateforme: { android: 1 } },
    })
    expect(buildUpdate('installer_ouvert', { plateforme: 'windows' })).toEqual({ installer_ouvert: { total: 1 } })
  })
  it('ignore les valeurs hors liste, sauf la matière qui devient « Autre »', () => {
    expect(buildUpdate('revision', { classe: 'CM2', matiere: 'Jardinage', prenom: 'Léa', format: 'quiz' })).toEqual({
      revision: { total: 1, matiere: { Autre: 1 }, format: { quiz: 1 } },
    })
  })
  it('compte les parties de Battle avec leur issue et le type de joueur', () => {
    expect(buildUpdate('battle_terminee', { issue: 'victoire', joueur: 'invite', mode: 'compte' })).toEqual({
      battle_terminee: { total: 1, issue: { victoire: 1 }, joueur: { invite: 1 }, mode: { compte: 1 } },
    })
    expect(buildUpdate('battle_creee', { joueur: 'anonyme', issue: 'abandon' })).toEqual({ battle_creee: { total: 1 } })
  })
  it('compte la provenance (?via=) et ignore une valeur inconnue', () => {
    expect(buildUpdate('installer_ouvert', { plateforme: 'ios', via: 'tiktok' })).toEqual({
      installer_ouvert: { total: 1, plateforme: { ios: 1 }, via: { tiktok: 1 } },
    })
    expect(buildUpdate('compte_cree', { via: 'javascript:alert(1)' })).toEqual({ compte_cree: { total: 1 } })
  })
  it('compte le compte TikTok d’origine, sans perdre le total TikTok', () => {
    const attendu = { compte_cree: { total: 1, via: { tiktok: 1 }, tiktok: { lecons: 1 } } }
    // valeur brute (client d'avant le découpage) ou déjà découpée : même résultat
    expect(buildUpdate('compte_cree', { via: 'tiktok-lecons' })).toEqual(attendu)
    expect(buildUpdate('compte_cree', { via: 'tiktok', tiktok: 'lecons' })).toEqual(attendu)
    expect(buildUpdate('compte_cree', { via: 'TIKTOK-ASTUCES' }).compte_cree.tiktok).toEqual({ astuces: 1 })
    // compte inconnu : TikTok quand même, sans compte
    expect(buildUpdate('compte_cree', { via: 'tiktok-zzz' })).toEqual({ compte_cree: { total: 1, via: { tiktok: 1 } } })
    expect(buildUpdate('compte_cree', { via: 'tiktok', tiktok: 'pirate' })).toEqual({ compte_cree: { total: 1, via: { tiktok: 1 } } })
    // un compte TikTok sans via « tiktok » est ignoré
    expect(buildUpdate('compte_cree', { via: 'instagram', tiktok: 'lecons' })).toEqual({ compte_cree: { total: 1, via: { instagram: 1 } } })
    expect(buildUpdate('compte_cree', { tiktok: 'lecons' })).toEqual({ compte_cree: { total: 1 } })
  })
  it('compte à part les comptes créés par Google, Apple… (compte_cree_social)', () => {
    expect(buildUpdate('compte_cree_social', { classe: '4ème', via: 'tiktok', tiktok: 'astuces' })).toEqual({
      compte_cree_social: { total: 1, classe: { '4ème': 1 }, via: { tiktok: 1 }, tiktok: { astuces: 1 } },
    })
  })
  it("compte les scans réussis et les erreurs de scan par code et par source", () => {
    expect(buildUpdate('scan_reussi', { source: 'photo', mode: 'compte' })).toEqual({
      scan_reussi: { total: 1, source: { photo: 1 }, mode: { compte: 1 } },
    })
    expect(buildUpdate('scan_erreur', { code: 'IMAGE_TOO_LARGE', source: 'photo' })).toEqual({
      scan_erreur: { total: 1, source: { photo: 1 }, code: { IMAGE_TOO_LARGE: 1 } },
    })
    expect(buildUpdate('scan_erreur', { code: 'API_ERROR_504', source: 'texte' })).toEqual({
      scan_erreur: { total: 1, source: { texte: 1 }, code: { API_ERROR_504: 1 } },
    })
  })
  it("ramène un code d'erreur inconnu à « AUTRE » (jamais de texte libre)", () => {
    expect(buildUpdate('scan_erreur', { code: 'La photosynthèse est…', source: 'photo' })).toEqual({
      scan_erreur: { total: 1, source: { photo: 1 }, code: { AUTRE: 1 } },
    })
    expect(buildUpdate('scan_erreur', { code: 'API_ERROR_99999' }).scan_erreur.code).toEqual({ AUTRE: 1 })
  })
  it("compte les ouvertures par ancienneté (essai ou compte) et ignore une tranche inconnue", () => {
    expect(buildUpdate('ouverture', { anciennete: 'essai_j1', mode: 'essai' })).toEqual({
      ouverture: { total: 1, anciennete: { essai_j1: 1 }, mode: { essai: 1 } },
    })
    expect(buildUpdate('ouverture', { anciennete: 'compte_j31_plus' }).ouverture.anciennete).toEqual({ compte_j31_plus: 1 })
    expect(buildUpdate('ouverture', { anciennete: 'j1' })).toEqual({ ouverture: { total: 1 } })
  })
  it('compte la vidéo d\'origine (?v=) seulement si son code est au tableau', () => {
    expect(buildUpdate('quiz_termine', { via: 'reseaux', v: 'x0', source: 'programme' })).toEqual({
      quiz_termine: { total: 1, source: { programme: 1 }, via: { reseaux: 1 }, v: { x0: 1 } },
    })
    expect(buildUpdate('essai_demarre', { v: 'zz99' })).toEqual({ essai_demarre: { total: 1 } })
  })
  it('compte un refus du scan par code et par raison, seulement les raisons de la liste fermée', () => {
    expect(buildUpdate('scan_erreur', { code: 'ILLISIBLE', raison: 'floue', source: 'photo' })).toEqual({
      scan_erreur: { total: 1, source: { photo: 1 }, code: { ILLISIBLE: 1 }, raison: { floue: 1 } },
    })
    expect(buildUpdate('scan_erreur', { code: 'NON_SCOLAIRE', raison: 'un selfie de Léa' })).toEqual({
      scan_erreur: { total: 1, code: { NON_SCOLAIRE: 1 } },
    })
  })
  it('refuse un événement inconnu', () => {
    expect(buildUpdate('mouchard', {})).toBeNull()
  })
})

describe('parisDay', () => {
  it('donne la date à Paris (un 23 h 30 UTC du 6 est déjà le 7 à Paris)', () => {
    expect(parisDay(new Date('2026-10-06T23:30:00Z'))).toBe('2026-10-07')
  })
})

describe('handler', () => {
  it('incrémente le document du jour et répond 204', async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: { event: 'essai_demarre', props: { classe: '5ème' } } }, res)
    expect(res.statusCode).toBe(204)
    expect(docFn).toHaveBeenCalledWith(parisDay())
    expect(set).toHaveBeenCalledWith({ essai_demarre: { total: { inc: 1 }, classe: { '5ème': { inc: 1 } } } }, { merge: true })
  })
  it("écrit scan_erreur dans stats/{jour} avec le code et la source", async () => {
    const res = mockRes()
    await handler({ method: 'POST', body: JSON.stringify({ event: 'scan_erreur', props: { code: 'TIMEOUT', source: 'photo', mode: 'essai', device: 'mobile' } }) }, res)
    expect(res.statusCode).toBe(204)
    expect(docFn).toHaveBeenCalledWith(parisDay())
    expect(set).toHaveBeenCalledWith({
      scan_erreur: { total: { inc: 1 }, mode: { essai: { inc: 1 } }, device: { mobile: { inc: 1 } }, source: { photo: { inc: 1 } }, code: { TIMEOUT: { inc: 1 } } },
    }, { merge: true })
  })
  it('accepte un corps en texte (sendBeacon) et rejette le reste', async () => {
    const ok = mockRes()
    await handler({ method: 'POST', body: JSON.stringify({ event: 'quiz_termine' }) }, ok)
    expect(ok.statusCode).toBe(204)
    const bad = mockRes()
    await handler({ method: 'POST', body: { event: 'inconnu' } }, bad)
    expect(bad.statusCode).toBe(400)
    const get = mockRes()
    await handler({ method: 'GET' }, get)
    expect(get.statusCode).toBe(405)
  })
})

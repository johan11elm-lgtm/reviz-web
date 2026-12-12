import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import { CODES_VIDEO, FORME_CODE, VIA_VIDEO, COMPTES_TIKTOK, decouperVia, lienEssai, normaliserCode } from '../codesVideo'
import { PROGRAMME_CLASSES, classeSlug } from '../programme'

// Garde-fou pour les sessions qui ajoutent des codes : une faute dans le
// tableau doit casser `npm test`, pas l'adresse affichée dans une vidéo.
describe('CODES_VIDEO (tableau des adresses courtes)', () => {
  for (const [code, e] of Object.entries(CODES_VIDEO)) {
    it(`${code} : forme, provenance et chapitre valides`, () => {
      expect(code).toMatch(FORME_CODE)
      expect(VIA_VIDEO).toContain(e.via)
      if (!e.classe) return
      expect(PROGRAMME_CLASSES).toContain(e.classe)
      if (!e.matiere) return
      const index = JSON.parse(fs.readFileSync(`public/programme/${classeSlug(e.classe)}/index.json`, 'utf8'))
      const m = index.matieres.find(x => x.slug === e.matiere)
      expect(m, `matière « ${e.matiere} » absente du programme de ${e.classe}`).toBeTruthy()
      if (!e.chapitre) return
      const ch = m.chapitres.find(x => x.id === e.chapitre)
      expect(ch, `chapitre « ${e.chapitre} » absent de ${e.matiere} (${e.classe})`).toBeTruthy()
      expect(ch.pret, `chapitre « ${e.chapitre} » pas encore prêt`).toBe(true)
    })
  }
})

describe('normaliserCode', () => {
  it('accepte 1 à 3 lettres puis 1 à 3 chiffres, sans tenir compte de la casse', () => {
    expect(normaliserCode('vf6')).toBe('vf6')
    expect(normaliserCode(' VF6 ')).toBe('vf6')
    expect(normaliserCode('cer123')).toBe('cer123')
  })
  it('refuse le reste (chemins du site, injections)', () => {
    for (const c of ['fiches', 't', '6', 'abcd1', 'a1234', 'v-6', '', null, '<x>']) expect(normaliserCode(c)).toBeNull()
  })
})

describe('lienEssai', () => {
  it('pré-remplit classe, matière et chapitre avec la provenance et le code', () => {
    const u = new URL(lienEssai('X0'), 'https://app.revizapp.fr')
    expect(u.pathname).toBe('/essai')
    expect(Object.fromEntries(u.searchParams)).toEqual({
      via: 'reseaux', v: 'x0', classe: '4ème', matiere: 'svt', chapitre: 'seismes',
    })
  })
  it('code inconnu : essai simple, sans code', () => {
    expect(lienEssai('zz99')).toBe('/essai?via=reseaux')
    expect(lienEssai('../admin')).toBe('/essai?via=reseaux')
  })
})

describe('decouperVia (un lien par compte TikTok)', () => {
  it('« tiktok-<compte connu> » : via tiktok et le compte', () => {
    expect(decouperVia('tiktok-lecons')).toEqual({ via: 'tiktok', tiktok: 'lecons' })
    expect(decouperVia('TIKTOK-Astuces')).toEqual({ via: 'tiktok', tiktok: 'astuces' })
    for (const c of COMPTES_TIKTOK) expect(decouperVia(`tiktok-${c}`)).toEqual({ via: 'tiktok', tiktok: c })
  })
  it('« tiktok-<inconnu> » : via tiktok seul', () => {
    expect(decouperVia('tiktok-zzz')).toEqual({ via: 'tiktok' })
    expect(decouperVia('tiktok-a1_b')).toEqual({ via: 'tiktok' })
  })
  it('toute autre valeur est rendue telle quelle', () => {
    for (const v of ['tiktok', 'landing', 'Fiche', 'tiktok-', 'tiktokreviz', 'x-tiktok-reviz', 'tiktok-<x>', null, undefined]) {
      expect(decouperVia(v)).toEqual({ via: v })
    }
  })
  it('les clés sont celles de reviz-medias/publications.json, et tiennent dans les 20 caractères de ?via=', () => {
    expect(COMPTES_TIKTOK).toEqual(['reviz', 'astuces', 'brevet', 'lecons'])
    for (const c of COMPTES_TIKTOK) expect(`tiktok-${c}`.length).toBeLessThanOrEqual(20)
  })
})

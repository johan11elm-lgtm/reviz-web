// Le lycée (23/12) : un lycéen s'inscrit, voit son programme et sa séance du jour, et ouvre ses
// chapitres. Vrai contenu (public/programme), téléphone et ordinateur.
import { test, expect } from '@playwright/test'
import { mockApiRoutes, compteRapide, ouvrirChapitreDuProgramme, remplirTunnelInscription, sansDebordement, uniqueEmail, lireProfilEmulateur } from './helpers'
import { NOMS } from './exercices-aides'

const CAPTURES = process.env.CAPTURES_LYCEE
const capture = async (page, nom) => {
  if (!CAPTURES) return
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${CAPTURES}/${nom}.png` })
}
const seance = page => page.getByRole('region', { name: 'Ta séance du jour' })

// La matière que tous les élèves de la classe ont, et un chapitre qui n'existe pas au collège.
const CLASSES = [
  { classe: '2nde', court: '2nde', commune: 'Maths', matiere: 'SNT', titre: null, nb: 9 },
  { classe: '1ère', court: '1re', commune: 'Français', matiere: 'Français', titre: 'Le commentaire littéraire', nb: 16 },
  { classe: 'Terminale', court: 'Terminale', commune: 'Philosophie', matiere: 'Philosophie', titre: 'La conscience', nb: 17 },
]

for (const [appareil, viewport] of [['telephone', { width: 390, height: 844 }], ['ordinateur', { width: 1280, height: 800 }]]) {
  test.describe(`Lycée (${appareil})`, () => {
    test.use({ viewport })
    test.setTimeout(60_000)

    for (const c of CLASSES) {
      test(`${c.court} : séance du jour, programme et chapitre`, async ({ page }) => {
        const erreurs = []
        page.on('pageerror', e => erreurs.push(e.message))
        await mockApiRoutes(page)
        await compteRapide(page, { classe: c.classe })

        const catalogue = await page.evaluate(async slug => (await fetch(`/programme/${slug}/index.json`)).json(),
          { '2nde': '2nde', '1ère': '1ere', Terminale: 'terminale' }[c.classe])
        expect(catalogue.matieres).toHaveLength(c.nb)

        // La séance porte sur la matière commune, et la classe est bien écrite.
        await expect(seance(page)).toContainText(`Dans ton programme de ${c.court}`, { timeout: 15_000 })
        const titres = catalogue.matieres.find(m => m.matiere === c.commune).chapitres.map(x => x.titre)
        const texte = (await seance(page).innerText()).replace(/\s+/g, ' ')
        expect(titres.some(t => texte.includes(t.replace(/\s+/g, ' ')))).toBe(true)
        await sansDebordement(page, `accueil ${c.court}`)
        await capture(page, `${appareil}-${c.court}-1-accueil`)

        await seance(page).getByRole('button', { name: 'C’est parti' }).click()
        await expect(page).toHaveURL(/\/exercices\?seance=1$/, { timeout: 15_000 })
        await expect(page.getByText(new RegExp(Object.values(NOMS).map(n => n.replace('?', '\\?')).join('|'))).first()).toBeVisible({ timeout: 15_000 })
        await sansDebordement(page, `exercices ${c.court}`)
        await capture(page, `${appareil}-${c.court}-2-exercice`)

        // Toutes ses matières, puis un chapitre.
        await page.goto('/programme')
        await expect(page.getByRole('heading', { name: 'Programme', level: 1 })).toBeVisible()
        for (const m of catalogue.matieres) await expect(page.getByRole('radio', { name: new RegExp(`^${m.matiere.replace(/'/g, "['’]")}`) }).first()).toBeAttached()
        await sansDebordement(page, `programme ${c.court}`)
        await capture(page, `${appareil}-${c.court}-3-programme`)
        const titre = c.titre ?? catalogue.matieres.find(m => m.matiere === c.matiere).chapitres[0].titre
        await ouvrirChapitreDuProgramme(page, { matiere: c.matiere, titre })
        await expect(page.getByRole('heading', { name: titre, level: 1 })).toBeVisible()
        await sansDebordement(page, `chapitre ${c.court}`)
        await capture(page, `${appareil}-${c.court}-4-chapitre`)
        expect(erreurs).toEqual([])
      })
    }

    test('Terminale : la fonction logarithme en spécialité et en complémentaires sont deux cours', async ({ page }) => {
      await mockApiRoutes(page)
      await compteRapide(page, { classe: 'Terminale' })
      const cat = await page.evaluate(async () => (await fetch('/programme/terminale/index.json')).json())
      const ch = (m, id) => cat.matieres.find(x => x.slug === m).chapitres.find(x => x.id === id)
      const spe = ch('maths', 'fonction-logarithme-terminale'), comp = ch('maths-complementaires', 'fonction-logarithme-maths-complementaires')
      const echap = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      for (const [matiere, x] of [['Maths', spe], ['Maths complémentaires', comp]]) {
        await page.goto('/programme')
        await page.getByRole('radio', { name: new RegExp(`^${matiere}`) }).first().click()
        const c = page.getByRole('button', { name: new RegExp(`^Chapitre \\d+ : ${echap(x.titre)}, à venir`) })
        await c.evaluate(el => el.scrollIntoView({ block: 'center' }))
        await c.click()
        await page.getByRole('button', { name: /^(C'est parti|Découvrir)$/ }).click()
        await expect(page).toHaveURL(/\/analyse/)
      }
      const ids = await page.evaluate(() => Object.keys(localStorage).flatMap(k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v.map(l => l?.id) : [] } catch { return [] } }))
      expect(ids).toEqual(expect.arrayContaining(['prog-fonction-logarithme-terminale', 'prog-fonction-logarithme-maths-complementaires']))
    })

    test('inscription en 1re : la classe est enregistrée avec le cycle lycée', async ({ page }) => {
      await mockApiRoutes(page)
      await page.goto('/inscription')
      await capture(page, `${appareil}-inscription`)
      await remplirTunnelInscription(page, { birthDate: '2010-03-12', classe: '1ère', email: uniqueEmail('lycee') })
      await expect(page).not.toHaveURL(/\/inscription/, { timeout: 20_000 })
      const uid = await page.evaluate(() => Object.keys(localStorage).find(k => k.startsWith('reviz-level-'))?.slice('reviz-level-'.length))
      await expect.poll(async () => (await lireProfilEmulateur(uid))?.level?.classe ?? JSON.stringify(await lireProfilEmulateur(uid))).toContain('1ère')
    })
  })
}

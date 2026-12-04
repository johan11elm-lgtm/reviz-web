// Demande du 04/12 : un élève interrogé sur une notion d'une autre classe (6e, chapitre de 4e)
// la trouve s'il la tape, dans la recherche de l'accueil et à l'ajout d'un contrôle. Elle n'est
// jamais proposée d'elle-même. Vrai programme (public/programme), téléphone et ordinateur.
import { test, expect } from '@playwright/test'
import { mockApiRoutes, entrerEnEssai, sansDebordement } from './helpers'
import { jourEnClair } from '../src/utils/agenda.js'

const CAPTURES = process.env.CAPTURES_AUTRES_CLASSES
const capture = (page, nom) => (CAPTURES ? page.screenshot({ path: `${CAPTURES}/${nom}.png` }) : null)
const jour = n => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

for (const [appareil, viewport] of [['ordinateur', { width: 1280, height: 800 }], ['téléphone', { width: 390, height: 844 }]]) {
  test.describe(`Chapitres des autres classes (${appareil})`, () => {
    test.use({ viewport })

    test('recherche de l’accueil : le chapitre de 4e arrive avec sa classe et s’ouvre', async ({ page }) => {
      await mockApiRoutes(page)
      await entrerEnEssai(page, { classe: '6ème', aller: null })
      const champ = page.getByLabel('Chercher un chapitre ou demander à Réviz IA')
      await champ.fill('pythagore')
      const resultat = page.getByRole('button', { name: /Pythagore.*programme de 4e/ })
      await expect(resultat).toBeVisible()
      await sansDebordement(page, `recherche autres classes ${appareil}`)
      await capture(page, `accueil-${appareil}`)
      await resultat.click()
      await expect(page).toHaveURL(/\/analyse/)
      await expect(page.getByRole('heading', { level: 1, name: /Pythagore/ })).toBeVisible()
    })

    test('ajout d’un contrôle : cherché, coché, le contrôle blanc et la fiche portent dessus', async ({ page }) => {
      await mockApiRoutes(page)
      await entrerEnEssai(page, { classe: '6ème', aller: null })
      await page.goto('/agenda')
      await page.getByRole('button', { name: 'Ajouter un contrôle' }).first().click()
      const feuille = page.getByRole('dialog', { name: 'Ajouter un contrôle' })
      await feuille.getByRole('button', { name: 'Maths', exact: true }).click()
      // Rien d'une autre classe tant qu'il ne cherche pas.
      const champ = feuille.getByLabel('Chercher un chapitre')
      await expect(champ).toBeVisible()
      await expect(feuille.getByRole('list', { name: 'Chapitres des autres classes' })).toHaveCount(0)
      await champ.fill('pythagore')
      const ligne = feuille.getByRole('checkbox', { name: /Pythagore.*Programme de 4e/ })
      await ligne.click()
      await expect(ligne).toHaveAttribute('aria-checked', 'true')
      await sansDebordement(page, `ajout autres classes ${appareil}`)
      await capture(page, `controle-${appareil}`)
      if (viewport.width >= 1024) await feuille.getByRole('button', { name: jourEnClair(jour(3)), exact: true }).click()
      else await feuille.locator('.ag-date-tuile').first().click()
      await feuille.getByRole('button', { name: 'Ajouter', exact: true }).click()
      await expect(page.getByText(/Maths · .*Pythagore/)).toBeVisible()
      await capture(page, `agenda-${appareil}`)

      // Le contrôle blanc porte sur ce chapitre, pris dans le programme de 4e.
      await page.getByRole('button', { name: 'Contrôle blanc', exact: true }).click()
      await expect(page).toHaveURL(/\/controle\?c=/)
      await expect(page.getByText('sur 1 chapitre du contrôle')).toBeVisible()

      // « Réviser » ouvre sa fiche.
      await page.goto('/agenda')
      await page.getByRole('button', { name: /^Réviser/ }).click()
      await expect(page).toHaveURL(/\/analyse/)
      await expect(page.getByRole('heading', { level: 1, name: /Pythagore/ })).toBeVisible()
    })
  })
}

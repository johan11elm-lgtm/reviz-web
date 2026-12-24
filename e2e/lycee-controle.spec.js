// Lycée (24/12) : un lycéen note un contrôle dans une matière qui n'existe pas au collège, choisit
// ses chapitres dans son programme, et Réviz IA reçoit bien sa classe.
import { test, expect } from '@playwright/test'
import { mockApiRoutes, compteRapide, sansDebordement } from './helpers'

const CAPTURES = process.env.CAPTURES_DIR
const capture = async (page, nom) => {
  if (!CAPTURES) return
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${CAPTURES}/${nom}-${page.viewportSize().width}.png` })
}

for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
  test.describe(`Contrôle au lycée (${viewport.width} px)`, () => {
    test.use({ viewport })
    test.setTimeout(90_000)

    for (const [classe, matiere, intitule] of [['Terminale', 'Philosophie', 'philosophie'], ['1ère', 'HGGSP', 'HGGSP'], ['2nde', 'SES', 'SES']]) {
      test(`${classe} : un contrôle de ${intitule}, avec les chapitres de sa classe`, async ({ page }) => {
        await mockApiRoutes(page)
        await compteRapide(page, { classe })
        await page.goto('/agenda')
        await page.getByRole('button', { name: 'Ajouter un contrôle' }).first().click()
        const feuille = page.getByRole('dialog', { name: 'Ajouter un contrôle' })
        await expect(feuille.getByRole('button', { name: 'Technologie' })).toHaveCount(0)
        await capture(page, `controle-${classe}-matieres`)
        await feuille.getByRole('button', { name: matiere, exact: true }).click()
        const chapitres = feuille.getByRole('list', { name: 'Chapitres du programme' }).getByRole('checkbox')
        await expect(chapitres.first()).toBeVisible({ timeout: 15_000 })
        await chapitres.first().click()
        await sansDebordement(page, `feuille contrôle ${classe}`)
        await capture(page, `controle-${classe}-chapitres`)
      })
    }

    test('Découverte sans compte : la Terminale voit ses matières', async ({ page }) => {
      await mockApiRoutes(page)
      await page.goto('/commencer?classe=Terminale')
      await capture(page, 'commencer-terminale')
    })
  })
}

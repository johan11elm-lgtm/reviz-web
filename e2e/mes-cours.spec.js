// Un cours scanné se retrouve : onglet « Mes cours », matière du programme, recherche (22/12).
import { test, expect } from '@playwright/test'
import { mockApiRoutes, mockProgramme, compteRapide, sansDebordement, MOCK_AI_RESPONSE } from './helpers'

for (const [appareil, viewport] of [['téléphone', { width: 390, height: 844 }], ['ordinateur', { width: 1280, height: 800 }]]) {
  test(`un cours scanné se retrouve depuis Programme (${appareil})`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await mockApiRoutes(page)
    await mockProgramme(page)
    await compteRapide(page)
    await page.evaluate(async ia => {
      const h = await import('/src/services/historyService.js')
      const metadata = { ...ia.metadata, title: 'Puissances de dix', subject: 'Mathématiques' }
      h.saveLesson(metadata, { ...ia, metadata }, { countsAsScan: false })
      await h.whenLessonsSynced()
    }, MOCK_AI_RESPONSE)

    // Dans sa matière, puis retour au même endroit.
    await page.goto('/programme?matiere=maths')
    await expect(page.getByRole('heading', { name: 'Mes cours · Maths' })).toBeVisible()
    await sansDebordement(page, `programme ${appareil}`)
    const ligne = page.getByRole('button', { name: /Puissances de dix/ })
    await ligne.evaluate(el => el.scrollIntoView({ block: 'center' }))
    await ligne.click()
    await expect(page.getByRole('heading', { name: 'Puissances de dix', level: 1 })).toBeVisible()
    await page.locator('.ch-retour').first().click()
    await expect(page.getByRole('heading', { name: 'Mes cours · Maths' })).toBeVisible()

    // Par la recherche.
    await page.getByRole('searchbox', { name: 'Chercher un chapitre ou un cours' }).fill('puissances')
    await expect(page.getByRole('button', { name: /Puissances de dix.*mon cours/ })).toBeVisible()

    // Par l'onglet, dans les deux sens.
    await page.getByRole('link', { name: 'Mes cours 1' }).click()
    await expect(page).toHaveURL(/\/cours$/)
    await expect(page.getByRole('heading', { name: 'Mes cours scannés', level: 1 })).toBeVisible()
    await sansDebordement(page, `mes cours ${appareil}`)
    await page.getByRole('navigation', { name: 'Programme ou mes cours' }).getByRole('link', { name: 'Programme' }).click()
    await expect(page).toHaveURL(/\/programme$/)
  })
}

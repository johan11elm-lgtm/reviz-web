// Réviz IA reliée au reste (24/12) : « Comprendre mes erreurs » à la fin d'un quiz et d'une séance
// du jour, et la séance du jour proposée puis lancée depuis Réviz IA.
import { test, expect } from '@playwright/test'
import { mockApiRoutes, mockProgramme, compteRapide, ouvrirChapitreDuProgramme, chapitreThales, sansDebordement } from './helpers'
import { construireSeance } from '../src/utils/exercicesChapitre.js'
import { jouerSeance } from './exercices-aides'

const CAPTURES = process.env.CAPTURES_DIR
const capture = async (page, nom) => {
  if (!CAPTURES) return
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${CAPTURES}/${nom}-${page.viewportSize().width}.png` })
}
const REPONSE = 'Regarde d’abord quelles droites sont **parallèles**.\n\nÀ toi : si AM = 2 et AB = 6, combien vaut AM / AB ?'

async function brancherIA(page) {
  const envois = []
  await page.route('**/api/chat', route => {
    envois.push(route.request().postDataJSON())
    return route.fulfill({ status: 200, contentType: 'text/event-stream', body: `data: ${JSON.stringify({ meta: { remaining: 9, limit: 10 } })}\n\ndata: ${JSON.stringify({ text: REPONSE })}\n\ndata: [DONE]\n\n` })
  })
  return envois
}

for (const viewport of [{ width: 375, height: 812 }, { width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`Réviz IA en fin de séance (${viewport.width} px)`, () => {
    test.use({ viewport })
    test.setTimeout(90_000)

    test('fin de quiz : elle reprend les erreurs, sans reposer la question à la réouverture', async ({ page }) => {
      await mockApiRoutes(page)
      await mockProgramme(page)
      const envois = await brancherIA(page)
      await compteRapide(page)
      await page.goto('/programme?matiere=maths')
      await ouvrirChapitreDuProgramme(page)
      await page.goto('/quiz?classique=1')
      const quiz = chapitreThales().quiz
      for (const [i, q] of quiz.entries()) {
        const choix = i < 2 ? (q.correct + 1) % q.choices.length : q.correct
        await page.locator('.qz-choix button').nth(choix).click()
        await page.getByRole('button', { name: /Question suivante|Voir mon score/ }).click()
      }
      const bouton = page.getByRole('button', { name: 'Comprendre mes erreurs' })
      await expect(bouton).toBeVisible()
      await sansDebordement(page, 'fin du quiz')
      await capture(page, 'quiz-fin')
      await bouton.click()
      await expect(page.getByText('combien vaut AM / AB ?')).toBeVisible({ timeout: 10_000 })
      await capture(page, 'quiz-ia')
      expect(envois).toHaveLength(1)
      expect(envois[0].lessonId).toBe('prog-theoreme-de-thales')
      expect(envois[0].messages.at(-1).content).toContain('J’ai raté ces 2 questions')
      expect(envois[0].messages.at(-1).content.length).toBeLessThanOrEqual(1000)
      await page.keyboard.press('Escape')
      await bouton.click()
      await expect(page.getByText('combien vaut AM / AB ?')).toBeVisible()
      expect(envois).toHaveLength(1)
    })

    test('Réviz IA propose la séance du jour, la lance, et la fin d’étape propose de comprendre l’erreur', async ({ page }) => {
      await mockApiRoutes(page)
      await mockProgramme(page)
      const envois = await brancherIA(page)
      await compteRapide(page)
      await page.goto('/coach')
      await expect(page.getByText(/Ta séance du jour est prête/)).toBeVisible({ timeout: 15_000 })
      await sansDebordement(page, 'Réviz IA, séance proposée')
      await capture(page, 'ia-ouverture')
      await page.getByRole('button', { name: /^Commencer : Ta séance du jour/ }).click()
      await expect(page).toHaveURL(/\/exercices\?seance=1$/, { timeout: 15_000 })

      // Une graine dont la séance a un QCM, à rater exprès.
      let graine = 7, seance, faux
      do { seance = construireSeance(chapitreThales(), { graine, nombre: 8 }); faux = seance.findIndex(e => e.type === 'qcm') } while (faux < 0 && ++graine < 60)
      expect(faux).toBeGreaterThanOrEqual(0)
      await page.goto(`/exercices?seance=1&graine=${graine}`)
      await jouerSeance(page, seance, { faux })
      await expect(page.getByRole('button', { name: /^Continuer : / })).toBeVisible()
      await sansDebordement(page, 'fin de la première étape')
      await capture(page, 'seance-fin')
      await page.getByRole('button', { name: 'Comprendre mon erreur' }).click()
      await expect(page.getByText('combien vaut AM / AB ?')).toBeVisible({ timeout: 10_000 })
      expect(envois.at(-1).messages.at(-1).content).toContain('J’ai raté cette question')

      // Après la première étape, Réviz IA connaît la suite.
      await page.goto('/coach')
      await page.getByRole('textbox', { name: 'Ta question à Réviz IA' }).fill('je fais quoi ?')
      await page.getByRole('textbox', { name: 'Ta question à Réviz IA' }).press('Enter')
      await expect.poll(() => envois.at(-1).seance?.etat).toBe('suite')
    })
  })
}

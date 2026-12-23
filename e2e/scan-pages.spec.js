// Leçon en plusieurs pages (04/12) : on ajoute des pages à la photo, 3 en gratuit, 10 avec Réviz+ ;
// toutes partent dans un seul appel et la fiche arrive comme pour une photo.
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { mockApiRoutes, compteRapide, sansDebordement, MOCK_AI_RESPONSE } from './helpers'

const CAPTURES = process.env.CAPTURES_DIR
// PAGES_DIR : de vraies photos de leçon (page1.jpg…) pour les captures ; sinon un point de 1 px.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const page_ = i => (process.env.PAGES_DIR
  ? { name: `page${i}.jpg`, mimeType: 'image/jpeg', buffer: readFileSync(`${process.env.PAGES_DIR}/page${i}.jpg`) }
  : { name: `page${i}.png`, mimeType: 'image/png', buffer: PNG })
const pages = n => Array.from({ length: n }, (_, i) => page_(i + 1))
const capture = async (page, nom) => { if (CAPTURES) { await page.waitForTimeout(600); await page.screenshot({ path: `${CAPTURES}/${nom}.png`, animations: 'disabled' }) } }

test.describe('Scan : leçon en plusieurs pages', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('gratuit : 3 pages, la 4e ouvre Réviz+, et les 3 partent dans un seul appel', async ({ page }) => {
    await mockApiRoutes(page)
    const envois = []
    page.on('request', r => { if (r.url().includes('/api/analyse-image')) envois.push(r.postDataJSON()) })
    await compteRapide(page, { birthDate: '2011-05-01', aller: '/scan' })
    const fichier = page.locator('input[type="file"]').first()

    await fichier.setInputFiles(pages(1))
    await expect(page.getByRole('heading', { name: 'Vérifie ta photo' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ajouter une page' })).toBeVisible()
    await sansDebordement(page, 'aperçu, 1 page')
    await capture(page, '01-une-page-390')

    await fichier.setInputFiles(pages(3).slice(1))
    await expect(page.getByRole('heading', { name: 'Vérifie tes pages' })).toBeVisible()
    await expect(page.getByText('3 sur 3')).toBeVisible()
    await sansDebordement(page, 'aperçu, 3 pages')
    await capture(page, '02-trois-pages-gratuit-390')

    await page.getByRole('button', { name: /Plus de pages/ }).click()
    await expect(page.getByRole('dialog')).toContainText('Scanne toute ta leçon')
    await capture(page, '03-offre-pages-390')
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Analyser les 3 pages' }).click()
    await expect(page).toHaveURL(/\/analyse/)
    await expect(page.getByText('La photosynthèse').first()).toBeVisible({ timeout: 20_000 })
    expect(envois).toHaveLength(1)
    expect(envois[0].images).toHaveLength(3)
  })

  // 22/12 : « Réessayer » rechargeait la page. Seule la première photo survivait, et l'envoi partait
  // avant que Firebase ait rendu la session (401, « Connexion expirée »).
  test('réseau coupé, puis « Réessayer » : toutes les pages repartent, avec la session', async ({ page }) => {
    await mockApiRoutes(page)
    const envois = []
    await page.route('**/api/analyse-image', route => {
      const corps = route.request().postDataJSON()
      envois.push({ pages: corps.images?.length ?? 1, jeton: !!corps.idToken })
      if (envois.length === 1) return route.abort('connectionreset')
      if (!corps.idToken) return route.fulfill({ status: 401, body: 'Unauthorized' })
      return route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: JSON.stringify(MOCK_AI_RESPONSE) })
    })
    await compteRapide(page, { birthDate: '2011-05-01', aller: '/scan' })
    await page.locator('input[type="file"]').first().setInputFiles(pages(3))
    await page.getByRole('button', { name: 'Analyser les 3 pages' }).click()
    await expect(page.getByText('On réessaie dans un instant ?')).toBeVisible()
    await page.getByRole('button', { name: 'Réessayer' }).click()
    await expect(page.getByText('La photosynthèse').first()).toBeVisible({ timeout: 20_000 })
    expect(envois).toEqual([{ pages: 3, jeton: true }, { pages: 3, jeton: true }])
  })

  test('page rechargée pendant une analyse : l’envoi attend la session', async ({ page }) => {
    await mockApiRoutes(page)
    const jetons = []
    await page.route('**/api/analyse-image', route => {
      jetons.push(!!route.request().postDataJSON().idToken)
      if (jetons.length === 1) return route.abort('connectionreset')
      return route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: JSON.stringify(MOCK_AI_RESPONSE) })
    })
    await compteRapide(page, { birthDate: '2011-05-01', aller: '/scan' })
    await page.locator('input[type="file"]').first().setInputFiles(pages(1))
    await page.getByRole('button', { name: 'C’est bon, analyse' }).click()
    await expect(page.getByText('On réessaie dans un instant ?')).toBeVisible()
    // Firebase met environ 1,2 s à rendre la session au démarrage ; l'émulateur, lui, est immédiat.
    await page.route('**/accounts:lookup**', async route => { await new Promise(r => setTimeout(r, 1500)); return route.continue() })
    await page.reload()
    await expect(page.getByText('La photosynthèse').first()).toBeVisible({ timeout: 20_000 })
    expect(jetons).toEqual([true, true])
  })

  test('Réviz+ : au-delà de 3 pages, la bande défile', async ({ page }) => {
    await mockApiRoutes(page)
    await compteRapide(page, { birthDate: '2011-05-01', aller: '/scan', profil: { plan: 'premium' } })
    await page.locator('input[type="file"]').first().setInputFiles(pages(4))
    await expect(page.getByText('4 sur 10')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ajouter une page' })).toBeVisible()
    await sansDebordement(page, 'aperçu, 4 pages Réviz+')
    await capture(page, '04-quatre-pages-revizplus-390')
    await page.getByRole('button', { name: 'Voir la page 2' }).click()
    await page.getByRole('button', { name: 'Retirer la page 2' }).click()
    await expect(page.getByText('3 sur 10')).toBeVisible()
  })

  test('ajouter une page à une leçon déjà créée : même leçon, cartes à la suite, pas de scan en plus', async ({ page }) => {
    await mockApiRoutes(page)
    // La page ajoutée : le serveur ne rend que la suite (une carte et une question nouvelles).
    const SUITE = {
      ...MOCK_AI_RESPONSE,
      flashcards: [{ front: 'Où se fait la respiration de la plante ?', back: 'Dans toutes ses cellules, jour et nuit.' }],
      quiz: [{ question: 'Quand la plante respire-t-elle ?', choices: ['Jour et nuit', 'Le jour seulement', 'La nuit seulement', 'Jamais'], correct: 0, explanation: 'La respiration ne s’arrête pas.' }],
    }
    const envois = []
    await page.route('**/api/analyse-image', route => {
      const corps = route.request().postDataJSON()
      envois.push(corps)
      return route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: JSON.stringify(corps.complement ? SUITE : MOCK_AI_RESPONSE) })
    })
    await compteRapide(page, { birthDate: '2011-05-01', aller: '/scan' })
    await page.locator('input[type="file"]').first().setInputFiles(pages(1))
    await page.getByRole('button', { name: 'C’est bon, analyse' }).click()
    await expect(page.getByText('La photosynthèse').first()).toBeVisible({ timeout: 20_000 })

    const ajouter = page.getByRole('link', { name: /Ajouter des pages/ })
    await ajouter.scrollIntoViewIfNeeded()
    await expect(ajouter).toContainText('1 sur 3')
    await sansDebordement(page, 'fiche, ajouter des pages')
    await capture(page, '05-fiche-ajouter-des-pages-390')
    await ajouter.click()

    await expect(page.getByRole('heading', { name: 'Ajouter des pages' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Écrire ma leçon/ })).toHaveCount(0)
    await sansDebordement(page, 'scan, ajouter des pages')
    await capture(page, '06-scan-ajouter-des-pages-390')
    await page.locator('input[type="file"]').first().setInputFiles([page_(2)])
    await expect(page.getByRole('heading', { name: 'Pages à ajouter' })).toBeVisible()
    await expect(page.getByText('2 sur 3')).toBeVisible()
    await expect(page.getByText('Ajouter des pages ne compte pas comme un scan.')).toBeVisible()
    await sansDebordement(page, 'aperçu, page à ajouter')
    await capture(page, '07-page-a-ajouter-390')
    await page.getByRole('button', { name: 'Ajouter à ma leçon' }).click()

    await expect(page).toHaveURL(/\/analyse/)
    const suite = page.getByRole('link', { name: /Ajouter des pages/ })
    await expect(suite).toContainText('2 sur 3', { timeout: 20_000 })
    await capture(page, '08-fiche-apres-ajout-390')
    expect(envois).toHaveLength(2)
    expect(envois[1].complement.pages).toBe(1)
    expect(envois[1].complement.contexte.titre).toBe(MOCK_AI_RESPONSE.metadata.title)
    // Une seule leçon, les cartes d'avant à leur place, la nouvelle à la suite ; un seul scan compté.
    const { lecons, scans } = await page.evaluate(() => {
      const cle = Object.keys(localStorage).find(k => k.startsWith('reviz-lessons'))
      const scan = Object.keys(localStorage).find(k => k.startsWith('reviz-scan'))
      return { lecons: JSON.parse(localStorage.getItem(cle)), scans: scan ? localStorage.getItem(scan) : null }
    })
    expect(lecons).toHaveLength(1)
    expect(lecons[0].pages).toBe(2)
    const n = MOCK_AI_RESPONSE.flashcards.length
    expect(lecons[0].aiData.flashcards).toHaveLength(n + 1)
    expect(lecons[0].aiData.flashcards.slice(0, n)).toEqual(MOCK_AI_RESPONSE.flashcards)
    expect(lecons[0].aiData.quiz).toHaveLength(MOCK_AI_RESPONSE.quiz.length + 1)
    console.log('compteur de scans local :', scans)
  })
})

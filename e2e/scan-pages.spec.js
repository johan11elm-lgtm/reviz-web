// Leçon en plusieurs pages (04/12) : on ajoute des pages à la photo, 3 en gratuit, 10 avec Réviz+ ;
// toutes partent dans un seul appel et la fiche arrive comme pour une photo.
import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { mockApiRoutes, compteRapide, sansDebordement } from './helpers'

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
})

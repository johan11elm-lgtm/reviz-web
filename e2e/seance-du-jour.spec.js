// La séance du jour (22/12) : accueil → séance → deuxième étape → accueil « fait », le contrôle
// noté, l'adresse des rappels du soir, la limite gratuite et la première séance d'un nouvel inscrit.
import { test, expect } from '@playwright/test'
import { mockApiRoutes, mockProgramme, compteRapide, chapitreThales, sansDebordement, estOrdinateur } from './helpers'
import { construireSeance } from '../src/utils/exercicesChapitre.js'
import { SEANCE_ACCUEIL } from '../src/utils/seanceAccueil.js'
import { ajouterJours, jourIso } from '../src/utils/agenda.js'
import { jouerSeance } from './exercices-aides'

const CAPTURES = process.env.CAPTURES_DIR
const GRAINE = 7
const carte = page => page.getByRole('region', { name: 'Ta séance du jour' })
const suite = page => page.getByRole('button', { name: /^Continuer : / })

async function capture(page, nom, haut = 0) {
  if (!CAPTURES) return
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${CAPTURES}/${nom}-${page.viewportSize().width}.png` })
  if (!haut) return
  // L'accueil défile dans son propre cadre : un écran très haut le montre en entier.
  const taille = page.viewportSize()
  await page.setViewportSize({ ...taille, height: haut })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${CAPTURES}/${nom}-${taille.width}-entier.png` })
  await page.setViewportSize(taille)
}

/** Rejoue la même séance d'exercices avec une graine connue, pour en avoir les réponses. */
async function jouerExercices(page, n, nombre) {
  await expect(page).toHaveURL(new RegExp(`/exercices\\?seance=${n}$`), { timeout: 15_000 })
  await page.goto(`/exercices?seance=${n}&graine=${GRAINE}`)
  await jouerSeance(page, construireSeance(chapitreThales(), { graine: GRAINE, nombre }))
}

async function jouerCartes(page, nombre) {
  for (let i = 1; i <= nombre; i++) {
    await expect(page.getByText(`Carte ${i} sur ${nombre}`)).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: /^Voir la réponse/ }).click()
    await page.getByRole('button', { name: /Je sais$/ }).click()
  }
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test.describe(`Séance du jour (${viewport.width} px)`, () => {
    test.use({ viewport })
    test.setTimeout(90_000)

    test('élève sans rien : accueil → exercices → cartes → accueil « fait »', async ({ page }) => {
      await mockApiRoutes(page)
      await mockProgramme(page)
      await compteRapide(page)

      // Ce qu'il va faire, combien de temps, un seul bouton plein.
      await expect(carte(page)).toContainText('Le théorème de Thalès', { timeout: 15_000 })
      await expect(carte(page)).toContainText('8 exercices, puis 6 cartes')
      await expect(carte(page)).toContainText('5 minutes')
      await sansDebordement(page, 'accueil, séance prête')
      await capture(page, '01-accueil', 1900)
      await carte(page).getByRole('button', { name: 'C’est parti' }).click()

      await jouerExercices(page, 1, 8)
      // Fin de la première étape : un seul bouton pour continuer, aucune autre demande.
      await expect(suite(page)).toHaveText('Continuer : 6 cartes')
      await expect(page.getByRole('button', { name: 'M’arrêter là' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Retour au chapitre|Nouvelle séance/ })).toHaveCount(0)
      await sansDebordement(page, 'fin de la première étape')
      await capture(page, '02-fin-etape-1', 1900)
      await suite(page).click()

      await expect(page).toHaveURL(/\/flashcards\?seance=2$/, { timeout: 15_000 })
      await jouerCartes(page, 6)
      await expect(page.getByRole('heading', { name: 'C’est fait pour aujourd’hui' })).toBeVisible()
      await expect(page.getByText(/^Demain\s: /)).toBeVisible()
      await sansDebordement(page, 'fin de la séance')
      await capture(page, '03-fin-seance', 1900)
      await page.getByRole('button', { name: 'Retour à l’accueil' }).click()

      // L'accueil le dit et ne redemande rien, même après un rechargement.
      await expect(page).toHaveURL(/\/$/)
      await page.reload()
      await expect(carte(page)).toContainText('C’est fait pour aujourd’hui', { timeout: 15_000 })
      await expect(carte(page).getByRole('button')).toHaveCount(0)
      await capture(page, '04-accueil-fait', 1900)
      // Le rappel du soir touché après coup : l'accueil, pas une deuxième séance.
      await page.goto('/seance?via=push')
      await expect(page).toHaveURL(/\/$/, { timeout: 15_000 })
    })

    test('contrôle noté : la séance du plan, on s’arrête après la première étape', async ({ page }) => {
      await mockApiRoutes(page)
      await mockProgramme(page)
      const auj = jourIso()
      const agenda = { controles: [{ id: 'c1', matiere: 'maths', classe: '3ème', titre: 'Thalès', date: ajouterJours(auj, 5), cree: ajouterJours(auj, -1), chapitres: [{ id: 'theoreme-de-thales', titre: 'Le théorème de Thalès' }] }], planOffert: 'c1' }
      const { uid } = await compteRapide(page, { profil: { agenda }, controleVu: false })
      await expect(carte(page)).toContainText(/Contrôle de maths · dans 5\sjours/, { timeout: 15_000 })
      await expect(carte(page)).toContainText('6 cartes, puis 5 exercices')
      // Une seule action principale : l'étape du plan ne la répète pas.
      await expect(page.getByRole('button', { name: 'C’est parti' })).toHaveCount(1)
      await sansDebordement(page, 'accueil avec contrôle')
      await capture(page, '05-accueil-controle', 1900)
      await carte(page).getByRole('button', { name: 'C’est parti' }).click()
      await expect(page).toHaveURL(/\/flashcards\?seance=1$/, { timeout: 15_000 })
      await jouerCartes(page, 6)
      await page.getByRole('button', { name: 'M’arrêter là' }).click()
      await expect(page.getByRole('heading', { name: 'C’est fait pour aujourd’hui' })).toBeVisible()
      // L'étape du plan est cochée.
      await expect.poll(() => page.evaluate(u => JSON.parse(localStorage.getItem(`reviz-agenda-${u}`)).controles[0].plan?.flash ?? null, uid)).toBe(auj)
      await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
      await expect(carte(page)).toContainText('C’est fait pour aujourd’hui')
      await expect(carte(page).getByRole('button', { name: /^Encore 2\sminutes : 5\sexercices$/ })).toBeVisible()
      await capture(page, '06-accueil-fait-reste', 1900)
    })

    test('le rappel du soir ouvre directement la séance', async ({ page }) => {
      await mockApiRoutes(page)
      await mockProgramme(page)
      await compteRapide(page, { aller: '/seance?via=push' })
      await expect(page).toHaveURL(/\/exercices\?seance=1$/, { timeout: 20_000 })
      await expect(page.getByText(/· 1 sur 8$/)).toBeVisible()
      // Fermer ne ramène pas sur le rappel.
      await page.getByRole('button', { name: /Fermer|Quitter/ }).first().click()
      await expect(page).toHaveURL(/\/$/)
    })
  })
}

test.describe('Séance du jour, cas particuliers (390 px)', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test.setTimeout(90_000)

  test('limite gratuite atteinte : des cartes, jamais le mur', async ({ page }) => {
    await mockApiRoutes(page)
    await mockProgramme(page)
    const { uid } = await compteRapide(page)
    await page.evaluate(u => {
      const faites = [1, 2, 3].map(i => ({ id: i, type: 'exercices', lessonId: `x${i}`, revisedAt: Date.now() - i * 1000 }))
      localStorage.setItem(`reviz-revisions-${u}`, JSON.stringify(faites))
    }, uid)
    await page.reload()
    await expect(carte(page)).toContainText('6 cartes', { timeout: 15_000 })
    await expect(carte(page)).not.toContainText('exercice')
    await capture(page, '07-limite')
    await carte(page).getByRole('button', { name: 'C’est parti' }).click()
    await expect(page).toHaveURL(/\/flashcards\?seance=1$/, { timeout: 15_000 })
  })

  test('nouvel inscrit : la séance d’accueil mène à un vrai chapitre, puis une seule demande', async ({ page }) => {
    await mockApiRoutes(page)
    await mockProgramme(page)
    await compteRapide(page, { rappelVu: false, controleVu: false, aller: '/exercices?premiere=1' })
    await jouerSeance(page, SEANCE_ACCUEIL)
    await expect(suite(page)).toHaveText('Continuer : 5 exercices', { timeout: 15_000 })
    await expect(page.getByRole('region', { name: 'Ton prochain contrôle ?' })).toHaveCount(0)
    await sansDebordement(page, 'fin de la séance d’accueil')
    await capture(page, '08-premiere-fin', 1900)
    await suite(page).click()
    await jouerExercices(page, 2, 5)
    await expect(page.getByRole('heading', { name: 'C’est fait pour aujourd’hui' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Je te rappelle demain ?' })).toHaveCount(0)
    await capture(page, '09-premiere-suite-fin', 1900)
    expect(estOrdinateur(page)).toBe(false)
  })
})

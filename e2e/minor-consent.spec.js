// Tunnel mineur <15 ans : l'élève coche « Un de mes parents est d'accord » (22/12) et entre ;
// l'e-mail du parent est facultatif. « Plus tard » lui laisse 15 jours. Un refus du parent ou
// un délai écoulé sans case suspend l'accès. Exerce pour de
// vrai les règles Firestore (doc parentalConsent 'pending' au signup).
import { test, expect } from '@playwright/test'
import { mockApiRoutes, signup, ecrireConsentementEmulateur, remplirTunnelInscription, bulleReviz, cocherAccordParent, passerDecouverte, fermerAnnonces, uniqueEmail, compteRapide } from './helpers'

const CAPTURES = process.env.CAPTURES_DIR

// uid de l'élève connecté, lu dans le jeton Firebase de la page (ou dans le cache de session de l'app,
// écrit une fois le profil lu : on patiente plutôt que d'écrire dans users/undefined).
async function uidCourant(page) {
  let uid
  await expect.poll(async () => {
    uid = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k.startsWith('firebase:authUser:')) return JSON.parse(localStorage.getItem(k)).uid
      }
      return JSON.parse(localStorage.getItem('reviz-session') ?? '{}').uid
    })
    return uid
  }, { timeout: 10_000 }).toBeTruthy()
  return uid
}

test.describe('Consentement parental (<15 ans)', () => {
  test('un élève de 12 ans coche l\'accord, prévient son parent et entre ; suspendu si le parent refuse', async ({ page }) => {
    await mockApiRoutes(page)

    await signup(page, { birthDate: '2014-06-01', parentEmail: 'parent@famille.test' })

    // Pas de mur : même suite que pour un grand, droit dans l'app, sans bandeau d'attente.
    await expect(page).toHaveURL(/onboarding/, { timeout: 15_000 })
    await page.goto('/')
    await expect(page).toHaveURL(/onboarding/, { timeout: 15_000 })
    await passerDecouverte(page)
    await fermerAnnonces(page)
    await expect(page.locator('.email-banner')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Accord parental en attente')).toHaveCount(0)
    await expect(page.getByText('Montre tes révisions à un parent')).toHaveCount(0)

    // Le parent refuse (ce qu'écrit /api/approve-consent) → accès suspendu.
    const uid = await uidCourant(page)
    await ecrireConsentementEmulateur(uid, {
      status: { stringValue: 'refused' },
      parentEmail: { stringValue: 'parent@famille.test' },
      createdAt: { integerValue: String(Date.now()) },
      firstRequestedAt: { integerValue: String(Date.now()) },
    })
    await page.reload()
    await expect(page).toHaveURL(/consent-pending/, { timeout: 15_000 })
    await expect(bulleReviz(page, 'Ton parent n’a pas donné son accord')).toBeAttached()
    await page.goto('/scan')
    await expect(page).toHaveURL(/consent-pending/)
  })

  test('petit Android : la case, l’e-mail facultatif et « Plus tard » se voient sans défiler, clavier fermé', async ({ page }) => {
    // Un élève sur cinq s'arrêtait sur cet écran (25/10) : le clavier ouvert tout seul cachait « Plus tard ».
    await page.setViewportSize({ width: 360, height: 640 })
    await mockApiRoutes(page)
    await page.goto('/inscription')
    await remplirTunnelInscription(page, { birthDate: '2013-04-10', email: uniqueEmail('android') })
    await expect(page.getByLabel('E-mail de ton parent (facultatif)')).toBeVisible()
    await expect(page.getByLabel('E-mail de ton parent (facultatif)')).not.toBeFocused()
    await expect(page.getByText('Un de mes parents est d’accord')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Commencer à réviser' })).toBeInViewport()
    await expect(page.getByRole('button', { name: /Plus tard, je révise d’abord/ })).toBeInViewport()
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/accord-1-etape-parent-360.png` })
    await page.getByRole('button', { name: /Plus tard, je révise d’abord/ }).click()
    await expect(page).not.toHaveURL(/\/inscription/)
  })

  test('petit Android : sans cocher, on reste ; case cochée sans e-mail, l’élève entre et rien ne le relance', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await mockApiRoutes(page)
    await page.goto('/inscription')
    await remplirTunnelInscription(page, { birthDate: '2013-04-10', email: uniqueEmail('case') })
    await page.getByRole('button', { name: 'Commencer à réviser' }).click()
    await expect(page.getByText('Demande à un parent, puis coche la case.')).toBeVisible()
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/accord-2-oubli-360.png` })
    await cocherAccordParent(page)
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/accord-3-coche-360.png` })
    await page.getByRole('button', { name: 'Commencer à réviser' }).click()
    await expect(page).toHaveURL(/onboarding/, { timeout: 15_000 })
    await passerDecouverte(page)
    await fermerAnnonces(page)
    await expect(page.locator('.email-banner')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Montre tes révisions à un parent')).toHaveCount(0)
  })

  test('ancienne demande restée sans réponse, compte en pause : la case le rouvre', async ({ page }) => {
    await mockApiRoutes(page)
    const ilYA11Jours = Date.now() - 11 * 24 * 60 * 60 * 1000
    await compteRapide(page, {
      birthDate: '2013-04-10', aller: null,
      consentement: { status: 'pending', parentEmail: 'parent@famille.test', createdAt: ilYA11Jours, firstRequestedAt: ilYA11Jours },
    })
    await page.goto('/scan')
    await expect(page).toHaveURL(/consent-pending/, { timeout: 15_000 })
    await expect(bulleReviz(page, 'Ton parent n’a pas encore répondu.')).toBeAttached()
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/accord-4-sans-reponse.png` })
    await cocherAccordParent(page)
    await page.getByRole('button', { name: 'Reprendre mes révisions' }).click()
    await expect(page).not.toHaveURL(/consent-pending/, { timeout: 15_000 })
  })

  test('l\'email du parent ne peut pas être celui de l\'élève', async ({ page }) => {
    await mockApiRoutes(page)
    await page.goto('/inscription')
    const email = uniqueEmail('petit')
    await remplirTunnelInscription(page, { birthDate: '2014-06-01', prenom: 'Petit', classe: '6ème', email })

    // Étape parent : saisir son propre email → refus immédiat côté client
    await cocherAccordParent(page)
    await page.getByLabel('E-mail de ton parent').fill(email)
    await page.getByRole('button', { name: 'Commencer à réviser' }).click()
    await expect(page.getByText(/pas le tien/)).toBeVisible()
  })

  test('tunnel abandonné avant l\'étape parent → l\'élève entre quand même, puis le compte se met en pause au bout de 15 jours', async ({ page }) => {
    await mockApiRoutes(page)
    await page.goto('/inscription')
    await remplirTunnelInscription(page, { birthDate: '2014-06-01', prenom: 'Pressé', classe: '6ème', email: uniqueEmail('presse') })

    // L'élève quitte l'étape parent sans rien cocher : depuis le « Plus tard »
    // (16/10), il entre quand même et a 15 jours pour le faire (statut a-fournir).
    await page.goto('/')
    await expect(page).toHaveURL(/onboarding/, { timeout: 15_000 })
    await passerDecouverte(page)
    await expect(page.getByText('Montre tes révisions à un parent')).toBeVisible({ timeout: 15_000 })

    // Le lien du bandeau mène à l'écran parent, encore facultatif à ce stade.
    await fermerAnnonces(page)
    await page.getByRole('link', { name: 'Le faire' }).click()
    await expect(page).toHaveURL(/consent-pending/)
    await expect(bulleReviz(page, 'Ton compte est prêt.')).toBeAttached()
    await page.getByRole('button', { name: /Plus tard/ }).click()
    await expect(page).not.toHaveURL(/consent-pending/, { timeout: 15_000 })

    // 15 jours passés sans accord (on vieillit le doc pending) → compte en pause,
    // l'écran parent devient obligatoire.
    const uid = await uidCourant(page)
    const ilYA16Jours = Date.now() - 16 * 24 * 60 * 60 * 1000
    await ecrireConsentementEmulateur(uid, {
      status: { stringValue: 'pending' },
      createdAt: { integerValue: String(ilYA16Jours) },
    })
    await page.reload()
    await expect(page).toHaveURL(/consent-pending/, { timeout: 15_000 })
    await expect(bulleReviz(page, 'Ton compte est en pause.')).toBeAttached()
    await page.goto('/scan')
    await expect(page).toHaveURL(/consent-pending/)

    // Un parent est d'accord : il coche, l'accès reprend tout de suite.
    if (CAPTURES) await page.screenshot({ path: `${CAPTURES}/accord-5-en-pause.png` })
    await cocherAccordParent(page)
    await page.getByRole('button', { name: 'Reprendre mes révisions' }).click()
    await expect(page).not.toHaveURL(/consent-pending/, { timeout: 15_000 })
    await expect(page.getByText('Montre tes révisions à un parent')).toHaveCount(0)
  })

  test('compte rapide de 12 ans, parent prévenu : l\'app est ouverte, accord en attente à l\'accueil', async ({ page }) => {
    await mockApiRoutes(page)
    // Valeur par défaut de compteRapide pour un mineur : parent déjà prévenu, il décide.
    await compteRapide(page, { prenom: 'Petit', birthDate: '2014-06-01', classe: '6ème' })
    await expect(page.getByText('Accord parental en attente')).toBeVisible({ timeout: 15_000 })
  })

  test('parent qui a refusé : accès suspendu, sans case à cocher ; une demande renvoyée ne rouvre rien, son oui si', async ({ page }) => {
    await mockApiRoutes(page)
    const { uid } = await compteRapide(page, {
      prenom: 'Refusé', birthDate: '2014-06-01', classe: '6ème',
      consentement: { status: 'refused', parentEmail: 'parent@famille.test', createdAt: Date.now(), firstRequestedAt: Date.now(), refusedAt: Date.now() },
    })
    await expect(page).toHaveURL(/consent-pending/, { timeout: 15_000 })
    await expect(bulleReviz(page, 'Ton parent n’a pas donné son accord')).toBeAttached()
    await expect(page.getByRole('checkbox')).toHaveCount(0)

    await page.getByRole('button', { name: 'Renvoyer la demande' }).click()
    await expect(page.getByRole('button', { name: 'Il a accepté : vérifier' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Commencer à réviser' })).toHaveCount(0)
    await page.goto('/scan')
    await expect(page).toHaveURL(/consent-pending/, { timeout: 15_000 })

    await ecrireConsentementEmulateur(uid, { status: { stringValue: 'approved' }, refusedAt: { integerValue: String(Date.now()) } })
    // L'état gardé sur l'appareil montre d'abord l'écran de pause ; la relecture le rouvre, vers l'accueil.
    await page.goto('/scan')
    await expect(page).not.toHaveURL(/consent-pending/, { timeout: 15_000 })
    await page.goto('/scan')
    await expect(page).toHaveURL(/\/scan/)
    await expect(page.getByText('Ton parent n’a pas donné son accord')).toHaveCount(0)
  })
})

// Limite d'exercices du jour et essai Réviz+ (08/11) : un compte gratuit qui a déjà fait
// 3 séances aujourd'hui. La première fois, Réviz+ est offert 7 jours (cadeau) et la séance
// s'ouvre ; si l'essai est déjà pris, la limite propose Réviz+ et « Demander à un parent ».
import { test, expect } from '@playwright/test'
import { mockApiRoutes, mockProgramme, compteRapide, ouvrirChapitreDuProgramme, sansDebordement } from './helpers'

const TELEPHONE = { width: 390, height: 844 }

/** Trois séances d'exercices commencées il y a quelques minutes, sur cet appareil. */
async function troisSeancesAujourdhui(page, uid) {
  await page.evaluate(uid => {
    const cle = `reviz-revisions-${uid}`
    const avant = JSON.parse(localStorage.getItem(cle) || '[]')
    const t = Date.now() - 5 * 60 * 1000
    const seances = [0, 1, 2].map(i => ({ id: String(t + i), type: 'exercices', lessonId: 'prog-3eme-maths-theoreme-de-thales', revisedAt: t + i, source: 'programme' }))
    localStorage.setItem(cle, JSON.stringify([...seances, ...avant]))
  }, uid)
}

async function versLaFiche(page, profil) {
  await page.setViewportSize(TELEPHONE)
  await mockApiRoutes(page)
  await mockProgramme(page)
  const compte = await compteRapide(page, { birthDate: '2013-03-01', profil, aller: '/programme' })
  await ouvrirChapitreDuProgramme(page)
  await troisSeancesAujourdhui(page, compte.uid)
  return compte
}

test.describe('Limite d\'exercices et essai Réviz+', () => {
  test('la première limite offre Réviz+ 7 jours, puis la séance continue', async ({ page }) => {
    const appels = []
    await versLaFiche(page, {})
    await page.route('**/api/track?op=essai-plus', route => {
      appels.push(route.request().postDataJSON())
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ fin: Date.now() + 7 * 864e5, nouveau: true }) })
    })
    await page.goto('/exercices?graine=42')
    const cadeau = page.getByRole('dialog', { name: 'Réviz+ offert 7 jours' })
    await expect(cadeau).toBeVisible()
    await expect(cadeau).toContainText('Exercices illimités')
    await expect(cadeau).not.toContainText('€')
    expect(appels).toHaveLength(1)
    await sansDebordement(page, 'cadeau')
    await page.screenshot({ path: test.info().outputPath('01-cadeau-essai.png'), animations: 'disabled' })
    await cadeau.getByRole('button', { name: 'Continuer ma séance' }).click()
    await expect(cadeau).toHaveCount(0)
    await expect(page.getByText(/· 1 sur 10$/)).toBeVisible()
  })

  test('essai déjà pris : la limite propose Réviz+ et la demande à un parent', async ({ page }) => {
    const passe = Date.now() - 10 * 864e5
    await versLaFiche(page, { essaiPlus: { debut: passe, fin: passe + 7 * 864e5 } })
    let demande = null
    await page.route('**/api/track?op=demande-plus', route => {
      demande = route.request().postDataJSON()
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) })
    })
    // Le lien que l'élève envoie lui-même par message (17/11).
    let liens = 0
    await page.route('**/api/track?op=lien-plus', route => {
      liens += 1
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ lien: 'https://app.revizapp.fr/api/abonnement?op=offrir&u=eleve&e=1&t=x' }) })
    })
    await page.goto('/exercices?graine=42')
    const limite = page.getByRole('dialog', { name: 'Limite atteinte' })
    await expect(limite).toBeVisible()
    await expect(limite).toContainText('Tu as fait tes 3 séances d’exercices du jour')
    await expect(limite.getByRole('button', { name: 'Exercices illimités avec Réviz+' })).toBeVisible()
    await sansDebordement(page, 'limite')
    await page.screenshot({ path: test.info().outputPath('02-limite.png'), animations: 'disabled' })
    // Compte à rebours jusqu'au retour des séances (11/11).
    await expect(limite).toContainText(/Elles reviennent dans \d+\s?h|Elles reviennent dans \d+\s?min/)
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/05-limite-390.png`, animations: 'disabled' })
    // L'offre reprend ce qui a bloqué, et l'annuel ramené à la semaine.
    await limite.getByRole('button', { name: 'Exercices illimités avec Réviz+' }).click()
    const offreRevizPlus = page.getByRole('dialog', { name: 'Réviz+' })
    await expect(offreRevizPlus.getByRole('heading', { name: 'Continue tes exercices' })).toBeVisible()
    await expect(offreRevizPlus).toContainText(/soit 0,\d\d\s€ par semaine/)
    await sansDebordement(page, 'offre')
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/06-offre-390.png`, animations: 'disabled' })
    // Dans l'offre, la demande au parent est un vrai bouton.
    const demander = offreRevizPlus.getByRole('button', { name: 'Demander à un parent de me l’offrir' })
    await demander.scrollIntoViewIfNeeded()
    await expect(demander).toHaveClass(/rpo-btn--second/)
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/07-offre-bouton-parent-390.png`, animations: 'disabled' })
    await page.goto('/exercices?graine=42')
    await expect(limite).toBeVisible()

    await limite.getByRole('button', { name: 'Demander à un parent de me l’offrir' }).click()
    const champ = limite.getByLabel('L’adresse e-mail d’un parent')
    await expect(champ).toHaveValue('parent@famille.test') // l'adresse donnée pour l'accord
    // D'abord par message (partage du téléphone, ou copie sur ordinateur), l'e-mail en dessous.
    await expect(limite.getByRole('button', { name: /Lui envoyer par message|Copier le message à lui envoyer/ })).toBeVisible()
    await expect.poll(() => liens).toBe(1)
    await sansDebordement(page, 'demande au parent')
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/08-demande-parent-390.png`, animations: 'disabled' })
    await page.screenshot({ path: test.info().outputPath('03-demande-parent.png'), animations: 'disabled' })
    await limite.getByRole('button', { name: 'Envoyer la demande' }).click()
    await expect(limite.getByRole('status')).toContainText('Ton parent a reçu un e-mail')
    expect(demande.email).toBe('parent@famille.test')
    await page.screenshot({ path: test.info().outputPath('04-demande-envoyee.png'), animations: 'disabled' })

    // L'offre détaillée liste la nouvelle limite.
    await limite.getByRole('button', { name: 'Exercices illimités avec Réviz+' }).click()
    const offre = page.getByRole('dialog', { name: 'Réviz+' })
    await expect(offre.getByRole('row', { name: /Séances d’exercices 3 par jour Illimitées/ })).toBeVisible()
    await page.screenshot({ path: test.info().outputPath('05-offre.png'), fullPage: true, animations: 'disabled' })
  })

  // 12/12 (A2-01) : le bouton plein ouvre la caisse du mensuel en un geste, le prix écrit dessus ;
  // le Pass brevet et l'annuel restent dans « Autres formules ».
  test('fin de l’essai : un écran sur l’accueil, une fois, le prix sur le bouton, puis les autres formules', async ({ page }) => {
    await page.setViewportSize(TELEPHONE)
    await mockApiRoutes(page)
    await mockProgramme(page)
    let caisses = 0
    await page.route('**/api/create-checkout', route => { caisses += 1; return route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) })
    // Essai ouvert il y a 15 jours, fini depuis 8 jours (l'offre de 48 h est passée).
    const debut = Date.now() - 15 * 864e5
    await compteRapide(page, { prenom: 'Ethan', birthDate: '2011-03-01', profil: { essaiPlus: { debut, fin: debut + 7 * 864e5 } } })
    const fin = page.getByRole('dialog', { name: 'Fin de Réviz+ offert' })
    await expect(fin.getByRole('heading', { name: 'Ta semaine de Réviz+ est finie' })).toBeVisible()
    await expect(fin).toContainText('3 séances d’exercices')
    // Essai fini depuis 8 jours : plus d'offre de 48 h, le mensuel au prix normal.
    const garder = fin.getByRole('button', { name: /^Garder\sRéviz\+\s·\s6,99\s€\spar\smois$/ })
    await expect(garder).toBeVisible()
    await expect(fin).toContainText('Sans engagement, résiliable à tout moment.')
    await expect(fin.getByRole('button', { name: 'Demander à un parent de me l’offrir' })).toHaveClass(/rpo-btn--second/)
    await sansDebordement(page, 'fin d’essai')
    // Le libellé tient dans le bouton (deux lignes au plus), sans dépasser de l'écran.
    const b = await garder.boundingBox()
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(390)
    expect(await garder.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.waitForTimeout(2500) // la bulle de Réviz s'écrit lettre à lettre
    if (process.env.CAPTURES_DIR) await page.screenshot({ path: `${process.env.CAPTURES_DIR}/01-fin-essai-390.png`, animations: 'disabled' })
    await fin.getByRole('button', { name: 'Autres formules' }).click()
    const offre = page.getByRole('dialog', { name: 'Réviz+' })
    await expect(offre.getByRole('heading', { name: 'Garde Réviz+' })).toBeVisible()
    await expect(offre).toContainText(/Pour Ethan · Brevet dans \d+ jours/i)
    await expect(offre.getByText('Sans publicité', { exact: true })).toBeVisible()
    // Sur téléphone, la feuille défile jusqu'au bouton de paiement (sinon il est hors de l'écran).
    const payer = offre.getByRole('button', { name: 'Passer à Réviz+' })
    await payer.scrollIntoViewIfNeeded()
    // La feuille monte en glissant : on attend la fin du mouvement avant de mesurer.
    await expect.poll(async () => { const boite = await payer.boundingBox(); return boite.y + boite.height }).toBeLessThanOrEqual(844)
    await sansDebordement(page, 'offre fin d’essai')
    if (process.env.CAPTURES_DIR) {
      await page.screenshot({ path: `${process.env.CAPTURES_DIR}/02-offre-haut-390.png`, animations: 'disabled' })
      // La feuille défile seule : on ouvre l'encart et on descend en bas de la feuille.
      await offre.evaluate(f => { const d = f.querySelector('details'); d.open = true; d.scrollIntoView({ block: 'end' }) })
      await page.screenshot({ path: `${process.env.CAPTURES_DIR}/03-offre-bas-390.png`, animations: 'disabled' })
    }
    expect(caisses).toBe(0)
    // Une seule fois : au retour sur l'accueil, plus d'écran de fin.
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(fin).toHaveCount(0)
  })

  test('essai fini depuis 2 h : « 2,99 € le 1er mois » sur le bouton, la caisse s’ouvre d’un toucher', async ({ page }) => {
    await page.setViewportSize(TELEPHONE)
    await mockApiRoutes(page)
    await mockProgramme(page)
    const demandes = []
    await page.route('**/api/create-checkout', route => {
      demandes.push(route.request().postDataJSON())
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ url: '/upgrade-success?formule=mensuel&prix=2%2C99%20%E2%82%AC&lieu=fin_essai' }) })
    })
    const finEssai = Date.now() - 2 * 3_600_000
    await compteRapide(page, { prenom: 'Ethan', birthDate: '2011-03-01', profil: { essaiPlus: { debut: finEssai - 7 * 864e5, fin: finEssai } } })
    const fin = page.getByRole('dialog', { name: 'Fin de Réviz+ offert' })
    await expect(fin.getByRole('heading', { name: 'Ta semaine de Réviz+ est finie' })).toBeVisible()
    const garder = fin.getByRole('button', { name: /^Garder\sRéviz\+\s·\s2,99\s€\sle\s1er\smois$/ })
    await expect(garder).toBeVisible()
    await expect(fin).toContainText('Puis 6,99 € par mois, sans engagement, résiliable à tout moment.')
    await sansDebordement(page, 'fin d’essai, offre de 48 h')
    const b = await garder.boundingBox()
    expect(b.x + b.width).toBeLessThanOrEqual(390)
    expect(await garder.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
    await page.screenshot({ path: test.info().outputPath('fin-essai-offre-48h.png'), animations: 'disabled' })
    await garder.click()
    await expect(page).toHaveURL(/\/upgrade-success\?formule=mensuel.*lieu=fin_essai/)
    // Un toucher, une caisse : le mensuel, et le lieu pour la mesure (la remise est décidée par le serveur).
    expect(demandes).toHaveLength(1)
    expect(demandes[0]).toMatchObject({ formule: 'mensuel', lieu: 'fin_essai' })
    expect(demandes[0].remise).toBeUndefined()
  })

  // 12/12 : la veille prévient seulement (l'offre du 1er mois réduit ne commence qu'à la fin) :
  // l'heure réelle de la fin, « aujourd’hui » ou « demain » selon le jour à Paris, puis « Compris ».
  test('la veille de la fin : prévient une fois, l’heure de la fin, aucun chemin de paiement', async ({ page }) => {
    await page.setViewportSize(TELEPHONE)
    await mockApiRoutes(page)
    await mockProgramme(page)
    let caisses = 0
    await page.route('**/api/create-checkout', route => { caisses += 1; return route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }) })
    const finEssai = Date.now() + 12 * 3_600_000
    const jourAParis = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(t)
    const heureAParis = t => Number(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).format(t).replace(/\D/g, ''))
    // Fin avant 5 h vue l'après-midi ou le soir : « cette nuit », pas « demain ».
    const quand = jourAParis(finEssai) === jourAParis(Date.now()) ? 'aujourd’hui'
      : heureAParis(finEssai) < 5 && heureAParis(Date.now()) >= 12 ? 'cette nuit' : 'demain'
    await compteRapide(page, { prenom: 'Ethan', birthDate: '2011-03-01', profil: { essaiPlus: { debut: finEssai - 7 * 864e5, fin: finEssai } } })
    const veille = page.getByRole('dialog', { name: 'Dernier jour de Réviz+ offert' })
    await expect(veille.getByRole('heading', { name: new RegExp(`^Ton essai se termine ${quand} à\\s(minuit|\\d{1,2}\\sh(\\s\\d{2})?)$`) })).toBeVisible()
    await expect(veille).toContainText('Ensuite, la version gratuite reprend ses limites')
    await expect(veille).not.toContainText('€')
    await expect(veille.getByRole('button', { name: /Garder|Demander à un parent|formules/ })).toHaveCount(0)
    await sansDebordement(page, 'veille de la fin d’essai')
    await page.screenshot({ path: test.info().outputPath('veille-fin-essai.png'), animations: 'disabled' })
    await veille.getByRole('button', { name: 'Compris', exact: true }).click()
    await expect(veille).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Réviz+' })).toHaveCount(0)
    expect(caisses).toBe(0)
    // Une seule fois par appareil.
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await expect(veille).toHaveCount(0)
  })
})

test.describe('Retour de Stripe sans payer', () => {
  test('réessayer ou envoyer le lien à un parent, rien ne part tout seul', async ({ page }) => {
    const demandes = []
    await page.setViewportSize(TELEPHONE)
    await mockApiRoutes(page)
    await mockProgramme(page)
    await page.route('**/api/track?op=lien-plus', route => {
      demandes.push(route.request().url())
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ lien: 'https://app.revizapp.fr/api/abonnement?op=offrir&u=x' }) })
    })
    await compteRapide(page, { birthDate: '2013-03-01', profil: {}, aller: '/programme' })
    await page.goto('/scan?revizplus=annule')
    const fenetre = page.getByRole('dialog', { name: 'Paiement pas terminé' })
    await expect(fenetre).toBeVisible()
    await expect(fenetre).toContainText('Rien n’a été prélevé.')
    await expect(page).toHaveURL(/\/scan$/)
    expect(demandes).toHaveLength(0)
    await expect(fenetre).toContainText('Rien n’a été prélevé.', { timeout: 5000 })
    await page.waitForTimeout(3500)
    await sansDebordement(page, 'paiement pas terminé')
    await page.screenshot({ path: test.info().outputPath('paiement-pas-termine.png'), animations: 'disabled' })
    await fenetre.getByRole('button', { name: 'Réessayer' }).click()
    await expect(page.getByRole('dialog', { name: 'Réviz+' })).toContainText('On réessaie')
  })
})

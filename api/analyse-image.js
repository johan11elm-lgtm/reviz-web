import { buildSystemPrompt, LESSON_IMAGE_INSTRUCTION, MODEL_PHOTO, MODEL_RELECTURE } from './_systemPrompt.js'
import { getDb, getAuthAdmin } from './_firebaseAdmin.js'
import { limiteSansEmail } from './_compteVerifie.js'
import { consumeQuota, refundQuota, consumeAjout, refundAjout, FREE_LIMIT } from './_quota.js'
import { LANCEMENT_SCAN_LIMIT } from './_lancement.js'
import { revizPlusOffertServeur } from './_offert.js'
import { marquerLimite } from './_limiteParent.js'
import { PAGES_GRATUIT, PAGES_PLUS, MAX_PAGES_BASE64, AJOUTS_GRATUITS_SEMAINE, consignePages, consigneComplement, contexteLecon } from '../src/utils/pagesScan.js'

// Runtime Node (pas edge) : nécessaire pour firebase-admin (quota + auth).
export const config = { maxDuration: 120 }
const ANTHROPIC_TIMEOUT_MS = 100000

const REFUS = /"error"\s*:\s*"(NON_SCOLAIRE|ILLISIBLE)"/

// Texte de la réponse : le premier bloc texte (avec la réflexion activée, le premier bloc
// est un bloc « thinking »).
const texteDe = data => data?.content?.find(b => b.type === 'text' || b.type == null)?.text ?? ''

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']

// Plafond du base64 reçu, toutes pages réunies (MAX_PAGES_BASE64, ~3,1 Mo binaire).
// Le client réduit déjà chaque page (downscaleImage.js, réglage selon le nombre de
// pages), donc ce garde ne rejette jamais une leçon d'élève normale. Il n'intercepte
// que le cas rare où la réduction a échoué ou un client modifié, et évite un 413
// opaque de Vercel (cap ~4,5 Mo du body) en renvoyant une erreur propre.

/**
 * Les pages de la requête : `images: [{ data, mediaType }]` (leçon en plusieurs pages),
 * ou l'ancien format à une image `{ imageData, mediaType }` (apps iOS déjà installées).
 * @returns {{ data: string, mediaType: string }[] | null} null si la forme est invalide
 */
function pagesDe(body) {
  if (body?.images !== undefined) {
    if (!Array.isArray(body.images) || !body.images.length) return null
    if (!body.images.every(i => i && typeof i.data === 'string' && i.data && typeof i.mediaType === 'string')) return null
    return body.images.map(i => ({ data: i.data, mediaType: i.mediaType }))
  }
  if (typeof body?.imageData !== 'string' || !body.imageData || !body.mediaType) return null
  return [{ data: body.imageData, mediaType: body.mediaType }]
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed')

  const { idToken, level } = req.body ?? {}
  const pages = pagesDe(req.body)
  // Pages ajoutées à une leçon déjà créée : `complement: { pages, contexte }`, où `pages`
  // est le nombre de pages que la leçon a déjà. Pas de scan consommé (voir plus bas).
  const complement = req.body?.complement && typeof req.body.complement === 'object' ? req.body.complement : null
  const deja = complement ? Math.max(1, Number.isInteger(complement.pages) ? complement.pages : 1) : 0

  if (!pages) return res.status(400).send('Missing image data')
  if (!level?.cycle) return res.status(400).send('MISSING_LEVEL')
  if (pages.some(p => !ALLOWED_TYPES.includes(p.mediaType))) return res.status(400).send('INVALID_MEDIA_TYPE')
  if (pages.length + deja > PAGES_PLUS) return res.status(400).send('TOO_MANY_PAGES')
  if (pages.reduce((n, p) => n + p.data.length, 0) > MAX_PAGES_BASE64) return res.status(413).send('IMAGE_TOO_LARGE')
  if (!idToken) return res.status(401).send('Unauthorized')

  // 1. Authentification
  let decoded
  try {
    decoded = await getAuthAdmin().verifyIdToken(idToken)
  } catch {
    return res.status(401).send('Unauthorized')
  }
  const uid = decoded.uid
  // Comptes anonymes (invités de la Battle) : créés à volonté sans e-mail,
  // chacun aurait son scan d'essai → appels IA gratuits illimités.
  if (decoded.firebase?.sign_in_provider === 'anonymous') return res.status(401).send('Unauthorized')

  // Email pas encore confirmé : plus de limite à part depuis le 22/12 (cf. _compteVerifie.js).
  // Si elle revient : un scan d'essai, ensuite EMAIL_NOT_VERIFIED (_quota.js, SCANS_SANS_EMAIL).
  const sansEmail = limiteSansEmail(decoded)

  // 2. Quota serveur (source de vérité)
  const db = getDb()
  let isPremium = false
  let profil = null
  try {
    const snap = await db.collection('users').doc(uid).get()
    profil = snap.exists ? snap.data() : null
    isPremium = profil?.plan === 'premium'
  } catch { /* quota free par prudence */ }

  // Au-delà de PAGES_GRATUIT pages, la leçon demande Réviz+ (abonné, essai ou offert).
  // L'écran ne propose pas d'en ajouter plus : ce refus ne touche qu'un client modifié.
  const offert = await revizPlusOffertServeur(profil)
  if (pages.length + deja > PAGES_GRATUIT && !isPremium && !offert) return res.status(403).send('TOO_MANY_PAGES')

  let consumed = false
  let ajoutCompte = false
  // Rembourse ce que l'appel a consommé (scan, ou ajout de pages) quand l'élève n'y est pour rien.
  const rembourser = async () => {
    if (consumed) await refundQuota({ db, uid, sansEmail }).catch(() => {})
    if (ajoutCompte) await refundAjout({ db, uid }).catch(() => {})
  }
  if (complement) {
    // Quand la confirmation est exigée, le scan d'essai sans e-mail ne se prolonge pas.
    if (sansEmail) return res.status(403).send('EMAIL_NOT_VERIFIED')
    if (!isPremium) {
      const a = await consumeAjout({ db, uid, limit: AJOUTS_GRATUITS_SEMAINE * (offert ? 3 : 1) })
      if (!a.allowed) return res.status(429).send('RATE_LIMIT')
      ajoutCompte = true
    }
  } else if (!isPremium || sansEmail) {
    const q = await consumeQuota({ db, uid, limit: offert ? LANCEMENT_SCAN_LIMIT : FREE_LIMIT, sansEmail })
    if (!q.allowed && q.sansEmail) return res.status(403).send('EMAIL_NOT_VERIFIED')
    if (!q.allowed) {
      // Le parent en sera prévenu par le cron du soir (api/_limiteParent.js).
      if (!isPremium && !offert) await marquerLimite({ db, uid, type: 'scan' })
      return res.status(429).send('RATE_LIMIT')
    }
    consumed = true
  }

  // 3. Appel Anthropic vision (non-streaming). Un délai commun aux deux lectures : abandon
  // avant la fin de la fonction (maxDuration) et avant le client (ANALYSE_TIMEOUT_MS),
  // le scan est alors remboursé et l'élève voit TIMEOUT.
  const echeance = Date.now() + ANTHROPIC_TIMEOUT_MS
  const lire = model => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(Math.max(1000, echeance - Date.now())),
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 12000, // la courte réflexion du modèle compte dedans
      // Effort bas : la consigne est fixe, il s'agit surtout de lire la photo.
      output_config: { effort: 'low' },
      stream: false,
      system: buildSystemPrompt(level),
      messages: [
        {
          role: 'user',
          content: [
            ...pages.map(p => ({ type: 'image', source: { type: 'base64', media_type: p.mediaType, data: p.data } })),
            { type: 'text', text: complement ? consigneComplement(pages.length, contexteLecon(complement.contexte)) : pages.length > 1 ? consignePages(pages.length) : LESSON_IMAGE_INSTRUCTION },
          ],
        },
      ],
    }),
  })

  let anthropicResp
  try {
    anthropicResp = await lire(MODEL_PHOTO)
  } catch (err) {
    await rembourser()
    if (err?.name === 'TimeoutError') return res.status(504).send('TIMEOUT')
    return res.status(502).send('NETWORK_ERROR')
  }

  if (!anthropicResp.ok) {
    await rembourser()
    if (anthropicResp.status === 401 || anthropicResp.status === 403) return res.status(502).send('INVALID_API_KEY')
    if (anthropicResp.status === 429) return res.status(429).send('RATE_LIMIT')
    return res.status(502).send(`API_ERROR_${anthropicResp.status}`)
  }

  let text_content = texteDe(await anthropicResp.json())

  // Refus de la première lecture : la moitié des refus étaient de vraies leçons mal lues
  // (écriture manuscrite surtout). Seconde lecture par MODEL_RELECTURE ; si elle échoue
  // ou refuse aussi, l'élève reçoit le premier refus, comme avant.
  if (REFUS.test(text_content)) {
    const premier = text_content.match(REFUS)[1]
    let issue = 'echec'
    try {
      const r = await lire(MODEL_RELECTURE)
      if (r.ok) {
        const data = await r.json()
        const relu = data.stop_reason === 'refusal' ? '' : texteDe(data)
        if (relu && !REFUS.test(relu)) { text_content = relu; issue = 'lecon' } else if (relu) issue = 'refus'
      }
    } catch { /* délai dépassé ou réseau : on garde le premier refus */ }
    // Journal Vercel : codes seulement, jamais rien de la photo.
    console.info('scan relecture', JSON.stringify({ premier, issue, pages: pages.length, ajout: !!complement }))
  }

  // Refus (contenu non scolaire, ou photo d'une leçon trop difficile à lire) ou réponse vide : on ne facture pas un scan à l'élève.
  if (!text_content || REFUS.test(text_content)) await rembourser()

  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  return res.status(200).send(text_content)
}

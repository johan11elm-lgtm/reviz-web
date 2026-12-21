import { buildSystemPrompt, buildLessonUserMessage, MODEL } from './_systemPrompt.js'
import { getDb, getAuthAdmin } from './_firebaseAdmin.js'
import { limiteSansEmail } from './_compteVerifie.js'
import { consumeQuota, refundQuota, FREE_LIMIT } from './_quota.js'
import { LANCEMENT_SCAN_LIMIT } from './_lancement.js'
import { revizPlusOffertServeur } from './_offert.js'
import { marquerLimite } from './_limiteParent.js'

// Runtime Node (pas edge) : nécessaire pour firebase-admin (quota + auth).
// maxDuration élargi pour laisser le temps à la génération IA.
export const config = { maxDuration: 120 }
const ANTHROPIC_TIMEOUT_MS = 100000

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed')

  const { text, idToken, level } = req.body ?? {}

  if (typeof text !== 'string' || text.trim().length === 0) return res.status(400).send('Missing text')
  if (text.length > 15000) return res.status(400).send('TEXT_TOO_LONG')
  if (!level?.cycle) return res.status(400).send('MISSING_LEVEL')
  if (!idToken) return res.status(401).send('Unauthorized')

  // 1. Authentification (vérification réelle de la signature du token Firebase)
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

  // 2. Quota serveur = SOURCE DE VÉRITÉ (le localStorage client n'est qu'un affichage).
  const db = getDb()
  let isPremium = false
  let profil = null
  try {
    const snap = await db.collection('users').doc(uid).get()
    profil = snap.exists ? snap.data() : null
    isPremium = profil?.plan === 'premium'
  } catch { /* en cas d'échec de lecture, on applique le quota free par prudence */ }

  let consumed = false
  if (!isPremium || sansEmail) {
    const offert = await revizPlusOffertServeur(profil)
    const q = await consumeQuota({ db, uid, limit: offert ? LANCEMENT_SCAN_LIMIT : FREE_LIMIT, sansEmail })
    if (!q.allowed && q.sansEmail) return res.status(403).send('EMAIL_NOT_VERIFIED')
    if (!q.allowed) {
      // Le parent en sera prévenu par le cron du soir (api/_limiteParent.js).
      if (!isPremium && !offert) await marquerLimite({ db, uid, type: 'scan' })
      return res.status(429).send('RATE_LIMIT')
    }
    consumed = true
  }

  // 3. Appel Anthropic (non-streaming pour fiabilité)
  let anthropicResp
  try {
    anthropicResp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      // Abandon avant la fin de la fonction (maxDuration) et avant le client
      // (ANALYSE_TIMEOUT_MS) : le scan est remboursé et l'élève voit TIMEOUT.
      signal: AbortSignal.timeout(ANTHROPIC_TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        // 8192 volontaire : max_tokens ne facture que ce qui est généré (aucun
        // gain à le baisser) et une sortie tronquée = JSON invalide = scan
        // consommé pour rien. Pas de prompt caching : le minimum cachable de
        // claude-haiku-4-5 est 4096 tokens, notre system prompt (~1,5k tokens)
        // est en dessous — cache_control serait un no-op silencieux.
        max_tokens: 8192,
        stream: false,
        system: buildSystemPrompt(level),
        messages: [{ role: 'user', content: buildLessonUserMessage(text) }],
      }),
    })
  } catch (err) {
    if (consumed) await refundQuota({ db, uid, sansEmail }).catch(() => {})
    if (err?.name === 'TimeoutError') return res.status(504).send('TIMEOUT')
    return res.status(502).send('NETWORK_ERROR')
  }

  if (!anthropicResp.ok) {
    if (consumed) await refundQuota({ db, uid, sansEmail }).catch(() => {})
    if (anthropicResp.status === 401 || anthropicResp.status === 403) return res.status(502).send('INVALID_API_KEY')
    if (anthropicResp.status === 429) return res.status(429).send('RATE_LIMIT')
    return res.status(502).send(`API_ERROR_${anthropicResp.status}`)
  }

  const result = await anthropicResp.json()
  const text_content = result.content?.[0]?.text ?? ''

  // Refus de sûreté (contenu non scolaire) : on ne facture pas un scan à l'élève.
  if (consumed && /"error"\s*:\s*"(NON_SCOLAIRE|ILLISIBLE)"/.test(text_content)) {
    await refundQuota({ db, uid, sansEmail }).catch(() => {})
  }

  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  return res.status(200).send(text_content)
}

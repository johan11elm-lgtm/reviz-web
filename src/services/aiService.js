// -------------------------------------------------------
// Réviz — Service IA (Anthropic Claude)
// En dev local (VITE_ANTHROPIC_API_KEY présente) : appel direct.
// En production (Vercel) : appel via le proxy /api/analyse.
// -------------------------------------------------------

import { auth } from './firebaseConfig.js'
import { apiFetch } from './apiClient.js'
import { MODEL, BRANCH_COLORS, BRANCH_POSITIONS, buildSystemPrompt, buildLessonUserMessage } from '../utils/aiPrompts.js'
import { downscaleDataUrl } from '../utils/downscaleImage.js'
import { MAX_PAGES_BASE64, reglagePages, consignePages, consigneComplement, contexteDe, fusionnerLecon, pagesDeLecon } from '../utils/pagesScan.js'
import { parseLessonJson } from '../utils/lessonSchema.js'
import { exigerAccordIA } from '../utils/accordIA.js'

const API_URL   = 'https://api.anthropic.com/v1/messages'

// Délai d'abandon d'une analyse. Une leçon complète (flashcards, quiz, résumé
// enrichi, carte mentale) prend souvent plus de 30 s à générer : à 30 s, l'élève
// voyait « trop de temps » alors que le serveur finissait (scan décompté, leçon
// perdue). On attend un peu moins que la durée max de la fonction (api/analyse*.js).
export const ANALYSE_TIMEOUT_MS = 110000
const USE_PROXY = !import.meta.env.VITE_ANTHROPIC_API_KEY ||
                  import.meta.env.VITE_ANTHROPIC_API_KEY.includes('REMPLACER')

async function getIdToken() {
  try { return (await auth.currentUser?.getIdToken()) ?? null } catch { return null }
}

// --- Pré-lancement : démarre l'appel depuis Scan.jsx pour économiser le délai de navigation ---
// Le streaming est activé dès le pré-lancement ; les events sont forwardés
// vers _pendingProgressCb que Analyse.jsx enregistre après la navigation.
let _pending = null
let _pendingProgressCb = null

// Marque la promesse comme « gérée » sans en consommer le rejet : si l'élève
// abandonne la navigation avant /analyse, pas d'unhandledrejection (bruit
// Sentry / overlay dev). popPendingAnalysis() la retourne telle quelle, donc
// l'erreur reste re-jouée chez le consommateur.
function _trackPending(promise) {
  promise.catch(() => {})
  return promise
}

export function startAnalysis(text, level) {
  _pendingProgressCb = null
  _pending = _trackPending(analyseLesson(text, (chars) => _pendingProgressCb?.(chars), level))
}

// Les pages de la leçon en cours d'analyse, gardées en mémoire : le stockage du
// navigateur (5 Mo) ne tient pas dix photos. Elles servent à relancer l'analyse
// depuis la fiche sans rescanner ; après un rechargement, il reste la première.
let _pages = null

/** Les pages de la dernière analyse par photo lancée dans cette session, ou null. */
export function pagesEnCours() {
  return _pages
}

/** Lance l'analyse d'une leçon en une ou plusieurs pages (data URLs, dans l'ordre). */
export function startAnalysisFromImages(pages, level) {
  _pages = [...pages]
  _complement = null
  _pendingProgressCb = null
  _pending = _trackPending(analyseImages(_pages, (chars) => _pendingProgressCb?.(chars), level))
}

// La leçon qu'on complète (entrée de l'historique), tant que l'ajout est en cours.
let _complement = null

/** L'ajout de pages en cours : { id, pages (total après l'ajout), lecon }, ou null. */
export function complementEnCours() {
  return _complement
}

/** Lance l'ajout de pages à une leçon déjà enregistrée (entrée de l'historique). */
export function startComplement(pages, level, lecon) {
  _pages = [...pages]
  _complement = { id: lecon.id, pages: pagesDeLecon(lecon) + pages.length, lecon }
  _pendingProgressCb = null
  _pending = _trackPending(completerLecon(_pages, (chars) => _pendingProgressCb?.(chars), level, lecon))
}

/**
 * Analyse de nouvelles pages et les ajoute à la leçon : renvoie la leçon complétée
 * (cartes et questions d'avant à leur place, les nouvelles à la suite).
 */
export async function completerLecon(pages, onProgress, level, lecon) {
  const complement = { pages: pagesDeLecon(lecon), contexte: contexteDe(lecon.aiData) }
  return fusionnerLecon(lecon.aiData, await analyseImages(pages, onProgress, level, complement))
}

export function startAnalysisFromImage(imageDataUrl, level) {
  startAnalysisFromImages([imageDataUrl], level)
}

export function popPendingAnalysis(onProgress) {
  const p = _pending
  _pending = null
  _pendingProgressCb = onProgress   // enregistrement tardif du setter React
  return p                          // null si pas de pré-lancement
}

// -------------------------------------------------------
// Helpers partagés (streaming + parsing)
// -------------------------------------------------------
async function _readStream(response, onProgress) {
  let raw
  if (typeof onProgress === 'function') {
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let accumulated = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = decoder.decode(value, { stream: true })
      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data: ')) continue
        const payload = line.slice(6).trim()
        if (!payload || payload === '[DONE]') continue
        try {
          const event = JSON.parse(payload)
          if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
            accumulated += event.delta.text
            onProgress(accumulated.length)
          }
        } catch { /* ignore SSE malformés */ }
      }
    }
    raw = accumulated
  } else {
    const result = await response.json()
    raw = result.content?.[0]?.text
  }
  if (!raw) throw new Error('EMPTY_RESPONSE')
  return _parseResult(raw)
}

export function _parseResult(raw) {
  return parseLessonJson(raw)
}

// -------------------------------------------------------
// Appel via proxy Vercel (production)
// -------------------------------------------------------
async function _callProxy(endpoint, payload, onProgress) {
  // Rien ne part chez Anthropic sans l'accord de l'élève (app iOS, règle 5.1.2(i)).
  await exigerAccordIA()
  let idToken = null
  try { idToken = await getIdToken() } catch { /* non bloquant */ }

  // Progression monotone : le ticker simulé et la valeur réelle de fin se
  // mélangent — sans garde, la barre peut régresser (ex. 80 % → 60 %).
  if (typeof onProgress === 'function') {
    const raw = onProgress
    let max = 0
    onProgress = (v) => { if (v > max) { max = v; raw(v) } }
  }

  // Simule la progression pendant l'attente (mode non-streaming) : vite au
  // début, puis de plus en plus lentement sans jamais atteindre la fin
  // (l'analyse peut durer plus d'une minute, la barre ne doit pas se figer).
  let ticker = null
  if (onProgress) {
    let simule = 0
    ticker = setInterval(() => {
      simule += Math.max(6, (2850 - simule) * 0.06)
      onProgress(Math.min(2850, Math.round(simule)))
    }, 800)
  }

  let response
  const controller = new AbortController()
  const fetchTimeout = setTimeout(() => controller.abort(), ANALYSE_TIMEOUT_MS)
  try {
    response = await apiFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, idToken }),
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(fetchTimeout)
    if (ticker) clearInterval(ticker)
    throw new Error(err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR')
  }
  clearTimeout(fetchTimeout)

  if (!response.ok) {
    if (ticker) clearInterval(ticker)
    const body = await response.text().catch(() => '')
    if (response.status === 401) throw new Error('UNAUTHORIZED')
    if (body === 'EMAIL_NOT_VERIFIED') throw new Error('EMAIL_NOT_VERIFIED')
    if (response.status === 413 || body === 'IMAGE_TOO_LARGE') throw new Error('IMAGE_TOO_LARGE')
    if (response.status === 429 || body === 'RATE_LIMIT') throw new Error('RATE_LIMIT')
    if (body === 'INVALID_API_KEY') throw new Error('INVALID_API_KEY')
    // Un code (MAJUSCULES_SOULIGNÉES) renvoyé par notre API, sinon le statut
    // HTTP : une page d'erreur Vercel (504…) ne doit pas devenir le « code ».
    throw new Error(/^[A-Z][A-Z0-9_]{2,40}$/.test(body) ? body : `API_ERROR_${response.status}`)
  }

  // Le proxy retourne le texte brut (non-streaming)
  const raw = await response.text()
  if (ticker) clearInterval(ticker)
  if (onProgress) onProgress(raw.length)
  return _parseResult(raw)
}

// -------------------------------------------------------

export async function analyseLesson(text, onProgress, level) {
  if (!level?.cycle) throw new Error('MISSING_LEVEL')

  if (USE_PROXY) {
    return _callProxy('/api/analyse', { text, level }, onProgress)
  }

  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY

  // Appel API direct (dev local uniquement)
  let response
  const controller = new AbortController()
  const fetchTimeout = setTimeout(() => controller.abort(), ANALYSE_TIMEOUT_MS)
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 8192,
        stream: typeof onProgress === 'function',
        system: buildSystemPrompt(level),
        messages: [{ role: 'user', content: buildLessonUserMessage(text) }],
      }),
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(fetchTimeout)
    throw new Error(err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR')
  }
  clearTimeout(fetchTimeout)

  // Erreurs HTTP
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('INVALID_API_KEY')
    if (response.status === 429) throw new Error('RATE_LIMIT')
    throw new Error(`API_ERROR_${response.status}`)
  }

  return _readStream(response, onProgress)
}

// -------------------------------------------------------
// Analyse depuis une image (vision)
// -------------------------------------------------------
export function analyseImage(imageDataUrl, onProgress, level) {
  return analyseImages([imageDataUrl], onProgress, level)
}

const DATA_URL = /^data:(image\/\w+);base64,(.+)$/

/**
 * Réduit les pages avant l'envoi (poids de la requête serverless + coût vision) :
 * le réglage dépend du nombre de pages, et on resserre encore tant que l'ensemble
 * dépasse le plafond de la requête.
 * @returns {Promise<{ data: string, mediaType: string }[]>}
 */
export async function preparerPages(pages) {
  let { maxEdge, quality } = reglagePages(pages.length)
  for (let passe = 0; ; passe++) {
    const reduites = await Promise.all(pages.map(p => downscaleDataUrl(p, maxEdge, quality)))
    const images = reduites.map(d => {
      const m = d.match(DATA_URL)
      if (!m) throw new Error('INVALID_IMAGE')
      return { mediaType: m[1], data: m[2] }
    })
    const poids = images.reduce((n, i) => n + i.data.length, 0)
    if (poids <= MAX_PAGES_BASE64 || passe >= 3) {
      if (poids > MAX_PAGES_BASE64) throw new Error('IMAGE_TOO_LARGE')
      return images
    }
    maxEdge = Math.round(maxEdge * 0.85)
    quality = Math.max(0.4, quality - 0.1)
  }
}

/** Analyse une leçon photographiée en une ou plusieurs pages (data URLs, dans l'ordre). */
export async function analyseImages(pages, onProgress, level, complement = null) {
  if (!level?.cycle) throw new Error('MISSING_LEVEL')
  if (!Array.isArray(pages) || !pages.length) throw new Error('INVALID_IMAGE')

  const images = await preparerPages(pages)

  if (USE_PROXY) {
    // Une seule page : l'ancien format, que toutes les versions du serveur comprennent.
    const payload = complement
      ? { images, level, complement }
      : images.length === 1
        ? { imageData: images[0].data, mediaType: images[0].mediaType, level }
        : { images, level }
    return _callProxy('/api/analyse-image', payload, onProgress)
  }

  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY

  let response
  const controller = new AbortController()
  const fetchTimeout = setTimeout(() => controller.abort(), ANALYSE_TIMEOUT_MS)
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 8192,
        stream: typeof onProgress === 'function',
        system: buildSystemPrompt(level),
        messages: [
          {
            role: 'user',
            content: [
              ...images.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.mediaType, data: i.data } })),
              { type: 'text',  text: complement ? consigneComplement(images.length, complement.contexte) : consignePages(images.length) },
            ],
          },
        ],
      }),
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(fetchTimeout)
    throw new Error(err.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR')
  }
  clearTimeout(fetchTimeout)

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('INVALID_API_KEY')
    if (response.status === 429) throw new Error('RATE_LIMIT')
    throw new Error(`API_ERROR_${response.status}`)
  }

  return _readStream(response, onProgress)
}

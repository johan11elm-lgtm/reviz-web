#!/usr/bin/env node
// -------------------------------------------------------
// Réviz — Génération de « Mon programme »
//
//   node scripts/programme/generer.mjs catalogue [--classe 3ème] [--matieres Maths,Français]
//   node scripts/programme/generer.mjs contenu   [--classe 3ème] [--matieres …] [--concurrence 3] [--limite N] [--force]
//   node scripts/programme/generer.mjs exercices [--classe 3ème] [--chapitres a,b] (bloc `exercices`)
//   node scripts/programme/generer.mjs index     [--classe 3ème]
//   Options : --modele opus|sonnet, --budget N ($, plafond), --chapitres a,b, --ant (connexion `ant auth login`),
//   --batch (API Batch : moitié prix, réponses en quelques minutes à quelques heures)
//   node scripts/programme/generer.mjs tout      (les trois, dans l'ordre)
//
// Phase « catalogue » : un appel par matière → src/data/programme/<classe>/<matiere>.json
//   (chapitres du programme officiel : titre, notions, mots-clés, contenu de référence).
//   Premier jet à RELIRE par un humain avant mise en ligne (champ `relu`).
// Phase « contenu »  : un appel par chapitre → public/programme/<classe>/<matiere>/<id>.json
//   (les quatre formats, validés par la même règle que le scan).
// Phase « index »    : public/programme/<classe>/index.json (sans les textes de référence),
//   lu par l'app. Idempotent : un contenu déjà présent n'est pas régénéré sans --force.
//
// Clé : ANTHROPIC_API_KEY lue dans .env.local (jamais affichée).
// -------------------------------------------------------
import fs from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Anthropic from '@anthropic-ai/sdk'
import { buildProgrammeSystemPrompt, buildChapterUserMessage } from '../../src/utils/aiPrompts.js'
import { parseLessonJson } from '../../src/utils/lessonSchema.js'
import { MATIERES_3E, classeSlug, matiereSlug, slugify } from '../../src/utils/programme.js'
import { lireExercices } from '../../src/utils/exercicesChapitre.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(here, '../..')
// ── Arguments ──
const [phase = 'tout', ...rest] = process.argv.slice(2)
const opt = (name, def) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : def }
const flag = name => rest.includes(`--${name}`)

// --modele opus|sonnet (Opus par défaut). Prix en $ par million de tokens (entrée, sortie).
const MODELES = {
  opus: { id: 'claude-opus-5-5', entree: 4, sortie: 20 },
  sonnet: { id: 'claude-sonnet-5-5', entree: 2, sortie: 10 },
}
const MODELE = MODELES[opt('modele', 'opus')] ?? MODELES.opus
const MODEL = MODELE.id
// --budget N : plafond de dépense en $ pour ce lancement. Avant chaque appel, on réserve le pire
// cas d'un appel (sortie pleine) : la dépense réelle ne peut pas dépasser le plafond.
const BUDGET = Number(opt('budget', 0)) || 0
// --chapitres id1,id2 : ne générer que ces chapitres (essai).
const CHAPITRES = opt('chapitres', '').split(',').map(s => s.trim()).filter(Boolean)
const CLASSE = opt('classe', '3ème')
// Sans --matieres : celles dont un catalogue existe déjà pour la classe (sinon la liste de 3e).
const MATIERES_OPT = opt('matieres', '')
let MATIERES = (MATIERES_OPT || MATIERES_3E.join(',')).split(',').map(s => s.trim()).filter(Boolean)
const CONCURRENCE = flag('batch') ? 10000 : Math.max(1, Number(opt('concurrence', 3)) || 3)
const LIMITE = Number(opt('limite', 0)) || 0
const FORCE = flag('force')
// --batch : les appels partent ensemble dans un lot de l'API Batch (moitié prix).
const BATCH = flag('batch')
const LEVEL = { cycle: ['2nde', '1ère', 'Terminale'].includes(CLASSE) ? 'lycee' : 'college', classe: CLASSE }

const DATA_DIR = path.join(ROOT, 'src/data/programme', classeSlug(CLASSE))
if (!MATIERES_OPT && existsSync(DATA_DIR)) {
  const { readdirSync } = await import('node:fs')
  const found = readdirSync(DATA_DIR).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(path.join(DATA_DIR, f), 'utf8')).matiere)
  if (found.length) MATIERES = [...MATIERES.filter(m => found.includes(m)), ...found.filter(m => !MATIERES.includes(m))]
}
const PUBLIC_DIR = path.join(ROOT, 'public/programme', classeSlug(CLASSE))

// ── Clé API (depuis .env.local, sans jamais l'afficher) ──
function apiKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY
  try {
    const env = readFileSync(path.join(ROOT, '.env.local'), 'utf8')
    const m = env.match(/^ANTHROPIC_API_KEY=(.*)$/m)
    if (m) return m[1].trim().replace(/^["']|["']$/g, '')
  } catch { /* pas de .env.local */ }
  return null
}
// Client créé à la demande : la phase « index » ne demande pas de clé.
// Sans clé (ou avec --ant), le client lit la connexion `ant auth login` de la Console.
const nouveauClient = () => {
  const cle = flag('ant') ? null : apiKey()
  if (cle) return new Anthropic({ apiKey: cle })
  delete process.env.ANTHROPIC_API_KEY
  return new Anthropic()
}
let _client = null
const client = { beta: { messages: { stream: (...a) => (_client ??= nouveauClient()).beta.messages.stream(...a) } }, messages: { stream: (...a) => (_client ??= nouveauClient()).messages.stream(...a) } }

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a)
const usage = { input: 0, output: 0, calls: 0, reserve: 0 }
const REMISE = BATCH ? 0.5 : 1
const cout = () => (usage.input * MODELE.entree + usage.output * MODELE.sortie) * REMISE / 1e6

// ── Appel modèle : JSON attendu en sortie, streaming pour les longues réponses ──
async function callJson({ system, user, maxTokens = 20000, label }) {
  // Réserve : l'entrée estimée (4 caractères par token) et la sortie pleine.
  const pire = ((system.length + user.length) / 4 * MODELE.entree + maxTokens * MODELE.sortie) * REMISE / 1e6
  if (BUDGET && cout() + usage.reserve + pire > BUDGET) {
    throw new Error(`BUDGET : ${label} non lancé (dépensé ${cout().toFixed(2)} $, plafond ${BUDGET} $)`)
  }
  usage.reserve += pire
  try { return await appel({ system, user, maxTokens, label }) } finally { usage.reserve -= pire }
}

// ── Mode lot (--batch) : chaque appel attend dans une file ; la file part dès que plus rien
// n'arrive pendant 3 s, puis on interroge le lot jusqu'à la fin et on rend chaque réponse.
const fileLot = []
let minuteur = null
function enLot(params) {
  return new Promise((resolve, reject) => {
    fileLot.push({ params, resolve, reject })
    clearTimeout(minuteur)
    minuteur = setTimeout(envoyerLot, 3000)
  })
}
async function envoyerLot() {
  const partants = fileLot.splice(0)
  if (!partants.length) return
  const c = (_client ??= nouveauClient())
  try {
    const lot = await c.messages.batches.create({ requests: partants.map((p, i) => ({ custom_id: `r${i}`, params: p.params })) })
    log(`  ⧗ lot ${lot.id} : ${partants.length} requête(s) envoyée(s)`)
    await fs.appendFile(path.join(ROOT, 'scripts/programme/.lots-en-cours'), `${new Date().toISOString()} ${lot.id} ${CLASSE} ${phase}\n`).catch(() => {})
    let etat = lot
    while (etat.processing_status !== 'ended') {
      await new Promise(r => setTimeout(r, 30000))
      etat = await c.messages.batches.retrieve(lot.id)
      const n = etat.request_counts
      log(`  ⧗ lot ${lot.id} : ${n.succeeded} réussies, ${n.errored} en erreur, ${n.processing} en cours`)
    }
    const vus = new Set()
    for await (const r of await c.messages.batches.results(lot.id)) {
      const p = partants[Number(r.custom_id.slice(1))]
      vus.add(p)
      if (r.result.type === 'succeeded') p.resolve(r.result.message)
      else p.reject(new Error(`lot : ${r.result.type} ${r.result.error?.error?.message ?? r.result.error?.message ?? ''}`))
    }
    for (const p of partants) if (!vus.has(p)) p.reject(new Error('lot : réponse absente'))
  } catch (err) {
    for (const p of partants) p.reject(err)
  }
}

async function appel({ system, user, maxTokens, label }) {
  const params = {
    model: MODEL,
    max_tokens: maxTokens,
    output_config: { effort: 'high' },
    system,
    messages: [{ role: 'user', content: user }],
  }
  let msg
  if (BATCH) msg = await enLot(params)
  else try {
    // Repli serveur par défaut en cas de refus de sûreté (rare sur du contenu scolaire).
    const stream = client.beta.messages.stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    msg = await stream.finalMessage()
  } catch (err) {
    if (err instanceof Anthropic.BadRequestError && /fallback/i.test(err.message)) {
      const stream = client.messages.stream(params)
      msg = await stream.finalMessage()
    } else {
      throw err
    }
  }
  usage.calls += 1
  usage.input += msg.usage?.input_tokens ?? 0
  usage.output += msg.usage?.output_tokens ?? 0
  if (msg.stop_reason === 'refusal') {
    throw new Error(`REFUS (${msg.stop_details?.category ?? '?'}) pour ${label}`)
  }
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('')
  if (msg.stop_reason === 'max_tokens') {
    if (maxTokens >= 32000) throw new Error(`sortie tronquée pour ${label}`)
    log(`  ↻ ${label} : sortie tronquée, nouvel essai avec plus de place`)
    return callJson({ system, user, maxTokens: 32000, label })
  }
  return text
}

function extractJson(text) {
  const cleaned = String(text).replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()
  try { return JSON.parse(cleaned) } catch { /* on tente l'objet englobant */ }
  const s = cleaned.indexOf('{'), e = cleaned.lastIndexOf('}')
  if (s === -1 || e === -1) throw new Error('aucun JSON dans la réponse')
  return JSON.parse(cleaned.slice(s, e + 1))
}

async function pool(items, size, worker) {
  const queue = [...items]
  const results = []
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift()
      try { results.push(await worker(item)) }
      catch (err) { log(`  ✗ ${item.titre ?? item} : ${err.message}`); results.push(null) }
    }
  }))
  return results
}

// ── Phase 1 : catalogue par matière ──
function cataloguePrompt(matiere) {
  const system = `Tu es un professeur certifié de collège et de lycée, formateur, qui connaît parfaitement les programmes officiels français (cycle 4 : Bulletin officiel spécial n°11 du 26 novembre 2015, ajustements du BO n°31 du 30 juillet 2020, repères annuels de progression et attendus de fin d'année de 2019 ; lycée : programmes de 2019) et les manuels conformes. Tu rédiges en français, pour des élèves de ${CLASSE}. Tu réponds UNIQUEMENT par un objet JSON valide, sans texte avant ni après, sans bloc markdown.`
  const user = `Établis le catalogue des chapitres de ${matiere} en classe de ${CLASSE}, dans l'ordre où un manuel conforme au programme les traite sur l'année (en général 10 à 16 chapitres ; pour une langue vivante : des unités qui mêlent grammaire, lexique et culture ; pour la technologie : les thèmes du programme).

Pour chaque chapitre :
- "id" : identifiant court en ascii minuscules et tirets (ex. "theoreme-de-thales"), unique dans la matière
- "titre" : titre court comme dans un manuel (ex. "Le théorème de Thalès")
- "ordre" : rang dans l'année (1, 2, 3…)
- "periode" : "T1", "T2" ou "T3" (trimestre habituel)
- "notions" : 4 à 8 attendus précis du programme officiel pour ce chapitre
- "motsCles" : 6 à 12 mots-clés ou termes à connaître
- "reference" : le contenu de référence du chapitre, en 12 à 25 lignes de texte brut séparées par des retours à la ligne : définitions exactes, propriétés et théorèmes avec leurs conditions, repères et dates, formules en notation Unicode lisible (², √, ×, π…), exemples canoniques, méthodes attendues. Il doit suffire à générer des flashcards, un quiz, un résumé et une carte mentale sans rien inventer.

Reste strictement dans le programme de ${CLASSE} (ni plus avancé, ni plus simple). Pour les matières scientifiques, précise formules et unités ; en histoire, dates et acteurs ; en géographie, notions et exemples de territoires ; en français, notions de grammaire et objets d'étude avec des œuvres types ; en langue vivante, les structures grammaticales et le lexique de chaque unité.

Format exact :
{"classe":"${CLASSE}","matiere":"${matiere}","programme":"intitulé court du programme de référence","chapitres":[{"id":"…","titre":"…","ordre":1,"periode":"T1","notions":["…"],"motsCles":["…"],"reference":"…"}]}`
  return { system, user }
}

async function phaseCatalogue() {
  await fs.mkdir(DATA_DIR, { recursive: true })
  log(`Catalogue ${CLASSE} : ${MATIERES.join(', ')} (modèle ${MODEL})`)
  await pool(MATIERES, Math.min(CONCURRENCE, 4), async matiere => {
    const file = path.join(DATA_DIR, `${matiereSlug(matiere)}.json`)
    if (existsSync(file) && !FORCE) { log(`  = ${matiere} : catalogue déjà présent`); return matiere }
    const { system, user } = cataloguePrompt(matiere)
    const raw = await callJson({ system, user, maxTokens: 24000, label: `catalogue ${matiere}` })
    const data = extractJson(raw)
    if (!Array.isArray(data?.chapitres) || data.chapitres.length < 4) throw new Error(`catalogue ${matiere} trop court`)
    const seen = new Set()
    const chapitres = data.chapitres.map((c, i) => {
      let id = slugify(c.id || c.titre)
      if (!id || seen.has(id)) id = `${id || 'chapitre'}-${i + 1}`
      seen.add(id)
      return {
        id,
        titre: String(c.titre ?? '').trim(),
        ordre: Number(c.ordre) || i + 1,
        periode: ['T1', 'T2', 'T3'].includes(c.periode) ? c.periode : null,
        notions: Array.isArray(c.notions) ? c.notions.map(String) : [],
        motsCles: Array.isArray(c.motsCles) ? c.motsCles.map(String) : [],
        reference: String(c.reference ?? '').trim(),
      }
    }).filter(c => c.titre && c.reference)
    const out = {
      classe: CLASSE,
      matiere,
      programme: String(data.programme ?? ''),
      modele: MODEL,
      genereLe: new Date().toISOString().slice(0, 10),
      relu: false,
      chapitres,
    }
    await fs.writeFile(file, JSON.stringify(out, null, 2) + '\n')
    log(`  ✓ ${matiere} : ${chapitres.length} chapitres → ${path.relative(ROOT, file)}`)
    return matiere
  })
}

// ── Phase 2 : contenu par chapitre ──
async function loadCatalogues() {
  const out = []
  for (const matiere of MATIERES) {
    const file = path.join(DATA_DIR, `${matiereSlug(matiere)}.json`)
    if (!existsSync(file)) { log(`  ! pas de catalogue pour ${matiere} (lance la phase catalogue)`); continue }
    out.push(JSON.parse(await fs.readFile(file, 'utf8')))
  }
  return out
}

async function phaseContenu() {
  const catalogues = await loadCatalogues()
  let jobs = []
  for (const cat of catalogues) {
    for (const ch of cat.chapitres) jobs.push({ ...ch, matiere: cat.matiere, classe: cat.classe })
  }
  const total = jobs.length
  jobs = jobs.filter(j => FORCE || !existsSync(path.join(PUBLIC_DIR, matiereSlug(j.matiere), `${j.id}.json`)))
  if (CHAPITRES.length) jobs = jobs.filter(j => CHAPITRES.includes(j.id))
  if (LIMITE) jobs = jobs.slice(0, LIMITE)
  log(`Contenu ${CLASSE} : ${jobs.length} chapitre(s) à générer sur ${total} (concurrence ${CONCURRENCE})`)
  let done = 0
  await pool(jobs, CONCURRENCE, async ch => {
    const dir = path.join(PUBLIC_DIR, matiereSlug(ch.matiere))
    await fs.mkdir(dir, { recursive: true })
    const system = buildProgrammeSystemPrompt(LEVEL, ch)
    const user = buildChapterUserMessage(ch)
    const raw = await callJson({ system, user, label: `${ch.matiere} / ${ch.titre}` })
    const data = parseLessonJson(raw)
    // Titre et matière imposés par le catalogue (regroupements, mascottes, Progrès en dépendent)
    data.metadata = { ...(data.metadata ?? {}), title: ch.titre, subject: ch.matiere }
    data.programme = { classe: ch.classe, matiere: ch.matiere, chapitreId: ch.id, modele: MODEL, genereLe: new Date().toISOString().slice(0, 10) }
    await fs.writeFile(path.join(dir, `${ch.id}.json`), JSON.stringify(data) + '\n')
    done += 1
    log(`  ✓ [${done}/${jobs.length}] ${ch.matiere} / ${ch.titre} (${data.flashcards.length} cartes, ${data.quiz.length} questions)`)
    return ch.id
  })
}

// ── Phase « exercices » : le bloc `exercices` de chaque chapitre déjà généré ──
// Mêmes consignes que les brouillons écrits à la main (scripts/exercices/consignes-ecriture.md),
// adaptées au lycée quand la classe en est. Le bloc est relu par lireExercices (le moteur de
// l'app) : un élément mal formé est retiré avant d'être posé dans le fichier du chapitre.
const CLES_EX = ['categories', 'causes', 'etiquettes', 'devinettes', 'calculs', 'etapes']
function consignesExercices() {
  let c = readFileSync(path.join(ROOT, 'scripts/exercices/consignes-ecriture.md'), 'utf8')
  if (LEVEL.cycle !== 'lycee') return c
  c = c.replace('(élèves de 11 à 15 ans, de la 6e à la 3e)', `(lycéens de ${CLASSE}, 15 à 18 ans)`)
    .replace('vocabulaire du collège', 'vocabulaire du lycée')
  return `${c}

## Au lycée

- Le niveau est celui du programme de ${CLASSE} : les cartes et les questions demandent d'avoir compris le cours, pas seulement d'en reconnaître les mots.
- \`calculs\` : UNIQUEMENT en maths, physique-chimie, SVT (vrais calculs du programme : pourcentages, proportions, grandeurs), SES (taux de variation, indices, pourcentages) et SNT/NSI (binaire, débits, tailles). JAMAIS en histoire, géographie, EMC, français, langues, philosophie, HLP : \`[]\`. Une soustraction de dates (« combien d'années entre… ») n'est pas un calcul : interdite.
- \`calculs\` : le résultat doit être un nombre ordinaire, lisible tel quel (2 ; 0,125 ; 15,6 ; −4). N'écris jamais « en unités de 10ⁿ » ni de résultat en notation scientifique : choisis des données dont le résultat est simple (une quantité de matière en mol, une concentration en g/L, une vitesse en m/s). Les ordres de grandeur en puissances de 10 se travaillent dans le quiz, pas ici.
- \`calculs\` : la réponse reste UN nombre décimal (le pavé n'accepte ni fraction, ni racine, ni intervalle, ni expression). Choisis des questions dont la réponse est décimale exacte (« Que vaut Δ pour 2x² − x − 1 ? » → 9), ou demande une valeur arrondie en le disant. Une solution comme −1/2 s'écrit −0.5 en JSON, et la question le permet (« donne la valeur décimale »). Si le chapitre ne s'y prête pas, \`[]\`.
- \`etiquettes\` : en français, très utile pour les procédés d'écriture (figure de style, temps verbal, type de phrase, registre) dans une vraie citation du chapitre ; en SES ou en histoire-géographie, pour la nature d'un document ou d'une notion.
- \`etapes\` : les méthodes du bac (introduction de dissertation, explication linéaire, étude de document, démonstration type) quand le chapitre les enseigne.
- Une catégorie peut opposer des notions proches que les élèves confondent (« Analyse » / « Paraphrase » / « Simple relevé »), à condition que chaque carte n'aille que dans une seule.`
}

async function phaseExercices() {
  const catalogues = await loadCatalogues()
  let jobs = []
  for (const cat of catalogues) {
    for (const ch of cat.chapitres) {
      const file = path.join(PUBLIC_DIR, matiereSlug(cat.matiere), `${ch.id}.json`)
      if (existsSync(file)) jobs.push({ ...ch, matiere: cat.matiere, file })
    }
  }
  if (CHAPITRES.length) jobs = jobs.filter(j => CHAPITRES.includes(j.id))
  jobs = jobs.filter(j => FORCE || !JSON.parse(readFileSync(j.file, 'utf8')).exercices)
  if (LIMITE) jobs = jobs.slice(0, LIMITE)
  log(`Exercices ${CLASSE} : ${jobs.length} chapitre(s) (modèle ${MODEL})`)
  const system = `${consignesExercices()}\n\nRéponds UNIQUEMENT par l'objet JSON du bloc, sans texte avant ni après, sans bloc markdown.`
  await pool(jobs, CONCURRENCE, async ch => {
    const chapitre = JSON.parse(await fs.readFile(ch.file, 'utf8'))
    const { metadata, resume, flashcards, quiz, mindmap } = chapitre
    const user = `Classe : ${CLASSE}. Matière : ${ch.matiere}. Chapitre : ${ch.titre}.\n\n<chapitre>\n${JSON.stringify({ metadata, resume, flashcards, quiz, mindmap })}\n</chapitre>`
    const brut = extractJson(await callJson({ system, user, maxTokens: 16000, label: `exercices ${ch.matiere} / ${ch.titre}` }))
    const lu = lireExercices(brut)
    if (!lu) throw new Error('moins de 2 catégories utilisables')
    // Filet : pas de « calcul » dans les matières sans calcul (soustractions de dates…).
    if (/histoire|g[ée]ographie|emc|fran[çc]ais|anglais|langue|philo|hlp|llcer|grand oral/i.test(ch.matiere)) lu.calculs = []
    chapitre.exercices = { version: 1, ...Object.fromEntries(CLES_EX.map(c => [c, lu[c] ?? []])) }
    await fs.writeFile(ch.file, JSON.stringify(chapitre) + '\n')
    log(`  ✓ ${ch.matiere} / ${ch.titre} : ${CLES_EX.map(c => `${c} ${lu[c].length}`).join(', ')}`)
    return ch.id
  })
}

// ── Phase 3 : index public (sans les textes de référence) ──
async function phaseIndex() {
  const catalogues = await loadCatalogues()
  const matieres = []
  for (const cat of catalogues) {
    const slug = matiereSlug(cat.matiere)
    const chapitres = cat.chapitres.map(ch => {
      const file = path.join(PUBLIC_DIR, slug, `${ch.id}.json`)
      let counts = null
      if (existsSync(file)) {
        try { const d = JSON.parse(readFileSync(file, 'utf8')); counts = { flashcards: d.flashcards.length, quiz: d.quiz.length } } catch { counts = null }
      }
      return {
        id: ch.id, titre: ch.titre, ordre: ch.ordre, periode: ch.periode,
        notions: ch.notions, motsCles: ch.motsCles,
        pret: !!counts, flashcards: counts?.flashcards ?? 0, quiz: counts?.quiz ?? 0,
      }
    })
    matieres.push({ matiere: cat.matiere, slug, programme: cat.programme, relu: !!cat.relu, chapitres })
  }
  await fs.mkdir(PUBLIC_DIR, { recursive: true })
  const index = { classe: CLASSE, genereLe: new Date().toISOString().slice(0, 10), matieres }
  await fs.writeFile(path.join(PUBLIC_DIR, 'index.json'), JSON.stringify(index) + '\n')
  const prets = matieres.reduce((n, m) => n + m.chapitres.filter(c => c.pret).length, 0)
  const tous = matieres.reduce((n, m) => n + m.chapitres.length, 0)
  log(`Index ${CLASSE} : ${matieres.length} matières, ${prets}/${tous} chapitres prêts → ${path.relative(ROOT, path.join(PUBLIC_DIR, 'index.json'))}`)
}

// ── Main ──
const started = Date.now()
try {
  if (phase === 'catalogue' || phase === 'tout') await phaseCatalogue()
  if (phase === 'contenu' || phase === 'tout') await phaseContenu()
  if (phase === 'exercices') await phaseExercices()
  if (phase === 'index' || phase === 'tout') await phaseIndex()
  if (!['catalogue', 'contenu', 'exercices', 'index', 'tout'].includes(phase)) {
    console.error(`Phase inconnue : ${phase} (catalogue | contenu | index | tout)`)
    process.exit(2)
  }
} finally {
  const min = ((Date.now() - started) / 60000).toFixed(1)
  log(`Fin : ${usage.calls} appel(s) ${MODEL}, ${usage.input} tokens entrés, ${usage.output} sortis, ≈ ${cout().toFixed(2)} $, ${min} min`)
}

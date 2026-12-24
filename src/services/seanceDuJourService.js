// -------------------------------------------------------
// Réviz — La séance du jour : la préparer, la lancer, retenir où en est l'élève
//
// Le choix est dans utils/seanceDuJour.js. Ici : ce que l'élève a sur l'appareil (contrôles,
// leçons, cartes, erreurs, limite du jour), l'ouverture de chaque étape, et l'avancement du
// jour dans localStorage : reviz-seance-<uid> = { jour, source, cours, etapes, controle?, faites }.
// L'étape en cours est dans l'adresse (?seance=1, ?seance=2) : les pages des formats restent
// les mêmes, elles s'arrêtent seulement plus tôt et finissent autrement (components/FinSeance).
// -------------------------------------------------------
import { loadLessons, restoreLesson } from './historyService'
import { loadRevisions } from './revisionService'
import { openChapter } from './programmeService'
import { summarizeCards } from './srsService'
import { erreursDe } from './erreursService'
import { agendaLocal, marquerEtape } from './agendaService'
import { chapitreAReviser, leconDuChapitre } from './controleChapitres'
import { mesurer } from './mesure'
import { isGuestUid } from './guestService'
import { ajouterJours, controlesAVenir, joursEntre, jourIso, intituleControle } from '../utils/agenda'
import { planRevision, planOuvert } from '../utils/planRevision'
import { leconDeLaMatiere, MIN_QUESTIONS } from '../utils/controleBlanc'
import { chapitreDuMoment, estCommun } from '../utils/premiereRevision'
import { construireSeance } from '../utils/exercicesChapitre'
import { chapterLessonId, matiereSlug, PROGRAMME_FALLBACK } from '../utils/programme'
import { seancesDuJour, LIMITE_EXERCICES_GRATUIT } from '../utils/limiteExercices'
import { composerSeance, enMinutes, minutesEtapes, nomEtape, JOURS_CONTROLE, TAILLES } from '../utils/seanceDuJour'

const cle = uid => `reviz-seance-${uid ?? 'local'}`

// ── Les cours possibles ──

const coursDeLecon = l => ({ id: l.id, titre: l.metadata?.title || 'Ta leçon', matiere: l.metadata?.subject ?? l.matiere ?? '' })

const coursDuCatalogue = (classe, matiere, ch) => ({
  id: chapterLessonId(ch.id), titre: ch.titre, matiere,
  chapitre: { classe, matiere, id: ch.id, titre: ch.titre }, ...(Number.isFinite(ch.flashcards) ? { cartes: ch.flashcards } : {}),
})

/** Un chapitre du programme pas encore ouvert : celui du moment, sinon le suivant de sa matière (une œuvre au choix en dernier). */
function chapitreNeuf(catalogue, classe, lecons, date) {
  const moment = chapitreDuMoment(catalogue, date)
  if (!moment) return null
  const ouvert = ch => lecons.some(l => l.id === chapterLessonId(ch.id))
  const liste = [...(catalogue.matieres.find(m => m.matiere === moment.matiere)?.chapitres ?? [])].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))
  const rang = liste.findIndex(ch => ch.id === moment.chapitre.id)
  const neufs = [...liste.slice(rang), ...liste.slice(0, rang)].filter(c => c.pret !== false && !ouvert(c))
  const ch = neufs.find(estCommun) ?? neufs[0] ?? moment.chapitre
  return coursDuCatalogue(classe, moment.matiere, ch)
}

/**
 * Le cours à travailler pour un contrôle : un de ses chapitres, sinon la dernière leçon de la
 * matière, sinon le chapitre du moment de cette matière. undefined : il faut attendre le catalogue.
 */
function coursDuControle(controle, etape, { uid, lecons, catalogue, classe, date }) {
  // L'étape « points ratés » : le chapitre où il y en a, avant celui qui reste à travailler.
  const rate = etape === 'quiz' && (controle.chapitres ?? []).find(x => lecons.some(l => l.id === leconDuChapitre(x)) && erreursDe(uid, leconDuChapitre(x)).length)
  const ch = rate || chapitreAReviser(controle, lecons)
  if (ch) {
    const lecon = lecons.find(l => l.id === leconDuChapitre(ch))
    if (lecon) return coursDeLecon(lecon)
    return coursDuCatalogue(ch.classe ?? controle.classe ?? PROGRAMME_FALLBACK, ch.programme ?? controle.programme ?? controle.matiere, ch)
  }
  // « Autre matière » sans chapitre choisi : rien ne dit quoi réviser.
  if (controle.matiere === 'autre') return null
  const lecon = lecons.find(l => leconDeLaMatiere(l, controle.matiere))
  if (lecon) return coursDeLecon(lecon)
  if (!catalogue) return undefined
  const m = catalogue.matieres?.find(x => (x.slug ?? matiereSlug(x.matiere)) === controle.matiere)
  return m ? chapitreNeuf({ matieres: [m] }, classe, lecons, date) : null
}

/** De quoi faire un contrôle blanc : ses chapitres du programme, ou assez de questions dans la matière. */
function assezPourLeBlanc(controle, lecons) {
  if ((controle.chapitres ?? []).some(ch => !ch.scan)) return true
  const ids = new Set((controle.chapitres ?? []).map(leconDuChapitre))
  return lecons.filter(l => (ids.size ? ids.has(l.id) : leconDeLaMatiere(l, controle.matiere)))
    .reduce((s, l) => s + (l.aiData?.quiz?.length ?? 0), 0) >= MIN_QUESTIONS
}

/** Séances d'exercices encore gratuites aujourd'hui : sans limite avec Réviz+ et pour un invité. */
function resteExercices({ uid, plus, revisions = loadRevisions(), maintenant = new Date() }) {
  return plus || !uid || isGuestUid(uid) ? Infinity : LIMITE_EXERCICES_GRATUIT - seancesDuJour(revisions, maintenant.getTime())
}

// ── La séance ──

/**
 * La séance du jour de l'élève, avec ce qui est sur l'appareil.
 * @param {{ uid: string|null, plus?: boolean, catalogue?: object|null, classe?: string, lecons?: object[],
 *   agenda?: object, revisions?: object[], maintenant?: Date }} p
 *   plus : Réviz+ (ou essai) en cours, pas de limite d'exercices.
 * @returns {object|null|undefined} null : rien à proposer ; undefined : le catalogue est attendu
 */
export function preparerSeance({
  uid, plus = false, catalogue = null, classe = PROGRAMME_FALLBACK,
  lecons = loadLessons(), agenda = agendaLocal(uid), revisions = loadRevisions(), maintenant = new Date(),
}) {
  const auj = jourIso(maintenant)
  // Une carte qui revient ce soir compte dès ce matin : ce que l'écran de fin a annoncé hier est là.
  const finDuJour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate(), 23, 59, 59).getTime()

  // Le contrôle du jour même ne se prépare plus l'après-midi : on passe au suivant.
  const c = controlesAVenir(agenda.controles, auj).find(x => x.date !== auj || maintenant.getHours() < 12) ?? null
  const jours = c ? joursEntre(auj, c.date) : null
  let controle = null
  if (c && jours <= JOURS_CONTROLE) {
    const plan = planRevision(c, auj)
    const etape = plan.every(e => e.fait) ? 'fini' : plan.find(e => e.etat === 'aujourdhui')?.id ?? 'avance'
    const cours = coursDuControle(c, etape, { uid, lecons, catalogue, classe, date: maintenant })
    if (cours === undefined) return undefined
    controle = { id: c.id, etape, cours, date: c.date, intitule: intituleControle(c), blanc: planOuvert(c, agenda, plus) && assezPourLeBlanc(c, lecons) }
  }

  const contenu = cours => {
    const lecon = lecons.find(l => l.id === cours.id)
    const blanc = !!controle?.blanc && cours.id === controle.cours?.id
    // Un chapitre jamais ouvert : toutes ses cartes sont neuves, son contenu vient du programme.
    if (!lecon) return { exercices: !!cours.chapitre, cartes: cours.cartes ?? TAILLES.cartes[1], erreurs: 0, quiz: 0, blanc }
    const etat = summarizeCards([lecon], finDuJour)
    return {
      exercices: construireSeance(lecon.aiData, { graine: 1 }).length > 0,
      cartes: etat.dues, erreurs: erreursDe(uid, lecon.id).length, quiz: lecon.aiData?.quiz?.length ?? 0, blanc,
    }
  }
  const dues = summarizeCards(lecons, finDuJour).lecons.find(x => x.aRevoir > 0)?.lesson ?? null
  const seance = composerSeance({
    controle,
    cartesDues: dues && coursDeLecon(dues),
    dernier: lecons[0] ? coursDeLecon(lecons[0]) : null,
    programme: catalogue ? chapitreNeuf(catalogue, classe, lecons, maintenant) : null,
    contenu,
    resteExercices: resteExercices({ uid, plus, revisions, maintenant }),
  })
  return seance ?? (catalogue ? null : undefined)
}

/**
 * Ce qui attend l'élève demain, en une phrase : son contrôle s'il est là, sinon la séance que
 * l'accueil proposera (la même règle, un jour plus tard). null : rien à annoncer de sûr.
 */
export function annonceDemain({ maintenant = new Date(), ...p }) {
  const demain = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 1, 17)
  const agenda = p.agenda ?? agendaLocal(p.uid)
  const jourJ = controlesAVenir(agenda.controles, ajouterJours(jourIso(maintenant), 1))[0]
  if (jourJ?.date === jourIso(demain)) return `${minuscule(intituleControle(jourJ))}.`
  const s = preparerSeance({ ...p, agenda, maintenant: demain })
  if (!s) return null
  const e = s.etapes[0]
  if (e.type === 'blanc') return `ton contrôle blanc sur « ${s.cours.titre} ».`
  return `${nomEtape(e)} sur « ${s.cours.titre} », ${enMinutes(minutesEtapes(s.etapes))} en tout.`
}
const minuscule = t => `ton ${t.charAt(0).toLowerCase()}${t.slice(1)}`

// ── L'avancement du jour ──

/** La séance commencée aujourd'hui sur cet appareil, ou null. */
export function lireSeance(uid, maintenant = new Date()) {
  try {
    const s = JSON.parse(localStorage.getItem(cle(uid)) || 'null')
    return s?.jour === jourIso(maintenant) && Array.isArray(s.etapes) ? s : null
  } catch { return null }
}
function garder(uid, seance) {
  try { localStorage.setItem(cle(uid), JSON.stringify(seance)) } catch { /* stockage indisponible */ }
  return seance
}

/** La deuxième étape, si elle reste à faire et s'ouvre vraiment (exercices épuisés entre-temps : null, jamais le mur). */
export function suiteDuJour(seance, { uid, plus = false }) {
  const e = seance && seance.faites < 2 ? seance.etapes[1] : null
  return e && (e.type !== 'exercices' || resteExercices({ uid, plus }) > 0) ? e : null
}

const mesurerSeance = (moment, seance, n, plus = {}) => {
  const e = seance.etapes[n - 1]
  mesurer('seance_du_jour', { moment, source: seance.source, etape: n, format: e?.type, ...plus })
}

const vues = new Set()
/** L'accueil montre la séance : compté une fois par jour et par ouverture de l'app. */
export function noterSeanceVue(uid, seance) {
  const k = `${uid}|${jourIso()}`
  if (vues.has(k)) return
  vues.add(k)
  mesurerSeance('vue', seance, 1)
}

const ADRESSES = {
  exercices: '/exercices?', cartes: '/flashcards?', erreurs: '/quiz?erreurs=1&', quiz: '/quiz?classique=1&',
}

/** Pose le cours de l'étape et donne l'adresse où elle se joue. Échoue si le chapitre ne se charge pas. */
async function preparerEtape(seance, n) {
  const { type, cours } = seance.etapes[n - 1]
  if (type === 'blanc') return `/controle?c=${encodeURIComponent(seance.controle.id)}&seance=${n}`
  if (!restoreLesson(cours.id)) {
    if (!cours.chapitre) throw new Error('COURS_EFFACE')
    await openChapter(cours.chapitre.classe, cours.chapitre.matiere, cours.chapitre)
  }
  return `${ADRESSES[type]}seance=${n}`
}

/**
 * Lance la séance et donne l'adresse de sa première étape.
 * @param {'accueil'|'retour'|'rappel_web'|'rappel_iphone'|'inscription'|'ia'} depuis
 */
export async function lancerSeance(uid, seance, depuis) {
  const adresse = await preparerEtape(seance, 1)
  garder(uid, { jour: jourIso(), ...seance, faites: 0 })
  mesurerSeance('lancee', seance, 1, { depuis })
  return adresse
}

/** L'adresse de la deuxième étape (`depuis` : l'écran de fin, ou l'accueil si l'élève s'était arrêté). */
export async function lancerSuite(uid, depuis) {
  const seance = lireSeance(uid)
  if (!seance?.etapes[1]) throw new Error('PAS_DE_SUITE')
  const adresse = await preparerEtape(seance, 2)
  mesurerSeance('suite_lancee', seance, 2, { depuis })
  return adresse
}

/**
 * L'étape n est faite. La première suffit pour que la journée compte ; c'est elle qui coche
 * l'étape du plan du contrôle (le contrôle blanc la coche lui-même).
 */
export function finirEtape(user, n) {
  const uid = user?.uid ?? null
  const seance = lireSeance(uid)
  if (!seance || seance.faites >= n) return seance
  mesurerSeance(n === 1 ? 'finie' : 'suite_finie', seance, n)
  if (n === 1 && user && ['flash', 'quiz'].includes(seance.controle?.etape)) {
    marquerEtape(user, seance.controle.id, seance.controle.etape).catch(() => {})
  }
  return garder(uid, { ...seance, faites: n })
}

/**
 * Où en est la séance du jour, pour Réviz IA sans leçon (utils/agent.js, outil ma_seance) : elle ne
 * vit que sur l'appareil, l'appli la joint à la demande.
 * @returns {{ etat: 'a_faire'|'suite'|'faite', etapes: Array<{quoi: string, chapitre: string}>, minutes: number }|null}
 *   null : rien à proposer, ou catalogue encore en route
 */
export function seancePourIA({ uid, plus = false, catalogue = null, classe }) {
  const dire = (etat, etapes) => ({ etat, etapes: etapes.map(e => ({ quoi: nomEtape(e), chapitre: e.cours.titre })), minutes: etapes.length ? minutesEtapes(etapes) : 0 })
  const deja = lireSeance(uid)
  if (deja?.faites) {
    const suite = suiteDuJour(deja, { uid, plus })
    return suite ? dire('suite', [suite]) : dire('faite', [])
  }
  const s = preparerSeance({ uid, plus, catalogue, classe })
  return s ? dire('a_faire', s.etapes) : null
}

/** L'élève s'arrête après la première étape, avec le bouton prévu pour. */
export function noterArret(seance) { mesurerSeance('arret', seance, 1) }

/**
 * La première séance d'un nouvel inscrit (les 3 exercices d'accueil) compte comme l'étape 1 ; la
 * deuxième est le début de la séance qu'il aurait eue : son contrôle s'il l'a noté, sinon un
 * chapitre de sa classe.
 */
export function suivreLAccueil(uid, seance) {
  const deja = lireSeance(uid)
  if (deja?.faites) return deja
  const e = seance?.etapes[0]
  if (!e || e.type === 'blanc') return null
  const premiere = {
    jour: jourIso(), source: 'premiere', cours: e.cours, faites: 1,
    etapes: [{ type: 'accueil', nb: 3 }, { ...e, nb: Math.min(e.nb, TAILLES[e.type][1]) }],
  }
  mesurerSeance('finie', premiere, 1)
  return garder(uid, premiere)
}

/** Un cours précis en séance du jour (un nouvel inscrit venu d'une fiche) : `lecon` vient d'être ouverte. */
export function seanceSurCours(uid, lecon, plus = false) {
  return preparerSeance({ uid, plus, lecons: [lecon], agenda: { controles: [] } }) ?? null
}

// -------------------------------------------------------
// Réviz — Tests de la séance du jour : son contenu, son avancement, la mesure
// -------------------------------------------------------
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ajouterJours } from '../../utils/agenda'
import { LIMITE_EXERCICES_GRATUIT } from '../../utils/limiteExercices'

const faux = vi.hoisted(() => ({ lecons: [], agenda: { controles: [] }, marquer: null, ouvrir: null, mesurer: null, invite: 'invite-abc123' }))
vi.mock('../firebaseConfig', () => ({ db: {}, auth: {} }))
vi.mock('../historyService', () => ({
  loadLessons: () => faux.lecons,
  restoreLesson: id => faux.lecons.some(l => l.id === id),
}))
vi.mock('../programmeService', async importOriginal => ({ ...(await importOriginal()), openChapter: (...a) => faux.ouvrir(...a) }))
vi.mock('../statsService', () => ({ track: () => {} }))
vi.mock('../agendaService', () => ({ agendaLocal: () => faux.agenda, marquerEtape: (...a) => faux.marquer(...a) }))
vi.mock('../mesure', () => ({ mesurer: (...a) => faux.mesurer(...a) }))

const svc = await import('../seanceDuJourService')
const { setSrsUser, updateCardState } = await import('../srsService')
const { nomEtape, minutesEtapes } = await import('../../utils/seanceDuJour')

// Mardi 5 janvier 2027, 17 h.
const AUJ = '2027-01-05'
const MAINTENANT = new Date(2027, 0, 5, 17, 0)
const question = i => ({ question: `Q${i} ?`, choices: ['a', 'b', 'c', 'd'], options: ['a', 'b', 'c', 'd'], correct: 0, answer: 0, explanation: 'x' })
const lecon = (id, plus = {}) => ({
  id, metadata: { title: `Leçon ${id}`, subject: 'Maths' }, matiere: 'Maths',
  aiData: { flashcards: Array.from({ length: 8 }, (_, i) => ({ front: `R${i}`, back: `V${i}` })), quiz: Array.from({ length: 7 }, (_, i) => question(i)) },
  ...plus,
})
const chapitre = (id, ordre = 1) => ({ id, titre: `Chapitre ${id}`, ordre, periode: 2, pret: true, flashcards: 8, quiz: 7 })
const CATALOGUE = { matieres: [
  { slug: 'maths', matiere: 'Maths', chapitres: [chapitre('m1', 1), chapitre('m2', 2)] },
  { slug: 'anglais', matiere: 'Anglais', chapitres: [chapitre('a1')] },
] }
const controle = (jours, plus = {}) => ({ id: 'c1', matiere: 'maths', titre: '', date: ajouterJours(AUJ, jours), cree: ajouterJours(AUJ, -5), ...plus })
const exercicesFaits = n => Array.from({ length: n }, (_, i) => ({ type: 'exercices', lessonId: `x${i}`, revisedAt: MAINTENANT.getTime() - (i + 1) * 60_000 }))
const preparer = (p = {}) => svc.preparerSeance({ uid: 'lea', catalogue: CATALOGUE, classe: '3ème', lecons: [], agenda: { controles: [] }, revisions: [], maintenant: MAINTENANT, ...p })
const types = s => s.etapes.map(e => e.type)

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(MAINTENANT)
  faux.lecons = []
  faux.agenda = { controles: [] }
  faux.marquer = vi.fn(async () => ({}))
  faux.ouvrir = vi.fn(async () => ({}))
  faux.mesurer = vi.fn()
})
afterEach(() => vi.useRealTimers())

describe('preparerSeance — ce que l’élève a à faire', () => {
  it('élève sans rien : un chapitre du programme de sa classe, exercices puis cartes, environ 5 minutes', () => {
    const s = preparer()
    expect(s).toMatchObject({ source: 'programme', cours: { chapitre: { classe: '3ème', matiere: 'Maths' } } })
    expect(types(s)).toEqual(['exercices', 'cartes'])
    expect(minutesEtapes(s.etapes)).toBe(5)
  })
  it('un chapitre déjà ouvert n’est pas reproposé comme nouveau', () => {
    const premier = preparer().cours.chapitre.id
    const deja = { ...lecon(preparer().cours.id), aiData: {} } // ouverte mais vide : la séance passe au programme
    expect(preparer({ lecons: [deja] }).cours.chapitre.id).not.toBe(premier)
  })
  it('dernier cours ouvert ou scanné, sans carte à revoir : exercices puis cartes de ce cours', () => {
    const s = preparer({ lecons: [lecon('scan-1'), lecon('vieux')] })
    expect(s).toMatchObject({ source: 'cours', cours: { id: 'scan-1' } })
    expect(types(s)).toEqual(['exercices', 'cartes'])
  })
  it('cartes à revoir d’ici ce soir : elles passent devant le dernier cours, puis des exercices dessus', () => {
    setSrsUser('lea')
    vi.setSystemTime(new Date(2027, 0, 4, 18, 0))
    updateCardState('vieux', 0, 'hard')
    updateCardState('vieux', 1, 'hard')
    vi.setSystemTime(MAINTENANT)
    const lecons = [lecon('scan-1'), lecon('vieux')]
    const s = preparer({ lecons })
    expect(s).toMatchObject({ source: 'cartes', cours: { id: 'vieux' } })
    expect(types(s)).toEqual(['cartes', 'exercices'])
    // Un contrôle noté passe quand même devant.
    expect(preparer({ lecons, agenda: { controles: [controle(5)] } }).source).toBe('controle')
  })
  it('contrôle proche : il passe devant tout, avec l’étape de son plan ce jour-là', () => {
    const agenda = { controles: [controle(5, { chapitres: [{ id: 'm2', titre: 'Chapitre m2' }] })] }
    const s = preparer({ agenda, lecons: [lecon('scan-1')] })
    expect(s).toMatchObject({ source: 'controle', cours: { chapitre: { id: 'm2' } }, controle: { id: 'c1', etape: 'flash' } })
    expect(types(s)).toEqual(['cartes', 'exercices'])
  })
  it('contrôle sans chapitre : la dernière leçon de la matière, sinon un chapitre de la matière', () => {
    const agenda = { controles: [controle(10, { matiere: 'anglais' })] }
    expect(preparer({ agenda, lecons: [lecon('maths-1')] }).cours).toMatchObject({ matiere: 'Anglais', chapitre: { id: 'a1' } })
    const anglais = lecon('ang-1', { matiere: 'Anglais', metadata: { title: 'Le prétérit', subject: 'Anglais' } })
    expect(preparer({ agenda, lecons: [lecon('maths-1'), anglais] }).cours.id).toBe('ang-1')
  })
  it('contrôle trop loin, ou le jour même l’après-midi : on fait autre chose', () => {
    expect(preparer({ agenda: { controles: [controle(20)] } }).source).toBe('programme')
    expect(preparer({ agenda: { controles: [controle(0)] } }).source).toBe('programme')
  })
  it('contrôle blanc de la veille : seulement s’il est ouvert à l’élève', () => {
    const fait = { flash: ajouterJours(AUJ, -3), quiz: ajouterJours(AUJ, -1) }
    const agenda = { planOffert: 'un-autre', controles: [controle(1, { plan: fait, chapitres: [{ id: 'm1', titre: 'Chapitre m1' }] })] }
    expect(types(preparer({ agenda, plus: true }))[0]).toBe('blanc')
    expect(types(preparer({ agenda, plus: false }))).not.toContain('blanc')
  })
  it('limite gratuite atteinte : jamais d’exercices, donc jamais de mur ; Réviz+ et invités ne sont pas limités', () => {
    const p = { lecons: [lecon('scan-1')], revisions: exercicesFaits(LIMITE_EXERCICES_GRATUIT) }
    expect(types(preparer(p))).toEqual(['cartes'])
    expect(types(preparer({ ...p, plus: true }))).toContain('exercices')
    expect(types(preparer({ ...p, uid: faux.invite }))).toContain('exercices')
    expect(types(preparer({ ...p, lecons: [] }))).toEqual(['cartes'])
  })
  it('sans catalogue : undefined tant qu’il en faut un, sinon la séance part de ce qui est là', () => {
    expect(preparer({ catalogue: null })).toBeUndefined()
    expect(preparer({ catalogue: null, lecons: [lecon('scan-1')] }).source).toBe('cours')
  })
})

describe('l’avancement du jour', () => {
  const lea = { uid: 'lea' }
  const lancer = async (p = {}) => {
    faux.lecons = [lecon('scan-1')]
    const s = preparer({ lecons: faux.lecons, ...p })
    return { s, adresse: await svc.lancerSeance('lea', s, 'accueil') }
  }

  it('lancer pose le cours et donne l’adresse ; rien n’est fait avant la fin de la première étape', async () => {
    const { adresse } = await lancer()
    expect(adresse).toBe('/exercices?seance=1')
    expect(svc.lireSeance('lea')).toMatchObject({ jour: AUJ, faites: 0 })
    expect(faux.mesurer).toHaveBeenCalledWith('seance_du_jour', { moment: 'lancee', source: 'cours', etape: 1, format: 'exercices', depuis: 'accueil' })
  })
  it('un chapitre jamais ouvert est ouvert ; introuvable : l’erreur remonte et rien n’est gardé', async () => {
    const s = preparer()
    await svc.lancerSeance('lea', s, 'accueil')
    expect(faux.ouvrir).toHaveBeenCalledWith('3ème', 'Maths', expect.objectContaining({ id: s.cours.chapitre.id }))
    localStorage.clear()
    faux.ouvrir = vi.fn(async () => { throw new Error('hors ligne') })
    await expect(svc.lancerSeance('lea', s, 'accueil')).rejects.toThrow()
    expect(svc.lireSeance('lea')).toBeNull()
  })
  it('première étape puis deuxième : faite une seule fois chacune, et oubliée le lendemain', async () => {
    await lancer()
    expect(svc.finirEtape(lea, 1).faites).toBe(1)
    svc.finirEtape(lea, 1)
    expect(await svc.lancerSuite('lea', 'fin')).toBe('/flashcards?seance=2')
    expect(svc.finirEtape(lea, 2).faites).toBe(2)
    expect(faux.mesurer.mock.calls.map(c => c[1].moment)).toEqual(['lancee', 'finie', 'suite_lancee', 'suite_finie'])
    vi.setSystemTime(new Date(2027, 0, 6, 8, 0))
    expect(svc.lireSeance('lea')).toBeNull()
  })
  it('exercices épuisés entre les deux étapes : la suite n’est plus proposée, sauf avec Réviz+', () => {
    const seance = { faites: 1, etapes: [{ type: 'cartes', nb: 6 }, { type: 'exercices', nb: 5 }] }
    expect(svc.suiteDuJour(seance, { uid: 'lea' })).toMatchObject({ type: 'exercices' })
    localStorage.setItem('reviz-revisions', JSON.stringify(exercicesFaits(LIMITE_EXERCICES_GRATUIT)))
    expect(svc.suiteDuJour(seance, { uid: 'lea' })).toBeNull()
    expect(svc.suiteDuJour(seance, { uid: 'lea', plus: true })).not.toBeNull()
    expect(svc.suiteDuJour({ ...seance, faites: 2 }, { uid: 'lea' })).toBeNull()
  })
  it('l’étape du plan du contrôle est cochée à la fin, pas au lancement', async () => {
    await lancer({ agenda: { controles: [controle(5)] } })
    expect(faux.marquer).not.toHaveBeenCalled()
    svc.finirEtape(lea, 1)
    expect(faux.marquer).toHaveBeenCalledWith(lea, 'c1', 'flash')
  })
  it('la mesure ne porte que des valeurs fermées : ni titre, ni matière, ni identifiant', async () => {
    await lancer()
    svc.finirEtape(lea, 1)
    for (const [, props] of faux.mesurer.mock.calls) {
      expect(Object.keys(props).every(k => ['moment', 'source', 'etape', 'format', 'depuis'].includes(k))).toBe(true)
      expect(JSON.stringify(props)).not.toMatch(/Leçon|scan-1|lea/)
    }
  })
  it('première séance d’un nouvel inscrit : l’accueil compte pour l’étape 1, un vrai chapitre suit', () => {
    const s = svc.suivreLAccueil('neuf', preparer({ uid: 'neuf' }))
    expect(s).toMatchObject({ source: 'premiere', faites: 1 })
    expect(s.etapes[1]).toMatchObject({ type: 'exercices', nb: 5 })
    expect(nomEtape(s.etapes[1])).toBe('5 exercices')
    expect(faux.mesurer).toHaveBeenCalledWith('seance_du_jour', { moment: 'finie', source: 'premiere', etape: 1, format: 'accueil' })
    expect(svc.suivreLAccueil('neuf', preparer({ uid: 'neuf' }))).toEqual(s) // rouverte : ni recomptée, ni refaite
    expect(svc.suivreLAccueil('sans-rien', null)).toBeNull()
  })
})

describe('seancePourIA (ce que Réviz IA en sait)', () => {
  const voir = (p = {}) => svc.seancePourIA({ uid: 'lea', catalogue: CATALOGUE, classe: '3ème', ...p })
  it('à faire, puis la deuxième étape, puis faite', () => {
    faux.lecons = [lecon('scan-1')]
    const s = voir()
    expect(s).toMatchObject({ etat: 'a_faire', minutes: 5 })
    expect(s.etapes[0]).toEqual({ quoi: '8 exercices', chapitre: 'Leçon scan-1' })
    svc.suivreLAccueil('neuf', preparer({ uid: 'neuf' }))
    expect(voir({ uid: 'neuf' })).toMatchObject({ etat: 'suite', etapes: [{ quoi: '5 exercices' }] })
    svc.finirEtape({ uid: 'neuf' }, 2)
    expect(voir({ uid: 'neuf' })).toEqual({ etat: 'faite', etapes: [], minutes: 0 })
  })
  it('catalogue pas encore là et rien d’autre : null', () => expect(voir({ catalogue: null })).toBeNull())
})

describe('annonceDemain', () => {
  const annoncer = (p = {}) => svc.annonceDemain({ uid: 'lea', catalogue: CATALOGUE, classe: '3ème', lecons: [], agenda: { controles: [] }, revisions: [], maintenant: MAINTENANT, ...p })
  it('le contrôle de demain, sinon la séance que l’accueil proposera', () => {
    expect(annoncer({ agenda: { controles: [controle(1)] } })).toBe('ton contrôle de maths.')
    expect(annoncer({ lecons: [lecon('scan-1')] })).toBe('8 exercices sur « Leçon scan-1 », 5 minutes en tout.')
    expect(annoncer({ catalogue: null })).toBeNull()
  })
})

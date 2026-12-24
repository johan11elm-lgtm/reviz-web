import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { creerOutils, buildAgentRequest, OUTILS_AGENT, LIBELLES_OUTILS, traceCarte, chercherChapitres, classesVoisines, ouvertureAgent } from '../agent.js'

const programme = chemin => JSON.parse(readFileSync(join(process.cwd(), 'public/programme', chemin), 'utf8'))
const AUJ = '2026-11-03' // un mardi

function eleve(extra = {}) {
  return {
    agenda: async () => ({
      controles: [
        { id: 'c1', matiere: 'maths', titre: 'Pythagore', date: '2026-11-05', cree: '2026-10-30', chapitres: [{ id: 'theoreme-de-pythagore', titre: 'Racine carrée et théorème de Pythagore' }], classe: '4ème', programme: 'Maths' },
        { id: 'c0', matiere: 'svt', titre: 'Passé', date: '2026-10-20' },
      ],
    }),
    revisions: async () => [{ type: 'quiz', lessonId: 'prog-theoreme-de-pythagore', revisedAt: Date.parse('2026-11-02T17:00:00Z'), score: 4, total: 7 }],
    lecons: async () => [{ id: 'scan-1', titre: 'Les volcans de la Réunion', matiere: 'SVT', source: 'scan' }],
    lecon: async id => (id === 'scan-1' ? { metadata: { title: 'Les volcans de la Réunion', subject: 'SVT' }, aiData: { resume: { intro: 'Le Piton de la Fournaise est effusif.' } } } : null),
    catalogue: async cl => programme(`${cl}/index.json`),
    chapitre: async (cl, m, id) => programme(`${cl}/${m}/${id}.json`),
    erreurs: [{ lessonId: 'prog-theoreme-de-pythagore', titre: 'Racine carrée et théorème de Pythagore', matiere: 'maths', questions: ['Combien mesure AC ?'], at: Date.parse('2026-11-02T17:00:00Z') }],
    ...extra,
  }
}
const outils = (sources = eleve()) => creerOutils({ sources, level: { cycle: 'college', classe: '4ème' }, aujourdhui: AUJ })
const lire = r => JSON.parse(r.contenu)

describe('outils de lecture', () => {
  it('mes_controles : les contrôles à venir avec le plan calculé par l’appli', async () => {
    const [c] = lire(await outils().executer('mes_controles', {}))
    expect(c).toMatchObject({ id: 'c1', matiere: 'Maths', quand: 'dans 2 jours (jeudi 5 novembre)' })
    expect(c.plan.map(e => e.format_carte)).toEqual(['flashcards', 'erreurs', 'controle_blanc'])
    expect(c.plan[0].etat).toBe("à rattraper aujourd'hui")
    expect(c.preparation).toBe('Pas encore prêt')
  })

  it('mes_erreurs et mes_revisions : ce qui a été raté et fait, daté', async () => {
    const o = outils()
    expect(lire(await o.executer('mes_erreurs', {}))[0]).toMatchObject({ id: 'prog-theoreme-de-pythagore', quand: 'hier' })
    expect(lire(await o.executer('mes_revisions', {}))[0]).toMatchObject({ format: 'quiz', chapitre: 'Racine carrée et théorème de Pythagore', score: '4/7', quand: 'hier' })
  })

  it('chercher_chapitre : le programme de la classe et les cours scannés, à la racine près', async () => {
    const o = outils()
    const pyth = lire(await o.executer('chercher_chapitre', { recherche: 'pythagore' }))
    expect(pyth[0]).toMatchObject({ id: 'theoreme-de-pythagore', matiere: 'maths', type: 'programme' })
    const volcans = lire(await o.executer('chercher_chapitre', { recherche: 'volcans', matiere: 'svt' }))
    expect(volcans.map(v => v.id)).toEqual(expect.arrayContaining(['volcanisme', 'scan-1']))
  })

  it('lire_chapitre : le contenu relu, ou une erreur pour un id inconnu', async () => {
    const o = outils()
    expect((await o.executer('lire_chapitre', { id: 'prog-theoreme-de-pythagore' })).contenu).toContain('Racine carrée et théorème de Pythagore')
    expect((await o.executer('lire_chapitre', { id: 'scan-1' })).contenu).toContain('Piton de la Fournaise')
    expect((await o.executer('lire_chapitre', { id: 'nimporte' })).erreur).toBe(true)
  })
})

describe('cartes', () => {
  it('proposer_controle : une carte prête pour ajouterControle', async () => {
    const r = await outils().executer('proposer_controle', { matiere: 'svt', date: '2026-11-10', chapitres: ['volcanisme'] })
    expect(r.erreur).toBeUndefined()
    expect(r.carte).toMatchObject({
      type: 'controle', matiere: 'svt', date: '2026-11-10', jour: 'mardi 10 novembre', titre: 'Le volcanisme',
      chapitres: [{ id: 'volcanisme', titre: 'Le volcanisme' }], classe: '4ème', programme: 'SVT',
    })
    expect(r.contenu).toMatch(/toucher Ajouter/)
    expect(traceCarte(r.carte)).toBe('[carte : Contrôle de SVT du mardi 10 novembre à ajouter (Le volcanisme)]')
  })

  it('proposer_controle : refuse une date passée, un chapitre d’une autre matière, un doublon', async () => {
    const o = outils()
    expect((await o.executer('proposer_controle', { matiere: 'svt', date: '2026-11-02', chapitres: ['volcanisme'] })).erreur).toBe(true)
    expect((await o.executer('proposer_controle', { matiere: 'svt', date: '2026-11-10', chapitres: ['theoreme-de-pythagore'] })).contenu).toMatch(/Pas des chapitres de SVT/)
    expect((await o.executer('proposer_controle', { matiere: 'maths', date: '2026-11-05', chapitres: ['theoreme-de-pythagore'] })).contenu).toMatch(/déjà dans l'agenda \(id c1\)/)
    expect((await o.executer('proposer_controle', { matiere: 'svt', date: '2026-11-10', chapitres: [] })).erreur).toBe(true)
  })

  it('proposer_revision : chapitre, erreurs, contrôle blanc, et deux cartes au plus', async () => {
    const o = outils()
    const flash = await o.executer('proposer_revision', { format: 'flashcards', chapitre: 'theoreme-de-pythagore' })
    expect(flash.carte).toMatchObject({ format: 'flashcards', chapitre: { id: 'theoreme-de-pythagore' }, classe: '4ème', programme: 'Maths' })
    const err = await o.executer('proposer_revision', { format: 'erreurs', chapitre: 'theoreme-de-pythagore' })
    expect(err.carte).toMatchObject({ format: 'erreurs', lessonId: 'prog-theoreme-de-pythagore', sous: 'Racine carrée et théorème de Pythagore · 1 question' })
    expect((await o.executer('proposer_revision', { format: 'controle_blanc', controle: 'c1' })).erreur).toBe(true) // 3e carte
    expect((await outils().executer('proposer_revision', { format: 'controle_blanc', controle: 'c1' })).carte).toMatchObject({ controleId: 'c1' })
    expect((await outils().executer('proposer_revision', { format: 'controle_blanc', controle: 'c0' })).erreur).toBe(true) // passé
  })

  it('un outil inconnu ou une source qui plante : une erreur lisible, jamais une exception', async () => {
    expect((await outils().executer('effacer_tout', {})).erreur).toBe(true)
    const casse = outils(eleve({ agenda: async () => { throw new Error('réseau') } }))
    expect((await casse.executer('mes_controles', {})).erreur).toBe(true)
  })
})

describe('chercherChapitres (outil et recherche de l’accueil)', () => {
  it('programme et cours scannés, avec le nom de la matière dans le programme', () => {
    const r = chercherChapitres({ catalogue: programme('4eme/index.json'), lecons: [{ id: 'scan-1', titre: 'Les volcans de la Réunion', matiere: 'SVT' }], recherche: 'volcans' })
    expect(r[0]).toMatchObject({ id: 'volcanisme', programme: 'SVT', type: 'programme' })
    expect(r.map(x => x.id)).toContain('scan-1')
    expect(chercherChapitres({ catalogue: null, recherche: 'de la' })).toEqual([])
  })
})

describe('ouvertureAgent (Réviz IA parle la première)', () => {
  const hier = Date.parse('2026-11-02T17:00:00Z')
  const pythagore = { id: 'c1', matiere: 'maths', titre: 'Pythagore', date: '2026-11-05', cree: '2026-10-30', chapitres: [{ id: 'theoreme-de-pythagore', titre: 'Racine carrée et théorème de Pythagore' }], classe: '4ème', programme: 'Maths' }

  it('des questions ratées hier : Bats ton toi d’hier, 3 questions au plus', () => {
    const o = ouvertureAgent({ aujourdhui: AUJ, erreurs: [{ lessonId: 'prog-x', titre: 'Les fractions', questions: ['a', 'b', 'c', 'd'], at: hier }] })
    expect(o.texte).toBe("Hier, tu as raté 4 questions sur **Les fractions**. On les refait ? 3 questions, et tu bats ton toi d’hier.")
    expect(o.carte).toMatchObject({ format: 'defi', lessonId: 'prog-x', sous: 'Les fractions · 3 questions' })
  })

  it('sinon l’étape du jour du contrôle le plus proche, avec sa carte', () => {
    const o = ouvertureAgent({ aujourdhui: AUJ, controles: [pythagore] })
    expect(o.texte).toBe('Ton contrôle de maths est dans 2 jours. Tu as une étape à rattraper : **flashcards**.')
    expect(o.carte).toMatchObject({ format: 'flashcards', controleId: 'c1', etape: 'flash', chapitre: { id: 'theoreme-de-pythagore' }, classe: '4ème', programme: 'Maths' })
    // J-3 avec des erreurs anciennes sur le chapitre du contrôle : on les refait.
    const j3 = ouvertureAgent({ aujourdhui: AUJ, controles: [{ ...pythagore, plan: { flash: '2026-11-01' } }], erreurs: [{ lessonId: 'prog-theoreme-de-pythagore', titre: 'Pythagore', questions: ['a'], at: Date.parse('2026-10-25T10:00:00Z') }] })
    expect(j3.carte).toMatchObject({ format: 'erreurs', etape: 'quiz', lessonId: 'prog-theoreme-de-pythagore' })
  })

  it('rien de prévu aujourd’hui : rien à dire', () => {
    expect(ouvertureAgent({ aujourdhui: AUJ, controles: [{ ...pythagore, date: '2026-11-20' }] })).toBeNull()
    expect(ouvertureAgent({ aujourdhui: AUJ })).toBeNull()
  })
})

describe('requête', () => {
  it('outils, calendrier, et plus d’outil au dernier tour', () => {
    const r = buildAgentRequest({ level: { cycle: 'college', classe: '4ème' }, messages: [], aujourdhui: AUJ })
    expect(r.tools).toBe(OUTILS_AGENT)
    expect(r.system).toContain("aujourd'hui : mardi 3 novembre 2026")
    expect(r.tool_choice).toBeUndefined()
    expect(buildAgentRequest({ messages: [], aujourdhui: AUJ, dernierTour: true }).tool_choice).toEqual({ type: 'none' })
    for (const o of OUTILS_AGENT) expect(LIBELLES_OUTILS[o.name]).toBeTruthy()
  })
})

// Demande du 04/12 : un élève de 6e qui a un contrôle sur une notion de 5e ou de 4e doit trouver le chapitre.
describe('chapitres des autres classes', () => {
  const sixieme = (sources = eleve()) => creerOutils({ sources, level: { cycle: 'college', classe: '6ème' }, aujourdhui: AUJ })
  const cherche = async (o, recherche) => JSON.parse((await o.executer('chercher_chapitre', { recherche })).contenu)

  it('une notion absente de sa classe est trouvée dans une autre, marquée et préfixée', async () => {
    const r = await cherche(sixieme(), 'théorème de Pythagore')
    expect(r[0]).toMatchObject({ id: '4eme:theoreme-de-pythagore', autre_classe: '4ème', matiere: 'maths' })
  })

  it('les chapitres de sa classe restent en tête, les autres classes viennent après (3 au plus)', async () => {
    const r = await cherche(sixieme(), 'fractions')
    const premierAilleurs = r.findIndex(x => x.autre_classe)
    expect(r[0].autre_classe).toBeUndefined()
    expect(r.slice(premierAilleurs).every(x => x.autre_classe)).toBe(true)
    expect(r.filter(x => x.autre_classe).length).toBeLessThanOrEqual(3)
    expect(r.find(x => x.autre_classe).autre_classe).toBe('5ème')
  })

  it('le chapitre d’une autre classe se lit, et sa carte porte sa classe', async () => {
    const o = sixieme()
    const lu = await o.executer('lire_chapitre', { id: '4eme:theoreme-de-pythagore' })
    expect(lu.erreur).toBeUndefined()
    expect(lu.contenu).toContain('Pythagore')
    const { carte } = await o.executer('proposer_revision', { format: 'quiz', chapitre: '4eme:theoreme-de-pythagore' })
    expect(carte).toMatchObject({ classe: '4ème', chapitre: { id: 'theoreme-de-pythagore' } })
  })

  it('un contrôle sur un chapitre d’une autre classe garde cette classe ; pas de mélange de classes', async () => {
    const o = sixieme()
    const { carte } = await o.executer('proposer_controle', { matiere: 'maths', date: '2026-12-20', chapitres: ['4eme:theoreme-de-pythagore'] })
    expect(carte).toMatchObject({ classe: '4ème', chapitres: [{ id: 'theoreme-de-pythagore' }] })
    const melange = await o.executer('proposer_controle', { matiere: 'maths', date: '2026-12-21', chapitres: ['4eme:theoreme-de-pythagore', '5eme:fractions'] })
    expect(melange.erreur).toBe(true)
  })

  it('un chapitre qui porte le même identifiant qu’un chapitre de sa classe est écarté (même leçon, même progression)', async () => {
    const r = await cherche(sixieme(), 'décrire un mouvement')
    expect(r.some(x => x.id === 'decrire-un-mouvement')).toBe(true)
    expect(r.some(x => x.id === '5eme:decrire-un-mouvement')).toBe(false)
  })

  it('un id préfixé inconnu est refusé, sans retomber sur la classe de l’élève', async () => {
    expect((await sixieme().executer('lire_chapitre', { id: '5eme:nexiste-pas' })).erreur).toBe(true)
  })
})


describe('la séance du jour et la note visée (24/12)', () => {
  const seance = { etat: 'a_faire', etapes: [{ quoi: '8 exercices', chapitre: 'Les fractions' }, { quoi: '6 cartes', chapitre: 'Les fractions' }], minutes: 5 }

  it('ma_seance : où elle en est et la note visée, ou rien d’inventé', async () => {
    expect(lire(await outils(eleve({ seance, objectif: 'haut' })).executer('ma_seance', {}))).toMatchObject({ etat: 'à faire', minutes: 5, note_visee: 'viser 16 et plus' })
    expect(lire(await outils(eleve({ seance: { etat: 'faite', etapes: [], minutes: 0 } })).executer('ma_seance', {}))).toEqual({ etat: "déjà faite aujourd'hui" })
    expect(lire(await outils().executer('ma_seance', {})).etat).toMatch(/^inconnue/)
  })

  it('proposer_revision « seance » : la carte qui la lance, refusée si elle est faite', async () => {
    const r = await outils(eleve({ seance })).executer('proposer_revision', { format: 'seance' })
    expect(r.carte).toMatchObject({ type: 'revision', format: 'seance', titre: 'Ta séance du jour', sous: '8 exercices · Les fractions · 5 min' })
    expect(traceCarte(r.carte)).toContain('Ta séance du jour')
    expect((await outils(eleve({ seance: { etat: 'faite', etapes: [], minutes: 0 } })).executer('proposer_revision', { format: 'seance' })).erreur).toBe(true)
    expect((await outils().executer('proposer_revision', { format: 'seance' })).erreur).toBe(true)
  })

  it('Réviz IA parle la première : la séance du jour, après les erreurs d’hier et le plan du contrôle', () => {
    const o = ouvertureAgent({ aujourdhui: AUJ, seance })
    expect(o.texte).toContain('**8 exercices** sur «\u00a0Les fractions\u00a0», puis 6 cartes')
    expect(o.carte.format).toBe('seance')
    expect(ouvertureAgent({ aujourdhui: AUJ, seance, erreurs: [{ lessonId: 'prog-x', titre: 'X', questions: ['a'], at: Date.parse('2026-11-02T17:00:00Z') }] }).carte.format).not.toBe('seance')
    expect(ouvertureAgent({ aujourdhui: AUJ, seance: { ...seance, etat: 'faite', etapes: [] } })).toBeNull()
  })
})

describe('Réviz IA au lycée', () => {
  const terminale = { cycle: 'lycee', classe: 'Terminale' }

  it('parle à un lycéen, pas à un collégien', () => {
    const { system } = buildAgentRequest({ level: terminale, messages: [], aujourdhui: AUJ })
    expect(system).toContain('lycéen')
    expect(system).toContain('programme du lycée')
    expect(system).not.toContain('collège')
  })

  it('un collégien n’est pas envoyé au lycée ; un lycéen peut reprendre une notion de collège', () => {
    expect(classesVoisines('6ème')).toEqual(['5ème', '4ème', '3ème'])
    expect(classesVoisines('3ème')).not.toContain('2nde')
    expect(classesVoisines('2nde')).toEqual(expect.arrayContaining(['3ème', '1ère']))
  })

  it('prépare un contrôle de philosophie', async () => {
    const o = creerOutils({ sources: eleve(), level: terminale, aujourdhui: AUJ })
    const id = programme('terminale/index.json').matieres.find(m => m.slug === 'philosophie').chapitres[0].id
    const r = await o.executer('proposer_controle', { matiere: 'philosophie', date: '2026-11-10', chapitres: [id] })
    expect(r.erreur).toBeUndefined()
    expect(r.carte).toMatchObject({ matiere: 'philosophie' })
  })
})

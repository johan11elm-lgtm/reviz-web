import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { fermerVersAccueil, fermerVersFiche, versExercice } from '../utils/navigation'
import { recordRevision, markRevisionDone, loadRevisions } from '../services/revisionService'
import { loadLessons } from '../services/historyService'
import { getCardState, countDueCards } from '../services/srsService'
import { Pantin } from '../components/Pantin'
import { Mascot } from '../components/Mascot'
import { SignalerReponse } from '../components/SignalerReponse'
import { Etincelles } from '../components/Etincelles'
import { BulleReviz } from '../components/reviz/BulleReviz'
import { RouteSerie } from '../components/reviz/RouteSerie'
import { MissingLessonState } from '../components/MissingLessonState'
import { FormatFeedback } from '../components/FormatFeedback'
import { MontreParent } from '../components/MontreParent'
import { InviterFin } from '../components/InviterFin'
import { RappelDemain } from '../components/RappelDemain'
import { ControleDemande } from '../components/ControleDemande'
import { FinSeance, useSeanceDuJour } from '../components/FinSeance'
import { CoachChat } from '../components/CoachChat'
import { ComprendreErreurs } from '../components/ComprendreErreurs'
import { useAuth } from '../context/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { teinteMatiere, varsTeinte } from '../utils/teinteMatiere'
import { nbsp } from '../utils/typography'
import { track } from '../services/statsService'
// Les jeux en plein écran partagent leurs styles (fond, route, boutons à tranche) avec les Flashcards.
import './Flashcards.css'
import './Quiz.css'
import { mesurer } from '../services/mesure'
import { questionsPremiere } from '../utils/premiereRevision'
import { noterErreurs, erreursDe, erreursNoteesLe } from '../services/erreursService'
import { jourParis } from '../utils/retour'
import { useCombo } from '../hooks/useCombo'
import { PastilleCombo, BilanXp } from '../components/xp/Xp'
import { gainDeSeance } from '../services/xpService'
import { xpSeance, BAREME } from '../utils/xp'

// ---- DONNÉES : localStorage (IA) > état vide (mock réservé au dev) ----
function getQuestions() {
  try {
    const ai = JSON.parse(localStorage.getItem('reviz-ai-data') || 'null')
    if (ai?.quiz?.length > 0) return ai.quiz
  } catch { /* ignore */ }
  // En prod, pas de leçon = état vide honnête — jamais le mock « Pythagore ».
  if (!import.meta.env.DEV) return null
  return [
    { question: "Dans un triangle rectangle, quel est le côté opposé à l'angle droit ?", choices: ["Le côté adjacent", "L'hypoténuse", "La médiane", "Le côté opposé"], correct: 1, explanation: "L'hypoténuse est toujours le côté le plus long, situé en face de l'angle droit." },
    { question: "Quelle est la formule du théorème de Pythagore ?", choices: ["a + b = c", "a² - b² = c²", "a² + b² = c²", "2a + 2b = c"], correct: 2, explanation: "Le carré de l'hypoténuse (c) est égal à la somme des carrés des deux autres côtés (a et b)." },
    { question: "Dans un triangle rectangle de côtés 3 et 4, quelle est la longueur de l'hypoténuse ?", choices: ["7", "5", "6", "√7"], correct: 1, explanation: "√(3² + 4²) = √(9 + 16) = √25 = 5. C'est le fameux triangle 3-4-5 !" },
    { question: "Le théorème de Pythagore s'applique à quel type de triangle ?", choices: ["Rectangle seulement", "Isocèle seulement", "Équilatéral seulement", "Tous les triangles"], correct: 0, explanation: "Le théorème ne s'applique qu'aux triangles rectangles, qui possèdent un angle de 90°." },
    { question: "Un triangle a des côtés 5, 12 et 13. Est-il rectangle ?", choices: ["Oui, car 5² + 12² = 13²", "Non, car 5 + 12 ≠ 13", "Oui, car c'est le plus grand", "Impossible à savoir"], correct: 0, explanation: "25 + 144 = 169 = 13². La réciproque du théorème confirme qu'il est bien rectangle." },
    { question: "Si l'hypoténuse vaut 10 et un côté vaut 6, quelle est la longueur de l'autre côté ?", choices: ["4", "6", "8", "√136"], correct: 2, explanation: "a = √(10² - 6²) = √(100 - 36) = √64 = 8." },
    { question: "Quelle est la valeur de c si a = 5 et b = 12 ?", choices: ["17", "√119", "√61", "13"], correct: 3, explanation: "c = √(5² + 12²) = √(25 + 144) = √169 = 13." },
    { question: "À quoi sert la réciproque du théorème de Pythagore ?", choices: ["Vérifier si un triangle est rectangle", "Calculer l'aire d'un triangle", "Trouver les angles", "Calculer le périmètre"], correct: 0, explanation: "Si a² + b² = c², alors le triangle est nécessairement rectangle en C." },
  ]
}

const LETTRES = ['A', 'B', 'C', 'D']
function getLessonTitle(fallback = 'Ta leçon') {
  try { return JSON.parse(localStorage.getItem('reviz-ai-data') || 'null')?.metadata?.title || fallback }
  catch { return fallback }
}
const lireAi = () => { try { return JSON.parse(localStorage.getItem('reviz-ai-data') || 'null') ?? {} } catch { return {} } }

// Ce que dit Réviz : avant de répondre, puis en alternance selon la réponse.
const AVANT = ['Lis bien les 4 réponses.', 'Une seule est juste.']
const JUSTE = [['Exact.', 'Tu tiens cette règle.'], ['Bien joué.', 'C’est la bonne réponse.'], ['Juste.', 'On garde ce rythme.']]
const FAUX = [['Pas cette fois.', 'Lis la correction, elle va t’aider.'], ['Presque.', 'Regarde la règle juste en dessous.']]

const Croix = ({ taille = 20 }) => (
  <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
)
const Coche = ({ taille = 16 }) => (
  <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
const Fleche = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)

export default function Quiz() {
  // Décision stable pour toute la vie du composant (rules-of-hooks safe).
  const [hasData] = useState(() => getQuestions() !== null)
  const location = useLocation()
  if (!hasData) return <MissingLessonState title="Quiz" />
  // « Refaire mes erreurs » change seulement ?erreurs=1 : une nouvelle session repart de zéro.
  return <QuizSession key={location.search} />
}

/**
 * Quiz corrigé (handoff Claude Design du 21/10) : un jeu en plein écran. Toucher une réponse
 * valide ; la bonne passe en vert, la mauvaise choisie en orange, les autres se replient et la
 * correction apparaît (« Pourquoi ? » ouvre Réviz IA pré-rempli après une erreur). En fin de quiz,
 * le score est enregistré (fiche chapitre), avec le parcours et les questions à revoir.
 */
function QuizSession() {
  const isDesktop = useIsDesktop()
  const navigate = useNavigate()
  const location = useLocation()
  const { isGuest, currentUser } = useAuth()
  const uid = currentUser?.uid ?? null
  useEffect(() => { mesurer('format_ouvert', { format: 'quiz' }) }, [])
  // Première révision guidée (fin de la découverte) : 5 questions, puis l'accueil.
  const [premiere] = useState(() => new URLSearchParams(location.search).get('premiere') === '1')
  // ?erreurs=1 : seulement les questions ratées de cette leçon (services/erreursService), s'il y en a.
  // ?defi=1 en plus : « Bats ton toi d'hier », trois d'entre elles, puis la comparaison avec la
  // dernière fois (où elles étaient toutes ratées). Proposé par l'accueil, Réviz IA et le mail J+1.
  const [modeDefi] = useState(() => new URLSearchParams(location.search).get('defi') === '1')
  const [modeErreurs] = useState(() => modeDefi || new URLSearchParams(location.search).get('erreurs') === '1')
  const [defiDepuis] = useState(() => {
    const le = erreursNoteesLe(uid, localStorage.getItem('reviz-current-lesson-id'))
    return le && jourParis(new Date(le)) === jourParis(new Date(Date.now() - 86_400_000)) ? 'Hier' : 'La dernière fois'
  })
  // En séance du jour (?seance=1 ou 2) : le nombre de questions annoncé, puis la suite de la séance.
  const duJour = useSeanceDuJour()
  const questions = useMemo(() => {
    const toutes = getQuestions()
    if (premiere) return questionsPremiere(toutes)
    if (modeErreurs) {
      const ratees = new Set(erreursDe(uid, localStorage.getItem('reviz-current-lesson-id')))
      const filtre = toutes.filter(q => ratees.has(q.question))
      if (filtre.length) return modeDefi ? filtre.slice(0, 3) : duJour ? filtre.slice(0, duJour.etape.nb) : filtre
    }
    return duJour ? toutes.slice(0, duJour.etape.nb) : toutes
  }, [premiere, modeErreurs, modeDefi, uid, duJour])
  useEffect(() => { if (modeDefi) track('defi_ouvert', { depuis: new URLSearchParams(location.search).get('depuis') }) }, [])
  const ai = useMemo(() => lireAi(), [])
  const lessonTitle = useMemo(() => getLessonTitle(), [])
  const matiere = ai.metadata?.subject || ''
  const teinte = teinteMatiere(matiere)
  const coachLessonId = useMemo(() => localStorage.getItem('reviz-current-lesson-id'), [])
  const iaDispo = !!coachLessonId && !isGuest

  const [idx, setIdx] = useState(0)
  const [reponses, setReponses] = useState(() => questions.map(() => null))
  const [fin, setFin] = useState(false)
  const [coach, setCoach] = useState(null) // question pré-remplie pour Réviz IA
  const combo = useCombo()
  const [gain, setGain] = useState(null) // XP de la séance, calculée à la dernière question

  const q = questions[idx]
  const choix = reponses[idx]
  const repondu = choix !== null
  const juste = repondu && choix === q.correct
  const nbJustes = reponses.filter((r, i) => r !== null && r === questions[i].correct).length
  const nbRepondues = reponses.filter(r => r !== null).length
  const notes = reponses.map((r, i) => (r === null ? null : r === questions[i].correct ? 'juste' : 'faux'))
  const derniere = idx === questions.length - 1

  function repondre(i) {
    if (repondu || fin) return
    setReponses(rs => rs.map((r, k) => (k === idx ? i : r)))
    if (i === q.correct) combo.bonne()
    else combo.faute()
  }
  function suivante() {
    if (!repondu) return
    if (derniere) {
      // Le quiz terminé compte comme fait, avec son score (fiche chapitre : « 6 / 7 au quiz »).
      const { max, paliers } = combo.instantane()
      const g = gainDeSeance(uid, xpSeance({ bonnes: nbJustes, total: questions.length, paliers }))
      recordRevision('quiz', { score: nbJustes, total: questions.length, xp: g.xp, bonnes: nbJustes, comboMax: max })
      markRevisionDone('quiz', { score: nbJustes, total: questions.length })
      setGain(g)
      noterErreurs(uid, coachLessonId, questions, reponses)
      track('quiz_termine', { source: coachLessonId?.startsWith('prog-') ? 'programme' : 'scan' })
      if (modeDefi) track('defi_termine', { score: nbJustes, total: questions.length })
      if (premiere) mesurer('premiere_revision', { etape: 'terminee', score: nbJustes, total: questions.length })
      setFin(true)
      return
    }
    setIdx(i => i + 1)
  }
  function refaire() {
    setReponses(questions.map(() => null))
    setIdx(0)
    setFin(false)
    setGain(null)
    combo.remettre()
  }
  const demanderPourquoi = () => {
    const bonne = q.choices[q.correct], prise = q.choices[choix]
    const juste = choix === q.correct
    mesurer('pourquoi', { lieu: 'quiz', verdict: juste ? 'juste' : 'faux' })
    // Même juste (11/11, repris de Knowunity) : une bonne réponse trouvée au hasard s'explique aussi.
    setCoach(juste
      ? `J'ai répondu « ${bonne} » à la question « ${q.question} », et c'est juste. Tu peux m'expliquer pourquoi c'est la bonne réponse ?`
      : `Pourquoi « ${prise} » est faux à la question « ${q.question} » ? La bonne réponse est « ${bonne} ».`)
  }

  // Clavier (ordinateur) : 1-4 ou A-D pour répondre, Entrée pour passer à la suite.
  useEffect(() => {
    if (fin || coach) return undefined
    function onKey(e) {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      if (!repondu) {
        const i = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 }[String(e.key).toLowerCase()]
        if (i !== undefined && i < q.choices.length) { e.preventDefault(); repondre(i) }
      } else if (e.key === 'Enter') { e.preventDefault(); suivante() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Ce que dit Réviz.
  const pct = nbJustes / questions.length
  const lignes = fin && premiere
    ? ['Ta première révision est faite.', pct >= 0.6 ? 'Tu pars avec une longueur d’avance.' : 'Les erreurs, on les revoit ensemble.']
    : fin && modeDefi
    ? nbJustes === questions.length ? ['Tu as battu ton toi d’hier.', 'Ces questions-là sont rangées.']
      : nbJustes > 0 ? ['Mieux que la dernière fois.', 'Le reste, on le reprend demain.']
      : ['Pas encore cette fois.', 'On les reprend demain, ça va rentrer.']
    : fin
    ? pct >= 0.8 ? ['Très beau score.', 'Ce chapitre est presque maîtrisé.']
      : pct >= 0.5 ? ['C’est un bon début.', 'Revois les erreurs, puis retente.']
      : ['On reprend ensemble.', 'Revois les erreurs, puis retente.']
    : !repondu ? AVANT
    : juste ? JUSTE[idx % JUSTE.length] : FAUX[idx % FAUX.length]
  const pantin = useRef(null)
  const [parle, setParle] = useState(false)
  const texte = lignes.join('\n')
  useEffect(() => { if (parle) pantin.current?.dire(texte) }, [texte, parle])
  useEffect(() => {
    if (!repondu || fin) return
    pantin.current?.expression(juste ? 'fier' : 'content')
  }, [repondu, juste, fin])
  useEffect(() => {
    let t
    const essai = () => { t = setTimeout(() => (document.hidden ? essai() : setParle(true)), 4000) }
    essai()
    return () => clearTimeout(t)
  }, [])

  const fermer = () => (premiere ? navigate('/', { replace: true }) : duJour ? fermerVersAccueil(navigate, location) : fermerVersFiche(navigate, location))
  const boutonFermer = isDesktop
    ? <button type="button" className="fc-fermer fc-fermer--pilule" onClick={fermer}><Croix taille={18} />Fermer</button>
    : <button type="button" className="fc-fermer" onClick={fermer} aria-label="Fermer"><Croix /></button>
  const deco = (
    <>
      <span className="fc-decors" aria-hidden="true">
        <span className="fc-deco fc-deco--a" />
        <span className="fc-deco fc-deco--b" />
        <span className="fc-point" />
      </span>
      <span className="fc-grain" aria-hidden="true" />
    </>
  )
  const reviz = (taille, expression = 'content', entree) => (
    <div className="qz-reviz">
      {fin && pct >= 0.8 && <span className="qz-anneaux" aria-hidden="true"><i /><i /><i /></span>}
      <BulleReviz key={texte} lignes={lignes} parle={parle} className="qz-bulle" />
      <Pantin
        key={fin ? 'fin' : 'jeu'}
        ref={pantin}
        size={taille}
        expression={expression}
        entree={entree}
        repli={null}
        onEntree={() => setParle(true)}
        onClick={() => pantin.current?.geste('saut')}
        label="Réviz, ta mascotte"
      />
    </div>
  )
  const coachChat = coach && coachLessonId && (
    <CoachChat isOpen onClose={() => setCoach(null)} lessonId={coachLessonId} lessonTitle={lessonTitle} prefill={coach} />
  )

  // ── Fin du quiz ──
  if (fin) {
    const total = ai.flashcards?.length ?? 0
    let vues = 0
    if (coachLessonId) for (let i = 0; i < total; i++) if (getCardState(coachLessonId, i)) vues++
    const cartesFaites = !!coachLessonId && total > 0 && vues === total && countDueCards(coachLessonId, total) === 0
    const resumeLu = !!coachLessonId && loadRevisions().some(r => r.lessonId === coachLessonId && r.type === 'resume')
    const etapes = [
      { id: 'resume', nom: 'Résumé', fait: resumeLu },
      { id: 'flashcards', nom: 'Flashcards', fait: cartesFaites },
      { id: 'quiz', nom: 'Quiz', fait: true },
    ]
    const nbFaites = etapes.filter(e => e.fait).length
    const erreurs = questions.map((qq, i) => ({ qq, i, r: reponses[i] })).filter(e => e.r !== e.qq.correct)
    const score = (
      <div className="qz-score-fin">
        <span className="qz-surtitre">{modeDefi ? 'Bats ton toi d’hier' : 'Quiz terminé'}</span>
        <span className="qz-score-grand">{nbJustes}<small> / {questions.length}</small></span>
        <span className="qz-score-legende">{nbJustes > 1 ? 'bonnes réponses' : 'bonne réponse'}</span>
        {/* Toi contre toi : ces questions étaient toutes ratées la dernière fois. */}
        {modeDefi && (
          <span className="qz-defi" aria-label={`${defiDepuis} : 0 sur ${questions.length}. Aujourd’hui : ${nbJustes} sur ${questions.length}.`}>
            <span><small>{defiDepuis}</small><b>0 / {questions.length}</b></span>
            <span className="qz-defi-fleche" aria-hidden="true"><Fleche /></span>
            <span className={nbJustes > 0 ? 'is-mieux' : ''}><small>Aujourd’hui</small><b>{nbJustes} / {questions.length}</b></span>
          </span>
        )}
      </div>
    )
    const comprendre = (
      <ComprendreErreurs erreurs={erreurs.map(({ qq, r }) => ({ question: qq.question, bonne: qq.choices[qq.correct], prise: r === null ? null : qq.choices[r] }))}
        lessonId={coachLessonId} titre={lessonTitle} format="quiz"
        suite={duJour || premiere ? { nom: 'Continuer ma séance' } : { nom: 'Refaire mes erreurs', action: () => navigate('/quiz?erreurs=1', { replace: true, state: location.state }) }} />
    )
    const pastilles = (
      <div className="qz-pastilles">
        <span className="qz-enregistre"><i><Coche taille={12} /></i>{isDesktop ? 'Score enregistré sur la fiche chapitre' : 'Score enregistré'}</span>
      </div>
    )
    const parcours = (
      <section className="qz-carte" aria-labelledby="qz-titre-parcours">
        <div className="qz-carte-tete">
          <h2 id="qz-titre-parcours" className="qz-titre2">Ton parcours</h2>
          <span className={`qz-parcours-compte${nbFaites === 3 ? ' is-fini' : ''}`}>{nbFaites} / 3{nbFaites === 3 ? ' · chapitre terminé' : ''}</span>
        </div>
        <ol className="qz-etapes">
          {etapes.map(e => (
            <li key={e.id} className={e.fait ? 'is-fait' : ''}>
              <span className="qz-etape-rond">{e.fait ? <Coche taille={20} /> : null}</span>
              <span className="qz-etape-nom">{e.nom}</span>
            </li>
          ))}
        </ol>
        <span className="qz-sep" aria-hidden="true" />
        <span className="qz-reponses-titre">Tes réponses</span>
        <RouteSerie notes={notes} idx={-1} recap />
      </section>
    )
    const aRevoir = erreurs.length > 0 && (
      <section className="qz-revoir" aria-labelledby="qz-titre-revoir">
        <h2 id="qz-titre-revoir" className="qz-titre2">À revoir</h2>
        <div className="qz-revoir-liste">
          {erreurs.map(({ qq, i, r }) => (
            <div key={i} className="qz-carte qz-erreur">
              <span className="qz-erreur-num">Question {i + 1}</span>
              <p className="qz-erreur-q">{nbsp(qq.question)}</p>
              <div className="qz-erreur-pastilles">
                {r !== null && <span className="qz-pill qz-pill--faux">Ta réponse : {qq.choices[r]}</span>}
                <span className="qz-pill qz-pill--juste">Bonne réponse : {qq.choices[qq.correct]}</span>
              </div>
              {qq.explanation && <p className="qz-erreur-correction">{nbsp(qq.explanation)}</p>}
            </div>
          ))}
        </div>
      </section>
    )
    const lecon = coachLessonId ? loadLessons().find(l => l.id === coachLessonId) ?? null : null
    // Une demande à la fois : le contrôle d'abord ; sinon (ou après « Pas de contrôle prévu »),
    // « Invite un ami » (11/11, jamais à la première séance) et le rappel de 17 h.
    const montre = duJour ? <FinSeance n={duJour.n} score={nbJustes} total={questions.length} lecon={lecon} /> : <><ControleDemande lieu={premiere ? 'fin_accueil' : 'fin_seance'} apres={<>{!premiere && <InviterFin score={nbJustes} total={questions.length} />}<RappelDemain /></>} /><MontreParent score={nbJustes} total={questions.length} lecon={lecon} /></>
    const boutons = premiere ? (
      <div className="qz-fin-actions">
        <button type="button" className="fc-btn fc-btn--orange rv-bandes" onClick={fermer}>Continuer</button>
        <button type="button" className="fc-btn fc-btn--blanc rv-bandes rv-bandes--clair" onClick={() => fermerVersFiche(navigate, location)}>Voir tout le chapitre</button>
      </div>
    ) : (
      <div className="qz-fin-actions">
        {erreurs.length > 0
          ? <button type="button" className="fc-btn fc-btn--orange rv-bandes" onClick={() => navigate(`/quiz?erreurs=1`, { replace: true, state: location.state })}>Refaire mes erreurs</button>
          : <button type="button" className="fc-btn fc-btn--orange rv-bandes" onClick={refaire}>Refaire le quiz</button>}
        {erreurs.length > 0 && <button type="button" className="fc-btn fc-btn--blanc rv-bandes rv-bandes--clair" onClick={refaire}>Tout le quiz</button>}
        {erreurs.length > 0 && total > 0 && (
          <button type="button" className="fc-btn fc-btn--blanc rv-bandes rv-bandes--clair" onClick={() => versExercice(navigate, location, '/flashcards')}>Revoir les cartes</button>
        )}
      </div>
    )
    return (
      <div className={`app app--no-halo quiz-page fc-page qz-page qz-page--fin${isDesktop ? ' app--large fc-page--large qz-page--large' : ''}`} style={varsTeinte(teinte)}>
        {deco}
        <div className="fc-ecran qz-ecran-fin">
          <div className="fc-haut-gauche">{boutonFermer}</div>
          {isDesktop ? (
            <div className="qz-fin-grille">
              <div className="qz-fin-gauche">{score}{comprendre}{reviz(220, 'fier', 'saut')}{pastilles}</div>
              <div className="qz-fin-droite">{duJour ? <>{montre}<BilanXp gain={gain} uid={uid} /></> : <><BilanXp gain={gain} uid={uid} />{montre}</>}{duJour ? <>{parcours}{aRevoir}</> : premiere ? <>{boutons}{aRevoir}</> : <>{parcours}{aRevoir}{boutons}<FormatFeedback format="quiz" question="Ce quiz t'a aidé ?" /><button type="button" className="fc-lien" onClick={fermer}>Retour au chapitre</button></>}</div>
            </div>
          ) : (
            <>
              {score}
              {reviz(170, 'fier', 'saut')}
              {pastilles}
              {comprendre}
              {duJour ? <>{montre}<BilanXp gain={gain} uid={uid} /></> : <><BilanXp gain={gain} uid={uid} />{montre}</>}
              {duJour ? <>{parcours}{aRevoir}</> : premiere ? <>{boutons}{aRevoir}</> : (
                <>
                  {parcours}
                  {aRevoir}
                  {boutons}
                  <FormatFeedback format="quiz" question="Ce quiz t'a aidé ?" />
                  <button type="button" className="fc-lien" onClick={fermer}>Retour au chapitre</button>
                </>
              )}
            </>
          )}
        </div>
        {coachChat}
      </div>
    )
  }

  // ── Question et correction ──
  const classeChoix = i => (!repondu ? '' : i === q.correct ? ' is-juste' : i === choix ? ' is-faux' : ' is-autre')
  const reponsesBloc = (
    <div className="qz-choix" role="group" aria-label="Réponses" key={`reponses-${idx}`}>
      {q.choices.map((c, i) => (
        <button key={i} type="button" className={`qz-choix-btn rv-entre${classeChoix(i)}`} style={{ '--i': i + 1 }} onClick={() => repondre(i)} disabled={repondu}
          aria-label={`${LETTRES[i]} : ${c}${repondu && i === q.correct ? ', bonne réponse' : ''}${repondu && i === choix && i !== q.correct ? ', ta réponse' : ''}`}>
          <span className="qz-lettre" aria-hidden="true">
            {repondu && i === q.correct ? <Coche /> : repondu && i === choix ? <Croix taille={16} /> : isDesktop ? i + 1 : LETTRES[i]}
          </span>
          <span className="qz-choix-txt">{nbsp(c)}</span>
          {repondu && (i === q.correct || i === choix) && (
            <span className="qz-choix-mention">{i === choix ? 'Ta réponse' : 'Bonne réponse'}</span>
          )}
        </button>
      ))}
    </div>
  )
  // Feuille de correction, comme chez Nomad : turquoise si c'est juste, rose sinon, avec le bouton
  // pour continuer. Sur téléphone, elle reste collée en bas de l'écran.
  const correction = repondu && (
    <div className={`qz-correction${juste ? ' is-juste' : ' is-faux'}`} role="status">
      <div className="qz-correction-haut">
        <span className="qz-correction-perso" aria-hidden="true">
          <span className={`qz-correction-reviz ${juste ? 'rv-saut' : 'rv-secousse'}`}><Mascot icone={false} pose={juste ? 'celebration' : 'confused'} size={isDesktop ? 60 : 52} alt="" /></span>
          {juste && <Etincelles r0={32} r1={46} />}
        </span>
        <span className="qz-verdict">{juste ? 'Bonne réponse' : 'Pas tout à fait'}</span>
      </div>
      {q.explanation && <p className="qz-correction-txt">{nbsp(q.explanation)}</p>}
      {/* Une question mal posée se signale (11/11), entière, pour être relue. */}
      {!isGuest && currentUser && (
        <SignalerReponse key={idx} type="quiz" format="qcm" lessonId={coachLessonId} className="qz-signaler" question={q.question}
          reponse={JSON.stringify({ question: q.question, choices: q.choices, correct: q.correct, explanation: q.explanation })} />
      )}
      {iaDispo && (
        <button type="button" className={`qz-pourquoi${juste ? ' qz-pourquoi--juste' : ''}`} onClick={demanderPourquoi}>
          <span className="qz-ia-anneau" aria-hidden="true"><span><Mascot pose="coach" size={juste ? 24 : 30} alt="" /></span></span>
          {juste ? 'Pourquoi c’est juste ?' : 'Pourquoi ? Demande à Réviz IA'}
        </button>
      )}
      <button type="button" className="qz-suivante rv-bandes" onClick={suivante}>
        {derniere ? 'Voir mon score' : 'Question suivante'}<Fleche />{isDesktop && <kbd>Entrée</kbd>}
      </button>
    </div>
  )
  const progression = (idx + (repondu ? 1 : 0)) / questions.length
  const barre = (
    <div className="qn-haut">
      {boutonFermer}
      <span className="qn-barre" aria-hidden="true"><i style={{ width: `${Math.max(progression * 100, 3)}%` }} /></span>
      <PastilleCombo combo={combo.combo} casse={combo.casse} palier={combo.palier} />
      <span className="qz-pastille-score" aria-label={`${nbJustes} bonnes réponses sur ${nbRepondues}`}>
        <i><Coche taille={12} /></i>{nbJustes} / {nbRepondues}
      </span>
    </div>
  )
  const enTete = (
    <div className="qn-tete">
      <span className="qn-tete-titre">Quiz · {lessonTitle}</span>
      <span className="qn-tete-compte" aria-live="polite">Question {idx + 1} sur {questions.length}</span>
    </div>
  )
  const carteQuestion = (
    <div className="qn-question-carte rv-entre" key={`question-${idx}`}>
      <h1 className="qz-question">{nbsp(q.question)}</h1>
    </div>
  )

  return (
    <div className={`app app--no-halo quiz-page fc-page qz-page qn-page${isDesktop ? ' app--large fc-page--large qn-page--large' : ''}`}>
      {isDesktop ? (
        <div className="qn-ecran">
          <div className="qn-colonne">
            {barre}
            {enTete}
            {carteQuestion}
            {reponsesBloc}
            {correction}
          </div>
          <aside className="qn-cote">
            <div className="qn-infos">
              <span className="qn-infos-titre">Score</span>
              <span className="qz-score-cours">{nbJustes} / {nbRepondues || 0}</span>
              <span className="qz-score-sous">{nbJustes > 1 ? 'bonnes réponses' : 'bonne réponse'}</span>
              <span className="qz-segments" aria-hidden="true">{notes.map((n, i) => <i key={i} className={n ? `is-${n}` : ''} />)}</span>
              <span className="qz-score-sous">+{nbJustes * BAREME.bonneReponse} XP pour l’instant</span>
              <span className="qn-infos-titre qn-infos-titre--2">Raccourcis</span>
              <span className="fc-touche"><kbd>1</kbd><kbd>4</kbd>Répondre</span>
              <span className="fc-touche"><kbd>Entrée</kbd>Question suivante</span>
            </div>
          </aside>
        </div>
      ) : (
        <div className="qn-ecran qz-ecran">
          {barre}
          {enTete}
          {carteQuestion}
          {reponsesBloc}
          {correction}
        </div>
      )}
      {coachChat}
    </div>
  )
}

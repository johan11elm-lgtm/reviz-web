import { useState, useEffect, useMemo, useRef } from 'react'
import { useNavigate, useLocation, Navigate } from 'react-router-dom'
import { fermerVersAccueil, fermerVersFiche, versExercice } from '../utils/navigation'
import { recordRevision, markRevisionDone, loadRevisions } from '../services/revisionService'
import { Mascot } from '../components/Mascot'
import { SignalerReponse } from '../components/SignalerReponse'
import { Etincelles } from '../components/Etincelles'
import { MissingLessonState } from '../components/MissingLessonState'
import { CoachChat } from '../components/CoachChat'
import { ComprendreErreurs } from '../components/ComprendreErreurs'
import { useAuth } from '../context/AuthContext'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { nbsp } from '../utils/typography'
import { construireSeance } from '../utils/exercicesChapitre'
import { FORMATS, NOMS_FORMATS } from './exercices/formats'
import { mesurer } from '../services/mesure'
import { useCombo } from '../hooks/useCombo'
import { PastilleCombo, BilanXp } from '../components/xp/Xp'
import { apresSeance as noteApresSeance } from '../services/demandeDeNote'
import { gainDeSeance } from '../services/xpService'
import { xpSeance } from '../utils/xp'
import { noterErreurs } from '../services/erreursService'
import { SEANCE_ACCUEIL, TITRE_DECOUVERTE, SOURCE_DECOUVERTE } from '../utils/seanceAccueil'
import { track } from '../services/statsService'
import { MontreParent } from '../components/MontreParent'
import { InviterFin } from '../components/InviterFin'
import { RappelDemain } from '../components/RappelDemain'
import { ControleDemande } from '../components/ControleDemande'
import { FinSeance, useSeanceDuJour } from '../components/FinSeance'
import { loadLessons } from '../services/historyService'
import { limiteExercicesAtteinte } from '../utils/limiteExercices'
import { LimiteAtteinte, CadeauEssaiPlus } from '../components/revizplus/RevizPlusOffre'
// Même écran de jeu que le quiz : fond, barre du haut, feuille de correction, écran de fin.
import './Flashcards.css'
import './Quiz.css'
import './Exercices.css'

const lireAi = () => { try { return JSON.parse(localStorage.getItem('reviz-ai-data') || 'null') } catch { return null } }

const Croix = ({ taille = 20 }) => (
  <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
)
const Coche = ({ taille = 16 }) => (
  <svg viewBox="0 0 24 24" width={taille} height={taille} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
const Fleche = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)

// De la séance d'accueil à la deuxième étape de la séance du jour, seule l'adresse change : la page repart de zéro.
export default function Exercices() {
  const q = new URLSearchParams(useLocation().search)
  return <PageExercices key={`${q.get('premiere')}-${q.get('seance')}`} />
}

function PageExercices() {
  const location = useLocation()
  // En séance du jour (?seance=1 ou 2), une séance plus courte : le nombre d'exercices annoncé.
  const duJour = useSeanceDuJour()
  const [ai] = useState(lireAi)
  // ?graine=… rejoue une séance précise (tests, lien de démonstration) ; sinon une séance neuve.
  const [graine, setGraine] = useState(() => {
    const g = Number(new URLSearchParams(location.search).get('graine'))
    return Number.isFinite(g) && g > 0 ? g : Date.now()
  })
  // ?premiere=1 : la première révision, juste après l'inscription (Onboarding) : la séance
  // d'accueil, 3 exercices écrits à la main, sans chapitre (utils/seanceAccueil.js).
  const [premiere] = useState(() => new URLSearchParams(location.search).get('premiere') === '1')
  const seance = useMemo(() => (premiere ? SEANCE_ACCUEIL : construireSeance(ai, { graine, ...(duJour ? { nombre: duJour.etape.nb } : {}) })), [ai, graine, premiere, duJour])
  // Gratuit : 3 séances par jour (08/11). La première fois, Réviz+ est offert 7 jours (cadeau).
  const { currentUser, isGuest, hasRevizPlus } = useAuth()
  const [cadeau, setCadeau] = useState(null) // fin de l'essai qui vient de s'ouvrir
  const bloque = useMemo(
    () => !premiere && !!currentUser && !isGuest && !hasRevizPlus && limiteExercicesAtteinte(loadRevisions()),
    [graine, premiere, currentUser, isGuest, hasRevizPlus], // eslint-disable-line react-hooks/exhaustive-deps
  )
  if (premiere) return <Seance key="decouverte" ai={{ metadata: { title: TITRE_DECOUVERTE } }} seance={seance} premiere nouvelle={() => {}} />
  if (bloque) return <LimiteExercices onCadeau={setCadeau} />
  if (!seance.length) {
    // Une leçon trop maigre pour une séance garde son quiz (la séance a remplacé le quiz le 29/10).
    if (ai?.quiz?.length) return <Navigate to={`/quiz?classique=1${premiere ? '&premiere=1' : ''}`} replace state={location.state} />
    return <MissingLessonState title="Exercices" />
  }
  // Une nouvelle séance repart de zéro (nouvelle graine, nouveaux exercices).
  return (
    <>
      <Seance key={graine} ai={ai} seance={seance} premiere={premiere} duJour={duJour} nouvelle={() => setGraine(Date.now())} />
      {cadeau && <CadeauEssaiPlus fin={cadeau} onContinuer={() => setCadeau(null)} />}
    </>
  )
}

/**
 * Limite du jour atteinte : la première fois, le serveur ouvre l'essai Réviz+ de 7 jours
 * (onCadeau, la séance reprend avec le cadeau par-dessus) ; ensuite, la limite et l'offre.
 */
function LimiteExercices({ onCadeau }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { essaiPlusPris, ouvrirEssaiPlus } = useAuth()
  const [etat, setEtat] = useState(essaiPlusPris ? 'limite' : 'ouverture')
  // Un seul appel, même quand React rejoue l'effet (mode strict).
  const appel = useRef(null)
  useEffect(() => {
    if (etat !== 'ouverture') return undefined
    let actif = true
    appel.current ??= ouvrirEssaiPlus()
    appel.current.then(r => {
      if (!actif) return
      if (r?.nouveau && Number.isFinite(r.fin)) onCadeau(r.fin) // l'essai rend Réviz+ : la séance s'affiche
      else setEtat('limite')
    })
    return () => { actif = false }
  }, [etat]) // eslint-disable-line react-hooks/exhaustive-deps
  if (etat === 'ouverture') return <p className="ex-attente" role="status">Un instant…</p>
  return <LimiteAtteinte type="exercices" onClose={() => fermerVersFiche(navigate, location)} />
}

/**
 * Exercices en jeu (29/10) : une séance de 10 exercices tirés du chapitre, tous formats mélangés
 * (4 coins, Intrus, Trois indices, Définition, Paires, Chronologie, Année, Quiz, et ceux du bloc
 * relu quand le chapitre en a un : Trouve le nombre, Qui suis-je ?, Étiquette…). Même cadre pour
 * tous, puis la feuille de correction du quiz. En fin de séance, le score est enregistré (fiche
 * chapitre) avec les exercices à revoir.
 */
function Seance({ ai, seance, premiere, duJour = null, nouvelle }) {
  const isDesktop = useIsDesktop()
  const navigate = useNavigate()
  const location = useLocation()
  const { isGuest, currentUser } = useAuth()
  const uid = currentUser?.uid ?? null
  useEffect(() => { mesurer('format_ouvert', { format: 'exercices' }) }, [])
  const titre = ai?.metadata?.title || 'Ta leçon'
  // La séance d'accueil n'a pas de leçon : rien ne doit se ranger sous une leçon ouverte avant.
  const lessonId = useMemo(() => (premiere ? null : localStorage.getItem('reviz-current-lesson-id')), [premiere])
  // La révision est notée dès la première réponse (04/11) : un élève qui s'arrête en route
  // a quand même révisé, pour son compte comme pour le rappel du lendemain.
  const revisionNotee = useRef(false)
  const iaDispo = !!lessonId && !isGuest

  const [idx, setIdx] = useState(0)
  const [resultats, setResultats] = useState(() => seance.map(() => null)) // { juste, erreurs? } par exercice
  const [fin, setFin] = useState(false)
  const [coach, setCoach] = useState(null)
  const ecran = useRef(null)
  const combo = useCombo()
  const [gain, setGain] = useState(null)

  const ex = seance[idx]
  const resultat = resultats[idx]
  const verdict = resultat ? (resultat.juste ? 'juste' : 'faux') : null
  const nbJustes = resultats.filter(r => r?.juste).length
  const nbFaits = resultats.filter(Boolean).length
  const derniere = idx === seance.length - 1

  function valider(juste, details = {}) {
    if (resultat) return
    if (!revisionNotee.current) {
      revisionNotee.current = true
      recordRevision('exercices', { lessonId, ...(premiere ? { source: SOURCE_DECOUVERTE } : {}) })
    }
    setResultats(rs => rs.map((r, k) => (k === idx ? { juste, ...details } : r)))
    if (juste) combo.bonne()
    else combo.faute()
  }
  function suivante() {
    if (!resultat) return
    if (derniere) {
      const total = seance.length
      const { max, paliers } = combo.instantane()
      const g = gainDeSeance(uid, xpSeance({ bonnes: nbJustes, total, paliers }))
      // L'entrée ouverte à la première réponse reçoit le score, l'XP et ce que lisent les quêtes.
      markRevisionDone('exercices', { score: nbJustes, total, xp: g.xp, bonnes: nbJustes, comboMax: max, lessonId })
      // Les questions du quiz jouées dans la séance nourrissent « Refaire mes erreurs » et le défi.
      const qcms = seance.map((e, i) => ({ e, r: resultats[i] })).filter(x => x.e.type === 'qcm')
      if (qcms.length && lessonId) noterErreurs(uid, lessonId, qcms.map(x => ({ question: x.e.bulle, correct: x.e.bonne })), qcms.map(x => x.r?.choix))
      setGain(g)
      mesurer('exercices_termines', { score: nbJustes, total })
      // La séance a remplacé le quiz : elle compte comme un quiz terminé dans les statistiques d'activation.
      track('quiz_termine', { source: lessonId?.startsWith('prog-') ? 'programme' : 'scan', format: 'exercices' })
      if (premiere) mesurer('premiere_revision', { etape: 'terminee', score: nbJustes, total })
      // App iPhone : après une bonne séance, la feuille de note de l'App Store.
      if (noteApresSeance({ score: nbJustes, total, premiere })) mesurer('note_demandee', { score: nbJustes, total })
      setFin(true)
      return
    }
    setIdx(i => i + 1)
    ecran.current?.scrollTo({ top: 0 })
  }

  // Ordinateur : Entrée passe à la suite une fois l'exercice corrigé.
  useEffect(() => {
    if (fin || coach || !resultat) return undefined
    function onKey(e) {
      if (e.key !== 'Enter' || (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName))) return
      e.preventDefault()
      suivante()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // La première révision vient de l'inscription : elle se referme sur l'accueil.
  // La séance du jour aussi, d'où qu'elle ait été lancée.
  const fermer = () => (premiere ? navigate('/', { replace: true }) : duJour ? fermerVersAccueil(navigate, location) : fermerVersFiche(navigate, location))
  const boutonFermer = isDesktop
    ? <button type="button" className="fc-fermer fc-fermer--pilule" onClick={fermer}><Croix taille={18} />Fermer</button>
    : <button type="button" className="fc-fermer" onClick={fermer} aria-label="Fermer"><Croix /></button>
  const coachChat = coach && lessonId && (
    <CoachChat isOpen onClose={() => setCoach(null)} lessonId={lessonId} lessonTitle={titre} prefill={coach} />
  )
  const segments = (
    <span className="qz-segments" aria-hidden="true">
      {resultats.map((r, i) => <i key={i} className={r ? (r.juste ? 'is-juste' : 'is-faux') : ''} />)}
    </span>
  )

  // ── Fin de séance ──
  if (fin) {
    const pct = nbJustes / seance.length
    const erreurs = seance.map((e, i) => ({ e, i })).filter(({ i }) => !resultats[i]?.juste)
    const score = (
      <div className="qz-score-fin">
        <span className="qz-surtitre">Séance terminée</span>
        <span className="qz-score-grand">{nbJustes}<small> / {seance.length}</small></span>
        <span className="qz-score-legende">{nbJustes > 1 ? 'exercices réussis' : 'exercice réussi'}</span>
      </div>
    )
    const reviz = (
      <div className="ex-fin-reviz">
        <span className="ex-fin-emote rv-saut" aria-hidden="true"><Mascot pose={pct >= 0.8 ? 'trophy' : pct >= 0.5 ? 'celebration' : 'muscu'} size={isDesktop ? 150 : 110} alt="" /></span>
        <p className="ex-fin-phrase">{premiere
          ? `Ta première révision est faite. ${pct >= 0.6 ? 'Tu pars avec une longueur d’avance.' : 'Les erreurs, on les revoit ensemble.'}`
          : pct >= 0.8 ? 'Très belle séance. Ce chapitre rentre.' : pct >= 0.5 ? 'Bonne séance. Revois les erreurs, puis rejoue.' : 'On reprend ensemble : lis les corrections, puis rejoue.'}</p>
      </div>
    )
    const pastilles = (
      <div className="qz-pastilles">
        <span className="qz-enregistre"><i><Coche taille={12} /></i>{isDesktop && !premiere ? 'Score enregistré sur la fiche chapitre' : 'Score enregistré'}</span>
      </div>
    )
    const bilan = <BilanXp gain={gain} uid={uid} />
    const comprendre = <ComprendreErreurs erreurs={erreurs.map(({ e }) => e.aRetenir)} lessonId={lessonId} titre={titre} format="exercices"
      suite={premiere || duJour ? { nom: 'Continuer ma séance' } : { nom: 'Nouvelle séance', action: nouvelle }} />
    // Le prochain contrôle d'abord (11/11) ; le rappel de 17 h seulement s'il n'y a rien à demander
    // de ce côté-là, ou après « Pas de contrôle prévu » (une demande à la fois) ; puis
    // « Montre ça à tes parents » (moins de 15 ans sans adresse de parent), comme à la fin du quiz.
    const lecon = lessonId ? loadLessons().find(l => l.id === lessonId) ?? null : null
    // Une demande à la fois : le contrôle d'abord ; sinon (ou après « Pas de contrôle prévu »),
    // « Invite un ami » (11/11, jamais à la première séance) et le rappel de 17 h.
    // Séance du jour, et première séance d'un nouvel inscrit : la suite en un bouton, à la place de
    // tous les autres boutons et demandes (components/FinSeance.jsx).
    const enSeance = premiere || !!duJour
    const montre = enSeance ? <FinSeance n={duJour?.n ?? 1} premiere={premiere} score={nbJustes} total={seance.length} lecon={lecon} />
      : <><ControleDemande lieu="fin_seance" apres={<><InviterFin score={nbJustes} total={seance.length} /><RappelDemain /></>} /><MontreParent score={nbJustes} total={seance.length} lecon={lecon} /></>
    const recap = (
      <section className="qz-carte" aria-labelledby="ex-titre-seance">
        <div className="qz-carte-tete">
          <h2 id="ex-titre-seance" className="qz-titre2">Ta séance</h2>
          <span className="qz-parcours-compte">{seance.length} exercices</span>
        </div>
        {segments}
        <ul className="ex-recap-formats">
          {seance.map((e, i) => (
            <li key={e.id} className={resultats[i]?.juste ? 'is-juste' : 'is-faux'}>
              <i aria-hidden="true">{resultats[i]?.juste ? <Coche taille={11} /> : <Croix taille={11} />}</i>{NOMS_FORMATS[e.type]}
            </li>
          ))}
        </ul>
      </section>
    )
    const aRevoir = erreurs.length > 0 && (
      <section className="qz-revoir" aria-labelledby="ex-titre-revoir">
        <h2 id="ex-titre-revoir" className="qz-titre2">À revoir</h2>
        <div className="qz-revoir-liste">
          {erreurs.map(({ e, i }) => (
            <div key={e.id} className="qz-carte qz-erreur">
              <span className="qz-erreur-num">Exercice {i + 1} · {NOMS_FORMATS[e.type]}</span>
              <p className="qz-erreur-q">{nbsp(e.aRetenir.question)}</p>
              <div className="qz-erreur-pastilles"><span className="qz-pill qz-pill--juste">Bonne réponse : {e.aRetenir.bonne}</span></div>
              {e.explication && <p className="qz-erreur-correction">{nbsp(e.explication)}</p>}
            </div>
          ))}
        </div>
      </section>
    )
    const boutons = !enSeance && (
      <div className="qz-fin-actions">
        <button type="button" className="fc-btn fc-btn--orange rv-bandes" onClick={nouvelle}>Nouvelle séance</button>
        <button type="button" className="fc-btn fc-btn--blanc rv-bandes rv-bandes--clair" onClick={() => versExercice(navigate, location, '/flashcards')}>Revoir les cartes</button>
      </div>
    )
    const retour = !enSeance && <button type="button" className="fc-lien" onClick={fermer}>Retour au chapitre</button>
    return (
      <div className={`app app--no-halo quiz-page fc-page qz-page qz-page--fin ex-page${isDesktop ? ' app--large fc-page--large qz-page--large' : ''}`}>
        <div className="fc-ecran qz-ecran-fin">
          <div className="fc-haut-gauche">{boutonFermer}</div>
          {isDesktop ? (
            <div className="qz-fin-grille">
              <div className="qz-fin-gauche">{score}{comprendre}{reviz}{pastilles}</div>
              <div className="qz-fin-droite">{enSeance ? <>{montre}{bilan}</> : <>{bilan}{montre}</>}{recap}{aRevoir}{boutons}{retour}</div>
            </div>
          ) : (
            <>
              {score}{reviz}{pastilles}{comprendre}{enSeance ? <>{montre}{bilan}</> : <>{bilan}{montre}</>}{recap}{aRevoir}{boutons}{retour}
            </>
          )}
        </div>
      </div>
    )
  }

  // ── Exercice en cours ──
  const nbErreurs = resultat?.erreurs ?? 0
  const erreursTexte = `${nbErreurs} erreur${nbErreurs > 1 ? 's' : ''}`
  const verdictTexte = ex.type === 'paires'
    ? (resultat?.juste ? 'Toutes les paires, sans erreur' : `Paires trouvées, avec ${erreursTexte}`)
    : ex.type === 'memory'
    ? (nbErreurs === 0 ? 'Mémory sans erreur' : resultat?.juste ? `Mémory fini, avec ${erreursTexte}` : `Mémory fini, mais avec ${erreursTexte}`)
    : ex.type === 'classement'
    ? (resultat?.juste ? 'Tout est bien rangé' : `${nbErreurs} carte${nbErreurs > 1 ? 's' : ''} mal rangée${nbErreurs > 1 ? 's' : ''}`)
    : ex.type === 'selection'
    ? (resultat?.juste ? 'Toutes les bonnes cartes' : `${nbErreurs} carte${nbErreurs > 1 ? 's' : ''} de travers`)
    : ex.type === 'devinette' && resultat?.juste
    ? `Trouvé avec ${resultat.indices} indice${resultat.indices > 1 ? 's' : ''}`
    : verdict === 'juste' ? 'Bonne réponse' : 'Pas tout à fait'
  // Les formats à plusieurs éléments montrent la correction complète, pas une « bonne réponse ».
  const bonneSeule = !['paires', 'memory', 'classement'].includes(ex.type)
  const correction = verdict && (
    <div className={`qz-correction ex-correction${verdict === 'juste' ? ' is-juste' : ' is-faux'}`} role="status">
      <div className="qz-correction-haut">
        <span className="qz-correction-perso" aria-hidden="true">
          <span className={`qz-correction-reviz ${verdict === 'juste' ? 'rv-saut' : 'rv-secousse'}`}><Mascot icone={false} pose={verdict === 'juste' ? 'celebration' : 'confused'} size={isDesktop ? 60 : 52} alt="" /></span>
          {verdict === 'juste' && <Etincelles r0={32} r1={46} />}
        </span>
        <span className="qz-verdict">{verdictTexte}</span>
      </div>
      {verdict === 'faux' && bonneSeule && <p className="ex-bonne">Bonne réponse : <b>{nbsp(ex.aRetenir.bonne)}</b></p>}
      {ex.explication && <p className="qz-correction-txt">{nbsp(ex.explication)}</p>}
      {/* Une question mal posée se signale (11/11) : elle part entière, avec son format, pour être relue. */}
      {!isGuest && currentUser && (
        <SignalerReponse key={ex.id} type="exercice" format={ex.type} reponse={JSON.stringify(ex)} question={ex.consigne} lessonId={lessonId} className="qz-signaler" />
      )}
      {iaDispo && (verdict === 'faux' ? (
        <button type="button" className="qz-pourquoi" onClick={() => { mesurer('pourquoi', { lieu: 'exercice', verdict: 'faux', format: ex.type }); setCoach(`J'ai raté cet exercice : « ${ex.consigne} — ${ex.bulle} ». La bonne réponse est « ${ex.aRetenir.bonne} ». Tu peux m'expliquer ?`) }}>
          <span className="qz-ia-anneau" aria-hidden="true"><span><Mascot pose="coach" size={30} alt="" /></span></span>
          Pourquoi ? Demande à Réviz IA
        </button>
      ) : verdict === 'juste' && (
        // Même juste (11/11, repris de Knowunity) : une bonne réponse trouvée au hasard s'explique aussi.
        <button type="button" className="qz-pourquoi qz-pourquoi--juste" onClick={() => { mesurer('pourquoi', { lieu: 'exercice', verdict: 'juste', format: ex.type }); setCoach(`J'ai réussi cet exercice : « ${ex.consigne} — ${ex.bulle} ». La bonne réponse est « ${ex.aRetenir.bonne} ». Tu peux m'expliquer pourquoi c'est juste ?`) }}>
          <span className="qz-ia-anneau" aria-hidden="true"><span><Mascot pose="coach" size={24} alt="" /></span></span>
          Pourquoi c’est juste ?
        </button>
      ))}
      <button type="button" className="qz-suivante rv-bandes" onClick={suivante}>
        {derniere ? 'Voir mon score' : 'Exercice suivant'}<Fleche />{isDesktop && <kbd>Entrée</kbd>}
      </button>
    </div>
  )
  const Format = FORMATS[ex.type]
  const exercice = <><Format key={ex.id} ex={ex} verdict={verdict} onValider={valider} grand={isDesktop} />{correction}</>
  const progression = (idx + (resultat ? 1 : 0)) / seance.length
  const barre = (
    <div className="qn-haut">
      {boutonFermer}
      <span className="qn-barre" aria-hidden="true"><i style={{ width: `${Math.max(progression * 100, 3)}%` }} /></span>
      <PastilleCombo combo={combo.combo} casse={combo.casse} palier={combo.palier} />
      <span className="qz-pastille-score" aria-label={`${nbJustes} exercices réussis sur ${nbFaits}`}>
        <i><Coche taille={12} /></i>{nbJustes} / {nbFaits}
      </span>
    </div>
  )
  const enTete = (
    <div className="qn-tete">
      <span className="qn-tete-titre">Exercices · {titre}</span>
      <span className="qn-tete-compte" aria-live="polite">{NOMS_FORMATS[ex.type]} · {idx + 1} sur {seance.length}</span>
    </div>
  )
  return (
    <div className={`app app--no-halo quiz-page fc-page qz-page qn-page ex-page${isDesktop ? ' app--large fc-page--large qn-page--large' : ''}`}>
      {isDesktop ? (
        <div className="qn-ecran" ref={ecran}>
          <div className="qn-colonne">{barre}{enTete}{exercice}</div>
          <aside className="qn-cote">
            <div className="qn-infos">
              <span className="qn-infos-titre">Score</span>
              <span className="qz-score-cours">{nbJustes} / {nbFaits || 0}</span>
              <span className="qz-score-sous">{nbJustes > 1 ? 'exercices réussis' : 'exercice réussi'}</span>
              {segments}
              <span className="qn-infos-titre qn-infos-titre--2">Raccourci</span>
              <span className="fc-touche"><kbd>Entrée</kbd>Exercice suivant</span>
            </div>
          </aside>
        </div>
      ) : (
        <div className="qn-ecran qz-ecran" ref={ecran}>{barre}{enTete}{exercice}</div>
      )}
      {coachChat}
    </div>
  )
}

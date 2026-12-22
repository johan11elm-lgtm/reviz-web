import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { loadCatalogue } from '../services/programmeService'
import { agendaLocal } from '../services/agendaService'
import { mesurer } from '../services/mesure'
import { annonceDemain, finirEtape, lancerSuite, lireSeance, noterArret, preparerSeance, suiteDuJour, suivreLAccueil } from '../services/seanceDuJourService'
import { useLancerSeance } from '../hooks/useLancerSeance'
import { hasProgramme, PROGRAMME_FALLBACK } from '../utils/programme'
import { fermerVersAccueil } from '../utils/navigation'
import { nomEtape, minutesEtapes, enMinutes } from '../utils/seanceDuJour'
import { peutDemanderControle } from '../utils/demandeControle'
import { nbsp } from '../utils/typography'
import { ControleDemande } from './ControleDemande'
import { MontreParent } from './MontreParent'
import { RappelDemain } from './RappelDemain'
import './SeanceDuJour.css'

/**
 * L'étape de la séance du jour en cours sur cette page (?seance=1 ou 2), ou null : la page se joue
 * alors comme d'habitude. Lue une fois : l'avancement change à la fin, pas le contenu.
 * @returns {{ n: number, etape: object, seance: object }|null}
 */
export function useSeanceDuJour() {
  const { search } = useLocation()
  const { currentUser } = useAuth() ?? {}
  const [enCours] = useState(() => {
    const n = Number(new URLSearchParams(search).get('seance'))
    if (n !== 1 && n !== 2) return null
    const seance = lireSeance(currentUser?.uid ?? null)
    const etape = seance?.etapes[n - 1]
    if (!etape) return null
    // Une autre leçon a été ouverte entre-temps (rechargement, onglet) : ce n'est plus la séance.
    if (etape.type !== 'blanc' && localStorage.getItem('reviz-current-lesson-id') !== etape.cours?.id) return null
    return { n, etape, seance }
  })
  return enCours
}

const POURQUOI = {
  cartes: 'pour que ça reste',
  erreurs: 'pour ne plus les rater',
  exercices: 'pour vérifier que c’est su',
  quiz: 'pour vérifier que c’est su',
}

/**
 * Fin d'une étape de la séance du jour. Après la première : un seul bouton, la deuxième étape, et
 * de quoi s'arrêter. Après la deuxième (ou à l'arrêt) : la journée est faite, ce qui attend demain,
 * et une seule demande à la fois. Les autres boutons de fin ne s'affichent pas en séance du jour.
 * @param {{ n?: number, premiere?: boolean, score?: number, total?: number, lecon?: object|null }} p
 *   premiere : fin de la séance d'accueil d'un nouvel inscrit, l'étape 1 de sa toute première séance
 */
export function FinSeance({ n = 1, premiere = false, score = 0, total = 0, lecon = null }) {
  const { currentUser, isGuest, hasRevizPlus, getUserLevel, consent } = useAuth() ?? {}
  const navigate = useNavigate()
  const location = useLocation()
  const { partir, enCours } = useLancerSeance()
  const uid = currentUser?.uid ?? null
  const niveau = getUserLevel?.()
  const classe = hasProgramme(niveau) ? niveau.classe : PROGRAMME_FALLBACK
  const [seance, setSeance] = useState(() => (premiere ? null : lireSeance(uid)))
  const [catalogue, setCatalogue] = useState(undefined) // undefined : en route ; null : indisponible
  const [arret, setArret] = useState(false)
  // Un contrôle noté ici change ce qui attend demain.
  const [agendaVu, setAgendaVu] = useState(0)

  useEffect(() => {
    let vivant = true
    if (!premiere) setSeance(finirEtape(currentUser, n))
    loadCatalogue(classe).catch(() => null).then(c => {
      if (!vivant) return
      if (premiere) setSeance(suivreLAccueil(uid, preparerSeance({ uid, plus: hasRevizPlus, catalogue: c, classe })))
      setCatalogue(c ?? null)
    })
    const relire = () => setAgendaVu(v => v + 1)
    window.addEventListener('reviz-agenda', relire)
    return () => { vivant = false; window.removeEventListener('reviz-agenda', relire) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const suite = n === 1 && !arret ? suiteDuJour(seance, { uid, plus: hasRevizPlus }) : null
  const attente = premiere && catalogue === undefined
  const demain = useMemo(
    () => (attente || suite ? null : annonceDemain({ uid, plus: hasRevizPlus, catalogue: catalogue ?? null, classe })),
    [attente, suite, catalogue, agendaVu], // eslint-disable-line react-hooks/exhaustive-deps
  )
  // Une demande à la fois : le prochain contrôle, sinon l'adresse d'un parent, sinon le rappel.
  const [demandeControle] = useState(() => peutDemanderControle(uid, agendaLocal(uid)))
  // Une fois montrée, la carte du parent reste : c'est elle qui dit que l'envoi est parti.
  const parentMontre = useRef(false)
  if (!isGuest && total > 0 && score / total >= 0.5 && (consent?.status === 'a-fournir' || !!consent?.aPrevenir)) parentMontre.current = true

  if (attente) return <section className="sj-fin" aria-busy="true"><p className="sj-fin-txt" role="status">Un instant…</p></section>

  if (suite) {
    const duree = enMinutes(minutesEtapes([suite]))
    return (
      <section className="sj-fin" aria-labelledby="sj-suite">
        <h2 id="sj-suite" className="sj-fin-titre">{premiere ? 'Et maintenant, un vrai chapitre' : `Encore ${duree} ?`}</h2>
        <p className="sj-fin-txt">{nbsp(premiere
          ? `${nomEtape(suite)} sur « ${suite.cours.titre} », ${duree}.`
          : `${nomEtape(suite)} sur « ${suite.cours.titre} », ${POURQUOI[suite.type]}.`)}</p>
        <button type="button" className="sj-btn" disabled={enCours}
          onClick={() => partir(suite.type, () => lancerSuite(uid, 'fin'), { replace: true, state: location.state })}>
          {enCours ? 'Un instant…' : `Continuer : ${nomEtape(suite)}`}
        </button>
        <button type="button" className="sj-lien" onClick={() => { noterArret(seance); setArret(true) }}>M’arrêter là</button>
      </section>
    )
  }

  const demande = parentMontre.current ? <MontreParent score={score} total={total} lecon={lecon} /> : <RappelDemain />
  return (
    <>
      <section className="sj-fin" aria-labelledby="sj-fait" aria-live="polite">
        <h2 id="sj-fait" className="sj-fin-titre">C’est fait pour aujourd’hui</h2>
        <p className="sj-fin-txt">{nbsp(demain ? `Demain : ${demain}` : 'Demain, une nouvelle séance t’attend sur l’accueil.')}</p>
        <button type="button" className="sj-btn sj-btn--second" onClick={() => fermerVersAccueil(navigate, location)}>Retour à l’accueil</button>
        {isGuest && (
          <button type="button" className="sj-lien" onClick={() => { mesurer('essai_compte_cta', { lieu: 'fin_accueil' }); navigate('/inscription') }}>Créer mon compte gratuit</button>
        )}
      </section>
      {demandeControle ? <ControleDemande lieu={premiere ? 'fin_accueil' : 'fin_seance'} apres={demande} /> : demande}
    </>
  )
}

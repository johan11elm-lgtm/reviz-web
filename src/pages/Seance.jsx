import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { loadLessons, syncFromFirestore } from '../services/historyService'
import { chargerAgenda } from '../services/agendaService'
import { loadCatalogue } from '../services/programmeService'
import { lancerSeance, lireSeance, preparerSeance } from '../services/seanceDuJourService'
import { hasProgramme, PROGRAMME_FALLBACK } from '../utils/programme'
import '../components/SeanceDuJour.css'

const auPlus = (promesse, ms) => Promise.race([Promise.resolve(promesse).catch(() => {}), new Promise(r => setTimeout(r, ms))])

/**
 * /seance : l'adresse des rappels du soir (notification web, ?via=push ; notification de l'app
 * iPhone, ?depuis=iphone), et la carte de Réviz IA (?depuis=ia). Elle ouvre directement la première étape de la séance du jour. Séance
 * déjà faite, ou rien à proposer : l'accueil, qui le dit.
 */
export default function Seance() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { currentUser, hasRevizPlus, getUserLevel } = useAuth()
  const parti = useRef(false)
  useEffect(() => {
    if (parti.current) return
    parti.current = true
    const uid = currentUser.uid
    const depuis = params.get('depuis') === 'iphone' ? 'rappel_iphone' : params.get('depuis') === 'ia' ? 'ia' : params.get('via') === 'push' ? 'rappel_web' : 'accueil'
    const niveau = getUserLevel()
    const classe = hasProgramme(niveau) ? niveau.classe : PROGRAMME_FALLBACK
    ;(async () => {
      try {
        if (lireSeance(uid)?.faites || !localStorage.getItem(`reviz-onboarded-${uid}`)) { navigate('/', { replace: true }); return }
        // Appareil sur lequel l'élève vient de se connecter : ses leçons d'abord. Sinon, on part avec
        // ce qui est là, l'accueil synchronise à chaque ouverture.
        const [catalogue] = await Promise.all([
          loadCatalogue(classe).catch(() => null),
          loadLessons().length ? null : auPlus(syncFromFirestore(), 4000),
          auPlus(chargerAgenda(currentUser), 2000),
        ])
        const seance = preparerSeance({ uid, plus: hasRevizPlus, catalogue, classe })
        navigate(seance ? await lancerSeance(uid, seance, depuis) : '/', { replace: true })
      } catch { navigate('/', { replace: true }) }
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="app"><p className="sj-attente" role="status">Je prépare ta séance…</p></div>
}

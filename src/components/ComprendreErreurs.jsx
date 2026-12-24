import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { mesurer } from '../services/mesure'
import { ERREURS_MAX, messageErreurs } from '../utils/comprendreErreurs'
import { CoachChat } from './CoachChat'
import { Mascot } from './Mascot'

/**
 * Fin de séance avec des erreurs (24/12) : Réviz IA les reprend une par une, sans quitter l'écran
 * de fin. La question part dès l'ouverture ; rouvrir le panneau retrouve la discussion.
 * Rien sans leçon (séance d'accueil), sans compte ou sans erreur.
 * @param {{ erreurs: Array<{question: string, bonne: string, prise?: string|null}>, lessonId: string|null, titre: string, format: 'exercices'|'quiz', suite?: { nom: string, action?: () => void } }} p
 *   suite : le dernier bouton du panneau, une fois les erreurs vues ; sans action, il referme
 */
export function ComprendreErreurs({ erreurs, lessonId, titre, format, suite }) {
  const { isGuest, currentUser } = useAuth() ?? {}
  const [ouvert, setOuvert] = useState(false)
  if (!erreurs.length || !lessonId || isGuest || !currentUser) return null
  const nb = Math.min(erreurs.length, ERREURS_MAX)
  function ouvrir() {
    mesurer('pourquoi', { lieu: 'fin_seance', format, erreurs: erreurs.length })
    setOuvert(true)
  }
  return (
    <>
      <button type="button" className="qz-pourquoi qz-comprendre" onClick={ouvrir}>
        <span className="qz-ia-anneau" aria-hidden="true"><span><Mascot pose="coach" size={30} alt="" /></span></span>
        {erreurs.length > 1 ? 'Comprendre mes erreurs' : 'Comprendre mon erreur'}
      </button>
      {ouvert && (
        <CoachChat isOpen onClose={() => setOuvert(false)} lessonId={lessonId} lessonTitle={titre} suite={suite}
          demande={{ texte: messageErreurs(erreurs), affiche: nb > 1 ? `Explique-moi mes ${nb} erreurs` : 'Explique-moi mon erreur', nb }} />
      )}
    </>
  )
}

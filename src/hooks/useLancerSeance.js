import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

// Les pages des formats sont chargées à la demande : on attend la bonne avant de changer
// d'écran, sinon le bouton reste sans réaction pendant le téléchargement.
const PAGES = {
  exercices: () => import('../pages/Exercices'),
  cartes: () => import('../pages/Flashcards'),
  erreurs: () => import('../pages/Quiz'),
  quiz: () => import('../pages/Quiz'),
  blanc: () => import('../pages/ControleBlanc'),
}

/**
 * Ouvre une étape de la séance du jour : `partir(type, () => lancerSeance(…), options de navigate)`.
 * `enCours` : le bouton passe à « Un instant… ». Chapitre introuvable (hors ligne) : le programme.
 */
export function useLancerSeance() {
  const navigate = useNavigate()
  const [enCours, setEnCours] = useState(false)
  async function partir(type, ouvrir, options) {
    if (enCours) return
    setEnCours(true)
    try {
      const [adresse] = await Promise.all([ouvrir(), PAGES[type]()])
      navigate(adresse, options)
    } catch {
      navigate('/programme', options)
    } finally {
      setEnCours(false)
    }
  }
  return { partir, enCours }
}

// -------------------------------------------------------
// Réviz — Écran gardé allumé pendant l'analyse d'une leçon (app iPhone)
//
// Une analyse dure 20 à 60 s sans toucher l'écran, et un iPhone se verrouille
// dès 30 s : iOS endort l'app et coupe la requête. Extension native :
// ios/App/App/SceneDelegate.swift (EcranAllumePlugin).
// -------------------------------------------------------
import { Capacitor, registerPlugin } from '@capacitor/core'

const EcranAllume = registerPlugin('EcranAllume')

const regler = allume => Promise.resolve(EcranAllume.regler({ allume })).catch(() => { /* app sans l'extension */ })

/** Garde l'écran allumé jusqu'à l'appel de la fonction rendue. Sans effet sur le web. */
export function garderEcranAllume() {
  if (!Capacitor.isNativePlatform()) return () => {}
  regler(true)
  return () => { regler(false) }
}

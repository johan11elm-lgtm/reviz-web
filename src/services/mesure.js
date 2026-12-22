// -------------------------------------------------------
// Réviz — pont vers PostHog (mesure d'audience sans cookie)
// PostHog se charge après le premier affichage (main.jsx) : les événements
// émis avant sont gardés en file puis rejoués dès qu'il est prêt. Aucun
// identifiant : PostHog est en cookieless_mode 'always', un visiteur n'y est
// qu'un hash du jour. Les valeurs viennent des mêmes listes fermées que le
// compteur /api/track (classe, matière, source…), jamais de texte libre.
// -------------------------------------------------------
import { INTERNE } from './interne'

const FILE_MAX = 50
const file = []
let posthog = null

// Les options ne passent que si on en donne : capture(event, props) reste l'appel habituel.
const envoyer = (event, props, options) => (options ? posthog.capture(event, props, options) : posthog.capture(event, props))

/** Appelé par main.jsx une fois posthog.init() fait. */
export function brancherPosthog(instance) {
  posthog = instance
  for (const [event, props, options] of file.splice(0)) envoyer(event, props, options)
}

/**
 * Envoie un événement à PostHog (rien ne part en local, en test ni depuis un
 * appareil de l'équipe : dans ces cas PostHog n'est jamais branché).
 * @param {string} event
 * @param {object} [props]
 * @param {{ send_instantly?: boolean }} [options] options de posthog.capture ; send_instantly
 *   juste avant une redirection pleine page (caisse Stripe), sinon l'envoi groupé se perd
 */
export function mesurer(event, props = {}, options) {
  if (import.meta.env.MODE === 'test' || INTERNE) return
  try {
    if (posthog) envoyer(event, props, options)
    else if (file.length < FILE_MAX) file.push([event, props, options])
  } catch { /* la mesure ne bloque jamais l'app */ }
}

// -------------------------------------------------------
// Réviz — D'où part un paiement Réviz+ (12/12/2026, mesure de la fin d'essai)
// Le « lieu » suit l'élève du bouton jusqu'à Stripe (metadata de la session et de
// l'abonnement, adresses de retour) puis jusqu'à la page de bienvenue : on sait enfin quelle
// porte convertit, même si PostHog perd l'événement au moment de la redirection.
// Liste fermée : une valeur inconnue est ignorée sans erreur (jamais de texte libre envoyé).
// Importé par l'API (api/_checkout.js) ET par l'app (UpgradeSuccess, Scan).
// -------------------------------------------------------

export const LIEUX_OFFRE = [
  'fin_essai', // fenêtre de fin d'essai sur l'accueil
  'carte_fin_essai', // carte « Pour toi » de l'accueil pendant l'offre de 48 h
  'black_friday', 'black_friday_annonce', 'pass',
  'limite_exercices', 'limite_scan', 'limite_ia',
  'coach', 'scan', 'scan_pages', 'badge', 'paiement_annule', 'autre',
  'annonce_revizplus', // fenêtre « Réviz+ » de l'accueil (RevizPlusAnnonce)
  'reglages', // abonnement depuis les Réglages
]

/** Le lieu s'il est connu, sinon null. */
export const lieuOffre = lieu => (LIEUX_OFFRE.includes(lieu) ? lieu : null)

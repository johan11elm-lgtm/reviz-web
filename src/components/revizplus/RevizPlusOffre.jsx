import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Mascot } from '../Mascot';
import { BulleReviz } from '../reviz/BulleReviz';
import { useModalA11y } from '../../hooks/useModalA11y';
import { useIsDesktop } from '../../hooks/useMediaQuery';
import { startCheckout, demanderAuParent, lienPourOffrir, MESSAGE_OFFRIR } from '../../services/billingService';
import { useAuth } from '../../context/AuthContext';
import { FORMULE_PAR_DEFAUT, prixDe } from '../../../api/_prix.js';
import { prochaineRemise, dansCombien, parSemaine } from '../../utils/remiseQuotas';
import { tarifFondateurOuvert } from '../../../api/_lancement.js';
import { ACHAT_DANS_L_APP, ACHAT_APPLE, ACHAT_STRIPE } from '../../utils/achat';
import { formulesApple, formulesAppleEnCache, formulesAppleDejaLues, acheterApple, restaurerApple, introEligible } from '../../services/achatApple';
import { mesurer } from '../../services/mesure';
import { BoltIcon, CameraIcon, ChatIcon } from '../Icons';
import { PREMIER_ECRIT } from '../../utils/planBrevet';
import { PASS_BREVET, BLACK_FRIDAY, passPropose, remiseAffichee, tempsRestant, blackFridayEnCours, offreFinEssaiJusquau as offreFinEssaiDuProfil } from '../../../api/_offres.js';
import '../RevizPlusAnnonce.css';
import '../reviz/HerosMatiere.css';
import './RevizPlusOffre.css';

/**
 * Réviz+ (handoff Claude Design du 22/10) : la feuille « Découvrir » (comparatif gratuit / Réviz+,
 * choix de la formule, paiement Stripe), les limites atteintes (scan, Réviz IA) et le petit mot
 * quand le paiement est annulé. Sans pression : pas de compte à rebours, pas de prix barré.
 * Feuille du bas sur téléphone, fenêtre centrée sur ordinateur.
 */

const Croix = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
const Coche = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const Cadenas = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="3" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
);

/** Feuille (téléphone) ou fenêtre (ordinateur), Réviz qui dépasse en haut à droite. */
export function Fenetre({ label, pose, onClose, children }) {
  const isDesktop = useIsDesktop();
  const ref = useModalA11y(onClose, true);
  const reviz = pose && <Mascot pose={pose} size={isDesktop ? 128 : 112} alt="" aria-hidden="true" className="rpo-reviz" />;
  const feuille = (
    <div className={`rpo-feuille${isDesktop ? ' rpo-feuille--fenetre' : ''}`} ref={ref} role="dialog" aria-modal="true" aria-label={label} onClick={e => e.stopPropagation()}>
      {!isDesktop && <span className="rpo-poignee" aria-hidden="true" />}
      {isDesktop && <button type="button" className="rpo-fermer" onClick={onClose} aria-label="Fermer"><Croix /></button>}
      {isDesktop && reviz}
      {children}
    </div>
  );
  // Téléphone (17/11) : Réviz dépasse du cadre, hors de la feuille qui défile. Avant, la feuille
  // ne défilait plus pour la laisser dépasser, et « Passer à Réviz+ » tombait sous l'écran.
  return createPortal(
    <div className="rpo-voile" onClick={onClose}>
      {!isDesktop && reviz
        ? <div className="rpo-cadre" onClick={e => e.stopPropagation()}>{reviz}{feuille}</div>
        : feuille}
    </div>,
    document.body,
  );
}

// Le titre reprend ce qui a bloqué l'élève (11/11, repris de Knowunity : un titre par blocage).
const TITRES = {
  limite_exercices: ['Continue tes exercices', 'Tes 3 séances du jour sont faites. Avec Réviz+, pas de limite.'],
  limite_scan: ['Scanne toutes tes leçons', 'Tes 3 scans de la semaine sont faits. Avec Réviz+, pas de limite.'],
  limite_ia: ['Pose toutes tes questions', 'Tes 10 questions de la semaine sont posées. Avec Réviz+, 50 par jour.'],
  fin_essai: ['Garde Réviz+', 'Ta semaine offerte est finie. Garde tes exercices sans limite.'],
  carte_fin_essai: ['Garde Réviz+', 'Ta semaine offerte est finie. Garde tes exercices sans limite.'],
  black_friday: ['Black Friday', 'Réviz+ à prix réduit jusqu’au lundi 30 novembre.'],
  coach: ['Réviz IA, chaque jour', 'Avec Réviz+, 50 questions par jour au lieu de 10 par semaine.'],
  scan: ['Scanne sans compter', 'Avec Réviz+, tes scans sont illimités.'],
  scan_pages: ['Scanne toute ta leçon', 'Avec Réviz+, jusqu’à 10 pages par leçon, et des scans illimités.'],
  paiement_annule: ['On réessaie', 'Si c’est la carte d’un parent, garde son téléphone à portée de main pour valider.'],
};
const TITRE_PAR_DEFAUT = ['Réviz+', 'Pour aller plus loin, quand tu veux.'];

const JOUR_MS = 86_400_000;

/** Jours avant la première épreuve écrite du brevet (3e seulement), ou null. */
export function joursAvantBrevet(classe, maintenant = Date.now()) {
  if (classe !== '3ème') return null;
  const j = Math.ceil((Date.parse(`${PREMIER_ECRIT}T08:00:00+02:00`) - maintenant) / JOUR_MS);
  return j > 0 ? j : null;
}

/**
 * Pourquoi ce n'est pas gratuit (repris de Knowunity, 17/11) : dit franchement, pour l'élève
 * et pour le parent qui lit par-dessus l'épaule.
 */
function PourquoiPasGratuit() {
  return (
    <details className="rpo-pourquoi">
      <summary>Pourquoi Réviz+ n’est pas gratuit ?</summary>
      <p>Chaque question à Réviz IA et chaque leçon scannée nous coûtent de l’argent : l’intelligence artificielle se paie à l’usage. La version gratuite reste gratuite, sans publicité et sans revente de tes données. Réviz+ paie le reste, et c’est ce qui nous permet de continuer.</p>
    </details>
  );
}

/**
 * Bandeau de l'offre du moment (26/11) : Black Friday, ou 48 h après la fin de l'essai.
 * Dit franchement jusqu'à quand, sans compte à rebours qui clignote.
 */
export function BandeauOffre({ remise }) {
  if (!remise) return null;
  const quand = remise.raison === 'black_friday'
    ? `Jusqu’au ${BLACK_FRIDAY.dernierJour}`
    : `Offre de fin d’essai, ${tempsRestant(remise.jusquau) ?? 'aujourd’hui'}`;
  return (
    <p className="rpo-bandeau" role="note">
      <b>{remise.raison === 'black_friday' ? 'Black Friday' : 'Pour toi'}</b>
      <span>{quand}</span>
    </p>
  );
}

/** Les formules à proposer : le Pass brevet en 3e, l'annuel, le mensuel, avec la remise du moment. */
export function formulesProposees({ classe, annuel, mensuel, finEssaiJusquau, fondateur = false, maintenant = Date.now() }) {
  const r = f => remiseAffichee(f, { finEssaiJusquau, fondateur, maintenant });
  const options = [];
  if (passPropose(classe, maintenant) && !fondateur) {
    options.push({ id: 'pass', titre: 'Jusqu’au brevet', prix: { montant: PASS_BREVET.montant, centimes: PASS_BREVET.centimes }, cadence: 'une fois',
      detail: `paiement unique, jusqu’au ${PASS_BREVET.finTexte}`, remise: r('pass'), badge: 'Spécial 3e' });
  }
  options.push(
    // Ramené à la semaine (11/11) : moins d'un euro, comme Knowunity l'affiche.
    { id: 'annuel', titre: 'À l’année', prix: annuel, cadence: 'par an', detail: `soit ${parSemaine(annuel.centimes)} par semaine`, remise: r('annuel'), badge: options.length ? null : 'Le plus avantageux' },
    { id: 'mensuel', titre: 'Au mois', prix: mensuel, cadence: 'par mois', detail: 'sans engagement', remise: r('mensuel') },
  );
  return options;
}

/**
 * « Découvrir Réviz+ » : ce que ça change, la formule, le paiement.
 * erreur : message affiché d'emblée (la caisse ouverte en un geste n'a pas abouti, 12/12).
 * formuleInitiale : la formule cochée d'emblée (repli de la fenêtre de fin d'essai : le mensuel).
 * promoIndisponible : sur iPhone, l'offre promotionnelle n'a pas pu être signée (prix plein affiché).
 */
export function DecouvrirRevizPlus({ onClose, lieu = 'autre', erreur: erreurInitiale = '', formuleInitiale = null, promoIndisponible = false, finEssaiJusquau: finEssaiRecue = null }) {
  const navigate = useNavigate();
  // Tunnel de vente (PostHog) : offre vue → caisse ouverte → payée (UpgradeSuccess).
  useEffect(() => { mesurer('offre', { etape: 'vue', lieu, achat: ACHAT_DANS_L_APP }); }, [lieu]);
  const fondateur = tarifFondateurOuvert();
  const auth = useAuth() ?? {};
  // La fenêtre de fin d'essai passe la date qu'elle a déduite (profil lu avant la fin de l'essai).
  const finEssaiJusquau = finEssaiRecue ?? auth.offreFinEssaiJusquau;
  const classe = auth.getUserLevel?.()?.classe;
  // En 3e, le Pass brevet d'abord (26/11) : un paiement, rien à résilier, ce que préfère un parent.
  const [formule, setFormule] = useState(() => formuleInitiale ?? (
    passPropose(classe) && !fondateur ? 'pass'
      // Fin d'essai : le 1er mois à 2,99 € est l'offre faite à l'élève, on la présente d'abord.
      : remiseAffichee('mensuel', { finEssaiJusquau, fondateur })?.raison === 'fin_essai' ? 'mensuel'
      : FORMULE_PAR_DEFAUT));
  const [paiement, setPaiement] = useState(false);
  const [erreur, setErreur] = useState(erreurInitiale);
  useRetourDuCache(() => setPaiement(false));
  const annuel = prixDe('annuel', fondateur);
  const mensuel = prixDe('mensuel', fondateur);
  const [titre, sousTitre] = TITRES[lieu] ?? TITRE_PAR_DEFAUT;
  // « Pour Alex » (Knowunity) : l'offre s'adresse à l'élève, et en 3e elle rappelle le brevet.
  const prenom = auth.currentUser?.displayName?.split(' ')[0] || '';
  const brevet = joursAvantBrevet(classe);
  const pour = [prenom && `Pour ${prenom}`, brevet && `brevet dans ${brevet} jours`].filter(Boolean).join(' · ');
  const comparatif = (
    <table className="rpo-compare">
      <thead><tr><th scope="col"><span className="rpo-sur">Ce que ça change</span></th><th scope="col">Gratuit</th><th scope="col"><span className="rpo-plus">Réviz+</span></th></tr></thead>
      <tbody>
        <tr><th scope="row">Séances d’exercices</th><td>3 par jour</td><td>Illimitées</td></tr>
        <tr><th scope="row">Scans de leçons</th><td>3 par semaine</td><td>Illimités</td></tr>
        <tr><th scope="row">Pages par leçon</th><td>3</td><td>10</td></tr>
        <tr><th scope="row">Questions à Réviz IA</th><td>10 par semaine</td><td>50 par jour</td></tr>
        <tr><th scope="row">Thèmes</th><td>1</td><td>4</td></tr>
      </tbody>
    </table>
  );

  async function payer() {
    if (paiement) return;
    setPaiement(true); setErreur('');
    // Envoi immédiat : la redirection vers Stripe coupait l'envoi groupé de PostHog (12/12).
    mesurer('offre', { etape: 'caisse', lieu, formule }, { send_instantly: true });
    try {
      await startCheckout(formule, { lieu }); // redirection pleine page en cas de succès
    } catch (err) {
      setPaiement(false);
      if (err.message === 'EMAIL_NOT_VERIFIED') navigate('/verify-email', { state: { raison: 'revizplus' } });
      else setErreur('Impossible d’ouvrir le paiement. Réessaie dans un moment.');
    }
  }

  if (!ACHAT_DANS_L_APP) {
    return (
      <Fenetre label="Réviz+" pose="hello" onClose={onClose}>
        <h2 className="rpo-titre">Réviz+</h2>
        <p className="rpo-sous">Pour aller plus loin, quand tu veux.</p>
        {comparatif}
        <button type="button" className="rpo-btn" onClick={onClose}>Compris</button>
      </Fenetre>
    );
  }

  if (ACHAT_APPLE) return <AchatApple onClose={onClose} lieu={lieu} titre={titre} sousTitre={sousTitre} pour={pour} comparatif={comparatif} classe={classe} finEssaiJusquau={finEssaiJusquau} erreurInitiale={erreurInitiale} formuleInitiale={formuleInitiale} promoIndisponible={promoIndisponible} />;

  const options = formulesProposees({ classe, annuel, mensuel, finEssaiJusquau, fondateur });
  const remiseVue = options.find(o => o.id === formule)?.remise ?? options.find(o => o.remise)?.remise ?? null;
  return (
    <Fenetre label="Réviz+" pose="hello" onClose={onClose}>
      {pour && <span className="rpo-pour">{pour.charAt(0).toUpperCase() + pour.slice(1)}</span>}
      <BandeauOffre remise={remiseVue} />
      <h2 className="rpo-titre">{titre}</h2>
      <p className="rpo-sous">{sousTitre}</p>
      {fondateur && <span className="rpo-sceau">Membre fondateur</span>}
      {comparatif}
      <p className="rpo-preuve">Plus de 1 000 collégiens révisent déjà avec Réviz.</p>
      <span className="rpo-sur rpo-sur--bloc">Ta formule</span>
      <div className="rpo-formules" role="radiogroup" aria-label="Ta formule">
        {options.map(o => (
          <button key={o.id} type="button" role="radio" aria-checked={formule === o.id} disabled={paiement}
            className={`rpo-formule${formule === o.id ? ' is-choisie' : ''}`} onClick={() => setFormule(o.id)}>
            <span className="rpo-radio" aria-hidden="true">{formule === o.id && <Coche />}</span>
            <span className="rpo-formule-txt">
              <b>{o.titre}</b>
              {o.badge && <span className="rpo-avantage">{o.badge}</span>}
              <span>{o.remise ? `${o.remise.detail}, au lieu de ${o.prix.montant}` : o.detail}</span>
            </span>
            <span className="rpo-prix"><b>{o.remise?.montant ?? o.prix.montant}</b><span>{o.cadence}</span></span>
          </button>
        ))}
      </div>
      {fondateur && <p className="rpo-note">Ton prix fondateur reste le même tant que tu restes abonné.</p>}
      {formule === 'pass' && <p className="rpo-note">Payé une fois : pas d’abonnement, rien à résilier. Réviz+ s’arrête tout seul après le brevet.</p>}
      {formule === 'annuel' && <p className="rpo-note">{options.find(o => o.id === 'annuel')?.remise ? `Ensuite ${annuel.montant} par an, résiliable à tout moment.` : 'Un an de Réviz+ coûte moins cher que deux heures de cours particulier.'}</p>}
      {formule === 'mensuel' && options.find(o => o.id === 'mensuel')?.remise && <p className="rpo-note">Ensuite {mensuel.montant} par mois, résiliable à tout moment.</p>}
      {erreur && <p className="rpo-erreur" role="alert">{erreur}</p>}
      <button type="button" className="rpo-btn" onClick={payer} disabled={paiement}>
        {paiement ? <><span className="rpo-anneau" aria-hidden="true" />Ouverture du paiement…</> : 'Passer à Réviz+'}
      </button>
      <p className="rpo-note rpo-note--centre"><Cadenas />{formule === 'pass' ? 'Paiement sécurisé par Stripe. Une seule fois, sans renouvellement.' : 'Paiement sécurisé par Stripe. Sans engagement, résiliable à tout moment.'}</p>
      <ul className="rpo-rassure" aria-label="Nos engagements">
        <li><Coche />Sans publicité</li>
        <li><Coche />Données jamais revendues</li>
        <li><Coche />Un parent peut l’offrir</li>
      </ul>
      <DemanderParent lieu={lieu} enBouton />
      <PourquoiPasGratuit />
    </Fenetre>
  );
}

/**
 * L'offre dans l'app iOS (18/11) : prix de l'App Store, achat intégré, « Restaurer » et conditions
 * d'abonnement exigés par Apple (règle 3.1.2). Un collégien dans un Partage familial déclenche
 * « Demander l'achat » : le parent accepte sur son téléphone.
 * Depuis le 26/11, les mêmes offres que le site : Pass brevet en 3e (achat non renouvelable),
 * Black Friday (offre de lancement datée de l'annuel, appliquée par Apple), fin d'essai (offre
 * promotionnelle du mensuel). Les remises affichées viennent d'App Store Connect, jamais de l'app.
 */
function AchatApple({ onClose, lieu, titre, sousTitre, pour, comparatif, classe, finEssaiJusquau, erreurInitiale = '', formuleInitiale = null, promoIndisponible: promoIndisponibleInitiale = false }) {
  const { refreshPremium } = useAuth() ?? {};
  const navigate = useNavigate();
  const [formules, setFormules] = useState(null); // null = chargement
  const [eligible, setEligible] = useState({}); // produit → offre de lancement encore possible
  const [formule, setFormule] = useState(FORMULE_PAR_DEFAUT);
  const [etat, setEtat] = useState(''); // '' | achat | restauration | en_attente | rien
  const [erreur, setErreur] = useState(erreurInitiale);
  // L'offre promotionnelle n'a pas pu être signée (12/12) : plus proposée, sinon chaque toucher
  // retomberait sur la même erreur. Le mensuel s'affiche alors au prix plein d'Apple.
  const [promoIndisponible, setPromoIndisponible] = useState(promoIndisponibleInitiale);
  const occupe = etat === 'achat' || etat === 'restauration';
  const finEssai = !promoIndisponible && remiseAffichee('mensuel', { finEssaiJusquau })?.raison === 'fin_essai';

  useEffect(() => {
    let vivant = true;
    formulesApple()
      .then(f => {
        if (!vivant) return;
        setFormules(f);
        const premiere = formuleInitiale && f[formuleInitiale] ? formuleInitiale
          : passPropose(classe) && f.pass ? 'pass' : finEssai && f.mensuel?.promo ? 'mensuel' : f[FORMULE_PAR_DEFAUT] ? FORMULE_PAR_DEFAUT : Object.keys(f)[0];
        setFormule(premiere);
        introEligible(f).then(e => { if (vivant) setEligible(e); });
      })
      .catch(() => { if (vivant) { setFormules({}); setErreur('L’App Store ne répond pas. Réessaie dans un moment.'); } });
    return () => { vivant = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Le prix remisé qu'Apple appliquera à cette formule, ou null. */
  function remiseApple(id) {
    const f = formules?.[id];
    if (!f) return null;
    if (f.intro && blackFridayEnCours() && eligible[f.produit.identifier] !== false) {
      return { prix: f.intro.prix, detail: id === 'annuel' ? 'la 1re année' : 'pour commencer', raison: 'black_friday' };
    }
    if (id === 'mensuel' && finEssai && f.promo) return { prix: f.promo.priceString, detail: 'le 1er mois', raison: 'fin_essai' };
    return null;
  }

  async function acheter() {
    if (occupe) return;
    setEtat('achat'); setErreur('');
    const promo = remiseApple(formule)?.raison === 'fin_essai';
    try {
      const r = await achatAppleMesure({ formule, formules, promo, lieu });
      if (r === 'achete') {
        await refreshPremium?.();
        bienvenue({ formule, prix: remiseApple(formule)?.prix ?? formules?.[formule]?.prix });
        return;
      }
      setEtat(r === 'annule' ? '' : r);
    } catch (err) {
      setEtat('');
      if (err?.message === 'PROMO_INDISPONIBLE') { setPromoIndisponible(true); setErreur(MESSAGE_PROMO_INDISPONIBLE); return; }
      setErreur('L’achat n’a pas abouti. Rien n’a été prélevé : réessaie dans un moment.');
    }
  }

  // Après l'achat : la page de bienvenue complète (celle du paiement sur le site), version App Store.
  function bienvenue({ formule: f, prix, restaure } = {}) {
    const q = new URLSearchParams({ magasin: 'apple' });
    if (f) q.set('formule', f);
    if (prix) q.set('prix', prix);
    if (restaure) q.set('restaure', '1');
    onClose?.();
    navigate(`/upgrade-success?${q}`);
  }

  async function restaurer() {
    if (occupe) return;
    setEtat('restauration'); setErreur('');
    try {
      const actif = await restaurerApple();
      if (actif) { await refreshPremium?.(); bienvenue({ restaure: true }); return; }
      setEtat('rien');
    } catch {
      setEtat('');
      setErreur('La restauration n’a pas abouti. Réessaie dans un moment.');
    }
  }

  if (etat === 'en_attente') return <DemandeEnvoyee onClose={onClose} />;

  const options = [
    ...(passPropose(classe) ? [{ id: 'pass', titre: 'Jusqu’au brevet', cadence: 'une fois', badge: 'Spécial 3e',
      detail: `paiement unique, jusqu’au ${PASS_BREVET.finTexte}` }] : []),
    { id: 'annuel', titre: 'À l’année', cadence: 'par an', badge: passPropose(classe) ? null : 'Le plus avantageux',
      detail: formules?.annuel?.devise === 'EUR' ? `soit ${parSemaine(formules.annuel.centimes)} par semaine` : '' },
    { id: 'mensuel', titre: 'Au mois', cadence: 'par mois', detail: 'résiliable à tout moment' },
  ].filter(o => formules?.[o.id]);
  const choisie = options.find(o => o.id === formule);
  const remiseChoisie = choisie && remiseApple(choisie.id);
  const bandeau = options.map(o => remiseApple(o.id)).find(Boolean);
  return (
    <Fenetre label="Réviz+" pose="hello" onClose={onClose}>
      {pour && <span className="rpo-pour">{pour.charAt(0).toUpperCase() + pour.slice(1)}</span>}
      {bandeau && <BandeauOffre remise={bandeau.raison === 'black_friday' ? { raison: 'black_friday' } : { raison: 'fin_essai', jusquau: finEssaiJusquau }} />}
      <h2 className="rpo-titre">{titre}</h2>
      <p className="rpo-sous">{sousTitre}</p>
      {comparatif}
      <span className="rpo-sur rpo-sur--bloc">Ta formule</span>
      {formules === null
        ? <p className="rpo-note rpo-note--centre"><span className="rpo-anneau" aria-hidden="true" />Prix de l’App Store…</p>
        : (
          <div className="rpo-formules" role="radiogroup" aria-label="Ta formule">
            {options.map(o => {
              const r = remiseApple(o.id);
              return (
                <button key={o.id} type="button" role="radio" aria-checked={formule === o.id} disabled={occupe}
                  className={`rpo-formule${formule === o.id ? ' is-choisie' : ''}`} onClick={() => setFormule(o.id)}>
                  <span className="rpo-radio" aria-hidden="true">{formule === o.id && <Coche />}</span>
                  <span className="rpo-formule-txt">
                    <b>{o.titre}</b>
                    {o.badge && <span className="rpo-avantage">{o.badge}</span>}
                    {(r || o.detail) && <span>{r ? `${r.detail}, au lieu de ${formules[o.id].prix}` : o.detail}</span>}
                  </span>
                  <span className="rpo-prix"><b>{r?.prix ?? formules[o.id].prix}</b><span>{o.cadence}</span></span>
                </button>
              );
            })}
          </div>
        )}
      {erreur && <p className="rpo-erreur" role="alert">{erreur}</p>}
      {etat === 'rien' && <p className="rpo-note" role="status">Aucun achat Réviz+ trouvé sur ce compte Apple.</p>}
      <button type="button" className="rpo-btn" onClick={acheter} disabled={occupe || !choisie}>
        {etat === 'achat' ? <><span className="rpo-anneau" aria-hidden="true" />Ouverture de l’App Store…</> : 'Passer à Réviz+'}
      </button>
      <p className="rpo-note rpo-note--centre"><Cadenas />Paiement par l’App Store. Dans un Partage familial, ton parent valide l’achat sur son téléphone.</p>
      <ConditionsApple formule={choisie?.id} formules={formules} remise={remiseChoisie} onClose={onClose} />
      <button type="button" className="rpo-lien" onClick={restaurer} disabled={occupe}>
        {etat === 'restauration' ? 'Recherche…' : 'Restaurer mes achats'}
      </button>
      <PourquoiPasGratuit />
    </Fenetre>
  );
}

/**
 * Achat App Store mesuré de bout en bout (26/11) : caisse, puis payée, annulée, en attente du
 * parent ou échec. Partagé par la feuille d'offre et la fenêtre de fin d'essai (12/12).
 * caisse : ce qu'on ajoute à l'événement « caisse » (geste, moment…).
 * @returns {Promise<'achete'|'annule'|'en_attente'>}
 */
async function achatAppleMesure({ formule, formules, promo, lieu, caisse = {} }) {
  const base = { lieu, formule, magasin: 'apple' };
  mesurer('offre', { etape: 'caisse', ...base, ...(promo && { remise: 'fin_essai' }), ...caisse });
  try {
    const r = await acheterApple(formule, formules, { promo });
    mesurer('offre', { etape: r === 'achete' ? 'payee' : r === 'annule' ? 'caisse_annulee' : 'caisse_en_attente', ...base });
    return r;
  } catch (err) {
    mesurer('offre', { etape: 'caisse_echec', ...base, raison: err?.message ?? 'inconnue' });
    throw err;
  }
}

/**
 * Sous un bouton d'achat App Store, ce qu'exige Apple (règle 3.1.2) : durée, prix, renouvellement
 * automatique, résiliation, conditions d'utilisation et confidentialité.
 * @param {{ formule?: string, formules: object, remise?: { prix: string, detail: string } | null, onClose?: Function }} p
 */
function ConditionsApple({ formule, formules, remise, onClose }) {
  return (
    <p className="rpo-note rpo-legal">
      {!formule ? 'Abonnement renouvelé automatiquement, '
        : formule === 'pass' ? `Pass brevet à ${remise?.prix ?? formules.pass.prix}, payé une fois, sans renouvellement : Réviz+ jusqu’au ${PASS_BREVET.finTexte}, `
        : remise ? `${remise.prix} ${remise.detail}, puis abonnement d’${formule === 'annuel' ? 'un an' : 'un mois'} à ${formules[formule].prix}, renouvelé automatiquement, `
        : `Abonnement d’${formule === 'annuel' ? 'un an' : 'un mois'} à ${formules[formule].prix}, renouvelé automatiquement au même prix, `}
      payé avec le compte Apple.{formule !== 'pass' && ' Il se résilie dans Réglages, ton nom, Abonnements, au moins 24 heures avant la fin de la période.'}
      {' '}<Link to="/legal/cgu" onClick={onClose}>Conditions d’utilisation</Link> · <Link to="/legal/confidentialite" onClick={onClose}>Confidentialité</Link>
    </p>
  );
}

/** « Demander l'achat » (Partage familial) : l'achat attend l'accord du parent. */
function DemandeEnvoyee({ onClose }) {
  return (
    <Fenetre label="Réviz+" pose="hello" onClose={onClose}>
      <h2 className="rpo-titre">Demande envoyée</h2>
      <p className="rpo-sous">Ton parent reçoit la demande sur son téléphone. Dès qu’il l’accepte, Réviz+ s’ouvre ici tout seul.</p>
      <button type="button" className="rpo-btn" onClick={onClose}>Compris</button>
    </Fenetre>
  );
}

const MESSAGE_PROMO_INDISPONIBLE = 'L’offre n’a pas pu être appliquée. Le prix normal est affiché, et rien n’a été prélevé.';

/**
 * Retour arrière depuis Stripe (12/12) : le navigateur peut rendre la page telle qu'on l'a
 * quittée (cache « page précédente »), bouton figé sur « Un instant… ». On la remet à zéro.
 * remettreAZero ne doit toucher qu'à des setters et des refs (stables d'un rendu à l'autre).
 */
function useRetourDuCache(remettreAZero) {
  useEffect(() => {
    const auRetour = e => { if (e.persisted) remettreAZero(); };
    window.addEventListener('pageshow', auRetour);
    return () => window.removeEventListener('pageshow', auRetour);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Dans l'app iOS : les prix de l'App Store (null le temps de les lire, {} si l'App Store ne répond pas). */
function usePrixApple() {
  // Déjà lus (carte de l'accueil) : affichés dès le premier rendu.
  const [formules, setFormules] = useState(() => (ACHAT_APPLE ? formulesAppleDejaLues() : null));
  useEffect(() => {
    if (!ACHAT_APPLE) return undefined;
    let vivant = true;
    formulesAppleEnCache().then(f => { if (vivant) setFormules(f); }).catch(() => { if (vivant) setFormules({}); });
    return () => { vivant = false; };
  }, []);
  return ACHAT_APPLE ? formules : undefined;
}

/**
 * L'offre du moment, avec les prix du bon magasin : ceux du site (api/_offres.js), ou ceux de
 * l'App Store dans l'app iOS, plus chers (commission d'Apple). Sur iPhone, une offre n'existe que
 * si App Store Connect la propose vraiment (offre de lancement de l'annuel, offre promotionnelle
 * du mensuel) : jamais un prix annoncé qu'Apple n'appliquerait pas.
 * @returns {{ raison: 'black_friday'|'fin_essai', titre: string, texte: string, bouton: string, jusquau: number } | null}
 */
export function offreDuMoment({ classe, finEssaiJusquau, apple, maintenant = Date.now() }) {
  const reste = j => tempsRestant(j, maintenant) ?? 'aujourd’hui';
  const finEssai = remiseAffichee('mensuel', { finEssaiJusquau, maintenant });
  const fe = finEssai?.raison === 'fin_essai' ? finEssai : null;
  if (apple !== undefined) {
    if (!apple) return null;
    if (blackFridayEnCours(maintenant) && apple.annuel?.intro) {
      return { raison: 'black_friday', jusquau: BLACK_FRIDAY.fin, titre: `Réviz+ à ${apple.annuel.intro.prix} la 1re année`,
        texte: `Au lieu de ${apple.annuel.prix}. Jusqu’au ${BLACK_FRIDAY.dernierJour}.`, bouton: 'Voir l’offre' };
    }
    if (fe && apple.mensuel?.promo) {
      return { raison: 'fin_essai', jusquau: fe.jusquau, titre: `Ton 1er mois de Réviz+ à ${apple.mensuel.promo.priceString}`,
        texte: `Au lieu de ${apple.mensuel.prix}, ${reste(fe.jusquau)}.`, bouton: `Garder Réviz+ à ${apple.mensuel.promo.priceString}`, prix: apple.mensuel.promo.priceString, base: apple.mensuel.prix };
    }
    if (passPropose(classe, maintenant) && apple.pass) return cartePass(apple.pass.prix, classe, maintenant);
    return null;
  }
  const bf = remiseAffichee('annuel', { maintenant });
  if (bf?.raison === 'black_friday') {
    const pass = passPropose(classe, maintenant);
    return pass
      ? { raison: 'black_friday', jusquau: BLACK_FRIDAY.fin, titre: `Pass brevet à ${BLACK_FRIDAY.remises.pass.montant}`,
        texte: `Réviz+ jusqu’au brevet, payé une fois, au lieu de ${PASS_BREVET.montant}. Jusqu’au ${BLACK_FRIDAY.dernierJour}.`, bouton: 'Voir l’offre' }
      : { raison: 'black_friday', jusquau: BLACK_FRIDAY.fin, titre: `Réviz+ à ${bf.montant} la 1re année`,
        texte: `Au lieu de ${prixDe('annuel').montant}. Jusqu’au ${BLACK_FRIDAY.dernierJour}.`, bouton: 'Voir l’offre' };
  }
  if (fe) {
    return { raison: 'fin_essai', jusquau: fe.jusquau, titre: `Ton 1er mois de Réviz+ à ${fe.montant}`,
      texte: `Au lieu de ${prixDe('mensuel').montant}, ${reste(fe.jusquau)}.`, bouton: `Garder Réviz+ à ${fe.montant}`, prix: fe.montant, base: prixDe('mensuel').montant };
  }
  if (passPropose(classe, maintenant)) return cartePass(PASS_BREVET.montant, classe, maintenant);
  return null;
}

/** En 3e, hors promo : le Pass brevet reste proposé sur l'accueil, plus calmement. */
function cartePass(prix, classe, maintenant) {
  const j = joursAvantBrevet(classe, maintenant);
  return { raison: 'pass', jusquau: PASS_BREVET.fin, titre: 'Réviz+ jusqu’au brevet',
    texte: `${prix} une seule fois, sans abonnement${j ? `. Le brevet est dans ${j} jours.` : '.'}`, bouton: 'Voir le Pass brevet' };
}

const SURTITRES = { black_friday: 'Black Friday', fin_essai: 'Pour toi', pass: 'Spécial 3e' };

/**
 * Carte de l'accueil pendant une offre (26/11) : Black Friday pour tous les élèves sans Réviz+
 * payé, ou les 48 h de l'offre de fin d'essai. Dans le fil, pas en fenêtre : rien n'interrompt.
 */
export function CarteOffreDuMoment({ classe }) {
  const { isPremium, isGuest, offreFinEssaiJusquau } = useAuth() ?? {};
  const [ouverte, setOuverte] = useState(false);
  const apple = usePrixApple();
  const offre = offreDuMoment({ classe, finEssaiJusquau: offreFinEssaiJusquau, apple });
  const visible = !!offre && !isPremium && !isGuest && ACHAT_DANS_L_APP;
  useEffect(() => { if (visible) mesurer('offre', { etape: 'carte', lieu: offre.raison }); }, [visible, offre?.raison]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!visible) return null;
  return (
    <>
      <section className={`rpo-carte-offre rpo-carte-offre--${offre.raison}`} aria-label={SURTITRES[offre.raison]}>
        <Mascot pose={offre.raison === 'pass' ? 'graduation' : 'celebration'} size={76} alt="" aria-hidden="true" />
        <div>
          <span className="rpo-carte-offre-sur">{SURTITRES[offre.raison]}</span>
          <b>{offre.titre}</b>
          <p>{offre.texte}</p>
          <button type="button" className="rpo-btn" onClick={() => setOuverte(true)}>{offre.bouton}</button>
        </div>
      </section>
      {/* 12/12 : la carte a son propre lieu, pour la distinguer de la fenêtre de fin d'essai. */}
      {ouverte && <DecouvrirRevizPlus lieu={offre.raison === 'fin_essai' ? 'carte_fin_essai' : offre.raison} onClose={() => setOuverte(false)} />}
    </>
  );
}

const cleBlackFriday = uid => `reviz-black-friday-2026-${uid}`;

/** La fenêtre du Black Friday a-t-elle déjà été montrée sur cet appareil ? */
export function blackFridayVu(uid) {
  try { return localStorage.getItem(cleBlackFriday(uid)) === '1'; } catch { return true; }
}

/**
 * Black Friday (27-30/11) : une fenêtre à l'ouverture de l'app, une fois par élève, avant toute
 * autre annonce. Pensée pour convertir : le prix et l'économie en gros, la date de fin, une seule
 * action principale (qui ouvre directement le paiement sur le site), et « demander à un parent »
 * juste en dessous, puisque c'est souvent lui qui paie. En 3e, le Pass brevet ; sinon l'annuel.
 * Sur iPhone, les prix d'Apple, et rien si App Store Connect ne propose pas l'offre.
 */
export function AnnonceBlackFriday({ uid, classe, onClose }) {
  const navigate = useNavigate();
  const apple = usePrixApple();
  const [offre, setOffre] = useState(false);
  const [paiement, setPaiement] = useState(false);
  const [erreur, setErreur] = useState('');
  const pass = passPropose(classe) && !ACHAT_APPLE;
  const formule = pass ? 'pass' : 'annuel';
  const site = pass
    ? { prix: BLACK_FRIDAY.remises.pass.montant, base: PASS_BREVET.montant, quoi: 'Réviz+ jusqu’au brevet', detail: 'payé une seule fois, sans abonnement' }
    : { prix: BLACK_FRIDAY.remises.annuel.montant, base: prixDe('annuel').montant, quoi: 'Réviz+ pendant un an', detail: 'la 1re année, puis résiliable à tout moment' };
  const prix = apple === undefined ? site
    : apple?.annuel?.intro ? { prix: apple.annuel.intro.prix, base: apple.annuel.prix, quoi: 'Réviz+ pendant un an', detail: 'la 1re année, puis résiliable à tout moment' } : null;
  // Le profil arrive parfois après l'ouverture : un abonné ne voit jamais la promo.
  const { isPremium } = useAuth() ?? {};
  const ouverte = !isPremium && blackFridayEnCours() && (apple === undefined || apple === null || !!prix);
  useEffect(() => {
    if (!ouverte) { onClose(); return; }
    if (!prix) return; // prix de l'App Store en cours de lecture
    try { localStorage.setItem(cleBlackFriday(uid), '1'); } catch { /* stockage indisponible */ }
    mesurer('offre', { etape: 'vue', lieu: 'black_friday_annonce', formule });
  }, [ouverte, !!prix]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ouverte || !prix) return null;
  if (offre) return <DecouvrirRevizPlus lieu="black_friday" onClose={onClose} />;

  async function profiter() {
    if (ACHAT_APPLE) { setOffre(true); return; }
    if (paiement) return;
    setPaiement(true); setErreur('');
    mesurer('offre', { etape: 'caisse', lieu: 'black_friday_annonce', formule });
    try {
      await startCheckout(formule, { lieu: 'black_friday_annonce' }); // redirection pleine page en cas de succès
    } catch (err) {
      setPaiement(false);
      if (err.message === 'EMAIL_NOT_VERIFIED') { onClose(); navigate('/verify-email', { state: { raison: 'revizplus' } }); }
      else setErreur('Impossible d’ouvrir le paiement. Réessaie dans un moment.');
    }
  }

  return (
    <Fenetre label="Black Friday" onClose={onClose}>
      <div className="rpo-bf">
        <span className="ch-grain" aria-hidden="true" />
        <div className="rpo-bf-txt">
          <span className="rpo-bf-sur">Black Friday</span>
          <b className={`rpo-bf-prix${prix.prix.length > 5 ? ' rpo-bf-prix--long' : ''}`}>{prix.prix}</b>
          <span className="rpo-bf-base">au lieu de <s>{prix.base}</s></span>
        </div>
        <Mascot pose="celebration" size={132} alt="" aria-hidden="true" />
      </div>
      <h2 className="rpa-titre">{prix.quoi}</h2>
      <p className="rpa-texte">{prix.detail.charAt(0).toUpperCase() + prix.detail.slice(1)}. Jusqu’au {BLACK_FRIDAY.dernierJour} à minuit.</p>
      <ul className="rpa-liste">
        <li><span className="rpa-rond rpa-rond--menthe" aria-hidden="true"><BoltIcon /></span><b>Exercices illimités</b><span>au lieu de 3 séances par jour</span></li>
        <li><span className="rpa-rond rpa-rond--lavande" aria-hidden="true"><CameraIcon /></span><b>Scans de leçons illimités</b><span>au lieu de 3 par semaine</span></li>
        <li><span className="rpa-rond rpa-rond--peche" aria-hidden="true"><ChatIcon /></span><b>Réviz IA chaque jour</b><span>50 questions par jour au lieu de 10 par semaine</span></li>
      </ul>
      {erreur && <p className="rpo-erreur" role="alert">{erreur}</p>}
      <button type="button" className="rpo-btn" onClick={profiter} disabled={paiement}>
        {paiement ? <><span className="rpo-anneau" aria-hidden="true" />Ouverture du paiement…</> : `J’en profite à ${prix.prix}`}
      </button>
      <DemanderParent lieu="black_friday_annonce" enBouton />
      <button type="button" className="rpo-lien" onClick={() => setOffre(true)}>Voir toutes les formules</button>
      <button type="button" className="rpo-lien" onClick={onClose}>Plus tard</button>
    </Fenetre>
  );
}

const cleFinEssai = uid => `reviz-fin-essai-vue-${uid}`;
const cleVeilleFinEssai = uid => `reviz-fin-essai-veille-${uid}`;

/** L'écran de fin d'essai a-t-il déjà été montré sur cet appareil ? */
export function finEssaiVue(uid) {
  try { return localStorage.getItem(cleFinEssai(uid)) === '1'; } catch { return true; }
}

/** L'écran de la veille de la fin de l'essai a-t-il déjà été montré sur cet appareil ? */
export function veilleFinEssaiVue(uid) {
  try { return localStorage.getItem(cleVeilleFinEssai(uid)) === '1'; } catch { return true; }
}

// Où Réviz+ s'achète ici (mesure de la fenêtre de fin d'essai).
const MAGASIN = ACHAT_APPLE ? 'apple' : ACHAT_STRIPE ? 'web' : 'aucun';
// Sur un bouton qui passe sur deux lignes (téléphone de 390 px), la coupure tombe après le point :
// « Garder Réviz+ · » puis le prix, collé à sa durée.
const insecable = t => t.replace(/ /g, ' ');

/** Le jour (AAAA-MM-JJ) et l'heure (« 15 h », « 15 h 30 ») d'un instant, à Paris. */
function heureDeParis(t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(t).map(x => [x.type, x.value]));
  return { jour: `${p.year}-${p.month}-${p.day}`, h: Number(p.hour), min: Number(p.minute), heure: `${Number(p.hour)} h${p.minute === '00' ? '' : ` ${p.minute}`}` };
}

/**
 * Quand finit l'essai, heure de Paris : « aujourd’hui à 15 h », « demain à 15 h », « cette nuit à minuit ».
 * La veille n'est montrée qu'à moins de 24 h de la fin : ce n'est jamais plus loin que demain.
 */
export function quandFinitEssai(fin, maintenant = Date.now()) {
  const f = heureDeParis(fin), m = heureDeParis(maintenant);
  if (f.jour === m.jour) return `aujourd’hui à ${f.heure}`;
  // Fin avant 5 h vue l'après-midi ou le soir : « demain » ferait croire à un jour de plus.
  if (f.h < 5 && m.h >= 12) return f.h === 0 && f.min === 0 ? 'cette nuit à minuit' : `cette nuit à ${f.heure}`;
  return `demain à ${f.heure}`;
}

/** Ce que la version gratuite permet (fin d'essai et veille). */
function LimitesGratuites() {
  return (
    <ul className="rpa-liste">
      <li><span className="rpa-rond rpa-rond--menthe" aria-hidden="true"><BoltIcon /></span><b>3 séances d’exercices</b><span>par jour</span></li>
      <li><span className="rpa-rond rpa-rond--lavande" aria-hidden="true"><CameraIcon /></span><b>3 scans de leçons</b><span>par semaine</span></li>
      <li><span className="rpa-rond rpa-rond--peche" aria-hidden="true"><ChatIcon /></span><b>10 questions à Réviz IA</b><span>par semaine</span></li>
    </ul>
  );
}

/**
 * Fin de l'essai de 7 jours (17/11) : jusqu'ici l'élève retombait sur la limite sans un mot.
 * Une fois par appareil, au retour sur l'accueil : ce qui revient en gratuit, puis l'offre.
 * 12/12 (A2-01) : le bouton plein ouvre la caisse du mensuel en un geste, le prix écrit dessus
 * (Stripe sur le site, App Store sur iPhone, au prix lu chez Apple). Si la caisse n'aboutit pas,
 * on se replie sur la feuille d'offre. Le Pass brevet et l'annuel restent dans « Autres formules ». La veille de la fin (moment « veille »), une fenêtre qui prévient seulement, une
 * fois par appareil : aucun paiement depuis elle, car l'offre du 1er mois réduit ne commence
 * qu'à la fin de l'essai (la veille pousserait au prix plein).
 * fin : la fin de l'essai (ms), connue par l'accueil.
 * @param {{ uid: string, moment?: 'fin'|'veille', fin?: number|null, onClose: Function }} p
 */
export function FinEssaiPlus({ uid, moment = 'fin', fin = null, onClose }) {
  if (moment === 'veille') return <VeilleFinEssai uid={uid} fin={fin} onClose={onClose} />;
  return <FinEssaiCaisse uid={uid} fin={fin} onClose={onClose} />;
}

/** La veille : l'heure réelle de la fin, ce qui revient en gratuit, « Compris ». Rien à payer ici. */
function VeilleFinEssai({ uid, fin, onClose }) {
  useEffect(() => {
    try { localStorage.setItem(cleVeilleFinEssai(uid), '1'); } catch { /* stockage indisponible */ }
    // Une étape à elle : la série « fin_essai » ne compte que les fenêtres de fin.
    mesurer('offre', { etape: 'veille_fin_essai', lieu: 'veille_fin_essai', magasin: MAGASIN });
  }, [uid]);
  return (
    <Fenetre label="Dernier jour de Réviz+ offert" onClose={onClose}>
      <div className="rpo-panneau rpo-panneau--peche rpo-panneau--centre rpo-panneau--veille">
        <span className="ch-grain" aria-hidden="true" />
        <Mascot pose="hello" size={150} alt="" aria-hidden="true" />
      </div>
      <h2 className="rpa-titre">{Number.isFinite(fin) ? `Ton essai se termine ${quandFinitEssai(fin)}` : 'Ton essai se termine bientôt'}</h2>
      <p className="rpa-texte">Tu gardes tout ce que tu as révisé. Ensuite, la version gratuite reprend ses limites{' '}:</p>
      <LimitesGratuites />
      <button type="button" className="rpo-btn" onClick={onClose}>Compris</button>
    </Fenetre>
  );
}

/** Le jour de la fin : la caisse du mensuel en un geste. */
function FinEssaiCaisse({ uid, fin, onClose }) {
  const navigate = useNavigate();
  const { offreFinEssaiJusquau, refreshPremium, isPremium } = useAuth() ?? {};
  const [offre, setOffre] = useState(null); // la feuille d'offre : null, ou { erreur, formuleInitiale, promoIndisponible }
  const [paiement, setPaiement] = useState(false);
  const [enAttente, setEnAttente] = useState(false);
  const [, setRecalcul] = useState(0);
  const [profilRelu, setProfilRelu] = useState(false);
  const enCours = useRef(false); // pas de double caisse sur un double toucher
  const mesuree = useRef(false);
  const apple = usePrixApple();
  useRetourDuCache(() => { enCours.current = false; setPaiement(false); });

  // Jusqu'à quand vaut l'offre de 48 h. AuthContext la calcule à la lecture du profil : elle est
  // nulle si le profil a été lu avant la fin de l'essai (app restée ouverte). On la déduit alors
  // de la fin de l'essai, avec la règle du serveur (api/_offres.js), le temps de relire le profil
  // (qui seul sait si l'élève a déjà été abonné) ; ensuite, le profil relu fait foi.
  const deduite = maintenant => (offreFinEssaiJusquau == null && !profilRelu && !isPremium && Number.isFinite(fin)
    ? offreFinEssaiDuProfil({ essaiPlus: { fin } }, maintenant) : null);
  const jusquau = maintenant => offreFinEssaiJusquau ?? deduite(maintenant);
  // 48 h pour garder Réviz+ avec le 1er mois réduit (26/11, api/_offres.js), au prix du bon magasin.
  const remiseA = maintenant => {
    const o = offreDuMoment({ finEssaiJusquau: jusquau(maintenant), apple, maintenant });
    return o?.raison === 'fin_essai' ? o : null;
  };
  const remise = remiseA(Date.now());
  const mensuelSite = prixDe('mensuel', tarifFondateurOuvert()).montant;
  // Le geste unique : sur iPhone, seulement une fois le prix de l'App Store lu (sinon la feuille).
  const direct = ACHAT_STRIPE || (ACHAT_APPLE && !!apple?.mensuel);
  const bouton = !direct ? 'Garder Réviz+'
    : `${insecable('Garder Réviz+ ·')} ${insecable(remise ? `${remise.prix} le 1er mois` : `${ACHAT_APPLE ? apple.mensuel.prix : mensuelSite} par mois`)}`;
  const caisse = { geste: 'direct', moment: 'fin' };

  useEffect(() => {
    try { localStorage.setItem(cleFinEssai(uid), '1'); } catch { /* stockage indisponible */ }
    // Une seule fois, au montage, sans attendre les prix d'Apple : la remise vient de l'offre de
    // fin d'essai ; prix_lu dit si le prix d'Apple était déjà sur le bouton. etape « fin_essai »
    // gardée : les analyses la lisent.
    if (!mesuree.current) {
      mesuree.current = true;
      const avecRemise = remiseAffichee('mensuel', { finEssaiJusquau: jusquau(Date.now()) })?.raison === 'fin_essai';
      mesurer('offre', { etape: 'fin_essai', lieu: 'fin_essai', moment: 'fin', ...(avecRemise && { remise: 'fin_essai' }), magasin: MAGASIN,
        ...(ACHAT_APPLE && { prix_lu: !!apple?.mensuel }) });
    }
    // Remise déduite de la fin de l'essai : le profil est relu pour la confirmer.
    if (deduite(Date.now()) == null) return undefined;
    let vivant = true;
    Promise.resolve(refreshPremium?.()).catch(() => {}).finally(() => { if (vivant) setProfilRelu(true); });
    return () => { vivant = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** La caisse n'a pas abouti : la feuille d'offre, mensuel coché, avec le message. */
  function replier(feuille) {
    enCours.current = false;
    setPaiement(false);
    setOffre({ formuleInitiale: 'mensuel', ...feuille });
  }

  async function garder() {
    if (!direct) { setOffre({}); return; }
    if (enCours.current) return;
    // Le prix a pu changer depuis l'affichage (fin des 48 h, profil relu) : le libellé se met à
    // jour, et ce toucher n'ouvre pas la caisse.
    if ((remiseA(Date.now())?.prix ?? null) !== (remise?.prix ?? null)) { setRecalcul(n => n + 1); return; }
    enCours.current = true;
    setPaiement(true);
    if (ACHAT_APPLE) { await acheterSurIphone(); return; }
    const mesureCaisse = { lieu: 'fin_essai', formule: 'mensuel', ...caisse, ...(remise && { remise: 'fin_essai' }) };
    // Envoi immédiat : la redirection pleine page vers Stripe coupe l'envoi groupé de PostHog.
    mesurer('offre', { etape: 'caisse', ...mesureCaisse }, { send_instantly: true });
    try {
      await startCheckout('mensuel', { lieu: 'fin_essai' }); // redirection pleine page en cas de succès
    } catch (err) {
      mesurer('offre', { etape: 'caisse_echec', ...mesureCaisse, raison: err?.message ?? 'inconnue' });
      if (err?.message === 'EMAIL_NOT_VERIFIED') {
        enCours.current = false;
        setPaiement(false);
        onClose();
        navigate('/verify-email', { state: { raison: 'revizplus' } });
        return;
      }
      replier({ erreur: 'Impossible d’ouvrir le paiement. Réessaie dans un moment.' });
    }
  }

  async function acheterSurIphone() {
    try {
      const r = await achatAppleMesure({ formule: 'mensuel', formules: apple, promo: !!remise, lieu: 'fin_essai', caisse });
      if (r === 'achete') {
        await refreshPremium?.();
        onClose?.();
        navigate(`/upgrade-success?${new URLSearchParams({ magasin: 'apple', formule: 'mensuel', prix: remise ? remise.prix : apple.mensuel.prix })}`);
        return;
      }
      // Annulé : la fenêtre reste. En attente : le parent valide « Demander l'achat ».
      enCours.current = false;
      setPaiement(false);
      if (r === 'en_attente') setEnAttente(true);
    } catch (err) {
      // Offre promo pas signée : jamais d'achat au prix plein quand le bouton annonçait la remise.
      // La feuille s'ouvre sans la remise, au prix plein d'Apple, pour ne pas reboucler.
      if (err?.message === 'PROMO_INDISPONIBLE') replier({ erreur: MESSAGE_PROMO_INDISPONIBLE, promoIndisponible: true });
      else replier({ erreur: 'L’achat n’a pas abouti. Rien n’a été prélevé : réessaie dans un moment.' });
    }
  }

  if (offre) return <DecouvrirRevizPlus lieu="fin_essai" erreur={offre.erreur} formuleInitiale={offre.formuleInitiale} promoIndisponible={offre.promoIndisponible} finEssaiJusquau={jusquau(Date.now())} onClose={onClose} />;
  if (enAttente) return <DemandeEnvoyee onClose={onClose} />;
  return (
    <Fenetre label="Fin de Réviz+ offert" onClose={onClose}>
      <div className={`rpo-panneau rpo-panneau--peche rpo-panneau--fin${ACHAT_DANS_L_APP && remise ? ' rpo-panneau--dense' : ''}`}>
        <span className="ch-grain" aria-hidden="true" />
        <BulleReviz lignes={['Belle semaine avec toi.', 'On continue ensemble ?']} pointe="droite" className="rpo-bulle" />
        <Mascot pose="hello" size={150} alt="" aria-hidden="true" />
      </div>
      <h2 className="rpa-titre">Ta semaine de Réviz+ est finie</h2>
      <p className="rpa-texte">Tu gardes tout ce que tu as révisé. La version gratuite reprend ses limites{' '}:</p>
      <LimitesGratuites />
      {ACHAT_DANS_L_APP && remise && <p className="rpa-texte"><b>Pour toi, {tempsRestant(remise.jusquau) ?? 'aujourd’hui'}{' '}:</b> le 1er mois de Réviz+ à {insecable(remise.prix)} au lieu de {insecable(remise.base)}.</p>}
      {ACHAT_DANS_L_APP && (
        <button type="button" className={`rpo-btn${direct ? ' rpo-btn--prix' : ''}`} onClick={garder} disabled={paiement} aria-busy={paiement}>
          {paiement ? <><span className="rpo-anneau" aria-hidden="true" />{ACHAT_APPLE ? 'Ouverture de l’App Store…' : 'Un instant…'}</> : bouton}
        </button>
      )}
      {/* Pour un lecteur d'écran : l'attente est annoncée (invisible à l'écran). */}
      {ACHAT_DANS_L_APP && <span className="rpo-lecteur" role="status">{paiement ? (ACHAT_APPLE ? 'Ouverture de l’App Store, un instant.' : 'Ouverture du paiement, un instant.') : ''}</span>}
      {direct && ACHAT_STRIPE && (
        <p className="rpo-note rpo-note--centre">{remise ? `Puis ${insecable(mensuelSite)} par mois, sans engagement, résiliable à tout moment.` : 'Sans engagement, résiliable à tout moment.'}</p>
      )}
      {direct && ACHAT_APPLE && (
        <>
          <p className="rpo-note rpo-note--centre"><Cadenas />Paiement par l’App Store. Dans un Partage familial, ton parent valide l’achat sur son téléphone.</p>
          <ConditionsApple formule="mensuel" formules={apple} remise={remise && { prix: remise.prix, detail: 'le 1er mois' }} onClose={onClose} />
        </>
      )}
      {/* Site seulement (DemanderParent ne s'affiche ni dans l'app iOS ni pour un invité). */}
      <DemanderParent lieu="fin_essai" enBouton />
      {/* Les deux sorties sur une ligne quand la largeur le permet : « Continuer en gratuit » reste à l'écran. */}
      {direct ? (
        <div className="rpo-liens">
          <button type="button" className="rpo-lien" onClick={() => setOffre({})} disabled={paiement}>Autres formules</button>
          <button type="button" className="rpo-lien" onClick={onClose}>Continuer en gratuit</button>
        </div>
      ) : (
        <button type="button" className={ACHAT_DANS_L_APP ? 'rpo-lien' : 'rpo-btn'} onClick={onClose}>
          {ACHAT_DANS_L_APP ? 'Continuer en gratuit' : 'Compris'}
        </button>
      )}
    </Fenetre>
  );
}

const LIMITES = {
  scan: {
    pose: 'sleeping', teinte: 'lavande', points: 5,
    bulle: ['Belle semaine de travail.', 'Je fais une pause jusqu’à lundi.'],
    texte: 'Tu as utilisé tes 3 scans de la semaine. Ils reviennent lundi.',
    action: 'Scans illimités avec Réviz+',
  },
  ia: {
    pose: 'thinking', teinte: 'peche', points: 10,
    bulle: ['Que de bonnes questions.', 'Je reprends lundi.'],
    texte: 'Tu as utilisé tes 10 questions de la semaine. Elles reviennent lundi.',
    action: '50 questions par jour avec Réviz+',
  },
  exercices: {
    pose: 'trophy', teinte: 'peche', points: 3,
    bulle: ['Trois séances aujourd’hui.', 'Quel rythme !'],
    texte: 'Tu as fait tes 3 séances d’exercices du jour. Elles reviennent demain.',
    action: 'Exercices illimités avec Réviz+',
  },
};

/**
 * Limite atteinte (scan de la semaine ou questions du jour) ; le programme reste accessible.
 * abonne : l'élève a déjà Réviz+ (ou l'a offert), on ne lui propose pas de l'acheter.
 */
export function LimiteAtteinte({ type = 'scan', limite, abonne = false, offertJusquau, onClose }) {
  const navigate = useNavigate();
  const [offre, setOffre] = useState(false);
  const l = LIMITES[type];
  const n = limite ?? l.points;
  // Compte à rebours jusqu'au retour du quota (11/11), mis à jour chaque minute.
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setMaintenant(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const dans = dansCombien(prochaineRemise(type, maintenant), maintenant);
  const texte = l.texte.replace(/\b(5|10)\b/, String(n)).replace(/(reviennent) (demain|lundi)\./, (_, v) => (dans ? `${v} ${dans}.` : _));
  useEffect(() => { if (!abonne) mesurer('offre', { etape: 'limite', lieu: `limite_${type}` }); }, [abonne, type]);
  if (offre) return <DecouvrirRevizPlus onClose={onClose} lieu={`limite_${type}`} />;
  return (
    <Fenetre label="Limite atteinte" onClose={onClose}>
      <div className={`rpo-panneau rpo-panneau--${l.teinte}`}>
        <span className="ch-grain" aria-hidden="true" />
        <BulleReviz lignes={l.bulle} pointe="droite" className="rpo-bulle" />
        <Mascot pose={l.pose} size={150} alt="" aria-hidden="true" />
      </div>
      <div className="rpo-carte">
        <p>{texte}</p>
        {n <= 10 ? (
          <div className="rpo-points-ligne">
            <span className={`rpo-points rpo-points--${type}`} aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>
            <b>{n} sur {n}</b>
          </div>
        ) : <b className="rpo-points-total">{n} sur {n}</b>}
        {abonne && offertJusquau && <p className="rpo-carte-note">Réviz+ t’est offert jusqu’au {offertJusquau} : c’est déjà la limite la plus haute.</p>}
      </div>
      {!abonne && ACHAT_DANS_L_APP && <button type="button" className="rpo-btn" onClick={() => setOffre(true)}>{l.action}</button>}
      {!abonne && <DemanderParent lieu={`limite_${type}`} />}
      <button type="button" className={`rpo-btn${abonne || !ACHAT_DANS_L_APP ? '' : ' rpo-btn--second'}`} onClick={() => { onClose?.(); navigate('/programme'); }}>{abonne ? 'Réviser mon programme' : 'Réviser mon programme en attendant'}</button>
      <button type="button" className="rpo-lien" onClick={onClose}>Plus tard</button>
    </Fenetre>
  );
}

/**
 * Retour de Stripe sans payer (21/11). Souvent, c'est l'élève qui a lancé le paiement avec la
 * carte d'un parent : la banque demande une validation sur le téléphone du parent, et le
 * paiement échoue. On ne devine pas qui tient le téléphone : réessayer (le parent est là) ou
 * envoyer le lien au parent (il paie de chez lui). Rien ne part sans un toucher.
 */
export function PaiementPasAbouti({ lieu = null, onClose }) {
  const [offre, setOffre] = useState(false);
  // lieu : le bouton d'où était parti le paiement, rendu par Stripe dans l'adresse (12/12).
  useEffect(() => { mesurer('offre', { etape: 'paiement_annule', ...(lieu && { lieu }) }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Le paiement repris reste attribué au bouton d'origine (fin d'essai…), s'il est connu.
  if (offre) return <DecouvrirRevizPlus lieu={lieu ?? 'paiement_annule'} onClose={onClose} />;
  return (
    <Fenetre label="Paiement pas terminé" onClose={onClose}>
      <div className="rpo-panneau rpo-panneau--peche">
        <span className="ch-grain" aria-hidden="true" />
        <BulleReviz lignes={['Pas de souci.', 'Rien n’a été prélevé.']} pointe="droite" className="rpo-bulle" />
        <Mascot pose="pointing" size={150} alt="" aria-hidden="true" />
      </div>
      <h2 className="rpa-titre">Le paiement n’est pas allé au bout</h2>
      <p className="rpa-texte">Si c’est la carte d’un parent, sa banque demande souvent de valider sur son téléphone. Il peut payer de chez lui avec un lien.</p>
      <DemanderParent lieu="paiement_annule" enBouton />
      <button type="button" className="rpo-btn rpo-btn--second" onClick={() => setOffre(true)}>Réessayer</button>
      <button type="button" className="rpo-lien" onClick={onClose}>Plus tard</button>
    </Fenetre>
  );
}

/**
 * Essai de 7 jours (08/11) : la première limite d'exercices offre Réviz+ une semaine,
 * une seule fois par compte. Pas de prix ici : c'est un cadeau, valable aussi dans l'app iOS.
 */
export function CadeauEssaiPlus({ fin, onContinuer }) {
  useEffect(() => { mesurer('offre', { etape: 'essai', lieu: 'limite_exercices' }); }, []);
  const jusquau = new Date(fin).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
  return (
    <Fenetre label="Réviz+ offert 7 jours" onClose={onContinuer}>
      <div className="rpo-panneau rpo-panneau--peche">
        <span className="ch-grain" aria-hidden="true" />
        <BulleReviz lignes={['Trois séances aujourd’hui.', 'Tu mérites un cadeau.']} pointe="droite" className="rpo-bulle" />
        <Mascot pose="celebration" size={150} alt="" aria-hidden="true" />
      </div>
      <h2 className="rpa-titre">Réviz+ t’est offert 7 jours</h2>
      <p className="rpa-texte">Jusqu’au {jusquau}. Rien à payer, rien à activer.</p>
      <ul className="rpa-liste">
        <li><span className="rpa-rond rpa-rond--menthe" aria-hidden="true"><BoltIcon /></span><b>Exercices illimités</b><span>au lieu de 3 séances par jour</span></li>
        <li><span className="rpa-rond rpa-rond--lavande" aria-hidden="true"><CameraIcon /></span><b>Scans illimités</b><span>au lieu de 3 par semaine</span></li>
        <li><span className="rpa-rond rpa-rond--peche" aria-hidden="true"><ChatIcon /></span><b>Réviz IA chaque jour</b><span>50 questions par jour au lieu de 10 par semaine</span></li>
      </ul>
      <button type="button" className="rpo-btn" onClick={onContinuer}>Continuer ma séance</button>
    </Fenetre>
  );
}

const ERREURS_DEMANDE = {
  EMAIL_INVALIDE: 'Cette adresse ne semble pas valable.',
  EMAIL_ELEVE: 'C’est ton adresse : il faut celle d’un parent.',
  DEJA_DEMANDE: 'Tu as déjà envoyé une demande. Tu pourras en renvoyer une dans deux jours.',
  ABONNE: 'Tu as déjà Réviz+.',
};

const peutPartager = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

/**
 * « Demander à un parent » (08/11) : le parent reçoit un lien pour offrir Réviz+, sans compte.
 * Site seulement : l'app iOS ne propose aucun achat (règle 3.1.1).
 * Depuis le 17/11 le lien part d'abord par message (feuille de partage du téléphone :
 * WhatsApp, SMS…) : un collégien connaît rarement l'adresse e-mail d'un parent, et personne
 * n'envoyait la demande. L'e-mail reste proposé en dessous. Sur ordinateur, ou si le partage
 * est annulé, le message se copie (le navigateur d'un ordinateur a parfois une feuille de
 * partage, mais elle ne mène pas au téléphone du parent : on ne s'y fie pas).
 * Le lien est demandé au serveur à l'ouverture du panneau : Safari sur iPhone refuse un
 * partage lancé trop longtemps après le toucher (attente du réseau).
 * @param {{ lieu?: string, enBouton?: boolean }} p  enBouton : un vrai bouton plutôt qu'un lien
 */
export function DemanderParent({ lieu = 'autre', enBouton = false }) {
  const { consent, isGuest } = useAuth();
  // Le partage est celui du téléphone (WhatsApp, SMS). Sur ordinateur, la feuille de partage
  // du navigateur ne mène pas au parent : le message se copie.
  const surTelephone = !useIsDesktop() && peutPartager();
  const [etat, setEtat] = useState('ferme'); // ferme | form | envoi | envoye | partage | copie
  const [email, setEmail] = useState(consent?.parentEmail ?? '');
  const [erreur, setErreur] = useState('');
  const [lien, setLien] = useState(null);
  const [message, setMessage] = useState(''); // '' | creation | pret | erreur
  const preparation = useRef(null);
  // L'adresse donnée pour l'accord parental arrive parfois après l'affichage (session en cache).
  const parentEmail = consent?.parentEmail ?? '';
  useEffect(() => { if (parentEmail) setEmail(e => e || parentEmail); }, [parentEmail]);
  // Le lien mène au paiement Stripe : jamais dans l'app iOS (règle 3.1.1, mineurs).
  if (!ACHAT_STRIPE || isGuest) return null;

  /** Le lien, demandé une seule fois (la promesse est gardée, même en échec on pourra redemander). */
  function preparer() {
    preparation.current ??= lienPourOffrir().then(l => { setLien(l); return l; }).catch(err => { preparation.current = null; throw err; });
    return preparation.current;
  }

  function ouvrir() {
    setEtat('form');
    mesurer('offre', { etape: 'demande_parent_ouverte', lieu });
    preparer().catch(() => { /* pas de réseau : le lien sera redemandé au toucher */ });
  }

  async function partager(url) {
    try {
      await navigator.share({ text: MESSAGE_OFFRIR, url });
      mesurer('offre', { etape: 'demande_parent', lieu, moyen: 'message' });
      setEtat('partage');
    } catch {
      // Partage annulé (ou refusé par le navigateur) : le lien reste là, à copier ou à renvoyer.
      mesurer('offre', { etape: 'demande_parent_annulee', lieu });
      setMessage('pret');
    }
  }

  async function copier(url) {
    try {
      await navigator.clipboard.writeText(`${MESSAGE_OFFRIR} ${url}`);
      mesurer('offre', { etape: 'demande_parent', lieu, moyen: 'copie' });
      setEtat('copie');
    } catch { setMessage('pret'); /* presse-papiers refusé : le lien s'affiche, à sélectionner */ }
  }

  async function parMessage() {
    setErreur('');
    let url = lien;
    if (!url) {
      setMessage('creation');
      try { url = await preparer(); } catch (err) {
        setMessage('erreur');
        setErreur(ERREURS_DEMANDE[err.message] ?? 'Le lien n’a pas pu être créé. Réessaie dans un instant.');
        return;
      }
      setMessage('');
    }
    if (surTelephone) await partager(url);
    else await copier(url);
  }

  async function envoyer(e) {
    e.preventDefault();
    if (etat === 'envoi') return;
    setEtat('envoi'); setErreur('');
    try {
      await demanderAuParent(email.trim());
      mesurer('offre', { etape: 'demande_parent', lieu, moyen: 'mail' });
      setEtat('envoye');
    } catch (err) {
      setErreur(ERREURS_DEMANDE[err.message] ?? 'L’e-mail n’est pas parti. Réessaie dans un moment.');
      setEtat('form');
    }
  }

  if (etat === 'ferme') {
    return (
      <button type="button" className={enBouton ? 'rpo-btn rpo-btn--second' : 'rpo-lien rpo-lien--parent'} onClick={ouvrir}>
        Demander à un parent de me l’offrir
      </button>
    );
  }
  if (etat === 'envoye') {
    return <p className="rpo-demande-ok" role="status"><Coche />C’est parti. Ton parent a reçu un e-mail pour t’offrir Réviz+.</p>;
  }
  if (etat === 'partage' || etat === 'copie') {
    return (
      <div className="rpo-demande-fait">
        <p className="rpo-demande-ok" role="status"><Coche />
          {etat === 'copie' ? 'Message copié. Colle-le dans une conversation avec ton parent.' : 'C’est parti. Ton parent n’a plus qu’à ouvrir le lien.'}
        </p>
        {lien && (
          <button type="button" className="rpo-lien" onClick={() => (surTelephone ? partager(lien) : copier(lien))}>
            {surTelephone ? 'Renvoyer le lien' : 'Copier à nouveau'}
          </button>
        )}
      </div>
    );
  }
  const occupe = etat === 'envoi' || message === 'creation';
  return (
    <form className="rpo-demande" onSubmit={envoyer}>
      <button type="button" className="rpo-btn rpo-btn--second rpo-demande-message" onClick={parMessage} disabled={occupe}>
        {message === 'creation' ? 'Un instant…' : surTelephone ? 'Lui envoyer par message' : 'Copier le message à lui envoyer'}
      </button>
      {message === 'pret' && lien && (
        <input className="rpo-demande-lien" readOnly value={lien} aria-label="Lien à envoyer à ton parent" onFocus={e => e.target.select()} />
      )}
      <p className="rpo-note">Il reçoit un lien pour t’offrir Réviz+, sans créer de compte.</p>
      <span className="rpo-demande-ou">ou par e-mail</span>
      <label htmlFor="rpo-demande-email">L’adresse e-mail d’un parent</label>
      <input id="rpo-demande-email" type="email" inputMode="email" autoComplete="off" required
        value={email} onChange={e => setEmail(e.target.value)} placeholder="parent@exemple.fr" disabled={etat === 'envoi'} />
      {erreur && <p className="rpo-erreur" role="alert">{erreur}</p>}
      <button type="submit" className="rpo-btn rpo-btn--second" disabled={occupe}>
        {etat === 'envoi' ? 'Envoi…' : 'Envoyer la demande'}
      </button>
    </form>
  );
}

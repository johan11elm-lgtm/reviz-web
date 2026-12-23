import { useState, useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { entreeSansSession } from '../utils/retour';
import { sendParentalConsent, donnerAccord, consentErrorMessage } from '../services/consentService';
import { controlerAdresseParent } from '../utils/adresseEmail';
import { track } from '../services/statsService';
import { EntreeEcran, Champ, CaseAccordParent, ERREUR_ACCORD, Encart, RetourAction, LienTexte, Erreur } from '../components/entree/Entree';
import './ConsentPending.entree.css';

// Écran de l'accord d'un parent pour un <15 ans (handoff Claude Design du 22/10, écran 5).
// Depuis le 22/12, l'élève coche « Un de mes parents est d'accord » ; l'e-mail du parent est
// facultatif. Écran choisi librement pendant les 15 jours (« a-fournir », avec « Plus tard ») ;
// imposé quand l'accès est suspendu : délai écoulé sans case (« a-demander »), demande d'avant
// restée sans réponse (« sans-reponse »), ou refus du parent (« refuse » : pas de case, seul le
// parent peut revenir dessus, par e-mail). Trois familles d'écrans : à fournir (pêche), envoyé (menthe), en pause
// (lavande, jamais punitif).

const jours = n => `${n} jour${n > 1 ? 's' : ''}`;

const ECRANS = {
  'a-fournir': {
    teinte: 'peche', expression: 'fier', geste: 'brasEnLair', accord: true,
    bulle: ['Ton compte est prêt.', 'Plus qu’un petit oui de ton parent.'],
    texte: n => <>Comme tu as moins de 15 ans, il faut l’accord d’un parent. Il n’est pas là ? Commence quand même : <b>il te reste {jours(n)}</b>.</>,
    bouton: 'Commencer à réviser',
  },
  'a-demander': {
    teinte: 'lavande', expression: 'endormi', accord: true,
    bulle: ['Ton compte est en pause.', 'Il manque l’accord d’un parent.'],
    texte: () => <>Demande à un de tes parents, puis coche la case : <b>tu retrouves tout, tout de suite</b>.</>,
    bouton: 'Reprendre mes révisions',
  },
  'sans-reponse': {
    teinte: 'lavande', expression: 'inquiet', accord: true,
    bulle: ['Ton parent n’a pas encore répondu.', 'Pose-lui la question directement.'],
    texte: () => <>S’il est d’accord, coche la case : <b>tu retrouves tout, tout de suite</b>.</>,
    bouton: 'Reprendre mes révisions',
  },
  refuse: {
    teinte: 'lavande', expression: 'reflechit',
    bulle: ['Ton parent n’a pas donné son accord.', 'Si c’était une erreur, parles-en avec lui.'],
    texte: () => <>Si c’était une erreur, parles-en avec lui puis renvoie la demande.</>,
    bouton: 'Renvoyer la demande',
  },
  // « Changer d'adresse » alors que la demande est déjà partie (accès ouvert, en attente).
  changer: {
    teinte: 'peche', expression: 'content', champ: true,
    bulle: ['Une autre adresse ?', 'Donne l’e-mail d’un de tes parents.'],
    bouton: 'Envoyer la demande',
  },
};

export default function ConsentPending() {
  const location = useLocation();
  const { state } = location;
  const { currentUser, consentBlocked, consent, refreshGate, logout } = useAuth();
  const navigate = useNavigate();
  const [parentEmail, setParentEmail] = useState(state?.parentEmail ?? consent?.parentEmail ?? '');
  const [sent, setSent]         = useState(false);
  const [changer, setChanger]   = useState(false); // « Changer d'adresse » : réaffiche le champ
  const [loading, setLoading]   = useState(false);
  const [checking, setChecking] = useState(false);
  const [erreur, setErreur]     = useState('');
  const [attente, setAttente]   = useState(false); // « Toujours en attente… » après vérification
  const [accord, setAccord] = useState(false);       // « Un de mes parents est d'accord »
  const [erreurAccord, setErreurAccord] = useState('');
  // Après un envoi, on montre la confirmation : l'élève entre en cliquant « Commencer à réviser ».
  const confirmer = useRef(false);
  // L'adresse pour laquelle une correction a déjà été proposée : renvoyée telle quelle, elle passe.
  const averti = useRef(null);

  const prenom = currentUser?.displayName ?? '';
  const statut = consent?.status ?? 'a-demander';
  const joursRestants = consent?.joursRestants ?? 15;
  const accesOuvert = !!currentUser && !consentBlocked;
  // Pendant les 15 jours, cet écran est un choix : pas de redirection auto.
  const plusTardPossible = statut === 'a-fournir';

  // L'e-mail du parent arrive avec le gate (Firestore) : pré-remplit le champ.
  useEffect(() => {
    if (consent?.parentEmail) setParentEmail(e => e || consent.parentEmail);
  }, [consent?.parentEmail]);

  // Accès rouvert (e-mail parti, parent qui accepte) → on entre.
  useEffect(() => {
    if (confirmer.current) return;
    if (currentUser && !consentBlocked && consent?.status !== 'a-fournir') navigate('/', { replace: true });
  }, [currentUser, consentBlocked, consent?.status, navigate]);

  function plusTard() {
    track('consent_plus_tard');
    navigate('/', { replace: true });
  }

  // Erreur avec la correction probable à toucher (« Tu voulais dire lea@gmail.com ? »).
  function erreurAdresse(message, suggestion) {
    if (!suggestion) return message;
    return <>{message} Tu voulais dire <button type="button" className="en-suggestion"
      onClick={() => { setParentEmail(suggestion); setErreur(''); }}>{suggestion}</button> ?</>;
  }

  async function handleSend() {
    const adresse = parentEmail.trim();
    const controle = controlerAdresseParent(adresse, averti.current);
    if (controle) {
      if (controle.suggestion) averti.current = adresse;
      setErreur(erreurAdresse(controle.erreur, controle.suggestion));
      return;
    }
    setLoading(true); setErreur(''); setAttente(false);
    try {
      await sendParentalConsent(adresse, prenom);
      track('consent_envoye');
      confirmer.current = true;
      setSent(true); setChanger(false);
      // Premier envoi : l'accès s'ouvre (« Commencer à réviser » apparaît).
      await refreshGate?.();
    } catch (err) {
      setErreur(erreurAdresse(consentErrorMessage(err.message), err.suggestion));
    } finally { setLoading(false); }
  }

  // Case cochée (et l'adresse du parent, si l'élève l'a donnée) : l'accès s'ouvre aussitôt.
  async function handleAccord() {
    const adresse = parentEmail.trim();
    const controle = adresse ? controlerAdresseParent(adresse, averti.current) : null;
    if (controle?.suggestion) averti.current = adresse;
    setErreurAccord(accord ? '' : ERREUR_ACCORD);
    setErreur(controle ? erreurAdresse(controle.erreur, controle.suggestion) : '');
    if (!accord || controle) return;
    setLoading(true);
    try {
      await donnerAccord(adresse, prenom, 'accord');
      await refreshGate?.();
      navigate('/', { replace: true });
    } catch (err) {
      if (err.adresse) setErreur(erreurAdresse(consentErrorMessage(err.message), err.suggestion));
      else setErreurAccord(err.message === 'PARENT_A_REFUSE' ? consentErrorMessage(err.message) : 'Ça n’a pas marché. Réessaie dans un instant.');
    } finally { setLoading(false); }
  }

  async function handleCheck() {
    setChecking(true); setErreur(''); setAttente(false);
    // Le parent a accepté : la redirection automatique reprend la main.
    confirmer.current = false;
    try { await refreshGate?.(); } finally { setChecking(false); }
    // Le useEffect ci-dessus redirige automatiquement si l'accès est rouvert.
    setAttente(true);
  }

  async function handleLogout() {
    await logout();
    navigate('/welcome', { replace: true });
  }

  function changerAdresse() {
    setSent(false); setChanger(true); setErreur(''); setAttente(false);
  }

  const deconnexion = <LienTexte onClick={handleLogout}>Se déconnecter</LienTexte>;
  const verifier = (classe) => (
    <button type="button" className={classe} onClick={handleCheck} disabled={checking}>
      {checking ? 'Vérification…' : 'Il a accepté : vérifier'}
    </button>
  );

  // Lien du rappel du lendemain ouvert sans session (souvent dans Safari, pas
  // dans l'app installée) : la connexion, puis retour sur cet écran.
  const sansSession = !currentUser ? entreeSansSession(location) : null;
  if (sansSession && sansSession !== '/welcome') return <Navigate to={sansSession} replace />;

  // ── Envoyé (héros menthe) ──
  if (sent) {
    return (
      <EntreeEcran
        teinte="menthe" expression="content"
        bulle={['Un e-mail est parti.', 'Dès qu’il aura accepté, c’est réglé.']}
        dessous={(
          <>
            <LienTexte onClick={changerAdresse}>Changer d’adresse</LienTexte>
            {!accesOuvert && deconnexion}
          </>
        )}
      >
        <Encart icone="coche" teinte="menthe">
          Un e-mail est parti à <b>{parentEmail.trim()}</b>. Dès qu’il aura accepté, c’est réglé.
        </Encart>
        {accesOuvert
          ? <button type="button" className="en-btn" onClick={() => navigate('/', { replace: true })}>Commencer à réviser</button>
          : verifier('en-btn')}
        {attente && !accesOuvert && <RetourAction ok={false}>Toujours en attente de l’accord de ton parent.</RetourAction>}
        <Erreur>{erreur}</Erreur>
      </EntreeEcran>
    );
  }

  // ── À fournir (pêche) / en pause (lavande) ──
  // « en-attente » n'arrive ici qu'après « Changer d'adresse » (sinon l'accès ouvert redirige).
  const cle = statut !== 'changer' && ECRANS[statut] ? statut : statut === 'en-attente' ? 'changer' : 'a-demander';
  const ecran = ECRANS[cle];
  // Sans adresse connue (ou pour la changer), le champ revient aussi sur « refus ».
  const avecChamp = ecran.accord || ecran.champ || changer || !parentEmail.trim();
  const peutChanger = !avecChamp;
  const relance = cle === 'refuse';

  return (
    <EntreeEcran
      teinte={ecran.teinte} expression={ecran.expression} geste={ecran.geste}
      bulle={ecran.bulle} taille={avecChamp ? 'dense' : 'normal'}
      dessous={(
        <>
          {plusTardPossible && (
            <button type="button" className="en-btn-second" onClick={plusTard}>
              Plus tard, je révise d’abord
              <small>Il te reste {jours(joursRestants)}</small>
            </button>
          )}
          {peutChanger && <LienTexte onClick={changerAdresse}>Changer d’adresse</LienTexte>}
          {deconnexion}
        </>
      )}
    >
      <form className="en-pile" noValidate onSubmit={e => { e.preventDefault(); if (loading) return; if (ecran.accord) handleAccord(); else handleSend(); }}>
        {ecran.texte && <p className="en-texte cp-texte">{ecran.texte(joursRestants)}</p>}
        {ecran.accord && (
          <CaseAccordParent checked={accord} erreur={erreurAccord} onChange={v => { setAccord(v); setErreurAccord(''); }} />
        )}
        {avecChamp ? (
          <Champ id="consent-parent-email" label={`E-mail de ton parent${ecran.accord ? ' (facultatif)' : ''}`} type="email" placeholder="l’adresse de ton parent"
            aide={ecran.accord ? 'On lui écrit pour le prévenir. Il peut confirmer, ou dire non.' : null}
            value={parentEmail} erreur={erreur} autoComplete="email"
            onChange={e => { setParentEmail(e.target.value); setErreur(''); }} />
        ) : <Erreur>{erreur}</Erreur>}
        <button className="en-btn" type="submit" disabled={loading || (!ecran.accord && !parentEmail.trim())}>
          {loading ? (ecran.accord ? 'Un instant…' : 'Envoi…') : ecran.bouton}
        </button>
        {relance && verifier('en-btn-second')}
        {attente && <RetourAction ok={false}>Toujours en attente de l’accord de ton parent.</RetourAction>}
      </form>
    </EntreeEcran>
  );
}

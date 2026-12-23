import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { GuestWall } from '../components/GuestWall';
import { EtoileIA } from '../components/BottomNav';
import { useAuth } from '../context/AuthContext';
import { Mascot } from '../components/Mascot';
import { BulleReviz } from '../components/reviz/BulleReviz';
import { DecouvrirRevizPlus } from '../components/revizplus/RevizPlusOffre';
import { SignalerReponse } from '../components/SignalerReponse';
import { PartagerConversation } from '../components/PartagerConversation';
import { momentDeLaJournee, SYMBOLES_MATHS, inserer, passageAExpliquer, questionExpliquer } from '../utils/outilsIA';
import { coachPreview, loadConversation, saveConversation, renderCoachMessage, COACH_ERREURS } from '../components/CoachChat';
import { sendCoachMessage, CHAT_MAX_MESSAGE_LENGTH } from '../services/chatService';
import { loadLessons, restoreLesson } from '../services/historyService';
import { ajouterControle, agendaLocal, marquerEtape } from '../services/agendaService';
import { ouvertureAgent } from '../utils/agent';
import { jourParis } from '../utils/retour';
import { ouvrirChapitreDuControle } from '../services/controleChapitres';
import { erreursRecentes } from '../services/erreursService';
import { loadCatalogue } from '../services/programmeService';
import { lancerSuite, lireSeance, seancePourIA, suiteDuJour } from '../services/seanceDuJourService';
import { useLancerSeance } from '../hooks/useLancerSeance';
import { objectifDeLaDecouverte } from '../utils/noteEstimee';
import { track } from '../services/statsService';
import { AjoutControle } from '../components/AjoutControle';
import { CarteEmail, useEmailAConfirmer } from '../components/CarteEmail';
import { essaiIA } from '../utils/essaiIA';
import { SUBJECT_MAP, subjectKey, subjectMascot } from '../utils/subjects';
import { hasProgramme, isProgrammeLessonId, PROGRAMME_FALLBACK } from '../utils/programme';
import { intituleControle, matiereControle } from '../utils/agenda';
import { quotaCoachDuJour } from '../utils/revizPlus';
import { TEINTES, teinteMatiere } from '../utils/teinteMatiere';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { estTelephone } from '../utils/ecran';
import { useModalA11y } from '../hooks/useModalA11y';
import '../components/RevizPlus.css';
import { ACHAT_DANS_L_APP } from '../utils/achat';
import './Coach.css';

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Pastel de la matière et point de la pastille leçon (handoff Réviz IA du 21/10).
const COULEURS = new Map([
  [TEINTES.lavande, { pastel: 'var(--rv-lavande)', point: 'var(--rv-lavande-point)' }],
  [TEINTES.peche, { pastel: 'var(--rv-peche-pale)', point: 'var(--rv-peche-point)' }],
  [TEINTES.rose, { pastel: 'var(--rv-rose)', point: 'var(--rv-rose-point)' }],
  [TEINTES.menthe, { pastel: 'var(--rv-menthe)', point: 'var(--rv-menthe-point)' }],
]);
const couleurs = matiere => COULEURS.get(teinteMatiere(matiere ?? '')) ?? COULEURS.get(TEINTES.peche);

// Réviz IA sans leçon (en agent : agenda, erreurs, programme ; api/_agent.js) : sa conversation.
const AGENT = 'reviz-ia';
// Les cartes de l'agent : où mène « Commencer », et la mascotte de chacune.
// Une carte « quiz » de Réviz IA ouvre la séance d'exercices, qui a remplacé le quiz le 29/10.
const ROUTE_FORMAT = { fiche: '/analyse', flashcards: '/flashcards', quiz: '/exercices', exercices: '/exercices', resume: '/resume', carte_mentale: '/mindmap' };
const POSE_FORMAT = { fiche: 'reading', flashcards: 'flashcard', quiz: 'quiz', resume: 'reading', carte_mentale: 'thinking', controle_blanc: 'examen', erreurs: 'quiz', defi: 'quiz', seance: 'celebration' };
const majuscule = s => (s ? s[0].toUpperCase() + s.slice(1) : s);

// Relances sous la dernière réponse : le libellé, et ce qui part vraiment au serveur.
const RELANCES = {
  'Fais-moi réciter': 'Fais-moi réciter : pose-moi une question à la fois.',
  'Un exemple': 'Donne-moi un exemple concret.',
  'Plus simple': 'Explique-moi ça plus simplement.',
};

const Retour = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
);
const Horloge = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
const Croix = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
);
const Loupe = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);
const Plus = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);
const Micro = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
);
const Envoyer = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
);
const Coche = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const Appareil = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
);
const Livre = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" /></svg>
);

// Titre court pour les cartes et la pastille : « La Révolution française, 1789-1799 » → « la Révolution française ».
const court = titre => {
  const t = titre.split(/\s*[,:(]\s*/)[0].trim() || titre;
  return /^(La|Le|Les|L’|L')\s?/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
};

const dateLecon = l => (isProgrammeLessonId(l.id) ? 'Chapitre du programme'
  : l.scannedAt ? `Scannée le ${new Date(l.scannedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : '');

/**
 * Une carte proposée par Réviz IA sans leçon : noter un contrôle (Ajouter, ou Modifier dans la
 * feuille de l'agenda) ou lancer une révision (Commencer). L'appli agit avec son code habituel ;
 * pendant que la réponse s'écrit, la carte se montre sans ses boutons.
 */
function CarteIA({ carte, enCours, onAjouter, onModifier, onCommencer }) {
  const controle = carte.type === 'controle';
  return (
    <div className="ia-action">
      <span className="ia-action-rond" aria-hidden="true">
        <Mascot pose={controle ? matiereControle(carte.matiere).mascot : (POSE_FORMAT[carte.format] ?? 'reading')} size={40} alt="" />
      </span>
      <span className="ia-action-txt">
        <b>{controle ? intituleControle(carte) : carte.titre}</b>
        <span>{controle ? `${majuscule(carte.jour)} · ${carte.titre}` : carte.sous}</span>
      </span>
      {!enCours && (controle && carte.ajoute ? (
        <Link className="ia-action-fait" to="/agenda">Ajouté · voir mon plan</Link>
      ) : (
        <span className="ia-action-btns">
          {controle ? (
            <>
              <button type="button" className="ia-action-btn" onClick={onAjouter} aria-label={`Ajouter à l’agenda : ${intituleControle(carte)}, ${carte.jour}`}>Ajouter</button>
              <button type="button" className="ia-action-btn ia-action-btn--blanc" onClick={onModifier} aria-label="Modifier avant d’ajouter">Modifier</button>
            </>
          ) : <button type="button" className="ia-action-btn" onClick={onCommencer} aria-label={`Commencer : ${carte.titre}, ${carte.sous}`}>Commencer</button>}
        </span>
      ))}
    </div>
  );
}

/** « Sur quelle leçon ? » : Réviz IA sur toutes les matières, puis recherche et leçons par matière, le choix coché. */
function ChoixLecon({ lecons, activeId, onSelect, onClose, grand }) {
  const ref = useModalA11y(onClose, true);
  const [q, setQ] = useState('');
  const r = q.trim().toLowerCase();
  const ordre = Object.keys(SUBJECT_MAP);
  const groupes = [];
  lecons.filter(l => !r || l.metadata.title.toLowerCase().includes(r)).forEach(l => {
    const nom = l.metadata.subject || 'Autre';
    let g = groupes.find(x => x.nom === nom);
    if (!g) groupes.push(g = { nom, cle: subjectKey(nom), lecons: [] });
    g.lecons.push(l);
  });
  groupes.sort((a, b) => (ordre.indexOf(a.cle) + 1 || 99) - (ordre.indexOf(b.cle) + 1 || 99));
  return (
    <div className="ia-voile" onClick={onClose}>
      <div className={`ia-choix${grand ? ' ia-choix--fenetre' : ''}`} ref={ref} role="dialog" aria-modal="true" aria-label="Sur quelle leçon ?" onClick={e => e.stopPropagation()}>
        {!grand && <span className="ia-poignee" aria-hidden="true" />}
        <div className="ia-choix-tete">
          <h2>Sur quelle leçon&nbsp;?</h2>
          <button type="button" className="ia-fermer" onClick={onClose} aria-label="Fermer"><Croix /></button>
        </div>
        <label className="ia-recherche">
          <Loupe />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Chercher une leçon" aria-label="Chercher une leçon" />
        </label>
        <div className="ia-choix-liste">
          {!r && (
            <ul className="ia-groupe">
              <li>
                <button type="button" className="ia-lecon" aria-pressed={!activeId} onClick={() => onSelect(null)}>
                  <span className="ia-lecon-rond" style={{ background: 'var(--rv-lavande)' }} aria-hidden="true"><EtoileIA id="rv-ia-choix-agent" size={24} /></span>
                  <span className="ia-lecon-txt"><b>Toutes mes matières</b><span>Réviz IA connaît tes contrôles et ton programme</span></span>
                  <span className={`ia-radio${!activeId ? ' is-choisie' : ''}`} aria-hidden="true">{!activeId && <Coche />}</span>
                </button>
              </li>
            </ul>
          )}
          {groupes.map(g => (
            <section key={g.nom}>
              <div className="ia-groupe-tete"><span>{g.nom}</span><span>{pluriel(g.lecons.length, 'leçon')}</span></div>
              <ul className="ia-groupe">
                {g.lecons.map(l => {
                  const choisie = l.id === activeId;
                  return (
                    <li key={l.id}>
                      <button type="button" className="ia-lecon" aria-pressed={choisie} onClick={() => onSelect(l.id)}>
                        <span className="ia-lecon-rond" style={{ background: couleurs(g.nom).pastel }} aria-hidden="true">
                          <Mascot pose={subjectMascot(g.nom)} size={grand ? 38 : 36} alt="" />
                        </span>
                        <span className="ia-lecon-txt"><b>{l.metadata.title}</b><span>{dateLecon(l)}</span></span>
                        <span className={`ia-radio${choisie ? ' is-choisie' : ''}`} aria-hidden="true">{choisie && <Coche />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {!groupes.length && <p className="ia-vide">Aucune leçon ne correspond.</p>}
        </div>
      </div>
    </div>
  );
}

/** Téléphone : les discussions passées (derrière l'horloge). */
function Discussions({ recents, activeId, onSelect, onNouvelle, onClose }) {
  const ref = useModalA11y(onClose, true);
  return (
    <div className="ia-voile" onClick={onClose}>
      <div className="ia-choix" ref={ref} role="dialog" aria-modal="true" aria-label="Tes discussions" onClick={e => e.stopPropagation()}>
        <span className="ia-poignee" aria-hidden="true" />
        <div className="ia-choix-tete">
          <h2>Tes discussions</h2>
          <button type="button" className="ia-fermer" onClick={onClose} aria-label="Fermer"><Croix /></button>
        </div>
        <button type="button" className="ia-nouvelle" onClick={onNouvelle}><EtoileIA id="rv-ia-nouvelle-tel" size={18} />Nouvelle discussion</button>
        <div className="ia-choix-liste">
          <div className="ia-groupe-tete"><span>Récents</span></div>
          {recents.length ? (
            <ul className="ia-groupe">
              {recents.map(({ lecon, apercu }) => (
                <li key={lecon.id}>
                  <button type="button" className="ia-lecon" aria-current={lecon.id === activeId ? 'true' : undefined} onClick={() => onSelect(lecon.id)}>
                    <span className="ia-lecon-txt"><b>{lecon.metadata.title}</b><span>{apercu.fromCoach ? 'Réviz IA : ' : 'Toi : '}{apercu.text}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="ia-vide">Pas encore de discussion. Pose ta première question.</p>}
        </div>
      </div>
    </div>
  );
}

/** Dictée (Web Speech) : le texte entendu s'ajoute au champ. Absente si le navigateur ne sait pas faire. */
function useDictee(onTexte) {
  const Reco = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
  const [ecoute, setEcoute] = useState(false);
  const reco = useRef(null);
  useEffect(() => () => reco.current?.abort?.(), []);
  if (!Reco) return null;
  return {
    ecoute,
    basculer() {
      if (ecoute) { reco.current?.stop(); return; }
      const r = new Reco();
      r.lang = 'fr-FR';
      r.interimResults = false;
      r.onresult = e => onTexte([...e.results].map(x => x[0].transcript).join(' '));
      r.onend = () => setEcoute(false);
      r.onerror = () => setEcoute(false);
      reco.current = r;
      r.start();
      setEcoute(true);
    },
  };
}

/**
 * Page Réviz IA (handoff Claude Design du 21/10) : le prof particulier qui connaît la leçon.
 * Une conversation par leçon (sessionStorage, comme le panneau des formats). Accueil « Salut
 * Léa. », réponses sans bulle précédées de l'étoile, relances, champ à bord dégradé avec la
 * leçon attachée, « Réviz réfléchit… » puis le texte qui arrive, carte de limite gratuite.
 * Téléphone : en-tête et champ, sans barre du bas. Ordinateur : colonne des discussions à gauche.
 *
 * Sans `?lesson=` : Réviz IA sur toutes les matières, en agent (docs/plan-reviz-ia-agent.md,
 * étape 2). Elle lit l'agenda, les erreurs et le programme, dit ce qu'elle regarde, et propose
 * des cartes que l'élève valide (CarteIA).
 */
export default function Coach() {
  const isDesktop = useIsDesktop();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { isGuest, hasRevizPlus, getUserLevel, currentUser } = useAuth();
  const lecons = useMemo(() => loadLessons(), []);
  const parametre = params.get('lesson');
  const lecon = parametre ? (lecons.find(l => l.id === parametre) ?? null) : null;
  const leconId = lecon?.id ?? null;
  const cle = leconId ?? AGENT;

  const [messages, setMessages] = useState(() => loadConversation(cle));
  const [saisie, setSaisie] = useState(() => location.state?.question ?? '');
  const [brouillon, setBrouillon] = useState(null); // null : rien en cours ; '' : réfléchit ; texte : écrit
  const [erreur, setErreur] = useState(null);
  const [quotaOut, setQuotaOut] = useState(false);
  const [quota, setQuota] = useState(() => quotaCoachDuJour());
  const [choix, setChoix] = useState(false);
  const [histo, setHisto] = useState(false);
  const [menuPlus, setMenuPlus] = useState(false);
  const [offre, setOffre] = useState(false);
  const [outil, setOutil] = useState(null); // agent : ce qu'il regarde en ce moment
  const [cartesEnCours, setCartesEnCours] = useState([]);
  const [ajout, setAjout] = useState(null); // carte de contrôle ouverte dans la feuille de l'agenda
  // E-mail pas confirmé : quelques questions d'essai d'abord (utils/essaiIA.js), puis la carte
  // d'activation à la place du champ. Du 31/10 au 09/11, la carte arrivait avant toute question :
  // 106 élèves refoulés, 20 seulement ont confirmé. refusEmail : le serveur vient de refuser.
  const aConfirmer = useEmailAConfirmer();
  const [refusEmail, setRefusEmail] = useState(false);
  const [essai, setEssai] = useState(() => essaiIA(currentUser?.uid));
  const bloqueEmail = refusEmail || (aConfirmer && essai.fini);
  const fil = useRef(null);
  const champ = useRef(null);
  const enCours = brouillon !== null;
  // La séance du jour, comme sur l'accueil (24/12) : Réviz IA sans leçon la connaît et peut la lancer.
  const sansLecon = !lecon;
  const niveau = getUserLevel();
  const classe = hasProgramme(niveau) ? niveau.classe : PROGRAMME_FALLBACK;
  const [catalogue, setCatalogue] = useState(undefined); // undefined : en route ; null : indisponible
  // Rien à proposer au bout de 700 ms : les raccourcis s'affichent, et la séance n'arrive plus
  // après coup les pousser sous le doigt de l'élève (24/12).
  const [tropTard, setTropTard] = useState(false);
  useEffect(() => {
    if (!sansLecon || isGuest) return undefined;
    let vivant = true;
    setTropTard(false);
    const t = setTimeout(() => setTropTard(true), 700);
    loadCatalogue(classe).catch(() => null).then(c => { if (vivant) setCatalogue(c); });
    return () => { vivant = false; clearTimeout(t); };
  }, [sansLecon, isGuest, classe]);
  const maSeance = (c = catalogue ?? null) => seancePourIA({ uid: currentUser?.uid ?? null, plus: hasRevizPlus, catalogue: c, classe });
  // Une question venue de l'accueil part dès l'ouverture : le catalogue a une seconde pour arriver
  // (déjà en mémoire le plus souvent), sinon Réviz IA répondrait à « je fais quoi » sans la séance.
  const seanceAJoindre = async () => maSeance(catalogue ?? await Promise.race([loadCatalogue(classe).catch(() => null), new Promise(r => setTimeout(r, 1000, null))]));
  const { partir } = useLancerSeance();
  // Sans leçon, Réviz IA parle la première : les questions ratées hier, sinon l'étape du jour du
  // plan du contrôle le plus proche, sinon la séance du jour (calculé ici, sans appel au modèle).
  const ouvertureCalculee = useMemo(() => (lecon ? null : ouvertureAgent({
    aujourdhui: jourParis(),
    controles: agendaLocal(currentUser?.uid).controles,
    erreurs: erreursRecentes(currentUser?.uid),
    seance: isGuest ? null : maSeance(),
  })), [lecon, currentUser?.uid, catalogue]); // eslint-disable-line react-hooks/exhaustive-deps
  const attente = sansLecon && !isGuest && !ouvertureCalculee && catalogue === undefined && !tropTard;
  const manquee = useRef(false);
  if (tropTard && !ouvertureCalculee) manquee.current = true;
  if (!tropTard) manquee.current = false;
  const ouverture = manquee.current ? null : ouvertureCalculee;
  // Question tapée dans la recherche de l'accueil (« Demander à Réviz IA ») : elle part tout de suite.
  const envoiAuto = useRef(location.state?.envoyer ? location.state.question : null);

  useEffect(() => { setMessages(loadConversation(cle)); setErreur(null); }, [cle]);
  useEffect(() => { saveConversation(cle, messages); }, [messages, cle]);
  useEffect(() => {
    const question = envoiAuto.current;
    envoiAuto.current = null;
    if (!question || isGuest) return;
    // Un retour arrière ou un rechargement ne la renvoie pas.
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    // E-mail à confirmer : elle reste dans le champ, qui revient une fois l'e-mail confirmé.
    if (!bloqueEmail) envoyer(question);
  }, []);
  // Le fil suit la réponse qui s'écrit seulement si l'élève est déjà en bas : remonté pour relire le
  // début, il n'est plus ramené en bas à chaque morceau reçu. Envoyer une question le recolle en bas.
  // C'est le fil qui défile (téléphone : .app est figé à la hauteur de l'écran) ; sur tablette, où
  // .app grandit avec son contenu, c'est la page.
  const colle = useRef(true);
  // L'accueil (aucun message) se lit depuis le haut : collé en bas, il s'ouvrait mascotte coupée (24/12).
  const surAccueil = useRef(true);
  surAccueil.current = !messages.length && brouillon === null;
  useEffect(() => {
    // En capture sur le document : on entend aussi le défilement du fil (qui ne remonte pas).
    const mesurer = () => {
      if (surAccueil.current) { colle.current = true; return; }
      const el = fil.current;
      const reste = el && el.scrollHeight > el.clientHeight + 1 ? el.scrollHeight - el.scrollTop - el.clientHeight
        : document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
      colle.current = reste < 80;
    };
    document.addEventListener('scroll', mesurer, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', mesurer, { capture: true });
  }, []);
  useEffect(() => {
    const el = fil.current;
    if (surAccueil.current && !erreur) { if (el) el.scrollTop = 0; return; }
    if (!colle.current) return;
    if (el) el.scrollTop = el.scrollHeight;
    // Tablette seulement : sur téléphone, faire défiler la fenêtre (qui ne défile pas) laissait Safari iOS
    // décalé après la fermeture du clavier, et plus aucun toucher ne tombait au bon endroit (Johan, 24/10).
    if (!isDesktop && !telephone()) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [messages, brouillon, erreur, isDesktop]);
  // Téléphone : la page prend exactement la zone visible (visualViewport), clavier ouvert ou non. Safari ne
  // réduit pas la page quand le clavier s'ouvre : une barre de saisie fixée en bas restait derrière le
  // clavier. Ici la barre est en bas de la page, dans le flux, donc toujours juste au-dessus du clavier.
  // Clavier fermé : la page est remise en place (voir remettreLaPage).
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !telephone()) return;
    const maj = () => {
      const page = fil.current?.closest('.ia-page');
      const clavier = hauteurPage() - vv.height - vv.offsetTop > 40;
      page?.style.setProperty('--ia-hauteur', `${Math.round(vv.height)}px`);
      page?.style.setProperty('--ia-haut', `${Math.round(vv.offsetTop)}px`);
      page?.toggleAttribute('data-clavier', clavier);
      if (!clavier) remettreLaPage();
      if (colle.current && !surAccueil.current && fil.current) fil.current.scrollTop = fil.current.scrollHeight;
    };
    maj();
    vv.addEventListener('resize', maj);
    vv.addEventListener('scroll', maj);
    return () => { vv.removeEventListener('resize', maj); vv.removeEventListener('scroll', maj); };
  }, []);
  useEffect(() => {
    const el = champ.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [saisie]);

  const dictee = useDictee(t => setSaisie(s => (s ? `${s} ${t}` : t)));
  // Petites touches (11/11) : déclarées avant le mur des invités (règles des hooks).
  const [clavierMaths, setClavierMaths] = useState(false);
  function insererSymbole(x) {
    const el = champ.current;
    const { valeur, curseur } = inserer(saisie, el?.selectionStart, el?.selectionEnd, x);
    setSaisie(valeur);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(curseur, curseur); });
  }
  // « Expliquer » sur un mot ou un passage surligné dans une réponse de Réviz IA (11/11).
  const [surligne, setSurligne] = useState(null); // { passage, x, y }
  useEffect(() => {
    const suivre = () => {
      const sel = window.getSelection?.();
      const noeud = sel?.anchorNode?.parentElement;
      const passage = sel && !sel.isCollapsed && noeud?.closest?.('.ia-reponse-txt') ? passageAExpliquer(sel.toString()) : null;
      if (!passage) { setSurligne(null); return; }
      const r = sel.getRangeAt(0).getBoundingClientRect();
      setSurligne({ passage, x: Math.min(Math.max(r.left + r.width / 2, 90), window.innerWidth - 90), y: Math.max(r.top - 8, 60) });
    };
    document.addEventListener('selectionchange', suivre);
    return () => document.removeEventListener('selectionchange', suivre);
  }, []);
  if (isGuest) {
    return <GuestWall action={"parler à Réviz\u00a0IA"} text="Réviz IA demande un compte. C'est gratuit, et tout ce que tu as révisé en mode essai te suit." />;
  }

  const limite = quotaOut || (!hasRevizPlus && quota?.remaining === 0);
  async function envoyer(texte) {
    const contenu = texte.trim();
    if (!contenu || enCours || limite || bloqueEmail) return;
    // Première question après l'ouverture de Réviz IA : elle fait partie de la conversation.
    const avant = !messages.length && ouverture
      ? [{ role: 'assistant', content: ouverture.texte, ...(ouverture.carte ? { cartes: [ouverture.carte] } : {}) }]
      : messages;
    const historique = [...avant, { role: 'user', content: contenu }];
    colle.current = true;
    setMessages(historique);
    setSaisie('');
    setErreur(null);
    setBrouillon('');
    setOutil(null);
    setCartesEnCours([]);
    try {
      const { text, cartes: proposees = [], sig } = await sendCoachMessage({
        lessonId: leconId,
        history: historique,
        level: getUserLevel(),
        // Le texte qui reprend après un outil efface « Je regarde ton agenda… ».
        onDelta: t => { setBrouillon(t); setOutil(null); },
        onOutil: setOutil,
        onCarte: setCartesEnCours,
        ...(leconId ? {} : { erreurs: erreursRecentes(currentUser?.uid), seance: await seanceAJoindre(), objectif: objectifDeLaDecouverte(currentUser?.uid) }),
      });
      proposees.forEach(k => track('ia_carte_proposee', { type: k.type, format: k.format ?? null }));
      setMessages([...historique, { role: 'assistant', content: text, ...(proposees.length ? { cartes: proposees } : {}), ...(sig ? { sig } : {}) }]);
    } catch (err) {
      if (err.message === 'CHAT_LIMIT') setQuotaOut(true);
      else if (err.message === 'EMAIL_NOT_VERIFIED') setRefusEmail(true);
      else setErreur(COACH_ERREURS[err.message] ?? 'Oups, ça a coincé. Réessaie dans un instant.');
      // La question n'est pas comptée : elle revient dans le champ.
      setMessages(messages);
      setSaisie(contenu);
    } finally {
      setBrouillon(null);
      setOutil(null);
      setCartesEnCours([]);
      setQuota(quotaCoachDuJour());
      setEssai(essaiIA(currentUser?.uid));
    }
  }
  // id null (ou AGENT, depuis les discussions) : Réviz IA sur toutes les matières.
  const choisir = id => { setParams(id && id !== AGENT ? { lesson: id } : {}, { replace: true }); setChoix(false); setHisto(false); };
  const nouvelle = () => { setMessages([]); setErreur(null); setHisto(false); };
  const retour = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'));

  // Cartes de l'agent : l'élève valide, l'appli fait avec son code habituel.
  const marquerAjoute = (i, j) => setMessages(ms => ms.map((m, k) => (k === i ? { ...m, cartes: m.cartes.map((x, l) => (l === j ? { ...x, ajoute: true } : x)) } : m)));
  async function ajouterCarte(i, j, carte) {
    try {
      await ajouterControle(currentUser, { matiere: carte.matiere, titre: carte.titre, date: carte.date, chapitres: carte.chapitres, classe: carte.classe, programme: carte.programme });
      track('ia_carte_validee', { type: 'controle' });
      marquerAjoute(i, j);
    } catch {
      setErreur('Le contrôle n’a pas pu être ajouté. Réessaie.');
    }
  }
  async function commencer(carte) {
    track('ia_carte_validee', { type: 'revision', format: carte.format });
    if (carte.format === 'seance') {
      // Première étape faite : la deuxième. Sinon /seance la prépare et l'ouvre (ou l'accueil, si tout est fait).
      const faite = lireSeance(currentUser?.uid ?? null);
      const suite = suiteDuJour(faite?.faites ? faite : null, { uid: currentUser?.uid, plus: hasRevizPlus });
      return suite ? partir(suite.type, () => lancerSuite(currentUser.uid, 'ia')) : navigate('/seance?depuis=ia');
    }
    try {
      if (carte.format === 'controle_blanc') return navigate(`/controle?c=${encodeURIComponent(carte.controleId)}`);
      // Une étape du plan lancée d'ici compte comme faite, comme depuis l'accueil (le contrôle blanc se coche à la copie rendue).
      if (carte.etape && carte.controleId) await marquerEtape(currentUser, carte.controleId, carte.etape).catch(() => {});
      if (carte.format === 'erreurs' || carte.format === 'defi') {
        if (!restoreLesson(carte.lessonId)) throw new Error('COURS_EFFACE');
        return navigate(carte.format === 'defi' ? '/quiz?erreurs=1&defi=1&depuis=ia' : '/quiz?erreurs=1');
      }
      await ouvrirChapitreDuControle({ classe: carte.classe, programme: carte.programme }, carte.chapitre);
      return navigate(ROUTE_FORMAT[carte.format] ?? '/analyse');
    } catch {
      return setErreur('Ce chapitre ne s’ouvre pas pour le moment. Retrouve-le dans ton programme.');
    }
  }

  const titre = lecon?.metadata.title ?? null;
  const titreCourt = titre ? court(titre) : null;
  const c = couleurs(lecon?.metadata.subject);
  const prenom = currentUser?.displayName?.split(' ')[0];
  // L'accueil suit le moment de la journée (11/11, repris de Knowunity).
  const moment = momentDeLaJournee();
  const vide = messages.length === 0 && !enCours;
  const apercuAgent = coachPreview(AGENT);
  const recents = [
    ...(apercuAgent ? [{ lecon: { id: AGENT, metadata: { title: 'Toutes mes matières' } }, apercu: apercuAgent }] : []),
    ...lecons.map(l => ({ lecon: l, apercu: coachPreview(l.id) })).filter(x => x.apercu),
  ];
  const cartes = lecon ? [
    { titre: `Explique-moi ${titreCourt}`, sous: "comme si j'avais 10 ans", envoi: `Explique-moi « ${titre} » comme si j'avais 10 ans.` },
    { titre: 'Fais-moi réciter', sous: titreCourt, envoi: `Fais-moi réciter « ${titre} » : pose-moi une question à la fois.` },
    { titre: 'Scanne ma leçon', sous: 'et prépare un quiz', aller: '/scan' },
    { titre: 'Prépare mon contrôle', sous: 'un plan en 3 jours', envoi: `Prépare-moi un plan de révision en 3 jours pour mon contrôle sur « ${titre} ».` },
  ] : [
    { titre: `Je fais quoi ${moment} ?`, sous: 'selon tes contrôles', envoi: `Je fais quoi ${moment} ?` },
    { titre: "J'ai un contrôle", sous: 'on le note ensemble', remplir: "J'ai un contrôle de " },
    { titre: 'Refaire mes erreurs', sous: 'les questions ratées', envoi: 'Fais-moi refaire mes erreurs récentes.' },
    { titre: 'Explique-moi', sous: 'une notion du programme', remplir: 'Explique-moi ' },
  ];
  const remplir = texte => { setSaisie(texte); requestAnimationFrame(() => champ.current?.focus()); };
  // Gratuit : 10 questions par semaine ; Réviz+ : 50 par jour (api/_chatQuota.js). Quota pas encore
  // reçu du serveur : la période de l'offre de l'élève.
  const semaine = (quota?.periode ?? (hasRevizPlus ? 'jour' : 'semaine')) === 'semaine';
  // E-mail pas confirmé : la note dit ce qu'il reste de l'essai, pour que la carte ne surprenne pas.
  const note = aConfirmer
    ? `${pluriel(essai.restant, 'question')} d’essai avant de confirmer ton e-mail · Réviz IA peut se tromper`
    : !hasRevizPlus && Number.isFinite(quota?.remaining)
      ? `${pluriel(quota.remaining, 'question')} ${quota.remaining > 1 ? 'gratuites' : 'gratuite'} ${semaine ? 'cette semaine' : "aujourd'hui"} · Réviz IA peut se tromper`
      : 'Réviz IA peut se tromper';

  const accueil = (
    <div className="ia-accueil">
      {isDesktop ? <EtoileIA id="rv-ia-accueil" size={44} /> : (
        <div className="ia-accueil-reviz">
          <Mascot pose="coach" size={78} icone={false} alt="" aria-hidden="true" />
          <BulleReviz lignes={['Pose-moi ta question.', lecon ? 'Je connais ta leçon.' : 'Je connais tes contrôles.']} pointe="gauche" className="ia-bulle" />
        </div>
      )}
      <h1 className="ia-salut"><span className="ia-degrade">{prenom ? `Salut ${prenom}.` : 'Salut.'}</span><br />On révise quoi {moment}&nbsp;?</h1>
      {attente && <div className="ia-ouverture-place" aria-hidden="true" />}
      {ouverture && (
        <div className="ia-reponse ia-ouverture">
          <EtoileIA id="rv-ia-ouverture" size={22} />
          <div className="ia-reponse-txt">
            {renderCoachMessage(ouverture.texte)}
            {ouverture.carte && <div className="ia-actions"><CarteIA carte={ouverture.carte} onCommencer={() => commencer(ouverture.carte)} /></div>}
          </div>
        </div>
      )}
      {/* E-mail à confirmer : ces raccourcis posent une question, la carte d'activation passe avant. */}
      {!bloqueEmail && <ul className={`ia-cartes${attente ? ' is-attente' : ''}`}>
        {cartes.map(k => (
          <li key={k.titre}>
            <button type="button" className="ia-carte" onClick={() => (k.aller ? navigate(k.aller) : k.remplir ? remplir(k.remplir) : envoyer(k.envoi))}>
              <b>{k.titre}</b><span>{k.sous}</span>
              <i aria-hidden="true">↗</i>
            </button>
          </li>
        ))}
      </ul>}
    </div>
  );

  const derniere = messages.length - 1;
  const conversation = (
    <div className="ia-fil-int" role="log" aria-live="polite">
      {messages.map((m, i) => (m.role === 'user' ? (
        <div key={i} className="ia-eleve">{m.affiche ?? m.content}</div>
      ) : (
        <div key={i} className="ia-reponse">
          <EtoileIA id={`rv-ia-r${i}`} size={isDesktop ? 24 : 22} />
          <div className="ia-reponse-txt">
            {renderCoachMessage(m.content)}
            {m.cartes?.length > 0 && (
              <div className="ia-actions">
                {m.cartes.map((k, j) => (
                  <CarteIA key={j} carte={k} onAjouter={() => ajouterCarte(i, j, k)} onModifier={() => setAjout({ i, j, carte: k })} onCommencer={() => commencer(k)} />
                ))}
              </div>
            )}
            <SignalerReponse reponse={m.content} question={messages[i - 1]?.content} lessonId={leconId} />
            {i === derniere && !enCours && !limite && (
              <div className="ia-relances">
                {Object.keys(RELANCES).map(r => <button type="button" key={r} className="ia-relance" onClick={() => envoyer(RELANCES[r])}>{r}</button>)}
              </div>
            )}
          </div>
        </div>
      )))}
      {enCours && (
        <div className="ia-reponse">
          <span className={brouillon ? '' : 'ia-etoile-tourne'}><EtoileIA id="rv-ia-ecrit" size={isDesktop ? 24 : 22} /></span>
          {brouillon ? (
            <div className="ia-reponse-txt ia-ecrit">
              {renderCoachMessage(brouillon)}
              {cartesEnCours.length > 0 && <div className="ia-actions">{cartesEnCours.map((k, j) => <CarteIA key={j} carte={k} enCours />)}</div>}
              {outil && <span className="ia-reflechit ia-reflechit--suite">{outil}</span>}
            </div>
          ) : <span className="ia-reflechit">{outil ?? 'Réviz réfléchit…'}</span>}
        </div>
      )}
    </div>
  );
  // L'erreur sous le fil, accueil compris : sur une première question refusée (e-mail pas
  // confirmé, réseau…), le fil revient à l'accueil et l'erreur restait invisible.
  const alerte = erreur && <p className="ia-erreur" role="alert">{erreur}</p>;

  const composeur = limite ? (
    <div className="ia-limite">
      <div className="ia-limite-haut">
        <span className="ia-limite-rond" aria-hidden="true"><Mascot pose="sleeping" size={isDesktop ? 60 : 54} alt="" /></span>
        <span className="ia-limite-txt">
          <b>{hasRevizPlus ? 'On a beaucoup discuté aujourd’hui.' : `Tu as utilisé tes ${quota?.limit ?? 'questions'} ${quota?.limit ? 'questions ' : ''}${semaine ? 'de la semaine' : 'du jour'}.`}</b>
          <span>{hasRevizPlus ? 'On reprend demain matin.' : semaine ? 'Elles reviennent lundi.' : 'Elles reviennent demain matin.'}</span>
        </span>
      </div>
      {!hasRevizPlus && ACHAT_DANS_L_APP && <button type="button" className="ia-btn" onClick={() => setOffre(true)}>50 questions par jour avec Réviz+</button>}
    </div>
  ) : bloqueEmail ? (
    <CarteEmail raison={essai.fini ? 'ia-essai' : 'ia'} note={saisie.trim() ? 'Ta question t’attend ici.' : undefined} onConfirme={() => setRefusEmail(false)} />
  ) : (
    <>
      <form className="ia-champ-cadre" onSubmit={e => { e.preventDefault(); envoyer(saisie); }}>
        <div className="ia-champ">
          <textarea
            ref={champ}
            rows={1}
            value={saisie}
            onChange={e => setSaisie(e.target.value)}
            onBlur={remettreLaPage}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); envoyer(saisie); } }}
            placeholder={isDesktop && vide ? (lecon ? 'Demande à Réviz IA, ou dépose une photo de ta leçon' : 'Demande à Réviz IA : un contrôle à noter, quoi réviser, une notion') : 'Demande à Réviz IA'}
            maxLength={CHAT_MAX_MESSAGE_LENGTH}
            disabled={enCours}
            aria-label={lecon ? 'Ta question sur la leçon' : 'Ta question à Réviz IA'}
          />
          <div className="ia-outils">
            <span className="ia-plus-zone">
              <button type="button" className="ia-plus" onClick={() => setMenuPlus(m => !m)} aria-expanded={menuPlus} aria-label="Ajouter"><Plus /></button>
              {menuPlus && (
                <>
                  <span className="ia-attrape" onClick={() => setMenuPlus(false)} aria-hidden="true" />
                  <span className="ia-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => navigate('/scan')}><Appareil />Scanner une leçon</button>
                    {lecons.length > 0 && <button type="button" role="menuitem" onClick={() => { setMenuPlus(false); setChoix(true); }}><Livre />{lecon ? 'Changer de leçon' : 'Choisir une leçon'}</button>}
                  </span>
                </>
              )}
            </span>
            {/* Avec au moins une leçon, on peut toujours passer de la leçon à toutes les matières, et inversement. */}
            <button type="button" className="ia-pastille rv-ilot" style={{ background: lecon ? c.pastel : 'var(--rv-lavande)' }} onClick={() => setChoix(true)} disabled={!lecons.length}
              aria-label={lecon ? `Leçon : ${titre}. Changer de leçon` : `Toutes mes matières${lecons.length ? '. Choisir une leçon' : ''}`}>
              <i style={{ background: lecon ? c.point : 'var(--rv-lavande-point)' }} aria-hidden="true" /><span>{lecon ? majuscule(titreCourt) : 'Mes matières'}</span>
            </button>
            <span className="ia-flex" />
            {/* Clavier de maths (11/11) : les symboles qu'on ne trouve pas sur un clavier de téléphone. */}
            <button type="button" className={`ia-micro ia-maths-bouton${clavierMaths ? ' is-ecoute' : ''}`} onClick={() => setClavierMaths(v => !v)} aria-pressed={clavierMaths} aria-label="Clavier de maths">π</button>
            {dictee && (
              <button type="button" className={`ia-micro${dictee.ecoute ? ' is-ecoute' : ''}`} onClick={dictee.basculer} aria-label={dictee.ecoute ? 'Arrêter la dictée' : 'Dicter ta question'} aria-pressed={dictee.ecoute}><Micro /></button>
            )}
            <button type="submit" className="ia-envoyer" disabled={!saisie.trim() || enCours} aria-label="Envoyer la question"><Envoyer /></button>
          </div>
        </div>
      </form>
      {clavierMaths && (
        <div className="ia-maths" role="group" aria-label="Symboles de maths">
          {SYMBOLES_MATHS.map(x => (
            <button key={x} type="button" className="ia-maths-touche" onMouseDown={e => e.preventDefault()} onClick={() => insererSymbole(x)} aria-label={`Insérer ${x}`}>{x}</button>
          ))}
        </div>
      )}
      <p className="ia-note">{isDesktop && vide ? (lecon ? 'Réviz IA connaît ta leçon et t’aide à trouver, sans faire tes devoirs à ta place.' : 'Réviz IA connaît tes contrôles et ton programme, et t’aide à réviser sans faire tes devoirs à ta place.') : note}</p>
    </>
  );

  const fenetres = (
    <>
      {surligne && !enCours && !limite && (
        <button type="button" className="ia-expliquer" style={{ left: surligne.x, top: surligne.y }} onMouseDown={e => e.preventDefault()}
          onClick={() => { const q = questionExpliquer(surligne.passage); window.getSelection?.()?.removeAllRanges(); setSurligne(null); envoyer(q); }}>
          {`Expliquer « ${surligne.passage.length > 24 ? `${surligne.passage.slice(0, 22)}…` : surligne.passage} »`}
        </button>
      )}
      {choix && <ChoixLecon lecons={lecons} activeId={leconId} onSelect={choisir} onClose={() => setChoix(false)} grand={isDesktop} />}
      {histo && <Discussions recents={recents} activeId={cle} onSelect={choisir} onNouvelle={nouvelle} onClose={() => setHisto(false)} />}
      {offre && <DecouvrirRevizPlus lieu="coach" onClose={() => setOffre(false)} />}
      {ajout && (
        <AjoutControle
          initial={{ matiere: ajout.carte.matiere, date: ajout.carte.date, chapitres: ajout.carte.chapitres, programme: ajout.carte.programme, titre: ajout.carte.chapitres?.length ? '' : ajout.carte.titre }}
          onClose={() => setAjout(null)}
          onSaved={() => { track('ia_carte_validee', { type: 'controle', modifiee: true }); marquerAjoute(ajout.i, ajout.j); setAjout(null); }}
        />
      )}
    </>
  );

  // ── Ordinateur ──
  if (isDesktop) {
    return (
      <div className="app app--large app--no-halo ia-page ia-page--grand">
        <span className="ia-halo" aria-hidden="true" />
        <aside className="ia-colonne" aria-label="Tes conversations">
          <Link to="/" className="ia-logo">réviz</Link>
          <button type="button" className="ia-nouvelle" onClick={nouvelle}><EtoileIA id="rv-ia-nouvelle" size={20} />Nouvelle discussion</button>
          <h2 className="ia-recents-titre">Récents</h2>
          {recents.length ? (
            <ul className="ia-recents">
              {recents.map(({ lecon: l }) => (
                <li key={l.id}>
                  <button type="button" className={`ia-recent${l.id === cle ? ' is-actif' : ''}`} aria-current={l.id === cle ? 'true' : undefined} onClick={() => choisir(l.id)}>{l.metadata.title}</button>
                </li>
              ))}
            </ul>
          ) : <p className="ia-recents-vide">Tes discussions apparaîtront ici.</p>}
        </aside>
        <main className={`ia-centre${vide ? ' ia-centre--accueil' : ''}`}>
          {!isGuest && !vide && <div className="ia-centre-tete"><PartagerConversation messages={messages} titre={titre} /></div>}
          <div className="ia-fil" ref={fil}>{vide ? accueil : conversation}{alerte}</div>
          <div className="ia-pied">{composeur}</div>
        </main>
        {fenetres}
      </div>
    );
  }

  // ── Téléphone ──
  return (
    <div className="app app--large app--no-halo ia-page ia-page--tel">
      <span className="ia-halo" aria-hidden="true" />
      <header className="ia-tete">
        <button type="button" className="ia-rond" onClick={retour} aria-label="Retour"><Retour /></button>
        <Marque />
        <span className="ia-flex" />
        {!isGuest && <PartagerConversation messages={messages} titre={titre} />}
        <button type="button" className="ia-rond" onClick={() => setHisto(true)} aria-haspopup="dialog" aria-label="Tes discussions"><Horloge /></button>
      </header>
      <main className="ia-fil ia-fil--tel" ref={fil}>{vide ? accueil : conversation}{alerte}</main>
      <div className={`ia-pied ia-pied--tel${limite ? ' ia-pied--limite' : ''}`}>{composeur}</div>
      {fenetres}
    </div>
  );
}

// Téléphone : .app est figé à la hauteur de l'écran (global.css, moins de 600 px, et toute l'app native),
// la fenêtre ne défile pas.
const telephone = () => estTelephone();
// La hauteur de la page sans le clavier : sur iPhone, window.innerHeight rétrécit avec le clavier (c'est la
// zone visible), pas la hauteur de l'élément racine.
const hauteurPage = () => Math.max(window.innerHeight, document.documentElement.clientHeight);
// Safari iOS décale la page pour montrer le champ sous le clavier et peut la laisser décalée une fois le
// clavier fermé (le champ se désactive pendant la réponse) : les touchers ne tombent alors plus sur ce qu'on
// voit. Sur téléphone, la page n'a aucune raison d'être défilée : on la remet en place.
function remettreLaPage() {
  if (!telephone()) return;
  setTimeout(() => {
    const vv = window.visualViewport;
    const clavierOuvert = vv && hauteurPage() - vv.height - vv.offsetTop > 40;
    if (!clavierOuvert && (window.scrollY || document.documentElement.scrollTop)) window.scrollTo(0, 0);
  }, 60);
}

function Marque() {
  return (
    <span className="ia-marque">
      <EtoileIA id="rv-ia-marque" size={24} />
      Réviz <span className="ia-degrade">IA</span>
    </span>
  );
}

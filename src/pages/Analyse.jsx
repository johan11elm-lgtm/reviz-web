import { ExpliqueVoix } from '../components/ExpliqueVoix';
import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BottomNav, EtoileIA } from '../components/BottomNav';
import { Mascot } from '../components/Mascot';
import { analyseLesson, analyseImages, completerLecon, complementEnCours, pagesEnCours, popPendingAnalysis } from '../services/aiService';
import { pagesRestantes, pagesDeLecon, pagesMax } from '../utils/pagesScan';
import { ACHAT_DANS_L_APP } from '../utils/achat';
import { LESSON_TEXT_MAX_LABEL } from '../utils/lessonText';
import { isProgrammeLessonId, chapterState } from '../utils/programme';
import { countDueCards, getCardState } from '../services/srsService';
import { loadRevisions, quizScore } from '../services/revisionService';
import { useIsDesktop } from '../hooks/useMediaQuery';
import { saveLesson, loadLessons, restoreLesson } from '../services/historyService';
import { LimiteAtteinte, DecouvrirRevizPlus } from '../components/revizplus/RevizPlusOffre';
import { DERNIER_JOUR_OFFERT } from '../../api/_lancement.js';
import { MissingLessonState } from '../components/MissingLessonState';
import { Pantin } from '../components/Pantin';
import { BulleReviz } from '../components/reviz/BulleReviz';
import { TEINTES, varsTeinte as variablesTeinte } from '../utils/teinteMatiere';
import { getScanStatus } from '../services/scanLimitService';
import { track, scanErrorCode } from '../services/statsService';
import { garderEcranAllume } from '../services/ecranAllume';
import { jouerSon } from '../utils/sons';
import { subjectInfo, subjectMascot } from '../utils/subjects';
import { resumeReadingMinutes } from '../utils/resume';
import { nextStep } from '../utils/nextStep';
import { DEPUIS_FICHE } from '../utils/navigation';
import { openChapter } from '../services/programmeService';
import { erreursDe } from '../services/erreursService';
import { construireSeance, lireExercices } from '../utils/exercicesChapitre';
import { ChapitresMatiere } from '../components/fiche/ChapitresMatiere';
import { CarteEmail } from '../components/CarteEmail';
import '../components/reviz/HerosMatiere.css';
import './Analyse.css';

// ─── Mock de fallback ────────────────────────────────────────────────
const mockLesson = {
  title: 'Théorème de Pythagore',
  subject: 'Maths',
  dot: '#FF8A3D',
  bg: '#FFF7ED',
  color: 'orange',
  excerpt: "Dans un triangle rectangle, le carré de la longueur de l'hypoténuse est égal à la somme des carrés des deux autres côtés : a² + b² = c².",
  flashcardsCount: 8,
  quizCount: 10,
};

function buildLessonFromAiData(data) {
  const info = subjectInfo(data.metadata.subject);
  return {
    title:           data.metadata.title,
    subject:         data.metadata.subject,
    dot:             info.dot,
    bg:              info.bg,
    color:           info.color,
    excerpt:         data.metadata.excerpt,
    flashcardsCount: data.flashcards.length,
    quizCount:       data.quiz.length,
    keyPoints:       data.resume?.keyPoints ?? [],
    resumeMinutes:   resumeReadingMinutes(data.resume),
    // Exercices en jeu : seulement si le chapitre a de quoi nourrir une séance.
    exercicesDispo:  construireSeance(data, { graine: 1 }).length > 0,
    // Chapitres du pilote (bloc relu) : la carte annonce les formats qu'ils sont seuls à avoir.
    exercicesRelus:  formatsRelus(data.exercices),
  };
}

function formatsRelus(exercices) {
  const r = lireExercices(exercices);
  if (!r) return null;
  const noms = [r.calculs.length && 'calculs', r.devinettes.length && 'Qui suis-je ?', r.etiquettes.length && 'étiquettes', r.causes.length && 'causes et conséquences'].filter(Boolean).slice(0, 3);
  return noms.length ? `${noms.join(', ').replace(/^./, c => c.toUpperCase())}…` : null;
}

/** Avancement de l'élève sur la leçon (cartes vues, à revoir, séances). */
function lessonProgress(lessonId, total) {
  // seenDue : cartes déjà vues et arrivées à échéance (countDueCards compte
  // aussi les jamais vues, d'où ce second compte pour « Revois tes cartes »).
  let seen = 0, seenDue = 0;
  const now = Date.now();
  for (let i = 0; i < total; i++) {
    const card = getCardState(lessonId, i);
    if (!card) continue;
    seen++;
    if (!card.nextReview || card.nextReview <= now) seenDue++;
  }
  const due = countDueCards(lessonId, total);
  const sessions = loadRevisions().filter(r => r.lessonId === lessonId);
  return {
    seen,
    due,
    seenDue,
    sessions: sessions.length,
    last: sessions[0]?.revisedAt ?? null,
    state: chapterState({ lesson: true, dueCards: due, reviewedCards: seen }),
  };
}

const Fleche = ({ taille = 18 }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Coche = ({ taille = 13 }) => (
  <svg width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Anneau d'avancement d'un contenu, comme les « 0/4 » des cartes de Nomad ; une coche une fois fait.
function Anneau({ valeur, sur, fait }) {
  const r = 17, c = 2 * Math.PI * r, part = fait ? 1 : sur ? Math.min(valeur / sur, 1) : 0;
  return (
    <span className={`nf-anneau${fait ? ' nf-anneau--fait' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 40 40" width="40" height="40">
        <circle cx="20" cy="20" r={r} fill="none" stroke="#EFE7E0" strokeWidth="4" />
        {part > 0 && <circle cx="20" cy="20" r={r} fill="none" stroke={fait ? '#04ADB3' : '#FF4B0A'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} transform="rotate(-90 20 20)" />}
      </svg>
      {fait ? <span className="nf-anneau-coche"><Coche taille={11} /></span> : <span className="nf-anneau-txt">{valeur}/{sur}</span>}
    </span>
  );
}
// Photo d'une leçon trop difficile à lire (refus ILLISIBLE) : un conseil par raison donnée par le modèle.
const CONSEILS_ILLISIBLE = {
  floue: { lignes: ['Ta photo est un peu floue.', 'Tiens le téléphone bien immobile.'], texte: 'Touche le texte sur l’écran pour faire la mise au point, puis attends une seconde avant de prendre la photo.' },
  coupee: { lignes: ['Il manque un bout de ta leçon.', 'Recule un peu pour tout cadrer.'], texte: 'Fais entrer toute la page dans le cadre, bords compris. Pour une leçon longue, fais deux photos.' },
  sombre: { lignes: ['Ta photo est trop sombre.', 'Mets-toi près d’une fenêtre.'], texte: 'Pose ta feuille à plat sous une bonne lumière, sans ton ombre dessus.' },
  reflets: { lignes: ['Il y a des reflets sur la page.', 'Penche un peu le téléphone.'], texte: 'Évite la lumière d’une lampe juste au-dessus d’une page brillante : décale-toi un peu.' },
  trop_loin: { lignes: ['Ta photo est prise de trop loin.', 'Rapproche-toi du texte.'], texte: 'Approche le téléphone jusqu’à ce que les lettres soient bien nettes à l’écran.' },
  ecriture: { lignes: ['J’ai du mal à lire l’écriture.', 'Tu peux aussi l’écrire.'], texte: 'Reprends la photo bien à plat et de près, ou tape les points importants dans « Écrire ma leçon ».' },
};

const POSE_ETAPE = { '/resume': 'reading', '/flashcards': 'flashcard', '/quiz': 'quiz', '/exercices': 'muscu' };

// ─── Préparation (handoff Scanner du 21/10) ──────────────────────────
// La progression vient du flux de l'analyse ; phrase et pose changent par palier, et les 4
// formats se cochent un par un (cosmétique : l'IA les écrit dans la même réponse).
const PALIERS = [
  { des: 0, phrase: 'Je lis ta leçon.', humeur: 'reflechit' },
  { des: 16, phrase: 'Je repère l’essentiel.', humeur: 'reflechit' },
  { des: 35, phrase: 'Je prépare tes flashcards.', humeur: 'determine' },
  { des: 57, phrase: 'J’écris le quiz.', humeur: 'determine' },
  { des: 78, phrase: 'Je trace la carte mentale.', humeur: 'reflechit' },
  { des: 95, phrase: 'C’est prêt.', humeur: 'fier' },
];
const FORMATS_PREP = [
  { nom: 'Résumé', pret: 35 },
  { nom: 'Flashcards', pret: 57 },
  { nom: 'Quiz corrigé', pret: 78 },
  { nom: 'Carte mentale', pret: 95 },
];

// ─── Composant ────────────────────────────────────────────────────────
export default function Analyse() {
  const [isLoading, setIsLoading]     = useState(true);
  const [error, setError]             = useState(null);
  const [raison, setRaison]           = useState(null); // raison d'un refus du scan (liste fermée)
  const [lesson, setLesson]           = useState(null);
  const [progress, setProgress]       = useState(0);
  const [showPremium, setShowPremium] = useState(false);
  const [noLesson, setNoLesson]       = useState(false);
  const [offrePages, setOffrePages]   = useState(false);
  const [emailConfirme, setEmailConfirme] = useState(false); // confirmé depuis l'écran de refus
  const navigate   = useNavigate();
  const location   = useLocation();
  const isDesktop  = useIsDesktop();
  const { currentUser, getUserLevel, isGuest, hasRevizPlus, revizPlusOffert } = useAuth();
  const userLevel  = getUserLevel();
  const calledRef  = useRef(false);
  const montee = useRef(false);
  const veille = useRef({ vue: false, relancee: false }); // app passée en arrière-plan pendant l'analyse

  useEffect(() => {
    montee.current = true;
    return () => { montee.current = false; };
  }, []);
  useEffect(() => {
    if (!isLoading) return undefined;
    const relacher = garderEcranAllume();
    const noter = () => { if (document.visibilityState === 'hidden') veille.current.vue = true; };
    document.addEventListener('visibilitychange', noter);
    return () => { document.removeEventListener('visibilitychange', noter); relacher(); };
  }, [isLoading]);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;
    const aiData      = localStorage.getItem('reviz-ai-data');
    const lessonText  = localStorage.getItem('reviz-lesson-text');
    const capturedImg = localStorage.getItem('reviz-captured-image');

    // Ajout de pages interrompu (page rechargée : les photos n'étaient qu'en mémoire) : on
    // rouvre la leçon telle qu'elle était, plutôt que d'en créer une nouvelle avec la première photo.
    const ajoutPerdu = localStorage.getItem('reviz-complement');
    if (ajoutPerdu && !complementEnCours()) {
      localStorage.removeItem('reviz-complement');
      localStorage.removeItem('reviz-captured-image');
      if (restoreLesson(ajoutPerdu)) {
        setLesson(buildLessonFromAiData(JSON.parse(localStorage.getItem('reviz-ai-data'))));
        setIsLoading(false);
      } else showNoLesson();
      return;
    }

    if (aiData) {
      try {
        setLesson(buildLessonFromAiData(JSON.parse(aiData)));
        setIsLoading(false);
      } catch {
        localStorage.removeItem('reviz-ai-data');
        if (lessonText)  { callApi(lessonText); return; }
        if (capturedImg) { callApiImage(capturedImg); return; }
        showNoLesson();
      }
      return;
    }
    if (lessonText || capturedImg) {
      // Compléter une leçon ne coûte pas de scan : la limite de la semaine ne s'applique pas.
      if (!complementEnCours() && !getScanStatus().canScan) {
        setShowPremium(true);
        setIsLoading(false);
        return;
      }
      if (lessonText)  { callApi(lessonText); return; }
      if (capturedImg) { callApiImage(capturedImg); return; }
    }
    showNoLesson();
  }, []);

  // Aucune leçon ni scan en cours : état vide honnête en prod — le mock
  // « Pythagore » (avec badge IA) est réservé au dev.
  function showNoLesson() {
    if (import.meta.env.DEV) { useMockFallback(); return; }
    setNoLesson(true);
    setIsLoading(false);
  }

  function callApi(text) {
    let lastUpdate = 0;
    const onProgress = chars => {
      const now = Date.now(), newP = Math.min(95, Math.round(chars / 30));
      if (now - lastUpdate > 150) { lastUpdate = now; setProgress(newP); }
    };
    const pending = popPendingAnalysis(onProgress);
    const promise = pending ?? analyseLesson(text, onProgress, userLevel);
    promise
      .then(data => {
        localStorage.setItem('reviz-ai-data', JSON.stringify(data));
        saveLesson(data.metadata, data);
        setLesson(buildLessonFromAiData(data));
        setIsLoading(false);
        track('scan_reussi', { source: 'texte' });
        jouerSon('fiche');
      })
      .catch(err => {
        if (repriseApresVeille(err)) return;
        setError(err.message);
        setIsLoading(false);
        track('scan_erreur', { code: scanErrorCode(err?.message), source: 'texte', ...(err?.raison ? { raison: err.raison } : {}) });
      });
  }

  function callApiImage(imageDataUrl) {
    let lastUpdate = 0;
    const onProgress = chars => {
      const now = Date.now(), newP = Math.min(95, Math.round(chars / 30));
      if (now - lastUpdate > 150) { lastUpdate = now; setProgress(newP); }
    };
    const pending = popPendingAnalysis(onProgress);
    // Relance sans rescanner : toutes les pages si elles sont encore en mémoire, sinon la première.
    const ajout = complementEnCours();
    const promise = pending ?? (ajout
      ? completerLecon(pagesEnCours() ?? [imageDataUrl], onProgress, userLevel, ajout.lecon)
      : analyseImages(pagesEnCours() ?? [imageDataUrl], onProgress, userLevel));
    promise
      .then(data => {
        localStorage.setItem('reviz-ai-data', JSON.stringify(data));
        localStorage.removeItem('reviz-captured-image');
        localStorage.removeItem('reviz-complement');
        // Pages ajoutées : la même leçon (même id, donc même progression), sans compter un scan.
        if (ajout) saveLesson(data.metadata, data, { id: ajout.id, countsAsScan: false, pages: ajout.pages });
        else saveLesson(data.metadata, data, { pages: pagesEnCours()?.length ?? 1 });
        setLesson(buildLessonFromAiData(data));
        setIsLoading(false);
        track('scan_reussi', { source: ajout ? 'ajout_pages' : 'photo' });
        jouerSon('fiche');
      })
      .catch(err => {
        if (repriseApresVeille(err)) return;
        setError(err.message);
        setIsLoading(false);
        setRaison(err?.raison ?? null);
        track('scan_erreur', { code: scanErrorCode(err?.message), source: 'photo', ...(err?.raison ? { raison: err.raison } : {}) });
      });
  }

  // App mise en veille pendant l'analyse : iOS a coupé la requête, le réseau n'y est pour rien.
  // On relance tout seul, une fois, quand l'élève revient sur l'app.
  function repriseApresVeille(err) {
    if (!['NETWORK_ERROR', 'TIMEOUT'].includes(err?.message)) return false;
    if (!montee.current || !veille.current.vue || veille.current.relancee) return false;
    veille.current.relancee = true;
    const reprendre = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', reprendre);
      if (montee.current) relancer();
    };
    document.addEventListener('visibilitychange', reprendre);
    reprendre();
    return true;
  }

  // Relance l'analyse sur place. Recharger la page (avant le 22/12) perdait les photos au-delà de
  // la première, et l'envoi repartait avant la session : « Connexion expirée ».
  function relancer() {
    const texte = localStorage.getItem('reviz-lesson-text');
    const photo = localStorage.getItem('reviz-captured-image');
    if (!texte && !photo) { navigate('/scan', { replace: true }); return; }
    veille.current.vue = false;
    setError(null);
    setRaison(null);
    setProgress(0);
    setIsLoading(true);
    if (texte) callApi(texte);
    else callApiImage(photo);
  }

  function useMockFallback() {
    const timer = setTimeout(() => { setLesson(mockLesson); setIsLoading(false); }, 2000);
    return () => clearTimeout(timer);
  }

  const displayLesson = lesson || mockLesson;
  // Id de la leçon courante — posé par saveLesson() / restoreLesson().
  // Absent sur le mock dev : le coach n'a alors pas de contexte serveur.
  const coachLessonId = localStorage.getItem('reviz-current-lesson-id');
  // Scan « Et ensuite ? » (11/11) : une fois la leçon prête, on enchaîne sur ce que l'élève a choisi.
  // L'état de la page est d'abord nettoyé, pour qu'un retour arrière ne relance pas l'enchaînement.
  const ensuite = location.state?.ensuite;
  useEffect(() => {
    if (!lesson || isLoading || !ensuite || ensuite === 'fiche') return;
    navigate(location.pathname, { replace: true, state: { depuisScan: true } });
    if (ensuite === 'tester') navigate(lesson.exercicesDispo ? '/exercices' : '/quiz');
    else if (ensuite === 'expliquer' && coachLessonId && !isGuest) {
      navigate(`/coach?lesson=${coachLessonId}`, { state: { question: 'Explique-moi cette leçon simplement : les idées clés, en quelques points.', envoyer: true } });
    }
  }, [lesson, isLoading, ensuite]); // eslint-disable-line react-hooks/exhaustive-deps
  // Chapitre du programme (pas de scan) : textes adaptés.
  const fromProgramme = isProgrammeLessonId(coachLessonId);

  const errorMessages = {
    NON_SCOLAIRE:    { title: "Ça n'a pas l'air d'une leçon", sub: "Je n'y trouve pas de cours. Si c'est bien ta leçon, reprends la photo en cadrant tout le texte, bien à plat." },
    ACCORD_IA_REFUSE: { title: 'Réviz attend ton accord', sub: 'Pour lire ta leçon, Réviz l’envoie à Claude, l’IA d’Anthropic. Réessaie et accepte quand tu veux.' },
    RATE_LIMIT:      { title: 'Trop de scans d\'un coup', sub: 'Patiente un petit moment, puis réessaie.' },
    NETWORK_ERROR:   { title: 'Pas de connexion', sub: 'Vérifie ta connexion internet et réessaie.' },
    TIMEOUT:         { title: 'Ça a pris trop de temps', sub: 'Vérifie ta connexion et réessaie.' },
    UNAUTHORIZED:    { title: 'Reconnecte-toi', sub: 'Connexion expirée — reconnecte-toi puis réessaie.' },
    EMAIL_NOT_VERIFIED: { title: 'Confirme ton e-mail pour scanner la suite', sub: 'Ta leçon d’essai est faite. Un clic sur le lien qu’on t’a envoyé, et tu scannes les suivantes.' },
    TEXT_TOO_LONG:   { title: 'Leçon trop longue', sub: `Réviz lit jusqu'à ${LESSON_TEXT_MAX_LABEL} caractères d'un coup. Raccourcis ton texte, ou découpe ta leçon en deux scans.`, cta: { label: 'Modifier mon texte', to: '/scan?mode=texte' } },
    IMAGE_TOO_LARGE: { title: 'Photo trop lourde', sub: 'Rapproche-toi de ta leçon et reprends la photo, ou recadre-la avant de réessayer.' },
    INVALID_JSON:    { title: 'Oups, ça a coincé', sub: 'Réviz n\'a pas réussi à lire cette leçon. Réessaie de la scanner.' },
    EMPTY_RESPONSE:  { title: 'Oups, ça a coincé', sub: 'Réviz n\'a pas réussi à lire cette leçon. Réessaie de la scanner.' },
    MISSING_API_KEY: { title: 'Oups, ça a coincé', sub: 'Réessaie dans un moment.' },
    INVALID_API_KEY: { title: 'Oups, ça a coincé', sub: 'Réessaie dans un moment.' },
  };
  const errInfo = errorMessages[error] ?? { title: 'Oups, ça a coincé', sub: 'Vérifie ta connexion et réessaie.' };
  // Écran d'erreur (handoff Scanner) : photo illisible, connexion coupée, ou le message du cas.
  const parPhoto = !!localStorage.getItem('reviz-captured-image');
  // Les sorties de l'écran d'erreur remplacent l'analyse : revenir dessus relancerait l'appel à l'IA.
  const verScan = () => navigate(parPhoto ? '/scan' : '/scan?mode=texte', { replace: true });
  // Photo illisible : le conseil qui correspond à ce que le modèle a vu (floue, coupée…).
  const conseil = error === 'ILLISIBLE' ? CONSEILS_ILLISIBLE[raison] : null;
  const erreur = ['INVALID_JSON', 'EMPTY_RESPONSE', 'IMAGE_TOO_LARGE', 'ILLISIBLE'].includes(error) ? {
    humeur: 'reflechit', geste: 'gratterTete',
    lignes: conseil ? conseil.lignes : parPhoto ? ['Je n’arrive pas à lire cette photo.', 'Reprends-la plus droite et mieux éclairée.'] : ['Je n’arrive pas à lire ce texte.', 'Vérifie que c’est bien ta leçon.'],
    titre: parPhoto ? 'On recommence la photo ?' : 'On réessaie ?',
    texte: conseil ? conseil.texte : parPhoto ? 'Pose ta feuille à plat, près d’une fenêtre ou sous une lampe, et approche-toi jusqu’à ce que les lettres soient nettes.' : 'Recolle le texte de ta leçon, ou prends-la directement en photo.',
    action: [parPhoto ? 'Reprendre la photo' : 'Modifier le texte', verScan],
    autre: [parPhoto ? 'Écrire ma leçon' : 'Prendre une photo', () => navigate(parPhoto ? '/scan?mode=texte' : '/scan', { replace: true })],
  } : error === 'EMAIL_NOT_VERIFIED' ? {
    // La carte d'activation est dans l'écran (adresse, messagerie, renvoi, correction).
    humeur: emailConfirme ? 'content' : 'determine',
    lignes: emailConfirme ? ['C’est confirmé.', 'On analyse ta leçon ?'] : ['Ta leçon d’essai est faite.', 'Confirme ton e-mail pour la suite.'],
    titre: emailConfirme ? 'E-mail confirmé' : errInfo.title,
    texte: emailConfirme ? 'Tu peux scanner toutes tes leçons.' : errInfo.sub,
    carteEmail: !emailConfirme,
    action: emailConfirme ? ['Analyser ma leçon', relancer] : null,
    autre: ['Plus tard', () => navigate('/cours', { replace: true })],
  } : ['NETWORK_ERROR', 'TIMEOUT'].includes(error) ? {
    humeur: 'inquiet',
    lignes: ['La connexion s’est coupée.', parPhoto ? 'Ta photo n’est pas perdue.' : 'Ton texte n’est pas perdu.'],
    titre: 'On réessaie dans un instant ?',
    texte: 'Vérifie ton Wi-Fi ou tes données mobiles, puis relance l’envoi.',
    action: ['Réessayer', relancer],
    autre: ['Plus tard', () => navigate('/cours', { replace: true })],
  } : {
    humeur: 'inquiet', geste: 'gratterTete',
    lignes: [errInfo.title + (/[.!?]$/.test(errInfo.title) ? '' : '.'), 'Rien de grave, on recommence.'],
    titre: errInfo.title,
    texte: errInfo.sub,
    // Accord refusé : la leçon est toujours là, on relance l'analyse sur place (l'accord est redemandé).
    action: error === 'ACCORD_IA_REFUSE' ? ['Réessayer', relancer]
      : errInfo.cta ? [errInfo.cta.label, () => navigate(errInfo.cta.to, { replace: true })] : ['Retour au scan', verScan],
    // Refus « pas une leçon » : la même leçon existe souvent déjà dans le programme, l'élève révise quand même.
    autre: error === 'NON_SCOLAIRE'
      ? ['Trouver mon chapitre', () => navigate('/programme', { replace: true })]
      : ['Plus tard', () => navigate('/cours', { replace: true })],
  };

  // ── Où en est l'élève ──
  const total = displayLesson.flashcardsCount ?? 0;
  const avancement = lesson && coachLessonId ? lessonProgress(coachLessonId, total) : null;
  const lessonRevisions = coachLessonId ? loadRevisions().filter(r => r.lessonId === coachLessonId) : [];
  const aOuvert = type => lessonRevisions.some(r => r.type === type);
  const step = nextStep(displayLesson, avancement, aOuvert);
  // À découvrir : rien vu ni ouvert ; maîtrisé : toutes les cartes vues, aucune à revoir.
  const etat = !avancement || (avancement.seen === 0 && lessonRevisions.length === 0) ? 'decouvrir'
    : avancement.state === 'maitrise' ? 'maitrise' : 'encours';
  const sues = avancement ? avancement.seen - avancement.seenDue : 0;
  const aRevoir = avancement?.seenDue ?? 0;
  const pastille = etat === 'decouvrir' ? 'À découvrir'
    : etat === 'maitrise' ? 'Maîtrisé'
    : aRevoir > 0 ? `${pluriel(aRevoir, 'carte')} à travailler`
    : avancement.seen < total ? `${avancement.seen} / ${total} cartes vues` : 'Commencé';

  // Score au quiz (enregistré à la fin du quiz depuis le 21/10).
  const scoreQuiz = coachLessonId ? quizScore(coachLessonId) : null;
  const scoreExercices = coachLessonId ? quizScore(coachLessonId, 'exercices') : null;
  // Ce que dit Réviz : où en est l'élève, et la prochaine action.
  const suite = { '/resume': 'On commence par le résumé ?', '/flashcards': aRevoir > 0 ? 'On revoit tes cartes ?' : 'On finit les flashcards ?', '/quiz': 'Place au quiz ?', '/exercices': 'Place aux exercices ?' }[step.to];
  const dernierScore = scoreExercices ?? scoreQuiz;
  const lignes = etat === 'decouvrir' ? ['Nouveau chapitre.', 'On commence par le résumé ?']
    : etat === 'maitrise' ? [dernierScore ? `${dernierScore.dernier.score} sur ${dernierScore.dernier.total} ${scoreExercices ? 'à la dernière séance' : 'au quiz corrigé'}.` : 'Chapitre maîtrisé.', 'Une révision rapide dans une semaine.']
    : avancement.seen > 0 ? [`${avancement.seen} ${avancement.seen > 1 ? 'cartes' : 'carte'} sur ${total} déjà vues.`, suite]
    : ['Résumé lu.', suite];

  // Ton parcours : Résumé → Flashcards → Exercices en jeu (depuis le 29/10, la séance remplace le quiz
  // et en reprend les questions ; le quiz seul reste pour une leçon trop maigre pour une séance).
  const cartesFaites = avancement && total > 0 && avancement.seen === total && aRevoir === 0;
  const parExercices = !!displayLesson.exercicesDispo;
  const derniere = parExercices ? 'exercices' : 'quiz';
  const faits = { resume: aOuvert('resume') || (avancement?.seen ?? 0) > 0, flashcards: !!cartesFaites, [derniere]: aOuvert('exercices') || aOuvert('quiz') };
  const ids = ['resume', 'flashcards', derniere];
  const enCours = ids.find(id => `/${id}` === step.to && !faits[id]) ?? ids.find(id => !faits[id]);
  const statut = id => (faits[id] ? 'fait' : id === enCours ? 'cours' : 'afaire');
  const etapes = [
    { id: 'resume', nom: 'Résumé', pose: 'reading', to: '/resume', meta: faits.resume ? 'Lu' : `${displayLesson.resumeMinutes ?? 2} min` },
    { id: 'flashcards', nom: 'Flashcards', pose: 'flashcard', to: '/flashcards', meta: avancement?.seen ? `${avancement.seen} / ${total} vues` : pluriel(total, 'carte') },
    parExercices
      ? { id: 'exercices', nom: 'Exercices en jeu', pose: 'muscu', to: '/exercices', meta: scoreExercices ? `${scoreExercices.dernier.score} / ${scoreExercices.dernier.total} à la dernière séance` : faits.exercices ? 'Fait' : displayLesson.exercicesRelus ?? '10 exercices, quiz compris' }
      : { id: 'quiz', nom: 'Quiz corrigé', pose: 'quiz', to: '/quiz', meta: scoreQuiz ? `${scoreQuiz.dernier.score} / ${scoreQuiz.dernier.total}` : faits.quiz ? 'Fait' : pluriel(displayLesson.quizCount ?? 0, 'question') },
  ].map(e => ({ ...e, statut: statut(e.id) }));
  const nbFaites = etapes.filter(e => e.statut === 'fait').length;
  const carteMentaleVue = aOuvert('mindmap');

  // Juste après un scan, la fiche a remplacé le scan : « Mes cours » mène aux leçons scannées.
  const retour = () => (location.state?.depuisScan ? navigate('/cours', { replace: true })
    : window.history.state?.idx > 0 ? navigate(-1) : navigate(fromProgramme ? '/programme' : '/cours'));
  const points = displayLesson.keyPoints?.length ? displayLesson.keyPoints : (displayLesson.excerpt ? [displayLesson.excerpt] : []);
  // Ordinateur : un autre chapitre de la matière s'ouvre à la place de celui-ci (colonne de gauche).
  const [ouvertureChapitre, setOuvertureChapitre] = useState(null);
  async function ouvrirAutreChapitre(classe, matiere, ch) {
    setOuvertureChapitre(ch.id);
    try {
      await openChapter(classe, matiere, ch);
      setLesson(buildLessonFromAiData(JSON.parse(localStorage.getItem('reviz-ai-data'))));
      document.querySelector('.ch-defile')?.scrollTo({ top: 0 });
    } catch { /* le chapitre affiché reste celui-ci */ }
    setOuvertureChapitre(null);
  }
  const [question, setQuestion] = useState('');
  const demander = q => navigate(`/coach?lesson=${coachLessonId}`, { state: { question: q } });
  // « Explique à voix haute » (11/11) : ce que l'élève a dit part tout de suite à Réviz IA.
  const expliquer = q => navigate(`/coach?lesson=${coachLessonId}`, { state: { question: q, envoyer: true } });

  // ── Blocs de la page, façon fiche chapitre de l'app Nomad (29/10) ──
  const boutonRetour = (
    <button type="button" className="ch-retour" onClick={retour}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      {fromProgramme || location.state?.depuisProgramme ? 'Programme' : 'Mes cours'}
    </button>
  );
  const entete = (
    <header className="nf-entete">
      {boutonRetour}
      <div className="nf-titre-ligne">
        <span className="nf-emote" aria-hidden="true"><Mascot pose={subjectMascot(displayLesson.subject)} size={isDesktop ? 60 : 50} alt="" /></span>
        <div className="nf-titres">
          <span className="nf-surtitre">{displayLesson.subject} · {fromProgramme ? 'Programme' : 'Cours scanné'}</span>
          <h1 className="nf-titre">{displayLesson.title}</h1>
        </div>
      </div>
      {avancement && <span className={`nf-pastille nf-pastille--${etat}${etat === 'encours' && aRevoir > 0 ? ' nf-pastille--revoir' : ''}`}><i aria-hidden="true" />{pastille}</span>}
    </header>
  );

  // Le bloc pêche de l'accueil : ce que dit Réviz, puis la prochaine étape en ligne blanche.
  const blocSuite = (
    <section className="nf-bloc" aria-label="Prochaine étape">
      <span className="nf-bloc-reviz" aria-hidden="true">
        <Mascot pose={etat === 'maitrise' ? 'trophy' : etat === 'encours' ? 'pointing' : 'hello'} size={isDesktop ? 112 : 88} alt="" />
      </span>
      <p className="nf-bloc-txt">{lignes.join(' ').replace(/ ([?!:;])/g, '\u00a0$1')}</p>
      <Link to={step.to} state={DEPUIS_FICHE} className="nf-ligne">
        <span className="nf-ligne-icone" aria-hidden="true"><Mascot pose={POSE_ETAPE[step.to] ?? 'reading'} size={42} alt="" /></span>
        <span className="nf-ligne-txt">
          <span className="nf-ligne-titre">{step.title}</span>
          <span className="nf-ligne-sous">{step.sub}</span>
        </span>
        <span className="nf-ligne-fleche" aria-hidden="true"><Fleche taille={16} /></span>
      </Link>
      {etat === 'encours' && total > 0 && total <= 16 && (
        <span className="ch-segments-bloc" aria-hidden="true">
          <span className="ch-segments">
            {Array.from({ length: total }, (_, i) => (
              <i key={i} className={i < sues ? 'ch-seg--sue' : i < sues + aRevoir ? 'ch-seg--revoir' : ''} />
            ))}
          </span>
          <span className="ch-legende">
            {sues > 0 && <span><i className="ch-seg--sue" />{pluriel(sues, 'sue')}</span>}
            {aRevoir > 0 && <span><i className="ch-seg--revoir" />{aRevoir} à revoir</span>}
            {total - sues - aRevoir > 0 && <span><i />{total - sues - aRevoir} à voir</span>}
          </span>
        </span>
      )}
    </section>
  );

  // Les contenus du chapitre en cartes blanches, chacune avec son anneau d'avancement (0/4…).
  const nbErreurs = coachLessonId ? erreursDe(currentUser?.uid, coachLessonId).length : 0;
  const contenus = [
    ...etapes.map(e => ({
      ...e,
      ...(e.id === 'resume' ? { valeur: faits.resume ? 1 : 0, sur: 1 }
        : e.id === 'flashcards' ? { valeur: avancement?.seen ?? 0, sur: total }
        : e.id === 'exercices' ? { valeur: scoreExercices ? scoreExercices.dernier.score : faits.exercices ? 1 : 0, sur: scoreExercices ? scoreExercices.dernier.total : faits.exercices ? 1 : 10 }
        : { valeur: scoreQuiz ? scoreQuiz.dernier.score : faits.quiz ? 1 : 0, sur: scoreQuiz ? scoreQuiz.dernier.total : faits.quiz ? 1 : (displayLesson.quizCount ?? 0) }),
    })),
    { id: 'mindmap', nom: 'Carte mentale', pose: 'thinking', to: '/mindmap', meta: carteMentaleVue ? 'Vue' : 'Tout le chapitre sur une page', statut: carteMentaleVue ? 'fait' : 'afaire', valeur: carteMentaleVue ? 1 : 0, sur: 1 },
    ...(nbErreurs ? [{ id: 'erreurs', nom: 'Refaire mes erreurs', pose: 'confused', to: '/quiz?erreurs=1', meta: pluriel(nbErreurs, 'question ratée'), statut: 'afaire', valeur: 0, sur: nbErreurs }] : []),
  ];
  const blocContenus = (
    <section className="nf-section" aria-labelledby="ch-parcours">
      <div className="nf-tete">
        <h2 id="ch-parcours" className="nf-h2">Ton parcours</h2>
        <span className="nf-compte">{nbFaites} / 3</span>
      </div>
      <div className="nf-contenus">
        {contenus.map(c => (
          <Link key={c.id} to={c.to} state={DEPUIS_FICHE} className={`nf-contenu nf-contenu--${c.statut}${c.to === step.to ? ' nf-contenu--suite' : ''}`}
            aria-label={`${c.nom} : ${c.meta}${c.statut === 'fait' ? ', fait' : ''}`}>
            <span className="nf-contenu-icone" aria-hidden="true"><Mascot pose={c.pose} size={isDesktop ? 52 : 46} alt="" /></span>
            <span className="nf-contenu-txt" aria-hidden="true">
              <span className="nf-contenu-nom">{c.nom}</span>
              <span className="nf-contenu-meta">{c.meta}</span>
            </span>
            <Anneau valeur={c.valeur} sur={c.sur} fait={c.statut === 'fait'} />
          </Link>
        ))}
      </div>
    </section>
  );

  // Leçon scannée : ajouter des pages plus tard (04/12), dans la limite de l'offre.
  const leconCourante = !fromProgramme && !isGuest && lesson ? loadLessons().find(l => l.id === coachLessonId) : null;
  const aAjouter = leconCourante?.source === 'scan' || (leconCourante && !leconCourante.source);
  const restantes = aAjouter ? pagesRestantes(leconCourante, hasRevizPlus) : 0;
  const blocPages = aAjouter && (restantes > 0 ? (
    <Link to={`/scan?completer=${coachLessonId}`} className="nf-pages">
      <span className="nf-pages-rond" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span>
      <span className="nf-pages-txt"><b>Ajouter des pages</b><span>Ta leçon continue ? Photographie la suite.</span></span>
      <span className="nf-pages-compte">{pagesDeLecon(leconCourante)} sur {pagesMax(hasRevizPlus)}</span>
    </Link>
  ) : !hasRevizPlus && ACHAT_DANS_L_APP ? (
    <button type="button" className="nf-pages nf-pages--plus" onClick={() => setOffrePages(true)}>
      <span className="nf-pages-rond" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg></span>
      <span className="nf-pages-txt"><b>Ajouter plus de pages</b><span>Jusqu’à 10 pages par leçon avec Réviz+.</span></span>
      <span className="nf-pages-compte">{pagesDeLecon(leconCourante)} sur {pagesMax(false)}</span>
    </button>
  ) : null);

  const blocEssentiel = points.length > 0 && (
    <section className="nf-section" aria-labelledby="ch-essentiel">
      <div className="nf-tete">
        <h2 id="ch-essentiel" className="nf-h2">L’essentiel</h2>
      </div>
      <ol className="ch-points">
        {points.map((pt, i) => (
          <li key={i}><span className="ch-point-num">{i + 1}</span><span className="ch-point-txt">{pt}</span></li>
        ))}
      </ol>
    </section>
  );

  // Réviz IA : le coach passe par une API authentifiée, pas d'accès en mode essai.
  const iaDispo = lesson && coachLessonId && !isGuest;
  const suggestions = [
    displayLesson.keyPoints?.[0] && `Explique-moi autrement : ${displayLesson.keyPoints[0].replace(/\.$/, '')}`,
    'Donne-moi un exemple corrigé',
  ].filter(Boolean);
  const blocIA = iaDispo && (isDesktop ? (
    <section className="ch-ia-carte" aria-labelledby="ch-ia">
      <div className="ch-ia-tete">
        <span className="ch-ia-anneau" aria-hidden="true"><span><EtoileIA id="rv-ia-fiche" size={24} /></span></span>
        <span>
          <h2 id="ch-ia" className="ch-ia-titre">Une question ?</h2>
          <span className="ch-ia-sous">Réviz IA répond sur ce chapitre.</span>
        </span>
      </div>
      <div className="ch-ia-suggestions">
        {suggestions.map(q => <button key={q} type="button" className="ch-ia-suggestion" onClick={() => demander(q)}>{q}</button>)}
        <ExpliqueVoix titre={displayLesson.title} onEnvoyer={expliquer} variante="bouton" />
      </div>
      <form className="ch-ia-champ" onSubmit={e => { e.preventDefault(); if (question.trim()) demander(question.trim()); }}>
        <input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Pose ta question…" aria-label="Ta question à Réviz IA" />
        <button type="submit" aria-label="Envoyer à Réviz IA" disabled={!question.trim()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </button>
      </form>
    </section>
  ) : (
    <Link to={`/coach?lesson=${coachLessonId}`} className="nf-ligne nf-ligne--ia">
      <span className="ch-ia-anneau" aria-hidden="true"><span><EtoileIA id="rv-ia-fiche-tel" size={20} /></span></span>
      <span className="nf-ligne-txt">
        <span className="nf-ligne-titre">Poser une question à Réviz IA</span>
        <span className="nf-ligne-sous">Sur ce chapitre</span>
      </span>
      <span className="nf-ligne-fleche" aria-hidden="true"><Fleche taille={16} /></span>
    </Link>
  ));
  const blocVoix = iaDispo && !isDesktop && <ExpliqueVoix titre={displayLesson.title} onEnvoyer={expliquer} />;

  if (noLesson) return <MissingLessonState title="Ta leçon" />;

  return (
    <div className={`app app--no-halo analyse-page ch-page${isDesktop ? ' app--large ch-page--large' : ''}`}>

      {/* ── Réviz prépare la leçon ── */}
      {isLoading && (() => {
        const palier = [...PALIERS].reverse().find(x => progress >= x.des);
        const enCours = FORMATS_PREP.findIndex(f => progress < f.pret);
        return (
          <div className="an-etat" style={variablesTeinte(TEINTES.peche)}>
            <div className="ch-hero an-etat-hero">
              <span className="ch-deco ch-deco--a" aria-hidden="true" />
              <span className="ch-deco ch-deco--b" aria-hidden="true" />
              <span className="ch-grain" aria-hidden="true" />
              <span className="an-etat-sur">Ta leçon est entre de bonnes mains</span>
              <BulleReviz key={palier.phrase} lignes={[palier.phrase, 'Environ 30 secondes.']} grande={isDesktop} className="an-etat-bulle" />
              <Pantin size={isDesktop ? 320 : 220} expression={palier.humeur} entree="coucou" repli={null} label="Réviz, ta mascotte" />
            </div>
            <div className="an-etat-carte" role="status" aria-label={`${palier.phrase} ${progress} %`}>
              <h1 className="an-etat-titre">Ta leçon devient</h1>
              <ul className="an-formats">
                {FORMATS_PREP.map((f, i) => {
                  const etat = progress >= f.pret ? 'pret' : i === enCours ? 'cours' : 'afaire';
                  return (
                    <li key={f.nom} className={`an-format an-format--${etat}`}>
                      <span className="an-format-rond" aria-hidden="true">{etat === 'pret' && <Coche />}</span>
                      <b>{f.nom}</b>
                      {etat !== 'afaire' && <span>{etat === 'pret' ? 'Prêt' : 'En cours'}</span>}
                    </li>
                  );
                })}
              </ul>
              <div className="an-barre"><span className="an-barre-fond"><i style={{ width: `${Math.max(progress, 4)}%` }} /></span><b>{progress}&nbsp;%</b></div>
            </div>
          </div>
        );
      })()}

      {/* ── Erreur, sans dramatiser ── */}
      {error && !isLoading && (
        <div className="an-etat" style={variablesTeinte(TEINTES.peche)}>
          <div className="ch-hero an-etat-hero">
            <span className="ch-deco ch-deco--a" aria-hidden="true" />
            <span className="ch-deco ch-deco--b" aria-hidden="true" />
            <span className="ch-grain" aria-hidden="true" />
            <div className="an-etat-haut">
              <button type="button" className="an-etat-fermer" onClick={() => navigate('/cours', { replace: true })} aria-label="Fermer">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <BulleReviz lignes={erreur.lignes} grande={isDesktop} className="an-etat-bulle" />
            <Pantin size={isDesktop ? 300 : 210} expression={erreur.humeur} entree={erreur.geste} repli={null} label="Réviz, ta mascotte" />
          </div>
          <div className="an-etat-carte">
            <h1 className="an-etat-titre">{erreur.titre}</h1>
            <p className="an-etat-txt">{erreur.texte}</p>
            {erreur.carteEmail && <CarteEmail raison="scan" nu className="an-etat-email" onConfirme={() => setEmailConfirme(true)} />}
            {erreur.action && <button type="button" className="an-etat-btn" onClick={erreur.action[1]}>{erreur.action[0]}</button>}
            <button type="button" className="an-etat-btn an-etat-btn--creme" onClick={erreur.autre[1]}>{erreur.autre[0]}</button>
          </div>
        </div>
      )}

      <div className={`content analyse-content ch-defile${(isLoading || error) ? ' analyse-content--hidden' : ''}`}>
        {isDesktop ? (
          <div className={`nf-grille${fromProgramme ? ' nf-grille--chapitres' : ''}${blocIA ? ' nf-grille--ia' : ''}`}>
            {fromProgramme && (
              <aside className="nf-gauche">
                <ChapitresMatiere lessonId={coachLessonId} onOuvrir={ouvrirAutreChapitre} ouverture={ouvertureChapitre} />
              </aside>
            )}
            <div className="nf-principal">{entete}{blocSuite}{blocContenus}{blocPages}{blocEssentiel}</div>
            {blocIA && <aside className="nf-droite">{blocIA}</aside>}
          </div>
        ) : (
          <div className="nf-pile">
            {entete}
            {blocSuite}
            {blocContenus}
            {blocPages}
            {blocEssentiel}
            {blocIA}
            {blocVoix}
          </div>
        )}
      </div>

      <BottomNav />
      {/* Réviz+ (ou offert) a déjà la limite la plus haute : la fenêtre ne le propose pas. */}
      {offrePages && <DecouvrirRevizPlus lieu="scan_pages" onClose={() => setOffrePages(false)} />}
      {showPremium && <LimiteAtteinte type="scan" abonne={hasRevizPlus} offertJusquau={revizPlusOffert ? DERNIER_JOUR_OFFERT : null} onClose={() => navigate('/scan', { replace: true })} />}
    </div>
  );
}

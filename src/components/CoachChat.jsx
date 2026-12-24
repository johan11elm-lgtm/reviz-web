import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useModalA11y } from '../hooks/useModalA11y';
import { Mascot } from './Mascot';
import { sendCoachMessage, CHAT_MAX_MESSAGE_LENGTH } from '../services/chatService';
import { LimiteAtteinte } from './revizplus/RevizPlusOffre';
import { ACHAT_DANS_L_APP } from '../utils/achat';
import { CarteEmail, useEmailAConfirmer } from './CarteEmail';
import { essaiIA } from '../utils/essaiIA';
import { SignalerReponse } from './SignalerReponse';
import './CoachChat.css';
import './RevizPlus.css';

// Amorces de conversation — affichées tant que l'élève n'a rien envoyé.
const SUGGESTIONS = [
  'Explique-moi ça simplement',
  'Donne-moi un exemple concret',
  "C'est quoi le plus important à retenir ?",
];

// Relances sous une réponse, en fin de séance (`demande`) : le libellé, et ce qui part à Réviz IA.
const PAS_COMPRIS = { nom: 'J’ai pas compris', texte: 'Je n’ai pas compris. Explique-moi autrement, avec un autre exemple.' };
const ERREUR_SUIVANTE = { nom: 'Erreur suivante', texte: 'On passe à l’erreur suivante.' };

/** Reste-t-il une erreur à reprendre après celle dont on parle ? */
function resteUneErreur(messages, demande) {
  const depart = messages.map(m => m.content).lastIndexOf(demande.texte);
  return messages.slice(depart + 1).filter(m => m.content === ERREUR_SUIVANTE.texte).length < demande.nb - 1;
}

export const COACH_ERREURS = {
  NETWORK_ERROR:      'Pas de connexion… Vérifie ton réseau et réessaie.',
  TIMEOUT:            'Ça a pris trop de temps. Réessaie dans un instant.',
  RATE_LIMIT:         "Beaucoup de monde d'un coup ! Patiente un petit moment.",
  UNAUTHORIZED:       'Connexion expirée — reconnecte-toi puis réessaie.',
  EMAIL_NOT_VERIFIED: "Confirme ton email d'abord (le lien qu'on t'a envoyé), puis reviens me voir !",
  LESSON_NOT_FOUND:   'Je ne retrouve plus cette leçon… Réessaie depuis « Mes cours ».',
  ACCORD_IA_REFUSE:   'Sans ton accord, Réviz IA ne peut pas te répondre. Renvoie ta question quand tu veux.',
  AGENT_SERVEUR:      'Sans leçon, Réviz IA a besoin du serveur : choisis une leçon pour tester en local.',
};

/**
 * Carte d'entrée du coach — une rangée compacte : la pose coach, la
 * question et ce que le coach sait faire.
 * @param {() => void} onClick  ouvre le sheet CoachChat
 */
export function CoachEntryCard({ onClick }) {
  return (
    <button
      type="button"
      className="rv-card rv-card--link rv-card--padded coach-entry-card"
      onClick={onClick}
    >
      <span className="coach-entry-avatar" aria-hidden="true">
        <Mascot pose="coach" size={42} alt="" />
      </span>
      <span className="coach-entry-text">
        <span className="coach-entry-title">Un truc pas clair ?</span>
        <span className="coach-entry-sub">Demande au coach, il connaît cette leçon</span>
      </span>
      <span className="coach-entry-arrow" aria-hidden="true">›</span>
    </button>
  );
}

/**
 * Bouton coach pour le slot droit du PageHeader des formats de révision.
 * @param {() => void} onClick  ouvre le sheet CoachChat
 */
export function CoachHeaderButton({ onClick }) {
  // Le coach passe par une API authentifiée : rien à proposer en mode essai.
  const auth = useAuth();
  if (auth?.isGuest) return null;
  return (
    <button
      type="button"
      className="rv-bell-btn coach-header-btn"
      onClick={onClick}
      aria-label={auth?.hasRevizPlus ? 'Demander au coach (Réviz+)' : 'Demander au coach'}
      title="Demander au coach"
    >
      <Mascot pose="coach" size={30} alt="" aria-hidden="true" />
      {auth?.hasRevizPlus && <span className="rp-coach-tag" aria-hidden="true">+</span>}
    </button>
  );
}

// Mise en forme des réponses du coach : utils/messageCoach.jsx (aussi pour les conversations partagées).
import { renderCoachText, renderCoachMessage } from '../utils/messageCoach';
export { renderCoachText, renderCoachMessage };

// La durée de sortie du panneau (CoachChat.css, coach-slide-down).
const DUREE_SORTIE = 200;

/** Une ligne du fil côté coach : avatar + bulle (ou indicateur de frappe). */
function CoachRow({ children, typing = false }) {
  return (
    <div className="coach-row coach-row--coach">
      <Mascot pose="coach" size={30} className="coach-avatar" alt="" aria-hidden="true" />
      {typing ? (
        <div className="coach-bubble coach-bubble--coach coach-bubble--typing" aria-label="Réviz réfléchit">
          <span /><span /><span />
        </div>
      ) : (
        <div className="coach-bubble coach-bubble--coach">{children}</div>
      )}
    </div>
  );
}

function storageKey(lessonId) { return `reviz-coach-${lessonId}`; }

/** Conversation d'une leçon (sessionStorage : fermée avec l'onglet, jamais côté serveur). */
export function loadConversation(lessonId) {
  try { return JSON.parse(sessionStorage.getItem(storageKey(lessonId)) || '[]'); }
  catch { return []; }
}

export function saveConversation(lessonId, messages) {
  try { sessionStorage.setItem(storageKey(lessonId), JSON.stringify(messages)); }
  catch { /* stockage plein : la conversation reste en mémoire */ }
}

/**
 * Aperçu d'une conversation pour la liste du coach : dernier message,
 * nettoyé de sa mise en forme, et qui l'a écrit. null si rien d'échangé.
 */
export function coachPreview(lessonId) {
  const last = loadConversation(lessonId).at(-1);
  if (!last?.content) return null;
  const text = (last.affiche ?? last.content).replace(/\*\*/g, '').replace(/^[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();
  return { text, fromCoach: last.role === 'assistant' };
}

/**
 * Conversation avec le coach (panneau des formats de révision) : messages, amorces, saisie.
 * La page Réviz IA (pages/Coach.jsx) a sa propre mise en page et reprend la même conversation.
 * La conversation vit en sessionStorage (fermée avec l'onglet, jamais persistée
 * côté serveur — minimisation des données, public mineur).
 * @param {string} lessonId      leçon Firestore (contexte résolu côté serveur)
 * @param {string} [prefill]     question pré-remplie (hook de friction du quiz)
 * @param {{ texte: string, affiche: string, nb: number }} [demande]  question qui part toute seule
 *   (fin de séance) : `texte` pour Réviz IA, `affiche` dans la bulle de l'élève, `nb` erreurs
 * @param {{ nom: string, action: () => void }} [suite]  où aller une fois les erreurs comprises
 * @param {string} [className]
 */
export function CoachConversation({ lessonId, prefill, demande, suite, className = '' }) {
  const { hasRevizPlus, getUserLevel, currentUser } = useAuth();

  const [messages, setMessages] = useState(() => loadConversation(lessonId));
  const [input, setInput]             = useState('');
  const [draft, setDraft]             = useState(null);   // réponse en cours de stream
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError]             = useState(null);
  const [quotaOut, setQuotaOut]       = useState(false);
  const [aRenvoyer, setARenvoyer]     = useState(false); // la demande de fin de séance n'est pas passée
  // E-mail pas confirmé : quelques questions d'essai d'abord (utils/essaiIA.js), puis la carte
  // d'activation au lieu de la question. refusEmail : le serveur vient de refuser.
  const aConfirmer = useEmailAConfirmer();
  const [refusEmail, setRefusEmail]   = useState(false);
  const [essai, setEssai]             = useState(() => essaiIA(currentUser?.uid));
  const bloqueEmail = refusEmail || (aConfirmer && essai.fini);
  const scrollRef = useRef(null);

  // Changement de leçon → conversation de cette leçon.
  useEffect(() => { setMessages(loadConversation(lessonId)); setError(null); setQuotaOut(false); }, [lessonId]);

  // Question pré-remplie (ex. « pourquoi » après une mauvaise réponse de quiz) :
  // posée dans le champ à l'ouverture, l'élève reste libre de la modifier.
  useEffect(() => { if (prefill) setInput(prefill); }, [prefill]);

  // `demande` : l'élève l'a déjà faite en touchant un bouton, elle part aussitôt. Déjà posée dans
  // cette discussion (panneau rouvert) : elle ne repart pas, elle compterait deux fois dans le quota.
  // Au tour d'après, pour ne partir qu'une fois en mode strict.
  useEffect(() => {
    if (!demande || bloqueEmail || loadConversation(lessonId).some(m => m.content === demande.texte)) return undefined;
    const t = setTimeout(() => send(demande.texte, demande.affiche), 0);
    return () => clearTimeout(t);
  }, [demande?.texte, bloqueEmail]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { saveConversation(lessonId, messages); }, [messages, lessonId]);

  // Suivre le fil sans perdre le début de la réponse (24/12) : la vue descend jusqu'à ce que la
  // dernière question soit en haut, puis ne bouge plus ; l'élève lit de haut en bas à son rythme.
  // Question très longue : c'est le début de la réponse qui se cale. Une alerte, elle, se voit toujours.
  const cale = useRef(null);
  const alerte = quotaOut || !!error || bloqueEmail;
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const bas = node.scrollHeight - node.clientHeight;
    const question = [...node.querySelectorAll('.coach-row--user')].at(-1);
    let but = bas;
    if (question && !alerte) {
      const longue = question.offsetHeight > node.clientHeight * 0.4;
      but = Math.min(bas, longue ? question.offsetTop + question.offsetHeight - 40 : question.offsetTop - 12);
    }
    if (but === cale.current) return;
    cale.current = but;
    node.scrollTop = but;
  }, [messages, draft, alerte]);

  async function send(text, affiche) {
    const content = text.trim();
    if (!content || isStreaming || quotaOut || bloqueEmail) return;

    const history = [...messages, { role: 'user', content, ...(affiche ? { affiche } : {}) }];
    setMessages(history);
    setInput('');
    setError(null);
    setARenvoyer(false);
    setIsStreaming(true);
    setDraft('');

    try {
      const { text: reply } = await sendCoachMessage({
        lessonId,
        history,
        level: getUserLevel(),
        onDelta: setDraft,
      });
      setMessages([...history, { role: 'assistant', content: reply }]);
    } catch (err) {
      if (err.message === 'CHAT_LIMIT') {
        setQuotaOut(true);
      } else if (err.message === 'EMAIL_NOT_VERIFIED') {
        setRefusEmail(true);
      } else {
        setError(COACH_ERREURS[err.message] ?? 'Oups, ça a coincé. Réessaie dans un instant.');
      }
      // La question reste affichée mais n'est pas comptée comme répondue :
      // on la retire de l'historique envoyé, l'élève peut la reposer.
      setMessages(messages);
      // La demande de fin de séance n'est pas un texte de l'élève : « Réessayer » la renvoie.
      if (affiche) setARenvoyer(true); else setInput(content);
    } finally {
      setIsStreaming(false);
      setDraft(null);
      setEssai(essaiIA(currentUser?.uid));
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    send(input);
  }

  const empty = !demande && messages.length === 0 && !isStreaming && !quotaOut && !bloqueEmail;
  // En fin de séance, sous la réponse : redemander, passer à l'erreur suivante, puis repartir réviser.
  const relancer = demande && !isStreaming && !alerte && messages.at(-1)?.role === 'assistant';
  const encore = relancer && resteUneErreur(messages, demande);

  return (
    <div className={['coach-conversation', className].filter(Boolean).join(' ')}>
        <div className="coach-messages" ref={scrollRef} role="log" aria-live="polite">
          {!demande && (
            <CoachRow>
              Salut ! Un truc pas clair dans cette leçon ? Pose-moi ta question, je t'explique.
            </CoachRow>
          )}

          {messages.map((m, i) => (
            m.role === 'user' ? (
              <div key={i} className="coach-row coach-row--user">
                <div className="coach-bubble coach-bubble--user">{m.affiche ?? m.content}</div>
              </div>
            ) : (
              <CoachRow key={i}>
                {renderCoachMessage(m.content)}
                <SignalerReponse reponse={m.content} question={messages[i - 1]?.content} lessonId={lessonId} className="coach-signaler" />
              </CoachRow>
            )
          ))}

          {isStreaming && (
            draft ? <CoachRow>{renderCoachMessage(draft)}</CoachRow> : <CoachRow typing />
          )}

          {error && (
            <div className="coach-notice" role="alert">{error}</div>
          )}
          {error && aRenvoyer && (
            <button type="button" className="coach-relance coach-relance--centre" onClick={() => send(demande.texte, demande.affiche)}>Réessayer</button>
          )}

          {bloqueEmail && <CarteEmail raison={essai.fini ? 'ia-essai' : 'ia'} className="coach-carte-email" onConfirme={() => setRefusEmail(false)} />}

          {quotaOut && (
            <div className="coach-quota">
              <CoachRow>
                {hasRevizPlus
                  ? 'Wow, on a beaucoup discuté aujourd\'hui ! On se retrouve demain pour la suite.'
                  : 'Tu as utilisé tes questions de la semaine ! On se retrouve lundi, ou passe à Réviz+ pour continuer maintenant.'}
              </CoachRow>
              {!hasRevizPlus && <LimiteAtteinteBouton />}
            </div>
          )}
        </div>

        {empty && (
          <div className="coach-suggestions">
            <span className="coach-suggestions-label">Pour commencer</span>
            <div className="coach-suggestions-row">
              {SUGGESTIONS.map(s => (
                <button
                  type="button"
                  key={s}
                  className="coach-suggestion-chip"
                  onClick={() => send(s)}
                >{s}</button>
              ))}
            </div>
          </div>
        )}

        {relancer && (
          <div className="coach-relances">
            <button type="button" className="coach-relance" onClick={() => send(PAS_COMPRIS.texte, PAS_COMPRIS.nom)}>{PAS_COMPRIS.nom}</button>
            {encore
              ? <button type="button" className="coach-relance" onClick={() => send(ERREUR_SUIVANTE.texte, ERREUR_SUIVANTE.nom)}>{ERREUR_SUIVANTE.nom}</button>
              : suite && <button type="button" className="coach-relance coach-relance--suite" onClick={suite.action}>{suite.nom}</button>}
          </div>
        )}

        <form className="coach-input-row" onSubmit={handleSubmit}>
          <div className="coach-input-pill">
            <input
              className="coach-input"
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Pose ta question…"
              maxLength={CHAT_MAX_MESSAGE_LENGTH}
              disabled={isStreaming || quotaOut || bloqueEmail}
              aria-label="Ta question sur la leçon"
            />
            <button
              type="submit"
              className="coach-send-btn"
              disabled={!input.trim() || isStreaming || quotaOut || bloqueEmail}
              aria-label="Envoyer la question"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
        </form>
    </div>
  );
}

/**
 * Coach de révision — bottom sheet de chat contextuel (formats de révision).
 * Enveloppe <CoachConversation /> d'un overlay, d'un en-tête et de la
 * gestion modale (focus, Échap).
 * @param {string} [prefill]  question pré-remplie à l'ouverture (hook de friction)
 * @param {object} [demande]  question qui part toute seule (components/ComprendreErreurs.jsx)
 * @param {{ nom: string, action?: () => void }} [suite]  dernier bouton ; sans `action`, il ferme le panneau
 */
export function CoachChat({ isOpen, onClose, lessonId, lessonTitle, prefill, demande, suite }) {
  // Le panneau redescend avant de disparaître (24/12), sauf si l'élève a demandé moins d'animations.
  const [sort, setSort] = useState(false);
  const minuteur = useRef(null);
  useEffect(() => () => clearTimeout(minuteur.current), []);
  function fermer() {
    if (sort) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
    setSort(true);
    minuteur.current = setTimeout(() => { setSort(false); onClose(); }, DUREE_SORTIE);
  }
  const ref = useModalA11y(fermer, isOpen);
  if (!isOpen) return null;

  return (
    <div className={`coach-overlay${sort ? ' coach-overlay--sort' : ''}`} onClick={fermer}>
      <div
        className="coach-sheet"
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="Réviz IA — pose tes questions sur la leçon"
        onClick={e => e.stopPropagation()}
      >
        <div className="coach-header">
          <Mascot pose="coach" size={44} alt="" aria-hidden="true" />
          <div className="coach-header-text">
            <span className="coach-header-title">Réviz IA</span>
            <span className="coach-header-sub">{lessonTitle}</span>
          </div>
          <button
            type="button"
            className="coach-close-btn"
            onClick={fermer}
            aria-label="Fermer Réviz IA"
          >✕</button>
        </div>
        <CoachConversation lessonId={lessonId} prefill={prefill} demande={demande} suite={suite && { nom: suite.nom, action: suite.action ?? fermer }} />
      </div>
    </div>
  );
}

/** Quota du coach atteint : la limite Réviz IA (et, de là, Réviz+), sans quitter la leçon. */
function LimiteAtteinteBouton() {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" className="rv-btn-cta rv-btn-cta--full coach-formules" onClick={() => setOuvert(true)}>{ACHAT_DANS_L_APP ? '50 questions par jour avec Réviz+' : 'Mes questions de la semaine'}</button>
      {ouvert && <LimiteAtteinte type="ia" onClose={() => setOuvert(false)} />}
    </>
  );
}

import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useEffect, lazy, Suspense } from 'react'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { AuthProvider, useAuth } from './context/AuthContext'
import { resolveTheme } from './utils/themes'
import { entreeSansSession } from './utils/retour'
import { emailEnAttente } from './services/emailEnAttente';
import { ecouterRappels } from './services/reminderService';
import { ErrorBoundary } from './components/ErrorBoundary'
import { SplashHider } from './components/SplashHider'
import { AccordIA } from './components/AccordIA'
import { NavHaut } from './components/NavHaut'

// Ancienne page « chapitres d'une matière » : Programme montre déjà les matières et leur
// parcours, il s'ouvre directement sur la matière demandée.
function VersMatiere() {
  const { matiere } = useParams()
  return <Navigate to={`/programme?matiere=${encodeURIComponent(matiere)}`} replace />
}

// Depuis le 29/10, la séance d'exercices remplace le quiz (elle en reprend les questions). /quiz ne
// sert plus qu'aux questions ratées (?erreurs=1, le défi ?defi=1) et au quiz d'une leçon trop maigre
// pour une séance (?classique=1, posé par la page des exercices) ; les anciens liens y mènent encore.
function QuizOuExercices() {
  const location = useLocation()
  const q = new URLSearchParams(location.search)
  if (q.get('erreurs') === '1' || q.get('defi') === '1' || q.get('classique') === '1') return <Quiz />
  return <Navigate to={`/exercices${location.search}`} replace state={location.state} />
}

function ScrollToTop() {
  const { pathname, search } = useLocation();
  // De la première à la deuxième étape de la séance du jour, la page peut rester la même.
  const etape = new URLSearchParams(search).get('seance');
  useEffect(() => {
    window.scrollTo(0, 0);
    ['.content', '.pg-content'].forEach(sel => {
      document.querySelector(sel)?.scrollTo(0, 0);
    });
  }, [pathname, etape]);
  return null;
}

// App iPhone : toucher le rappel du soir ouvre directement la séance du jour.
function RappelTouche() {
  const navigate = useNavigate();
  useEffect(() => ecouterRappels(adresse => navigate(adresse)), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

// Pages publiques (pas de Firebase nécessaire)
import Welcome from './pages/Welcome'
import CodeVideo from './pages/CodeVideo'
// Home est le premier écran de tout élève connecté : chargée en dur pour
// que le démarrage optimiste (cache de session) peigne sans attendre un
// chunk ni re-rendre l'arbre après une suspension.
import Home from './pages/Home'
import { ConcentrationFlottante } from './components/Concentration'

// Pages lazy-loaded
const Inscription    = lazy(() => import('./pages/Inscription'))
const Connexion      = lazy(() => import('./pages/Connexion'))
const Profile        = lazy(() => import('./pages/Profile'))
const Reglages       = lazy(() => import('./pages/Reglages'))
const Scan           = lazy(() => import('./pages/Scan'))
const Cours          = lazy(() => import('./pages/Cours'))
const Agenda         = lazy(() => import('./pages/Agenda'))
const Analyse        = lazy(() => import('./pages/Analyse'))
const Flashcards     = lazy(() => import('./pages/Flashcards'))
const Quiz           = lazy(() => import('./pages/Quiz'))
const Exercices      = lazy(() => import('./pages/Exercices'))
const Resume         = lazy(() => import('./pages/Resume'))
const Mindmap        = lazy(() => import('./pages/MindMap'))
const Onboarding     = lazy(() => import('./pages/Onboarding'))
const VerifyEmail    = lazy(() => import('./pages/VerifyEmail'))
const Legal          = lazy(() => import('./pages/Legal'))
const ConsentPending = lazy(() => import('./pages/ConsentPending'))
const FinishSetup    = lazy(() => import('./pages/FinishSetup'))
const NotFound       = lazy(() => import('./pages/NotFound'))
const UpgradeSuccess = lazy(() => import('./pages/UpgradeSuccess'))
const Coach          = lazy(() => import('./pages/Coach'))
const Programme      = lazy(() => import('./pages/Programme'))
const Jeux           = lazy(() => import('./pages/Jeux'))
const Essai          = lazy(() => import('./pages/Essai'))
const Commencer      = lazy(() => import('./pages/Commencer'))
const Seance         = lazy(() => import('./pages/Seance'))
const ControleBlanc  = lazy(() => import('./pages/ControleBlanc'))
const Avis           = lazy(() => import('./pages/Avis'))
const Profs          = lazy(() => import('./pages/Profs'))
const Installer      = lazy(() => import('./pages/Installer'))
const Parents        = lazy(() => import('./pages/Parents'))
const ParentsMerci   = lazy(() => import('./pages/ParentsMerci'))
const PartageChat    = lazy(() => import('./pages/PartageChat'))
const BattleAccueil  = lazy(() => import('./pages/BattleAccueil'))
const Battle         = lazy(() => import('./pages/Battle'))
const SimulateurBrevet = lazy(() => import('./pages/SimulateurBrevet'))
const PlanBrevet = lazy(() => import('./pages/PlanBrevet'))
const EspaceParent   = lazy(() => import('./pages/EspaceParent'))

// Fallback minimal pendant le chargement
function LoadingFallback() {
  return (
    <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 24, height: 24, border: '3px solid var(--border)', borderTopColor: 'var(--text-primary)', borderRadius: '50%', animation: 'spin .6s linear infinite' }} />
    </div>
  )
}

// Redirige vers /welcome si non connecté, vers /consent-pending si en attente
function PrivateRoute({ children }) {
  const { currentUser, consentBlocked, needsProfileSetup } = useAuth();
  const location = useLocation();
  // Session fermée juste après une adresse corrigée (Firebase révoque les sessions au changement) :
  // la connexion, la nouvelle adresse déjà remplie.
  if (!currentUser) return <Navigate to={emailEnAttente() ? '/connexion?adresse=corrigee' : entreeSansSession(location)} replace />;
  if (needsProfileSetup) return <Navigate to="/finish-setup" replace />;
  if (consentBlocked) return <Navigate to="/consent-pending" replace />;
  return children;
}

// La Battle s'ouvre aussi sans compte (invité anonyme) ; un compte connecté
// mais incomplet termine d'abord son inscription, comme ailleurs.
function BattleRoute({ children }) {
  const { currentUser, consentBlocked, needsProfileSetup } = useAuth();
  if (currentUser && needsProfileSetup) return <Navigate to="/finish-setup" replace />;
  if (currentUser && consentBlocked) return <Navigate to="/consent-pending" replace />;
  return children;
}

// Routes qui nécessitent Firebase Auth
function AuthRoutes() {
  return (
    <>
    <SplashHider />
    <RappelTouche />
    <NavHaut />
    {/* Mode concentration (11/11) : le minuteur suit l'élève dans toutes les pages. */}
    <ConcentrationFlottante />
    <Routes>
      <Route path="/inscription" element={<Inscription />} />
      <Route path="/connexion"   element={<Connexion />} />
      <Route path="/essai"       element={<Essai />} />
      <Route path="/commencer"   element={<Commencer />} />
      <Route path="/consent-pending" element={<ConsentPending />} />
      <Route path="/finish-setup" element={<FinishSetup />} />
      <Route path="/verify-email" element={<PrivateRoute><VerifyEmail /></PrivateRoute>} />
      <Route path="/"            element={<PrivateRoute><Home /></PrivateRoute>} />
      <Route path="/onboarding"  element={<PrivateRoute><Onboarding /></PrivateRoute>} />
      <Route path="/cours"       element={<PrivateRoute><Cours /></PrivateRoute>} />
      <Route path="/progres"     element={<Navigate to="/profil" replace />} />
      <Route path="/agenda"      element={<PrivateRoute><Agenda /></PrivateRoute>} />
      <Route path="/profil"      element={<PrivateRoute><Profile /></PrivateRoute>} />
      <Route path="/reglages"    element={<PrivateRoute><Reglages /></PrivateRoute>} />
      <Route path="/scan"        element={<PrivateRoute><Scan /></PrivateRoute>} />
      <Route path="/analyse"     element={<PrivateRoute><Analyse /></PrivateRoute>} />
      <Route path="/flashcards"  element={<PrivateRoute><Flashcards /></PrivateRoute>} />
      <Route path="/quiz"        element={<PrivateRoute><QuizOuExercices /></PrivateRoute>} />
      <Route path="/exercices"   element={<PrivateRoute><Exercices /></PrivateRoute>} />
      {/* La séance du jour, ouverte par les rappels du soir (notification web et app iPhone) */}
      <Route path="/seance"      element={<PrivateRoute><Seance /></PrivateRoute>} />
      <Route path="/controle"    element={<PrivateRoute><ControleBlanc /></PrivateRoute>} />
      <Route path="/resume"      element={<PrivateRoute><Resume /></PrivateRoute>} />
      <Route path="/mindmap"     element={<PrivateRoute><Mindmap /></PrivateRoute>} />
      <Route path="/upgrade-success" element={<PrivateRoute><UpgradeSuccess /></PrivateRoute>} />
      <Route path="/coach"       element={<PrivateRoute><Coach /></PrivateRoute>} />
      <Route path="/programme"   element={<PrivateRoute><Programme /></PrivateRoute>} />
      <Route path="/jeux"        element={<PrivateRoute><Jeux /></PrivateRoute>} />
      <Route path="/simulateur-brevet" element={<PrivateRoute><SimulateurBrevet /></PrivateRoute>} />
      <Route path="/plan-brevet" element={<PrivateRoute><PlanBrevet /></PrivateRoute>} />
      <Route path="/programme/:matiere" element={<VersMatiere />} />
      <Route path="/battle"      element={<BattleRoute><BattleAccueil /></BattleRoute>} />
      <Route path="/battle/:code" element={<BattleRoute><Battle /></BattleRoute>} />
      <Route path="*"            element={<NotFound />} />
    </Routes>
    </>
  )
}

// Repli de thème : un thème Réviz+ persisté sans abonnement actif
// (expiré, déconnexion…) retombe silencieusement sur « Crème ».
function ThemeGate() {
  const { hasRevizPlus } = useAuth();
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    const resolved = resolveTheme(theme, hasRevizPlus);
    if (resolved !== theme) setTheme(resolved);
  }, [theme, hasRevizPlus, setTheme]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ScrollToTop />
        {/* Hors des routes : la demande d'accord survit au passage du scan à l'analyse. */}
        <AccordIA />
        <Suspense fallback={<LoadingFallback />}>
          <Routes>
            {/* Routes publiques — pas de Firebase chargé */}
            <Route path="/welcome"     element={<><SplashHider /><Welcome /></>} />
            <Route path="/legal/:page" element={<><SplashHider /><Legal /></>} />
            <Route path="/avis"        element={<><SplashHider /><Avis /></>} />
            <Route path="/profs"       element={<><SplashHider /><Profs /></>} />
            <Route path="/installer"   element={<><SplashHider /><Installer /></>} />
            {/* Un parent offre Réviz+ sans compte, puis transmet un code à son enfant (api/_cadeau.js) */}
            <Route path="/parents"       element={<><SplashHider /><Parents /></>} />
            <Route path="/parents/merci" element={<><SplashHider /><ParentsMerci /></>} />
            {/* Conversation avec Réviz IA partagée par un élève (api/_partageChat.js), sans compte */}
            <Route path="/partage/:id"  element={<><SplashHider /><PartageChat /></>} />
            {/* Espace parent : lien signé partagé par l'élève (api/_espaceParent.js), sans compte */}
            <Route path="/parent"      element={<><SplashHider /><EspaceParent /></>} />
            {/* Adresse courte d'une vidéo (revizapp.fr/vf6) → essai sur son chapitre */}
            <Route path="/v/:code"     element={<CodeVideo />} />

            {/* Toutes les autres routes — Firebase via AuthProvider */}
            <Route path="/*" element={
              <AuthProvider>
                <ThemeProvider>
                  <ThemeGate />
                  <AuthRoutes />
                </ThemeProvider>
              </AuthProvider>
            } />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

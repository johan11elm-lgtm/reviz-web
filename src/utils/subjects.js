// -------------------------------------------------------
// Réviz — Map des matières (partagé entre pages)
// -------------------------------------------------------

// ⚠️ L'ordre des clés compte : `subjectKey` retourne le PREMIER match par
// substring (lowercase). Les clés les plus spécifiques d'abord, les plus
// génériques après. Exemple : "philosophie" avant "philo" si conflit.
// dot / bg : teinte des pictos de matière (utils/pictos.js) et sa version claire.
export const SUBJECT_MAP = {
  // --- Collège & lycée (tronc commun) ---
  // Avant 'techno' : « Sciences et technologie » (6e) a sa propre mascotte.
  'sciences et techno': { color: 'green', dot: '#14B8A6', bg: '#E3F6F4', mascot: 'sciences' },
  // Avant 'techno' : « Sciences numériques et technologie » (2de).
  'sciences numériques': { color: 'cyan', dot: '#0F766E', bg: '#E2EFEE', mascot: 'nsi' },
  'snt':         { color: 'cyan',   dot: '#0F766E', bg: '#E2EFEE', mascot: 'nsi' },
  // Avant 'physique' : « Éducation physique et sportive » n'est pas de la physique-chimie.
  'éducation physique': { color: 'orange', dot: '#84CC16', bg: '#F0F9E3', mascot: 'eps' },
  'eps':         { color: 'orange', dot: '#84CC16', bg: '#F0F9E3', mascot: 'eps' },
  'maths':       { color: 'orange', dot: '#FA5C1A', bg: '#FEEBE4', emoji: '📐', mascot: 'maths' },
  'mathémat':    { color: 'orange', dot: '#FA5C1A', bg: '#FEEBE4', mascot: 'maths' },
  'français':    { color: 'pink',   dot: '#F0507F', bg: '#FDEAF0', emoji: '📖', mascot: 'francais' },
  'histoire':    { color: 'indigo', dot: '#6366F1', bg: '#ECEDFD', emoji: '🌍', mascot: 'histgeo' },
  'géo':         { color: 'indigo', dot: '#14A3B8', bg: '#E3F4F6', emoji: '🌍', mascot: 'geo' },
  'svt':         { color: 'green',  dot: '#2FA36B', bg: '#E6F4ED', emoji: '🧬', mascot: 'svt' },
  'physique':    { color: 'blue',   dot: '#3B82F6', bg: '#E7F0FE', emoji: '⚛️', mascot: 'physique' },
  'chimie':      { color: 'blue',   dot: '#3B82F6', bg: '#E7F0FE', emoji: '🧪', mascot: 'physique' },
  'techno':      { color: 'cyan',   dot: '#7C8AA5', bg: '#EFF1F4', emoji: '⚙️', mascot: 'technonsi' },
  'anglais':     { color: 'yellow', dot: '#E63946', bg: '#FCE7E9', emoji: '🗣️', mascot: 'langues' },
  'espagnol':    { color: 'yellow', dot: '#F5B700', bg: '#FEF6E0', emoji: '💬', mascot: 'espagnol' },
  'allemand':    { color: 'yellow', dot: '#8D6E63', bg: '#F1EEEC', emoji: '🇩🇪', mascot: 'allemand' },
  'langues':     { color: 'yellow', dot: '#E63946', bg: '#FCE7E9', emoji: '🌐', mascot: 'langues' },
  'llce':        { color: 'yellow', dot: '#E63946', bg: '#FCE7E9', emoji: '🗣️', mascot: 'langues' },
  'latin':       { color: 'yellow', dot: '#C8A27A', bg: '#F8F4EF', emoji: '🏛️', mascot: 'latin' },
  'arts':        { color: 'purple', dot: '#A855F7', bg: '#F5EBFE', emoji: '🎨', mascot: 'arts' },
  'emc':         { color: 'indigo', dot: '#38BDF8', bg: '#E7F7FE', emoji: '⚖️', mascot: 'emc' },
  'musique':     { color: 'purple', dot: '#D946EF', bg: '#FAE9FD', mascot: 'musique' },

  // --- Spécialités lycée ---
  'enseignement scientifique': { color: 'green', dot: '#14B8A6', bg: '#E3F6F4', mascot: 'sciences' },
  'ingénieur':   { color: 'cyan',   dot: '#7C8AA5', bg: '#EFF1F4', emoji: '⚙️', mascot: 'technonsi' },
  'sciences éco': { color: 'green', dot: '#F59E0B', bg: '#FEF3E2', mascot: 'ses' },
  'ses':         { color: 'green',  dot: '#F59E0B', bg: '#FEF3E2', emoji: '📊', mascot: 'ses' },
  'nsi':         { color: 'cyan',   dot: '#0F766E', bg: '#E2EFEE', emoji: '💻', mascot: 'nsi' },
  'hggsp':       { color: 'indigo', dot: '#6366F1', bg: '#ECEDFD', emoji: '🌐', mascot: 'histgeo' },
  'hlp':         { color: 'purple', dot: '#9F7AEA', bg: '#F3EFFC', emoji: '🪶', mascot: 'philo' },
  'philosophie': { color: 'purple', dot: '#9F7AEA', bg: '#F3EFFC', emoji: '🤔', mascot: 'philo' },
  'philo':       { color: 'purple', dot: '#9F7AEA', bg: '#F3EFFC', emoji: '🤔', mascot: 'philo' },
};

export function subjectKey(s) {
  return Object.keys(SUBJECT_MAP).find(k => s?.toLowerCase().includes(k)) ?? null;
}

export function subjectColor(s) {
  return SUBJECT_MAP[subjectKey(s)]?.color ?? 'indigo';
}

export function subjectInfo(s) {
  const key = subjectKey(s);
  return SUBJECT_MAP[key] ?? { color: 'indigo', dot: '#6366F1', bg: '#EEF2FF', emoji: '📚', mascot: 'reading' };
}

// Pose de mascotte incarnant la matière (cf. src/components/Mascot.jsx).
// Fallback 'reading' : matière inconnue → posture d'étude générique.
export function subjectMascot(s) {
  return SUBJECT_MAP[subjectKey(s)]?.mascot ?? 'reading';
}

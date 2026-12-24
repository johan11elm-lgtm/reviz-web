import { Mascot } from '../Mascot';
import { intituleControle, jourEnClair, joursEntre, jourIso } from '../../utils/agenda';
import { planRevision } from '../../utils/planRevision';

// Ce que partagent l'entrée sans compte (pages/Commencer.jsx) et la
// découverte après l'inscription (pages/Onboarding.jsx). Modèle : l'onboarding « Knowie » de
// Knowunity (REA-KNOWUNITY-2026-11-11.md, section 9).

export const minuscule = t => t.charAt(0).toLowerCase() + t.slice(1);

/** « demain », « jeudi 13 novembre » : le jour du contrôle, dit simplement. */
export function quand(date) {
  const n = joursEntre(jourIso(), date);
  return n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : jourEnClair(date);
}

/** « C'est prêt » : le plan de départ, le contrôle et la séance du jour. `controle` : objet de l'agenda, ou null. */
export function PlanDepart({ controle }) {
  return (
    <ul className="onb-plan" aria-label="Ton plan de départ">
      <li>
        <span className="onb-plan-rond onb-plan-rond--lavande" aria-hidden="true"><Mascot pose="pointing" size={34} alt="" /></span>
        <div>
          <b>{controle ? `${intituleControle(controle)} ${quand(controle.date)}` : 'Pas encore de contrôle noté'}</b>
          <span>{controle ? `Plan de révision en ${planRevision(controle).length} étapes d’ici là.` : 'Note-le dans l’agenda dès que tu le connais : le plan se fait tout seul.'}</span>
        </div>
      </li>
      <li>
        <span className="onb-plan-rond onb-plan-rond--menthe" aria-hidden="true"><Mascot pose="celebration" size={34} alt="" /></span>
        <div><b>Ta séance du jour</b><span>Cinq minutes déjà prêtes, chaque jour sur ton accueil.</span></div>
      </li>
    </ul>
  );
}

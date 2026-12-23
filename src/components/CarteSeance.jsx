import { Mascot } from './Mascot'
import { subjectMascot } from '../utils/subjects'
import { classeCourte } from '../utils/levels'
import { compteARebours } from '../utils/agenda'
import { nomEtape, minutesEtapes, enMinutes } from '../utils/seanceDuJour'
import { nbsp } from '../utils/typography'
import './SeanceDuJour.css'

const Horloge = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
)
const Coche = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)

/** Pourquoi cette séance : le contrôle qui approche, les cartes, le dernier cours, le programme. */
function raison(seance, classe) {
  if (seance.source === 'controle') return `${seance.controle.intitule} · ${compteARebours(seance.controle.date)}`
  if (seance.source === 'cartes') return 'À revoir aujourd’hui'
  if (seance.source === 'programme') return `Dans ton programme de ${classeCourte(classe)}`
  return 'Ton dernier cours'
}

/**
 * La séance du jour sur l'accueil (22/12) : ce que l'élève va faire, combien de temps ça prend, un
 * bouton. Une fois faite, elle le dit, annonce demain et propose seulement ce qui reste.
 * @param {{ seance: object|null|undefined, faite: object|null, reste: object|null, demain: string|null, classe: string,
 *   enCours: boolean, onLancer: Function, onSuite: Function, onProgramme: Function }} p
 *   reste : la deuxième étape, si elle est encore à faire
 *   seance : undefined tant que le catalogue charge, null s'il n'y a rien à proposer (hors ligne)
 */
export function CarteSeance({ seance, faite, reste, demain, classe, enCours, onLancer, onSuite, onProgramme }) {
  if (faite) {
    return (
      <section className="sj-carte sj-carte--faite" aria-label="Ta séance du jour">
        <div className="sj-tete">
          <span className="sj-icone sj-icone--faite"><Coche /></span>
          <div className="sj-txt">
            <h3 className="sj-titre">C’est fait pour aujourd’hui</h3>
            <p className="sj-sous">{nbsp(demain ? `Demain : ${demain}` : 'Demain, une nouvelle séance t’attend ici.')}</p>
          </div>
        </div>
        {reste && (
          <button type="button" className="sj-btn sj-btn--second" onClick={onSuite} disabled={enCours}>
            {enCours ? 'Un instant…' : `Encore ${enMinutes(minutesEtapes([reste]))} : ${nomEtape(reste)}`}
          </button>
        )}
      </section>
    )
  }
  if (seance === null) {
    return (
      <section className="sj-carte" aria-label="Ta séance du jour">
        <div className="sj-txt">
          <h3 className="sj-titre">Choisis un chapitre</h3>
          <p className="sj-sous">Ta prochaine séance partira de lui.</p>
        </div>
        <button type="button" className="sj-btn" onClick={onProgramme}>Voir le programme</button>
      </section>
    )
  }
  if (!seance) return <section className="sj-carte sj-carte--attente" aria-label="Ta séance du jour" aria-busy="true" />
  return (
    <section className="sj-carte" aria-label="Ta séance du jour">
      <div className="sj-tete">
        <span className="sj-icone"><Mascot pose={subjectMascot(seance.cours.matiere)} size={42} alt="" aria-hidden="true" /></span>
        <div className="sj-txt">
          <span className="sj-raison">{raison(seance, classe)}</span>
          <h3 className="sj-titre">{nbsp(seance.cours.titre)}</h3>
        </div>
      </div>
      <p className="sj-detail">
        <span>{seance.etapes.map(nomEtape).join(', puis ')}</span>
        <span className="sj-duree"><Horloge />{enMinutes(minutesEtapes(seance.etapes))}</span>
      </p>
      <button type="button" className="sj-btn" onClick={onLancer} disabled={enCours}>{enCours ? 'Un instant…' : 'C’est parti'}</button>
    </section>
  )
}

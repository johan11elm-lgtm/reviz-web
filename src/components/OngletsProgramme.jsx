import { Link } from 'react-router-dom';
import './OngletsProgramme.css';

/**
 * Les deux côtés de l'onglet « Programme » : les chapitres officiels et les cours ajoutés par
 * l'élève. Placé en haut des deux pages, pour qu'un cours scanné se retrouve toujours d'un geste.
 * @param {'programme'|'cours'} actif
 * @param {number} nbCours  cours scannés de l'élève (le nombre s'affiche à partir de 1)
 */
export function OngletsProgramme({ actif, nbCours = 0 }) {
  return (
    <nav className="op-onglets" aria-label="Programme ou mes cours">
      <Link to="/programme" replace className={`op-onglet${actif === 'programme' ? ' is-actif' : ''}`} aria-current={actif === 'programme' ? 'page' : undefined}>Programme</Link>
      <Link to="/cours" replace className={`op-onglet${actif === 'cours' ? ' is-actif' : ''}`} aria-current={actif === 'cours' ? 'page' : undefined}>
        Mes cours{' '}{nbCours > 0 && <span className="op-nb">{nbCours}</span>}
      </Link>
    </nav>
  );
}

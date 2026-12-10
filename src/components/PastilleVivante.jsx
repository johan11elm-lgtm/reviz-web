import { useId, useMemo } from 'react';
import { PASTILLE_SVG } from './pastilleDessin';
import './PastilleVivante.css';

/** Expressions dessinées ; les autres humeurs de l'app s'y ramènent. */
const ALIAS = { neutre: 'determine', inquiet: 'decu', choque: 'surpris', emerveille: 'surpris', mortDeRire: 'content', amoureux: 'content' };
const EXPRESSIONS = ['determine', 'content', 'reflechit', 'surpris', 'fier', 'decu'];

/**
 * Réviz en pastille, comme le logo, en vectoriel : respire, cligne des yeux, regarde autour,
 * et passe d'une expression à l'autre avec un petit rebond (CSS seulement).
 *
 * @param {number} [size=148]
 * @param {string} [expression='determine'] determine | content | reflechit | surpris | fier | decu (ou alias)
 */
export function PastilleVivante({ size = 148, expression = 'determine', className = '', style }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const html = useMemo(() => ({ __html: PASTILLE_SVG.replaceAll('ID-', `pv${id}-`) }), [id]);
  const e = EXPRESSIONS.includes(expression) ? expression : ALIAS[expression] ?? 'determine';
  return (
    <span
      className={`pastille-vivante pv--${e} ${className}`}
      style={{ width: size, height: size, ...style }}
      aria-hidden="true"
      dangerouslySetInnerHTML={html}
    />
  );
}

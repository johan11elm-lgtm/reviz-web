# Vérification du catalogue de maths de Première (spécialité)

Vérifié le 6 décembre 2026. Fichier : `maths.json` (16 chapitres). Le champ `relu` reste à `false`.

## Source lue

Le programme de 2026 (BO n° 14 du 2 avril 2026, NOR MENE2602917A), dans sa version annotée de l'académie de Bordeaux. Dans ce document, les ajouts sont en vert et les suppressions sont barrées en rouge :
ent2d.ac-bordeaux.fr/disciplines/mathematiques/wp-content/uploads/sites/3/2026/06/3-Programme-denseignement-de-specialite-de-mathematiques-de-la-classe-de-premiere-de-la-voie-generale.pdf

Le texte du BO sur education.gouv.fr n'a pas été lu directement.

## Calculs refaits

Tous les exemples chiffrés ont été recalculés et sont justes : termes et seuils de suites, sommes, racines, signes, formes canoniques, tangentes, dérivées, x³ − 3x, Al-Kashi, projeté orthogonal, cercle, probabilités totales, Bernoulli, espérance et variance.

## Corrections

**Écarts au programme de 2026**
- **Second degré, formes (ch. 6).** La notion « lire le sommet et l'axe de symétrie de la parabole » a été supprimée : elle est retirée du programme et ne figure pas dans la partie second degré. Elle est remplacée par la lecture de l'extremum sur la forme canonique. Le mot-clé « sommet » devient « extremum ».
- **Géométrie repérée (ch. 14).** La note affirmait que la parabole était « traitée avec le second degré ». C'est faux : elle n'est reprise nulle part, sauf dans les approfondissements.
- **Fonction dérivée (ch. 9).**
  - Il manquait une démonstration au programme : la dérivée de l'inverse. Elle a été ajoutée.
  - Pour la valeur absolue, seule la dérivabilité en 0 reste au programme : sa courbe n'est plus un contenu.

**Ordre logique**
- **Suites géométriques (ch. 5).** Le chapitre utilisait l'exponentielle, qui n'est vue qu'au chapitre 11. Le lien est maintenant renvoyé à ce chapitre.

**Précision**
- **Syracuse (ch. 3).** La règle était mal formulée : « sinon 3n + 1 » ne disait pas à quoi elle s'applique. Elle est réécrite.
- **Variations (ch. 10).**
  - Stricte croissance : la condition est maintenant « f′ ⩾ 0, nulle seulement en des points isolés ».
  - Extremum local : l'hypothèse « dérivable sur un intervalle ouvert » a été ajoutée.
- **Produit scalaire (ch. 13).** Une phrase précise désormais quand on parle de vecteurs et quand on parle de longueurs, puisque les flèches ne s'affichent pas.
- **Probabilités (ch. 15).**
  - Le calcul de probabilités conditionnelles est marqué comme un rappel de seconde : il est barré dans les contenus de première et ne reste que dans les automatismes.
  - Le terme « système complet d'évènements » a été ajouté.
- **Variables aléatoires (ch. 16).** La formule E(X + Y) = E(X) + E(Y) précise maintenant que X et Y sont définies sur le même univers.

**Chiffres**
- Exemples marqués comme fictifs : salaire à +200 €, capital de 2 000 €, valeur de 10 000 €, jeu à 2 €.

## Vérifié conforme

- Dérivée de g(ax + b) : retirée dans le programme et absente du catalogue.
- Fonctions cosinus et sinus : retirées et absentes.
- Produit scalaire : traité dans le plan.

Les ajouts du programme sont tous placés au bon endroit :
- fonctions paires et impaires (ch. 10) ;
- Bernoulli pour n ⩽ 4 (ch. 15) ;
- dérivée de t ↦ e^(at) (ch. 11) ;
- linéarité de l'espérance et formule de König-Huygens (ch. 16) ;
- approximation affine (ch. 8) ;
- coordonnées données par des produits scalaires et développement de ‖u − v‖² (ch. 13) ;
- projeté orthogonal (ch. 14).

## Points non confirmés

- Le document lu est la version annotée de l'académie, pas le BO lui-même. Il contient d'ailleurs une coquille : il écrit dx/dy pour la dérivée, alors que c'est dy/dx. Le catalogue écrit bien dy/dx.
- Pour le produit scalaire, aucune suppression de « l'espace » n'est visible dans la version annotée. Mais les capacités disent « dans le plan », comme le note le catalogue. Ce point reste à confirmer sur le BO.
- Plusieurs éléments sont barrés dans les contenus, mais le catalogue en parle encore à titre de rappel ou de lien, ce qui est cohérent avec les automatismes :
  - la suite (e^(na)) comme suite géométrique ;
  - la définition des probabilités conditionnelles et les arbres.

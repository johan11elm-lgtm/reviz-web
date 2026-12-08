# Seconde GT : vérification du découpage en chapitres (sciences)

Vérification du 8 décembre 2026. Catalogues lus sans modification : `src/data/programme/2nde/{maths,physique-chimie,svt,snt}.json` (arbre `lycee-essai`).
Le site du BO (education.gouv.fr/bo) refuse les accès automatisés (erreur 403). Le texte du programme de maths 2026 a donc été recoupé à partir de trois présentations académiques (Bordeaux, Toulouse, Normandie) qui citent le BO. Pour les programmes de 2019, j'ai lu les annexes officielles en PDF.

## Mathématiques : à corriger

Texte suivi : programme de seconde, arrêté du 26-2-2026 (JO du 27-3-2026), BO n° 14 du 2 avril 2026, NOR MENE2602914A, applicable à la rentrée 2026. La référence citée en tête est exacte. L'horaire (4 h) n'est pas cité, ce qui est sans conséquence.

**Hors programme : notions supprimées par la révision de 2026**
- `multiples-diviseurs-arithmetique` : nombres premiers et décomposition en facteurs premiers (« 360 = 2³ × 3² × 5 »), avec le mot-clé « nombre premier ». Ces notions sont supprimées. Il faut aussi réécrire la méthode de la fraction irréductible, qui passe aujourd'hui par la décomposition.
- `fonctions-de-reference` : la notion « Résoudre f(x) = k et f(x) < k pour … racine carrée et cube » est à retirer, et la fiche ne doit plus étudier ces deux fonctions. Le programme de 2026 ne garde que les fonctions affines, valeur absolue, carré et inverse. Pour racine carrée et cube, il reste au plus un approfondissement relié à la courbe de la fonction carré sur ℝ+. Le « point de vigilance » de la fiche dit l'inverse du texte, qui écarte justement ces résolutions d'équations.
- `algorithmique-et-programmation` : la ligne « Lire une fonction qui calcule une moyenne ou un écart type » correspond à une capacité supprimée. Il suffit de la retirer.
- Cas limite, `colinearite-et-determinant` : l'approfondissement « aire d'un triangle ½ab sin C » relève de la trigonométrie, supprimée en tant que séquence. Mieux vaut le retirer.

**Oublis**
- Aucune notion officielle de 2026 ne manque. Les ajouts de 2026 sont tous présents : ensemble vide, Card, produit cartésien, contraposée, ratio, A(x)B(x) = 0, A(x)/B(x) = k, ensemble de définition, valeur absolue comme fonction de référence, combinaison de vecteurs, caractérisation vectorielle du milieu, intersection de deux droites, séries groupées en classes, tableaux croisés, probabilités conditionnelles et arbres.
- Années de transition (2026-2029) : pour la fin du collège, les académies demandent de traiter en seconde le vocabulaire des événements (univers, réunion, intersection, complémentaire, événement impossible), la relation P(A∪B) + P(A∩B) = P(A) + P(B) et la probabilité de l'événement contraire. Aucun chapitre ne les couvre explicitement : `tableaux-croises-et-probabilites-conditionnelles` ne fait que les effleurer. On peut les ajouter à ce chapitre ou créer un chapitre court sur les probabilités de base. Les identités remarquables, les inéquations, les quartiles, les boîtes à moustaches et les vecteurs du cycle 4 sont déjà présents, ce qui est conforme aux consignes de transition.
- Les éléments supprimés par la révision sont bien absents : systèmes à méthode systématique, projeté orthogonal, parité, échantillonnage et probabilités totales (ces dernières sont même signalées comme hors attendus, ce qui est juste).

## Physique-chimie : conforme

Texte suivi : arrêté du 17-1-2019 (JO du 20-1-2019), BO spécial n° 1 du 22 janvier 2019, toujours en vigueur à la rentrée 2026. Aucune révision de seconde n'a été publiée : la révision de 2026 ne porte que sur les maths. La référence est exacte.
- Oublis : aucun. Les 16 chapitres couvrent les quatre blocs : mesure et incertitudes ; constitution et transformations de la matière (A, B, 1 à 3) ; mouvement et interactions ; ondes et signaux (son, vision et image, signaux et capteurs).
- Hors programme : rien de bloquant. La masse molaire est bien renvoyée en 1re (`compter-les-entites-la-mole`) et le grandissement algébrique aussi (`lentilles-et-oeil`).
- Erreurs de référence : aucune. Remarque mineure : l'horaire (3 h) n'est pas cité.

## SVT : conforme

Texte suivi : arrêté du 17-1-2019, BO spécial n° 1 du 22 janvier 2019, enseignement commun de 1 h 30, sans révision en 2026 (la lettre de rentrée de Nancy-Metz le confirme). La référence est exacte.
- Oublis : aucun. Les 16 chapitres reprennent un à un les sous-thèmes officiels : organisation fonctionnelle du vivant (3), biodiversité et évolution (4), géosciences et dynamique des paysages (2), agrosystèmes (2), procréation et sexualité (3), microorganismes et santé (2). L'érosion et l'activité humaine sont fusionnées dans `erosion-processus-risques`.
- Hors programme, détails à alléger mais sans erreur de découpage :
  - `metabolisme-cellules` : « environ 36 ATP par glucose ». Les mécanismes relèvent de la spécialité ; garder seulement la comparaison qualitative des rendements.
  - `cerveau-plaisir-sexualite` : la dopamine. Le programme demande une approche globale, « sans explicitation des phénomènes cellulaires ».

## SNT : conforme

Texte suivi : arrêté du 17-1-2019, BO spécial n° 1 du 22 janvier 2019, 1 h 30, en vigueur à la rentrée 2026. La mention de la révision est exacte : saisine du CSP du 20 juillet 2026, SNT à 2 h dont 1 h consacrée à l'IA, application à la rentrée 2027, projet attendu au plus tard en décembre 2026. Je n'ai trouvé aucun projet publié au 8 décembre.
- Oublis : aucun. Les notions transversales de programmation et les sept thématiques sont toutes présentes, à raison de deux chapitres par thème : internet ; le Web ; réseaux sociaux ; données structurées ; localisation, cartographie et mobilité ; informatique embarquée et objets connectés ; photographie numérique.
- Hors programme : rien. Dijkstra est cité seulement comme exemple d'algorithme, ce qui est acceptable.
- À prévoir : le catalogue sera à refaire pour la rentrée 2027, une fois l'arrêté publié.

## Sources
- BO n° 14 du 2 avril 2026, maths de seconde : https://www.education.gouv.fr/bo/2026/Hebdo14/MENE2602914A
- Académie de Bordeaux, comparatif des suppressions et ajouts : https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/wp-content/uploads/sites/3/2026/06/Presentation-des-nouveaux-programmes-de-lycee-5.pdf
- Académie de Toulouse, webinaire de juin-juillet 2026 : https://pedagogie.ac-toulouse.fr/mathematiques/system/files/2026-07/Webinaire_juin_juillet_2026.pdf
- Académie de Normandie, présentation : https://mathematiques.ac-normandie.fr/IMG/pdf/nouveaux_programmes_lyce_es_r26_pre_sentation_ens.pdf
- Physique-chimie, annexe de 2019 : https://www.snes.edu/IMG/pdf/physique_annexe_2e_bo.pdf
- SVT, annexe de 2019 : https://www.snes.edu/wp-content/uploads/svt_annexe_2e_bo.pdf (BO : https://www.education.gouv.fr/bo/19/Special1/MENE1901647A.htm)
- SNT, BO de 2019 : https://www.education.gouv.fr/bo/19/Special1/MENE1901641A.htm
- SNT, lettre de saisine du 20 juillet 2026 : https://www.education.gouv.fr/sites/default/files/document/lettre-de-saisine-relative-la-revision-du-programme-de-snt-20-juillet-2026pdf-519177.pdf
- Page du CSP sur la révision de SNT : https://www.education.gouv.fr/le-conseil-superieur-des-programmes/revision-du-programme-de-sciences-numeriques-et-technologie-snt-de-seconde-505738

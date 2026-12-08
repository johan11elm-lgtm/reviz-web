# Première générale 2026-2027 : vérification des catalogues de sciences et de maths

Vérifié le 8 décembre 2026. Fichiers lus, sans les modifier : `docs/lycee/catalogues/premiere/` → maths.json, maths-automatismes.json, maths-integrees.json, physique-chimie.json, enseignement-scientifique.json.

Le site du BO (education.gouv.fr) et Éduscol répondent 403 aux robots. J'ai donc recoupé les références avec les résultats de recherche qui citent le BO, et lu le texte intégral des annexes dans des PDF institutionnels :
- programme de spécialité de 2026, version annotée de l'académie de Bordeaux ;
- mathématiques intégrées de 2026, version annotée de l'académie de Bordeaux ;
- diaporama de l'académie de Normandie (juin 2026) qui liste les ajouts et les retraits ;
- annexe du BO n° 25 du 22 juin 2023 (enseignement scientifique) ;
- annexe spe635 du BO spécial n° 1 du 22 janvier 2019 (physique-chimie).

## Verdicts

| Matière | Verdict |
|---|---|
| Maths (spécialité) | **À corriger** : une correction de fond (les probabilités conditionnelles pour la cohorte 2026-2027) et une précision |
| Maths automatismes | **Conforme**, avec une réserve sur la cohorte de transition |
| Maths intégrées | **Conforme** |
| Physique-chimie | **Conforme**, quelques ajouts mineurs |
| Enseignement scientifique | **À corriger**, sur des points mineurs : 3 erreurs factuelles dans les fiches et une référence à réécrire |

---

## 1. Maths, spécialité (maths.json)

### Références : correctes
- Arrêté du 26-2-2026 (JO du 27-3-2026), BO n° 14 du 2 avril 2026, NOR MENE2602917A : confirmé par l'index du BO.
- Application à la rentrée 2026 en seconde et en première, en 2027 en terminale : confirmé par le diaporama de Normandie.
- Épreuve anticipée de 2 h, coefficient 2, sans calculatrice : confirmé (académie de Nancy-Metz, page ministérielle).

### Retraits du programme de 2026 : bien pris en compte
- Fonctions cosinus et sinus (courbes, parité, périodicité), dérivée de x ↦ g(ax + b), parabole en géométrie repérée (axe, sommet) : ces trois retraits sont listés par Normandie et absents du catalogue, ou signalés comme retirés.
- Produit scalaire : les capacités du texte de 2026 disent bien « dans le plan ».
- Ajouts : paires et impaires, n ⩽ 4 épreuves de Bernoulli, t ↦ e^(at), approximation affine, projeté orthogonal, ‖u − v‖², coordonnées par produits scalaires, linéarité de l'espérance, König-Huygens. Tous sont présents.

### Oubli de fond : les probabilités conditionnelles pour la cohorte 2026-2027
Le programme de 2026 renvoie la définition de P_A(B), les arbres pondérés et les tableaux croisés à la seconde (programme de seconde de 2026). Or les élèves de première en 2026-2027 ont fait leur seconde en 2025-2026, sous l'ancien programme, qui ne contenait pas ces notions. L'académie de Normandie le dit dans la diapositive « Transition » : « Obligation de traiter les nouveaux contenus (notamment probabilités conditionnelles) en classe de première pour préparer à l'épreuve anticipée ». Le catalogue les présente au contraire comme de simples rappels.

**Id `probabilites-conditionnelles-et-independance`**
- Dans `reference`, réécrire la première ligne :
  - avant : « Rappels de seconde : P_A(B) = P(A ∩ B)/P(A) si P(A) ≠ 0 ; … »
  - après : « Probabilité conditionnelle (vue en seconde à partir de la rentrée 2026, donc nouvelle pour les élèves de première en 2026-2027) : P_A(B) = P(A ∩ B)/P(A) si P(A) ≠ 0 ; P(A ∩ B) = P(A) × P_A(B). Arbre pondéré : la somme des branches issues d'un nœud vaut 1 ; la probabilité d'un chemin est le produit des probabilités de ses branches. Tableau croisé : P_A(B) = effectif de A ∩ B / effectif de A. »
- Ajouter dans `reference` un exemple de faux positifs : 1 % de malades, test positif chez 99 % des malades et chez 5 % des non-malades, P_T(M) = 99/594 ≈ 0,17. L'exemple existe déjà dans maths-integrees.json.
- Dans `notions` :
  - remplacer « Calculer une probabilité conditionnelle à partir d'un tableau croisé ou d'un arbre pondéré (rappel de seconde, entretenu par les automatismes) » par « Définir et calculer une probabilité conditionnelle P_A(B) à partir d'un tableau croisé d'effectifs ou d'un arbre pondéré » ;
  - ajouter « Construire un arbre pondéré ou un tableau en lien avec une situation donnée » ;
  - remplacer « Distinguer P(A ∩ B), P_A(B) et P_B(A) » par « Distinguer P(A ∩ B), P_A(B) et P_B(A), notamment dans les situations de faux positifs ».

Variante possible : scinder ce chapitre en deux, « Probabilités conditionnelles et arbres », puis « Probabilités totales et indépendance ». Il fait aujourd'hui 6 notions denses.

### Précision : la fonction racine carrée (à confirmer sur le BO)
Le diaporama de Normandie liste parmi les nouveautés de la spécialité : « La fonction racine carrée est à introduire ». Le catalogue utilise la dérivée de √x, mais n'introduit jamais la fonction elle-même.

**Id `fonction-derivee`**
- Ajouter dans `notions` : « Connaître la fonction racine carrée : définie sur [0 ; +∞[, strictement croissante, courbe passant par (0 ; 0) et (1 ; 1) ».
- Ajouter dans `reference`, avant les dérivées usuelles : « Fonction racine carrée : x ↦ √x est définie sur [0 ; +∞[ ; √x est le nombre positif dont le carré vaut x ; elle est strictement croissante ; sa courbe part de l'origine et passe par (1 ; 1) et (4 ; 2). »

### Mineur, facultatif
- Id `second-degre-formes-factorisee-et-canonique` : le texte demande de « faire le lien avec la variance ». L'approfondissement correspondant est l'étude de t ↦ E((X − t)²), à placer éventuellement dans `variables-aleatoires`, en le marquant comme approfondissement.

---

## 2. Maths, automatismes (maths-automatismes.json)

### Références : correctes
- Décret n° 2025-513 et arrêté du 10 juin 2025 : confirmés (académie de Nancy-Metz).
- Note de service du 11-9-2026, BO spécial n° 4 du 17 septembre 2026, NOR MENE2622640N : confirmée. Elle abroge et remplace la note du 10 juin 2025 et s'applique à partir de 2026-2027, épreuves de la session 2028.
- Les points d'organisation sont confirmés :
  - partie 1 sur 6 points, partie 2 sur 14 points ;
  - 2 points de maîtrise de la langue ;
  - liste des automatismes de première identique dans les trois programmes (Normandie).
- Le catalogue signale à juste titre que le format de la partie 1 est incertain. Les sources parlent tantôt de « questions à réponses courtes » (Éduscol), tantôt de QCM (page ministérielle). Je n'ai pas pu lire le texte de la note.

### Oublis : aucun
Les 17 chapitres couvrent toute la liste de première : évolutions, calcul, fonctions et représentations, statistiques, probabilités. Ils couvrent aussi les automatismes de seconde.

### Réserve : la cohorte de transition
Les élèves de 2026-2027 n'ont pas suivi la seconde de 2026. Plusieurs chapitres citent « automatismes de seconde 2026 », ce qui est juste pour le texte, mais ces notions peuvent être nouvelles pour eux. Normandie cite « diagramme en boîte, calcul des probabilités conditionnelles ».

**Id `probabilites`**, ligne « Programme : » de `reference`. Ajouter : « Pour les élèves de première en 2026-2027, les probabilités conditionnelles n'ont pas été vues en seconde : elles sont enseignées en première (voir le chapitre de spécialité ou de mathématiques intégrées). »

La liste exacte des automatismes de seconde évalués en juin 2027 reste à lire dans l'annexe de la note de service de 2026.

### Verdict : conforme

---

## 3. Maths intégrées (maths-integrees.json)

### Références : correctes
- Arrêté du 26-2-2026, BO n° 14 du 2 avril 2026, NOR MENE2602916A : confirmé, application à la rentrée 2026-2027.
- Il remplace le programme du BO n° 27 du 7 juillet 2022 (NOR MENE2218178A, confirmé par l'index du BO).
- Horaire de 1 h 30 en plus des 2 h d'enseignement scientifique : confirmé par l'académie de Grenoble et Groupe Réussite. L'obligation pour les élèves sans spécialité vient de l'arrêté du 3 janvier 2023.

### Contenus : conformes
J'ai comparé le catalogue à l'annexe annotée et au diaporama de Normandie :
- variation instantanée et globale (dérivées) : retirée, et absente du catalogue ;
- modélisation quadratique sans discriminant : présente ;
- ajustement affine, point moyen, interpolation et extrapolation : présents ;
- Bernoulli n ⩽ 4 : présent ;
- x ↦ aˣ, a^(1/n) et taux moyen : présents ;
- fréquences conditionnelles et marginales : présentes ;
- indépendance : présente.

Le chapitre `probabilites-conditionnelles` traite déjà la définition en entier, ce qui convient à la cohorte de transition.

Hors programme : rien. Le catalogue exclut bien le nombre e et le discriminant.

### Verdict : conforme

---

## 4. Physique-chimie (physique-chimie.json)

### Références : correctes
- Arrêté du 17-1-2019, BO spécial n° 1 du 22 janvier 2019, annexe spe635, 4 h par semaine.
- Aucun nouveau programme de première n'a été trouvé pour la rentrée 2026 :
  - les documents des concours de la session 2026 citent encore ce texte ;
  - le calendrier 2026 des nouveaux programmes ne concerne que le primaire, et les mathématiques au lycée.
- Je n'ai pas pu rouvrir la page Éduscol (403). La mention du catalogue « consultée le 5 décembre 2026 » reste donc la seule vérification directe.

### Contenus : conformes
Toute l'annexe de 2019 a été relue partie par partie :
- mesure et incertitudes ;
- composition et Beer-Lambert ;
- oxydoréduction et avancement ;
- titrage colorimétrique ;
- Lewis et polarité ;
- cohésion, dissolution et extraction ;
- chimie organique ;
- combustions ;
- champs ;
- fluides ;
- mouvement ;
- électricité ;
- énergie mécanique ;
- ondes mécaniques ;
- lentilles et couleurs ;
- photons.

Le catalogue n'oublie aucune notion et ne contient aucune notion de terminale. Le z-score, les incertitudes composées et l'équilibre chimique sont bien renvoyés à la terminale. Les calculs vérifiés sont justes : Er(CH4) = −804 kJ·mol⁻¹, photon de 500 nm ≈ 2,5 eV, raie Hα ≈ 656 nm, titrage du Fe²⁺ à 0,120 mol·L⁻¹.

### Ajouts mineurs
- **`ondes-mecaniques`**. Le programme de PC demande : « Capacité mathématique : Utiliser les représentations graphiques des fonctions sinus et cosinus ». Or le programme de maths de 2026 ne traite plus ces fonctions. Ajouter dans `notions` : « Lire et utiliser la représentation graphique d'une fonction sinusoïdale (période, amplitude) ». Ajouter dans `reference` : « Les courbes de sinus et cosinus ne sont plus étudiées en maths de première depuis 2026 : on les découvre ici, comme courbes périodiques. »
- **`lewis-geometrie-polarite`**. La liste exigible comprend O2, H2, N2, H2O, CO2, NH3, CH4, HCl, H+, H3O+, Na+, NH4+, Cl−, OH− et O2−. Dans les exemples de `reference`, ajouter O2 (O=O), H2, Na+ et Cl−.
- **`lentilles-et-couleurs`**. Ajouter dans `notions` : « Estimer la distance focale d'une lentille mince convergente ».
- **`mesure-et-incertitudes`**. Ajouter dans `notions` : « Évaluer qualitativement la dispersion d'une série de mesures ».

### Verdict : conforme

---

## 5. Enseignement scientifique (enseignement-scientifique.json)

### Références
- Confirmé : arrêté du 30-5-2023 (JO du 17-6-2023), BO n° 25 du 22 juin 2023, NOR MENE2312806A. L'article 1 remplace l'annexe de l'arrêté du 17 janvier 2019 ; application à la rentrée 2023-2024.
- La réserve « date donnée par l'académie de Nancy-Metz, non relue sur le BO lui-même » peut être levée.
- La mention « modifiée au BO spécial n° 6 du 31 juillet 2020 » n'a pas été retrouvée : la retirer.
- Les 2 h hebdomadaires sont cohérentes avec la grille.
- Aucune révision de l'enseignement scientifique liée à la réforme de 2026 n'a été trouvée. Seules les mathématiques intégrées changent.

**Champ `programme`, à réécrire :**
« Programme d'enseignement scientifique de la classe de première générale (tronc commun, 2 h par semaine), annexe de l'arrêté du 30-5-2023 (JO du 17-6-2023), BO n° 25 du 22 juin 2023, NOR MENE2312806A, en application depuis la rentrée 2023-2024 ; il remplace l'annexe de l'arrêté du 17 janvier 2019 (BO spécial n° 1 du 22 janvier 2019). Toujours en vigueur en 2026-2027. »

Conserver la suite du champ telle quelle : hors catalogue, ordre, etc.

### Oublis par rapport à l'annexe de 2023
La couverture est complète. Les 13 sous-thèmes 1.1 à 4.3 sont présents ; 3.1 et 3.2 sont regroupés dans `forme-et-age-de-la-terre`, ce qui est acceptable. Deux savoir-faire manquent :
- **`rayonnement-solaire`**. Ajouter dans `notions` : « Analyser et représenter des données de températures, calculer des moyennes temporelles de températures ».
- **`cristaux`**. Ajouter dans `notions`, si l'app le permet : « Utiliser une représentation 3D du cristal de chlorure de sodium ».

### Erreurs factuelles dans les fiches
- **`elements-chimiques-et-radioactivite`**, `reference`. Remplacer « la Terre surtout d'oxygène, de fer, de silicium et de magnésium » par « la Terre surtout d'oxygène, d'hydrogène, de fer, de silicium et de magnésium ». C'est la liste du programme.
- **`son-et-musique`**, `reference` :
  - Supprimer la ligne « Le programme de 2023 a regroupé ces notions dans le thème « Son, musique et audition ». ». Le thème portait déjà ce nom en 2019, donc la phrase est inexacte.
  - Remplacer la ligne « Exemples historiques : gamme de Pythagore (…), gamme tempérée (…) ; le détail mathématique relève des mathématiques intégrées. » par « Exemples historiques, non exigibles (pistes du programme) : gamme de Pythagore, construite par quintes de rapport 3/2 ; gamme tempérée à 12 demi-tons égaux de rapport 2^(1/12). » Le programme de mathématiques intégrées de 2026 ne traite pas les gammes.
- **`photosynthese-et-alimentation`**, `reference`. Retirer « (chiffre à vérifier) ». Écrire à la place : « Selon l'OMS, plus d'un milliard de personnes vivaient avec l'obésité dans le monde en 2022 (étude publiée dans The Lancet en 2024). » Un « à vérifier » ne doit pas apparaître dans l'app.

### Hors programme : rien de bloquant
Quelques détails dépassent les attendus : formule de Stefan avec σ, couche d'ozone, Patterson, Bessel. Ils viennent des pistes de mise en œuvre et restent présentés comme de la culture, donc acceptables.

### Calculs vérifiés, justes
ρ(NaCl) ≈ 2,16 g·cm⁻³, λmax du Soleil ≈ 500 nm, horizon ≈ 4,7 km, 240 W·m⁻², perte de masse du Soleil ≈ 4 Mt/s, 10,6 Mo par minute de CD, Ératosthène, lac de 1 × 10⁹ m³.

### Verdict : à corriger, sur des points mineurs

---

## Sources
- Index du BO n° 14 du 2 avril 2026 : https://www.education.gouv.fr/bo/2026/Hebdo14 (MENE2602917A, MENE2602916A ; texte non ouvert, 403)
- Programme de spécialité de 2026, annoté (Bordeaux) : https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/wp-content/uploads/sites/3/2026/06/3-Programme-denseignement-de-specialite-de-mathematiques-de-la-classe-de-premiere-de-la-voie-generale.pdf
- Mathématiques intégrées de 2026, annoté (Bordeaux) : https://ent2d.ac-bordeaux.fr/disciplines/mathematiques/wp-content/uploads/sites/3/2026/06/2-Programme-denseignement-scientifique-en-classe-de-premiere-generale.pdf
- Diaporama « Nouveaux programmes au lycée », Normandie, juin 2026 : https://mathematiques.ac-normandie.fr/IMG/pdf/nouveaux_programmes_lyce_es_r26_pre_sentation_ens.pdf
- Note de service de l'épreuve anticipée, BO spécial n° 4 du 17 septembre 2026 : https://www.education.gouv.fr/bo/2026/Special4/MENE2622640N (vue par la recherche seulement)
- Épreuve anticipée, Nancy-Metz : https://sites.ac-nancy-metz.fr/mathematiques/baccalaureat-epreuve-anticipee-de-mathematiques-en-fin-de-premiere-en-voies-generale-et-technologique/
- Grille horaire des maths intégrées : https://eafc.web.ac-grenoble.fr/sites/default/files/Media/document/MATHS_Livret_maj%20pour%20R2026.pdf et https://groupe-reussite.fr/ressources/programmes-lycee/
- Ancien programme de maths en enseignement scientifique : https://www.education.gouv.fr/bo/22/Hebdo27/MENE2218178A.htm
- Enseignement scientifique de 2023, BO n° 25 du 22 juin 2023 : https://www.education.gouv.fr/bo/2023/Hebdo25/MENE2312806A ; annexe lue : https://www.education.gouv.fr/sites/default/files/ensel806_annexe.pdf
- Physique-chimie de 2019, annexe lue : https://cache.media.education.gouv.fr/file/SP1-MEN-22-1-2019/43/2/spe635_annexe_1063432.pdf ; horaire et épreuve : https://www.digischool.fr/articles/lycee/bac/specialite-physique-chimie/

## Limites
- Les textes du BO et d'Éduscol n'ont pas pu être ouverts directement (403). Les annexes de maths lues sont les versions annotées de l'académie de Bordeaux : la mise en forme des passages barrés est perdue à l'extraction, et les retraits ont été recoupés avec le diaporama de Normandie.
- La mention « fonction racine carrée à introduire » vient de ce seul diaporama.
- L'absence d'un nouveau programme de physique-chimie repose sur des indices concordants, pas sur la page Éduscol elle-même.

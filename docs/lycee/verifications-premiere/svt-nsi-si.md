# Première générale : contrôle des catalogues SVT, NSI et sciences de l'ingénieur

Contrôle fait le 08/12/2026 sur les catalogues `docs/lycee/catalogues/premiere/svt.json`, `nsi.json` et `sciences-ingenieur.json` (arbre `lycee-essai`). Aucun fichier du dépôt n'a été modifié.

Méthode : les trois annexes officielles ont été téléchargées et lues en entier, pas seulement résumées. Les sites du BO et d'Éduscol refusent les robots (réponses 403 ou Cloudflare), sauf pour les liens de téléchargement de documents. Les textes viennent donc :
- des PDF d'annexes servis par Éduscol (`eduscol.education.fr/document/...`) ;
- des copies du SNES de l'annexe publiée au BO (`svt_spe_annexe_1eg_bo.pdf`, `nsi_spe_annexe_1eg_bo.pdf`), identiques aux PDF d'Éduscol pour la NSI.

## Statut des textes à la rentrée 2026

- Les trois programmes datent des arrêtés du 17-1-2019, publiés au BO spécial n° 1 du 22 janvier 2019 et entrés en vigueur à la rentrée 2019. En sciences de l'ingénieur, l'arrêté porte le NOR MENE1901640A.
- Aucune révision de ces trois spécialités n'a été trouvée pour 2025-2026 :
  - en 2026, le seul programme de spécialité de première republié au BO est celui de mathématiques (BO n° 14 du 2 avril 2026) ;
  - la saisine du CSP du 20 juillet 2026 porte sur la SNT de seconde.
- Le BO spécial n° 4 du 17 septembre 2026 contient une note de service (NOR en « N »), pas un arrêté de programme. Je n'ai pas pu lire son contenu (403).
- Les catalogues disent qu'une spécialité abandonnée en fin de première est évaluée en contrôle continu. C'est exact : depuis la session 2022 (arrêté du 27 juillet 2021, BO n° 30 du 29 juillet 2021), elle compte pour un coefficient 8, sur la moyenne des moyennes trimestrielles ou semestrielles.
- Non vérifiable par moi : les dates de mise à jour des pages Éduscol citées dans les champs « programme » (« février 2026 » pour la NSI, « mars 2026 » pour les SI, consultation du 5/12 pour la SVT). Éduscol renvoie une erreur 403. Ce n'est pas une erreur constatée, mais il faudra les vérifier à la main avant de publier.

---

## SVT : conforme (deux retouches mineures)

Le texte de référence est l'annexe publiée au BO (copie du SNES `svt_spe_annexe_1eg_bo.pdf`). Il faut éviter de confondre avec le projet du CSP (`1e_svt_specialite_voie_generale_1023812.pdf`), qui n'a pas la partie sur la résistance aux antibiotiques. Le catalogue suit bien le texte final.

### 1. Oublis
Les 16 chapitres couvrent toutes les sous-parties de l'annexe :
- divisions cellulaires des eucaryotes ;
- réplication ;
- mutations ;
- histoire humaine ;
- expression du patrimoine génétique ;
- enzymes ;
- structure du globe ;
- mobilité, divergence, convergence ;
- écosystèmes ;
- services écosystémiques ;
- mutations et santé ;
- patrimoine génétique et santé ;
- cancérisation ;
- résistance aux antibiotiques ;
- immunité innée et immunité adaptative ;
- utilisation de l'immunité adaptative.

Toutes les notions fondamentales sont présentes, par exemple :
- PCR, Meselson et Stahl, trios ;
- PREM, zones d'ombre, ECORS, schiste bleu et éclogite ;
- thérapie génique, cohortes et cas-témoins ;
- CMH évoqué, tolérance au soi, VIH ;
- adjuvant, couverture vaccinale, anticorps monoclonaux.

Aucun oubli bloquant.

À noter : `mutations-patrimoine-genetique-sante` regroupe deux sous-parties distinctes de l'annexe, « Mutations et santé » et « Patrimoine génétique et santé ». C'est acceptable.

### 2. Hors programme
- **`expression-patrimoine-genetique`** : l'annexe met hors programme les processus de maturation des ARN (« les processus de maturation des ARN […] sont hors programme »). Le pré-ARNm et la « maturation éventuelle » restent cités.
  - Dans `reference`, remplacer la ligne « L'ARN obtenu (pré-ARNm) subit une maturation (épissage), puis l'ARN messager (ARNm) est exporté dans le cytoplasme. » par « L'ARN obtenu (pré-ARNm) subit éventuellement une maturation, puis l'ARN messager (ARNm) est exporté dans le cytoplasme. »
  - Remplacer la ligne « Hors programme : catégories d'ARN, mécanismes moléculaires de la transcription et de la traduction (ARNt, ARNr). » par « Hors programme : catégories d'ARN, processus de maturation des ARN, mécanismes moléculaires de la transcription et de la traduction (ARNt, ARNr). »
  - Ce point est facultatif : retirer le mot-clé `maturation` de `motsCles`.
- **`divisions-cellulaires-et-replication`** : les étapes « prophase, métaphase, anaphase, télophase » ne sont pas des notions fondamentales du programme (« le fuseau mitotique est évoqué mais une étude exhaustive n'est pas attendue »). Elles peuvent rester comme simple vocabulaire. Si on veut s'en tenir au texte, réécrire « Étapes : prophase, métaphase, anaphase, télophase. » en « (Le nom des étapes de la mitose n'est pas exigible.) »

### 3. Erreurs de référence
- Champ `programme` : arrêté du 17-1-2019, JO du 20-1-2019, BO spécial n° 1 du 22-1-2019, 4 h, rentrée 2019. Tout est exact.
- **`mutations-patrimoine-genetique-sante`** : la référence contient encore une réserve de rédaction, « (ordre de grandeur courant, à vérifier) ». Remplacer la phrase « En France, environ 1 personne sur 30 serait porteuse saine (ordre de grandeur courant, à vérifier). » par « En France, environ 2 millions de personnes sont porteuses saines (Vaincre la Mucoviscidose), soit environ 1 personne sur 30 à 35. »
- Les autres chiffres contrôlés sont exacts :
  - Human Genome Project : 2001 et 2003, séquence complète en 2022 ;
  - génome de Néandertal en 2010, Nobel de Pääbo en 2022 ;
  - 1,27 million de décès liés à l'antibiorésistance en 2019 (The Lancet, 2022) ;
  - 11 vaccins obligatoires depuis 2018 ;
  - campagne HPV en 5e depuis 2023 ;
  - environ 430 000 nouveaux cancers en 2023.

### 4. Verdict
**Conforme.** Trois remplacements de texte sont à faire, dans deux chapitres (dont un facultatif).

---

## NSI : conforme (une correction)

Le texte de référence est l'annexe de NSI de première (Éduscol `document/30007`, identique à la copie du BO du SNES).

### 1. Oublis
Les huit rubriques sont couvertes :
- histoire ;
- types de base ;
- types construits ;
- tables ;
- IHM sur le Web ;
- architectures, systèmes d'exploitation et réseaux ;
- langages et programmation ;
- algorithmique.

On y trouve aussi chacun de ces contenus :
- complément à 2 ;
- 0.1, 0.25, 1/3 ;
- xor et addition binaire ;
- ASCII, ISO-8859-1, Unicode ;
- tableaux de tableaux, EXIF ;
- doublons et domaine de valeurs ;
- GET et POST, chiffrement ;
- bit alterné ;
- droits ;
- monoprocesseur et multiprocesseur ;
- invariant et variant ;
- kNN ;
- glouton.

Aucun oubli.

### 2. Hors programme
- **`p-uplets-et-tableaux`** : l'annexe précise que « l'aspect dynamique des tableaux de Python n'est pas évoqué ». Le catalogue l'utilise pourtant.
  - Dans `motsCles`, remplacer `append` par `len`, qui est déjà présent ailleurs. Le plus simple est de retirer `append` sans le remplacer.
  - Dans `reference`, remplacer « t[1] = 8 modifie l'élément ; t.append(20) ajoute à la fin. » par « t[1] = 8 modifie l'élément. (L'ajout d'éléments, aspect dynamique des listes Python, n'est pas au programme de première.) »
- Approfondissements tolérables mais non exigibles. On peut les garder, ou ajouter « (non exigible) » à la fin de la notion :
  - `p-uplets-et-tableaux`, notion « Distinguer types mutables et non mutables » : le programme ne parle pas de mutabilité, seulement de p-uplets non modifiables.
  - `k-plus-proches-voisins`, notions « Repérer le problème des échelles différentes entre caractéristiques » et « Évaluer une prédiction sur des données de test » : le programme demande seulement d'écrire l'algorithme de prédiction.

### 3. Erreurs de référence
Champ `programme` exact :
- arrêté du 17-1-2019, BO spécial n° 1 ;
- 4 h ;
- huit rubriques, dont une transversale ;
- au moins un quart de l'horaire consacré aux projets ;
- Python 3 ;
- saisine du CSP de juillet 2026 limitée à la SNT ;
- évaluation en contrôle continu en cas d'abandon.

Les repères historiques (1936, 1948, 1969) reprennent l'annexe. Aucune erreur.

### 4. Verdict
**Conforme.** Une correction est à faire (`append` dans `p-uplets-et-tableaux`), plus deux mentions facultatives « non exigible ».

---

## Sciences de l'ingénieur : conforme (deux ajouts mineurs)

Le texte de référence est l'annexe commune à la première et à la terminale (Éduscol `document/22492`). Le catalogue retient bien les contenus marqués « 1e ». J'ai vérifié chacun d'eux dans les tableaux Innover, Analyser, Modéliser et résoudre, Expérimenter et simuler, Communiquer.

### 1. Oublis
Tous les contenus « 1e » sont présents :
- histoire des innovations, méthodes agiles, créativité, scénarios d'usage, ergonomie, design d'interface ;
- ingénierie système (SysML) ;
- effort et flux, rendements, puissance instantanée et moyenne ;
- sources et interrupteur parfaits, modèles de composants ;
- comportement séquentiel et diagramme d'états ;
- circuit électrique et lois de Kirchhoff ;
- schéma cinématique, graphe, liaisons, torseurs ;
- champ des vitesses, chaîne ouverte et fermeture géométrique ;
- signaux, protocoles, trames, débits, capteurs ;
- mesures, erreurs, écart type, incertitude ;
- rendre compte et collaborer.

Il manque deux contenus « 1e » du tableau Communiquer :
- **`innover-et-mener-un-projet`** : le contenu « Développer des tutoriels, établir une communication à distance : montage audio/vidéo » (1e) n'apparaît pas.
  - Dans `reference`, après la phrase « … rechercher et organiser l'information, travailler en collaboration sur des espaces partagés, adapter sa communication au public. », ajouter « Développer des tutoriels et communiquer à distance (montage audio ou vidéo). »
  - Facultatif : ajouter `tutoriel` à `motsCles`.
- Même chapitre : le contenu « Collecter et extraire des données (ENT, moteurs de recherche, base de données, dossiers techniques) » n'est couvert qu'implicitement. Dans la notion « Rendre compte de résultats et collaborer avec des outils partagés », on peut écrire « Rechercher l'information (dossier technique, moteurs de recherche, ENT), rendre compte de résultats et collaborer avec des outils partagés ».

### 2. Hors programme
- **`echanges-information-et-reseaux`** : la conversion analogique-numérique (échantillonnage, résolution sur n bits) relève plutôt de « Capteurs, composants d'une chaîne d'acquisition / Paramétrage d'une chaîne d'acquisition », qui est noté « Tale ». Elle reste défendable au titre de « Natures et caractéristiques des signaux, des données » (1e).
  - Dans `reference`, après la phrase sur la résolution (« … la résolution est d'environ 4,9 mV. »), ajouter « Le paramétrage d'une chaîne d'acquisition est approfondi en terminale. »
- **`comportement-sequentiel-et-algorithmes`** : la notion « Lire un programme simple en Python » est tolérable, puisque Python est le langage proposé. Écrire un programme exécutable est en revanche noté « Tale », ce que la référence dit déjà correctement. Rien à changer.
- Les contenus « Tale » cités dans les références sont tous explicitement signalés comme tels : PFS, loi de Coulomb, PFD, réversibilité et stockage approfondis, client/serveur, modulation, protocole proposé par l'élève. C'est correct.

### 3. Erreurs de référence
Champ `programme` exact :
- arrêté du 17-1-2019, BO spécial n° 1 ;
- 4 h en première ;
- projet de 12 h en première et de 48 h en terminale ;
- 2 h de sciences physiques en terminale ;
- évaluation en contrôle continu en cas d'abandon.

La référence au BO spécial n° 8 de 2019 pour la partie sciences physiques est exacte (arrêté du 19-7-2019, NOR MENE1921269A, BO spécial n° 8 du 25 juillet 2019, entrée en vigueur à la rentrée 2020). On peut préciser la date : dans le champ `programme`, remplacer « (programme publié au BO spécial n° 8 de 2019) » par « (programme publié au BO spécial n° 8 du 25 juillet 2019, en vigueur depuis la rentrée 2020) ».

### 4. Verdict
**Conforme.** Deux ajouts sont à faire dans `innover-et-mener-un-projet`, plus une précision dans `echanges-information-et-reseaux`.

---

## Sources

Textes des programmes :
- SVT, annexe publiée au BO (copie du SNES) : https://www.snes.edu/wp-content/uploads/svt_spe_annexe_1eg_bo.pdf
- SVT, projet d'arrêté (avec annexe) : https://www.snes.edu/wp-content/uploads/arrete_svt_spe_1eg_ensemble.pdf
- SVT, projet du CSP (sans la partie antibiotiques, à ne pas suivre) : https://www.snes.edu/wp-content/uploads/1e_svt_specialite_voie_generale_1023812.pdf
- NSI, annexe : https://eduscol.education.fr/document/30007/download et https://www.snes.edu/wp-content/uploads/nsi_spe_annexe_1eg_bo.pdf
- SI, annexe première et terminale : https://eduscol.education.fr/document/22492/download
- SI, arrêté du 17-1-2019 : https://www.education.gouv.fr/bo/19/Special1/MENE1901640A.htm
- SI, partie sciences physiques de terminale : https://www.education.gouv.fr/bo/19/Special8/MENE1921269A.htm

Évaluation et révisions :
- Spécialité abandonnée en fin de première, coefficient 8 : https://www.education.gouv.fr/bo/21/Hebdo30/MENE2121270N.htm
- Saisine du CSP sur la SNT (2026) : https://www.education.gouv.fr/le-conseil-superieur-des-programmes/revision-du-programme-de-sciences-numeriques-et-technologie-snt-de-seconde-505738
- Programme de mathématiques de première (BO n° 14 du 2 avril 2026, seul programme de spécialité de première republié) : https://www.education.gouv.fr/bo/2026/Hebdo14/MENE2602917A

Chiffre de la mucoviscidose :
- https://www.frm.org/fr/maladies/recherches-maladies-rares/mucoviscidose/faq-mucoviscidose
- https://www.vaincrelamuco.org/sites/default/files/20190919_dossier_de_presse_vlm.pdf

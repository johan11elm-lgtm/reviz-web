# Vérification des catalogues de terminale : histoire, géographie, HGGSP, SES

Vérifié le 08/12/2026. Fichiers relus sans modification : `catalogues/terminale/histoire.json`, `geographie.json`, `hggsp.json`, `ses.json`.

## Sources : lu en entier / recoupé

- **Lu en entier :** la note de service SES du 11-9-2026 (NOR MENE2622656N, BO spécial n° 4 du 17-9-2026), texte complet et annexe I. Je l'ai lue dans le vadémécum SES de l'académie de Bordeaux (octobre 2026), qui reproduit la note in extenso. J'ai aussi lu les horaires et les études de cas du programme de géographie de terminale (fiches de l'académie de Grenoble et document Eduscol 23476), ainsi que les horaires des thèmes d'histoire (académie de Grenoble).
- **Recoupé seulement** (education.gouv.fr et eduscol répondent 403) :
  - la note HGGSP du 11-9-2026 (NOR MENE2622655N), par Digischool, l'académie de Bordeaux et des extraits du SNES ;
  - l'application de l'EMC 2024 en terminale à la rentrée 2026, par Eduscol (extrait), Digischool et l'article 3 de l'arrêté cité ;
  - les points de passage et d'ouverture (PPO) d'histoire, par Eduscol (extrait) et l'académie de Grenoble.
- **Calendrier des programmes :** les nouveaux programmes de lycée publiés en 2026 (BO du 2 avril 2026, maths ; arrêté de juillet 2026, langues) s'appliquent en seconde et en première en 2026-2027, puis en terminale en 2027-2028. Je n'ai trouvé aucun arrêté nouveau pour l'histoire-géographie, l'HGGSP ou les SES de lycée. En 2026-2027, la terminale reste donc sur les programmes de 2019 (BO spécial n° 8 du 25-7-2019). Ce que disent les catalogues est juste.

## Tableau des verdicts

| Matière | Programme et épreuve | Couverture | Faits | Verdict |
|---|---|---|---|---|
| Histoire (+ EMC) | Bon (2019 ; EMC 2024 en terminale en 2026) | Complète : 11 chapitres + 2 EMC, horaires exacts | 3 erreurs, 5 « à vérifier » | **À corriger** (mineur) |
| Géographie | Bon | Complète : 9 questions + thème conclusif, études de cas exactes | 0 erreur franche, 16 « à vérifier » | **À corriger** (« à vérifier » à trancher) |
| HGGSP | Bon : note du 11-9-2026, thèmes 2, 4, 5, 6 en 2027, exclusion des thèmes 1 et 3 exacte | Complète | 2 erreurs, 15 « à vérifier » | **À corriger** |
| SES | Bon : note lue en entier, 3 questionnements exclus exacts (crises financières, École, justice sociale) | Complète : 12 questionnements + méthodes | 1 imprécision, 22 « à vérifier » | **À corriger** |

---

## Histoire (histoire.json)

**Programme et épreuve.** Conforme : 4 thèmes de 13-15 h, 13-15 h, 10-12 h et 8-10 h ; PPO exacts ; HG en contrôle continu, coefficient 6. Il manque l'évaluation de l'EMC.
- Champ `programme`, ajouter à la fin : « L'EMC est évalué à part en contrôle continu (coefficient 2 sur le cycle terminal, 1 en première et 1 en terminale). »

**Erreurs**

1. `equilibres-mondiaux-1970-1991`, `reference` : « République islamique (référendum d'avril 1979) » → « République islamique (référendum des 30-31 mars 1979, proclamation le 1er avril 1979) ».
2. `emc-deliberation-institutions`, `reference` : « mixte (municipales dans les communes de 1 000 habitants et plus) » → « mixte (municipales : scrutin de liste à deux tours avec prime majoritaire, étendu à toutes les communes par la loi du 21 mai 2025, appliqué aux municipales de mars 2026) ».
3. `rapports-puissance-depuis-1990`, `reference` : « nouveau retrait annoncé en janvier 2025 : à vérifier pour la date d'effet) » → « nouveau retrait annoncé le 20 janvier 2025, effectif le 27 janvier 2026) ».

**« À vérifier » à trancher**

- `construction-europeenne-depuis-1990` : supprimer « (à vérifier) » après « 1er janvier 2026 ». La Bulgarie est bien entrée dans la zone euro le 1er janvier 2026 (21 membres).
- `republique-francaise-depuis-1990` : « En 2024, environ 36 % de femmes à l'Assemblée nationale (à vérifier). » → « Aux législatives de juillet 2024, 208 femmes élues, soit environ 36 % des députés. »
- `emc-principes-espaces-debat` : supprimer « (à vérifier) » après « (participation d'environ 66,7 %) ». Les chiffres sont exacts : 52,5 % d'abstention en 2022, 66,7 % de participation en 2024.
- `emc-deliberation-institutions` : « interdiction de la vente de voitures thermiques neuves en 2035 (en cours de révision : à vérifier) » → « objectif de fin des ventes de voitures thermiques neuves en 2035, que la Commission a proposé d'assouplir fin 2025 (révision en discussion) ».

---

## Géographie (geographie.json)

**Programme.** Conforme : 13-15 h, 13-15 h, 12-14 h et 6-8 h ; questions, études de cas et notions conformes au BO. Rien d'oublié, rien de hors programme.

**« À vérifier » à trancher** (champ `reference`)

- `mers-oceans-vecteurs-mondialisation` : « (environ 49 millions d'EVP en 2023) » → « (environ 49 millions d'EVP en 2023, plus de 51 millions en 2024) ». Supprimer « (chiffres à vérifier pour l'année la plus récente) ».
- `mers-oceans-appropriation-protection` :
  - « environ un tiers des stocks surexploités selon la FAO, à vérifier » → « plus d'un tiers des stocks surexploités (37,7 % en 2021, FAO, rapport 2024) ».
  - « entrée en vigueur en janvier 2026 après 60 ratifications : à vérifier » → « entré en vigueur le 17 janvier 2026 après la 60e ratification (septembre 2025) ».
- `france-puissance-maritime` :
  - « environ 70 à 80 millions de tonnes par an, à vérifier » → « entre 70 et 80 millions de tonnes par an selon les années ».
  - « troisième armateur mondial de porte-conteneurs, à vérifier » → « troisième armateur mondial de porte-conteneurs, derrière MSC et Maersk ».
- `territoires-inegalement-integres` :
  - « (New York et Londres en tête, Singapour, Hong Kong, Shanghai, à vérifier pour l'édition récente) » → « (New York et Londres en tête, suivies de places asiatiques comme Hong Kong, Singapour et Shanghai ; l'ordre varie selon les éditions) ».
  - « admis en octobre 2025, à vérifier » → « admis le 26 octobre 2025 ».
- `cooperations-tensions-regulations` :
  - « ratification en débat (à vérifier) » → « signature et ratification contestées, notamment par la France ».
  - « (« Liberation Day », 2 avril 2025 ; niveaux et accords bilatéraux à vérifier) » → « (« Liberation Day », 2 avril 2025 : droit plancher de 10 %, taux plus élevés pour la Chine ; accord UE-États-Unis de juillet 2025 fixant 15 % sur la plupart des produits européens) ».
- `france-rayonnement-attractivite` :
  - « OIF (88 États et gouvernements membres ou observateurs, à vérifier) » → « OIF (près de 90 États et gouvernements membres ou observateurs ; départ du Mali, du Burkina Faso et du Niger en 2025) ».
  - « (environ 100 millions en 2023 selon les chiffres officiels, à vérifier) » → « (environ 100 millions par an en 2023 et 2024 selon les chiffres officiels) ».
- `ue-competitivite-cohesion` : « environ 392 milliards d'euros (à vérifier) » → « environ 392 milliards d'euros ».
- `ue-espace-ouvert` :
  - « depuis le 1er janvier 2025 ; à vérifier) » → « depuis le 1er janvier 2025) ».
  - « application prévue en 2026 (à vérifier) » → « applicable à partir de juin 2026 ».
  - « plan de réarmement européen (2025, à vérifier) » → « plan ReArm Europe / Readiness 2030 (mars 2025, jusqu'à 800 milliards d'euros mobilisables) ».
- `france-territoires-transfrontaliers` : « plus de 450 000 travailleurs frontaliers (estimation Insee, à vérifier) » → « environ 450 000 à 500 000 travailleurs frontaliers (ordre de grandeur Insee) ».

---

## HGGSP (hggsp.json)

**Programme et épreuve.** Conformes : NOR MENE1921254A, 6 thèmes, découpage introduction / axes / objet de travail conclusif. La note du 11-9-2026 est exacte : 4 h, coefficient 16, dissertation au choix entre deux sujets et étude critique sur un troisième thème. Les thèmes évaluables en 2027 sont les thèmes 2, 4, 5 et 6, ceux de 2028 les thèmes 1, 2, 3 et 5. Il manque deux règles de l'épreuve.
- `methodes-epreuve-hggsp`, `reference`, ajouter après « …ne peut avoir la moyenne. » : « Un candidat qui ne traite qu'un exercice ne peut pas dépasser 10/20. Une production graphique (croquis, schéma) peut valoriser la copie sans être exigée. »

**Erreurs**

1. `patrimoine-usages-preservation`, `reference` : « inspection des monuments historiques, 1830, Prosper Mérimée » → « inspection générale des monuments historiques créée en 1830 (Ludovic Vitet, puis Prosper Mérimée à partir de 1834) ».
2. `nouveaux-espaces-conquete`, `reference` : « du partage des ressources marines (Montego Bay) à la gestion de la biodiversité (BBNJ) » → « rivalités et coopérations dans le partage, l'exploitation et la préservation des ressources des mers et des océans (Montego Bay ; traité BBNJ comme actualisation) ». Le traité BBNJ (2023) est postérieur au BO de 2019 et n'en est pas un jalon. Le thème est exclu en 2027, donc l'enjeu est faible.

**« À vérifier » à trancher**

- `nouveaux-espaces-conquete` :
  - « (adopté en juin 2023 ; entrée en vigueur en janvier 2026 : à vérifier) » → « (adopté en juin 2023, en vigueur depuis le 17 janvier 2026) ».
  - « Fujian (2024-2025, à vérifier) » → « Fujian (mis en service en novembre 2025) ».
- `guerre-paix-formes-conflits` : « État des négociations et cessez-le-feu à vérifier au moment de la publication. » → « La situation de ces conflits évolue : ne pas affirmer d'état des négociations postérieur à 2025. »
- `moyen-orient-conflits-paix` : « cessez-le-feu d'octobre 2025 (état de la situation à vérifier) » → « cessez-le-feu à Gaza entré en vigueur le 10 octobre 2025 (plan américain), à l'application fragile ».
- `patrimoine-usages-preservation` : « plus de 1 200 biens, environ la moitié en Europe et Amérique du Nord (chiffre récent à vérifier) » → « 1 248 biens en juillet 2025, près de la moitié en Europe et Amérique du Nord ».
- `france-patrimoine` :
  - « environ 45 000 monuments historiques protégés (à vérifier) » → « environ 45 000 à 46 000 monuments historiques classés ou inscrits ».
  - « plus de 50 biens inscrits au patrimoine mondial (53 selon les dernières inscriptions connues, à vérifier) » → « plus de 50 biens inscrits au patrimoine mondial ».
  - « toits de zinc de Paris (2024, à vérifier) » → « savoir-faire des couvreurs-zingueurs et ornemanistes parisiens (décembre 2024) ».
- `environnement-exploitation-protection` :
  - « (IGN, à vérifier) » → « (IGN) ».
  - « COP30 de Belém (novembre 2025, résultats à vérifier) » → « COP30 de Belém (novembre 2025) : accord final sans feuille de route sur la sortie des énergies fossiles ».
- `etats-unis-environnement` :
  - « nouveau retrait annoncé le 20 janvier 2025 (effet un an plus tard : à vérifier) » → « nouveau retrait annoncé le 20 janvier 2025, effectif le 27 janvier 2026 ».
  - « en partie remis en cause en 2025 (à vérifier) » → « dont une grande partie des crédits d'impôt verts a été supprimée ou réduite par la loi budgétaire de juillet 2025 (« One Big Beautiful Bill Act ») ».
- `enjeu-connaissance` :
  - « (Unesco, ordre de grandeur, à vérifier) » → « (près des deux tiers des quelque 750 millions d'adultes analphabètes, Unesco) ».
  - « (rapport Open Doors, à vérifier) » → « (rapport Open Doors 2024, environ 330 000 étudiants) ».
- `cyberespace-conflictualite-cooperation` : « (2022, transposition française en cours : à vérifier) » → « (2022, transposition française engagée par le projet de loi sur la résilience des infrastructures critiques) ».

---

## SES (ses.json)

**Programme et épreuve.** Conformes : NOR MENE1921253A, 12 questionnements. La note a été lue en entier : 4 h, coefficient 16, dissertation ou épreuve composée (3,5 + 5,5 + 9 points), 2 points pour la langue, oral de 20 min avec 30 min de préparation. Les questionnements exclus sont exacts. Il manque deux règles de construction des sujets.
- `methodes-epreuve-ses`, `reference`, ajouter après « …au moins deux champs du programme. » : « Le sujet de dissertation et celui de la partie 3 portent sur des champs différents. Dans le dossier, un texte ne dépasse pas 2 500 signes. À l'oral, deux sujets au choix : une question principale sur 10 points (deux documents courts) et trois questions simples sur 10 points (6 points de notions, 4 points de savoir-faire). »

**Imprécision**

- `politiques-economiques-europe`, `reference` : « objectif de stabilité des prix (inflation proche de 2 % à moyen terme) » → « objectif de stabilité des prix (inflation de 2 % à moyen terme, cible symétrique depuis la révision de stratégie de 2021) ».

**« À vérifier » à trancher**

- `croissance-sources-defis` : « prix Nobel 2025 avec Peter Howitt et Joel Mokyr : à vérifier) » → « prix Nobel 2025 avec Peter Howitt et Joel Mokyr) ».
- `commerce-international` :
  - « (ordre de grandeur courant, à vérifier) » → « (OCDE) ».
  - « (niveaux à vérifier) » → « (droit plancher de 10 %, 15 % sur la plupart des produits européens après l'accord de juillet 2025) ».
- `lutter-contre-chomage` :
  - « taux de chômage autour de 7,5 % au troisième trimestre 2025 et taux d'emploi des 15-64 ans proche de 69 %, record historique (chiffres récents à vérifier avant publication) » → « taux de chômage autour de 7,5 % en 2025 et taux d'emploi des 15-64 ans proche de 69 %, au plus haut depuis que l'Insee le mesure ».
  - « plus de 850 000 contrats en 2023, à vérifier » → « environ 850 000 contrats commencés en 2023, Dares ».
  - BCE (`politiques-economiques-europe`) : « (niveau actuel à vérifier) » → « (taux de la facilité de dépôt ramené à 2 % en juin 2025) ».
- `politiques-economiques-europe` : « (Insee, à vérifier) » → « (Insee) ».
- `structure-societe-francaise` :
  - « (Insee, enquête Emploi, à vérifier pour l'année récente) » → « (Insee, enquête Emploi, valeurs arrondies) ».
  - « écart de salaire d'environ 14 % en équivalent temps plein dans le privé selon l'Insee, à vérifier » → « écart de salaire d'environ 14 % en équivalent temps plein dans le privé (Insee, 2023) ».
- `ecole-destins-individuels` : « plus de 80 % aujourd'hui (proportion de bacheliers dans une génération, DEPP ; valeur récente à vérifier) » → « près de 80 % aujourd'hui (proportion de bacheliers dans une génération, DEPP) ».
- `mobilite-sociale` :
  - « dernière exploitation diffusée par l'Insee à partir de l'enquête Emploi, à vérifier » → « dernière édition exploitée : 2014-2015 ».
  - « environ 65 % des hommes et 71 % des femmes sont dans une autre catégorie que leur père (à vérifier) » → « environ deux tiers des 35-59 ans appartiennent à une autre catégorie socioprofessionnelle que leur père ».
- `mutations-travail-emploi` :
  - « (ordres de grandeur Insee/Dares, à vérifier) » → « (ordres de grandeur Insee/Dares) ».
  - « environ un salarié sur quatre au moins occasionnellement depuis 2021-2022, à vérifier » → « environ un salarié sur cinq au moins occasionnellement (Dares, 2023) ».
- `engagement-politique` :
  - « selon les estimations courantes, à vérifier » → « ordre de grandeur couramment cité ».
  - « taux de syndicalisation d'environ 10 % en France, Dares, à vérifier » → « taux de syndicalisation de 10,3 % en 2019, Dares ».
- `inegalites-justice-sociale` :
  - « (autour de 3,4 en France, Insee, à vérifier) » → « (environ 3,4 à 3,5 en France, Insee) ».
  - « environ 0,29-0,30 pour le niveau de vie en France, à vérifier » → « environ 0,29-0,30 pour le niveau de vie en France, Insee ».
  - « (les 10 % les plus dotés détiennent près de la moitié du patrimoine brut, Insee, à vérifier) » → « (les 10 % les plus dotés détiennent près de la moitié du patrimoine brut, Insee, 2021) ».
  - « prélèvements obligatoires d'environ 43 % du PIB en France (à vérifier) » → « prélèvements obligatoires d'environ 43 % du PIB en France (42,8 % en 2024, Insee) ».
- `action-publique-environnement` : « prix de la tonne de CO2 autour de 60 à 90 euros ces dernières années, à vérifier ; second marché ETS2 pour le bâtiment et le transport prévu en 2027, report en débat, à vérifier » → « prix de la tonne de CO2 entre 60 et 100 euros depuis 2022 ; second marché ETS2 pour le bâtiment et le transport, d'abord prévu en 2027, reporté à 2028 par l'accord européen de novembre 2025 ».

---

## Points tranchés de mémoire, sans source lue pendant cette vérification

Les dates suivantes sont sûres à mon avis, mais je ne les ai pas relues à la source. À contrôler en priorité si Johan veut un niveau de preuve maximal :
- retrait américain de l'accord de Paris effectif le 27/01/2026 ;
- entrée en vigueur du traité BBNJ le 17/01/2026 ;
- loi municipale du 21/05/2025 ;
- mise en service du Fujian en novembre 2025 ;
- report de l'ETS2 à 2028 ;
- 1 248 biens Unesco ;
- 208 députées en 2024 ;
- taux de dépôt de la BCE à 2 %.

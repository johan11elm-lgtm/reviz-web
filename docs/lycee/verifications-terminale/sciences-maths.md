# Vérification des catalogues de Terminale : maths et sciences

Fait le 8 décembre 2026. Fichiers vérifiés dans `docs/lycee/catalogues/terminale/` : `maths.json`, `maths-complementaires.json`, `maths-expertes.json`, `physique-chimie.json`, `enseignement-scientifique.json`, plus `NOTES-maths.md`. Aucun de ces fichiers n'a été modifié.

## Verdicts

| Catalogue | Programme suivi | Verdict |
|---|---|---|
| maths.json (spécialité) | 2019 (BO spécial n° 8 du 25-7-2019), bon pour 2026-2027 | Conforme (une précision de calendrier facultative) |
| maths-complementaires.json | 2019, bon | Conforme (un point à vérifier : variance d'une loi à densité) |
| maths-expertes.json | 2019, bon (aucun nouveau programme publié) | Conforme |
| physique-chimie.json | 2019, bon | À corriger (champ `programme` : ECE 2027 et calendrier) |
| enseignement-scientifique.json | version modifiée de 2023 (BO n° 25 du 22-6-2023), bonne | À corriger (date et NOR d'une note, une notion) |

Aucune erreur trouvée dans les formules, les valeurs numériques ni les exemples chiffrés des cinq catalogues. Je les ai tous recalculés : seuils, projeté orthogonal, loi binomiale, Bayes, congruences, Bézout, moindres carrés, Malthus (1,02ⁿ ⩾ 2 donne bien n = 36), tep, pH, etc.

## Sources

**Lues en entier**
- BO spécial n° 4 du 17-9-2026 (PDF complet), en particulier :
  - la note de maths, NOR MENE2622642N ;
  - la note de physique-chimie, NOR MENE2622644N.
- Annexe III du BO spécial n° 2 du 25-8-2026 : calendrier des écrits du bac général 2027.
- Annexe du programme d'enseignement scientifique de Terminale, BO n° 25 du 22-6-2023.

**Recoupées sans lecture du texte**
- Note sur les ECE de 2027, BO n° 46 du 3-12-2026, NOR MENE2626306N : titre et extraits de recherche seulement, les pages du BO répondent 403.
- Note sur les évaluations ponctuelles d'enseignement scientifique (BO n° 3 du 15-1-2026) : titre, NOR et date seulement.
- Programmes de 2019 de spécialité maths, maths complémentaires et maths expertes, et de spécialité physique-chimie : ils n'ont pas pu être téléchargés (403). Je les ai vérifiés de mémoire et par recoupement. Je me suis aussi appuyé sur la lecture intégrale faite pour `NOTES-maths.md`.

## Maths (spécialité, complémentaires, expertes) : confirmation de NOTES-maths.md

Les points de NOTES-maths.md sur l'épreuve sont confirmés mot pour mot par la note MENE2622642N :
- 4 h, quatre exercices indépendants notés chacun sur 4 à 8 points ;
- maîtrise de la langue : 2 points sur 20, avec une grille annexée ;
- les notions « du programme de la classe de première en vigueur » peuvent être mobilisées ;
- aucune partie du programme n'est exclue ;
- oral de contrôle : 20 min de préparation et 20 min d'entretien, sur au moins deux questions.

La note de maths n'a effectivement **aucune clause d'entrée en vigueur**. La note de physique-chimie, publiée le même jour, en a une : « à compter de la session 2027 ». L'incertitude signalée dans NOTES-maths.md est donc réelle, mais la lecture « juin 2027 » reste la seule plausible.

Choix du programme : il est bon. Les trois catalogues suivent 2019, et les programmes du BO n° 14 de 2026 n'entrent en vigueur qu'à la rentrée 2027.

### maths.json

Aucune notion manquante ni hors programme repérée. Les démonstrations citées correspondent à la liste du programme de 2019. Une seule correction, facultative : **champ `programme`, préciser la date de l'écrit**.
- Après « Évalué à l'épreuve écrite de spécialité (4 h, juin 2027) »
- ajouter : « , le mercredi 16 ou le jeudi 17 juin 2027 de 8 h à 12 h selon la combinaison de spécialités (BO spécial n° 2 du 25-8-2026, annexe III) ».

### maths-complementaires.json

- **`loi-geometrique-et-lois-a-densite`, champ `reference` (à vérifier).** La phrase « variance : V(X) = ∫ (t − E(X))² f(t) dt » et la mention « V(X) = (b − a)²/12 » pour la loi uniforme vont probablement au-delà du programme de 2019. À ma connaissance, il ne demande que l'espérance pour les lois à densité, mais je n'ai pas pu relire l'annexe. Si la relecture le confirme :
  - retirer « ; variance : V(X) = ∫ (t − E(X))² f(t) dt » ;
  - retirer « ; V(X) = (b − a)²/12 ».
- Rien d'autre à signaler. Le thème « Répartition des richesses » (Lorenz, Gini) et le thème « Temps d'attente » (loi géométrique, loi exponentielle) sont bien couverts.

### maths-expertes.json

Conforme. Les trois parties (complexes, arithmétique, graphes et matrices avec chaînes de Markov) sont complètes. Tous les exemples sont justes : (3 + i)/(1 − i) = 1 + 2i, 2²⁰²⁶ ≡ 2 [7], 3¹⁰⁰ ≡ 4 [7], solutions de 5x + 3y = 1, factorisation du polynôme de degré 3, distribution invariante (2/3 ; 1/3).

## Physique-chimie

Le programme est le bon : 2019, toujours en vigueur. La note MENE2622644N confirme :
- écrit de 3 h 30 en trois exercices indépendants ;
- maîtrise de la langue sur 2 points sur 20 ;
- ECE d'une heure ;
- note finale = 0,8 × écrit + 0,2 × ECE ;
- entrée en vigueur à la session 2027.

Elle abroge la note du 11-2-2020 modifiée (NOR MENE2001798N). Aucune partie n'est exclue. Les 17 chapitres couvrent les quatre parties du programme et la partie « mesure et incertitudes ». Aucun oubli ni hors programme repéré, et aucune erreur dans les formules : Doppler, Kepler, Frenet, RC, loi de Newton thermique, Bernoulli, Ka, Qr, etc.

Corrections, toutes dans le champ `programme` :

1. **Notions de Première.**
   - Avant : « les notions de première non approfondies en terminale doivent être connues mais ne peuvent pas être le ressort essentiel d'un sujet »
   - Après : « les notions de première non approfondies en terminale doivent être connues et mobilisables mais ne peuvent pas constituer un ressort essentiel du sujet »
   - C'est la formulation de la note, et « mobilisables » change le sens.
2. **Texte abrogé.** Après « NOR MENE2622644N, à compter de la session 2027) », ajouter : « , qui abroge et remplace la note de service du 11-2-2020 modifiée (NOR MENE2001798N) ».
3. **Banque des ECE.**
   - Avant : « (la banque 2026 a été ouverte le 17 mars 2026, celle de 2027 n'est pas encore publiée) »
   - Après : « (organisation de la session 2027 fixée par la note « Évaluation des épreuves expérimentales de physique-chimie et des sciences de la vie et de la Terre – Session 2027 », BO n° 46 du 3-12-2026, NOR MENE2626306N ; le candidat tire au sort sa situation parmi au moins deux situations à dominante physique et deux à dominante chimie) »
   - La note sur les ECE de 2027 n'a été recoupée que par son titre et des extraits. Les dates d'ouverture de la banque sont à relire dans le texte.
4. **Jour de l'écrit.**
   - Avant : « écrits de spécialité les 16, 17 et 18 juin 2027 au matin (jour de la physique-chimie non relevé) »
   - Après : « écrits de spécialité les 16, 17 et 18 juin 2027 ; physique-chimie le mercredi 16 ou le jeudi 17 juin 2027, de 8 h à 11 h 30, selon la combinaison de spécialités (annexe III du BO spécial n° 2) »

## Enseignement scientifique

Le programme est le bon : la version modifiée de 2023 (arrêté du 30-5-2023, BO n° 25 du 22-6-2023). Le découpage en 11 chapitres suit exactement les sous-parties 1.1 à 3.5 de l'annexe, que j'ai lue en entier. Les savoirs cités dans les références correspondent au texte :
- 4,6 Ga, N₂ / CO₂ / H₂O, 78 % et 21 % ;
- bactéries photosynthétiques datées d'au moins 3,5 Ga, oxygénation il y a 2,4 Ga ;
- réchauffement d'environ +1 °C, projection de +1,5 à 5 °C ;
- consommation d'énergie doublée en 40 ans ;
- « Une seule santé » ;
- environ 10 milliards d'humains en 2050 ;
- IA née en 1956, approche symbolique de la fin des années 50.

La date d'application « rentrée 2024 » n'est pas revérifiée. C'est sans effet : la version de 2023 est de toute façon celle de 2026-2027.

Corrections :

1. **Champ `programme`, note sur les évaluations ponctuelles.**
   - Avant : « une note de service du 15-1-2026 (BO n° 3) redéfinit les évaluations ponctuelles d'enseignement scientifique à compter de la session 2026 (non lue, résumé de l'académie de Besançon) »
   - Après : « la note de service du 23-12-2025 (NOR MENE2534911N, BO n° 3 du 15-1-2026), qui abroge celle du 3-1-2023, ajuste à compter de la session 2026 les évaluations ponctuelles d'enseignement scientifique, passées par les candidats qui n'ont pas de moyennes de contrôle continu (texte non lu en entier) »
   - La date du 15-1-2026 est celle du BO, pas celle de la note. La précision sur les candidats concernés vient de la note de 2023 qu'elle remplace.
2. **Champ `programme`, différences 2019 → 2023.**
   - Avant : « les différences entre les versions 2019 et 2023 n'ont pas été relevées »
   - Après : « différences visibles dans la version de 2023 : approche « Une seule santé » (3.1), nouvelle définition de l'IA et paragraphe sur sa naissance en 1956 (3.5), titre 3.5 « De la machine de Turing à l'intelligence artificielle » ; relevé non exhaustif »
3. **`biodiversite-evolution`, champ `reference`.** Le programme parle d'estimer un effectif, pas seulement une proportion.
   - Avant : « Intervalle de confiance : à partir d'un seul échantillon, on estime une proportion avec une formule fournie »
   - Après : « Intervalle de confiance : à partir d'un seul échantillon, on estime une proportion, puis l'effectif d'une population, avec une formule fournie »

Rien d'autre à signaler : pas d'oubli, pas de hors programme, et les calculs sont justes (CMR N = 300, 1 tep ≈ 4,19 × 10¹⁰ J, Bayes ≈ 17 %, rendement 0,38, doublement en 36 ans).

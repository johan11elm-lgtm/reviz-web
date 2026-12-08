# Terminale générale : contrôle des catalogues SVT, NSI et sciences de l'ingénieur

Contrôle du 08/12/2026, fait sur `docs/lycee/catalogues/terminale/svt.json`, `nsi.json` et `sciences-de-l-ingenieur.json` (arbre `lycee-essai`). Aucun fichier du dépôt n'a été modifié en dehors de ce rapport.

## Sources

### Textes lus en entier (PDF téléchargés)
- Annexe du programme de SVT de terminale (BO spécial n° 8 du 25-7-2019, `spe252_annexe_1159114.pdf`, cache Éduscol).
- Annexe du programme de NSI de terminale (Éduscol, document 30010).
- Annexe du programme de SI de première et terminale (Éduscol, document 22492).
- Annexe du programme de sciences physiques, complément de la SI (Éduscol, document 22495).
- BO spécial n° 4 du 17-9-2026 (PDF complet), qui contient les notes de service du 11-9-2026 :
  - NSI : NOR MENE2622643N ;
  - SVT : NOR MENE2622653N ;
  - SI : NOR MENE2622645N.
- Annexe III du BO spécial n° 2 du 25-8-2026 : calendrier des écrits de la session 2027.
- Note du 4-7-2025 (NSI, MENE2516123N) et note du 19-11-2025 (épreuve pratique NSI de la session 2026, MENE2529540N).
- Lettre de rentrée 2026 des IA-IPR de SVT de Toulouse.
- Guide ECE SVT 2025 (copie de l'académie de Lyon).
- Arrêté du 16-7-2018 sur les horaires du cycle terminal.

### Textes seulement recoupés
- Sommaire du BO n° 14 du 2-4-2026 : les pages du BO répondent 403. Recoupé avec les académies de Bordeaux et de Normandie.
- Notes du 21-9-2026 sur l'organisation des parties pratiques (BO n° 38 du 8-10-2026) : NSI (MENE2624043N) et SI (MENE2624106N). Recoupées par des résumés de presse spécialisée ; texte non lu.
- Liste des exclusions de SVT de la session 2023 : L'Étudiant, novembre 2022.
- Abrogation des listes de 2023 par la note du 26-9-2023 (MENE2323020N) : résultats de recherche seulement.
- Format de l'épreuve pratique NSI de 2026 : document de l'IREM de Lyon, juin 2026.

## Calendrier des programmes : vérifié

- Le BO n° 14 du 2-4-2026 ne publie que des programmes de mathématiques :
  - seconde ;
  - première (maths de l'enseignement scientifique, spécialité, voie technologique) ;
  - terminale (spécialité, maths complémentaires, voie technologique).
- Les programmes de terminale de ce BO s'appliquent à la rentrée 2027.
- Aucun nouveau programme de SVT, de NSI ou de SI n'a été publié. La lettre de Toulouse le confirme pour la SVT : « Les programmes du lycée […] demeurent inchangés ».
- En 2026-2027, les trois spécialités suivent donc les programmes de 2019. Les trois catalogues retiennent les bons textes.
- Épreuves de la session 2027 (notes du 11-9-2026) :
  - aucune liste de parties exclues ;
  - toute l'épreuve porte sur le programme de terminale ;
  - les notions de première peuvent être mobilisées.
- Coefficient 16 inchangé ; seul le grand oral passe de 10 à 8.
- Calendrier officiel des écrits : SVT, NSI et SI ont lieu le mercredi 16 ou le jeudi 17 juin 2027, de 8 h à 11 h 30, selon la paire de spécialités du candidat. Aucune de ces trois épreuves n'a lieu le 18 juin.

## Verdicts

| Matière | Programme et épreuve | Oublis ou hors programme | Erreurs factuelles | Verdict |
|---|---|---|---|---|
| SVT | Bon programme ; épreuve 2027 exacte (15 + 5, exercices sur 6 et 7, 2 points de langue, ECE). Le jour de l'écrit n'est pas tranché. | Aucun | 1 mineure (« un chromatide ») et 2 mentions « à vérifier » à trancher | À corriger (léger) |
| NSI | Bon programme ; écrit 2027 exact. Le format de l'épreuve pratique est périmé. | Oubli de la rubrique « Histoire de l'informatique » | Épreuve pratique : chronologie des notes fausse ; HTTPS à nuancer | À corriger |
| Sciences de l'ingénieur | Bons programmes (SI + sciences physiques) ; épreuve 2027 exacte | Aucun pour l'écrit (« communiquer », en Tale, relève du projet et de l'oral) | Aucune ; une mention « à vérifier » à trancher | Conforme (une précision) |

## SVT

Ce qui a été contrôlé :
- Les 16 chapitres couvrent les 18 sous-parties de l'annexe.
- Les limites du programme sont fidèles.
- Les valeurs sont exactes :
  - 2²³ ≈ 8,4 millions ;
  - glaciation de −120 000 à −11 000 ans ;
  - alternances sur les 800 000 derniers ans ;
  - baisse des températures depuis 30 Ma ;
  - réchauffement d'environ 1 °C en 150 ans ;
  - glycémie proche de 1 g·L⁻¹.
- Les exclusions de 2023 citées pour lire les annales sont exactes : population, autres mécanismes de diversité, traces du passé, domestication, conséquences du réchauffement, cerveau fragile, organisme débordé.
- La mention du guide ECE « internet autorisé depuis 2023 » est vérifiée.

### Corrections

1. **Champ `programme`** : trancher le texte du programme et le jour de l'écrit.
   - Avant : « BO spécial n° 8 du 25 juillet 2019 (même BO que la physique-chimie, dont l'arrêté est du 19-7-2019 et s'applique à la rentrée 2020 ; arrêté propre à la SVT non relu) »
   - Après : « arrêté du 19-7-2019 (JO du 23-7-2019, NOR MENE1921252A), BO spécial n° 8 du 25 juillet 2019, applicable depuis la rentrée 2020 »
   - Avant : « écrits de spécialité les 16, 17 et 18 juin 2027 au matin (jour de la SVT non relevé) »
   - Après : « écrit de SVT le mercredi 16 ou le jeudi 17 juin 2027 (selon la paire de spécialités), de 8 h à 11 h 30 »
   - À ajouter après la phrase sur l'ECE : « Les candidats individuels, ceux du Cned et ceux du privé hors contrat sont dispensés de l'ECE ; leur note est celle de l'écrit ramenée sur 20. »
2. **`transferts-horizontaux-endosymbioses`, champ `reference`** : supprimer la réserve, le fait est établi.
   - Avant : « certaines ont été recrutées pour des fonctions (exemple souvent cité : les syncytines du placenta, à vérifier dans les documents fournis) »
   - Après : « certaines ont été recrutées pour des fonctions : les syncytines, protéines codées par des gènes d'enveloppe de rétrovirus endogènes, permettent la fusion des cellules qui forment le placenta »
3. **`analyse-genetique-accidents-meiose`, champ `reference`** :
   - Avant : « crossing-over inégal (un chromatide reçoit un segment en double, l'autre le perd) »
   - Après : « crossing-over inégal (une chromatide reçoit un segment en double, l'autre le perd) »
4. **Facultatif, `reflexes-message-nerveux`** : l'annexe place le relais synaptique dans la « corne dorsale de la moelle épinière ». Le catalogue dit seulement « moelle épinière », ce qui reste juste (le corps du neurone moteur est dans la corne ventrale). Ne rien changer.

## NSI

Ce qui a été contrôlé :
- Toutes les capacités des rubriques sont couvertes : structures de données, bases de données, architectures-systèmes-réseaux, langages, algorithmique.
- Exemples vérifiés :
  - parcours de l'ABR 8/3/1/6/10/14 ;
  - rendu de monnaie {1, 3, 4} pour 6 ;
  - encadrement log2(n + 1) ≤ h ≤ n ;
  - RIP limité à 15 sauts (16 = inaccessible) ;
  - coût OSPF 10⁸/débit ;
  - limite de récursion de 1 000 en Python ;
  - GROUP BY et HAVING hors programme.
- Champ `programme` exact :
  - note MENE2622643N : trois exercices, coefficients 0,75 et 0,25, 2 points de langue ;
  - dispenses : les candidats individuels et ceux du privé hors contrat sont dispensés ; ceux du Cned ne le sont pas.

### Corrections

1. **Oubli : rubrique « Histoire de l'informatique »** (« Événements clés de l'histoire de l'informatique » : situer dans le temps les principaux événements et leurs protagonistes ; identifier l'évolution des rôles relatifs des logiciels et des matériels). Aucun chapitre ne la porte. À ajouter dans `langages-calculabilite-paradigmes` :
   - champ `notions`, ajouter : « Situer les grandes étapes de l'histoire de l'informatique et leurs protagonistes »
   - champ `motsCles`, ajouter : « histoire de l'informatique », « machine universelle »
   - champ `reference`, ajouter en fin de texte : « Histoire de l'informatique (rubrique transversale du programme ; repères qui complètent ceux de première) : algorithmes dès l'Antiquité ; machines à calculer au XVIIe siècle (Pascal) ; sciences de l'information au XIXe siècle ; 1936, Turing définit la machine universelle, capable d'exécuter tous les algorithmes ; premiers ordinateurs en 1948 ; Internet développé depuis 1969 ; puis diversification des machines (ordinateurs personnels, téléphones, objets connectés). Le rôle du logiciel grandit par rapport au matériel : un système sur puce est lui-même conçu par logiciel et piloté par des API. »
2. **`epreuve-pratique`, champ `reference`** : la chronologie et le format sont faux.
   - La note du 7-1-2025 ne valait que pour la session 2025. Elle a été abrogée par la note du 19-11-2025 (MENE2529540N, BO n° 46 du 4-12-2025) pour la session 2026.
   - Depuis la session 2026 (note du 4-7-2025), l'épreuve n'est plus définie comme deux exercices sur 10 points.
   - Avant : « Format non confirmé pour 2027 : la note du 7-1-2025 (sessions 2025 et 2026) précisait deux exercices indissociables notés chacun sur 10 (en pratique, le premier demande d'écrire une fonction courte à partir d'une spécification, le second de compléter un programme à trous). La note de 2026 ne reprend pas cette précision ; il faudra vérifier la banque publiée au printemps 2027. La note du 21-9-2026 renvoie encore à la note du 4 juillet 2025, pourtant abrogée par celle du 11-9-2026. »
   - Après : « Format : depuis la session 2026 (note du 4-7-2025, reprise par celle du 11-9-2026), il ne s'agit plus de deux exercices notés sur 10. Le candidat programme une application à partir d'un document fourni et dialogue avec l'examinateur. En 2026, la grille d'évaluation par compétences pondérait programmation (35 %), compréhension (25 %), autonomie (20 %) et oral (20 %). Le sujet peut demander d'écrire des fonctions, de compléter ou de corriger du code, d'ajouter des tests, puis d'expliquer ses choix. La banque 2027 sera publiée au plus tard le 24 mars 2027. »
   - La pondération de 2026 vient d'un document de l'IREM de Lyon : c'est une source recoupée, pas un texte officiel.
3. **`epreuve-pratique`, champ `notions`** :
   - Avant : « Compléter un programme à trous en respectant sa logique »
   - Après : « Compléter, corriger ou tester un programme fourni en respectant sa logique »
   - Ajouter : « Justifier ses choix (types, boucles, terminaison, coût) en réponse aux questions de l'examinateur »
4. **`routage-et-securisation-des-communications`, champ `reference`** : la description de HTTPS est donnée comme un fait actuel, alors que c'est le modèle scolaire.
   - Ajouter après « …la suite de l'échange est chiffrée en symétrique, plus rapide. » : « C'est le schéma attendu au bac ; dans la version actuelle du protocole (TLS 1.3), la clé de session est en fait établie par un échange de type Diffie-Hellman, le certificat servant à authentifier le serveur. »
5. **`programmation-dynamique-et-recherche-textuelle`, champ `reference`** : trancher la réserve.
   - Avant : « La version enseignée est souvent la variante simplifiée dite de Horspool (règle du mauvais caractère seule) ; à vérifier sur les sujets. »
   - Après : « Le programme dit seulement « Boyer-Moore » ; les manuels et les sujets de bac utilisent en pratique la règle du mauvais caractère seule (variante de Horspool) ; la règle du bon suffixe n'est pas attendue. »

## Sciences de l'ingénieur

Ce qui a été contrôlé :
- Chaque contenu marqué « Tale » dans l'annexe est présent :
  - réversibilité et stockage ;
  - traitement de l'information et IA ;
  - états-transitions ;
  - client/serveur, débit, modulation ;
  - systèmes asservis ;
  - modèles d'ordre 0, 1 ou 2 ;
  - charges ;
  - PFS et loi de Coulomb ;
  - PFD et inertie équivalente ;
  - expérimentation, simulation et validation ;
  - innover (approche design, prototypage).
- Pas de RDM : elle n'est pas au programme, et c'est juste.
- Tous les contenus du complément de sciences physiques sont présents, « Mesure et incertitudes » compris.
- Calculs vérifiés :
  - 360 Wh ;
  - 0,9 × 0,95 × 0,8 ≈ 0,68 ;
  - 2 Mo à 4 Mbit/s = 4 s ;
  - erreur statique K/(1 + K) ;
  - 200 N ;
  - 2,5 × 10⁵ J ;
  - T²/r³ = 4π²/(GM) ;
  - formules de Doppler ;
  - I0 = 10⁻¹² W·m⁻².
- Épreuve (MENE2622645N) exacte :
  - deux copies ;
  - coefficients 0,5 / 0,25 / 0,25 ;
  - un examinateur pour trois candidats ;
  - 2 points de langue par partie écrite.
- Horaire exact : 6 h de SI, complétées de 2 h de sciences physiques (arrêté du 16-7-2018, note e).

### Corrections

1. **`experimenter-simuler-valider`, champ `reference`** : trancher la réserve.
   - Avant : « si |m_mes - m_ref| / u(m) est inférieur à 2 environ, la mesure est jugée compatible avec la référence (seuil usuel en physique-chimie, à vérifier dans l'énoncé) »
   - Après : « le programme demande seulement d'utiliser le quotient |m_mes - m_ref| / u(m) sans fixer de seuil ; l'énoncé donne le critère, le plus souvent : compatible si le quotient est inférieur ou égal à 2 »
2. **Facultatif, champ `programme`** : ajouter « La note finale est arrondie au point entier supérieur. Les candidats individuels, ceux du Cned et ceux du privé hors contrat sont dispensés de la partie pratique : la note devient 0,75 × SI + 0,25 × sciences physiques. »

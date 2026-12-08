# Première générale 2026-2027 : vérification des catalogues de lettres et de langues

Vérification faite le 08/12/2026 sur `francais.json`, `anglais.json`, `llcer-anglais.json` et `hlp.json` (lecture seule, aucun fichier du dépôt modifié).
Le site du BO (education.gouv.fr/bo) renvoie une erreur 403 aux robots, tout comme Eduscol. Pour contourner ce blocage, j'ai lu les PDF officiels quand ils étaient accessibles : l'arrêté LV de 2025 et son annexe 4, ainsi que le programme limitatif LLCER d'Eduscol. Pour le reste, j'ai recoupé avec les académies et des sites spécialisés.

## Verdict

| Matière | Verdict |
|---|---|
| Français | Conforme. Les 12 œuvres sont les bonnes, celles de la session 2028 (EAF passées en juin 2027). Deux retouches mineures. |
| Anglais (LVA) | Conforme au programme de 2025 (axes, objets d'étude, grammaire). Une retouche mineure. |
| LLCER anglais | Conforme : les 6 œuvres et les 3 films du programme limitatif de première 2025-2027 sont exacts. Une précision facultative. |
| HLP | Conforme au programme de 2019 et à la nouvelle note d'épreuve. Une précision facultative. |

---

## 1. Français

### Œuvres au programme : le point critique est vérifié

Le programme national d'œuvres pour l'année 2026-2027 (BO n° 30 du 24 juillet 2025, NOR MENE2518792N) vaut « pour les épreuves anticipées de la session 2028 du baccalauréat ». Les épreuves écrites ont lieu le mardi 15 juin 2027, au titre de la session 2028 (ou de la session 2027 pour les redoublants et les candidats décalés). Le catalogue est exact sur les 12 œuvres, les parcours et la répartition entre les voies.

- **Poésie (œuvres maintenues)**
  - Rimbaud, *Cahier de Douai* (22 poèmes, de « Première soirée » à « Ma Bohème ») : émancipations créatrices.
  - Ponge, *La rage de l'expression* : dans l'atelier du poète.
  - Dorion, *Mes forêts* : la poésie, la nature, l'intime.
- **Littérature d'idées (œuvres maintenues)**
  - La Boétie, *Discours de la servitude volontaire* : « Défendre » et « entretenir » la liberté.
  - Fontenelle, *Entretiens sur la pluralité des mondes* : le goût de la science. En voie technologique, seuls les soirs 1 à 3 sont au programme.
  - Graffigny, *Lettres d'une Péruvienne* (avec l'introduction historique et les lettres XXVIII, XXIX, XXX et XXXIV de 1752) : « Un nouvel univers s'est offert à mes yeux ».
- **Roman et récit (seul objet d'étude renouvelé)**
  - Chrétien de Troyes, *Le Chevalier de la charrette* (édition bilingue) : le roman et l'invention de l'amour en voie générale, héroïsme et amour en voie technologique. C'est bien *La Charrette* et non *Yvain*, et le catalogue le dit correctement.
  - Zola, *Pot-Bouille* en voie générale : dévoiler les rouages de la société. La voie technologique étudie *Thérèse Raquin* : anatomie des passions.
  - Schwarz-Bart, *Pluie et vent sur Télumée Miracle* : tisser les mémoires, habiter le monde.
- **Théâtre (œuvres maintenues)**
  - Corneille, *Le Menteur* : mensonge et comédie.
  - Musset, *On ne badine pas avec l'amour* : les jeux du cœur et de la parole.
  - Sarraute, *Pour un oui ou pour un non* : théâtre et dispute.

Le BO n° 41 du 29 octobre 2026 (MENE2626341N) fixe le programme d'œuvres de **2027-2028**, dont la poésie est renouvelée. Il ne concerne pas nos élèves : il ne faut pas l'intégrer au catalogue.

Le cadre des épreuves est confirmé : note de service du 11-9-2026, NOR MENE2622658N, BO spécial n° 4 du 17-9-2026. Elle est applicable dès 2026-2027 aux épreuves passées au titre de la session 2028 et abroge la note du 23-7-2020.

### Oublis
Aucun oubli bloquant. Les quatre objets d'étude, les 12 œuvres, les trois points de grammaire de première, les exercices de l'écrit (commentaire, dissertation, contraction-essai) et les deux parties de l'oral sont couverts.

### Hors programme
Rien n'est hors programme.

### Corrections à appliquer

1. **`epreuves-anticipees-2028`, champ `reference`, dernier paragraphe**
   - Remplacer : « Dates de la session 2027 (pour les élèves de première de 2026-2027) : écrit le mardi 15 juin 2027 au matin »
   - Par : « Dates des épreuves de juin 2027 (session 2028 pour les élèves de première de 2026-2027 ; le BO spécial n° 2 du 25 août 2026 vaut pour les candidats des sessions 2027 et 2028) : écrit le mardi 15 juin 2027 au matin »
   - Raison : la formule actuelle contredit le reste du chapitre, qui parle à juste titre de la session 2028.

2. **`musset-on-ne-badine-pas-avec-l-amour`, champ `reference`, phrase sur la tirade de II, 5**
   - Remplacer : « elle se termine par « J'ai souffert souvent, je me suis trompé quelquefois, mais j'ai aimé. » »
   - Par : « elle culmine avec « J'ai souffert souvent, je me suis trompé quelquefois, mais j'ai aimé. » et se termine par « C'est moi qui ai vécu, et non pas un être factice créé par mon orgueil et mon ennui. » »
   - Raison : la tirade ne s'arrête pas sur « j'ai aimé ». Cette correction vient de ma connaissance du texte, sans source en ligne : la recouper sur l'édition de la classe.

### Point à surveiller (pas de correction)
- **`ponge-rage-de-l-expression`** : le catalogue limite l'étendue « de Berges de la Loire à Le mimosa inclus » à la voie technologique. Digischool et Nomad Éducation confirment ce point. L'Express Éducation l'attribue à la voie générale, mais c'est la seule source dans ce sens et elle est probablement fautive. Je garde la version du catalogue.
- Les « points non confirmés » de `VERIFICATION-francais.md` restent ouverts (Sarraute, duel du *Menteur*, contenu des lettres de 1752). Ils ne touchent pas la liste des œuvres.

**Verdict : conforme. Deux corrections mineures, aucune sur les œuvres.**

---

## 2. Anglais (tronc commun, LVA)

### Référence
Le programme vient de l'arrêté du 5-5-2025, JO du 28-5-2025, BO n° 22 du 29 mai 2025 (NOR MENE2504621A). J'ai lu le texte de l'arrêté et l'annexe 4 en PDF.
- **Application** : l'article 4 fixe l'entrée en vigueur « à la rentrée de l'année scolaire 2026-2027 en tant qu'elles s'appliquent [...] aux classes de premières et terminales ». L'article 3 abroge l'arrêté du 17-1-2019 pour les langues vivantes étrangères. Le catalogue a raison de suivre le programme de 2025.
- **Niveaux** visés en fin de première : B1+ en LVA, B1 en LVB (A2 en LVC). B2 n'est visé qu'en fin de terminale en LVA. Le catalogue est exact.
- **Axes** :
  1. Identités et échanges
  2. Diversité et inclusion
  3. Art et pouvoir
  4. Innovations scientifiques et responsabilité
  5. L'être humain et la nature
  6. Les aires anglophones américaines

  Les intitulés, les questions et les quatre objets d'étude de chaque axe, y compris les mentions « conseillé en LVC », correspondent au texte de l'annexe 4.
- **Règle** : en voie générale, il faut traiter cinq axes sur six, dont l'axe 6 obligatoirement. En voie technologique, il faut en traiter au moins trois, l'axe 6 étant vivement recommandé. Le catalogue est exact pour la voie générale.
- **Grammaire** : tous les points B1 / B1+ cités se trouvent dans l'annexe, avec les exemples du programme :
  - *he wishes he were* ;
  - *Had she known* ;
  - *He watered the roses flat* ;
  - *twice as much* ;
  - *But should he? I already have* ;
  - le suffixe -ate.

### Oublis
Aucun. Les six axes sont présents et les quatre chapitres de grammaire couvrent les repères linguistiques de première.

### Hors programme
Rien n'est hors programme. Les repères culturels (dates, arrêts de la Cour suprême, etc.) illustrent les objets d'étude officiels.

### Correction à appliquer
1. **`methodes-activites-langagieres`, champ `reference`, dernière ligne (« Évaluation : »)**
   - Remplacer : « Évaluation : en première, l'anglais LVA est évalué en contrôle continu (moyenne de l'année, coefficient 6 au baccalauréat pour LVA sur les deux années du cycle terminal) ; certification en fin de cycle terminal à vérifier selon les textes de 2025-2026. »
   - Par : « Évaluation : en première, l'anglais LVA est évalué en contrôle continu (moyennes de première et de terminale ; coefficient 6 au baccalauréat pour la LVA, comme pour la LVB). »
   - Raison : retirer la mention « à vérifier » sur la certification, qui ne relève pas du programme et n'est pas sourcée.

**Verdict : conforme. Une retouche mineure.**

---

## 3. LLCER anglais

### Référence
- **Programme** : celui de 2019 (arrêté du 17-1-2019, BO spécial n° 1 du 22-1-2019), toujours en vigueur pour la spécialité. Je n'ai trouvé aucun nouveau programme de LLCER de première pour la rentrée 2026, et l'arrêté LV de 2025 ne vise que le tronc commun et les options.
- **Programme limitatif de première pour 2025-2026 et 2026-2027** : BO n° 25 du 19 juin 2025 (NOR MENE2504606N), annexe 2. J'ai lu le texte sur le PDF d'Eduscol « D'après le BOENJS n° 25 du 19 juin 2025 », recoupé avec l'académie de Toulouse.
  - Œuvres littéraires :
    - Bradbury, *Fahrenheit 451* (1953) ;
    - Golding, *Lord of the Flies* (1954) ;
    - Harper Lee, *To Kill a Mockingbird* (1960) ;
    - Poe, *The Fall of the House of Usher* (1839) et *The Tell-Tale Heart* (1843), les deux nouvelles comptant pour une seule œuvre ;
    - McCullers, *The Heart is a Lonely Hunter* (1940) ;
    - Wilde, *The Importance of Being Earnest* (1895).
  - Œuvres filmiques :
    - Kubrick, *2001: A Space Odyssey* (1968) ;
    - Robbins et Wise, *West Side Story* (1961) ;
    - Spielberg, *A.I. Artificial Intelligence* (2001).

  Le catalogue est exact sur les titres, les dates et la règle des deux nouvelles de Poe.
- **Thématiques** : « Imaginaires » et « Rencontres », avec trois axes chacune. Le catalogue est conforme.
- **Cadre** : deux œuvres en première (une par thématique), auxquelles une œuvre filmique peut s'ajouter. L'horaire est de 4 h et le niveau attendu B2 en fin de première. Le catalogue est exact.

### Oublis et hors programme
Rien à signaler. Les rattachements des œuvres aux axes sont présentés, à juste titre, comme des choix pédagogiques non imposés.

### Correction facultative
1. **`analyser-texte-image-film`, champ `reference`, dernière ligne**
   - Ajouter « (NOR MENE2504606N) » après « BO n° 25 du 19 juin 2025 ».
   - Je n'ai pas pu relire moi-même la date de la note, « 28-5-2025 », à cause du blocage du BO. Elle n'est pas contredite.

### Point à surveiller
- **`mediation-synthese-traduction-essai`** : le « dossier personnel » est surtout un attendu de l'oral de terminale. Il reste acceptable en première comme préparation.

**Verdict : conforme.**

---

## 4. HLP

### Référence
- **Programme de première** : celui de 2019 (BO spécial n° 1 du 22-1-2019), 4 h par semaine, enseigné à parts égales en lettres et en philosophie.
  - Semestre 1, « Les pouvoirs de la parole » (de l'Antiquité à l'Âge classique) : l'art de la parole, l'autorité de la parole, les séductions de la parole.
  - Semestre 2, « Les représentations du monde » (Renaissance, Âge classique, Lumières) : découverte du monde et pluralité des cultures ; décrire, figurer, imaginer ; l'homme et l'animal.

  Les six entrées sont toutes présentes et fidèles au texte.
- **Épreuve terminale** : note de service du 11-9-2026, NOR MENE2622659N, BO spécial n° 4 du 17-9-2026, qui abroge la note du 11-2-2020 et s'applique à partir de la session 2027. Le format est de 4 h sur un texte et deux questions, l'une d'interprétation et l'autre d'essai, chacune littéraire ou philosophique. Chaque question est notée sur 10, sur des copies distinctes corrigées par un professeur de lettres et un professeur de philosophie. La maîtrise de la langue est évaluée. Le catalogue est exact.
- La spécialité abandonnée en fin de première est évaluée en contrôle continu : le catalogue est exact.

### Oublis et hors programme
Rien à signaler. Les bibliographies sont présentées comme indicatives, ce qui est correct.

### Correction facultative
1. **`methode-interpretation-de-texte` et `methode-essai-litteraire-et-philosophique`, champ `reference`**
   - Remplacer « note de service du 11-9-2026, BO spécial n° 4 du 17 septembre 2026 » par « note de service du 11-9-2026 (NOR MENE2622659N, BO spécial n° 4 du 17 septembre 2026, qui abroge la note du 11-2-2020) ».

**Verdict : conforme.**

---

## Sources

- **Français, programme d'œuvres et épreuves**
  - BO n° 30 du 24-7-2025, MENE2518792N : https://www.education.gouv.fr/bo/2025/Hebdo30/MENE2518792N (page bloquée aux robots ; libellés confirmés par les sources suivantes).
  - Académie de Toulouse : https://pedagogie.ac-toulouse.fr/lettres/node/700
  - Digischool : https://www.digischool.fr/articles/lycee/oeuvres-programme-bac-francais-2027/
  - Nomad Éducation : https://www.nomadeducation.fr/blog/articles/2026-09-07/bac-francais-2027-oeuvres-au-programme
  - L'Express Éducation : https://lexpress-education.com/articles/oeuvres-programme-bac-francais-2027/
  - Note des EAF du 11-9-2026, MENE2622658N : https://www.education.gouv.fr/bo/2026/Special4/MENE2622658N (extraits relevés par la recherche).
  - Programme 2027-2028, hors champ : BO n° 41 du 29-10-2026, MENE2626341N ; académie de Toulouse : https://pedagogie.ac-toulouse.fr/lettres/node/703
- **Anglais**
  - Arrêté du 5-5-2025, MENE2504621A (PDF du BO relayé par l'académie de Nantes) : https://www.pedagogie.ac-nantes.fr/medias/fichier/bo-n-22-du-29-mai-2025_1749496580708-pdf
  - Annexe 4 : https://www.education.gouv.fr/sites/default/files/ensel621_annexe4.pdf
  - Calendrier : https://ent2d.ac-bordeaux.fr/disciplines/espagnol/2025/09/12/les-programmes-de-langues-vivantes-etrangeres-et-regionales-au-lycee-en-voies-generale-et-technologique/
  - Inspection d'Orléans-Tours, janvier 2026 : https://pedagogie.ac-orleans-tours.fr/documents/pdf/nouveaux_programmes_2025_exemples_de_problematiques_vdef.pdf
- **LLCER anglais**
  - Eduscol, programme limitatif de première 2025-2027 : https://eduscol.education.gouv.fr/sites/default/files/document/programmelimitatif1rellcerrs2025et2026anglaispdf-112110.pdf
  - Académie de Toulouse : https://pedagogie.ac-toulouse.fr/langues-vivantes/programme-limitatif-anglais-llcer-2025-2026-2026-2027
  - BO n° 25 du 19-6-2025, MENE2504606N.
- **HLP**
  - Note du 11-9-2026, MENE2622659N : https://www.education.gouv.fr/bo/2026/Hebdo4/MENE2622659N
  - Digischool : https://www.digischool.fr/articles/lycee/bac/specialite-hlp/

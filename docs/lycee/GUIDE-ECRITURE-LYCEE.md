# Guide d'écriture des leçons du lycée

Rédigé le 06/12/2026 d'après les relevés de Wilgo et de Knowunity (`reviz/references-lycee/`).

## Le principe

On garde la façon d'expliquer de Réviz, telle que la produit déjà `scripts/programme/generer.mjs`
(prompt `buildProgrammeSystemPrompt` dans `src/utils/aiPrompts.js`). Les élèves disent sur TikTok et
dans les avis qu'on explique bien : on ne change ni le ton, ni les quatre formats, ni le découpage
« une section par notion ».

Ce guide ajoute seulement ce que le lycée demande en plus, et les pièges vus chez les concurrents.
Rien n'est repris de leurs textes.

## 1. Exactitude : avant toute génération

Les notes de référence (`reference` dans les catalogues) ont été écrites de mémoire par l'IA.
Elles sont relues avant de servir de base aux leçons.

1. **Chaque citation a sa source** : auteur, œuvre, partie (livre, chapitre, paragraphe ou vers),
   traduction si besoin. Vérifiée sur le texte (Wikisource, Gallica, édition de référence).
   Une citation impossible à sourcer devient une reformulation sans guillemets
   (« Pour Spinoza, on se croit libre parce que… »).
2. **Les citations apocryphes sont signalées, pas cachées** : « On l'attribue souvent à X, mais… »
   (ex. le « monopole de la violence légitime », qui est de Weber et non de Marx). L'élève les
   entendra ailleurs ; ça le protège au bac.
3. **Les vers et phrases des œuvres sont recopiés à la lettre**, ponctuation comprise.
4. **Aucun chiffre inventé**, même dans un exemple. Un chiffre réel a sa source et son année ;
   un exemple fictif le dit (« imaginons que… »).
5. **Une thèse reste une thèse** : « pour Descartes », « selon les matérialistes », jamais une
   position discutée présentée comme un fait. Les catégories contestées (genres, courants) sont
   nuancées comme le correcteur l'attend.
6. **Mention de relecture honnête** : `relu: true` et une date seulement après une vraie relecture.

## 2. Ajouts propres au lycée (dans notre style)

1. **Bloc « Au bac »** dans chaque leçon qui y mène : type d'épreuve, consigne type, ce que le
   correcteur attend, un piège de copie fréquent. Ni Wilgo ni Knowunity ne le rattachent aux notions :
   c'est notre avance.
2. **Méthode du bac en étapes courtes** dans les chapitres de méthode : dissertation et explication
   de texte (philo), commentaire et analyse linéaire (français), épreuve composée (SES), étude de
   document (histoire-géo), grand oral.
3. **Philosophie : partir d'un problème**, pas d'une liste d'auteurs. La question qui fait débat,
   puis 2 ou 3 positions qui se répondent (« X dit… ; on peut lui opposer Y… »), avec les repères
   du programme. Pas de catalogue d'une phrase par philosophe.
4. **Fiche d'identité fixe pour chaque œuvre au programme** : auteur, date, contexte, parcours
   associé, 3 thèmes, 4 ou 5 citations clés exactes, chacune expliquée en une phrase et suivie de
   ce qu'on peut en faire à l'écrit.
5. **Repères en histoire, géo et SES** : « Date clé », « Acteur », « Chiffre clé (sourcé) », courts,
   à la suite de l'explication.
6. **Exercice résolu en maths, physique-chimie et SES**, avec une ligne « pourquoi cette méthode
   ici », et une erreur classique par règle. Ordre logique (taux de variation avant nombre dérivé).
7. **Définitions au fil du texte**, là où le mot apparaît, pas en glossaire alphabétique.
8. **« L'essentiel » qui résume vraiment** : 3 à 5 points, tenant sur un écran. Les fiches les plus
   enregistrées chez Knowunity sont des formulaires d'une page.
9. **Titre = nom exact de la notion du programme**, une notion par leçon.
10. **« Pièges fréquents » en paires** idée fausse / correction, en fin de leçon (le meilleur bloc
    des fiches de Wilgo, vu avec compte le 06/12).
11. **Tableau comparatif des positions** en philo, en SES et en HGGSP quand plusieurs auteurs ou
    courants s'opposent.

## 3. Quiz et cartes

1. **Tirés de la leçon relue**, jamais générés à la volée sans lien avec elle.
2. **Un retour par mauvaise réponse** qui nomme ce que l'élève a confondu (« tu as intégré au lieu
   de dériver »), en plus de la correction. Un retour creux (« cette notion n'est pas abordée
   ici ») ne sert à rien : c'est le défaut des quiz de Wilgo.
3. **Mauvaises réponses sans indice de forme** : longueurs comparables, pas de « uniquement /
   toujours / principalement » réservé aux options fausses ; chaque option fausse vient d'une erreur
   réelle d'élève. À contrôler automatiquement dans `valider.mjs`.
5. **Exercice « corrige la copie »** : un extrait de copie avec ses erreurs, à corriger selon le
   barème (prévu dans le code de Wilgo, jamais vu en session).
4. **Cartes dans les deux sens** pour les citations (citation → auteur, auteur → idée), avec des
   pièges tirés des fausses attributions qui circulent.

## 4. Contrôle avant publication

- Pas de balise technique ni de mot-clé SEO dans le corps des leçons ; le référencement passe par
  le titre et la description.
- Pas d'enthousiasme forcé ni de conclusion creuse (« Bravo ! »).
- Recherche automatique des balises restées dans le texte et relecture des légendes.

## 5. Thèmes : ce qui nous manque (relevé Knowunity)

Pour les matières de la voie générale, nos 536 chapitres couvrent ce que couvrent Knowunity et
Wilgo (vu avec compte le 06/12 : Wilgo n'a pas de grand oral ni de chapitres sur les épreuves).
Manques réels, par priorité, à décider plus tard :

- LV2 : espagnol, allemand ;
- voie technologique : STMG d'abord, puis ST2S ;
- EMC au lycée ;
- options rares : DGEMC, latin, arts.

Hors programme (à ne pas faire) : anciennes œuvres du bac et anciennes notions de philosophie.

## Ordre de travail proposé

1. Vérifier les notes `reference` (philo d'abord, puis lettres, puis histoire-géo, SES, sciences),
   corriger ou retirer ce qui ne se source pas.
2. Ajouter au prompt de génération du lycée les règles des parties 1 à 4 (sans toucher au prompt du
   collège).
3. Générer un lot d'essai (Première : français et maths), le relire avec Johan, puis le reste.

# Vérification des catalogues de Première générale : histoire (+ EMC), géographie, HGGSP, SES

Date : 08/12/2026. Catalogues relus (lecture seule) : `docs/lycee/catalogues/premiere/{histoire,geographie,hggsp,ses}.json` (arbre `.worktrees/lycee-essai`).

Méthode : comparaison point par point avec les annexes officielles, téléchargées depuis Eduscol (le site du BO renvoie 403 aux robots ; je n'ai pas contourné ce blocage) :
- HG première générale : annexe 2 de l'arrêté du 17-1-2019 (NOR MENE1901577A), Eduscol doc. 23413 (copie SNES identique).
- HGGSP première : annexe de l'arrêté du 17-1-2019 (NOR MENE1901576A), Eduscol doc. 23647.
- SES première : annexe de l'arrêté du 17-1-2019 (NOR MENE1901639A, JO du 20-1-2019), Eduscol doc. 23152.
- EMC 2024 : programme de l'arrêté du 29-5-2024 (BO n° 24 du 13 juin 2024), PDF diffusé par l'académie de Lyon ; calendrier d'application (article 3) recoupé avec digischool.
- Vérification de l'absence de nouveau programme de lycée : pages programmes de l'académie de Bordeaux (la révision lancée par le CSP ne touche que les cycles 1 à 4), livret SES 2026-2027 de l'académie de Grenoble (il cite toujours l'arrêté SES du 17-1-2019).

Conclusion générale : les quatre catalogues suivent le bon texte, dans la bonne version. Aucun thème, chapitre, point de passage ou jalon ne manque. Les références (NOR, BO, volumes horaires) sont exactes. Il reste quelques retouches mineures, détaillées ci-dessous.

---

## 1. Histoire (avec l'EMC)

**Structure.** Les 4 thèmes et les 11 chapitres correspondent au programme, titres compris. Les points de passage et d'ouverture sont tous présents et exacts : Madame Roland ; procès de Louis XVI ; Code civil ; Metternich ; Chios ; Trois Glorieuses ; Lamartine ; George Sand ; Louis-Napoléon ; Paris haussmannien ; frères Pereire ; 25 mai 1864 ; Nice et Savoie ; 1871 Bismarck ; Louise Michel ; funérailles de Hugo ; 1905 ; Fourmies ; expositions de 1889 et 1900 ; Le Creusot ; 1887 indigénat ; Fachoda ; Saigon ; Tannenberg et la Marne ; Dardanelles ; Somme ; mars 1918 ; Marie Curie ; 24 mai 1915 ; grèves de 1917 ; traités 1919-1923 ; Soldat inconnu ; passeport Nansen. Les « On peut mettre en avant » sont aussi couverts : proscriptions de Hugo et de Quinet, nation en armes et Grande Armée, Algérie départementalisée en 1848, génocide des Arméniens rattaché aux massacres de 1894-1896.

**EMC.** Le programme cité est bien celui de 2024 (arrêté du 29-5-2024, BO n° 24 du 13-6-2024), en application en première depuis la rentrée 2025 (article 3 : « Rentrée 2025 : … première des trois voies »). Il comprend deux axes de 9 h en voies générale et technologique. Toutes les notions sont présentes : solidarité et fraternité, égalité femmes-hommes, discriminations et société inclusive, racisme…, pluralisme, indivisibilité, décentralisation, nationalité et citoyenneté, défense et sécurité nationale, société numérique.

1. Oublis : aucun chapitre ni point de passage. Un léger manque dans les notions de l'EMC : le patriotisme constitutionnel et les guerres hybrides [EMI] figurent dans `reference`, mais dans aucune notion évaluable.
2. Hors programme : rien à retirer. Les compléments factuels (lois Defferre, Halde, accord de Bougival, etc.) restent dans le périmètre.
3. Références : exactes (NOR MENE1901577A, annexe 2, BO spécial n° 1 du 22-1-2019 ; 4 thèmes, 11 chapitres). Deux précisions :
   - L'horaire n'est jamais indiqué : le programme donne 48 heures pour l'histoire et 11-13 heures par thème.
   - Le BO n° 27 du 3 juillet 2025 publie un arrêté du 13-6-2025 (NOR MENE2516470A) qui vise l'EMC de la sixième à la terminale et dont les visas citent « l'arrêté du 29 mai 2024 modifié ». Je n'ai pas pu lire son texte (BO inaccessible). Son objet semble concerner notamment la Nouvelle-Calédonie, mais c'est à vérifier à la main avant de l'ajouter à la référence.
4. **Verdict : conforme**, avec deux retouches facultatives.

Corrections à appliquer :
- `programme` (en-tête de histoire.json) : après « 4 thèmes, 11 chapitres », ajouter « (48 heures, 11-13 heures par thème) ».
- `emc-republique-nation`, notions :
  - remplacer « Analyser les enjeux mémoriels et la notion de « devoir de mémoire » » par « Analyser les enjeux mémoriels, la notion de « devoir de mémoire » et l'idée de patriotisme constitutionnel » ;
  - remplacer « Expliquer la notion de sécurité nationale et les dispositifs d'engagement des jeunes » par « Expliquer la notion de sécurité nationale, les guerres hybrides et les dispositifs d'engagement des jeunes ».
- `emc-republique-nation`, reference : laisser la mention « Service national universel (… avenir à vérifier) », mais l'actualiser avant publication.

## 2. Géographie

**Structure.** Les 3 thèmes de deux questions plus une question France, et le thème conclusif sur la Chine, sont conformes : 10 chapitres, titres exacts des questions. Les horaires sont exacts (12-14 h ×3, 8-10 h pour la Chine). Les études de cas possibles sont toutes citées, et exactement : Brésil, Londres, Mumbai, mégalopole du Nord-Est ; aéronautique européenne, Singapour, investissements chinois en Afrique, Silicon Valley ; Toscane, région française, Inde, Canada. Les commentaires des questions France sont fidèlement repris.

1. Oublis : parmi les « notions et vocabulaire à maîtriser » du programme, « centre-périphérie » n'apparaît nulle part dans le catalogue. Les autres notions sont présentes : recomposition, centralité, métropole et métropolisation, espace productif, chaîne de la valeur ajoutée, flux, système productif, espace rural, multifonctionnalité, fragmentation, périurbanisation, ruralité.
2. Hors programme : rien à retirer. Loi MAPTAM, Action cœur de ville, Petites villes de demain, France 2030, PAC/LEADER : ce sont des exemples hors texte, mais ils servent directement les questions France.
3. Références : exactes. Un détail : dans le programme, les études de cas sont rattachées au thème entier, pas à l'une de ses deux questions. Le catalogue les répartit entre les questions, ce qui reste acceptable.
4. **Verdict : conforme** (une retouche).

Correction à appliquer :
- `villes-poids-des-metropoles`, motsCles : remplacer « mégapole » par « centre-périphérie ». La notion figure dans la liste officielle, et « mégapole » double « mégalopole », déjà présent ici et dans `metropoles-inegales-en-mutation`.

## 3. HGGSP

**Structure.** L'introduction (4-5 h) et les 5 thèmes (24-25 h chacun, 128 h au total) sont conformes. Chaque thème est découpé en deux chapitres, soit 11 chapitres. Tous les jalons sont présents et correctement attribués :
- Athènes, Constant, Tocqueville (le catalogue le place bien en axe 2, comme le programme), Chili 1970-1973, Portugal et Espagne 1974-1982, UE (démocratie représentative et déléguée, remises en question depuis 1992) ;
- Empire ottoman, Russie depuis 1991, langue, GAFAM/BATX, nouvelles routes de la Soie, États-Unis (ONU, Hollywood, MIT ; unilatéralisme et multilatéralisme ; points d'appui) ;
- limes rhénan, conférence de Berlin, deux Corée, frontière germano-polonaise 1939-1990, droit de la mer, Schengen, État adhérent, espaces transfrontaliers ;
- imprimé, radio et télévision, Internet, Dreyfus et la presse, Havas et AFP, Vietnam, information fragmentée, lanceurs d'alerte, complot ;
- Charlemagne, calife et basileus, Turquie 1924, États-Unis depuis 1945, Inde (sécularisme, minorités, Inde et Pakistan).

La phrase « les professeurs choisissent l'ordre des thèmes » est bien dans le programme.

1. Oublis : aucun.
2. Hors programme : deux notions débordent des jalons sans être fausses. Dans `information-internet` : « Présenter la régulation des plateformes (DSA, loi de 2018…) ». Dans `information-revolutions-techniques-liberte` : « Expliquer les enjeux de la liberté de la presse (loi de 1881) ». Ce sont des compléments utiles, à garder, mais à ne pas présenter comme des attendus du programme.
3. Références : exactes (NOR MENE1901576A, BO spécial n° 1 du 22-1-2019, horaires).
4. **Verdict : conforme.** Aucune correction obligatoire.

Correction facultative :
- `information-internet`, notions : remplacer « Présenter la régulation des plateformes (DSA, loi de 2018 sur la manipulation de l'information) » par « Présenter, en complément, la régulation des plateformes (DSA, loi de 2018 sur la manipulation de l'information) ».

## 4. SES

**Structure.** Les 12 questionnements sont tous présents, avec leurs intitulés exacts : 5 en science économique (le marché concurrentiel est découpé en deux chapitres), 5 en sociologie et science politique, 2 en regards croisés. Le chapitre « Méthodes » reprend la liste officielle des savoir-faire quantitatifs (y compris le taux de variation cumulé et le taux d'intérêt nominal ou réel). Chaque objectif d'apprentissage du programme a sa notion correspondante, y compris : taxe forfaitaire ; monopoles naturel, institutionnel et d'innovation ; dilemme du prisonnier ; voitures d'occasion ; effet d'éviction ; pilotage du taux court ; trajectoires improbables ; PCS ; sociabilités numériques ; démocratie d'opinion ; volatilité ; prévention, mutualisation et diversification ; figures de l'entrepreneur.

1. Oublis : aucun.
2. Hors programme :
   - **Élasticité-prix** : elle ne figure ni dans le programme de première, ni dans ceux de seconde et de terminale de 2019 (recherche faite dans les trois annexes). On la trouve dans les motsCles et dans une phrase de la référence de `marche-concurrentiel-equilibre`. Le programme ne demande que l'interprétation des pentes.
   - Habitus (Bourdieu), dans `socialisation-differences-comportement` : ce n'est pas un attendu du programme, mais il est courant dans les manuels. Facultatif.
   - Le coût moyen (`marche-concurrentiel-surplus`) n'est pas exigé non plus (seul le coût marginal l'est), mais il est utile. À garder.
3. Références : exactes (NOR MENE1901639A, JO du 20-1-2019, 4 h hebdomadaires, programme toujours en vigueur en 2026-2027).
4. **Verdict : à corriger** (une correction mineure).

Corrections à appliquer :
- `marche-concurrentiel-equilibre`, motsCles : remplacer « élasticité-prix » par « excès d'offre ».
- `marche-concurrentiel-equilibre`, reference : supprimer la phrase « Élasticité-prix de la demande = variation en % de la quantité demandée / variation en % du prix (négative en général). » Variante : la garder, préfixée par « (Hors programme, pour aller plus loin) ».
- Facultatif, `socialisation-differences-comportement`, motsCles : remplacer « habitus » par « socialisation de genre ». Ce dernier terme est plus proche de l'attendu « façons d'agir… socialement situées » et il est déjà traité dans la référence.

---

## Sources
- Programme d'HG de première générale (annexe 2) : https://eduscol.education.fr/document/23413/download ; copie SNES : https://www.snes.edu/wp-content/uploads/hist-geog_annexe-2_1eg_bo.pdf
- Programme d'HGGSP de première : https://eduscol.education.fr/document/23647/download
- Programme de SES de première : https://eduscol.education.fr/document/23152/download (seconde : 23149 ; terminale : 23155, consultés pour l'élasticité)
- Livret SES 2026-2027 de l'académie de Grenoble : https://eafc.web.ac-grenoble.fr/sites/default/files/Media/document/SES%20-%20Livret%20-%20maj%20pour%20R2026_0.pdf
- Programme d'EMC 2024 (PDF de l'académie de Lyon) : https://canabae.enseigne.ac-lyon.fr/spip/IMG/pdf/1_programme_emc_2024.pdf
- Calendrier de l'EMC 2024 (article 3) : https://www.digischool.fr/articles/lycee/bac/programme-emc-terminale/
- Arrêté EMC du 29-5-2024 : https://www.education.gouv.fr/bo/2024/Hebdo24/MENE2413934A (403 aux robots, non lu directement)
- Arrêté du 13-6-2025, BO n° 27 du 3-7-2025 : https://www.education.gouv.fr/bo/2025/Hebdo27/MENE2516470A (403, objet connu seulement par le sommaire)
- Révision des programmes limitée aux cycles 1 à 4 : https://ent2d.ac-bordeaux.fr/disciplines/histoire-geographie/les-programmes/
- Arrêtés de 2019 (BO spécial n° 1 du 22-1-2019) : https://www.education.gouv.fr/bo/19/Special1/MENE1901577A.htm et https://www.education.gouv.fr/bo/19/Special1/MENE1901576A.htm

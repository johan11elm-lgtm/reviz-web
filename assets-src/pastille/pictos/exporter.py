# Exporte les dessins de icones.py, sous leur clé de code, dans icones.json.
import json
from icones import I
CLES = {'Maths':'maths','Français':'francais','Histoire':'histoire','Géographie':'geo','SVT':'svt','Physique-chimie':'physique','Technologie':'techno',
 'Sciences et techno':'sciences','Anglais':'anglais','Espagnol':'espagnol','Allemand':'allemand','Latin':'latin','Arts plastiques':'arts','Musique':'musique',
 'EMC':'emc','EPS':'eps','Philosophie':'philo','NSI':'nsi','SES':'ses','Quiz':'quiz','Contrôle':'copie','Flashcards':'cartes','Coach':'bulle','Trophée':'trophee',
 'Série':'flamme','Scan':'scan','Lecture':'livre','Soir':'lune','Écriture':'carnet','Diplôme':'toque','Triste':'nuage','Loupe':'loupe','Cible':'cible',
 'Coucou':'coucou','Haltère':'haltere','Étoile':'etoile','XP':'xp','Niveau':'niveau'}
assert set(CLES) == set(I), set(I) ^ set(CLES)
json.dump({CLES[k]: v for k, v in I.items()}, open('icones.json', 'w'), ensure_ascii=False, indent=1)

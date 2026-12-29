# CampusBot · Université Ibn Tofaïl

[Ouvrir le plan interactif](https://achrafelmzougui-maker.github.io/campusbot-isi/)

Projet de Web sémantique du Master ISI, Kénitra, 2026–2027. Mohamed Laaribi, Achraf Elmzougui, Hiba Sarhri et Naita Arrgaibi.

Un étudiant connaît son besoin, mais pas nécessairement le bâtiment à rejoindre. CampusBot interroge le graphe RDF pour trouver les lieux compatibles. Dijkstra choisit ensuite celui qui minimise la distance sur les passages ouverts dans les deux sens.

## Vue 3D

La carte démarre en 3D. Les boutons **2D** et **3D** permettent de changer le rendu sans perdre le trajet. Les flèches font tourner la scène, la boussole aligne le nord et le bouton en degrés change l’inclinaison. Sur ordinateur, le glissement avec le bouton droit permet une rotation libre. Le bouton **Suivre le trajet** lance une visite animée. Un second clic arrête la visite.

Le module `web/relief.js` construit des volumes par extrusion des 231 emprises de bâtiments de l’extrait OpenStreetMap. La caméra utilise une projection orthographique. Les hauteurs, déduites de la surface au sol par une règle illustrative, les ouvertures, les couleurs et la végétation en volume sont des approximations visuelles. Aucune hauteur n’est fournie pour ces bâtiments dans l’extrait. Le rendu ne modifie ni le graphe de circulation ni le calcul des distances.

## Carte géographique de Kénitra

La vue **Carte** ouvre le campus avec 24 repères. Le bouton **Campus** cadre la zone. Toucher un repère pour choisir **Partir d’ici** ou **Aller ici**. La liste « Je cherche » permet de sélectionner un besoin du modèle RDF ou directement une destination. Le bouton Google Maps ouvre un autre calcul entre les deux coordonnées, avec une connexion internet.

Le fichier `data/kenitra.json` est un extrait transformé de la [base OpenStreetMap](https://www.openstreetmap.org/way/452069378), © [les contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright). La base géographique adaptée dans ce dépôt reste disponible sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Emprise demandée en longitude et latitude, de (−6,598, 34,236) à (−6,577, 34,253). Les coordonnées locales sont en mètres, orientées est et sud. Chaque repère conserve son identifiant OSM. La position d’une surface correspond au centre de son rectangle englobant.

`web/geo.js` projette les repères sur les segments les plus proches de la composante principale des voies retenues. Il exécute Dijkstra dans le navigateur sur ces voies dans les deux sens, même en mode local. Les rues, dessertes et chemins sont issus des données cartographiques. Les accès explicitement privés ou interdits aux piétons sont exclus du routage selon leurs attributs. Les pointillés violets aux extrémités représentent des raccordements estimés en ligne droite, inclus dans la distance. Les accès réels, traversées et entrées restent à vérifier sur place. Les équipements et services du modèle RDF sont pédagogiques. La cantine est associée à la maison de l’étudiant pour les repas uniquement.

## Suivi de position

Dans **Carte**, toucher **Ma position** sur GitHub Pages en HTTPS ou sur localhost. Autoriser la localisation précise du navigateur. Le point bleu et son cercle indiquent la position et la précision estimées en 2D et 3D. À chaque mesure exploitable, le navigateur raccorde ce départ temporaire au réseau et recalcule la distance et la durée estimées. Le rythme des mesures dépend de l’appareil. Garder la page ouverte au premier plan.

Le trajet est suspendu si la position sort de l’emprise, se trouve à plus de 120 m des voies retenues, dépasse 100 m d’incertitude ou date d’au moins une minute. Un choix manuel permet toujours de préparer un trajet à distance. Les accès restent approximatifs.

**Arrêter le suivi**, choisir un autre départ, réinitialiser ou quitter la carte coupe le suivi. CampusBot n’enregistre aucun historique de localisation et ne transmet aucune position GPS. Pendant le suivi, le lien externe ouvre uniquement la destination. La visite animée est réservée aux départs manuels.

## Démonstration en une minute

Ouvrir **Démo** ou **Graphe** pour retrouver les valeurs de la présentation. Ces deux onglets partagent un scénario distinct. Les fermetures et la désactivation de l’imprimante s’appliquent uniquement à ce scénario.

1. Partir de l’Université Ibn Tofaïl et chercher un laboratoire informatique avec imprimante. Le trajet passe par Doctorat et rejoint Sciences en **536,4 m**.
2. Ouvrir **Comprendre le calcul** puis **Voir les faits RDF**. Chimie et Sciences relèvent du département informatique. Seul Sciences déclare une imprimante.
3. Choisir **Fermer e02**. Le trajet passe par Formation et Chimie et atteint Sciences en **814,5 m**. Le passage fermé est exclu dans les deux sens.
4. Passer à **Graphe** pour voir les poids. Dans **Simulation**, désactiver l’imprimante. La requête ne trouve plus de candidat.
5. Réinitialiser avec la flèche circulaire puis choisir École de commerce. La requête trouve Sciences, mais le départ est isolé.

On peut aussi toucher un lieu pour en partir ou un passage pour changer son état. Utiliser les boutons de zoom, faire glisser la carte ou la recentrer.

## Données et limites du scénario de soutenance

Plan pédagogique original, sans géolocalisation. Les 24 lieux, les affectations de services et les 32 passages forment un scénario simulé inspiré de la soutenance. Quatre lieux ne sont pas reliés. Les cinq poids marqués `demo` reproduisent les exemples arrondis du support, avec une précision au centimètre choisie pour la simulation. Les 27 autres poids sont fictifs. Aucune distance n’est certifiée sur le terrain. Les durées supposent 80 m/min et sont arrondies à la minute supérieure.

Le total s’obtient avant d’arrondir les segments affichés. Pour le détour, 350 + 199,44 + 265,02 donnent 814,46 m, soit 814,5 m. La position des bâtiments sur le dessin ne sert pas au calcul.

## Deux modes d’exécution

**Page autonome.** Ouvrir `docs/index.html` directement, même hors connexion. La page embarque le plan, les résultats RDFLib avec et sans imprimante et 1 584 trajets précalculés en Python (4 départs × 12 besoins × 33 configurations). Pour les autres départs, plusieurs fermetures ou une imprimante indisponible, le navigateur recalcule le trajet avec Dijkstra. Aucune requête Python ne s’exécute chez GitHub Pages.

**API locale.** Depuis la racine du projet avec Python 3.10 ou supérieur, exécuter dans un environnement virtuel activé.

```sh
python -m pip install -r requirements.txt
python campusbot.py
```

Ouvrir [le serveur local](http://127.0.0.1:8000/). Le serveur exécute les requêtes SPARQL avec RDFLib et calcule les trajets du scénario de soutenance à la demande. Les points d’accès sont `GET /api/carte`, `GET /api/catalogue` et `POST /api/itineraire`. Exemple de corps JSON pour simuler le détour.

```json
{
  "depart": "universite",
  "besoin": "laboratoire_avec_imprimante",
  "passages_fermes": ["e02"],
  "imprimante": true
}
```

La réponse contient `candidats`, `destination`, `etapes` et `distance` en mètres. Une distance nulle au sens JSON (`null`) indique l’absence de trajet. Une distance de 0 signifie que le départ répond déjà au besoin.

## Structure et vérification

- `data/ontologie.ttl` définit les classes et propriétés. `data/campus.ttl` déclare les faits. La simulation retire le triplet reliant le laboratoire à l’imprimante dans un second graphe en mémoire.
- `data/carte.json` contient les positions schématiques et les coûts.
- `moteur.py` regroupe les requêtes SPARQL et Dijkstra avec file de priorité.
- `web/` contient l’interface, le dessin SVG et le calcul complémentaire du navigateur.
- `generer_pages.py` assemble le HTML à publier depuis `main`, dossier `/docs`. Le relancer après toute modification.

```sh
python generer_pages.py
python -m unittest discover -s tests -v
```

Si Node.js est disponible, les tests comparent aussi les résultats Python et JavaScript sur 20 160 scénarios. Le navigateur ne nécessite aucune installation.

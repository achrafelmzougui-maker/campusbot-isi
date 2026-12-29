# CampusBot · Université Ibn Tofaïl

[Ouvrir le plan interactif](https://achrafelmzougui-maker.github.io/campusbot-isi/)

Projet de Web sémantique du Master ISI, Kénitra, 2026–2027. Mohamed Laaribi, Achraf Elmzougui, Hiba Sarhri et Naita Arrgaibi.

Un étudiant connaît son besoin, mais pas nécessairement le bâtiment à rejoindre. CampusBot interroge le graphe RDF pour trouver les lieux compatibles. Dijkstra choisit ensuite celui qui minimise la distance sur les passages ouverts dans les deux sens.

## Démonstration en une minute

1. Partir de l’Université Ibn Tofaïl et chercher un laboratoire informatique avec imprimante. Le trajet passe par Doctorat et rejoint Sciences en **536,4 m**.
2. Ouvrir **Comprendre le calcul** puis **Voir les faits RDF**. Chimie et Sciences relèvent du département informatique. Seul Sciences déclare une imprimante.
3. Choisir **Fermer e02**. Le trajet passe par Formation et Chimie et atteint Sciences en **814,5 m**. Le passage fermé est exclu dans les deux sens.
4. Passer à **Graphe** pour voir les poids. Dans **Simulation**, désactiver l’imprimante. La requête ne trouve plus de candidat.
5. Réinitialiser avec la flèche circulaire puis choisir École de commerce. La requête trouve Sciences, mais le départ est isolé.

On peut aussi toucher un lieu pour en partir ou un passage pour changer son état. Utiliser les boutons de zoom, faire glisser la carte ou la recentrer.

## Données et limites

Plan pédagogique original, sans géolocalisation. Les 24 lieux, les affectations de services et les 32 passages forment un scénario simulé inspiré de la soutenance. Quatre lieux ne sont pas reliés. Les cinq poids marqués `demo` reproduisent les exemples arrondis du support, avec une précision au centimètre choisie pour la simulation. Les 27 autres poids sont fictifs. Aucune distance n’est certifiée sur le terrain. Les durées supposent 80 m/min et sont arrondies à la minute supérieure.

Le total s’obtient avant d’arrondir les segments affichés. Pour le détour, 350 + 199,44 + 265,02 donnent 814,46 m, soit 814,5 m. La position des bâtiments sur le dessin ne sert pas au calcul.

## Deux modes d’exécution

**Page autonome.** Ouvrir `docs/index.html` directement, même hors connexion. La page embarque le plan, les résultats RDFLib avec et sans imprimante et 1 584 trajets précalculés en Python (4 départs × 12 besoins × 33 configurations). Pour les autres départs, plusieurs fermetures ou une imprimante indisponible, le navigateur recalcule le trajet avec Dijkstra. Aucune requête Python ne s’exécute chez GitHub Pages.

**API locale.** Depuis la racine du projet avec Python 3.10 ou supérieur, exécuter dans un environnement virtuel activé.

```sh
python -m pip install -r requirements.txt
python campusbot.py
```

Ouvrir [le serveur local](http://127.0.0.1:8000/). Le serveur exécute les requêtes SPARQL avec RDFLib et calcule chaque trajet à la demande. Les points d’accès sont `GET /api/carte`, `GET /api/catalogue` et `POST /api/itineraire`. Exemple de corps JSON pour simuler le détour.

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

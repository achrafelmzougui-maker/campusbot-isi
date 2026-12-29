"""Résolution indépendante du transport HTTP. Les coûts internes sont en centimètres."""
from heapq import heappop, heappush
from pathlib import Path
import json
from rdflib import Graph, Namespace

BASE = Path(__file__).resolve().parent
CARTE = json.loads((BASE / "data/carte.json").read_text(encoding="utf8"))
LIEUX = {n["id"] for n in CARTE["lieux"]}
PASSAGES = {e["id"] for e in CARTE["passages"]}
NS = Namespace("https://exemple.org/campus/")
BESOINS = {
    "laboratoire_avec_imprimante": ("Labo informatique avec imprimante",
        "?lieu a :Laboratoire ;\n        :appartientA :DepartementInformatique ;\n        :contient ?eq .\n  ?eq a :Imprimante ."),
    "laboratoire": ("Trouver un laboratoire", "?lieu a :Laboratoire ."),
    "informatique": ("Laboratoire informatique", "?lieu a :Laboratoire ;\n        :appartientA :DepartementInformatique ."),
    "imprimer": ("Imprimer un document", "?lieu :contient ?eq .\n  ?eq a :Imprimante .")
}
for service, titre in [
    ("Revision", "Réviser au calme"), ("Repas", "Prendre un repas"),
    ("Conference", "Assister à une conférence"), ("Sport", "Faire du sport"),
    ("Scolarite", "Faire une démarche administrative"), ("Transport", "Prendre le bus"),
    ("Soins", "Trouver l’infirmerie"), ("Logement", "Trouver une résidence")
]:
    BESOINS[service.lower()] = (titre, f"?lieu :proposeService :{service} .")

def requete(besoin):
    motif = BESOINS[besoin][1]
    return f"PREFIX : <{NS}>\nSELECT DISTINCT ?lieu WHERE {{\n  {motif}\n}}\nORDER BY ?lieu"

def charger(disponible=True):
    graphe = Graph()
    for nom in ("ontologie", "campus"):
        graphe.parse((BASE / f"data/{nom}.ttl").as_uri(), format="turtle")
    if not disponible:
        graphe.remove((NS.sciences, NS.contient, NS.Imprimante1))
    return graphe

GRAPHES = {mode: charger(mode) for mode in (True, False)}

def filtrer(besoin, disponible=True):
    lignes = GRAPHES[disponible].query(requete(besoin))
    return [str(r.lieu).removeprefix(str(NS)) for r in lignes]

def trajet(depart, candidats, fermes=()):
    """Arrêt au premier candidat extrait à coût minimal."""
    voisins = {k: [] for k in LIEUX}
    for e in CARTE["passages"]:
        if e["id"] in fermes:
            continue
        a, b, poids = e["de"], e["vers"], round(e["m"] * 100)
        voisins[a].append((b, poids))
        voisins[b].append((a, poids))
    file = [(0, depart)]
    cout = {depart: 0}
    parent = {}
    while file:
        d, lieu = heappop(file)
        if d != cout[lieu]:
            continue
        if lieu in candidats:
            chemin = [lieu]
            while chemin[-1] in parent:
                chemin.append(parent[chemin[-1]])
            return dict(destination=lieu, etapes=chemin[::-1], distance=d/100)
        for v, poids in voisins[lieu]:
            if d + poids < cout.get(v, float("inf")):
                parent[v] = lieu
                cout[v] = d + poids
                heappush(file, (cout[v], v))
    return dict(destination=None, etapes=[], distance=None)

def resoudre(req):
    if not isinstance(req, dict):
        raise ValueError("Objet JSON attendu")
    lieu, cle = req.get("depart"), req.get("besoin")
    actif, fermes = req.get("imprimante", True), req.get("passages_fermes", [])
    if not isinstance(lieu, str) or lieu not in LIEUX:
        raise ValueError("Départ inconnu")
    if not isinstance(cle, str) or cle not in BESOINS:
        raise ValueError("Besoin inconnu")
    if type(actif) is not bool or not isinstance(fermes, list) or any(
        not isinstance(f, str) or f not in PASSAGES for f in fermes
    ):
        raise ValueError("Simulation incorrecte")
    possibles = filtrer(cle, actif)
    return dict(candidats=possibles, **trajet(lieu, possibles, fermes))

def faits(graphe):
    """Triplets utiles pour expliquer la sélection, regroupés par sujet."""
    return {
        lieu: sorted(f":{lieu} {pred.n3(graphe.namespace_manager)} {obj.n3(graphe.namespace_manager)} ."
                     for pred, obj in graphe.predicate_objects(NS[lieu])
                     if str(obj).startswith(str(NS)))
        for lieu in sorted(LIEUX | {"Imprimante1"})
    }

def catalogue():
    return dict(geo=json.loads((BASE / "data/kenitra.json").read_text(encoding="utf8")),
                carte=CARTE, faits=faits(GRAPHES[True]), besoins={
        k: dict(nom=titre, sparql=requete(k), avec=filtrer(k), sans=filtrer(k, False))
        for k, (titre, _) in BESOINS.items()
    })

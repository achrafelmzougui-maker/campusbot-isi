"""Assemble la page hors ligne, sans CDN ni serveur Python à l'exécution."""
import json
from moteur import BASE, PASSAGES, catalogue, trajet

DEPARTS = ("universite", "bibliotheque", "vie_etudiante", "sciences")

def generer():
    donnees = catalogue()
    cache = {}
    for lieu in DEPARTS:
        for cle, b in donnees["besoins"].items():
            for blocage in [""] + sorted(PASSAGES):
                rep = trajet(lieu, b["avec"], [blocage])
                cache[f"{lieu}/{cle}/{blocage}"] = [rep["etapes"], rep["distance"]]
    donnees["cache"] = cache
    web = BASE / "web"
    lire = lambda nom: (web / nom).read_text(encoding="utf8")
    html = lire("index.html").replace('<link rel="stylesheet" href="ui.css">', '<style>'+lire("ui.css")+'</style>')
    contenu = json.dumps(donnees, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = html.replace("<!--DONNEES-->", '<script>window.CAMPUS='+contenu+'</script>')
    for js in ["trajet.js", "plan.js", "relief.js", "geo.js", "interface.js"]:
        html = html.replace(f'<script src="{js}"></script>', '<script>'+lire(js)+'</script>')
    cible = BASE / "docs" / "index.html"
    cible.parent.mkdir(exist_ok=True)
    cible.write_text(html, encoding="utf8")
    (cible.parent / ".nojekyll").touch()
    print(f"{len(cache)} scénarios exportés dans {cible}")

if __name__ == "__main__":
    generer()

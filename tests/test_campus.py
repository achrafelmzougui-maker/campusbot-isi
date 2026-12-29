import json
import shutil
import subprocess
import unittest
from moteur import BASE, CARTE, LIEUX, PASSAGES, BESOINS, charger, resoudre, filtrer, trajet
from rdflib import RDF
from moteur import NS

CLE = "laboratoire_avec_imprimante"

class CampusTest(unittest.TestCase):
    def test_styles_integres(self):
        html = (BASE / "docs/index.html").read_text(encoding="utf8")
        css = (BASE / "web/ui.css").read_text(encoding="utf8")
        self.assertIn("<style>" + css + "</style>", html)
        self.assertNotIn("document.getElementById", css)
        self.assertIn("i svg{width:19px;height:19px}", css)
        self.assertIn("@media(max-width:900px)", css)
        self.assertIn("display:grid", css)
        self.assertIn('width="19" height="19"', html)

    def test_structure(self):
        self.assertEqual((len(LIEUX), len(PASSAGES), len(BESOINS)), (24,32,12))
        self.assertEqual({str(s).removeprefix(str(NS)) for s in charger().subjects(RDF.type, NS.Lieu)}, LIEUX)
        relies = set()
        for e in CARTE["passages"]:
            self.assertGreater(e["m"], 0)
            relies.update((e["de"],e["vers"]))
        self.assertTrue(relies <= LIEUX)
        self.assertEqual(len(LIEUX - relies), 4)
        for n in relies:
            self.assertIsNotNone(trajet("universite", [n])["distance"])

    def test_semantique(self):
        self.assertEqual(filtrer("informatique"), ["chimie","sciences"])
        self.assertEqual(filtrer(CLE), ["sciences"])
        self.assertFalse(filtrer(CLE, False))
        self.assertEqual(filtrer(CLE), ["sciences"])

    def test_demo(self):
        req = dict(depart="universite", besoin=CLE)
        r = resoudre(req)
        self.assertEqual(r["etapes"], ["universite","doctorat","sciences"])
        self.assertEqual(round(r["distance"],1), 536.4)
        r = resoudre(dict(req, passages_fermes=["e02"]))
        self.assertEqual(r["etapes"], ["universite","formation","chimie","sciences"])
        self.assertEqual(round(r["distance"],1), 814.5)
        self.assertEqual(trajet("sciences", ["universite"], ["e02"])["distance"], r["distance"])

    def test_exceptions(self):
        for lieu in ["education","medecine","commerce","technologie"]:
            self.assertIsNone(trajet(lieu, ["sciences"])["destination"])
        self.assertIsNone(trajet("universite", ["sciences"], PASSAGES)["distance"])
        self.assertEqual(trajet("sciences", ["sciences"])["distance"], 0)
        self.assertIsNone(trajet("sciences", [])["destination"])
        self.assertEqual(resoudre(dict(depart="residence",besoin="repas"))["destination"], "cafe")
        with self.assertRaises(ValueError):
            resoudre(dict(depart="universite",besoin=CLE,passages_fermes=["inconnu"]))

    @unittest.skipUnless(shutil.which("node"), "Node.js facultatif pour le test croisé")
    def test_parite_pages(self):
        html = (BASE/"docs/index.html").read_text(encoding="utf8")
        data = json.loads(html.split("window.CAMPUS=",1)[1].split("</script>",1)[0])
        self.assertEqual(len(data["cache"]), 1584)
        self.assertEqual(data["carte"], CARTE)
        cas = []
        for cle in BESOINS:
            for actif in (True,False):
                eligibles = filtrer(cle,actif)
                self.assertEqual(data["besoins"][cle]["avec" if actif else "sans"], eligibles)
                for lieu in sorted(LIEUX):
                    for fermes in [[]] + [[p] for p in sorted(PASSAGES)] + [["e01","e02"],sorted(PASSAGES)]:
                        r = trajet(lieu, eligibles, fermes)
                        cas.append([lieu,cle,actif,fermes,r["etapes"],r["distance"]])
        code = (BASE/"web/trajet.js").read_text(encoding="utf8") + """
const [data, cas] = JSON.parse(require('fs').readFileSync(0,'utf8'));
for (const [depart,besoin,imprimante,passages_fermes,path,distance] of cas) {
  const r = statique(data,{depart,besoin,imprimante,passages_fermes});
  if (r.distance !== distance || JSON.stringify(r.etapes)!==JSON.stringify(path))
    throw Error(JSON.stringify({depart,besoin,imprimante,passages_fermes,path,distance,r}));
}
console.log(cas.length + " scénarios concordants");
"""
        subprocess.run(["node","-e",code], input=json.dumps([data,cas]).encode(), check=True)

    @unittest.skipUnless(shutil.which("node"), "Node.js pour le routage géographique")
    def test_carte_geographique(self):
        geo = json.loads((BASE/"data/kenitra.json").read_text(encoding="utf8"))
        self.assertEqual(len({p["osm"] for p in geo["places"]}), 24)
        code = (BASE/"web/geo.js").read_text(encoding="utf8") + """
const data=JSON.parse(require('fs').readFileSync(0,'utf8')), g=reseau(data);
const results={};
for(const a of Object.keys(g.marks)) {
  for(const b of Object.keys(g.marks)) {
    const r=g.route(a,[b]);
    if(!r.dest || (a===b ? r.distance!==0 : r.distance<=0)) throw Error(a+' / '+b);
    const sum=r.legs.reduce((n,l)=>n+l.m,r.first+r.last);
    if(a!==b && Math.abs(sum-r.distance)>1e-4) throw Error('Longueur incohérente');
    if(Math.abs(results[b+'>'+a]-r.distance)>1e-4) throw Error('Trajet asymétrique');
    results[a+'>'+b]=r.distance;
  }
}
if(Math.round(results['universite>sciences'])!==556) throw Error('Trajet initial à contrôler');
console.log(Object.keys(results).length + ' couples de repères vérifiés');
"""
        subprocess.run(["node","-e",code], input=json.dumps(geo).encode(), check=True)

"""Serveur de démonstration sur l'interface locale uniquement."""
from http.server import HTTPServer, SimpleHTTPRequestHandler
import json
from moteur import BASE, CARTE, catalogue, resoudre

class Campus(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE/"web"), **kwargs)

    def repondre(self, obj, statut=200):
        flux = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(statut)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(flux)))
        self.end_headers()
        self.wfile.write(flux)

    def do_GET(self):
        if self.path == "/api/catalogue":
            self.repondre(catalogue())
        elif self.path == "/api/carte":
            self.repondre(CARTE)
        else:
            super().do_GET()

    def do_POST(self):
        if self.path != "/api/itineraire":
            return self.send_error(404)
        try:
            taille = int(self.headers.get("Content-Length", 0))
            if not 0 < taille <= 8192:
                raise ValueError("Taille incorrecte")
            self.repondre(resoudre(json.loads(self.rfile.read(taille))))
        except (ValueError, RecursionError) as exc:
            self.repondre({"erreur": str(exc)}, 400)

if __name__ == "__main__":
    print("CampusBot — http://127.0.0.1:8000")
    HTTPServer(("127.0.0.1", 8000), Campus).serve_forever()

// Même unité entière et même ordre de départage que dans moteur.py.
function chemin(carte, depart, candidats, fermes) {
  const ouverts = carte.passages.filter(e => !fermes.includes(e.id));
  const cout = new Map([[depart, 0]]), parent = new Map();
  const reste = new Set(carte.lieux.map(n => n.id));
  while (reste.size) {
    const u = [...reste].filter(x => cout.has(x)).sort((a,b) =>
      cout.get(a)-cout.get(b) || (a<b ? -1 : 1))[0];
    if (!u) break;
    reste.delete(u);
    if (candidats.includes(u)) {
      const etapes = [u];
      while (parent.has(etapes[0])) etapes.unshift(parent.get(etapes[0]));
      return [etapes, cout.get(u)/100];
    }
    for (const e of ouverts) {
      const v = e.de === u ? e.vers : e.vers === u ? e.de : null;
      if (!reste.has(v)) continue;
      const d = cout.get(u) + Math.round(100*e.m);
      if (d < (cout.get(v) ?? Infinity)) {
        cout.set(v,d);
        parent.set(v,u);
      }
    }
  }
  return [[],null];
}

function statique(data, req) {
  const {depart,besoin,imprimante,passages_fermes:fermes} = req;
  const candidats = data.besoins[besoin][imprimante ? "avec" : "sans"];
  const hit = imprimante && fermes.length <= 1 && data.cache[depart+"/"+besoin+"/"+(fermes[0]||"")];
  const [etapes,distance] = hit || chemin(data.carte,depart,candidats,fermes);
  return {candidats,etapes,distance,destination:etapes.at(-1)??null,
    mode:hit ? "Scénario précalculé en Python" : "Calcul dans le navigateur"};
}

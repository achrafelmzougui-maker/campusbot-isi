const $=id=>document.getElementById(id);
const glyphs={
  info:'M12 11v6m0-10v.2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  sliders:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  undo:'M3 4v6h6M3 10a9 9 0 1 1 2 9',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 1v4m0 14v4M1 12h4m14 0h4m-8 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  down:'M6 9l6 6 6-6', right:'M9 6l6 6-6 6', go:'M3 11 21 3l-8 18-2-8Z M11 13 21 3',
  plan:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3Zm7-3v15m6-12v15',
  block:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M5 5l14 14',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  nodes:'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0m14 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0M10 8l-4 7m8-7 4 7M8 18h8',
  walk:'M15 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M5 12l2-4 5-1 3 5 4 1m-7-6-2 7 5 3 1 5m-6-8-2 5-4 3'
};
const icon=k=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
document.querySelectorAll('i[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
const metres=m=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(m)+' m';
const modal=$('modal');
function openBox(title,html) {
  $('title').textContent=title;$('body').innerHTML=html;modal.showModal();modal.scrollTop=0;
}
$('close').onclick=()=>modal.close();
async function run(){
  const data=window.CAMPUS||await fetch('/api/catalogue').then(r=>r.json());
  const {carte,besoins}=data, places=Object.fromEntries(carte.lieux.map(n=>[n.id,n]));
  const name=k=>places[k].nom;
  const edge=(a,b)=>carte.passages.find(e=>(e.de===a&&e.vers===b)||(e.de===b&&e.vers===a));
  const start=$('start'),need=$('need'),closed=new Set();
  for(const p of carte.lieux)start.add(new Option(p.nom,p.id));
  start.value="universite";
  for(const [key,b] of Object.entries(besoins))need.add(new Option(b.nom,key));
  let printer=true,net=false,seq=0,current=null;
  const paint=()=>{if(current)renderPlan(carte,places,current.rep,current.req,net)};
  function switchView(v) {
    net=v;
    $('draw').setAttribute('aria-pressed',!v);
    $('graph').setAttribute('aria-pressed',v);paint();
  }
  function directions(rep) {
    if(!rep.candidats.length) return '<h2>Aucun lieu compatible</h2><p>L’imprimante des sciences est désactivée. Réactivez-la dans Simulation ou choisissez un autre besoin.</p>';
    if(!rep.destination) return '<h2>Aucun trajet possible</h2><p>Des lieux répondent au besoin, mais aucun passage ouvert ne permet de les rejoindre depuis ce départ.</p>';
    const steps=rep.etapes.map((p,i)=>
      (i?`<div class="leg">${metres(edge(rep.etapes[i-1],p).m)}</div>`:'')+`<div class="way">${name(p)}</div>`).join('');
    return `<span class="eyebrow">${rep.distance?'Trajet le plus court':'Vous êtes déjà sur place'}</span>
    <div class="metric"><strong>${metres(rep.distance)}</strong><span class="badge"><i>${icon('walk')}</i>${Math.ceil(rep.distance/80)} min</span></div><div>${steps}</div>`;
  }
  async function update(recenter=true){
    const id=++seq;
    const req={depart:start.value,besoin:need.value,passages_fermes:[...closed],imprimante:printer};
    const altered=closed.size+Number(!printer);
    $('count').textContent=altered||'';
    $('shortcut').querySelector('span').textContent=closed.has('e02')?'Rouvrir e02':'Fermer e02';
    $('shortcut').setAttribute('aria-pressed',closed.has('e02'));
    $('explain').disabled=true;
    try {
      let rep;
      if(window.CAMPUS) rep=statique(data,req);
      else {
        const r=await fetch('/api/itineraire',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req)});
        if(!r.ok)throw new Error('API');
        rep=await r.json();rep.mode='Calcul en direct avec Python et RDFLib';
      }
      if(id!==seq)return;
      current={rep,req};
      $('answer').innerHTML=directions(rep);$('explain').disabled=false;
      paint();
      if(recenter)focusMap(rep.etapes.length?rep.etapes:[req.depart],places);
    } catch(err) {
      if(id!==seq)return;
      current=null;map.innerHTML='';$('answer').textContent='Calcul indisponible. Vérifiez le serveur local et réessayez.';console.error(err);
    }
  }
  function toggle(id){if(closed.has(id)) closed.delete(id);else closed.add(id);return update(false)}
  start.onchange=need.onchange=()=>update();
  $('go').onclick=async()=>{
    await update();
    if(innerWidth<=900) frame.scrollIntoView({behavior:'smooth',block:'start'});
    else if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('answer').animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:350});
  };
  $('reset').onclick=()=>{start.value='universite';need.selectedIndex=0;printer=true;closed.clear();switchView(false);update()};
  $('draw').onclick=()=>switchView(false);
  $('graph').onclick=()=>switchView(true);
  $('shortcut').onclick=()=>toggle('e02');
  map.onclick=e=>{
    if(prevent)return;
    const node=e.target.closest('[data-place]'), link=e.target.closest('[data-edge]');
    if(node){start.value=node.dataset.place;update()}
    else if(link)toggle(link.dataset.edge);
  };
  $('explain').onclick=()=>{
    if(!current)return;
    const {rep,req}=current;
    const b=besoins[req.besoin];
    const parts=rep.etapes.slice(1).map((p,i)=>edge(rep.etapes[i],p));
    openBox('Comprendre le calcul',`
      <h3>1. Filtrer les lieux avec SPARQL</h3>
      <p>${b.nom}. La requête porte sur le graphe RDF du campus.</p><pre id="query"></pre>
      <b>${rep.candidats.length} lieu${rep.candidats.length===1?'':'x'} compatible${rep.candidats.length===1?'':'s'}</b>
      <p>${rep.candidats.map(name).join(' · ')||'Aucun résultat'}</p>
      ${req.besoin==='laboratoire_avec_imprimante'?'<p>Le laboratoire de chimie ne déclare aucune imprimante. '+(printer?'Celui des sciences déclare Imprimante1.':'L’imprimante des sciences est désactivée.')+'</p>':''}
      <details><summary>Voir les faits RDF</summary><pre id="facts"></pre></details>
      <h3>2. Chercher le plus court chemin</h3>
      <p>Dijkstra explore les lieux par distance croissante depuis le départ. Il s’arrête au premier candidat atteint à coût minimal.</p>
      ${closed.size?'<p>Passages exclus dans les deux sens · '+[...closed].join(', ')+'</p>':''}
      ${parts.map(p=>`<div class="row"><span>${p.id} · ${places[p.de].court} ↔ ${places[p.vers].court}</span><b>${p.m.toLocaleString('fr-FR')} m</b></div>`).join('')}
      <p>${rep.destination?name(rep.destination)+' · '+metres(rep.distance)+'. Le total est arrondi après la somme. Temps à pied estimé à 80 m/min.':rep.candidats.length?'Aucun candidat accessible.':'Aucun lieu à rejoindre.'}</p>
      <small>${rep.mode} · Données pédagogiques</small>`);
    $('query').textContent=b.sparql;
    const subjects = ['imprimer','laboratoire_avec_imprimante'].includes(req.besoin)
      ? ['chimie','sciences','Imprimante1'] : rep.candidats;
    $('facts').textContent=subjects.flatMap(k=>data.faits[k])
      .filter(line=>req.imprimante||!line.includes(':contient :Imprimante1')).join('\n');
  };
  $('settings').onclick=()=>{
    openBox('Simulation',`<p>Modifiez les conditions du campus. Le trajet se recalcule automatiquement.</p>
    <label class="row">Imprimante des sciences disponible<input type="checkbox" id="printer" ${printer?'checked':''}></label>
    <h3>Passages fermés</h3><p>Cochez les liaisons à exclure dans les deux sens.</p><button class="primary" id="done">Afficher le résultat</button>
    ${[...carte.passages].sort((a,b)=>a.id.localeCompare(b.id)).map(p=>`<label class="row">${p.id} · ${places[p.de].court} ↔ ${places[p.vers].court}<input type="checkbox" value="${p.id}" ${closed.has(p.id)?'checked':''}></label>`).join('')}`);
    $('printer').onchange=e=>{printer=e.target.checked;update()};
    $('body').querySelectorAll('input[value]').forEach(el=>el.onchange=()=>toggle(el.value));
    $('done').onclick=()=>modal.close();
  };
  $('about').onclick=()=>openBox('CampusBot',`
   <p>Université Ibn Tofaïl · Kénitra<br>Master ISI · Web sémantique · 2026–2027</p>
   <h3>Explorer le plan</h3><p>Choisissez un lieu de départ et un besoin. Touchez un bâtiment pour changer de départ, ou un passage pour le fermer et le rouvrir. Utilisez + et − pour zoomer et faites glisser le plan.</p>
   <h3>Reproduire la démonstration</h3><p>Réinitialisez l’itinéraire. Fermez e02 entre Doctorat et Sciences pour comparer les deux chemins. Dans Simulation, désactivez ensuite l’imprimante et observez le résultat SPARQL.</p>
   <h3>Portée du modèle</h3><p>24 lieux, 32 liaisons et 12 besoins. Les quatre lieux en pointillés restent sans liaison. Le plan est fictif. Cinq distances reproduisent l’exemple de la soutenance, les autres sont simulées. Ce prototype ne fournit pas de guidage réel.</p>
   <h3>Équipe</h3><p>Mohamed Laaribi · Achraf Elmzougui<br>Hiba Sarhri · Naita Arrgaibi</p>`);
  await update();
}
run().catch(err=>{$('answer').textContent='Ouvrez docs/index.html ou démarrez le serveur Python.';console.error(err)});

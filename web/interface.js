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
  let printer=true,net=false,seq=0,current=null;
  const paint=()=>{if(current)renderPlan(carte,places,current.rep,current.req,net)};
  const geo=data.geo, campus=campusMap(geo,selectMarker), geoNames=campus.marks;
  let physical=true, trip=null;
  const saves={geo:['universite','laboratoire_avec_imprimante'],demo:['universite','laboratoire_avec_imprimante']};
  const coords=p=>[(geo.origin[0]-p.y/geo.metresPerDegree[0]).toFixed(6),(geo.origin[1]+p.x/geo.metresPerDegree[1]).toFixed(6)].join(',');
  const format=m=>Math.round(m).toLocaleString('fr-FR')+' m';
  function menus(){
    start.replaceChildren();need.replaceChildren();
    const ls=physical?geo.places:carte.lieux;
    for(const p of ls)start.add(new Option(p.nom,p.id));
    const group=document.createElement('optgroup');group.label='Par besoin';
    for(const [k,b] of Object.entries(besoins))group.append(new Option(b.nom,k));
    need.append(group);
    if(physical){
      const sites=document.createElement('optgroup');sites.label='Par destination';
      for(const p of ls.slice().sort((a,b)=>a.nom.localeCompare(b.nom,'fr')))sites.append(new Option(p.nom,'@'+p.id));
      need.append(sites);
    }
    [start.value,need.value]=physical?saves.geo:saves.demo;
  }
  function selectMarker(id){
    const p=geoNames[id];
    openBox(p.nom,`<p>Repère du campus · Kénitra</p><p><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/${p.osm}">Voir sur OpenStreetMap ↗</a></p>
      <div class="pair"><button id="departHere">Partir d’ici</button><button id="goHere">Aller ici</button></div>`);
    $('departHere').onclick=()=>{modal.close();stopGPS();start.value=id;update()};
    $('goHere').onclick=()=>{modal.close();need.value='@'+id;update()};
  }
  const locate=$('locate'),info=$('gpsInfo');
  let tracking=null;
  function statusGPS(message,live=false){
    info.classList.toggle('live',live);
    info.textContent=message;
  }
  function stopGPS(message=''){
    const session=tracking;
    tracking=null;
    if(session){
      clearTimeout(session.expiry);
      if(session.watch!=null)navigator.geolocation.clearWatch(session.watch);
      if(start.value==='gps')start.value=session.manual;
      session.option.remove();
      campus.clearGPS();
      locate.setAttribute('aria-pressed','false');
      locate.querySelector('span').textContent='Ma position';
    }
    statusGPS(message);
  }
  function waitGPS(message,outside=false){
    tracking.outside=outside;
    tracking.fix=null;
    trip=null;
    campus.clearGPS();
    statusGPS(message);
    $('explain').disabled=true;
    if(outside){showOutside();return}
    $('answer').innerHTML='<h2>En attente du signal</h2><p>Le trajet apparaîtra dès que votre position sera assez précise sur le campus. Pour partir d’un autre lieu, choisissez-le dans la liste.</p>';
  }
  function showOutside(){
    const ids=targets(need.value);
    const target=ids.length===1?geoNames[ids[0]]:geoNames.universite;
    const url='https://www.google.com/maps/dir/?api=1&destination='+coords(target)+'&travelmode=walking';
    $('answer').innerHTML=`<h2>Hors du réseau du campus</h2>
      <p>Choisissez un départ sur la carte ou ouvrez Google Maps pour rejoindre le lieu ci-dessous. Seule la destination est transmise.</p>
      <a class="external" href="${url}" rel="noopener noreferrer" target="_blank">${target.nom} · Google Maps ↗</a>`;
  }
  function startGPS(){
    if(!window.isSecureContext||!navigator.geolocation){
      statusGPS('Localisation indisponible. Ouvrez la carte en HTTPS dans votre navigateur.');
      return;
    }
    const option=new Option('Ma position · en direct','gps');
    const session=tracking={manual:start.value,option,fix:null};
    start.add(option,0);start.value='gps';
    locate.setAttribute('aria-pressed','true');
    locate.querySelector('span').textContent='Arrêter le suivi';
    waitGPS('Autorisez la localisation. Votre position reste dans le navigateur.');
    const fail=message=>{stopGPS(message);update()};
    function receive({coords,timestamp}){
      if(tracking!==session)return;
      const {latitude:lat,longitude:lon,accuracy}=coords;
      const age=Math.max(0,Date.now()-timestamp);
      clearTimeout(session.expiry);
      if(![lat,lon,accuracy,age].every(Number.isFinite)||age>=60000||accuracy<0){
        waitGPS('Position expirée. Recherche d’un nouveau signal…');return;
      }
      if(accuracy>100){
        waitGPS('Précision insuffisante (± '+format(accuracy)+'). Activez la position précise.');return;
      }
      if(lat<34.236||lat>34.253||lon< -6.598||lon> -6.577){
        waitGPS('Hors zone. Le suivi couvre uniquement le campus de Kénitra et ses abords.',true);return;
      }
      const first=!session.fix;
      session.fix={id:'gps',nom:'Ma position',accuracy,
        x:(lon-geo.origin[1])*geo.metresPerDegree[1],
        y:(geo.origin[0]-lat)*geo.metresPerDegree[0]};
      statusGPS('En direct · ± '+format(accuracy)+' · '+new Date(timestamp).toLocaleTimeString('fr-FR'),true);
      session.expiry=setTimeout(()=>{
        if(tracking===session)waitGPS('Dernière position trop ancienne. Recherche du signal…');
      },60000-age);
      update(first);
    }
    function error(e){
      if(tracking!==session)return;
      if(e.code===1)fail('Accès refusé. Autorisez la localisation dans votre navigateur puis réessayez.');
      else if(!session.fix)waitGPS('Signal indisponible. Vérifiez la localisation de votre appareil. Nouvelle tentative en cours…');
    }
    try{
      session.watch=navigator.geolocation.watchPosition(receive,error,
        {enableHighAccuracy:true,maximumAge:0,timeout:20000});
    }catch{fail('Localisation indisponible sur cet appareil.')}
  }
  locate.onclick=()=>{
    if(tracking){stopGPS();update()}
    else if(physical)startGPS();
  };
  window.addEventListener('pagehide',()=>{if(tracking){stopGPS();update()}});

  function targets(key){
    // La cantine n’est associée à la maison de l’étudiant que pour les repas.
    return key.startsWith('@')?[key.slice(1)]:besoins[key].avec.filter(k=>geoNames[k] && !(key==='revision' && k==='vie_etudiante'));
  }
  function geoRoute(recenter){
    if(tracking&&!tracking.fix){
      if(tracking.outside)showOutside();
      return;
    }
    const from=start.value,key=need.value,ids=targets(key);
    trip=campus.compute(from,ids,tracking?.fix,recenter);
    if(!trip){waitGPS('Position trop éloignée des voies du campus. Rapprochez-vous du réseau cartographié.',true);return}
    const {dest,distance,legs}=trip;
    $('explain').disabled=false;
    if(!dest){$('answer').innerHTML='<h2>Trajet indisponible</h2><p>Aucun candidat relié dans cet extrait.</p>';return}
    const origin=geoNames[from],target=geoNames[dest];
    const url=(tracking||from===dest)?'https://www.google.com/maps/search/?api=1&query='+coords(target):
      'https://www.google.com/maps/dir/?api=1&origin='+coords(origin)+'&destination='+coords(target)+'&travelmode=walking';
    const via=[...new Set(legs.filter(l=>l.m>=10).map(l=>l.road))].slice(0,2).join(' · ');
    $('answer').innerHTML=`<span class="eyebrow">${distance?'Trajet à pied estimé':'Vous êtes déjà sur place'}</span>
      <div class="metric"><strong>${format(distance)}</strong><span class="badge"><i>${icon('walk')}</i>${Math.ceil(distance/80)} min</span></div>
      <div>${distance?`<div class="way">${origin.nom}</div><div class="leg">${via||'À pied'}</div>`:''}<div class="way">${target.nom}</div></div>
      <small class="footnote">${distance?'Pointillés · accès approximatifs. ':''}${key.startsWith('@')?'Entrées à vérifier sur place.':'Services simulés pour le projet.'}</small>
      ${distance&&!tracking?'<button id="explore" type="button"><span class="playIcon"></span> Suivre le trajet</button>':''}
      <a class="external" href="${url}" rel="noopener" target="_blank">${tracking?'Voir la destination dans':'Ouvrir dans'} Google Maps ↗︎</a>`;
  }
  $('answer').addEventListener('click',e=>{
    if(e.target.closest('#explore')){
      if(innerWidth<=900)frame.scrollIntoView({block:'center'});
      campus.tour();
    }
  });
  function explainGeo(){
    const key=need.value,b=besoins[key];
    const {from,dest,first,last,legs,options}=trip;
    openBox('Calcul du trajet',`<h3>${b?'Lieux retenus par SPARQL':'Destination choisie'}</h3>
      ${options.map(([id,m])=>`<div class="row"><span>${geoNames[id].nom}</span><b>${format(m)}</b></div>`).join('')}
      ${b?'<p>Les services et équipements sont ceux de la démonstration. Les lieux sont filtrés sur le graphe RDF, puis rapprochés des repères disponibles sur cette carte.</p><details><summary>Voir la requête SPARQL</summary><pre id="query"></pre></details>':''}
      <h3>Chemin le plus court</h3>
      <p>Dijkstra explore les voies et les allées cartographiées dans cet extrait de Kénitra. Les pointillés relient chaque repère au segment le plus proche. Ces accès ne sont pas vérifiés.</p>
      ${from!==dest&&dest?[{road:'Accès estimé au départ',m:first},...legs,{road:'Accès estimé à l’arrivée',m:last}].map(l=>`<div class="row"><span>${l.road}</span><b>${metres(l.m)}</b></div>`).join(''):''}
      <p>Temps calculé à 80 m/min. Les restrictions d’accès et les travaux peuvent modifier le trajet. Google Maps recalcule son propre itinéraire.</p>
      <small>Les onglets Démo et Graphe utilisent le réseau pédagogique de la soutenance.</small>`);
    if(b)$('query').textContent=b.sparql;
  }
  const graphTools=['plus','minus','center'].map(id=>$(id).onclick);
  ['plus','minus','center'].forEach((id,i)=>$(id).onclick=()=>physical?
    (i===2?campus.focusRoute():campus.zoom(i===0?1.35:1/1.35)):graphTools[i]());
  $('overview').onclick=()=>campus.focusRoute(true);
  function setMode(real,graph=false){
    if(!real){stopGPS();campus.stop()}
    if(physical!==real){
      saves[physical?'geo':'demo']=[start.value,need.value];physical=real;menus();
    }
    document.body.classList.toggle('geographic',real);
    frame.classList.toggle('net',graph);
    $('modeLabel').textContent=real?'Kénitra · Hauteurs et distances estimées':'Scénario de soutenance · Distances simulées';
    $('geotab').setAttribute('aria-pressed',real);
    $('draw').setAttribute('aria-pressed',!real&&!graph);
    $('graph').setAttribute('aria-pressed',graph);
    net=graph;
    return update();
  }
  menus();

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
    if(physical){
      $('count').textContent='';
      geoRoute(recenter);
      return;
    }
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
  start.onchange=()=>{stopGPS();update()};
  need.onchange=()=>update();
  $('go').onclick=async()=>{
    await update();
    if(innerWidth<=900) frame.scrollIntoView({behavior:'smooth',block:'start'});
    else if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('answer').animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:350});
  };
  $('reset').onclick=()=>{stopGPS();start.value='universite';need.selectedIndex=0;printer=true;closed.clear();setMode(physical,net)};
  $('geotab').onclick=()=>setMode(true);
  $('draw').onclick=()=>setMode(false);
  $('graph').onclick=()=>setMode(false,true);
  $('shortcut').onclick=()=>toggle('e02');
  map.onclick=e=>{
    if(prevent)return;
    const node=e.target.closest('[data-place]'), link=e.target.closest('[data-edge]');
    if(node){start.value=node.dataset.place;update()}
    else if(link)toggle(link.dataset.edge);
  };
  $('explain').onclick=()=>{
    if(physical)return explainGeo();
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
    if(physical)setMode(false,true);
    openBox('Simulation · Graphe',`<p>Ces réglages concernent uniquement le graphe de démonstration. Pour revenir à la carte de Kénitra, choisissez Carte.</p>
    <label class="row">Imprimante des sciences disponible<input type="checkbox" id="printer" ${printer?'checked':''}></label>
    <h3>Passages fermés</h3><p>Cochez les liaisons à exclure dans les deux sens.</p><button class="primary" id="done">Afficher le résultat</button>
    ${[...carte.passages].sort((a,b)=>a.id.localeCompare(b.id)).map(p=>`<label class="row">${p.id} · ${places[p.de].court} ↔ ${places[p.vers].court}<input type="checkbox" value="${p.id}" ${closed.has(p.id)?'checked':''}></label>`).join('')}`);
    $('printer').onchange=e=>{printer=e.target.checked;update()};
    $('body').querySelectorAll('input[value]').forEach(el=>el.onchange=()=>toggle(el.value));
    $('done').onclick=()=>modal.close();
  };
  $('about').onclick=()=>openBox('CampusBot',`
   <p>Université Ibn Tofaïl · Kénitra<br>Master ISI · Web sémantique · 2026–2027</p>
   <h3>Campus de Kénitra en 3D</h3>
   <p>Les bâtiments suivent les contours OpenStreetMap. Les hauteurs sont estimées et les façades sont illustratives. Les flèches font tourner la vue et le bouton en degrés règle l’inclinaison. La boussole remet le nord en haut. Sur ordinateur, faites glisser le bouton droit pour orienter la carte.</p>
   <p>Touchez un repère pour partir de ce lieu ou le choisir comme destination. Le bouton Campus affiche toute la zone. Vous pouvez aussi rechercher un service pédagogique ou sélectionner un bâtiment dans la liste.</p>
   <p>Le fond, les voies et les repères proviennent des <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a> sous licence ODbL. Le plan est disponible hors connexion. Les services sont simulés et les accès aux bâtiments sont approximatifs.</p>
   <h3>Ma position</h3>
   <p>Autorisez la localisation pour partir du point bleu. Le cercle indique la précision estimée. La carte recalcule le trajet sur votre appareil à chaque nouvelle position exploitable. CampusBot ne conserve aucun historique et ne transmet pas vos coordonnées. En suivi, le lien Google Maps ouvre uniquement la destination.</p>
   <p>Le suivi est limité aux abords du campus. Pour le couper, touchez Arrêter le suivi, choisissez un autre départ ou quittez la carte.</p>
   <h3>Démo et Graphe</h3><p>Choisissez un lieu de départ et un besoin. Touchez un bâtiment pour changer de départ, ou un passage pour le fermer et le rouvrir. Utilisez + et − pour zoomer et faites glisser le plan.</p>
   <h3>Reproduire la démonstration</h3><p>Choisissez Graphe, puis réinitialisez l’itinéraire. Fermez e02 entre Doctorat et Sciences pour comparer les deux chemins. Dans Simulation, désactivez ensuite l’imprimante et observez le résultat SPARQL.</p>
   <h3>Portée du modèle</h3><p>24 lieux, 32 liaisons et 12 besoins. Les quatre lieux en pointillés restent sans liaison. Seul le schéma de démonstration est fictif. Cinq distances reproduisent l’exemple de la soutenance, les autres sont simulées. Ce prototype ne fournit pas de guidage réel.</p>
   <h3>Équipe</h3><p>Mohamed Laaribi · Achraf Elmzougui<br>Hiba Sarhri · Naita Arrgaibi</p>`);
  await update();
}
run().catch(err=>{$('answer').textContent='Ouvrez docs/index.html ou démarrez le serveur Python.';console.error(err)});

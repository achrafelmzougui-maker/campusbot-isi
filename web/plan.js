// Illustration vectorielle originale. Les positions à l'écran ne déterminent pas les coûts.
const map = document.querySelector('#map');
const frame = document.querySelector('.atlas');
const svgLine = (a,b) => 'M'+a.x+' '+a.y+'L'+b.x+' '+b.y;
const repeat = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
const txt = (x,y,s,c='#263c50',size=16,extra='') =>
  `<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-size="${size}" ${extra}>${s}</text>`;
function architecture(type,idx) {
  const dark = ['#577990','#8274ba','#ad7256','#4c9897'][idx%4];
  const roof = ['#a2bcd0','#c1b9ec','#f4b28b','#82cbc4'][idx%4];
  // Assemblage de volumes en projection cavalière
  function block(x,y,w,h,d=11,color=roof) {
    const windows = Math.floor(w/11);
    return `<g transform="translate(${x},${y})">
    <path d="M0 0h${w}l${d} -${d}h-${w}Z" fill="#496d6340" transform="translate(6 5)"/>
    <path d="M0 0v-${h}h${w}v${h}Z" fill="#fffaf1" stroke="#ccd6d9"/>
    <path d="M${w} 0l${d} -${d}v-${h}l-${d} ${d}Z" fill="#a4b6c8"/>
    <path d="M-1 -${h}l${d} -${d}h${w+2}l-${d} ${d}Z" fill="${color}" stroke="#fff" stroke-width="1.4"/>
    <path d="M-1 -${h}h${w+2}" stroke="${dark}" stroke-width="3"/>
    ${repeat(Math.max(1,Math.floor(h/12)),r=>repeat(windows,i=>`<rect x="${4+i*(w-3)/windows}" y="${5-h+r*11}" width="6" height="6.8" rx=".8" fill="#526d8b"/><path d="M${4+i*(w-3)/windows} ${7-h+r*11}h6" stroke="#9bbbd0"/>`))}
    </g>`;
  }
  const door = '<path d="M-6 0v-13h12V0" fill="#365372"/><path d="M0 0v-13" stroke="#c9dae2"/>';
  let parts = '';
  switch(type) {
    case 'field':
      parts = '<g transform="translate(-4,-24) skewX(-22)"><rect x="-50" y="-26" width="100" height="54" rx="23" fill="#e99676" stroke="#fcf1cc" stroke-width="3"/><rect x="-44" y="-21" width="88" height="44" rx="19" fill="none" stroke="#ffe1bc" stroke-width="2"/><path d="M-32-17h64v36h-64Z" fill="#55b37a" stroke="white" stroke-width="2"/><path d="M0-17v36M-32-8h9V9h-9M32-8h-9V9h9" fill="none" stroke="white"/><circle r="8" fill="none" stroke="white"/></g>';break;
    case 'gate':
      parts = block(-44,0,20,28)+block(23,0,20,28)+block(-26,-18,52,17,8,'#8ba4d6')+'<path d="M0-42v-19h17v11H1" fill="#e75c57" stroke="#485377"/>'+txt(0,-22,'UIT','#314669',12,'stroke="#fff" stroke-width="3" paint-order="stroke"');break;
    case 'bus':
      parts='<ellipse cy="-4" rx="43" ry="9" fill="#496d632f"/><rect x="-36" y="-34" width="76" height="30" rx="7" fill="#f7b840" stroke="#fff3dc" stroke-width="3"/><path d="M-31-28H34V-15H-31Z" fill="#466582"/><path d="M-19-30v16m13-16v16M7-30v16m13-16v16" stroke="#f8d88f" stroke-width="3"/><circle cx="-21" cy="-6" r="6" fill="#394d60"/><circle cx="26" cy="-6" r="6" fill="#394d60"/>';break;
    case 'gym':
      parts=block(-40,-2,74,23,15)+'<path d="M-41-24Q-15-58 35-24l15-15Q12-69-26-39Z" fill="#8eadd0" stroke="#e7f5fe" stroke-width="2"/><path d="M-41-24Q-8-57 35-24Z" fill="#e4eff8"/>'+door;break;
    case 'hall':case 'science':case 'book':
      parts=block(-41,-5,76,25,12)+block(-22,0,43,33,9,'#fcbb88')+'<path d="M-26-31l26-16 26 16Z" fill="#fffcf0" stroke="#d49b70" stroke-width="2"/><circle cy="-37" r="3.2" fill="#557898"/>'+repeat(4,i=>`<rect x="${[-20,-12,8,16][i]}" y="-29" width="4" height="30" fill="white" stroke="#dddfdc"/>`)+door+'<path d="M-25 0h48m-50 3h52" stroke="#a1b0bd" stroke-width="2"/>';break;
    case 'cafe':
      parts=block(-35,0,67,22,15)+repeat(10,i=>`<path transform="translate(${i*7-36} -19)" d="M0 0h7l-3 9q-3 5-7 0Z" fill="${i%2?'#fff4dc':'#ed805b'}"/>`)+door;break;
    default:
      parts=block(-40,-6,71,type==='dorm'?37:25,12)+block(-41,0,23,25)+block(-16,0,32,36,12,'#a8c5d5')+door;
      if(type==='health') parts+='<rect x="-10" y="-34" width="20" height="19" rx="4" fill="white"/><path d="M0-31v13m-7-6h14" stroke="#ee625b" stroke-width="5"/>';
  }
  return parts;
}
function decor(nodes) {
  let seed = 127;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const grove=repeat(165,i=>{
    const x=Math.round(rnd()*1500-250),y=Math.round(rnd()*1000-120);
    if(nodes.some(n=>Math.abs(n.x-x)<55 && Math.abs(n.y-y)<75)) return '';
    const h=8+rnd()*12, c=['#49ad86','#6bbe88','#248f75','#8dc965'][i%4];
    return `<g transform="translate(${x} ${y})"><ellipse cx="5" cy="2" rx="11" ry="5" fill="#54897833"/><path d="M0 1v-12" stroke="#657758" stroke-width="3"/><ellipse cy="-${h}" rx="10" ry="${h*.85}" fill="${c}"/><ellipse cx="-3" cy="-${h+3}" rx="6" ry="${h*.58}" fill="#f1ffbd" opacity=".26"/></g>`;
  });
  return `<g pointer-events="none"><rect x="-1500" y="-1000" width="4000" height="3000" fill="#e3f2e2"/>
  <path d="M-380 318Q-50 308 81 35T551-108M735 916Q898 687 1006 504T1340 219" stroke="#c7e8d0" stroke-width="185" fill="none"/>
  <path d="M-395 306Q-42 295 49 14T620-151" stroke="#9ad7e7" stroke-width="74" fill="none"/>
  <path d="M-210 640L178 -166M701 1010L1111 -70M-180 789L1360 789M-50 41L1290 41" stroke="#fafaf2" stroke-width="26" fill="none"/>
  <path d="M-210 640L178 -166M701 1010L1111 -70M-180 789L1360 789M-50 41L1290 41" stroke="#d3dfd9" stroke-width="3" stroke-dasharray="12 9" fill="none"/>
  ${nodes.slice(0,20).map(n=>`<rect x="${n.x-65}" y="${n.y-84}" width="135" height="78" rx="22" fill="#c4e8cb" transform="skewX(-13) translate(${(n.y-40)*.23} 0)"/>`).join('')}${grove}</g>`;
}
let scale=1,cx=500,cy=392,drag=null,prevent=false;
function fit() {
  if(!map.clientWidth || !map.clientHeight) return;
  const ratio=map.clientWidth/Math.max(1,map.clientHeight);
  const width=Math.max(1000,882*ratio)/scale;
  const height=width/ratio;
  map.setAttribute('viewBox',[cx-width/2,cy-height/2,width,height].join(' '));
}
function focusMap(route,places) {
  scale=1;cx=500;cy=392;
  if(map.clientWidth<620 && route.length) {
    const pts=route.map(k=>places[k]);
    const xs=pts.map(n=>n.x),ys=pts.map(n=>n.y);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    cx=x+w/2;cy=y+h/2-24;
    const aspect=map.clientWidth/map.clientHeight;
    scale=Math.max(1,Math.min(2.1,1000/(w+245),1000/(aspect*(h+295))));
  }
  fit();
}
new ResizeObserver(() => requestAnimationFrame(fit)).observe(frame);
map.onpointerdown=e=>{
  prevent=false;drag={x:e.clientX,y:e.clientY,cx,cy};
};
map.onpointermove=e=>{
  if(!drag)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(Math.hypot(x,y)<6&&!prevent)return;
  map.setPointerCapture(e.pointerId);
  prevent=true;
  const unit=map.viewBox.baseVal.width/map.clientWidth;
  cx=Math.max(0,Math.min(1000,drag.cx-x*unit));cy=Math.max(0,Math.min(760,drag.cy-y*unit));fit();
};
map.onpointerup=map.onpointercancel=()=>drag=null;
document.querySelector('#plus').onclick=()=>{scale=Math.min(4,scale*1.35);fit()};
document.querySelector('#minus').onclick=()=>{scale=Math.max(1,scale/1.35);if(scale===1){cx=500;cy=392}fit()};
document.querySelector('#center').onclick=()=>focusMap([], {});
function renderPlan(carte,places,rep,req,net) {
  const path=rep.etapes, start=req.depart, end=rep.destination;
  frame.classList.toggle('net',net);
  let s=net?'':decor(carte.lieux);
  const links = carte.passages.map(e=>{
    const a=places[e.de],b=places[e.vers],closed=req.passages_fermes.includes(e.id);
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    return {e,a,b,x,y,closed,line:svgLine(a,b)};
  });
  s+=links.map(({line})=>`<path d="${line}" stroke="${net?'#d0d7ea':'#cadbd4'}" stroke-width="${net?6:23}"/>`).join('');
  s+=links.map(({e,a,b,line,closed})=>`<g class="edge" data-edge="${e.id}"><title>${a.court} ↔ ${b.court} · ${e.id} · ${metres(e.m)} · ${closed?'Rouvrir':'Fermer'}</title><path class="track" d="${line}" stroke="${closed?'#e5644a':net?'#a8b5d2':'#fffdf6'}" stroke-width="${net?4:19}" ${closed?'stroke-dasharray="9 6"':''}/><path d="${line}" stroke="transparent" stroke-width="24"/></g>`).join('');
  if(!net) s+=carte.lieux.slice(0,20).map((n,i)=>`<g data-place="${n.id}" class="place" transform="translate(${n.x} ${n.y-14})">${architecture(n.style,i)}</g>`).join('');
  if(path.length>1) {
    const d=path.map((p,i)=>(i?'L':'M')+places[p].x+' '+places[p].y).join('');
    s+=`<g pointer-events="none" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="white" stroke-width="18"/><path d="${d}" stroke="#6244ef" stroke-width="11"/>${matchMedia('(prefers-reduced-motion: reduce)').matches?'':`<path d="${d}" stroke="#c8c0ff" stroke-width="4" stroke-dasharray="3 23"><animate attributeName="stroke-dashoffset" values="26;0" dur="1.1s" repeatCount="indefinite"/></path>`}</g>`;
  }
  for(const {x,y,e,closed} of links) {
    if(closed) s+=`<g data-edge="${e.id}" class="edge" transform="translate(${x} ${y})"><circle r="14" fill="#dc4b39" stroke="white" stroke-width="3"/><path d="M-7 0h14" stroke="white" stroke-width="4"/></g>`;
    else if(net) s+=`<g data-edge="${e.id}" class="edge"><rect x="${x-36}" y="${y-12}" width="72" height="24" rx="9" fill="white"/>${txt(x,y+5,metres(e.m),'#556486',14)}</g>`;
  }
  for (const [idx,n] of carte.lieux.entries()) {
    const on=path.includes(n.id), target=n.id===end, origin=n.id===start, active=origin||target;
    const color=target?'#008461':on||origin?'#5536de':rep.candidats.includes(n.id)?'#088c70':'#455670';
    const width=n.court.length*9+28;
    s+=`<g class="place" data-place="${n.id}" transform="translate(${n.x} ${n.y})"><title>Partir de ${n.nom}</title>
    <circle r="19" fill="transparent"/>
    ${active?`<circle r="21" fill="${color}" opacity=".16"/>`:''}
    <circle class="dot" r="${active?13:on?10:7}" fill="white" stroke="${color}" stroke-width="${active?5:3}" ${idx>=20?'stroke-dasharray="4 2"':''}/>
    ${active?`<circle r="6" fill="${color}"/>`:''}
    ${active||on||net?`<rect x="${-width/2}" y="17" width="${width}" height="31" rx="10" fill="${on||active?color:'#fff'}"/>`:''}
    ${txt(0,38,n.court,active||on?'#fff':color,active?18:16,on||active||net?'':'stroke="#f5fcf3" stroke-width="5" paint-order="stroke"')}
    </g>`;
  }
  map.innerHTML=s;
}

// Extrait OSM projeté localement en mètres, nord en haut.
// Les centres de lieux sont raccordés à leur segment routable le plus proche.
function reseau(geo) {
  const coords=geo.points.slice(), links=coords.map(()=>[]), segments=[];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const marks=Object.fromEntries(geo.places.map(p=>[p.id,p]));
  for (const [kind,open,name,ids] of geo.roads) {
    if(!open)continue;
    for(let i=1;i<ids.length;i++) {
      const a=ids[i-1], b=ids[i];
      if(dist(coords[a],coords[b])>.01)
        segments.push({a,b,kind,name,cuts:[[0,a],[1,b]]});
    }
  }
  const snaps={};
  for (const p of geo.places) {
    let best=Infinity, match;
    for (const s of segments) {
      const [x,y]=coords[s.a],[u,v]=coords[s.b], dx=u-x,dy=v-y;
      const f=Math.max(0,Math.min(1,((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy)));
      const pos=[x+dx*f,y+dy*f], d=dist(pos,[p.x,p.y]);
      if(d<best){best=d;match={s,pos,f}}
    }
    const {s,pos,f}=match;
    const idx=coords.push(pos)-1;
    links.push([]);s.cuts.push([f,idx]);snaps[p.id]={idx,offset:best};
  }
  for(const {cuts,kind,name} of segments) {
    cuts.sort((a,b)=>a[0]-b[0]);
    for(let j=1;j<cuts.length;j++) {
      const a=cuts[j-1][1],b=cuts[j][1],m=dist(coords[a],coords[b]);
      const label=name || (kind===0?'Allée piétonne':'Voie de desserte');
      links[a].push([b,m,label]);links[b].push([a,m,label]);
    }
  }
  function route(from,candidates) {
    const start=snaps[from].idx;
    const best=Array(links.length).fill(Infinity),via=[],queue=[[0,start]];
    best[start]=0;
    while(queue.length) {
      queue.sort((a,b)=>b[0]-a[0]);
      const [cost,id]=queue.pop();
      if(cost>best[id])continue;
      for(const [to,m,label] of links[id]){
        const total=cost+m;
        if(total<best[to]){
          best[to]=total;via[to]=[id,m,label];queue.push([total,to]);
        }
      }
    }
    const options=candidates.filter(k=>snaps[k]).map(k=>[k,from===k?0:
      snaps[from].offset+best[snaps[k].idx]+snaps[k].offset]).filter(x=>Number.isFinite(x[1])).sort((a,b)=>a[1]-b[1]);
    const [dest,distance]=options[0]||[null,null];
    const points=[],legs=[];
    if(dest && dest!==from) {
      let k=snaps[dest].idx;
      points.unshift(coords[k]);
      while(k!==start) {
        const [prev,m,road]=via[k];
        if(legs[0]?.road===road)legs[0].m+=m;
        else legs.unshift({road,m});
        k=prev;points.unshift(coords[k]);
      }
    }
    return {from,dest,distance,points,options,legs,first:snaps[from].offset,last:snaps[dest]?.offset};
  }
  return {marks,route};
}

function campusMap(geo,choose) {
  const canvas=document.getElementById('kenitra'),ctx=canvas.getContext('2d');
  const {marks,route}=reseau(geo);
  const icons={
    bus:'M-5 4V-5Q-5-7 0-7T5-5V4ZM-5 0H5M-3 4V6M3 4V6',
    school:'M-8-3 0-7 8-3 0 1ZM-5 0V4Q0 7 5 4V0M7-2V3',
    health:'M0-6V6M-6 0H6',
    food:'M-5-6V0H-1V-6M-3-6V6M4 6V-6Q0-4 2 1H4',
    home:'M-7 0 0-6 7 0M-5-1V6H5V-1M0 6V2',
    book:'M0-4Q-3-7-7-5V5Q-3 4 0 6Q3 4 7 5V-5Q3-7 0-4V6',
    sport:'M6 0A6 6 0 1 1-6 0A6 6 0 1 1 6 0M-6 0H6M0-6V6',
    art:'M0-7 6 5H-6ZM-7 7H7'
  };
  let W=0,H=0,ox=0,oy=0,z=1,trip=null,hit=[],lastSize='',raf=null;
  const colors={food:'#db771b',health:'#d53e58',bus:'#1479c5',home:'#967049',sport:'#008e74',art:'#83716b',school:'#59739a',book:'#416ba4'};
  const blocks=reliefCampus(geo,ctx);
  const rad=Math.PI/180;
  let yaw=18*rad,pitch=52*rad,heading=yaw,slope=pitch,whole=false;
  let motion=0,progress=null,rotating=false;
  const rotate=([x,y])=>[x*Math.cos(yaw)-y*Math.sin(yaw),x*Math.sin(yaw)+y*Math.cos(yaw)];
  const unrotate=([x,y])=>[x*Math.cos(yaw)+y*Math.sin(yaw),-x*Math.sin(yaw)+y*Math.cos(yaw)];
  const xy=([x,y])=>{
    const [a,b]=rotate([x-ox,y-oy]);
    return [W/2+z*a,H/2+z*b*Math.cos(pitch)];
  };
  const delta=(x,y)=>unrotate([x,y/Math.cos(pitch)]);
  const byId=id=>document.getElementById(id);
  function syncView(){
    const raised=!!pitch;
    byId('cityMode').setAttribute('aria-pressed',raised);
    byId('flatMode').setAttribute('aria-pressed',!raised);
    canvas.closest('.atlas').classList.toggle('raised',raised);
    byId('north').firstElementChild.style.transform='rotate('+yaw+'rad)';
    byId('pitch').textContent=Math.round(pitch/rad)+'°';
  }
  function changeView(angle,tilt){
    stop();yaw=angle;pitch=tilt;
    if(tilt){heading=yaw;slope=pitch}
    syncView();focusRoute(whole);
  }
  byId('flatMode').onclick=()=>changeView(0,0);
  byId('cityMode').onclick=()=>changeView(heading,slope);
  byId('leftSpin').onclick=()=>changeView(yaw-30*rad,pitch);
  byId('rightSpin').onclick=()=>changeView(yaw+30*rad,pitch);
  byId('north').onclick=()=>changeView(0,pitch);
  byId('pitch').onclick=()=>changeView(yaw,(pitch<40*rad?52:pitch<57*rad?64:32)*rad);
  syncView();
  const pos=p=>[p.x,p.y];
  const line=pts=>{ctx.beginPath();for(const p of pts)ctx.lineTo(...p)};
  function stroke(points,color,width,dashes=[]) {
    line(points);ctx.setLineDash(dashes);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash([]);
  }
  function shapes(paths,fill,border,width=.9) {
    for(const p of paths){
      line(p);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      if(border){ctx.lineWidth=width/z;ctx.strokeStyle=border;ctx.stroke()}
    }
  }
  const roads=geo.roads.map(([type,active,name,ids])=>({type,name,pts:ids.map(i=>geo.points[i])})).sort((a,b)=>a.type-b.type);
  function ground(){
    ctx.save();
    ctx.translate(W/2,H/2);ctx.scale(z,z*Math.cos(pitch));ctx.rotate(yaw);ctx.translate(-ox,-oy);
    const L=geo.layers;
    ctx.fillStyle='#f3f1ed';ctx.fillRect(ox-10000,oy-10000,20000,20000);
    shapes(L.housing,'#e9e8e6');shapes(L.woods,'#c0e3c6');shapes(L.campus,pitch?'#dcebd7':'#e8f0e8','#abcbb5',1.4);
    shapes(L.grass,'#bfe3c4');shapes(L.stadium,'#ebbbb0');shapes(L.pitch,'#a8dcb7','#fff',1.7);
    shapes(L.parking,'#e1e5ec','#cbd4dc');
    for(const pts of L.rail){stroke(pts,'#c7c8cc',2);stroke(pts,'#fff',1,[6,6])}
    for(const {type:t,pts} of roads)if(t>0)stroke(pts,t===4?'#e5c997':'#d6d8d4',[0,3,4,6,7][t]+1.6/z);
    for(const {type:t,pts} of roads)stroke(pts,t===0?'#c7baaa':t===4?'#fff1c8':'#fff',t===0?Math.max(1.4,1/z):[0,3,4,6,7][t],t===0?[2.5,2.3]:[]);
    if(pitch){
      ctx.restore();
      blocks(xy,yaw,pitch,z,W,H);
      return;
    }
    ctx.save();ctx.translate(1.2,2.3);shapes(L.building,'#bfc9ce');ctx.restore();
    shapes(L.building,'#d8dfe6','#b0bdcb',.9);
    for (const [x,y] of L.trees) {
      ctx.fillStyle='#9fd2a8';ctx.beginPath();ctx.arc(x,y,2.3,0,7);ctx.fill();
    }
    ctx.restore();
  }
  function textLabel(s,x,y,sz,ink,angle=0) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.font='600 '+sz+'px "Segoe UI",Arial,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#fffffff2';ctx.lineWidth=3.6;
    ctx.strokeText(s,0,0);ctx.fillStyle=ink;ctx.fillText(s,0,0);ctx.restore();
  }
  function overprint(){
    const reserved=[[0,0,W,66],[0,H-52,W,H]];
    if(marks.gps){
      const [x,y]=xy(pos(marks.gps));
      reserved.push([x-14,y-14,x+14,y+14]);
    }
    if(pitch)reserved.push([W-67,65,W,253]);
    const free=([l,t,r,b])=>l>1&&r<W-1&&t>2&&b<H-2&&!reserved.some(([a,c,d,e])=>r>a&&l<d&&b>c&&t<e);
    hit=[];
    const priority=p=>p.id===trip.dest?3:p.id===trip.from?2:trip.options.some(q=>q[0]===p.id)?1:0;
    const items=geo.places.slice().sort((a,b)=>priority(b)-priority(a));
    const visible=[];
    for(const p of items){
      const [x,baseY]=xy(pos(p)),high=priority(p)>1,r=high?16:W<500?10:12;
      const y=baseY-(pitch?Math.min(56,16+z*(p.style==='bus'?2:11)):0);
      const box=[x-r-2,y-r-2,x+r+2,y+r+2];
      if(!high&&!free(box))continue;
      reserved.push(box);visible.push({x,y,p,r,high,baseY});
    }
    for(const {x,y,p,r,high,baseY} of visible) {
      if(pitch){
        stroke([[x,y],[x,baseY]],'#ffffff',4);
        stroke([[x,y],[x,baseY]],high?'#4d43b8':'#717f91',1.6);
        ctx.beginPath();ctx.arc(x,baseY,2.5,0,7);ctx.fillStyle='#505f83';ctx.fill();
      }
      const ink=p.id===trip.dest?'#008361':p.id===trip.from?'#5638de':colors[p.style];
      const sz=high?14:W<500?11:12;
      ctx.font='600 '+sz+'px "Segoe UI",Arial,sans-serif';
      const width=ctx.measureText(p.court).width+(high?22:6),h=high?29:18;
      const offsets=[[0,(pitch?-1:1)*(r+h/2+6)],[0,(pitch?1:-1)*(r+h/2+6)],[width/2+r+5,0],[-width/2-r-5,0],[0,-r-h-16],[0,r+h+16]];
      for(const [dx,dy] of offsets) {
        const l=x+dx-width/2,t=y+dy-h/2,box=[l,t,l+width,t+h];
        if(!free(box))continue;
        reserved.push(box);
        if(high){
          ctx.fillStyle=ink;ctx.beginPath();ctx.roundRect(l,t,width,h,9);ctx.fill();
          ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='white';ctx.fillText(p.court,x+dx,y+dy);
        }else textLabel(p.court,x+dx,y+dy,sz,'#394e67');
        hit.push([box,p.id]);break;
      }
      ctx.save();ctx.translate(x,y);
      ctx.shadowColor='#17395145';ctx.shadowBlur=5;ctx.shadowOffsetY=2;
      ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fillStyle=ink;ctx.fill();ctx.shadowColor='transparent';
      ctx.lineWidth=high?3:2;ctx.strokeStyle='#fff';ctx.stroke();
      ctx.scale(r/12,r/12);ctx.lineWidth=1.65;ctx.stroke(new Path2D(icons[p.style]));ctx.restore();
      hit.unshift([[x-r-4,y-r-4,x+r+4,y+r+4],p.id]);
    }
    const done=new Set();
    for(const road of roads.slice().reverse()){
      const label=road.name;
      if(!label||done.has(label))continue;
      const pts=road.pts.map(xy);
      for(let i=0;i<pts.length-1;i++){
        const [a,b]=pts[i];
        let j=i+1;
        while(j<pts.length&&Math.hypot(pts[j][0]-a,pts[j][1]-b)<label.length*6.2)j++;
        if(j===pts.length)break;
        const [c,d]=pts[j],x=(a+c)/2,y=(b+d)/2;
        const box=[x-Math.abs(c-a)/2-3,y-Math.abs(d-b)/2-7,x+Math.abs(c-a)/2+3,y+Math.abs(d-b)/2+7];
        if(!free(box))continue;
        reserved.push(box);done.add(label);
        textLabel(label,x,y,11,'#69747e',Math.atan((d-b)/(c-a)));break;
      }
    }
  }
  function arrows(pts) {
    let next=52;
    for(let i=1;i<pts.length;i++) {
      const [x,y]=pts[i-1],dx=pts[i][0]-x,dy=pts[i][1]-y;
      const n=Math.hypot(dx,dy);
      while(next<n){
        if(next>6 && n-next>6){
          ctx.save();ctx.translate(x+dx*next/n,y+dy*next/n);ctx.rotate(Math.atan2(dy,dx));
          stroke([[-3,-2.6],[1.5,0],[-3,2.6]],'#fff',1.8);ctx.restore();
        }
        next+=82;
      }
      next-=n;
    }
  }
  function draw(){
    raf=null;if(!trip||!canvas.clientWidth)return;
    W=canvas.clientWidth;H=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){
      canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineCap='round';ctx.lineJoin='round';
    ground();
    if(trip.points.length){
      const pts=trip.points.map(xy);
      stroke(pts,'white',11);stroke(pts,'#3926bd',7.4);stroke(pts,'#7054ff',4.6);arrows(pts);
      for(const part of [[xy(pos(marks[trip.from])),pts[0]],[pts.at(-1),xy(pos(marks[trip.dest]))]]){
        stroke(part,'#fff',6);stroke(part,'#5541c9',3.5,[2,6])
      }
    }
    if(marks.gps){
      const [x,y]=xy(pos(marks.gps)),radius=z*marks.gps.accuracy;
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*Math.cos(pitch),0,0,2*Math.PI);
      ctx.fillStyle='#1473ff29';ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle='#1473ff88';ctx.stroke();
    }
    overprint();
    if(marks.gps){
      const [x,y]=xy(pos(marks.gps));
      ctx.save();ctx.shadowColor='#1059ab66';ctx.shadowBlur=7;
      ctx.beginPath();ctx.arc(x,y,9,0,2*Math.PI);ctx.fillStyle='#096aff';ctx.fill();
      ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.stroke();ctx.restore();
    }
    if(progress){
      const [x,y]=xy(progress);
      ctx.beginPath();ctx.arc(x,y,19,0,7);ctx.fillStyle='#4635ec38';ctx.fill();
      ctx.beginPath();ctx.arc(x,y,9,0,7);ctx.fillStyle='#4331d6';ctx.fill();
      ctx.lineWidth=3;ctx.strokeStyle='white';ctx.stroke();
    }
    const m=[5,10,20,25,50,100,200,500].filter(v=>v*z<=85).at(-1)||5;
    const bar=document.getElementById('ruler');bar.style.width=m*z+'px';bar.textContent=m+' m';
  }
  function redraw(){if(!raf)raf=requestAnimationFrame(draw)}
  function stop(){
    if(motion)cancelAnimationFrame(motion);
    motion=0;progress=null;
    const btn=byId('explore');
    if(btn)btn.innerHTML='<span class="playIcon"></span> Suivre le trajet';
    redraw();
  }
  function tour(){
    if(motion){focusRoute();return}
    if(!trip?.points.length)return;
    const path=[pos(marks[trip.from]),...trip.points,pos(marks[trip.dest])];
    const lengths=[0];
    for(let i=1;i<path.length;i++) lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    const total=lengths.at(-1), duration=Math.min(22000,Math.max(6500,total*22));
    if(raf){cancelAnimationFrame(raf);raf=null}
    const t0=performance.now(), target=Math.max(z,Math.min(4,W/146));
    const initial=[ox,oy,z];whole=false;
    byId('explore').innerHTML='<span>■</span> Arrêter la visite';
    function step(now){
      const t=Math.min(1,Math.max(0,(now-t0-650)/duration)),d=t*total;
      let j=1;while(j<lengths.length-1 && lengths[j]<d)j++;
      const q=(d-lengths[j-1])/(lengths[j]-lengths[j-1]||1);
      progress=path[j].map((v,k)=>path[j-1][k]+(v-path[j-1][k])*q);
      const blend=Math.min(1,(now-t0)/650),s=blend*blend*(3-2*blend);
      ox=initial[0]+(progress[0]-initial[0])*s;oy=initial[1]+(progress[1]-initial[1])*s;
      z=initial[2]+(target-initial[2])*s;draw();
      if(now-t0<duration+1500)motion=requestAnimationFrame(step);else focusRoute();
    }
    motion=requestAnimationFrame(step);
  }
  function focusRoute(all=false){
    if(!trip?.from)all=true;
    stop();whole=all;
    if(!trip||!canvas.clientWidth)return;
    W=canvas.clientWidth;H=canvas.clientHeight;
    const pts=all?geo.places.map(pos):[...trip.points,pos(marks[trip.from]),...(trip.dest?[pos(marks[trip.dest])]:[])];
    const basis=pts.map(rotate);
    const xs=basis.map(p=>p[0]),ys=basis.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    [ox,oy]=unrotate([x+w/2,y+h/2]);
    const margin=pitch&&W<620?45:0;
    z=Math.max(.13,Math.min((W-(W<620?76:215)-margin)/Math.max(w,1),(H-(pitch?244:190))/Math.max(h*Math.cos(pitch),1),pitch?3.5:2.25));
    if(margin){
      const [dx,dy]=unrotate([margin/(2*z),0]);
      ox+=dx;oy+=dy;
    }
    redraw();
  }
  function zoom(factor,x=W/2,y=H/2){
    stop();const old=z;
    z=Math.max(Math.min(old,(W-130)/1450,(H-180)/1400),Math.min(8,old*factor));
    const [dx,dy]=delta(x-W/2,y-H/2);ox+=dx*(1/old-1/z);oy+=dy*(1/old-1/z);redraw();
  }
  const pointers=new Map();
  let moved=false;
  const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  const between=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])};
  const pick=([x,y])=>hit.find(([[l,t,r,b]])=>x>=l&&x<=r&&y>=t&&y<=b)?.[1];
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    stop();rotating=pitch>0&&(e.button===2||e.shiftKey);
    canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,local(e));moved=pointers.size>1;
  };
  canvas.onpointermove=e=>{
    const p=local(e),prev=pointers.get(e.pointerId);
    if(!prev){canvas.style.cursor=pick(p)?'pointer':'grab';return}
    if(!moved&&Math.hypot(p[0]-prev[0],p[1]-prev[1])<5)return;
    moved=true;
    const was=pointers.size===2?between():0;
    pointers.set(e.pointerId,p);
    if(rotating){
      yaw+=(p[0]-prev[0])*.009;
      pitch=Math.min(66*rad,Math.max(20*rad,pitch+(prev[1]-p[1])*.006));
      heading=yaw;slope=pitch;syncView();redraw();return;
    }
    if(was)zoom(between()/was,...p);
    else {
      const [dx,dy]=delta(p[0]-prev[0],p[1]-prev[1]);
      ox=Math.max(-700,Math.min(760,ox-dx/z));oy=Math.max(-490,Math.min(475,oy-dy/z));redraw()
    }
  };
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId);
    const id=pick(local(e));if(!moved&&id&&!rotating)choose(id);
  };
  canvas.onpointercancel=e=>pointers.delete(e.pointerId);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.2),...local(e))},{passive:false});
  new ResizeObserver(()=>{const s=canvas.clientWidth+'x'+canvas.clientHeight;if(lastSize!==s){lastSize=s;focusRoute()}}).observe(canvas);
  function clearGPS(){
    delete marks.gps;
    trip={from:null,dest:null,points:[],options:[]};
    focusRoute(true);
  }
  function compute(from,ids,fix=null,recenter=true){
    if(fix){
      // Un nouveau graphe temporaire évite de cumuler les anciens points GPS.
      const previous=trip?.dest;
      trip=reseau({...geo,places:[...geo.places,fix]}).route(fix.id,ids);
      if(trip.first>120){clearGPS();return null}
      marks.gps=fix;
      const [x,y]=xy(pos(fix));
      if(previous!==trip.dest||x<28||x>W-65||y<78||y>H-58)recenter=true;
    }else{
      delete marks.gps;
      trip=route(from,ids);
    }
    if(recenter)focusRoute();else redraw();
    return trip;
  }
  return {marks,zoom,focusRoute,stop,tour,compute,clearGPS};
}

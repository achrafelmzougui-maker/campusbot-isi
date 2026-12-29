// Géométrie en mètres. Le plan utilise x vers l'est, y vers le sud et h vers le haut.
// La source ne renseigne pas les hauteurs. L'emprise détermine le nombre d'étages illustratif.
function reliefCampus(geo,ctx) {
  const base=geo.layers.building.map((ring,id)=>{
    let pts=ring.slice();
    if(pts.length>1 && pts[0][0]===pts.at(-1)[0] && pts[0][1]===pts.at(-1)[1])pts.pop();
    const area=pts.reduce((a,p,i)=>{
      const q=pts[(i+1)%pts.length];
      return a+(p[0]*q[1]-q[0]*p[1])/2;
    },0);
    if(area<0)pts.reverse();
    const n=Math.abs(area), floors=n<100?1:n<350?2:n<1100?3:n<3200?4:5;
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x=(Math.max(...xs)+Math.min(...xs))/2,y=(Math.max(...ys)+Math.min(...ys))/2;
    const reach=Math.hypot(Math.max(...xs)-x,Math.max(...ys)-y);
    return {id,pts,x,y,reach,floors,h:4.1*floors+1.4};
  });
  const trees=geo.layers.trees.map(([x,y],i)=>({x,y,h:6+i*17%5,reach:6,id:i,tree:true}));
  const models=[...base,...trees];
  const path=points=>{
    ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath();
  };
  function polygon(points,fill,stroke,width=1){
    path(points);ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function crown(x,y,h,id,k){
    const r=k*(2.4+id%4*.37);
    ctx.fillStyle='#756747';ctx.fillRect(x-.45*k,y-h,.9*k,h);
    const cy=y-h*.81;
    ctx.beginPath();ctx.ellipse(x,cy,r,r*1.13,0,0,2*Math.PI);
    ctx.fillStyle=['#449867','#2f8965','#408e74','#60a865'][id%4];ctx.fill();
    ctx.beginPath();ctx.ellipse(x-.21*r,cy-.24*r,.78*r,.87*r,0,0,2*Math.PI);
    ctx.fillStyle=['#81c377','#56ad78','#6fb88a','#9ace6c'][id%4];ctx.fill();
    if(k>1.15){
      ctx.beginPath();ctx.arc(x-.41*r,cy-.62*r,.37*r,0,2*Math.PI);
      ctx.fillStyle='#edffb445';ctx.fill();
    }
  }
  function render(project,angle,tilt,z,w,h){
    const lift=z*Math.sin(tilt),cs=Math.cos(angle),sn=Math.sin(angle);
    const visible=[];
    for(const o of models){
      const [x,y]=project([o.x,o.y]);
      const pad=z*(o.reach+o.h*1.5);
      if(x<-pad||x>w+pad||y<-pad||y>h+pad)continue;
      if(o.tree)visible.push({o,x,y,order:y});
      else{
        const points=o.pts.map(project);
        visible.push({o,points,order:Math.max(...points.map(p=>p[1]))});
      }
    }
    visible.sort((a,b)=>a.order-b.order);
    // Projection de l'ombre des volumes sur le sol, sous une lumière fixe.
    ctx.save();ctx.fillStyle='#284e5538';
    for(const {o,points,x,y} of visible){
      const dx=(cs*.78-sn*.55)*o.h*z,dy=(sn*.78+cs*.55)*o.h*z*Math.cos(tilt);
      if(o.tree){
        ctx.beginPath();ctx.ellipse(x+dx*.5,y+dy*.5,Math.max(2*z,Math.hypot(dx,dy)*.75),2.5*z,Math.atan2(dy,dx),0,Math.PI*2);ctx.fill();
      }else{
        ctx.beginPath();
        for(const [u,v] of points)ctx.lineTo(u+dx,v+dy);
        ctx.closePath();
        points.forEach(([u,v],i)=>{
          const [a,b]=points[(i+1)%points.length];
          if((a-u)*dy-(b-v)*dx<0)return;
          ctx.moveTo(u,v);ctx.lineTo(a,b);ctx.lineTo(a+dx,b+dy);ctx.lineTo(u+dx,v+dy);ctx.closePath();
        });
        ctx.fill();
      }
    }
    ctx.restore();
    for(const {o,points,x,y} of visible){
      const high=o.h*lift;
      if(o.tree){crown(x,y,high,o.id,z);continue}
      const roof=points.map(([a,b])=>[a,b-high]);
      const walls=[];
      points.forEach(([u,v],i)=>{
        const next=(i+1)%points.length, [a,b]=points[next];
        if(u-a<.06)return;
        const len=Math.hypot(o.pts[i][0]-o.pts[next][0],o.pts[i][1]-o.pts[next][1]);
        walls.push({i,next,u,v,a,b,len});
      });
      walls.sort((p,q)=>(p.v+p.b)-(q.v+q.b));
      for(const {i,next,u,v,a,b,len} of walls){
        const ex=(a-u)/len,ey=(b-v)/len;
        const normalX=(o.pts[next][1]-o.pts[i][1])/len;
        const normalY=(o.pts[i][0]-o.pts[next][0])/len;
        const light=normalX*.78+normalY*.55;
        const wall=light<-.35?'#f6e9d4':light<.25?'#dfd9cf':light<.75?'#b7c3ce':'#94aabd';
        polygon([points[i],points[next],roof[next],roof[i]],wall,'#687e943f',.55);
        if(z<.59||len<3.7||u-a<2.3)continue;
        ctx.save();
        // Repère local de la façade, origine sur le toit.
        ctx.transform(ex,ey,0,lift,u,v-high);
        ctx.fillStyle='#687c9245';ctx.fillRect(0,0,len,.65);
        ctx.fillStyle='#4b617550';ctx.fillRect(0,o.h-.68,len,.68);
        const count=Math.max(1,Math.floor(len/3.65)),step=len/count;
        if(u-a>count*1.45){
          for(let j=0;j<o.floors;j++){
            const level=1.35+4.1*j;
            ctx.fillStyle=light<0?'#557e96':'#49657d';
            for(let k=0;k<count;k++)ctx.fillRect(k*step+step*.2,level,step*.6,1.98);
            if(z>1.3){
              ctx.fillStyle='#bfdbe082';
              for(let k=0;k<count;k++)ctx.fillRect(k*step+step*.2,level+.48,step*.58,.43);
              ctx.fillStyle='#fbf8ee90';ctx.fillRect(0,level+2.1,len,.35);
            }
          }
        }
        ctx.restore();
      }
      const color=['#f6f4ec','#eeeae1','#fff8ec','#f2f2ed','#e2e8ed'][o.id%5];
      polygon(roof,color,'#92a2b4',.85);
      if(z>.7&&o.reach>6){
        ctx.save();path(roof);ctx.clip();
        ctx.strokeStyle='#fefefe';ctx.lineWidth=Math.min(z*1.5,4);ctx.stroke();
        ctx.translate(0,Math.min(1.7,z*.7));path(roof);ctx.lineWidth=.85;ctx.strokeStyle='#8d9eb366';ctx.stroke();
        ctx.restore();
      }
    }
  }
  return render;
}

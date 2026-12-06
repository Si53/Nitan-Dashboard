// Orthographic projection of a sampled surface and four stratified peat faces.
function sceneRenderer(canvas, effects, read, choose) {
 const ctx=canvas.getContext('2d'), N=22, half=1, bottom=-.84;
 const initialYaw=.35;
 let yaw=initialYaw,zoom=1, drag=null, targets=[];
 function noise(x,z,s=1){const n=Math.sin(x*127.1+z*311.7+s*31.4)*43758.545;return n-Math.floor(n)}
 function h(x,z){return .12+.05*Math.sin(x*4+z*2)+.03*Math.cos(z*6-x*3)+.018*Math.sin(x*12+z*8)+.012*Math.cos(z*16-x*14)}
 function rgb(a,b,c){return 'rgb('+[a,b,c].map(Math.round).join(',')+')'}
 function line(a,b,color,width=1){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 function poly(pts,fill){ctx.fillStyle=fill;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.strokeStyle=fill;ctx.lineWidth=.5;ctx.stroke()}
 function disc(x,y,r,col){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
 // Keep the terrain cached while the lighter overlay animates.
 const fx = effects.getContext('2d');
 const motion = matchMedia('(prefers-reduced-motion: reduce)');
 let zones = [], frame = 0, inView = true, lastPaint = 0;
 function drawFlame(x, y, height, width, phase) {
   const sway = width * .65 * Math.sin(phase);
   const fill = fx.createLinearGradient(x, y, x, y-height);
   fill.addColorStop(0, '#fff38a');
   fill.addColorStop(.42, '#ff9a19');
   fill.addColorStop(1, '#ff3725');
   fx.fillStyle = fill;
   fx.beginPath();
   fx.moveTo(x-width, y);
   fx.bezierCurveTo(x-width*1.35, y-height*.4, x+sway-width*.2, y-height*.62, x+sway, y-height);
   fx.bezierCurveTo(x+sway+width*.25, y-height*.58, x+width*1.6, y-height*.27, x+width, y);
   fx.quadraticCurveTo(x, y+width*.28, x-width, y);
   fx.fill();
 }
 function paintHeat(now) {
   const { w, H } = sizeCanvas(effects);
   fx.clearRect(0, 0, w, H);
   const time = now / 1000;
   for (const zone of zones) {
     const { x, y, radius, layer, strength, face } = zone;
     fx.save();
     if (face) {
       fx.beginPath();
       face.forEach(([px,py], i) => i ? fx.lineTo(px,py) : fx.moveTo(px,py));
       fx.closePath();
       fx.clip();
     }
     fx.translate(x, y);
     if (layer) fx.transform(1, zone.slope, 0, .34, 0, 0);
     const glow = fx.createRadialGradient(0, 0, 0, 0, 0, radius);
     glow.addColorStop(0, 'rgba(255,168,39,.88)');
     glow.addColorStop(.4, 'rgba(247,65,18,.72)');
     glow.addColorStop(1, 'rgba(218,42,13,0)');
     fx.fillStyle = glow;
     fx.fillRect(-radius, -radius, radius*2, radius*2);
     for (let i=0; i<13; i++) {
       const offset = (i/12-.5)*radius*1.4;
       const phase = time*(2.2+noise(i,layer)) + i*2.4;
       const wave = .5+.5*Math.sin(phase);
       if (layer) {
         const ey = (noise(i,layer)-.5)*radius*.58;
         fx.fillStyle = wave>.55 ? '#ffe268' : '#ff7228';
         fx.beginPath();
         fx.ellipse(offset, ey, radius*(.025+.016*wave), radius*.072, 0, 0, 2*Math.PI);
         fx.fill();
       } else {
         const height = radius*(.36+.52*noise(i,4)+.27*wave)*strength;
         drawFlame(offset, (noise(i,7)-.5)*radius*.21, height, radius*.092, phase);
       }
     }
     fx.restore();
   }
 }
 function animate(now) {
   if (now-lastPaint >= 40) { paintHeat(now); lastPaint=now; }
   frame = requestAnimationFrame(animate);
 }
 function refreshHeat() {
   cancelAnimationFrame(frame);
   paintHeat(motion.matches ? 0 : performance.now());
   if (zones.length && inView && !document.hidden && !motion.matches) frame=requestAnimationFrame(animate);
 }
 motion.addEventListener('change', refreshHeat);
 document.addEventListener('visibilitychange', refreshHeat);
 new IntersectionObserver(([entry]) => { inView=entry.isIntersecting; refreshHeat(); }).observe(canvas);
 function draw(){const {w,H}=sizeCanvas(canvas);ctx.clearRect(0,0,w,H);targets=[];const {probes,selected,analysis}=read();
 const ca=Math.cos(yaw),sa=Math.sin(yaw),s=Math.min(w*.245,H*.395)*1.12*zoom;
 function p(x,z,y){return [w*.49+(x*ca-z*sa)*s,H*.403+((x*sa+z*ca)*.38-y*.91)*s]}
 // Survey grid beneath the isolated model.
 for(let i=-14;i<=14;i++){line(p(i/4,-3.5,bottom-.14),p(i/4,3.5,bottom-.14),'#34455f66',.7);line(p(-3.5,i/4,bottom-.14),p(3.5,i/4,bottom-.14),'#34455f66',.7)}
 const faces=[], verts=(axis,side,t,y)=>axis?[t,side,y]:[side,t,y];
 for(let axis=0;axis<2;axis++){let side=(axis?ca:sa)>=0?1:-1;
 for(let i=0;i<N;i++){let a=-half+2*i/N,b=a+2/N;let pa=verts(axis,side,a,0),pb=verts(axis,side,b,0),ha=h(pa[0],pa[1]),hb=h(pb[0],pb[1]);
 for(let k=0;k<16;k++){const t=k/16,u=(k+1)/16;function level(ht,v,pos){return ht*(1-v)+bottom*v+Math.sin(pos*6+v*5)*.022*Math.sin(v*Math.PI)}
 let shade=(axis?2:-12)+noise(i,k,axis)*10+Math.sin(k*2.8)*5;
 const top=k<2;const color=top?rgb(87+shade,88+shade,54+shade):rgb(102-38*t+shade,73-30*t+shade,54-17*t+shade);
 const pts=[verts(axis,side,a,level(ha,t,a)),verts(axis,side,b,level(hb,t,b)),verts(axis,side,b,level(hb,u,b)),verts(axis,side,a,level(ha,u,a))].map(v=>p(...v));poly(pts,color);
 for(let j=0;j<4;j++){let f=noise(i+k,j,axis),g=t+noise(i,j+k,23)/16;let pos=a+f*(b-a);let l=level(ha+(hb-ha)*f,g,pos);line(p(...verts(axis,side,pos,l)),p(...verts(axis,side,pos+.018,l+.007)),'#bbae875e',.6)}
 }}}
 for(let i=0;i<N;i++)for(let j=0;j<N;j++){let x=-1+i*2/N,z=-1+j*2/N,d=2/N;const vs=[[x,z],[x+d,z],[x+d,z+d],[x,z+d]];let lum=(h(x+d,z)-h(x,z))*170+(h(x,z+d)-h(x,z))*100+14*Math.sin(x*4+z*2)+noise(i,j)*13;const tri=(ids,shift)=>({depth:(x*sa+z*ca),points:ids.map(k=>p(...vs[k],h(...vs[k]))),color:rgb(86+lum+shift,101+lum+shift,64+lum*.7+shift)});faces.push(tri([0,1,2],0),tri([0,2,3],4))}
 faces.sort((a,b)=>a.depth-b.depth).forEach(f=>poly(f.points,f.color));
 for(let i=0;i<1550;i++){const x=noise(i,3)*1.98-.99,z=noise(i,7)*1.98-.99;const a=p(x,z,h(x,z));line(a,[a[0]+1,a[1]-s*(.004+noise(i,9)*.021)],i%3?'#849768':'#aab180',.8)}
 // Small trees around the rear edge establish the scale of the soil block.
 const trees=[[-.81,-.61,.38],[-.61,-.72,.27],[-.84,-.35,.22],[.62,-.82,.25],[.76,-.72,.18],[-.34,-.82,.15]].sort((a,b)=>(a[0]-b[0])*sa+(a[1]-b[1])*ca);
 for(const [x,z,height] of trees){let base=h(x,z);line(p(x,z,base),p(x,z,base+height*.9),'#74614c',Math.max(2,s*.016));for(let k=0;k<24;k++){let phase=k*2.399;let rad=.08*Math.sqrt(k/24);const [px,py]=p(x+Math.cos(phase)*rad,z+Math.sin(phase)*rad,base+height-rad*.62+Math.sin(k*4)*.025);disc(px,py,s*(.041+.015*noise(k,2)),rgb(46+noise(k,2)*22,77+noise(k,2)*26,55+noise(k,2)*12))}}
 let front=ca>=0?1:-1;
 // Place the tips at three depths on the visible inspection face.
 const locations = depth.map((cm, i) => {
   const x = [-.64,.05,.68][i]*front;
   return [x, front, h(x,front) - cm*.012];
 });
 // Show the estimated threshold on the visible face only within the measured depths.
 const zoneX=-.04*front;
 const onRuler=(x,cm)=>p(x,front,h(zoneX,front)-.012*cm);
 line(onRuler(zoneX,depth[0]),onRuler(zoneX,depth.at(-1)),'#e4eef8',2);
 for (const crossing of analysis.crossings) {
   const color='#ffca98';
   if (crossing.probes.length===1) {
     disc(...onRuler(zoneX,crossing.depth),4,color);
     continue;
   }
   const a=onRuler(zoneX-.36,crossing.depth), b=onRuler(zoneX+.36,crossing.depth);
   ctx.save();
   ctx.setLineDash([6,4]);
   line(a,b,'#0c1523',4);
   line(a,b,color,2);
   ctx.restore();
   disc(...onRuler(zoneX,crossing.depth),4,color);
 }
 // The shallow probe drives the surface effect. Deeper probes illuminate their own
 // bands on the exposed peat face. These are demo temperature bands.
 zones = [];
 const face = [p(-1,front,h(-1,front)), p(1,front,h(1,front)), p(1,front,bottom), p(-1,front,bottom)];
 for (let layer=0; layer<probes.length; layer++) {
   if (heatBand(probes[layer]) === 'cool') continue;
   const strength = Math.min(1.5, .85 + (probes[layer]-50)/28);
   if (layer===0) {
     for (const [x,z] of [[-.68,-.52],[-.46,-.64]]) {
       const [px,py] = p(x,z,h(x,z));
       zones.push({x:px,y:py,radius:s*.24,strength,layer});
     }
   } else {
     const z=front, y=locations[layer][2], x=layer===1 ? -.29*front : .32*front;
     const [px,py]=p(x,z,y), [nx,ny]=p(x+.12,z,y);
     const slope=Math.abs(nx-px)>1 ? (ny-py)/(nx-px) : 0;
     zones.push({x:px,y:py,layer,strength,radius:s*.36*strength*Math.max(.12,Math.abs(ca)),slope,face});
   }
 }
 const surfaceHot=heatBand(probes[0])!=='cool', peatHot=probes.slice(1).some(v=>heatBand(v)!=='cool');
 document.getElementById('viewType').textContent='Simulasi · '+(surfaceHot && peatHot ? 'Panas permukaan dan gambut' : surfaceHot ? 'Panas permukaan' : peatHot ? 'Panas dalam gambut' : 'Suhu di bawah 50 °C');
 refreshHeat();
 locations.forEach(([x,z,y],i)=>{let top=p(x,z,h(x,z)+.09),end=p(x,z,y);line(top,end,'#182331',4);line(top,end,'#b9c3bd',1.6);disc(...top,2.1,'#e0e6db');const col=heatColors[heatBand(probes[i])];disc(...end,i===selected?10:7,col+'44');if(i===selected){disc(...end,7,'#fff');disc(...end,5.5,'#172337')}disc(...end,4.5,col);const side=x*ca-z*sa>=0?1:-1;let lx=Math.max(56,Math.min(w-56,end[0]+side*Math.min(62,w*.09))),ly=end[1]+(i-1)*8;line(end,[lx,ly],col+'cc',1);let label=depth[i]+' cm · '+probes[i].toFixed(1)+'°';ctx.font='bold 11px monospace';let lw=ctx.measureText(label).width+12;ctx.fillStyle='#111a29';ctx.strokeStyle=col;ctx.beginPath();ctx.roundRect(lx-lw/2,ly-10,lw,20,4);ctx.fill();ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(label,lx,ly+4);ctx.textAlign='left';targets.push([lx,ly,i,lw/2],[...end,i,10])})
 }
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,base:yaw,moved:false};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const d=e.clientX-drag.x;if(Math.abs(d)>3)drag.moved=true;if(drag.moved){yaw=drag.base+d*.009;draw()}});
 canvas.addEventListener('pointerup',e=>{if(!drag)return;if(!drag.moved){const b=canvas.getBoundingClientRect(), hit=targets.find(([x,y,i,r])=>Math.abs(x-e.clientX+b.left)<=r&&Math.abs(y-e.clientY+b.top)<=Math.min(r,18));if(hit)choose(hit[2])}drag=null});
 canvas.addEventListener('pointercancel',()=>drag=null);
 return {
   draw,
   adjust(v){zoom=Math.max(.7,Math.min(1.45,zoom+v));draw()},
   rotate(){yaw+=Math.PI/8;draw()},
   reset(){yaw=initialYaw;zoom=1;draw()}
 };
}

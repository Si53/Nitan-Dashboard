const sceneProbeColors = {missing:'#748095', cool:'#8eacc4', steam:'#a9e7ff', char:'#ffbf7c', embers:'#ff5369'};
function temperatureStage(temperature) {
 if (!Number.isFinite(temperature)) return 'missing';
 if (temperature >= 200) return 'embers';
 if (temperature >= 100) return 'char';
 if (temperature >= 60) return 'steam';
 return 'cool';
}

// Orthographic projection of a sampled surface and four stratified peat faces.
function sceneRenderer(canvas, effects, labels, probeRail, read, choose) {
 const ctx=canvas.getContext('2d'), N=22, half=1, bottom=-.84;
 const annotations=labels.getContext('2d');
 const initialYaw=.35;
 const forest=[
   [-.81,-.61,.38],[-.61,-.72,.27],[-.84,-.35,.22],[-.34,-.82,.25],[-.08,-.73,.29],
   [.23,-.86,.34],[.48,-.66,.23],[.78,-.75,.30],[.83,-.43,.19],
   [-.46,-.34,.24],[-.13,-.40,.19],[.2,-.53,.20],[.51,-.37,.26],
   [-.72,-.05,.15],[-.32,-.02,.19],[.05,-.13,.21],[.40,-.10,.17],[.73,-.10,.22]
 ];
 let yaw=initialYaw,zoom=1, drag=null, targets=[];
 let wheelRotation=0, wheelFrame=0;
 function noise(x,z,s=1){const n=Math.sin(x*127.1+z*311.7+s*31.4)*43758.545;return n-Math.floor(n)}
 function h(x,z){return .12+.05*Math.sin(x*4+z*2)+.03*Math.cos(z*6-x*3)+.018*Math.sin(x*12+z*8)+.012*Math.cos(z*16-x*14)}
 function rgb(a,b,c){return 'rgb('+[a,b,c].map(Math.round).join(',')+')'}
 function line(a,b,color,width=1,pen=ctx){pen.beginPath();pen.moveTo(...a);pen.lineTo(...b);pen.strokeStyle=color;pen.lineWidth=width;pen.stroke()}
 function poly(pts,fill){ctx.fillStyle=fill;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.strokeStyle=fill;ctx.lineWidth=.5;ctx.stroke()}
 function disc(x,y,r,col,pen=ctx){pen.fillStyle=col;pen.beginPath();pen.arc(x,y,r,0,7);pen.fill()}
 // Keep the terrain cached while the lighter overlay animates.
 const fx = effects.getContext('2d');
 const motion = matchMedia('(prefers-reduced-motion: reduce)');
 let zones = [], frame = 0, inView = true, lastPaint = 0;
 const stageLabels = {steam:'Uap air', char:'Arang', embers:'Bara aktif'};
 let cutFace = [], plotLeft = 0;

 function mist(x, y, radius, opacity) {
   const fill = fx.createRadialGradient(x, y, 0, x, y, radius);
   fill.addColorStop(0, 'rgba(222,245,255,' + opacity + ')');
   fill.addColorStop(.53, 'rgba(173,215,239,' + opacity * .48 + ')');
   fill.addColorStop(1, 'rgba(173,215,239,0)');
   fx.fillStyle = fill;
   fx.fillRect(x-radius, y-radius, radius*2, radius*2);
 }

 function drawVapor(zone, time) {
   const {radius, rise, layer} = zone;
   mist(0, 0, radius*.9, .42);
   for (let i=0; i<7; i++) {
     const lift = (time*.39 + i/7) % 1;
     const x = radius*((noise(i,layer)-.5)*.95 + Math.sin(lift*5.8+i)*.19);
     const puff = radius*(.22+lift*.46);
     mist(x, -lift*rise, puff, Math.sin(Math.PI*lift)*.76);
   }
 }

 function drawCharcoal(radius, layer) {
   const edge = fx.createRadialGradient(0, 0, radius*.25, 0, 0, radius);
   edge.addColorStop(0, 'rgba(8,7,10,.98)');
   edge.addColorStop(.66, 'rgba(17,14,16,.95)');
   edge.addColorStop(1, 'rgba(26,17,18,0)');
   fx.fillStyle = edge;
   fx.fillRect(-radius,-radius,radius*2,radius*2);
   for (let i=0; i<22; i++) {
     const angle = i*2.4;
     const distance = radius * (.12 + .82*noise(i,layer,2));
     const x = Math.cos(angle)*distance, y = Math.sin(angle)*distance;
     const width = radius*(.11+.23*noise(i,layer,3));
     fx.fillStyle = i%3 ? '#121114' : '#383034';
     fx.beginPath();
     fx.moveTo(x-width*.58,y);
     fx.lineTo(x-width*.21,y-width*.67);
     fx.lineTo(x+width*.54,y-width*.38);
     fx.lineTo(x+width*.32,y+width*.55);
     fx.closePath();
     fx.fill();
   }
 }

 function drawEmbers(radius, layer, time, active) {
   if (active) {
     const pulse = .7+.17*Math.sin(time*2.2+layer);
     const glow = fx.createRadialGradient(0, 0, 0, 0, 0, radius);
     glow.addColorStop(0, 'rgba(255,91,25,' + pulse + ')');
     glow.addColorStop(.56, 'rgba(229,55,19,.47)');
     glow.addColorStop(1, 'rgba(197,37,17,0)');
     fx.fillStyle = glow;
     fx.fillRect(-radius,-radius,radius*2,radius*2);
   }
   const count = active ? 18 : 6;
   for (let i=0; i<count; i++) {
     const angle = i*2.4;
     const distance = radius*(.16+.74*noise(i,layer,6));
     const pulse = .5+.5*Math.sin(time*(1.3+noise(i,layer))+i*2.6);
     const width = Math.max(.8,radius*(active ? .036+.047*pulse : .038));
     fx.fillStyle = active && pulse > .62 ? '#ffe18c' : active ? '#ff7332' : 'rgba(219,62,31,' + (.34+.28*pulse) + ')';
     fx.beginPath();
     fx.ellipse(Math.cos(angle)*distance, Math.sin(angle)*distance, width, width*1.55, angle, 0, Math.PI*2);
     fx.fill();
   }
 }

 function paintHeat(now) {
   const {w,H} = sizeCanvas(effects);
   fx.clearRect(0,0,w,H);
   if (!zones.length || !w || !H) return;

   fx.save();
   fx.beginPath();
   fx.rect(plotLeft,0,w-plotLeft,H);
   fx.clip();
   fx.beginPath();
   cutFace.forEach(([x,y], i) => i ? fx.lineTo(x,y) : fx.moveTo(x,y));
   fx.closePath();
   fx.clip();

   const time = now / 1000;
   for (const zone of zones) {
     const {x, y, radius, layer, slope, stage} = zone;
     fx.save();
     fx.translate(x,y);
     if (stage === 'steam') {
       drawVapor(zone,time);
     } else {
       fx.transform(1,slope,0,.49,0,0);
       drawCharcoal(radius,layer);
       drawEmbers(radius,layer,time,stage==='embers');
     }
     fx.restore();
   }
   fx.restore();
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
 function draw(){
 const {w,H}=sizeCanvas(canvas);
 sizeCanvas(labels);
 ctx.clearRect(0,0,w,H);
 annotations.clearRect(0,0,w,H);
 targets=[];
 const {probes,selected,analysis}=read();
 if (!probes.length || !w || !H) { zones=[]; refreshHeat(); return; }
 const probeButtons=[...probeRail.children];
 const labelInset=10;
 plotLeft=labelInset+probeButtons[0].offsetWidth+10;
 const plotWidth=w-plotLeft;
 const centerX=plotLeft+plotWidth*.5;
 const ca=Math.cos(yaw),sa=Math.sin(yaw);
 const fitWidth=(plotWidth-14)/(2*(Math.abs(ca)+Math.abs(sa)));
 const s=Math.min(w*.245*1.20,H*.395*1.20,fitWidth)*zoom;
 function p(x,z,y){return [centerX+(x*ca-z*sa)*s,H*.403+((x*sa+z*ca)*.38-y*.91)*s]}
 ctx.save();
 ctx.beginPath();
 ctx.rect(plotLeft,0,plotWidth,H);
 ctx.clip();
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
 // Draw the farthest trees first so canopies overlap naturally during rotation.
 const trees=forest.slice().sort((a,b)=>(a[0]-b[0])*sa+(a[1]-b[1])*ca);
 for (const [x,z,height] of trees) {
   const base=h(x,z);
   line(p(x,z,base),p(x,z,base+height*.9),'#74614c',Math.max(1.4,s*.014));
   const crown=.05+height*.16;
   for (let k=0;k<16;k++) {
     const phase=k*2.399;
     const radius=crown*Math.sqrt(k/16);
     const [px,py]=p(x+Math.cos(phase)*radius,z+Math.sin(phase)*radius,
       base+height-radius*.62+Math.sin(k*4)*.019);
     const shade=noise(k,x,z);
     disc(px,py,s*(.021+height*.07+.012*shade),rgb(44+shade*31,74+shade*36,47+shade*20));
   }
 }
 ctx.restore();
 // Pick the visible face with the larger projected width.
 const zFace = Math.abs(ca) >= Math.abs(sa);
 const faceSide = (zFace ? ca : sa) >= 0 ? 1 : -1;
 function faceLocation(across) {
   return zFace ? [across*faceSide,faceSide] : [faceSide,-across*faceSide];
 }
 function facePoint(across, depthOffset) {
   const [x,z] = faceLocation(across);
   return p(x,z,h(x,z)-depthOffset);
 }
 const probeOffsets = [-.64,.05,.68];
 const probeTips=probeOffsets.map((across,i)=>facePoint(across,depth[i]*.012));
 const labelSizes=probeButtons.map(button=>[button.offsetWidth,button.offsetHeight]);
 const anchorY=probeTips.reduce((sum,point)=>sum+point[1],0)/probeTips.length;
 const stackHeight=labelSizes.reduce((sum,size)=>sum+size[1],14);
 const firstLabelTop=Math.max(8,Math.min(H-stackHeight-8,anchorY-stackHeight/2));
 const labelBoxes=[];
 const gap=10;
 probeButtons.forEach((button,i)=>{
   const [endX,endY]=probeTips[i];
   const [width,height]=labelSizes[i];
   const below=i===2;
   const desiredLeft=i===0 ? labelInset : below ? endX-width/2 : endX-width-gap;
   const desiredTop=i===0 ? firstLabelTop : below ? endY+gap : endY-height/2;
   const left=Math.max(labelInset,Math.min(w-width-labelInset,desiredLeft));
   let top=Math.max(8,Math.min(H-height-8,desiredTop));
   for (const box of labelBoxes) {
     const overlaps=left<box.right+4 && left+width>box.left-4 &&
       top<box.bottom+4 && top+height>box.top-4;
     if (overlaps && box.bottom+height+12<=H) top=box.bottom+4;
   }
   labelBoxes.push({left,top,right:left+width,bottom:top+height});
   button.style.left=left+'px';
   button.style.top=top+'px';
   if (endX<plotLeft || endX>w || endY<0 || endY>H) return;
   const color=sceneProbeColors[temperatureStage(probes[i])];
   const origin=below ? [left+width/2,top] : [left+width,top+height/2];
   line(origin,[endX,endY],color+(i===selected ? 'b3' : '73'),1,annotations);
 });
 annotations.save();
 annotations.beginPath();
 annotations.rect(plotLeft,0,plotWidth,H);
 annotations.clip();
 const zoneX = -.04;
 const onRuler=(x,cm)=>facePoint(x,cm*.012);
 line(onRuler(zoneX,depth[0]),onRuler(zoneX,depth.at(-1)),'#e4eef8',2,annotations);
 for (const crossing of analysis.crossings) {
   const color='#ffca98';
   if (!crossing.estimated) {
     disc(...onRuler(zoneX,crossing.depth),4,color,annotations);
     continue;
   }
   const a=onRuler(zoneX-.36,crossing.depth), b=onRuler(zoneX+.36,crossing.depth);
   annotations.save();
   annotations.setLineDash([6,4]);
   line(a,b,'#0c1523',4,annotations);
   line(a,b,color,2,annotations);
   annotations.restore();
   disc(...onRuler(zoneX,crossing.depth),4,color,annotations);
 }
 // Clip all effects to the exposed face, with clearance below the top edge.
 const surfaceEdge = Array.from({length:N+1}, (_,i)=>facePoint(-1+2*i/N,.055));
 cutFace = [...surfaceEdge, ...[1,-1].map(across=>{
   const [x,z]=faceLocation(across);
   return p(x,z,bottom);
 })];
 zones = probes.flatMap((temperature,layer)=>{
   const stage=temperatureStage(temperature);
   if (stage==='cool' || stage==='missing') return [];
   const depthOffset=depth[layer]*.012;
   const xAt=probeOffsets[layer]+(layer===2 ? -.16 : .13);
   const [x,y]=facePoint(xAt,depthOffset);
   const [nx,ny]=facePoint(xAt+.1,depthOffset);
   return [{x,y,stage,layer,rise:s*(depthOffset-.055)*.75,
     radius:s*(stage==='embers' ? .34 : stage==='char' ? .30 : .22),
     slope:nx===x ? 0 : (ny-y)/(nx-x)}];
 });
 const stages=[...new Set(zones.map(zone=>stageLabels[zone.stage]))];
 document.getElementById('viewType').textContent='Simulasi · '+(stages.length ? stages.join(' · ') : probes.every(Number.isFinite) ? 'Di bawah 60 °C' : 'Bacaan probe belum lengkap');
 refreshHeat();
 probeOffsets.forEach((across,i)=>{
   const top=facePoint(across,-.09), end=probeTips[i];
   const color=sceneProbeColors[temperatureStage(probes[i])];
   line(top,end,'#182331',3,annotations);
   line(top,end,'#b9c3bd',1.25,annotations);
   disc(...top,2,'#d7e4dc',annotations);
   disc(...end,i===selected ? 9 : 6,color+'55',annotations);
   if (i===selected) {
     disc(...end,7,'#fff',annotations);
     disc(...end,5.5,'#172337',annotations);
   }
   disc(...end,4,color,annotations);
   if (end[0]>=plotLeft && end[0]<=w && end[1]>=0 && end[1]<=H) targets.push([...end,i,12]);
 });
 annotations.restore();
 }
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,base:yaw,moved:false};canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;const d=e.clientX-drag.x;if(Math.abs(d)>3)drag.moved=true;if(drag.moved){yaw=drag.base+d*.009;draw()}});
 canvas.addEventListener('pointerup',e=>{if(!drag)return;if(!drag.moved){const b=canvas.getBoundingClientRect(), hit=targets.find(([x,y,i,r])=>Math.abs(x-e.clientX+b.left)<=r&&Math.abs(y-e.clientY+b.top)<=Math.min(r,18));if(hit)choose(hit[2])}drag=null});
 canvas.addEventListener('wheel', event=>{
   if (event.ctrlKey || event.metaKey) return;
   const horizontal = event.shiftKey ? event.deltaX || event.deltaY : event.deltaX;
   if (!horizontal || (!event.shiftKey && Math.abs(horizontal)<Math.abs(event.deltaY))) return;
   event.preventDefault();
   const units = event.deltaMode===1 ? 16 : event.deltaMode===2 ? canvas.clientWidth : 1;
   wheelRotation += horizontal*units*.005;
   if (wheelFrame) return;
   wheelFrame=requestAnimationFrame(()=>{
     yaw+=Math.max(-.7,Math.min(.7,wheelRotation));
     wheelRotation=0;
     wheelFrame=0;
     draw();
   });
 },{passive:false});
 canvas.addEventListener('pointercancel',()=>drag=null);
 return {
   draw,
   adjust(v){zoom=Math.max(.7,Math.min(1.45,zoom+v));draw()},
   rotate(){yaw+=Math.PI/8;draw()},
   reset(){yaw=initialYaw;zoom=1;draw()}
 };
}

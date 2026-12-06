const icons={layers:'M2 9 12 3l10 6-10 6z M2 13l10 6 10-6 M2 17l10 6 10-6',flask:'M9 3h6 M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 15h8',cube:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10',pulse:'M2 13h5l3-8 4 15 3-9 2 2h3',rotate:'M4 9a8 8 0 1 1 0 7 M4 3v6h6',target:'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M10 12h4',drag:'M3 12h18 M7 8l-4 4 4 4 M17 8l4 4-4 4',pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',wave:'M2 8q3-4 6 0t6 0 7 0 M2 15q3-4 6 0t6 0 7 0',chart:'M3 3v17h18 M6 15l4-5 4 2 6-7',play:'M7 4l13 8-13 8z',pause:'M8 4v16 M16 4v16',close:'M6 6l12 12 M6 18 18 6',send:'M5 12h14 M12 5l7 7-7 7'};
function icon(n){return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+icons[n]+'"/></svg>'}
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const $=id=>document.getElementById(id);
const stations=[
 {name:'Titik A-01',group:'A',province:'Jawa Barat',lat:-6.97398,lon:107.63052,base:[33.4,49.7,62.8],gas:1928},
 {name:'Titik A-02',group:'A',province:'Jawa Barat',lat:-6.97335,lon:107.63116,base:[29.6,38.4,46.2],gas:1420},
 {name:'Titik A-03',group:'A',province:'Jawa Barat',lat:-6.97500,lon:107.63092,base:[30.8,43.2,55.6],gas:1660},
 {name:'Titik B-01',group:'B',province:'Jawa Barat',lat:-6.89164,lon:107.61052,base:[28.5,35.7,42.7],gas:1340},
 {name:'Titik B-02',group:'B',province:'Jawa Barat',lat:-6.89075,lon:107.61094,base:[36.9,61.7,82.4],gas:1930},
 {name:'Titik B-03',group:'B',province:'Jawa Barat',lat:-6.88959,lon:107.61114,base:[54.3,103.1,156.8],gas:2480},
 {name:'Titik C-01',group:'C',province:'Jawa Barat',lat:-6.92743,lon:107.77364,base:[55.2,112.8,173.6],gas:2540},
 {name:'Titik C-02',group:'C',province:'Jawa Barat',lat:-6.92659,lon:107.77448,base:[81.9,168.2,268.4],gas:3020},
 {name:'Titik C-03',group:'C',province:'Jawa Barat',lat:-6.92563,lon:107.77348,base:[167.8,281.6,418.5],gas:3650}
];
const provinceNames=[...new Set(stations.map(site=>site.province))];
let province=stations[0].province;
const provinceButtons=provinceNames.map(name=>{
 const button=document.createElement('button');
 button.type='button';
 button.textContent=name;
 button.onclick=()=>selectProvince(name);
 $('provinceFilters').append(button);
 return {name,button};
});
const heatColors={cool:'#49e58c',warm:'#ffd21f',hot:'#ff4355'};
const colors=['#89caf0','#f3bc74','#fb6a73'],depth=[20,40,60];let station=0,selected=2,minute=30;
function value(si,probe,t){const extra=[18,13,8][probe];const curve=t<=6?t/6:(30-t)/24;return stations[si].base[probe]+extra*curve+Math.sin(t*.54+probe)*Math.sin(t*Math.PI/30)*1.2}
// Display bands for the simulated readings, shared by the cards and animation.
function heatBand(temperature) {
 return temperature >= 60 ? 'hot' : temperature >= 50 ? 'warm' : 'cool';
}
function values(index=station){return depth.map((_,probe)=>value(index,probe,minute))}
function stationReadings() {
 return stations.map((_,i)=>{
   const temperatures=values(i);
   const peak=Math.max(...temperatures);
   return {temperatures,peak,depth:depth[temperatures.indexOf(peak)]};
 });
}
function sizeCanvas(c){const b=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),w=b.width,H=b.height;if(c.width!==Math.round(w*d)||c.height!==Math.round(H*d)){c.width=Math.round(w*d);c.height=Math.round(H*d)}c.getContext('2d').setTransform(d,0,0,d,0,0);return {w,H}}
function selectProvince(name){
 province=name;
 if(name && stations[station].province!==name) station=stations.findIndex(site=>site.province===name);
 mapPanel.setProvince(name);
 mapPanel.select(station,false);
 render();
 $('sites').scrollTop=0;
}
function selectSite(i){
 station=i;
 mapPanel.select(i);
 render();
 const list=$('sites');
 const row=list.children[i];
 const listBounds=list.getBoundingClientRect();
 const rowBounds=row.getBoundingClientRect();
 if(rowBounds.top<listBounds.top) list.scrollTop+=rowBounds.top-listBounds.top;
 else if(rowBounds.bottom>listBounds.bottom) list.scrollTop+=rowBounds.bottom-listBounds.bottom;
}
function selectProbe(i){selected=i;render()}
const analysis=setupTemperatureAnalysis(depth);
const scene=sceneRenderer($('terrain'), $('heatEffects'),
 ()=>({probes:values(),selected,analysis:analysis.sceneState}),selectProbe);
const mapPanel=inspectionMap(stations,selectSite,()=>selectProvince(null));
function render(){let s=stations[station],v=values(),max=Math.max(...v);$('stationName').textContent=s.name;$('sceneLabel').textContent=s.name.toUpperCase()+' / SIMULASI';$('state').className='status';$('state').dataset.heat=heatBand(max);$('state').textContent=max>=60?'≥ 60 °C':max>=50?'≥ 50 °C':'< 50 °C';$('coords').innerHTML=icon('pin')+s.lat.toFixed(5)+', '+s.lon.toFixed(5);$('gas').textContent=Math.round(s.gas+Math.sin(minute/30*Math.PI)*132)+' RAW';
 [...$('probes').children].forEach((el,i)=>{el.dataset.heat=heatBand(v[i]);el.setAttribute('aria-pressed',selected===i);el.querySelector('strong').innerHTML=v[i].toFixed(1)+'<small> °C</small>'});
 const readings=stationReadings();
 let visibleCount=0;
 [...$('sites').children].forEach((el,i)=>{
   const {peak}=readings[i];
   el.hidden=Boolean(province && stations[i].province!==province);
   if (!el.hidden) visibleCount++;
   el.setAttribute('aria-pressed',i===station);
   el.dataset.heat=heatBand(peak);
   el.querySelector('.temp').textContent=peak.toFixed(1)+' °C';
 });
 for(const {name,button} of provinceButtons) button.setAttribute('aria-pressed',name===province);
 $('siteCount').textContent=String(visibleCount).padStart(2,'0');
 $('siteScope').textContent=province ?? 'Semua provinsi';
 mapPanel.updateReadings(readings);
 analysis.render(v);
 scene.draw();
}
depth.forEach((depthCm,i)=>{
 const probe=document.createElement('button');
 probe.className='probe';
 probe.type='button';
 probe.style.setProperty('--p',colors[i]);
 probe.innerHTML='<b>T'+(i+1)+'</b><span>'+depthCm+' cm</span><strong></strong>';
 probe.onclick=()=>selectProbe(i);
 $('probes').append(probe);
});
stations.forEach((site,i)=>{
 const row=document.createElement('button');
 row.className='site';
 row.type='button';
 row.innerHTML='<span class="pin">'+icon('pin')+'</span><span><strong>'+site.name+'</strong><small>'+site.lat.toFixed(5)+', '+site.lon.toFixed(5)+'</small></span><span class="temp"></span>';
 row.onclick=()=>selectSite(i);
 $('sites').append(row);
});
$('plus').onclick=()=>scene.adjust(.12);$('minus').onclick=()=>scene.adjust(-.12);$('rotate').onclick=()=>scene.rotate();$('reset').onclick=()=>scene.reset();
const viewerLayout=document.querySelector('.viewerLayout');
const revealViewer=new IntersectionObserver(([entry], observer)=>{
 if (!entry.isIntersecting) return;
 viewerLayout.classList.add('is-visible');
 observer.disconnect();
},{threshold:.2});
revealViewer.observe(viewerLayout);
setupDashboardChat(()=>{
 const readings=stationReadings();
 return {points:stations.map((site,i)=>({...site,...readings[i]})),station,province,depths:depth};
});
new ResizeObserver(render).observe($('view'));render();

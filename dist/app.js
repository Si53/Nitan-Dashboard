const icons={layers:'M2 9 12 3l10 6-10 6z M2 13l10 6 10-6 M2 17l10 6 10-6',flask:'M9 3h6 M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 15h8',cube:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10',pulse:'M2 13h5l3-8 4 15 3-9 2 2h3',rotate:'M4 9a8 8 0 1 1 0 7 M4 3v6h6',target:'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M10 12h4',drag:'M3 12h18 M7 8l-4 4 4 4 M17 8l4 4-4 4',pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',wave:'M2 8q3-4 6 0t6 0 7 0 M2 15q3-4 6 0t6 0 7 0',chart:'M3 3v17h18 M6 15l4-5 4 2 6-7',play:'M7 4l13 8-13 8z',pause:'M8 4v16 M16 4v16',close:'M6 6l12 12 M6 18 18 6',send:'M5 12h14 M12 5l7 7-7 7',history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',more:'M5 12h.01 M12 12h.01 M19 12h.01'};
function icon(n){return '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+icons[n]+'"/></svg>'}
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const $=id=>document.getElementById(id);
const live=new URLSearchParams(location.search).get('mode')==='live';
const demoStations=[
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
let stations=live?[]:demoStations;
let province=stations[0]?.province ?? null;
let provinceButtons=[];
function buildProvinceButtons() {
 const names=[...new Set(stations.map(site=>site.province))];
 provinceButtons=names.map(name=>{
   const button=document.createElement('button');
   button.type='button';
   button.textContent=name;
   button.onclick=()=>selectProvince(name);
   return {name,button};
 });
 $('provinceFilters').replaceChildren(...provinceButtons.map(({button})=>button));
 $('provinceFilters').hidden=!names.length;
}
buildProvinceButtons();
const heatColors={cool:'#49e58c',warm:'#ffd21f',hot:'#ff4355'};
const colors=['#89caf0','#f3bc74','#fb6a73'],depth=[20,40,60];let station=0,selected=2,minute=30;
function value(si,probe,t){const extra=[18,13,8][probe];const curve=t<=6?t/6:(30-t)/24;return stations[si].base[probe]+extra*curve+Math.sin(t*.54+probe)*Math.sin(t*Math.PI/30)*1.2}
// Display bands for the simulated readings, shared by the cards and animation.
function heatBand(temperature) {
 return temperature >= 60 ? 'hot' : temperature >= 50 ? 'warm' : 'cool';
}
function values(index=station){
 return live?stations[index].temperatures:depth.map((_,probe)=>value(index,probe,minute));
}
function stationReadings() {
 return stations.map((_,i)=>{
   const temperatures=values(i);
   const peak=Math.max(...temperatures.filter(Number.isFinite));
   return {temperatures,peak,depth:depth[temperatures.indexOf(peak)]};
 });
}
function sizeCanvas(c){const b=c.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2),w=b.width,H=b.height;if(c.width!==Math.round(w*d)||c.height!==Math.round(H*d)){c.width=Math.round(w*d);c.height=Math.round(H*d)}c.getContext('2d').setTransform(d,0,0,d,0,0);return {w,H}}
const stationManager=live?null:createStationManager(stations,{onChange:refreshStations,getPeak:i=>Math.max(...values(i))});
const pointActive=i=>Boolean(stations[i]) && (live || stationManager.isActive(i));
function inScope(i) {
 return pointActive(i) && (!province || stations[i].province===province);
}
function ensureSelection() {
 if(inScope(station)) return;
 const next=stations.findIndex((_,i)=>i>station && inScope(i));
 station=next>=0 ? next : stations.findIndex((_,i)=>inScope(i));
}
function refreshStations() {
 const previous=station;
 ensureSelection();
 mapPanel.refreshStations(station,station!==previous);
 render();
}
function selectProvince(name){
 province=name;
 ensureSelection();
 mapPanel.setProvince(name);
 mapPanel.select(station,false);
 render();
 $('sites').scrollTop=0;
}
function selectSite(i){
 if(!inScope(i)) return;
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
const scene=sceneRenderer($('terrain'), $('heatEffects'), $('terrainLabels'), $('sceneProbes'),
 ()=>({probes:station<0 ? [] : values(),selected,analysis:analysis.sceneState}),selectProbe);
ensureSelection();
const mapPanel=inspectionMap(stations,selectSite,()=>selectProvince(null),pointActive,station,live);
const viewerLayout=document.querySelector('.viewerLayout');
function render(){
 const hasStation=station>=0;
 $('viewerEmpty').hidden=hasStation;
 $('detailEmpty').hidden=hasStation;
 viewerLayout.hidden=!hasStation;
 $('detailReadout').hidden=!hasStation;

 const readings=stationReadings();
 let visibleCount=0;
 [...$('sites').children].forEach((el,i)=>{
   const {peak}=readings[i];
   const selectButton=el.querySelector('.site');
   el.hidden=!inScope(i);
   if (!el.hidden) visibleCount++;
   selectButton.setAttribute('aria-pressed',i===station);
   selectButton.dataset.heat=heatBand(peak);
   selectButton.querySelector('.temp').textContent=peak.toFixed(1)+' °C';
 });
 for(const {name,button} of provinceButtons) button.setAttribute('aria-pressed',name===province);
 $('siteCount').textContent=String(visibleCount).padStart(2,'0');
 $('siteScope').textContent=province ?? (live?'Data IoT · kiriman tombol':'Semua provinsi');
 $('sitesEmpty').hidden=visibleCount>0;
 mapPanel.updateReadings(readings);
 if(!hasStation) return;

 const s=stations[station];
 const {temperatures:v,peak:max}=readings[station];
 $('stationName').textContent=s.name;
 $('sceneLabel').textContent=s.name;
 $('state').className='status';
 $('state').dataset.heat=heatBand(max);
 $('state').textContent=max>=60?'≥ 60 °C':max>=50?'≥ 50 °C':'< 50 °C';
 $('coords').innerHTML=icon('pin')+s.lat.toFixed(5)+', '+s.lon.toFixed(5);
 $('gas').textContent=live ? (s.gas===null?'—':s.gas+' RAW') : Math.round(s.gas+Math.sin(minute/30*Math.PI)*132)+' RAW';
 if (live) $('measuredAt').textContent='Diukur '+measurementClock.format(new Date(s.measuredAt))+' WIB';
 [...$('probes').children].forEach((el,i)=>{
   const temperature=v[i];
   el.dataset.heat=Number.isFinite(temperature)?heatBand(temperature):'';
   el.setAttribute('aria-pressed',selected===i);
   el.querySelector('strong').innerHTML=Number.isFinite(temperature)?temperature.toFixed(1)+'<small> °C</small>':'—';
 });
 [...$('sceneProbes').children].forEach((el,i)=>{
   el.setAttribute('aria-pressed',selected===i);
   el.style.setProperty('--probe-color',sceneProbeColors[temperatureStage(v[i])]);
   el.querySelector('strong').textContent=Number.isFinite(v[i])?probeTemperature.format(v[i])+' °C':'—';
 });
 analysis.render(v);
 scene.draw();
}
const probeTemperature=new Intl.NumberFormat('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1});
depth.forEach((depthCm,i)=>{
 const probe=document.createElement('button');
 probe.className='probe';
 probe.type='button';
 probe.style.setProperty('--p',colors[i]);
 probe.innerHTML='<b>T'+(i+1)+'</b><span>'+depthCm+' cm</span><strong></strong>';
 probe.onclick=()=>selectProbe(i);
 $('probes').append(probe);
 const sceneProbe=document.createElement('button');
 sceneProbe.className='sceneProbe';
 sceneProbe.type='button';
 sceneProbe.innerHTML='<span>T'+(i+1)+' · '+depthCm+' cm</span><strong></strong>';
 sceneProbe.onclick=()=>selectProbe(i);
 $('sceneProbes').append(sceneProbe);
});
function buildStationRows() {
 const rows=stations.map((site,i)=>{
 const row=document.createElement('div');
 row.className='siteRow';
 const selectButton=document.createElement('button');
 selectButton.className='site';
 selectButton.type='button';
 selectButton.innerHTML='<span class="pin">'+icon('pin')+'</span><span><strong>'+site.name+'</strong><small>'+site.lat.toFixed(5)+', '+site.lon.toFixed(5)+'</small></span><span class="temp"></span>';
 selectButton.onclick=()=>selectSite(i);
 row.append(selectButton);
 if (stationManager) {
   const {more,actions}=stationManager.createMenu(i);
   row.append(more,actions);
 }
 return row;
 });
 $('sites').replaceChildren(...rows);
}
buildStationRows();
$('plus').onclick=()=>scene.adjust(.12);$('minus').onclick=()=>scene.adjust(-.12);$('rotate').onclick=()=>scene.rotate();$('reset').onclick=()=>scene.reset();
const revealViewer=new IntersectionObserver(([entry], observer)=>{
 if (!entry.isIntersecting) return;
 viewerLayout.classList.add('is-visible');
 observer.disconnect();
},{threshold:.2});
revealViewer.observe(viewerLayout);
setupDashboardChat(()=>{
 const readings=stationReadings();
 const points=stations.map((site,i)=>({...site,...readings[i]})).filter((_,i)=>pointActive(i));
 return {points,station:stations[station]?.name,province,depths:depth,live};
});
const measurementClock=new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'medium',timeZone:'Asia/Jakarta'});
new ResizeObserver(render).observe($('view'));
render();

if (live) {
 $('demoMode').removeAttribute('aria-current');
 $('liveMode').setAttribute('aria-current','page');
 $('siteHistoryOpen').hidden=true;
 $('geo').setAttribute('aria-label','Peta koordinat titik pemeriksaan IoT');
 $('measuredAt').hidden=false;
 $('chatGreeting').textContent='Tanya tentang gambut, kiriman alat IoT, atau perkiraan kedalaman ambang suhu.';
 document.querySelector('.intro p').textContent='Pemeriksaan langsung dari kiriman tombol alat NITAN.';
 const status=$('liveStatus');
 status.hidden=false;
 status.textContent='Memuat kiriman IoT…';
 const setStatus=text=>{if(status.textContent!==text) status.textContent=text;};

 watchLiveReadings({
   onReadings(payload,changed) {
     if (changed) {
       const next=payload.points.map(point=>({
         name:'Titik '+point.site_id, group:point.site_id,
         province:point.province ?? 'Provinsi belum diisi',
         lat:point.latitude, lon:point.longitude, temperatures:point.temperature_c,
         gas:point.mq7_raw, measuredAt:point.measured_at, receivedAt:point.received_at
       }));
       const topologyChanged=next.length!==stations.length || next.some((site,i)=>
         ['name','province','lat','lon'].some(key=>site[key]!==stations[i]?.[key])
       );
       const previous=stations[station]?.name;
       stations=next;
       station=stations.findIndex(site=>site.name===previous);
       if (!stations.some(site=>site.province===province)) province=null;
       ensureSelection();
       if (topologyChanged) {
         buildProvinceButtons();
         buildStationRows();
         mapPanel.setStations(stations,province,station);
       }
       render();
     }
     if (!payload.ingest_ready) {
       setStatus('Penerimaan belum diaktifkan. Menunggu konfigurasi bridge MQTT.');
     } else if (!stations.length) {
       setStatus('Menunggu kiriman pertama dari tombol alat.');
     } else {
       const latest=stations.reduce((last,site)=>site.receivedAt>last?site.receivedAt:last,'');
       setStatus('Kiriman terakhir diterima '+measurementClock.format(new Date(latest))+' WIB');
     }
   },
   onError() {
     setStatus(stations.length
       ? 'Pembaruan terganggu. Menampilkan kiriman terakhir yang tersedia.'
       : 'Data IoT belum bisa diambil. Sedang mencoba kembali.');
   }
 });
}

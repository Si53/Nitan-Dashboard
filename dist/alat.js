const parts = [
 ['probe','Termokopel tipe K','Suhu','Target final · 3 probe','Ujung logam mengukur suhu pada kedalaman 20, 40, dan 60 cm. Masing-masing berada pada satu titik kedalaman di sepanjang batang probe.','Selisih tegangan termokopel → MAX6675.'],
 ['max','MAX6675','Konversi','Rantai sensor suhu','Setiap modul membaca satu termokopel dan mengubah sinyalnya menjadi nilai suhu digital.','Tiga kanal suhu → ESP32.'],
 ['mq','MQ-7','Gas','Sensor prototipe','Elemen peka gas mengubah respons listriknya saat terpapar gas. Perangkat membaca tegangan keluaran melalui pembagi tegangan.','ADC ESP32 menyimpan respons RAW. Nilai ppm memerlukan kalibrasi.'],
 ['esp','ESP32','Pemrosesan','Pengendali prototipe','Membaca tiga kanal suhu dan respons gas. Pada rancangan final, pengendali mengaitkan hasil dengan koordinat GPS untuk setiap pemeriksaan.','Rekaman titik → tampilan lokal dan pengirim radio.'],
 ['gps','GPS NEO-6M','Lokasi','Pengembangan final','Modul memperoleh koordinat setelah menerima sinyal satelit yang memadai. Koordinat digunakan untuk menandai titik pemeriksaan.','Data lokasi serial → ESP32.'],
 ['radio','nRF24L01+ PA/LNA','Radio','Pengembangan final · sepasang modul','Modul pada alat petugas mengirim paket pengukuran ke modul penerima di posko. Antena digunakan untuk komunikasi radio antarmodul.','Pengirim → penerima posko → gateway yang direncanakan.'],
 ['tft','TFT 2 inci','Tampilan','Pengembangan final','Layar pada alat yang dibawa petugas menampilkan pembacaan sensor di lokasi pemeriksaan.','Data ESP32 → tampilan lokal.'],
 ['lcd','LCD 16×2 I²C','Tampilan awal','Prototipe penyisihan','Menampilkan dua baris karakter. Pada prototipe awal, tampilan suhu dan gas bergantian.','ESP32 → modul I²C → LCD.'],
 ['buzz','Buzzer','Peringatan','Keluaran prototipe','Mengubah sinyal kendali menjadi bunyi sehingga petugas dapat mendengar peringatan lokal.','Kendali ESP32 → bunyi.'],
 ['power','Modul UPS','Daya','Perbaikan jalur daya','Menyuplai rangkaian alat. Saat uji video penyisihan, tim memakai power bank sementara karena jalur UPS perlu diperbaiki.','Sumber daya → pengendali, sensor, dan keluaran.'],
 ['box','Box proyek','Rumah alat','Pengembangan final','Menampung rangkaian alat yang dibawa petugas dan menyediakan ruang untuk penataan modul serta kabel sensor.','Perlindungan mekanis untuk elektronik.']
];
const canvas=document.getElementById('partModel'),ctx=canvas.getContext('2d');
let current=0,yaw=.65,pitch=.38,start;
const green='#278572',blue='#286ca4',steel='#a6b6c3',dark='#28303a',gold='#d8ae68';
function geometry(id) {
 const faces=[];
 function prism(outline,y,height,color) {
   const low=outline.map(([x,z])=>[x,y,z]),high=outline.map(([x,z])=>[x,y+height,z]);
   faces.push([high,color,1.1],[low,color,.65]);
   for(let i=0;i<low.length;i++){const j=(i+1)%low.length;faces.push([[low[i],low[j],high[j],high[i]],color,.71+.14*Math.cos(i)]);}
 }
 function box(x,y,z,w,h,d,color){prism([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],y,h,color);}
 function cylinder(x,y,z,r,h,color){prism(Array.from({length:24},(_,i)=>[x+r*Math.cos(i*Math.PI/12),z+r*Math.sin(i*Math.PI/12)]),y,h,color);}
 function pins(x,z,count){for(let i=0;i<count;i++)box(x+i*.15,-.13,z,.05,.23,.05,gold);}
 function board(c=green){box(0,0,0,2.45,.10,1.48,c);}
 if(id==='probe'){
   cylinder(0,-1.12,0,.045,2.25,steel);box(0,1.08,0,.56,.13,.18,dark);
   for(const y of [-.25,-.67,-1.08])cylinder(0,y,0,.073,.07,gold);
 }else if(id==='box'){
   box(0,-.36,0,2.4,.66,1.4,dark);box(0,.30,0,2.45,.09,1.46,'#516276');
   for(const x of [-1,1])for(const z of [-.54,.54])cylinder(x,.39,z,.055,.015,steel);
 }else if(id==='buzz'){
   cylinder(0,-.23,0,.68,.55,dark);cylinder(0,.32,0,.2,.015,'#0a1016');pins(-.14,0,3);
 }else{
   board(id==='max'||id==='gps'?blue:green);
   if(id==='esp'){box(-.18,.1,0,1.15,.18,.84,steel);box(1.06,.1,0,.36,.24,.43,steel);pins(-1,-.64,15);pins(-1,.64,15);}
   if(id==='max'){box(-.62,.1,0,.65,.37,.76,'#44ac74');for(const z of [-.18,.18])cylinder(-.62,.47,z,.10,.018,steel);box(.30,.11,0,.52,.14,.45,dark);pins(.45,.60,5);}
   if(id==='mq'){cylinder(0,.1,0,.50,.62,steel);for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)if(i*i+j*j<13)cylinder(i*.113,.72,j*.113,.033,.008,dark);pins(-.94,.62,4);}
   if(id==='gps'){box(-.24,.10,0,1.21,.24,1.04,'#e1ccac');box(-.24,.35,0,.77,.025,.66,'#d7b487');pins(.64,.58,4);}
   if(id==='radio'){box(-.22,.10,0,.96,.19,.87,steel);box(.92,.10,0,.46,.25,.34,gold);cylinder(1.10,.35,0,.09,1.20,dark);pins(-1,.55,6);}
   if(id==='lcd'||id==='tft'){box(0,.1,0,2.17,.13,1.24,dark);box(0,.235,0,1.86,.012,.92,id==='lcd'?'#729c69':'#193454');for(let i=0;i<(id==='lcd'?2:3);i++)box(-.28,.25,-.22+i*.21,1.05-i*.12,.012,.065,id==='lcd'?dark:'#80bccd');pins(-1,.65,10);}
   if(id==='power'){for(const z of [-.31,.31])box(-.15,.10,z,1.50,.36,.47,'#557aa0');box(.98,.10,0,.38,.28,.50,steel);}
 }
 return faces;
}
function paint() {
 const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,d=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 const scale=Math.min(w*.24,h*.30),cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 function project([x,y,z]){const u=x*cy-z*sy,v=x*sy+z*cy;return [w*.5+scale*u,h*.53+scale*(v*sp-y*cp),v*cp+y*sp];}
 const surfaces=meshes[current].map(([vertices,color,light])=>({points:vertices.map(project),color,light}));
 for(const f of surfaces)f.depth=f.points.reduce((a,p)=>a+p[2],0)/f.points.length;
 surfaces.sort((a,b)=>a.depth-b.depth);
 for(const {points,color,light} of surfaces){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle='rgb('+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(color.slice(i,i+2),16)*light))).join(',')+')';ctx.fill();ctx.strokeStyle='#111b2350';ctx.lineWidth=.6;ctx.stroke();}
}
const meshes=parts.map(part=>geometry(part[0]));
function selectPart(i){
 current=i;yaw=.65;pitch=.38;
 const [,name,,stage,desc,io]=parts[i];
 for(const [id,text] of Object.entries({partName:name,partStage:stage,partDesc:desc,partIO:io}))document.getElementById(id).textContent=text;
 canvas.setAttribute('aria-label','Model skematis 3D '+name);
 Array.from(document.getElementById('componentList').children).forEach((b,j)=>b.setAttribute('aria-pressed',i===j));paint();
}
parts.forEach(([,name,role],i)=>{const button=document.createElement('button');button.innerHTML='<span>'+name+'</span><small>'+role+'</small>';button.onclick=()=>selectPart(i);document.getElementById('componentList').append(button);});
canvas.onpointerdown=e=>{start=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(start){yaw=start[2]+(e.clientX-start[0])*.012;pitch=Math.min(1.3,Math.max(-.7,start[3]+(e.clientY-start[1])*.008));paint();}};
canvas.onpointerup=canvas.onpointercancel=()=>{start=null;};
document.getElementById('turn').onclick=()=>{yaw+=Math.PI/4;paint();};
new ResizeObserver(paint).observe(canvas);selectPart(0);

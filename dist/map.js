function inspectionMap(stations, chooseStation, showAll) {
  let province=stations[0].province;
  let group=null;
  const map = L.map('geo', {scrollWheelZoom:false, maxZoom:19, minZoom:3});
  const locations = stations.map(s => [s.lat, s.lon]);
  const layers = {
    satellite:L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom:19, attribution:'Citra © Esri, Vantor, Earthstar Geographics, GIS User Community'
    }),
    streets:L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    })
  };
  const heatPane=map.createPane('stationHeat');
  heatPane.style.zIndex=350;
  heatPane.style.pointerEvents='none';
  layers.satellite.addTo(map);
  let active='satellite';
  const visible=i=>(!province || stations[i].province===province) &&
    (group===null || stations[i].group===group);
  function fit() {
    const points=locations.filter((_,i)=>visible(i));
    map.fitBounds(points,{paddingTopLeft:[110,40],paddingBottomRight:[42,38],maxZoom:18,animate:false});
  }
  L.control.scale({imperial:false}).addTo(map);
  function pin(i, selected) {
    return L.divIcon({className:'probePin'+(selected?' is-selected':''),html:'<span><b>'+stations[i].name.split(' ')[1]+'</b></span>',iconSize:[32,32],iconAnchor:[16,35]});
  }
  const markers=stations.map((s,i)=>L.marker(locations[i],{icon:pin(i,i===0),title:'Pilih '+s.name,alt:'Pilih '+s.name})
    .on('click',()=>chooseStation(i)));
  const groups=new Map();
  stations.forEach((site,i)=>{
    if(!groups.has(site.group)) groups.set(site.group,[]);
    groups.get(site.group).push(i);
  });
  const groupMarkers=[...groups].map(([key,indexes])=>{
    const center=[0,1].map(axis=>indexes.reduce((sum,i)=>sum+locations[i][axis],0)/indexes.length);
    const coords=center.map(value=>value.toFixed(3)).join(', ');
    const title=coords+' · '+indexes.length+' titik simulasi';
    const html='<span><b>'+indexes.length+'</b> '+coords+'</span>';
    return {indexes, marker:L.marker(center,{
      icon:L.divIcon({className:'mapCluster',html,iconSize:[132,29],iconAnchor:[66,29]}),
      title,alt:title
    }).on('click',()=>{
      showGroup(key);
      chooseStation(indexes.find(i=>visible(i)));
    })};
  });
  function showGroup(key) {
    group=key;
    markers.forEach((marker,i)=>{
      if(group!==null && visible(i)) marker.addTo(map);
      else marker.remove();
    });
    groupMarkers.forEach(({indexes,marker})=>{
      if(group===null && indexes.some(visible)) marker.addTo(map);
      else marker.remove();
    });
    fit();
    syncHeatLayer();
  }
  function setProvince(name) {
    province=name;
    showGroup(null);
  }
  const heatLayer=stationHeatmap(locations);
  const heatBadge=document.getElementById('heatMapBadge');
  function syncHeatLayer() {
    const visible=active==='streets' && group!==null;
    if(visible) heatLayer.addTo(map);
    else heatLayer.remove();
    heatBadge.hidden=!visible;
  }

  const priority=L.control({position:'topleft'});
  let priorityIndex=-1;
  let activePriority='';
  const temperature=new Intl.NumberFormat('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1});
  const card=L.DomUtil.create('div','mapPriority');
  card.innerHTML='<strong class="mapPriorityTitle">Prioritas</strong>'
    +'<button class="mapPriorityPoint" type="button" hidden></button>'
    +'<span class="mapPriorityEmpty">Belum ada titik ≥ 60 °C</span>';
  card.title='Data simulasi';
  const priorityButton=card.querySelector('button');
  const priorityEmpty=card.querySelector('.mapPriorityEmpty');
  priority.onAdd=()=>card;
  priority.addTo(map);
  L.DomEvent.disableClickPropagation(card);
  L.DomEvent.disableScrollPropagation(card);
  priorityButton.onclick=()=>chooseStation(priorityIndex);

  function select(i, zoomToPoint=true) {
    const s=stations[i];
    if(zoomToPoint && group!==s.group) showGroup(s.group);
    markers.forEach((m,j)=>{m.setIcon(pin(j,j===i));m.setZIndexOffset(j===i?150:0)});
    if(group && !map.getBounds().pad(-.10).contains(locations[i])) map.panTo(locations[i],{animate:false});
    document.getElementById('mapCoord').textContent=s.province+' · '+s.name+' · '+s.lat.toFixed(5)+', '+s.lon.toFixed(5)+' (simulasi)';
    document.getElementById('mapLink').href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.lat+','+s.lon);
  }
  function base(name) {
    if(name===active)return;
    map.removeLayer(layers[active]);
    layers[name].addTo(map);
    active=name;
    syncHeatLayer();
    for(const key of Object.keys(layers))document.getElementById(key).setAttribute('aria-pressed',String(key===name));
  }
  function updateReadings(readings) {
    const heatBands=readings.map(({peak})=>heatBand(peak));
    heatLayer.setReadings(readings.map((reading,i)=>visible(i) ? reading : {peak:NaN}));
    markers.forEach((marker,i)=>{
      const element=marker.getElement();
      if(element) element.firstElementChild.dataset.heat=heatBands[i];
    });
    for(const {indexes,marker} of groupMarkers){
      const element=marker.getElement();
      if(!element) continue;
      const peak=Math.max(...indexes.filter(visible).map(i=>readings[i].peak));
      element.dataset.heat=heatBand(peak);
    }
    priorityIndex=readings.reduce((best,entry,i)=>
      visible(i) && heatBands[i]==='hot' && (best<0 || entry.peak>readings[best].peak) ? i : best,-1);
    if(priorityIndex>=0) {
      const {peak,depth}=readings[priorityIndex];
      const pointName=stations[priorityIndex].name;
      const detail=temperature.format(peak)+' °C · '+depth+' cm';
      const key=pointName+detail;
      if(key!==activePriority) {
        const name=document.createElement('span');
        name.textContent=pointName.replace(/^Titik /,'');
        const peakText=document.createElement('strong');
        peakText.textContent=temperature.format(peak)+' °C';
        const depthText=document.createElement('span');
        depthText.textContent=depth+' cm';
        priorityButton.replaceChildren(name,peakText,depthText);
        priorityButton.setAttribute('aria-label',pointName+', '+detail+', data simulasi');
      }
      activePriority=key;
    } else activePriority='';
    priorityButton.hidden=priorityIndex<0;
    priorityEmpty.hidden=priorityIndex>=0;
  }

  for(const key of Object.keys(layers))document.getElementById(key).onclick=()=>base(key);
  document.getElementById('fitMap').onclick=showAll;
  new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(map.getContainer());
  setProvince(province);
  select(0,false);
  return {select,setProvince,updateReadings};
}

function thermalCondition(temperature) {
  if (!Number.isFinite(temperature)) return {limit:60, description:'Bacaan suhu belum tersedia.'};
  if (temperature < 60) return {
    limit:60, description:'Suhu tertinggi berada di bawah ambang perhatian 60 °C.'
  };
  if (temperature < 100) return {
    limit:60, description:'Air di dalam gambut yang masih lembap dapat menguap lebih cepat.'
  };
  if (temperature < 200) return {
    limit:100, description:'Bacaan menunjukkan pemanasan kuat. Jika masih ada air di lapisan tersebut, air dapat terus menguap.'
  };
  if (temperature < 300) return {
    limit:200, description:'Panas tinggi dapat memicu pirolisis. Pembakaran membara (smoldering) perlu dikonfirmasi di lapangan.'
  };
  return {
    limit:300, description:'Suhu sangat tinggi. Pembakaran membara (smoldering) menjadi salah satu kemungkinan dan perlu diverifikasi di lapangan.'
  };
}

function setupTemperatureAnalysis(depths) {
  const threshold = document.getElementById('analysisThreshold');
  const boundary = document.getElementById('analysisBoundary');
  const basis = document.getElementById('analysisBasis');
  const note = document.getElementById('analysisNote');
  const centimeters = new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1});
  let sceneState = {crossings:[]};

  function render(temperatures) {
    const validReadings=temperatures.filter(Number.isFinite);
    const {description}=thermalCondition(Math.max(...validReadings));
    const onset=estimateHeatOnset(depths,temperatures);
    sceneState={crossings:onset.status==='found' ? [{
      depth:onset.depth,
      estimated:onset.estimated
    }] : []};
    let result, detail='';
    if (onset.status==='found') {
      result=(onset.estimated ? '≈ ' : '')+centimeters.format(onset.depth)+' cm';
      detail='Di bawah permukaan · ambang '+heatOnsetThreshold+' °C';
    } else if (onset.status==='already-hot') {
      result='≤ '+centimeters.format(onset.depth)+' cm';
      detail='Probe terdangkal sudah ≥ '+heatOnsetThreshold+' °C. Lapisan di atasnya belum terukur.';
    } else {
      result=onset.status==='below' ? 'Belum mencapai '+heatOnsetThreshold+' °C' : 'Belum dapat diperkirakan';
    }
    const label='Mulai pada ketinggian';
    if (threshold.textContent!==label) threshold.textContent=label;
    if (boundary.textContent!==result) boundary.textContent=result;
    if (note.textContent!==detail) note.textContent=detail;
    note.hidden=!detail;
    if (basis.textContent!==description) basis.textContent=description;
  }

  return {render, get sceneState() {return sceneState;}};
}

function thermalCondition(temperature) {
  if (!Number.isFinite(temperature)) return {limit:60, description:'Bacaan suhu belum tersedia.'};
  if (temperature < 60) return {
    limit:60, description:'Suhu tertinggi berada di bawah ambang perhatian 60 °C.'
  };
  if (temperature < 100) return {
    limit:60, description:'Air di dalam gambut yang masih lembap dapat menguap lebih cepat.'
  };
  if (temperature < 200) return {
    limit:100, description:'Gambut mengalami pemanasan kuat. Air yang tersisa masih dapat menguap.'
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
  const centimeters = new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1});
  let sceneState = {crossings:[]};

  function render(temperatures) {
    const validReadings = temperatures.filter(Number.isFinite);
    const {limit, description} = thermalCondition(Math.max(...validReadings));
    const crossings = thresholdCrossings(depths, temperatures, limit);
    sceneState = {crossings};

    let label = 'Kedalaman pada ' + limit + ' °C';
    let result;
    if (crossings.length) {
      result = crossings.map(({depth, probes}) =>
        (probes.length === 2 ? '≈ ' : '') + centimeters.format(depth) + ' cm'
      ).join(' · ');
    } else if (validReadings.length === depths.length && validReadings.every(value => value < limit)) {
      result = 'Ambang belum terlihat';
    } else {
      result = 'Kedalaman belum diketahui';
    }
    if (!validReadings.length) label = 'Perkiraan kedalaman';

    if (threshold.textContent !== label) threshold.textContent = label;
    if (boundary.textContent !== result) boundary.textContent = result;
    if (basis.textContent !== description) basis.textContent = description;
  }

  return {render, get sceneState() {return sceneState;}};
}

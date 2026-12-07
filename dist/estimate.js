// Find measured or interpolated matches within valid, adjacent probe pairs.
function thresholdCrossings(depths, readings, limit) {
  const crossings = [];
  for (let i = 0; i < depths.length; i++) {
    const a = readings[i], b = readings[i + 1];
    if (a === limit) crossings.push({ depth: depths[i], probes: [i] });
    if (Number.isFinite(a) && Number.isFinite(b) && (a - limit) * (b - limit) < 0) {
      const fraction = (limit - a) / (b - a);
      crossings.push({ depth: depths[i] + fraction * (depths[i + 1] - depths[i]), probes: [i, i + 1] });
    }
  }
  return crossings;
}

const heatOnsetThreshold = 60;

// Find the shallowest measured or interpolated start of the 60 °C zone.
function estimateHeatOnset(depths, readings) {
  const first = readings.findIndex(Number.isFinite);
  if (first < 0) return {status:'unknown'};
  if (readings[first] >= heatOnsetThreshold) {
    return {status:'already-hot', depth:depths[first]};
  }
  const crossing = thresholdCrossings(depths, readings, heatOnsetThreshold)[0];
  if (crossing) {
    return {
      status:'found',
      depth:crossing.depth,
      estimated:crossing.probes.length === 2
    };
  }
  return {status:readings.every(Number.isFinite) && readings.length===depths.length ? 'below' : 'unknown'};
}

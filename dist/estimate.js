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

// Smooth, distance-weighted display of the simulated point temperatures.
function stationHeatmap(locations) {
  const palette = [
    [43, [22, 171, 113]], [49, [57, 203, 98]], [53, [215, 213, 46]],
    [56, [255, 198, 24]], [59, [255, 129, 21]], [60, [248, 77, 52]],
    [64, [238, 52, 50]], [100, [231, 43, 41]], [200, [213, 33, 51]], [500, [163, 16, 59]]
  ];

  const Heatmap = L.Layer.extend({
    onAdd(map) {
      this.canvas = L.DomUtil.create('canvas', 'stationHeatCanvas leaflet-zoom-hide', map.getPane('stationHeat'));
      this.canvas.setAttribute('aria-hidden', 'true');
      this.draw();
    },

    onRemove() {
      this.canvas.remove();
      this.canvas = null;
    },

    getEvents() {
      return {moveend:this.draw, resize:this.draw};
    },

    setReadings(readings) {
      const previous = this.readings;
      this.readings = readings;
      if (!previous || readings.some((reading, i) => !Object.is(reading.peak, previous[i]?.peak))) this.draw();
    },

    draw() {
      if (!this.canvas || !this.readings) return;
      const map = this._map;
      const size = map.getSize();
      if (!size.x || !size.y) return;

      const ratio = .66;
      const canvas = this.canvas;
      const width = Math.ceil(size.x * ratio);
      const height = Math.ceil(size.y * ratio);
      L.DomUtil.setPosition(canvas, map.containerPointToLayerPoint([0, 0]));
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = size.x + 'px';
      canvas.style.height = size.y + 'px';

      const meters = map.distance(map.containerPointToLatLng([0, 0]), map.containerPointToLatLng([100, 0]));
      const pixelsPerMeter = (100 / meters) * ratio;
      const samples = [];
      for (const [i, {peak}] of this.readings.entries()) {
        if (!Number.isFinite(peak)) continue;
        const position = map.latLngToContainerPoint(locations[i]);
        const strength = Math.max(0, Math.min(1, Math.log1p(Math.max(0, peak - 35) / 10) / 3.85));
        const radius = Math.max(5, (48 + 75 * strength) * pixelsPerMeter);
        samples.push({x:position.x * ratio, y:position.y * ratio, peak, strength, radius});
      }
      if (!samples.length) return;

      const context = canvas.getContext('2d');
      const image = context.createImageData(width, height);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let total = 0;
          let temperature = 0;
          let opacity = 0;
          for (const sample of samples) {
            const dx = (x - sample.x) / sample.radius;
            const dy = (y - sample.y) / sample.radius;
            const distance = dx * dx + dy * dy;
            if (distance >= 1) continue;
            const weight = (1 - distance) ** 3;
            total += weight;
            temperature += sample.peak * weight;
            opacity += weight * (.33 + .34 * sample.strength);
          }
          if (!total) continue;

          const value = temperature / total;
          let upper = palette.findIndex(([stop]) => stop >= value);
          if (upper < 0) upper = palette.length - 1;
          const [lo, from] = palette[Math.max(0, upper - 1)];
          const [hi, to] = palette[upper];
          const amount = hi === lo ? 0 : Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
          const index = (y * width + x) * 4;
          for (let channel = 0; channel < 3; channel++) {
            image.data[index + channel] = from[channel] + (to[channel] - from[channel]) * amount;
          }
          image.data[index + 3] = Math.min(.67, opacity) * 255;
        }
      }
      context.putImageData(image, 0, 0);
    }
  });

  return new Heatmap();
}

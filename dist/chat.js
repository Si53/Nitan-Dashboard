function answerDashboardQuestion(question, {points, station, province, depths, live=false}) {
  const number = new Intl.NumberFormat('id-ID', {maximumFractionDigits:1});
  const temperature = value => Number.isFinite(value) ? number.format(value) + ' °C' : 'belum terbaca';
  const scope = points.filter(point => !province || point.province === province);
  const pointId = question.match(/\b([a-z])\s*-?\s*(\d{2})\b/i);
  const tokens=question.toLowerCase().match(/[a-z0-9_-]+/g) ?? [];
  const namedPoint=live?points.find(({name})=>tokens.includes(name.slice(6).toLowerCase())):undefined;
  const point = namedPoint ?? (pointId ? points.find(({name}) =>
    name.endsWith(pointId[1].toUpperCase() + '-' + pointId[2])
  ) : points.find(({name}) => name === station));
  const isDepthQuestion = /kedalaman|ambang|zona\s*panas|membara|smoldering|penguapan|menguap|pirolisis|arang|3d/i.test(question);

  if (pointId && !point) return 'Titik itu belum tersedia. Coba sebutkan ID yang tampil di daftar titik pemeriksaan.';
  if (!pointId && !namedPoint && !isDepthQuestion && /prioritas|tertinggi|terpanas|paling\s*panas|pemadaman/i.test(question)) {
    const hottest = scope.reduce((best, item) => item.peak > (best?.peak ?? -Infinity) ? item : best, null);
    if (!hottest) return 'Bacaan suhu belum tersedia untuk wilayah ini.';
    const count = scope.filter(item => item.peak >= 60).length;
    const location = province ?? 'semua provinsi';
    const summary = 'Suhu tertinggi di ' + location + ' ada di ' + hottest.name + ', ' +
      temperature(hottest.peak) + ' pada ' + hottest.depth + ' cm.';
    return summary + (count ? ' Ada ' + count + ' titik yang mencapai ambang pemantauan 60 °C.' :
      ' Belum ada titik yang mencapai ambang pemantauan 60 °C.');
  }
  if (!point) return 'Belum ada titik pemeriksaan aktif yang dipilih.';
  if (/koordinat|lokasi/i.test(question)) {
    return point.name + ' berada di ' + point.province + ', pada koordinat ' +
      point.lat.toFixed(5) + ', ' + point.lon.toFixed(5) + '.';
  }
  if (isDepthQuestion) {
    const condition = thermalCondition(point.peak);
    const requestedLimit = question.match(/\b(\d+(?:[,.]\d+)?)\s*(?:°\s*c\b|derajat\b)/i);
    if (!requestedLimit && !/pirolisis|arang|smoldering|membara/i.test(question)) {
      const onset=estimateHeatOnset(depths,point.temperatures);
      const limit=temperature(heatOnsetThreshold);
      let estimate;
      if (onset.status === 'already-hot') {
        estimate='Probe terdangkal sudah mencapai ' + limit + ' pada ' + number.format(onset.depth) +
          ' cm. Lapisan di atasnya belum terukur.';
      } else if (onset.status === 'found') {
        estimate='Ambang ' + limit + ' mulai tercapai pada ' + (onset.estimated ? 'sekitar ' : '') +
          number.format(onset.depth) + ' cm di bawah permukaan.';
      } else {
        estimate=onset.status==='below' ? 'Suhu belum mencapai ' + limit + ' pada probe yang terukur.'
          : 'Kedalaman pada ambang ' + limit + ' belum dapat diperkirakan.';
      }
      return point.name + '. ' + estimate + ' ' + condition.description;
    }
    const limit = requestedLimit ? Number(requestedLimit[1].replace(',', '.')) : condition.limit;
    const crossings = thresholdCrossings(depths, point.temperatures, limit);
    const estimates = crossings.map(({depth, probes}) =>
      (probes.length === 2 ? '≈ ' : '') + number.format(depth) + ' cm'
    );
    const explanation = estimates.length
      ? 'Suhu ' + temperature(limit) + ' diperkirakan pada kedalaman ' + estimates.join(' dan ') + ' berdasarkan bacaan probe.'
      : 'Ambang ' + temperature(limit) + ' belum terlihat di rentang pengukuran 20–60 cm.';
    return point.name + ' mencatat ' + temperature(point.peak) + ' pada ' + point.depth + ' cm. ' +
      explanation + ' ' + condition.description;
  }
  if (pointId || namedPoint || /suhu|probe|kondisi|status|bacaan|ringkas|temperatur/i.test(question)) {
    const probeSummary = depths.map((depth, i) => depth + ' cm (' + temperature(point.temperatures[i]) + ')');
    return 'Bacaan ' + point.name + ' pada ' + probeSummary.join(', ') + '. Suhu tertinggi ' +
      temperature(point.peak) + ' pada ' + point.depth + ' cm.';
  }
  return 'Coba tanyakan titik terpanas, perkiraan kedalaman, atau bacaan suatu titik, misalnya “Berapa suhu C-03?”';
}

function dashboardChatSnapshot(question, {points, station, province, depths, live}) {
  const scope = points.filter(point => !province || point.province === province);
  const selected = points.find(point => point.name === station);
  const mentioned = points.find(point => question.toLowerCase().includes(point.name.slice(6).toLowerCase()));
  const hottest = scope.reduce((best, point) => !best || point.peak > best.peak ? point : best, null);
  const listed = [...new Set([selected, mentioned, hottest, ...scope.slice(0, 6)].filter(Boolean))];
  return {
    sumber: live ? 'Kiriman IoT' : 'Simulasi',
    provinsi: province,
    titik_terpilih: station ?? null,
    total_titik: scope.length,
    titik_terpanas: hottest?.name ?? null,
    jumlah_mencapai_60_c: scope.filter(point => point.peak >= 60).length,
    kedalaman_probe_cm: depths,
    titik: listed.map(point => ({
      nama: point.name,
      suhu_c: point.temperatures.map(value => Number.isFinite(value) ? Math.round(value*10)/10 : null),
      suhu_puncak_c: Math.round(point.peak*10)/10,
      kedalaman_puncak_cm: point.depth,
      ambang_60_c: estimateHeatOnset(depths, point.temperatures)
    }))
  };
}

function setupDashboardChat(getContext) {
  const dock = document.getElementById('nitanChat');
  const launcher = document.getElementById('chatLauncher');
  const panel = document.getElementById('chatPanel');
  const head = document.getElementById('chatHead');
  const move = document.getElementById('chatMove');
  const close = document.getElementById('chatClose');
  const log = document.getElementById('chatLog');
  const source = document.getElementById('chatSource');
  const suggestions = document.getElementById('chatSuggestions');
  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');

  const margin = 12;
  let position;
  let drag;
  let suppressMoveClick = false;
  let sending = false;
  let checked = false;

  async function checkConnection() {
    if (checked) return;
    checked = true;
    try {
      const response = await fetch('/api/chat', {signal:AbortSignal.timeout(4000)});
      const state = response.ok ? await response.json() : null;
      if (!sending && source.textContent === 'Memeriksa koneksi AI…') {
        source.textContent = state?.configured ? 'Hermes · siap' : 'Mode lokal · Hermes belum tersambung';
      }
    } catch {
      if (!sending && source.textContent === 'Memeriksa koneksi AI…') source.textContent = 'Mode lokal · Hermes belum tersambung';
    }
  }

  function placePanel(left, top) {
    const viewportWidth = document.documentElement.clientWidth;
    const maxLeft = Math.max(margin, viewportWidth - panel.offsetWidth - margin);
    const maxTop = Math.max(margin, window.innerHeight - panel.offsetHeight - margin);
    const clamped = {
      left: Math.max(margin, Math.min(left, maxLeft)),
      top: Math.max(margin, Math.min(top, maxTop))
    };
    panel.style.left = clamped.left + 'px';
    panel.style.top = clamped.top + 'px';
    return clamped;
  }

  function positionPanel() {
    const anchor = launcher.getBoundingClientRect();
    if (position) {
      position = placePanel(position.left, position.top);
    } else {
      placePanel(anchor.right - panel.offsetWidth, anchor.bottom + 10);
    }
  }

  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    drag = undefined;
    panel.classList.remove('is-dragging');
  }

  function setOpen(open, restoreFocus = true) {
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    if (open) {
      void checkConnection();
      positionPanel();
      close.focus({preventScroll:true});
      log.scrollTop = log.scrollHeight;
    } else if (restoreFocus) {
      launcher.focus({preventScroll:true});
    }
  }

  function appendMessage(text, fromUser) {
    const message = document.createElement('div');
    message.className = fromUser ? 'chatMessage chatMessageUser' : 'chatMessage chatMessageAssistant';
    const speaker = document.createElement('span');
    speaker.className = 'chatVisuallyHidden';
    speaker.textContent = fromUser ? 'Anda: ' : 'Nitan: ';
    message.append(speaker, text);
    log.append(message);
    log.scrollTop = log.scrollHeight;
    return message;
  }

  async function send(rawQuestion) {
    const question = rawQuestion.trim();
    if (!question || sending) return;
    sending = true;
    const context = getContext();
    const controls = [...suggestions.querySelectorAll('button'), form.querySelector('button')];
    controls.forEach(button => button.disabled = true);
    appendMessage(question, true);
    const pending = appendMessage('Menyiapkan jawaban…', false);
    try {
      const response = await fetch('/api/chat', {
        method:'POST', headers:{'content-type':'application/json'}, signal:AbortSignal.timeout(34000),
        body:JSON.stringify({question,context:dashboardChatSnapshot(question, context)})
      });
      const result = await response.json();
      if (!response.ok || result.source !== 'hermes' || typeof result.answer !== 'string') {
        if (response.status === 429) {
          source.textContent = 'Mode lokal · batas penggunaan Hermes tercapai';
          appendMessage('Batas penggunaan AI tercapai. Jawaban lokal: ' + answerDashboardQuestion(question, context), false);
          return;
        }
        throw new Error('Hermes unavailable');
      }
      source.textContent = 'Hermes · DeepSeek V4.1 Flash';
      appendMessage(result.answer, false);
    } catch {
      source.textContent = 'Mode lokal · Hermes belum tersambung';
      appendMessage('Hermes belum bisa menjawab. Jawaban lokal: ' + answerDashboardQuestion(question, context), false);
    } finally {
      pending.remove();
      sending = false;
      controls.forEach(button => button.disabled = false);
    }
  }

  launcher.addEventListener('click', () => setOpen(panel.hidden));
  close.addEventListener('click', () => setOpen(false));
  head.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || close.contains(event.target)) return;
    const {left, top} = panel.getBoundingClientRect();
    suppressMoveClick = false;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, left, top, moved:false};
    const grip = move.contains(event.target) ? move : head;
    grip.setPointerCapture(event.pointerId);
  });
  head.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    suppressMoveClick = true;
    panel.classList.add('is-dragging');
    position = placePanel(drag.left + dx, drag.top + dy);
  });
  head.addEventListener('pointerup', endDrag);
  head.addEventListener('pointercancel', endDrag);
  head.addEventListener('lostpointercapture', endDrag);
  move.addEventListener('click', event => {
    if (event.detail && suppressMoveClick) {
      suppressMoveClick = false;
      return;
    }
    const {left, top, width} = panel.getBoundingClientRect();
    const rightEdge = document.documentElement.clientWidth;
    const nextLeft = left + width / 2 > rightEdge / 2 ? margin : rightEdge - width - margin;
    position = placePanel(nextLeft, top);
  });
  move.addEventListener('keydown', event => {
    const offsets = {ArrowLeft:[-24,0], ArrowRight:[24,0], ArrowUp:[0,-24], ArrowDown:[0,24]};
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const [dx, dy] = offsets[event.key];
    const {left, top} = panel.getBoundingClientRect();
    position = placePanel(left + dx, top + dy);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && !panel.hidden) {
      event.preventDefault();
      setOpen(false, dock.contains(document.activeElement));
    }
  });
  window.addEventListener('resize', () => {
    if (!panel.hidden) positionPanel();
  });
  suggestions.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) send(button.textContent);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (sending) return;
    send(input.value);
    input.value = '';
    input.focus({preventScroll:true});
  });
}

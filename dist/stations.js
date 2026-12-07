function createStationManager(stations, {onChange, getPeak}) {
  const prefix = 'nitan.station-removal.';
  const gone = 'deleted';
  const keyFor = i => prefix + stations[i].name;
  const archived = stored => stored && stored !== gone;
  const dialog = document.getElementById('siteHistory');
  const historyOpen = document.getElementById('siteHistoryOpen');
  const historyClose = document.getElementById('siteHistoryClose');
  const historyList = document.getElementById('siteHistoryList');
  const historyEmpty = document.getElementById('siteHistoryEmpty');
  const historyStatus = document.getElementById('siteHistoryStatus');
  const confirm = document.getElementById('siteDeleteConfirm');
  const confirmTitle = document.getElementById('siteDeleteTitle');
  const toast = document.getElementById('siteToast');
  const toastText = document.getElementById('siteToastText');
  const undo = document.getElementById('siteToastUndo');
  const dateFormat = new Intl.DateTimeFormat('id-ID', {dateStyle:'medium', timeStyle:'short'});
  const numberFormat = new Intl.NumberFormat('id-ID', {minimumFractionDigits:1, maximumFractionDigits:1});
  let pendingDeletion;
  let currentMenu;
  let undoableIndex;

  function readRecord(i) {
    if (!stations[i]) return null;
    try {
      const record = JSON.parse(window.localStorage.getItem(keyFor(i)));
      if (record === gone || (Number.isFinite(record?.time) && Number.isFinite(record?.peak))) return record;
    } catch {
      // Invalid or unavailable local storage leaves the default demo station visible.
    }
    return null;
  }

  const records = stations.map((_,i) => readRecord(i));

  function hideToast() {
    toast.hidden = true;
    undoableIndex = undefined;
  }

  function flash(message, undoIndex) {
    if (dialog.open) {
      historyStatus.hidden = false;
      historyStatus.textContent = message;
      return;
    }
    undoableIndex = undoIndex;
    undo.hidden = undoIndex === undefined;
    toast.hidden = false;
    toastText.textContent = message;
  }

  function saveRecord(i, value, message, offerUndo = false) {
    try {
      if (value === null) window.localStorage.removeItem(keyFor(i));
      else window.localStorage.setItem(keyFor(i), JSON.stringify(value));
    } catch {
      flash('Perubahan tidak tersimpan. Periksa izin penyimpanan situs di browser.');
      return false;
    }
    records[i] = value;
    onChange(i);
    if (dialog.open) renderHistory();
    flash(message, offerUndo ? i : undefined);
    return true;
  }

  function restore(i) {
    if (!archived(readRecord(i))) return;
    if (saveRecord(i, null, stations[i].name + ' dipulihkan.')) {
      if (dialog.open) historyClose.focus();
      else historyOpen.focus({preventScroll:true});
    }
  }

  function button(label, action, danger = false) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = danger ? 'historyAction dangerAction' : 'historyAction';
    element.textContent = label;
    element.onclick = action;
    return element;
  }

  function renderHistory() {
    const items = records.map((record, i) => ({record,i})).filter(item => archived(item.record));
    items.sort((a,b) => b.record.time - a.record.time);
    historyList.replaceChildren(...items.map(({record, i}) => {
      const site = stations[i];
      const item = document.createElement('li');
      item.className = 'historyItem';
      const heading = document.createElement('h3');
      heading.textContent = site.name;
      const details = document.createElement('p');
      details.textContent = site.lat.toFixed(5) + ', ' + site.lon.toFixed(5) +
        '\nSuhu tertinggi ' + numberFormat.format(record.peak) + ' °C' +
        '\nDihapus ' + dateFormat.format(record.time);

      const actions = document.createElement('div');
      actions.className = 'historyActions';
      const restoreButton = button('Pulihkan', () => restore(i));
      restoreButton.setAttribute('aria-label', 'Pulihkan ' + site.name);
      const deleteButton = button('Hapus permanen', () => {
        pendingDeletion = i;
        confirm.returnValue = '';
        confirmTitle.textContent = 'Hapus permanen ' + site.name + '?';
        confirm.showModal();
      }, true);
      deleteButton.setAttribute('aria-label', 'Hapus permanen ' + site.name);
      actions.append(restoreButton, deleteButton);
      item.append(heading, details, actions);
      return item;
    }));
    historyEmpty.hidden = items.length > 0;
  }

  function closeMenu() {
    if (!currentMenu) return;
    currentMenu.more.setAttribute('aria-expanded','false');
    currentMenu.actions.hidden = true;
    currentMenu = undefined;
  }

  function createMenu(i) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'siteMore';
    more.innerHTML = icon('more');
    more.setAttribute('aria-label', 'Opsi ' + stations[i].name);
    more.title = 'Opsi ' + stations[i].name;
    more.setAttribute('aria-expanded','false');
    const actions = document.createElement('div');
    actions.className = 'siteActions';
    actions.id = 'siteActions-' + i;
    actions.hidden = true;
    more.setAttribute('aria-controls', actions.id);
    const archive = button('Hapus titik', () => {
      if (readRecord(i) !== null) return;
      closeMenu();
      const saved = saveRecord(i, {time:Date.now(), peak:getPeak(i)},
        stations[i].name + ' dipindahkan ke riwayat.', true);
      if (saved) undo.focus({preventScroll:true});
      else more.focus({preventScroll:true});
    }, true);
    actions.append(archive);
    more.onclick = () => {
      const wasOpen = currentMenu?.more === more;
      closeMenu();
      if (wasOpen) return;
      currentMenu = {more,actions};
      more.setAttribute('aria-expanded','true');
      actions.hidden = false;
      archive.focus({preventScroll:true});
      archive.scrollIntoView({block:'nearest'});
    };
    return {more,actions};
  }

  historyOpen.onclick = () => {
    closeMenu();
    hideToast();
    historyStatus.hidden = true;
    renderHistory();
    dialog.showModal();
  };
  historyClose.onclick = () => dialog.close();
  confirm.addEventListener('close', () => {
    const i = pendingDeletion;
    pendingDeletion = undefined;
    if (confirm.returnValue !== 'delete' || !archived(readRecord(i))) return;
    if (saveRecord(i, gone, stations[i].name + ' dihapus permanen dari riwayat.')) historyClose.focus();
  });
  undo.onclick = () => restore(undoableIndex);
  document.getElementById('siteToastClose').onclick = () => {
    hideToast();
    historyOpen.focus({preventScroll:true});
  };
  document.addEventListener('click', event => {
    if (currentMenu && !currentMenu.more.parentElement.contains(event.target)) closeMenu();
  });
  document.getElementById('sites').addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !currentMenu) return;
    event.preventDefault();
    currentMenu.more.focus({preventScroll:true});
    closeMenu();
  });
  window.addEventListener('storage', event => {
    if (event.key !== null && !event.key.startsWith(prefix)) return;
    records.forEach((_,i) => { records[i] = readRecord(i); });
    closeMenu();
    if (undoableIndex !== undefined && !archived(records[undoableIndex])) {
      undoableIndex = undefined;
      undo.hidden = true;
    }
    onChange();
    if (dialog.open) renderHistory();
  });

  return {isActive:i => i >= 0 && records[i] === null, createMenu};
}

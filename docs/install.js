const offlineStatus = document.getElementById('offline-status');
const offlineProgress = document.getElementById('offline-progress');
const retryOffline = document.getElementById('offline-retry');
const installButton = document.getElementById('install-app');
const pageVersion = offlineStatus.dataset.version;
let installPrompt, registration, failedUpdate = '', retrying = false;
const workerInfo = new WeakMap();
const watched = new WeakSet();
const pendingWorkers = new WeakSet();
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault(); installPrompt = event; installButton.hidden = false;
});
installButton.addEventListener('click', async () => {
  if (!installPrompt) return;
  try { await installPrompt.prompt(); }
  finally { installPrompt = undefined; installButton.hidden = true; }
});
window.addEventListener('appinstalled', () => {
  installPrompt = undefined; installButton.hidden = true;
});
function query(worker) {
  try { worker?.postMessage({type:'dt-offline-query'}); } catch {}
}
function renderOffline() {
  const active = navigator.serviceWorker.controller;
  const current = active && workerInfo.get(active);
  const ready = current?.phase==='ready' && current.version===pageVersion && current.total>0 && current.completed===current.total;
  const installing = registration?.installing;
  const waiting = registration?.waiting;
  const target = installing || waiting;
  const info = target && workerInfo.get(target);
  const prefix = ready ? 'Ready for offline play (v'+pageVersion+'). ' : '';
  let text = '', progress = null, retry = false;
  if (target && info?.phase==='failed') {
    text = prefix + 'Offline update failed: ' + (info.error || 'Reconnect and retry.'); retry = true;
  } else if (waiting && waiting!==active && !installing && (active || registration?.active)) {
    const summary = info?.total && info.reused+info.downloaded===info.total ? ' ('+info.reused+' reused, '+info.downloaded+' downloaded)' : '';
    text = prefix + 'Update '+(info?.version?'v'+info.version+' ':'')+'prepared'+summary+'. Finish your game, close all Dice Throne windows, then reopen to use it.';
  } else if (installing || current?.phase==='preparing') {
    const p = installing ? info : current;
    text = prefix + 'Preparing '+(p?.version?'v'+p.version+' ':'')+'for offline play…';
    if (p?.total) {
      text += ' '+p.completed+'/'+p.total+' resources ('+p.reused+' reused, '+p.downloaded+' downloaded).';
      progress = p;
    }
  } else if (failedUpdate) {
    text = prefix + failedUpdate; retry = true;
  } else if (current?.phase==='failed') {
    text = 'Offline preparation incomplete: '+(current.error || 'Reconnect and retry.'); retry = true;
  } else if (ready) {
    text = 'Ready for offline play (v'+pageVersion+').';
  } else if (current?.phase==='ready' && current.version!==pageVersion) {
    text = 'Offline version '+current.version+' differs from this page. Finish your game, then close and reopen.';
  } else if (active && !current) {
    text = 'Checking offline version… Previous release may still control this window. Reopen after updating if necessary.'; retry = true;
  } else {
    text = 'Preparing offline play… Waiting for verified offline resources.';
  }
  if (offlineStatus.textContent!==text) offlineStatus.textContent = text;
  offlineProgress.hidden = !progress;
  if (progress) {offlineProgress.max = progress.total; offlineProgress.value = progress.completed;}
  retryOffline.hidden = !retry;
  retryOffline.disabled = retrying;
}
function watch(worker) {
  if (!worker || watched.has(worker)) return;
  watched.add(worker);
  worker.addEventListener('statechange', () => {
    if (worker.state==='activating' || worker.state==='activated') pendingWorkers.delete(worker);
    if (worker.state==='redundant' && pendingWorkers.has(worker)) {
      pendingWorkers.delete(worker);
      const info = workerInfo.get(worker);
      failedUpdate = 'Offline update failed. '+(info?.error || 'Reconnect and retry.');
    }
    query(worker); renderOffline();
  });
  query(worker);
}
function inspectWorkers() {
  if (registration?.installing) pendingWorkers.add(registration.installing);
  if (registration?.waiting) pendingWorkers.add(registration.waiting);
  watch(registration?.active); watch(registration?.waiting); watch(registration?.installing);
  watch(navigator.serviceWorker.controller);
  query(navigator.serviceWorker.controller);
  renderOffline();
}
async function prepareOffline() {
  if (!('serviceWorker' in navigator)) {
    offlineStatus.textContent = 'Open via HTTPS or localhost to prepare offline play.';
    return;
  }
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type!=='dt-offline-status' || !event.source) return;
    workerInfo.set(event.source,event.data);
    if (event.source===registration?.installing || event.source===registration?.waiting) {
      if (event.data.phase==='failed') failedUpdate = 'Offline update failed. '+(event.data.error || 'Reconnect and retry.');
      else if (event.data.phase==='preparing' || event.data.phase==='ready') failedUpdate = '';
    }
    renderOffline();
  });
  navigator.serviceWorker.addEventListener('controllerchange', inspectWorkers);
  try {
    registration = await navigator.serviceWorker.register('./service-worker.js', {updateViaCache:'none'});
    registration.addEventListener('updatefound', () => {failedUpdate=''; inspectWorkers();});
    inspectWorkers();
    // A worker can be terminated and restarted, including whilst waiting. Ask it for status again.
    window.addEventListener('focus', () => {
      inspectWorkers(); query(registration?.waiting); query(registration?.installing); query(navigator.serviceWorker.controller);
    });
  } catch (error) {
    failedUpdate = 'Offline setup failed. Reconnect and retry.';
    renderOffline();
  }
}
retryOffline.addEventListener('click', async () => {
  if (retrying) return;
  retrying=true; failedUpdate=''; renderOffline();
  try {
    if (!registration) {
      registration = await navigator.serviceWorker.register('./service-worker.js', {updateViaCache:'none'});
      registration.addEventListener('updatefound', () => {failedUpdate=''; inspectWorkers();});
    } else await registration.update();
    const controller = navigator.serviceWorker.controller;
    if (!registration.installing && !registration.waiting && workerInfo.get(controller)?.phase==='failed') {
      controller.postMessage({type:'dt-offline-repair'});
    }
    inspectWorkers(); query(registration.active); query(registration.waiting); query(registration.installing);
  } catch { failedUpdate='Offline update failed. Reconnect and retry.'; }
  finally {retrying=false; renderOffline();}
});
prepareOffline();

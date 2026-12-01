/* One live game writer per origin/browser profile. The manager uses a separate database. */
(() => {
  'use strict';
  const status = document.getElementById('game-session-status');
  const message = document.getElementById('game-session-message');
  const retry = document.getElementById('game-session-retry');
  const reload = document.getElementById('game-session-reload');
  const controls = [...document.querySelectorAll('header, main, #bridge-status, #save-status, dialog')];
  let requesting = false, started = false, retired = false, active = false, ready = false, release;
  Object.defineProperty(globalThis, 'DTGameSession', {value: Object.freeze({get active(){return active;},ready(){ready=true;}})});
  function inhibit(value) {
    for (const element of controls) {
      element.inert = value;
      if (value && element.tagName === 'DIALOG' && element.open) element.close();
    }
  }
  function show(text, canRetry=false, canReload=false) {
    status.hidden = false;
    message.textContent = text;
    retry.hidden = !canRetry;
    reload.hidden = !canReload;
  }
  function retire() {
    retired = true; active = false; inhibit(true);
    release?.();
  }
  function loadGame() {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = './app.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Game code could not be loaded.'));
      document.body.append(script);
    });
  }
  async function acquire() {
    if (requesting || started || retired) return;
    requesting = true;
    show('Checking whether another Dice Throne game window is open…');
    try {
      if (!navigator.locks?.request) {
        show('This browser cannot safely reserve the game storage. Open the HTTPS app in a current supported browser.',false,true);
        return;
      }
      await navigator.locks.request('dice-throne-card-pilot-v2:exclusive-game', {mode:'exclusive',ifAvailable:true}, async lock => {
        if (retired) return;
        if (!lock) {
          show('Dice Throne is already open in another window. Close the other game window, then retry. Your fixture link and saved game have not been changed.',true);
          return;
        }
        // Hold the lock throughout gameplay; create the release promise BEFORE loading app.js.
        const held = new Promise(resolve => { release = resolve; });
        active = true;
        started = true;
        try {
          await loadGame();
          if (!retired && !ready) throw new Error('Game initialisation did not complete.');
          if (!retired) { inhibit(false); status.hidden = true; }
          await held;
        } catch {
          retire();
          show('Game code could not be loaded. Reload to try again; saved data has not been deliberately cleared.',false,true);
        } finally { active = false; release = undefined; }
      });
    } catch {
      retire();
      show('Game storage could not be reserved safely. Reload to try again.',false,true);
    } finally { requesting = false; }
  }
  inhibit(true);
  retry.addEventListener('click',acquire);
  reload.addEventListener('click',()=>location.reload());
  // A page restored from the back/forward cache must never reuse stale in-memory gameplay.
  window.addEventListener('pagehide',retire);
  window.addEventListener('pageshow',event=>{
    if (event.persisted || retired) show('This game window is no longer active. Reload to open the latest saved game. If saving failed before leaving, unsaved changes may not be recoverable.',false,true);
  });
  acquire();
})();

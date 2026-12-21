// Tells people when a new version is live, without breaking a game in progress.
// When you publish a change: bump VERSION in sw.js, and put a line about it in NOTES below.
(function () {
  const NOTES = {
    'chess-coach-v13': 'Play friends online with clocks, draw offers and resign. Clocks (or your own custom time) against the computer too. You now get told when an update is ready.'
  };
  const bar = document.getElementById('updbar');
  if (!bar || !('serviceWorker' in navigator) || !/^https?:/.test(location.protocol)) return;
  // a game is on: a friend game, or a computer game with at least one move played
  const busy = () => { try { const c = window.__cc; return !!(c && c.quietGame() && (c.onlineId || c.S.moves.length > 0)); } catch (e) { return false; } };
  let ready = false, reloading = false, shownBusy = null;

  function show() {
    if (!ready) return;
    const b = busy();
    if (b === shownBusy && !bar.hidden) return;
    shownBusy = b;
    bar.innerHTML = b
      ? '<span>A new version is ready. It will wait until your game ends.</span><button type="button" data-u="later">OK</button>'
      : '<span>A new version of Chess coach is ready.</span><button type="button" class="primary" data-u="go">Update now</button><button type="button" data-u="later">Later</button>';
    bar.hidden = false;
  }
  bar.addEventListener('click', e => {
    const u = e.target.closest('[data-u]'); if (!u) return;
    if (u.dataset.u === 'go') { reloading = true; location.reload(); }
    else { bar.hidden = true; if (!shownBusy) { ready = false; setTimeout(() => { ready = true; show(); }, 30 * 60 * 1000); } }
  });
  // while a game is on, check every few seconds whether it ended, then offer the update
  setInterval(() => { if (ready && shownBusy && !busy()) { bar.hidden = true; show(); } }, 3000);

  function found() { if (reloading) return; ready = true; show(); }

  // the page was already running under an older version: a new one taking over means an update
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) found(); });

  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    check();
    setInterval(check, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    addEventListener('focus', check); addEventListener('online', check);
  }).catch(() => {});

  // after an update: say what's new once
  navigator.serviceWorker.ready.then(() => fetch('sw.js', { cache: 'no-store' })).then(r => r.text()).then(t => {
    const v = (t.match(/VERSION\s*=\s*'([^']+)'/) || [])[1]; if (!v) return;
    const prev = localStorage.getItem('cc-version');
    localStorage.setItem('cc-version', v);
    if ((prev ? prev !== v : hadController) && NOTES[v] && !ready) {
      bar.innerHTML = '<span><b>Updated.</b> ' + NOTES[v] + '</span><button type="button" data-u="later">Got it</button>';
      bar.hidden = false;
    }
  }).catch(() => {});
})();

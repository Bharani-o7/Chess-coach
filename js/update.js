// Tells people when a new version is live, without breaking a game in progress.
// When you publish a change: bump VERSION in sw.js, and put a line about it in NOTES below.
(function () {
  const NOTES = {
    'chess-coach-v32': 'Uploaded and pasted screenshots are read much more accurately, especially with Chess.com pieces, and faster.',
    'chess-coach-v31': 'The game history tabs now fit neatly, with a shorter \u201cOnline\u201d tab for Chess.com and Lichess games.',
    'chess-coach-v30': 'The computer never misses a quick checkmate now, and the coach learns how people finish games, including short screen-shared games that end in mate.',
    'chess-coach-v29': 'Games you import from Chess.com or Lichess now count toward your profile accuracy and rating, and have their own tab in your game history.',
    'chess-coach-v28': 'New: retry your mistakes from a replay, import games from Chess.com or Lichess, a weekly coach report, Guess the move with famous games, an endgame trainer, board themes you unlock with badges, and tournaments with friends.',
    'chess-coach-v27': 'Your profile now shows only the badges you\u2019ve earned, with the rest under a \u201cstill to collect\u201d arrow. The computer learns from games people win.',
    'chess-coach-v26': 'The computer now learns from games people win: it favours opening moves that win, and shows how often each popular move won. The coach voice is gone.',
    'chess-coach-v25': 'The coach voice is gone. The coach opens on a clean start after a refresh, and it now learns what people play from everyone\u2019s games.',
    'chess-coach-v24': 'The coach opens on a clean start after a refresh. Screen sharing, the move pool and saved shared games are all included.',
    'chess-coach-v23': 'Screen sharing no longer mistakes move dots for pieces, and your screen-shared games are now saved and reviewed in your history. The coach also learns from everyone\u2019s games (anonymously) and shows what players usually play in each opening.',
    'chess-coach-v22': 'Screen sharing is much faster now: moves show up in under a second.',
    'chess-coach-v21': 'The coach\u2019s voice is smoother now and only talks after a game, explaining your mistakes. Pick a voice under the board.',
    'chess-coach-v20': 'Watch your friends\u2019 games live with the coach commenting on every move, and practise against a bot that plays like your friend (Friends tab).',
    'chess-coach-v19': 'Turn on the coach\u2019s voice with the Voice button under the board. New Opening trainer in Puzzles drills the lines where you went wrong.',
    'chess-coach-v18': 'New Puzzles tab: a daily challenge with a friends leaderboard, and puzzles made from your own mistakes. Your profile now has badges and a Coach rating.',
    'chess-coach-v16': 'New: tap your name at the top for your profile. Change your name and picture, see your daily streak, your game history and a chart of how you are improving. Friends now show who is online.',
    'chess-coach-v15': 'New on your profile: your game history, a progress chart that shows whether you are playing better, and starred games kept for good. In Friends you now see who is online and get an alert when a friend comes online.',
    'chess-coach-v14': 'Tap your name at the top to see every game you played against the computer and friends. Tap one to replay it with the coach, and star the ones you want to keep forever.',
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

// Game history rules, shared by the coach page, the profile page and account sync.
// - Starred (saved) games are kept for good (up to 40).
// - Other games are deleted after 6 months, and only the newest 60 are kept.
(function () {
  const SIX_MONTHS = 183 * 24 * 3600 * 1000, MAX_UNSAVED = 60, MAX_SAVED = 40;
  const id = g => (g.start || '') + '|' + (g.moves || []).join(' ') + '|' + g.color;
  function prune(list, now = Date.now()) {
    const saved = [], rest = [];
    for (const g of list) {
      if (g.saved) saved.push(g);
      else if (!g.ts || now - g.ts < SIX_MONTHS) rest.push(g);
    }
    const byNew = (x, y) => (y.ts || 0) - (x.ts || 0);
    return [...saved.sort(byNew).slice(0, MAX_SAVED), ...rest.sort(byNew).slice(0, MAX_UNSAVED)].sort(byNew);
  }
  // same game on two devices: keep one copy, and the star from whichever was changed last
  function merge(a, b) {
    const map = new Map();
    for (const g of [...a, ...b]) {
      const k = id(g), o = map.get(k);
      if (!o) { map.set(k, g); continue; }
      if ((g.savedAt || 0) > (o.savedAt || 0)) map.set(k, { ...o, saved: !!g.saved, savedAt: g.savedAt });
    }
    return prune([...map.values()]);
  }
  function load() { try { return JSON.parse(localStorage.getItem('cc-reviews') || '[]'); } catch (e) { return []; } }
  function store(list) { try { localStorage.setItem('cc-reviews', JSON.stringify(prune(list))); } catch (e) {} window.CCAccount?.changed?.(); }
  function setSaved(ts, on) { const l = load(); const g = l.find(x => String(x.ts) === String(ts)); if (!g) return false; g.saved = !!on; g.savedAt = Date.now(); store(l); return true; }
  window.CCHistory = { prune, merge, load, store, setSaved, id };
  // tidy up old games whenever the app opens
  try { const l = load(); const p = prune(l); if (p.length !== l.length) localStorage.setItem('cc-reviews', JSON.stringify(p)); } catch (e) {}

  // ---- daily streak: a day counts when you open the app while logged in ----
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return day(d); };
  const parse = t => { try { const o = typeof t === 'string' ? JSON.parse(t) : t; return o && o.last ? o : null; } catch (e) { return null; } };
  function streakGet() {
    const o = parse(localStorage.getItem('cc-streak'));
    if (!o) return { cur: 0, best: 0, last: '', today: false };
    const alive = o.last === day() || o.last === yesterday();
    return { cur: alive ? o.cur : 0, best: o.best || 0, last: o.last, today: o.last === day() };
  }
  function streakTouch() {
    const o = parse(localStorage.getItem('cc-streak')) || { cur: 0, best: 0, last: '' };
    const t = day(); if (o.last === t) return false;
    o.cur = o.last === yesterday() ? (o.cur || 0) + 1 : 1; o.last = t; o.best = Math.max(o.best || 0, o.cur);
    localStorage.setItem('cc-streak', JSON.stringify(o)); return true;
  }
  function streakMerge(a, b) {
    const x = parse(a), y = parse(b); if (!x) return y ? JSON.stringify(y) : null; if (!y) return JSON.stringify(x);
    const n = x.last > y.last ? x : y.last > x.last ? y : (x.cur >= y.cur ? x : y);
    return JSON.stringify({ ...n, best: Math.max(x.best || 0, y.best || 0, n.cur || 0) });
  }
  window.CCStreak = { get: streakGet, touch: streakTouch, merge: streakMerge, day };

  // ---- profile pictures: 12 built-in chess avatars, or an uploaded photo (small data URL) ----
  const GLYPHS = ['\u265A', '\u265B', '\u265C', '\u265D', '\u265E', '\u265F'];
  const BGS = ['linear-gradient(135deg,#c98b4a,#7a4a24)', 'linear-gradient(135deg,#3d8bff,#9b5cff)', 'linear-gradient(135deg,#2e9d6a,#145a44)', 'linear-gradient(135deg,#e0566b,#8e2440)'];
  const PRESETS = []; for (let b = 0; b < 2; b++) for (let g = 0; g < 6; g++) PRESETS.push(`p:${g}:${(g + b * 3) % 4}`);
  const escA = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function avatarHtml(av, name, cls = '') {
    if (av && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(av)) return `<span class="av ${cls}"><img alt="" src="${av}"></span>`;
    const m = /^p:(\d):(\d)$/.exec(av || '');
    if (m) return `<span class="av ${cls}" style="background:${BGS[+m[2] % 4]}">${GLYPHS[+m[1] % 6]}\uFE0E</span>`;
    return `<span class="av ${cls}">${escA(((name || '?').trim().charAt(0) || '?').toUpperCase())}</span>`;
  }
  // shrink a photo to 128x128 so it fits in the profile
  function photoToAvatar(file) {
    return new Promise((res, rej) => {
      if (!file || !/^image\//.test(file.type)) return rej(new Error('Pick a picture file.'));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
        const s = Math.min(img.width, img.height); x.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 128, 128);
        URL.revokeObjectURL(url); let q = 0.85, out = c.toDataURL('image/jpeg', q);
        while (out.length > 30000 && q > 0.3) { q -= 0.15; out = c.toDataURL('image/jpeg', q); }
        res(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Couldn\u2019t read that picture.')); };
      img.src = url;
    });
  }
  window.CCAvatar = { html: avatarHtml, presets: PRESETS, fromPhoto: photoToAvatar };

  // ---- rating, level and badges (all worked out from what's saved, so they follow your account) ----
  const J = k => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } };
  const LEVELS = [[0, 'Pawn', '\u265F'], [800, 'Knight', '\u265E'], [1100, 'Bishop', '\u265D'], [1400, 'Rook', '\u265C'], [1700, 'Queen', '\u265B'], [2000, 'King', '\u265A']];
  const won = g => /won|you win/i.test(g.result || ''), lost = g => /lost|you lose/i.test(g.result || '');
  function rating(games) {
    // Coach rating: from your accuracy and results in your last 20 games (computer and friends)
    const list = games.filter(g => g.kind !== 'pasted' && typeof g.accuracy === 'number').slice(0, 20);
    if (list.length < 3) return null; // need a few games first
    let wsum = 0, acc = 0; list.forEach((g, i) => { const w = 1 - i / 40; wsum += w; acc += g.accuracy * w; }); acc /= wsum;
    const decided = list.filter(g => won(g) || lost(g)), wr = decided.length ? decided.filter(won).length / decided.length : 0.5;
    const hard = list.filter(g => /Hard/.test(g.opp || '') && won(g)).length;
    return Math.max(100, Math.round(200 + acc * 15 + (wr - 0.5) * 300 + hard * 15));
  }
  function level(r) { let L = LEVELS[0], next = null; for (let i = 0; i < LEVELS.length; i++) if (r >= LEVELS[i][0]) { L = LEVELS[i]; next = LEVELS[i + 1] || null; } return { name: L[1], icon: L[2], from: L[0], next: next && { name: next[1], at: next[0] } }; }
  const BADGES = [
    ['first', '\u{1F3C1}', 'First game', 'Finish and review a game', c => c.games >= 1],
    ['g10', '\u{1F4DA}', 'Regular', 'Review 10 games', c => c.games >= 10],
    ['g50', '\u{1F3C6}', 'Dedicated', 'Review 50 games', c => c.games >= 50],
    ['win', '\u{1F916}', 'Beat the computer', 'Win a game against the computer', c => c.winsComp >= 1],
    ['hard', '\u{1F9E0}', 'Giant slayer', 'Beat the computer on Hard', c => c.winsHard >= 1],
    ['friendwin', '\u{1F91D}', 'Bragging rights', 'Win a game against a friend', c => c.winsFriend >= 1],
    ['mate', '\u265A', 'Checkmate!', 'Win a game by checkmate', c => c.mates >= 1],
    ['smother', '\u265E', 'First smothered mate', 'Checkmate with a knight while the king is boxed in by its own pieces', c => c.smothered >= 1],
    ['acc90', '\u{1F3AF}', 'Sharpshooter', 'Score 90% accuracy or more in a game of 20+ moves', c => c.acc90 >= 1],
    ['clean', '\u2728', 'Clean game', 'No blunders in a game of 20+ moves', c => c.clean >= 1],
    ['s3', '\u{1F525}', '3-day streak', 'Open the app 3 days in a row', c => c.streak >= 3],
    ['s10', '\u{1F525}', '10-day streak', 'Open the app 10 days in a row', c => c.streak >= 10],
    ['s30', '\u{1F31F}', '30-day streak', 'Open the app 30 days in a row', c => c.streak >= 30],
    ['pz10', '\u{1F9E9}', 'Fixer', 'Solve 10 puzzles from your own mistakes', c => c.pz >= 10],
    ['pz50', '\u{1F9E9}', 'Mistake hunter', 'Solve 50 puzzles from your own mistakes', c => c.pz >= 50],
    ['daily1', '\u{1F4C5}', 'Daily solver', 'Solve a daily challenge', c => c.daily >= 1],
    ['daily7', '\u{1F4C5}', 'Week of puzzles', 'Solve the daily challenge 7 days in a row', c => c.dailyStreak >= 7],
    ['drills', '\u{1F393}', 'Pattern master', 'Finish 10 checkmate drills', c => c.drills >= 10],
    ['knight', '\u265E', 'Knight level', 'Reach a Coach rating of 800', c => c.rating >= 800],
    ['rook', '\u265C', 'Rook level', 'Reach a Coach rating of 1400', c => c.rating >= 1400],
    ['queen', '\u265B', 'Queen level', 'Reach a Coach rating of 1700', c => c.rating >= 1700]
  ];
  function smothered(g) {
    try {
      if (!g.moves || !g.moves.length || !window.ChessEngine) return false;
      const E = window.__ccE || (window.__ccE = window.ChessEngine()); const p = new E.Pos(g.start);
      for (const u of g.moves) p.make(p.fromUci(u));
      if (p.status() !== 'checkmate' || p.side === g.color) return false; // you must be the one who mated
      const last = g.moves[g.moves.length - 1], to = E.sqFrom(last.slice(2, 4));
      return (p.b[to] & 7) === 2;
    } catch (e) { return false; }
  }
  function progress() {
    const games = load().filter(g => g.kind !== 'pasted');
    const st = window.CCStreak ? window.CCStreak.get() : { cur: 0, best: 0 };
    const pz = J('cc-pz'), dl = J('cc-daily'), dr = J('cc-drills');
    const r = rating(games);
    const c = {
      games: games.length, rating: r || 0,
      winsComp: games.filter(g => g.kind !== 'friend' && won(g)).length,
      winsHard: games.filter(g => /Hard/.test(g.opp || '') && won(g)).length,
      winsFriend: games.filter(g => g.kind === 'friend' && won(g)).length,
      mates: games.filter(g => /checkmate/i.test(g.result || '') && won(g)).length,
      smothered: games.filter(g => /checkmate/i.test(g.result || '') && won(g) && smothered(g)).length,
      acc90: games.filter(g => g.accuracy >= 90 && g.plies >= 40).length,
      clean: games.filter(g => g.plies >= 40 && !(g.counts && g.counts.Blunder)).length,
      streak: Math.max(st.cur || 0, st.best || 0), pz: Object.keys(pz.solved || {}).length,
      daily: Object.values(dl.results || {}).filter(x => x.solved).length, dailyStreak: Math.max(dl.best || 0, dl.streak || 0),
      drills: Object.keys(dr).length
    };
    const kept = J('cc-badges'); let added = [];
    const badges = BADGES.map(([id, icon, name, desc, test]) => {
      let at = kept[id]; if (!at && test(c)) { at = Date.now(); kept[id] = at; added.push(id); }
      return { id, icon, name, desc, earned: !!at, at };
    });
    if (added.length) { try { localStorage.setItem('cc-badges', JSON.stringify(kept)); } catch (e) {} window.CCAccount?.changed?.(); }
    return { rating: r, level: r ? level(r) : null, badges, added, counts: c };
  }
  window.CCProgress = { progress, level };
  // a little toast when you earn a badge (on the coach page)
  window.CCBadgeCheck = () => {
    const p = progress(); if (!p.added.length) return;
    const t = document.getElementById('toast'); if (!t) return;
    const b = p.badges.filter(x => p.added.includes(x.id));
    t.classList.remove('quiet');
    const boards = (window.CCThemes?.list || []).filter(th => p.added.includes(th.need)).map(th => th.name);
    t.innerHTML = `<span>${b.map(x => `${x.icon} <b>${escA(x.name)}</b>`).join(', ')} \u2013 new badge${b.length > 1 ? 's' : ''}!${boards.length ? ` You unlocked the ${escA(boards.join(' and '))} board.` : ''}</span><a class="btnlink" href="login.html#badges">See badges</a><button type="button" data-fodismiss>OK</button>`;
    t.hidden = false; setTimeout(() => { if (t.querySelector('[data-fodismiss]')) t.hidden = true; }, 9000);
  };
})();

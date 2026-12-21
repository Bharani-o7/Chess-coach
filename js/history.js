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
})();

// Friends and online games: usernames, friend requests, challenges and live games, all through Firebase.
// The board, rules of chess and the review stay in app.js; this file only talks to the server.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const NAME_RE = /^[a-z0-9_]{3,20}$/;
const F = { online: {}, presUnsub: {}, presReady: new Set(), user: null, profile: null, reqIn: [], reqOut: [], games: [], unsub: [], gameUnsub: null, watching: null, msg: '', seenInvites: new Set() };
const fs = () => window.CCAccount.fs(), db = () => window.CCAccount.db();

function stopAll() { leagueStop(); F.unsub.forEach(u => u()); F.unsub = []; presenceStop(); if (F.gameUnsub) F.gameUnsub(); F.gameUnsub = null; F.watching = null; }

async function onUser(user) {
  stopAll(); F.user = user; F.profile = null; F.reqIn = []; F.reqOut = []; F.games = [];
  if (!user) { render(); return; }
  const f = fs(), d = db();
  try { const snap = await f.getDoc(f.doc(d, 'profiles', user.uid)); F.profile = snap.exists() && snap.data().username ? snap.data() : null; } catch (e) { F.msg = 'Couldn\u2019t load your profile (' + (e.code || e.message) + ').'; }
  render();
  if (!F.profile) return;
  listen(); presenceStart();
}
function listen() {
  const f = fs(), d = db(), uid = F.user.uid;
  const reqs = f.collection(d, 'friendRequests'), games = f.collection(d, 'games');
  F.unsub.push(f.onSnapshot(f.query(reqs, f.where('to', '==', uid)), s => { F.reqIn = s.docs.map(x => ({ id: x.id, ...x.data() })); render(); }, err));
  F.unsub.push(f.onSnapshot(f.query(reqs, f.where('from', '==', uid)), s => { F.reqOut = s.docs.map(x => ({ id: x.id, ...x.data() })); render(); }, err));
  F.unsub.push(f.onSnapshot(f.query(games, f.where('players', 'array-contains', uid)), s => {
    F.games = s.docs.map(x => ({ id: x.id, ...x.data() }));
    for (const g of F.games) {
      // keep the open game in sync
      if (window.__cc?.onlineId === g.id) window.__cc.onlineUpdate(g.id, g);
      // a new challenge for me
      if (g.status === 'invited' && g.invitedBy !== uid && !F.seenInvites.has(g.id)) { F.seenInvites.add(g.id); toast(`${g.invitedBy === g.white ? g.whiteName : g.blackName} challenged you to a game`, g.id); }
      // my challenge was accepted: open it
      if (g.status === 'active' && g.invitedBy === uid && F.waitingFor === g.id) { F.waitingFor = null; window.__cc.openOnline(g.id, g, uid); }
    }
    render(); setTimeout(presencePlayingCheck, 500); leagueRecord();
  }, err));
  leagueListen();
}
function err(e) { F.msg = 'Connection problem: ' + (e.code || e.message); render(); }

// ---------- actions ----------
async function claimName(name, display) {
  const f = fs(), d = db(), uid = F.user.uid;
  name = name.trim().toLowerCase();
  if (!NAME_RE.test(name)) throw new Error('Use 3 to 20 letters, numbers or _ (no spaces).');
  await f.runTransaction(d, async t => {
    const ref = f.doc(d, 'usernames', name);
    if ((await t.get(ref)).exists()) throw new Error('That username is taken. Try another.');
    t.set(ref, { uid });
    t.set(f.doc(d, 'profiles', uid), { username: name, displayName: window.CCAccount.state.profile?.displayName || display || name, created: f.serverTimestamp() }, { merge: true });
  });
  F.profile = { username: name, displayName: display || name };
  listen(); presenceStart();
}
async function addFriend(name) {
  const f = fs(), d = db(), uid = F.user.uid;
  name = name.trim().toLowerCase().replace(/^@/, '');
  if (!name) throw new Error('Type your friend\u2019s username.');
  if (name === F.profile.username) throw new Error('That\u2019s you!');
  const u = await f.getDoc(f.doc(d, 'usernames', name));
  if (!u.exists()) throw new Error(`No player called "${name}". Check the spelling.`);
  const to = u.data().uid;
  if (friends().some(x => x.uid === to)) throw new Error(`${name} is already your friend.`);
  // they already asked me: accept theirs
  const back = F.reqIn.find(r => r.from === to);
  if (back) { await f.updateDoc(f.doc(d, 'friendRequests', back.id), { status: 'accepted', updated: f.serverTimestamp() }); return `You and ${name} are now friends.`; }
  await f.setDoc(f.doc(d, 'friendRequests', uid + '_' + to), { from: uid, to, fromName: F.profile.username, toName: name, status: 'pending', created: f.serverTimestamp() });
  return `Friend request sent to ${name}.`;
}
function friends() {
  const out = [];
  for (const r of F.reqIn) if (r.status === 'accepted') out.push({ uid: r.from, name: r.fromName, req: r.id });
  for (const r of F.reqOut) if (r.status === 'accepted') out.push({ uid: r.to, name: r.toName, req: r.id });
  const seen = new Set(); return out.filter(x => !seen.has(x.uid) && seen.add(x.uid)).sort((a, b) => a.name.localeCompare(b.name));
}
async function challenge(fr, colour) {
  const f = fs(), d = db(), uid = F.user.uid;
  const meWhite = colour === 'w' || (colour === 'r' && Math.random() < 0.5);
  const g = {
    white: meWhite ? uid : fr.uid, black: meWhite ? fr.uid : uid,
    whiteName: meWhite ? F.profile.username : fr.name, blackName: meWhite ? fr.name : F.profile.username,
    players: [uid, fr.uid], invitedBy: uid, start: START, moves: [], turn: 'w', status: 'invited', result: '', reason: '', drawOffer: null,
    tc: window.__cc.tcGet('friends') || null, clock: null, lastMoveAt: 0,
    created: f.serverTimestamp()
  };
  const ref = await f.addDoc(f.collection(d, 'games'), g);
  F.waitingFor = ref.id;
  window.__cc.openOnline(ref.id, { ...g, id: ref.id }, uid);
}
async function acceptGame(id) {
  const f = fs(), d = db();
  await f.updateDoc(f.doc(d, 'games', id), { status: 'active', updated: f.serverTimestamp() });
  const g = F.games.find(x => x.id === id) || (await f.getDoc(f.doc(d, 'games', id))).data();
  window.__cc.openOnline(id, { ...g, status: 'active' }, F.user.uid);
}

// used by app.js
window.CCOnline = {
  update: (id, patch) => fs().updateDoc(fs().doc(db(), 'games', id), { ...patch, updated: fs().serverTimestamp() }),
  remove: id => fs().deleteDoc(fs().doc(db(), 'games', id))
};

// ---------- who's online ----------
// Each open app writes presence/{uid}.lastSeen about once a minute. A friend counts as online if seen in the last 2.5 minutes.
// (Alerts work while the site or app is open, also in a background tab. Alerts with the app fully closed would need a paid server.)
const FRESH = 150000;
let beat = null, staleTimer = null;
function presenceWrite(on) {
  if (!F.user || !F.profile) return;
  const f = fs(); f.setDoc(f.doc(db(), 'presence', F.user.uid), { name: F.profile.username, display: window.CCAccount.state.profile?.displayName || F.profile.displayName || F.profile.username, avatar: window.CCAccount.state.profile?.avatar || '', playing: on ? playingNow() : null, lastSeen: f.serverTimestamp(), online: on }, { merge: true }).catch(() => {});
}
function playingNow() {
  const id = window.__cc?.onlineId; const g = id && F.games.find(x => x.id === id);
  return g && g.status === 'active' ? { id, w: g.whiteName || '', b: g.blackName || '' } : null;
}
let lastPlaying = '';
function presencePlayingCheck() { const p = JSON.stringify(playingNow()); if (p !== lastPlaying) { lastPlaying = p; presenceWrite(true); } }
setInterval(() => { if (F.user && F.profile) presencePlayingCheck(); }, 5000);
function presenceStart() {
  clearInterval(beat); clearInterval(staleTimer);
  presenceWrite(true);
  beat = setInterval(() => { if (document.visibilityState === 'visible' || 'Notification' in window && Notification.permission === 'granted') presenceWrite(true); }, 60000);
  staleTimer = setInterval(recomputeOnline, 30000);
}
function presenceStop() {
  clearInterval(beat); clearInterval(staleTimer); beat = staleTimer = null;
  for (const k in F.presUnsub) F.presUnsub[k](); F.presUnsub = {}; F.online = {}; F.presData = {}; F.presReady = new Set();
}
addEventListener('pagehide', () => presenceWrite(false));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') presenceWrite(true); });
function isOn(p) { const t = p && p.lastSeen && p.lastSeen.toMillis ? p.lastSeen.toMillis() : 0; return !!p && p.online !== false && Date.now() - t < FRESH; }
function recomputeOnline() {
  let changed = false;
  for (const uid in (F.presData || {})) {
    const now = isOn(F.presData[uid]), was = !!F.online[uid];
    if (now !== was) { F.online[uid] = now; changed = true; if (now && F.presReady.has(uid)) cameOnline(uid); }
  }
  if (changed) render();
}
function presenceWatch(fr) {
  if (!F.user || !F.profile) return;
  F.presData = F.presData || {};
  const want = new Set(fr.map(x => x.uid)), f = fs();
  for (const uid in F.presUnsub) if (!want.has(uid)) { F.presUnsub[uid](); delete F.presUnsub[uid]; delete F.online[uid]; delete F.presData[uid]; }
  for (const uid of want) {
    if (F.presUnsub[uid]) continue;
    F.presUnsub[uid] = f.onSnapshot(f.doc(db(), 'presence', uid), s => {
      F.presData[uid] = s.exists() ? s.data() : null;
      const first = !F.presReady.has(uid);
      if (first) { F.online[uid] = isOn(F.presData[uid]); F.presReady.add(uid); render(); return; }
      recomputeOnline();
    }, () => {});
  }
}
function notifyMode() { return localStorage.getItem('cc-notify-online') || 'on'; }
function notifyRow() {
  if (notifyMode() === 'off') return `<p class="small muted notifyrow">Online alerts are off. <button type="button" class="linkbtn" id="notifyon">Turn on</button></p>`;
  const can = 'Notification' in window, perm = can ? Notification.permission : 'denied';
  return `<p class="small muted notifyrow">\u{1F514} You get an alert when a friend comes online${perm === 'granted' ? ', even when this tab is in the background' : ''}. ${perm === 'default' ? '<button type="button" class="linkbtn" id="notifyon">Also alert me when the tab is in the background</button> \u00b7 ' : ''}<button type="button" class="linkbtn" id="notifyoff">Turn off</button></p>`;
}
async function enableNotify() {
  localStorage.setItem('cc-notify-online', 'on');
  if ('Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) {} }
}
function cameOnline(uid) {
  if (notifyMode() === 'off') return;
  const pd = F.presData[uid] || {}, user = pd.name || friends().find(x => x.uid === uid)?.name || 'A friend';
  const name = pd.display && pd.display.toLowerCase() !== user ? `${pd.display} (@${user})` : '@' + user;
  const playing = (() => { try { return window.__cc.quietGame(); } catch (e) { return false; } })();
  const t = $('toast');
  if (t && t.hidden) { t.innerHTML = `<span>\u{1F7E2} <b>${esc(name)}</b> is online</span><button type="button" class="primary" data-fochal="${esc(uid)}"${playing ? ' hidden' : ''}>Challenge</button><button type="button" data-fodismiss>OK</button>`; t.classList.toggle('quiet', playing); t.hidden = false; setTimeout(() => { if (t.querySelector('[data-fodismiss]')) t.hidden = true; }, playing ? 6000 : 12000); }
  if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
    const opts = { body: 'Tap to challenge them.', icon: 'icon-192.png', tag: 'online-' + uid };
    navigator.serviceWorker?.ready.then(r => r.showNotification(name + ' is online', opts)).catch(() => { try { new Notification(name + ' is online', opts); } catch (e) {} });
  }
}

// ---------- toast for new challenges ----------
function toast(text, gameId) {
  const t = $('toast'); if (!t) return; t.classList.remove('quiet');
  t.innerHTML = `<span>${esc(text)}</span><button type="button" class="primary" data-acc="${esc(gameId)}">Play</button><button type="button" data-dec="${esc(gameId)}">Not now</button>`;
  t.hidden = false;
}

// ---------- panel ----------
function ago(ts) { const t = ts && ts.toMillis ? ts.toMillis() : 0; if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
// ================= friend tournaments =================
// A small league: friends' games against each other count for the points table (win 1, draw ½), and each week has a winner.
const L = { list: [], results: {}, resUnsub: {}, unsub: null, view: 'week', creating: false, msg: '' };
function leagueStop() { if (L.unsub) L.unsub(); L.unsub = null; Object.values(L.resUnsub).forEach(u => u()); L.resUnsub = {}; L.list = []; L.results = {}; renderLeagues(); }
function leagueListen() {
  const f = fs(), d = db(), uid = F.user.uid;
  L.unsub = f.onSnapshot(f.query(f.collection(d, 'tournaments'), f.where('members', 'array-contains', uid)), s => {
    L.list = s.docs.map(x => ({ id: x.id, ...x.data() }));
    for (const t of L.list) if (!L.resUnsub[t.id]) L.resUnsub[t.id] = f.onSnapshot(f.collection(d, 'tournaments', t.id, 'results'), r => { L.results[t.id] = r.docs.map(x => ({ id: x.id, ...x.data() })); renderLeagues(); leagueRecord(); }, () => {});
    for (const id of Object.keys(L.resUnsub)) if (!L.list.some(t => t.id === id)) { L.resUnsub[id](); delete L.resUnsub[id]; delete L.results[id]; }
    renderLeagues(); leagueRecord();
  }, e => { L.msg = e.code === 'permission-denied' ? 'Tournaments need the new Firebase rules to be published.' : 'Connection problem: ' + (e.code || e.message); renderLeagues(); });
}
const ms = ts => ts && ts.toMillis ? ts.toMillis() : 0;
// write finished games between members into each league (the rules check them against the real game)
const recording = new Set();
function leagueRecord() {
  if (!F.user) return;
  const f = fs(), d = db();
  for (const g of F.games) {
    if (g.status !== 'over' || !['1-0', '0-1', '1/2-1/2'].includes(g.result) || !(g.moves || []).length) continue;
    for (const t of L.list) {
      if (!L.results[t.id] || !t.members.includes(g.white) || !t.members.includes(g.black)) continue;
      if (ms(g.updated) && ms(t.created) && ms(g.updated) < ms(t.created)) continue;
      const k = t.id + '/' + g.id; if (recording.has(k) || L.results[t.id].some(r => r.id === g.id)) continue;
      recording.add(k);
      f.setDoc(f.doc(d, 'tournaments', t.id, 'results', g.id), { white: g.white, black: g.black, whiteName: g.whiteName || '', blackName: g.blackName || '', result: g.result, at: f.serverTimestamp() }).catch(() => {});
    }
  }
}
function weekStart(off = 0) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * off); return d.getTime(); }
function table(t, from, to) {
  const rows = {}; for (const u of t.members) rows[u] = { uid: u, name: (t.names || {})[u] || 'Player', p: 0, w: 0, d: 0, l: 0, pts: 0 };
  for (const r of L.results[t.id] || []) {
    const at = ms(r.at) || Date.now(); if (from != null && (at < from || at >= to)) continue;
    const W = rows[r.white], B = rows[r.black]; if (!W || !B) continue;
    W.p++; B.p++;
    if (r.result === '1-0') { W.w++; B.l++; W.pts += 1; } else if (r.result === '0-1') { B.w++; W.l++; B.pts += 1; } else { W.d++; B.d++; W.pts += .5; B.pts += .5; }
  }
  return Object.values(rows).sort((a, b) => b.pts - a.pts || b.w - a.w || a.name.localeCompare(b.name));
}
const half = n => String(n).replace('.5', '\u00bd').replace(/^0\u00bd/, '\u00bd');
function renderLeagues() {
  const el = $('leagueout'); if (!el) return;
  if (!F.user || !F.profile) { el.innerHTML = ''; L.lastHtml = ''; return; }
  const fr = friends(), uid = F.user.uid, w0 = weekStart(), w1 = weekStart(1), wp = weekStart(-1);
  const cards = L.list.sort((a, b) => ms(b.created) - ms(a.created)).map(t => {
    const week = L.view !== 'all', rows = table(t, week ? w0 : null, w1), last = table(t, wp, w0), champ = last[0] && last[0].p ? last[0] : null;
    const addable = t.owner === uid ? fr.filter(x => !t.members.includes(x.uid)) : [];
    return `<section class="card league"><div class="onlhead"><span class="lbl">\u{1F3C6} Tournament</span><span class="seg mini2"><button type="button" data-lview="week" aria-pressed="${week}">This week</button><button type="button" data-lview="all" aria-pressed="${!week}">All time</button></span></div>
      <h3>${esc(t.name)}</h3>${champ ? `<p class="small">Last week\u2019s winner: <b>\u{1F947} ${esc(champ.name)}</b> with ${half(champ.pts)} point${champ.pts === 1 ? '' : 's'}</p>` : ''}
      <table class="ltable"><thead><tr><th>#</th><th>Player</th><th title="Played">P</th><th title="Won">W</th><th title="Drawn">D</th><th title="Lost">L</th><th>Pts</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.uid === uid ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.p}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${half(r.pts)}</b></td></tr>`).join('')}</tbody></table>
      <p class="small muted">Every finished game between two players here counts: win 1 point, draw \u00bd. ${week ? 'The table starts fresh every Monday.' : ''} Challenge them from your friends list above.</p>
      ${t.owner === uid ? `<div class="row">${addable.length ? `<select data-ladd="${t.id}" aria-label="Add a friend"><option value="">Add a friend\u2026</option>${addable.map(x => `<option value="${x.uid}">${esc(x.name)}</option>`).join('')}</select>` : ''}<button type="button" data-ldel="${t.id}">Delete tournament</button></div>` : ''}</section>`;
  }).join('');
  const form = L.creating ? `<section class="card"><h3>New tournament</h3><form id="leagueform"><input id="lname" maxlength="40" placeholder="Name, e.g. Friday league" autocomplete="off"><p class="small muted">Who\u2019s playing? (up to 11 friends)</p>${fr.length ? fr.map(x => `<label class="check"><input type="checkbox" value="${x.uid}" data-lname="${esc(x.name)}"> ${esc(x.name)}</label>`).join('') : '<p class="muted">Add friends first.</p>'}<div class="row"><button type="submit" class="primary">Create</button><button type="button" id="lcancel">Cancel</button></div></form></section>` : '';
  const html = `<h2>Tournaments</h2>${L.msg ? `<p class="authmsg">${esc(L.msg)}</p>` : ''}${cards || (L.creating ? '' : '<p class="muted">Start a small league with your friends. Every game you play against each other adds to the points table, and each week has a winner.</p>')}${form}${L.creating ? '' : '<button type="button" id="lnew" class="primary">\u2795 New tournament</button>'}`;
  // only redraw when something changed, so typing in the form isn't interrupted
  if (html === L.lastHtml) return; L.lastHtml = html;
  const keepName = $('lname')?.value, keepPicks = new Set([...el.querySelectorAll('#leagueform input[type=checkbox]:checked')].map(c => c.value));
  el.innerHTML = html;
  if ($('lname')) { if (keepName != null) $('lname').value = keepName; el.querySelectorAll('#leagueform input[type=checkbox]').forEach(c => { if (keepPicks.has(c.value)) c.checked = true; }); }
}
document.addEventListener('click', async e => {
  if (!F.user) return;
  const f = fs(), d = db();
  if (e.target.id === 'lnew') { L.creating = true; L.msg = ''; renderLeagues(); return; }
  if (e.target.id === 'lcancel') { L.creating = false; renderLeagues(); return; }
  const v = e.target.closest('[data-lview]'); if (v) { L.view = v.dataset.lview; renderLeagues(); return; }
  const del = e.target.closest('[data-ldel]');
  if (del) { if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Tap again to delete'; return; } try { await f.deleteDoc(f.doc(d, 'tournaments', del.dataset.ldel)); } catch (er) { L.msg = er.message; renderLeagues(); } }
});
document.addEventListener('change', async e => {
  const a = e.target.closest('[data-ladd]'); if (!a || !a.value || !F.user) return;
  const f = fs(), d = db(), x = friends().find(y => y.uid === a.value); if (!x) return;
  try { await f.updateDoc(f.doc(d, 'tournaments', a.dataset.ladd), { members: f.arrayUnion(x.uid), ['names.' + x.uid]: x.name }); } catch (er) { L.msg = er.message; renderLeagues(); }
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'leagueform') return;
  e.preventDefault();
  const f = fs(), d = db(), uid = F.user.uid;
  const name = $('lname').value.trim() || 'Friends league';
  const picks = [...e.target.querySelectorAll('input[type=checkbox]:checked')].slice(0, 11);
  if (!picks.length) { L.msg = 'Pick at least one friend.'; renderLeagues(); return; }
  const names = { [uid]: F.profile.username }; picks.forEach(c => names[c.value] = c.dataset.lname);
  try { await f.addDoc(f.collection(d, 'tournaments'), { name, owner: uid, members: [uid, ...picks.map(c => c.value)], names, created: f.serverTimestamp() }); L.creating = false; L.msg = ''; }
  catch (er) { L.msg = er.code === 'permission-denied' ? 'Tournaments need the new Firebase rules to be published.' : er.message; }
  renderLeagues();
});
function render() {
  renderLeagues();
  const el = $('friendsout'); if (!el) return;
  const A = window.CCAccount?.state;
  const badge = $('friendsbadge');
  if (!A || !A.ready) { el.innerHTML = '<p class="muted">Loading\u2026</p>'; return; }
  if (!A.enabled) { el.innerHTML = '<p class="muted">Friends need accounts, and accounts aren\u2019t switched on for this site.</p>'; return; }
  if (!F.user) { el.innerHTML = `<section class="card"><h3>Play your friends</h3><p>Log in to add friends, challenge them and play live, with a full review after every game.</p><div class="row"><a class="btnlink primary" href="login.html#signup">Sign up</a><a class="btnlink" href="login.html">Log in</a></div></section>`; if (badge) badge.hidden = true; return; }
  if (!F.profile) {
    el.innerHTML = `<section class="card"><h3>Pick a username</h3><p class="muted">Friends find you by this name. Letters, numbers and _ only.</p><form id="nameform" class="frow"><input id="uname" maxlength="20" autocomplete="off" autocapitalize="none" placeholder="e.g. bharani_07" value="${esc(sessionStorage.getItem('cc-name-try') || '')}"><button class="primary" type="submit">Save</button></form><p class="authmsg" id="namemsg">${esc(F.msg)}</p></section>`;
    return;
  }
  const uid = F.user.uid, fr = friends(); presenceWatch(fr);
  const inReq = F.reqIn.filter(r => r.status === 'pending'), outReq = F.reqOut.filter(r => r.status === 'pending');
  const invites = F.games.filter(g => g.status === 'invited' && g.invitedBy !== uid);
  const mine = F.games.filter(g => g.status === 'invited' && g.invitedBy === uid);
  const active = F.games.filter(g => g.status === 'active');
  const done = F.games.filter(g => g.status === 'over').sort((a, b) => (b.updated?.toMillis?.() || 0) - (a.updated?.toMillis?.() || 0)).slice(0, 8);
  const opp = g => g.white === uid ? g.blackName : g.whiteName;
  const link = location.origin + location.pathname.replace(/[^/]*$/, '') + '?add=' + encodeURIComponent(F.profile.username);
  if (badge) { const n = inReq.length + invites.length + active.filter(g => (g.turn === 'w') === (g.white === uid)).length; badge.textContent = n; badge.hidden = !n; }
  el.innerHTML = `
    <section class="card"><div class="onlhead"><span class="lbl">You</span></div><h3>@${esc(F.profile.username)}</h3>
      <p class="small muted">Send friends this link, or tell them your username.</p>
      <div class="frow"><input id="mylink" readonly value="${esc(link)}"><button type="button" id="copylink">Copy link</button></div></section>
    ${invites.length ? `<section class="card sug"><h3>Challenges for you</h3>${invites.map(g => `<div class="fitem"><span><b>${esc(opp(g))}</b> <span class="muted small">wants to play \u00b7 you\u2019d be ${g.white === uid ? 'White' : 'Black'} \u00b7 ${g.tc ? `${+(g.tc.base / 60000).toFixed(2)} min${g.tc.inc ? ' + ' + g.tc.inc / 1000 + ' s' : ''}` : 'no clock'}</span></span><span><button type="button" class="primary" data-acc="${g.id}">Play</button><button type="button" data-dec="${g.id}">Decline</button></span></div>`).join('')}</section>` : ''}
    ${active.length ? `<section class="card"><h3>Games in progress</h3>${active.map(g => { const myTurn = (g.turn === 'w') === (g.white === uid); return `<div class="fitem"><span><b>${esc(opp(g))}</b> <span class="small ${myTurn ? 'yourturn' : 'muted'}">${myTurn ? 'Your move' : 'Their move'} \u00b7 move ${Math.floor((g.moves || []).length / 2) + 1}</span></span><button type="button" class="primary" data-open="${g.id}">Open</button></div>`; }).join('')}</section>` : ''}
    <section class="card"><h3>Add a friend</h3><form id="addform" class="frow"><input id="addname" placeholder="Their username" autocomplete="off" autocapitalize="none"><button class="primary" type="submit">Add</button></form><p class="authmsg" id="addmsg">${esc(F.msg)}</p>
      ${inReq.length ? `<h4>Friend requests</h4>${inReq.map(r => `<div class="fitem"><span><b>${esc(r.fromName)}</b> <span class="muted small">${ago(r.created)}</span></span><span><button type="button" class="primary" data-accept="${r.id}">Accept</button><button type="button" data-decline="${r.id}">Decline</button></span></div>`).join('')}` : ''}
      ${outReq.length ? `<h4>Waiting for them to accept</h4>${outReq.map(r => `<div class="fitem"><span>${esc(r.toName)}</span><button type="button" data-decline="${r.id}">Cancel</button></div>`).join('')}` : ''}</section>
    <section class="card"><h3>Friends</h3>${fr.length ? fr.map(x => `<div class="fitem"><span class="fwho"><span class="avwrap">${window.CCAvatar ? window.CCAvatar.html(F.presData?.[x.uid]?.avatar, F.presData?.[x.uid]?.display || x.name, 'sm') : ''}<i class="odot ${F.online[x.uid] ? 'on' : ''}" title="${F.online[x.uid] ? 'Online now' : 'Offline'}"></i></span><b>${esc(F.presData?.[x.uid]?.display && F.presData[x.uid].display.toLowerCase() !== x.name ? F.presData[x.uid].display + ' (@' + x.name + ')' : x.name)}</b> <span class="small ${F.online[x.uid] ? 'yourturn' : 'muted'}">${F.online[x.uid] ? 'online' : ''}</span></span><span class="chal">${F.online[x.uid] && F.presData?.[x.uid]?.playing && F.presData[x.uid].playing.id !== window.__cc?.onlineId ? `<button type="button" data-watch="${esc(F.presData[x.uid].playing.id)}" title="Watch ${esc(F.presData[x.uid].playing.w)} vs ${esc(F.presData[x.uid].playing.b)}">\u{1F441} Watch</button>` : ''}${window.__cc?.botProfile?.(x.name) ? `<button type="button" data-bot="${esc(x.name)}" title="Practise against a bot that plays like ${esc(x.name)}">\u{1F916} Practise</button>` : ''}<select data-col="${x.uid}" aria-label="Your colour"><option value="r">Random</option><option value="w">White</option><option value="b">Black</option></select><button type="button" class="primary" data-chal="${x.uid}">Challenge</button></span></div>`).join('') : '<p class="muted">No friends yet. Add one above or share your link.</p>'}
      ${notifyRow()}
      ${mine.length ? `<p class="small muted">Waiting for ${mine.map(g => esc(opp(g))).join(', ')} to accept your challenge.</p>` : ''}</section>
    ${done.length ? `<section class="card"><h3>Finished games</h3>${done.map(g => { const w = (g.result === '1-0' && g.white === uid) || (g.result === '0-1' && g.black === uid); return `<div class="fitem"><span><b>${esc(opp(g))}</b> <span class="small muted">${g.result === '1/2-1/2' ? 'Draw' : g.reason === 'declined' ? 'Declined' : w ? 'Won' : 'Lost'} \u00b7 ${(g.moves || []).length} moves</span></span>${(g.moves || []).length ? `<button type="button" data-open="${g.id}">Review</button>` : ''}</div>`; }).join('')}</section>` : ''}`;
}

document.addEventListener('submit', async e => {
  if (e.target.id === 'nameform') {
    e.preventDefault(); const v = $('uname').value; sessionStorage.setItem('cc-name-try', v);
    try { F.msg = ''; await claimName(v, F.user.displayName || ''); sessionStorage.removeItem('cc-name-try'); } catch (er) { F.msg = er.message; }
    render();
  } else if (e.target.id === 'addform') {
    e.preventDefault();
    try { F.msg = await addFriend($('addname').value); } catch (er) { F.msg = er.message; }
    render();
  }
});
document.addEventListener('click', async e => {
  if (e.target.closest('#notifyon')) { await enableNotify(); render(); return; }
  if (e.target.closest('#notifyoff')) { localStorage.setItem('cc-notify-online', 'off'); render(); return; }
  const fo = e.target.closest('[data-fochal]'); if (fo) { $('toast').hidden = true; window.__cc?.setTab?.('friends'); document.querySelector('[data-tab="friends"]')?.click(); return; }
  if (e.target.closest('[data-fodismiss]')) { $('toast').hidden = true; return; }
  const wb = e.target.closest('[data-watch]'); if (wb) { window.CCWatch.start(wb.dataset.watch); return; }
  const bb = e.target.closest('[data-bot]'); if (bb) { window.__cc.startBot(bb.dataset.bot, 0); return; }
  const t = e.target.closest('[data-accept],[data-decline],[data-chal],[data-acc],[data-dec],[data-open],#copylink'); if (!t || !F.user) return;
  const f = fs(), d = db();
  try {
    if (t.id === 'copylink') { await navigator.clipboard.writeText($('mylink').value).catch(() => $('mylink').select()); t.textContent = 'Copied'; return; }
    if (t.dataset.accept) await f.updateDoc(f.doc(d, 'friendRequests', t.dataset.accept), { status: 'accepted', updated: f.serverTimestamp() });
    else if (t.dataset.decline) await f.deleteDoc(f.doc(d, 'friendRequests', t.dataset.decline));
    else if (t.dataset.chal) { const x = friends().find(y => y.uid === t.dataset.chal); const col = document.querySelector(`[data-col="${t.dataset.chal}"]`)?.value || 'r'; await challenge(x, col); }
    else if (t.dataset.acc) { $('toast').hidden = true; await acceptGame(t.dataset.acc); }
    else if (t.dataset.dec) { $('toast').hidden = true; await f.updateDoc(f.doc(d, 'games', t.dataset.dec), { status: 'over', result: '', reason: 'declined', updated: f.serverTimestamp() }); }
    else if (t.dataset.open) { const g = F.games.find(x => x.id === t.dataset.open); if (g) window.__cc.openOnline(g.id, g, F.user.uid); }
  } catch (er) { F.msg = er.message || String(er); }
  render();
});

// ?add=username invite links: remember it, open the Friends tab, and fill it in once logged in
const addParam = new URLSearchParams(location.search).get('add');
if (addParam) { sessionStorage.setItem('cc-add', addParam); history.replaceState(null, '', location.pathname); }
function applyInvite() {
  const n = sessionStorage.getItem('cc-add'); if (!n) return;
  document.querySelector('[data-tab="friends"]')?.click();
  if (F.user && F.profile) { sessionStorage.removeItem('cc-add'); const i = $('addname'); if (i) { i.value = n; F.msg = `Tap Add to send ${n} a friend request.`; } }
}

const wait = setInterval(() => {
  if (!window.CCAccount || !window.__cc) return; clearInterval(wait);
  let last;
  window.CCAccount.onChange(async s => {
    const u = s.user ? s.user.uid : null;
    if (s.ready && u !== last) { last = u; await onUser(s.user); applyInvite(); if (sessionStorage.getItem('cc-add')) render(), applyInvite(); }
    else render();
  });
}, 30);

// ---------- daily challenge: share your result, see your friends' ----------
const boardCache = {};
window.CCDaily = {
  async submit(r) {
    if (!F.user || !F.profile) return;
    const f = fs(), ref = f.doc(db(), 'daily', r.date, 'results', F.user.uid);
    try {
      await f.setDoc(ref, { name: F.profile.username, display: window.CCAccount.state.profile?.displayName || F.profile.displayName || F.profile.username, solved: !!r.solved, tries: r.tries | 0, ms: Math.round(r.ms) | 0, streak: r.streak | 0, at: f.serverTimestamp() });
    } catch (e) {}
    delete boardCache[r.date]; this.board(r.date);
  },
  async board(date) {
    const el = $('dailyboard'); if (!el) return;
    if (!F.user || !F.profile) { el.innerHTML = '<p class="small muted">Log in and pick a username in Friends to see how your friends did.</p>'; return; }
    const ids = [F.user.uid, ...friends().map(x => x.uid)];
    if (!boardCache[date] || Date.now() - boardCache[date].t > 15000) {
      const f = fs();
      const rows = await Promise.all(ids.map(uid => f.getDoc(f.doc(db(), 'daily', date, 'results', uid)).then(s => s.exists() ? { uid, ...s.data() } : null).catch(() => null)));
      boardCache[date] = { t: Date.now(), rows: rows.filter(Boolean) };
    }
    const rows = boardCache[date].rows.slice().sort((a, b) => (b.solved - a.solved) || (a.tries - b.tries) || (a.ms - b.ms));
    const waiting = friends().filter(x => !rows.some(r => r.uid === x.uid)).map(x => x.name);
    el.innerHTML = `<h4>Friends today</h4>${rows.length ? `<ol class="lboard">${rows.map((r, i) => `<li class="${r.uid === F.user.uid ? 'me' : ''}"><span class="rk">${r.solved ? i + 1 : '\u2013'}</span><b>${esc(r.uid === F.user.uid ? 'You' : (r.display || r.name))}</b><span class="small muted">${r.solved ? `${r.tries} ${r.tries === 1 ? 'try' : 'tries'} \u00b7 ${Math.round(r.ms / 1000)} s` : 'not solved'}${r.streak > 1 ? ` \u00b7 \u{1F525} ${r.streak}` : ''}</span></li>`).join('')}</ol>` : '<p class="small muted">Nobody has tried it yet.</p>'}${waiting.length ? `<p class="small muted">Not played yet: ${waiting.map(esc).join(', ')}</p>` : ''}`;
  }
};

// ---------- watch a friend's game ----------
let watchUnsub = null;
window.CCWatch = {
  start(id) {
    this.stop(); const f = fs(); let first = true;
    watchUnsub = f.onSnapshot(f.doc(db(), 'games', id), s => {
      if (!s.exists()) return; const g = s.data();
      if (first) { first = false; window.__cc.watchStart(id, g); } else window.__cc.watchUpdate(id, g);
    }, e => { F.msg = 'Couldn\u2019t open that game (' + (e.code || e.message) + ').'; render(); });
  },
  stop() { if (watchUnsub) watchUnsub(); watchUnsub = null; }
};

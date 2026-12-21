// Friends and online games: usernames, friend requests, challenges and live games, all through Firebase.
// The board, rules of chess and the review stay in app.js; this file only talks to the server.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const NAME_RE = /^[a-z0-9_]{3,20}$/;
const F = { user: null, profile: null, reqIn: [], reqOut: [], games: [], unsub: [], gameUnsub: null, watching: null, msg: '', seenInvites: new Set() };
const fs = () => window.CCAccount.fs(), db = () => window.CCAccount.db();

function stopAll() { F.unsub.forEach(u => u()); F.unsub = []; if (F.gameUnsub) F.gameUnsub(); F.gameUnsub = null; F.watching = null; }

async function onUser(user) {
  stopAll(); F.user = user; F.profile = null; F.reqIn = []; F.reqOut = []; F.games = [];
  if (!user) { render(); return; }
  const f = fs(), d = db();
  try { const snap = await f.getDoc(f.doc(d, 'profiles', user.uid)); F.profile = snap.exists() ? snap.data() : null; } catch (e) { F.msg = 'Couldn\u2019t load your profile (' + (e.code || e.message) + ').'; }
  render();
  if (!F.profile) return;
  listen();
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
    render();
  }, err));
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
    t.set(f.doc(d, 'profiles', uid), { username: name, displayName: display || name, created: f.serverTimestamp() });
  });
  F.profile = { username: name, displayName: display || name };
  listen();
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

// ---------- toast for new challenges ----------
function toast(text, gameId) {
  const t = $('toast'); if (!t) return;
  t.innerHTML = `<span>${esc(text)}</span><button type="button" class="primary" data-acc="${esc(gameId)}">Play</button><button type="button" data-dec="${esc(gameId)}">Not now</button>`;
  t.hidden = false;
}

// ---------- panel ----------
function ago(ts) { const t = ts && ts.toMillis ? ts.toMillis() : 0; if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; }
function render() {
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
  const uid = F.user.uid, fr = friends();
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
    <section class="card"><h3>Friends</h3>${fr.length ? fr.map(x => `<div class="fitem"><span><b>${esc(x.name)}</b></span><span class="chal"><select data-col="${x.uid}" aria-label="Your colour"><option value="r">Random</option><option value="w">White</option><option value="b">Black</option></select><button type="button" class="primary" data-chal="${x.uid}">Challenge</button></span></div>`).join('') : '<p class="muted">No friends yet. Add one above or share your link.</p>'}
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

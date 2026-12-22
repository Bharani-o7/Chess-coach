// Accounts: log in / sign up with Firebase, and keep your progress in the cloud.
// Progress = your reviewed games ("My games"), your current game and your taught board style.
// Without a Firebase config (js/firebase-config.js) everything still works, saved in this browser only.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';
const KEYS = ['cc-reviews', 'cc-state', 'cc-cal', 'cc-streak', 'cc-pz', 'cc-daily', 'cc-badges', 'cc-drills', 'cc-board', 'cc-guess'];
const listeners = new Set();
const A = { ready: false, enabled: !!window.CC_FIREBASE, user: null, status: '', error: '' };
let fb = null, pushTimer = null, lastPushed = '';

function emit() { for (const fn of listeners) { try { fn(A); } catch (e) {} } }
function setStatus(s) { A.status = s; emit(); }

async function load() {
  const base = window.CC_FIREBASE_BASE || SDK;
  const [app, auth, fs] = await Promise.all([import(base + '/firebase-app.js'), import(base + '/firebase-auth.js'), import(base + '/firebase-firestore.js')]);
  const a = app.initializeApp(window.CC_FIREBASE);
  const au = auth.getAuth(a), db = fs.getFirestore(a);
  if (window.CC_FIREBASE_EMULATOR) { auth.connectAuthEmulator(au, window.CC_FIREBASE_EMULATOR.auth, { disableWarnings: true }); fs.connectFirestoreEmulator(db, '127.0.0.1', window.CC_FIREBASE_EMULATOR.firestore); }
  return { auth, fs, au, db };
}

// ---- merging local and cloud progress ----
const revId = g => (g.start || '') + '|' + (g.moves || []).join(' ') + '|' + g.color;
function mergeReviews(a, b) {
  const seen = new Set(), out = [];
  for (const g of [...a, ...b]) { const id = revId(g); if (seen.has(id)) continue; seen.add(id); out.push(g); }
  out.sort((x, y) => (y.ts || 0) - (x.ts || 0));
  return out.slice(0, 60);
}
const readLocal = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const writeLocal = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
function snapshot() { const o = {}; for (const k of KEYS) o[k] = readLocal(k); return o; }

async function pull(user) {
  setStatus('Syncing\u2026');
  const ref = fb.fs.doc(fb.db, 'users', user.uid);
  const snap = await fb.fs.getDoc(ref);
  const cloud = snap.exists() ? snap.data() : {};
  // reviews: keep games from both places
  let local = []; try { local = JSON.parse(readLocal('cc-reviews') || '[]'); } catch (e) {}
  let remote = []; try { remote = JSON.parse(cloud['cc-reviews'] || '[]'); } catch (e) {}
  writeLocal('cc-reviews', JSON.stringify(window.CCHistory ? window.CCHistory.merge(remote, local) : mergeReviews(remote, local)));
  // daily streak: keep the most recent, and the best ever; today counts as a day
  if (window.CCStreak) { const m = window.CCStreak.merge(cloud['cc-streak'], readLocal('cc-streak')); if (m) writeLocal('cc-streak', m); window.CCStreak.touch(); }
  // current game and board style: the newer one wins
  const localTs = +(readLocal('cc-saved-at') || 0), cloudTs = cloud.savedAt || 0;
  // puzzles, daily results, badges and finished drills: combine both places
  for (const k of ['cc-pz', 'cc-daily', 'cc-badges', 'cc-drills', 'cc-guess']) {
    let a = {}, b = {}; try { a = JSON.parse(cloud[k] || '{}') || {}; } catch (e) {} try { b = JSON.parse(readLocal(k) || '{}') || {}; } catch (e) {}
    const m = { ...a, ...b };
    for (const sub of ['solved', 'failed', 'results']) if (a[sub] || b[sub]) m[sub] = { ...(a[sub] || {}), ...(b[sub] || {}) };
    if (k === 'cc-daily') { const n = (a.last || '') > (b.last || '') ? a : b; m.last = n.last; m.streak = n.streak; m.best = Math.max(a.best || 0, b.best || 0); }
    if (k === 'cc-pz') m.count = Math.max(a.count || 0, b.count || 0);
    if (Object.keys(m).length) writeLocal(k, JSON.stringify(m));
  }
  for (const k of ['cc-state', 'cc-cal', 'cc-board']) {
    if (cloud[k] && (cloudTs > localTs || !readLocal(k))) writeLocal(k, cloud[k]);
  }
  await push(true);
  window.dispatchEvent(new CustomEvent('cc-synced', { detail: { fromCloud: cloudTs > localTs } }));
}
async function push(now) {
  if (!fb || !A.user) return;
  clearTimeout(pushTimer);
  const go = async () => {
    const data = snapshot(); const sig = JSON.stringify(data);
    if (sig === lastPushed) { setStatus('Saved to your account'); return; }
    const savedAt = Date.now(); writeLocal('cc-saved-at', String(savedAt));
    try {
      await fb.fs.setDoc(fb.fs.doc(fb.db, 'users', A.user.uid), { ...data, savedAt, email: A.user.email || '', updated: fb.fs.serverTimestamp() });
      lastPushed = sig; setStatus('Saved to your account');
    } catch (e) { setStatus('Couldn\u2019t save to your account (' + (e.code || e.message) + '). It\u2019s still saved here.'); }
  };
  if (now) return go();
  setStatus('Saving\u2026'); pushTimer = setTimeout(go, 2500);
}

// friendlier error messages
function nice(e) {
  const c = (e && e.code) || '';
  return ({
    'auth/invalid-email': 'That email address doesn\u2019t look right.',
    'auth/missing-password': 'Type a password.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/email-already-in-use': 'There\u2019s already an account with this email. Log in instead.',
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account with this email. Sign up first.',
    'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
    'auth/popup-closed-by-user': 'The Google window was closed before signing in.',
    'auth/unauthorized-domain': 'This website isn\u2019t allowed to sign in yet. Add it under Authentication > Settings > Authorized domains in Firebase.',
    'auth/operation-not-allowed': 'This sign-in method is turned off. Turn it on under Authentication > Sign-in method in Firebase.',
    'auth/network-request-failed': 'No internet connection.',
    'permission-denied': 'The app\u2019s database rules on Firebase are out of date, so this can\u2019t be saved yet. (Site owner: paste firestore.rules into Firebase > Firestore Database > Rules and click Publish.)'
  })[c] || (e && e.message) || 'Something went wrong.';
}

// ---- profile: name and picture (friends see these too) ----
async function loadProfile(user) {
  try { const snap = await fb.fs.getDoc(fb.fs.doc(fb.db, 'profiles', user.uid)); A.profile = snap.exists() ? snap.data() : {}; emit(); } catch (e) { A.profile = {}; }
}
async function saveProfile({ name, avatar }) {
  const u = fb.au.currentUser; if (!u) throw new Error('Log in first.');
  const patch = {};
  if (name != null) { name = name.trim().slice(0, 40); if (!name) throw new Error('Type a name.'); await fb.auth.updateProfile(u, { displayName: name }); patch.displayName = name; }
  if (avatar != null) { if (avatar.length > 40000) throw new Error('That picture is too big.'); patch.avatar = avatar; }
  await fb.fs.setDoc(fb.fs.doc(fb.db, 'profiles', u.uid), patch, { merge: true });
  A.profile = { ...(A.profile || {}), ...patch }; A.user = fb.au.currentUser; emit();
  // keep the online status card in sync for friends
  fb.fs.setDoc(fb.fs.doc(fb.db, 'presence', u.uid), { display: A.profile.displayName || u.displayName || '', avatar: A.profile.avatar || '' }, { merge: true }).catch(() => {});
}
// ---- daily reminder notifications (needs window.CC_VAPID_KEY, see README) ----
async function enableReminders() {
  const u = fb.au.currentUser; if (!u) throw new Error('Log in first.');
  if (!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error('This browser can\u2019t show notifications. On iPhone, install the app to your Home Screen first.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications are blocked. Allow them for this site in your browser settings.');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let token = '';
  if (window.CC_VAPID_KEY) {
    const base = window.CC_FIREBASE_BASE || SDK;
    const m = await import(base + '/firebase-messaging.js');
    if (await m.isSupported()) token = await m.getToken(m.getMessaging(), { vapidKey: window.CC_VAPID_KEY, serviceWorkerRegistration: await navigator.serviceWorker.ready });
  }
  await fb.fs.setDoc(fb.fs.doc(fb.db, 'pushTokens', u.uid), { token, tz, on: true, updated: fb.fs.serverTimestamp() });
  localStorage.setItem('cc-remind', 'on');
  return !!token;
}
async function disableReminders() {
  const u = fb.au.currentUser; localStorage.setItem('cc-remind', 'off');
  if (u) await fb.fs.setDoc(fb.fs.doc(fb.db, 'pushTokens', u.uid), { token: '', on: false, updated: fb.fs.serverTimestamp() });
}
const api = {
  state: A,
  onChange(fn) { listeners.add(fn); fn(A); return () => listeners.delete(fn); },
  changed() { push(false); },
  async signUp(name, email, pass) { const r = await fb.auth.createUserWithEmailAndPassword(fb.au, email, pass); if (name) await fb.auth.updateProfile(r.user, { displayName: name }); return r.user; },
  async logIn(email, pass) { return (await fb.auth.signInWithEmailAndPassword(fb.au, email, pass)).user; },
  async google() { return (await fb.auth.signInWithPopup(fb.au, new fb.auth.GoogleAuthProvider())).user; },
  async reset(email) { await fb.auth.sendPasswordResetEmail(fb.au, email); },
  async logOut() { await Promise.race([push(true), new Promise(r => setTimeout(r, 3000))]); await fb.auth.signOut(fb.au); },
  nice, saveProfile, enableReminders, disableReminders,
  // for js/friends.js
  fs: () => fb && fb.fs,
  db: () => fb && fb.db
};
window.CCAccount = api;

(async () => {
  if (!A.enabled) { A.ready = true; emit(); return; }
  try {
    fb = await load();
    fb.auth.onAuthStateChanged(fb.au, async user => {
      A.user = user; A.ready = true; lastPushed = ''; A.profile = null;
      emit();
      if (user) loadProfile(user);
      if (user) { try { await pull(user); } catch (e) { setStatus('Couldn\u2019t reach your account (' + (e.code || e.message) + '). Progress is saved here.'); } }
      else setStatus('');
    });
  } catch (e) {
    A.ready = true; A.enabled = false; A.error = 'Couldn\u2019t load sign-in (' + e.message + ').'; emit();
  }
})();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && A.user && window.CCStreak && window.CCStreak.touch()) { push(true); emit(); } });

// Shared move pool: what players of this app play in each opening position.
// Games are added anonymously (only the position and the move, no names or ids) so the coach can
// show "what people usually play here" and predict a human opponent's next move.
// Players can turn this off on their profile (localStorage cc-pool-off).
const MAX_PLY = 30;
const FINISH = 8; // a game that ends in checkmate also teaches its last moves, so the coach learns how people finish games
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const mem = new Map();
const A = () => window.CCAccount;
const ready = () => { const a = A(); return a && a.state && a.state.user && a.fs && a.fs(); };
const keyOf = fen => fen.split(' ').slice(0, 4).join(' ').replace(/\//g, '_').replace(/ /g, '~');
async function get(fen) {
  const k = keyOf(fen);
  if (mem.has(k)) return mem.get(k);
  if (!ready()) return null;
  const f = A().fs();
  const p = f.getDoc(f.doc(A().db(), 'pool', k)).then(s => {
    if (!s.exists()) return { n: 0, moves: [] };
    const d = s.data(); const w = d.w || {}; const moves = Object.entries(d.m || {}).map(([u, c]) => ({ u, c, w: Math.min(c, w[u] || 0) })).sort((a, b) => b.c - a.c);
    return { n: d.n || 0, moves };
  }).catch(() => null);
  mem.set(k, p); return p;
}
async function contribute(start, moves, E, opts = {}) {
  if (localStorage.getItem('cc-pool-off') === '1' || !ready() || start !== START || !moves || moves.length < 4) return;
  const f = A().fs(), d = A().db();
  const p = new E.Pos(start);
  const end = new E.Pos(start); for (const u of moves) { const m = end.fromUci(u); if (!m) return; end.make(m); }
  const mated = end.status() === 'checkmate';
  for (let i = 0; i < moves.length; i++) {
    const u = moves[i]; const m = p.fromUci(u); if (!m) break;
    if ((i < MAX_PLY || (mated && i >= moves.length - FINISH)) && (opts.onlySide == null || p.side === opts.onlySide)) {
      const k = keyOf(p.fen());
      // w counts the games this move's side went on to win
      const data = { n: f.increment(1), m: { [u]: f.increment(1) } };
      if (opts.winner === p.side) data.w = { [u]: f.increment(1) };
      try { await f.setDoc(f.doc(d, 'pool', k), data, { merge: true }); } catch (e) { /* rules not published or offline */ }
      mem.delete(k);
    }
    p.make(m);
  }
}
window.CCPool = { get, contribute, keyOf, MAX_PLY };

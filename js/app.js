{
// ================= setup =================
const E = ChessEngine();
const V = BoardVision(TEMPLATES);              // uploaded and pasted screenshots
const LV = LiveBoardVision(LIVE_TEMPLATES);    // screen sharing
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PIECE_KEY = p => (p >> 3 ? 'b' : 'w') + ' ' + ' PNBRQK'[p & 7];
const NAMES = E.NAMES;

const LEVELS = [
  { name: 'Easy', kind: 'noisy', depth: 1, noise: 220 },
  { name: 'Medium', kind: 'noisy', depth: 2, noise: 60 },
  { name: 'Hard', kind: 'search', time: 1200 }
];
const DRILL_LEVEL = { name: 'Drill', kind: 'search', time: 1500 };

// ================= checkmate library =================
const PATTERNS = [
  { id: 'back', line: "Rd8#", steps: ["Slide the rook to the back rank. The pawns on f7, g7 and h7 block the king, so it's mate."], name: 'Back-rank mate', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', n: 1,
    how: 'The king is stuck behind its own pawns. A rook or queen lands on the back rank and there is nowhere to run.',
    tip: 'Look for a back rank with no escape square. Slide your rook all the way in.' },
  { id: 'smoth', line: "Nf7#", steps: ["Jump the knight to f7. The rook and pawns box the king in and a knight check can't be blocked."], name: 'Smothered mate', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', n: 1,
    how: 'The king is boxed in by its own pieces, and a knight gives check. Knights jump, so nothing can block.',
    tip: 'Find the square where your knight checks a king surrounded by its own army.' },
  { id: 'phil', line: "Qg8+ Rxg8 Nf7#", steps: ["Check on g8. The king can't take because the knight guards g8, so the rook must.", "Now the rook blocks its own king. Knight to f7 is smothered mate."], name: 'Philidor\u2019s legacy (queen sacrifice)', fen: '5r1k/6pp/7N/8/8/1Q6/8/7K w - - 0 1', n: 2,
    how: 'Give away your queen next to the king to force the rook to take it. That rook now blocks its own king, and the knight mates.',
    tip: 'Check with the queen on g8, where only the rook can take. Then the knight finishes.' },
  { id: 'anast', line: "Qxh7+ Kxh7 Rh5#", steps: ["Sacrifice the queen on h7 with check. The knight covers g8, so the king must take.", "Swing the rook to h5. The knight covers g6 and g8: mate."], name: 'Anastasia\u2019s mate', fen: '5r1k/4Nppp/8/3R3Q/8/8/5PPP/6K1 w - - 0 1', n: 2,
    how: 'A knight on e7 guards the escape squares while a rook mates on the edge file. A queen sacrifice opens that file.',
    tip: 'Remove the h7 pawn with check, then swing the rook to the h-file.' },
  { id: 'arab', line: "Rh7#", steps: ["Put the rook on h7. The knight on f6 protects it and covers g8."], name: 'Arabian mate', fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1', n: 1,
    how: 'Rook and knight work together in the corner: the knight protects the rook and covers the last escape square.',
    tip: 'Put the rook next to the cornered king where the knight defends it.' },
  { id: 'boden', line: "Ba6#", steps: ["Bishop to a6 checks along the diagonal. The other bishop covers b8 and c7, and the king's own pieces block d7 and d8."], name: 'Boden\u2019s mate', fen: '2kr4/p2n4/2p5/8/5B2/8/8/5BK1 w - - 0 1', n: 1,
    how: 'Two bishops on crossing diagonals trap a king that castled queenside. Its own pieces block the remaining squares.',
    tip: 'One bishop already controls b8 and c7. Bring the other to the long diagonal toward b7.' },
  { id: 'opera', line: "Qb8+ Nxb8 Rd8#", steps: ["Queen sacrifice on b8 with check. Only the knight can take.", "The d-file is now open. Rook to d8, protected by the bishop on g5, is mate."], name: 'Opera mate (Morphy, 1858)', fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16', n: 2,
    how: 'A famous finish: sacrifice the queen to drag the knight away, then the rook mates on the open d-file, backed by the bishop.',
    tip: 'Check on b8 to pull the knight off d7, then use the open file.' },
  { id: 'epaul', line: "Qe6#", steps: ["Queen to e6 checks straight down the file. The rooks on d8 and f8 take away the king's side squares."], name: 'Epaulette mate', fen: '3rkr2/8/3P4/8/8/8/8/4Q1K1 w - - 0 1', n: 1,
    how: 'The king\u2019s own rooks sit on both sides like shoulder pads, so a queen check straight in front is mate.',
    tip: 'Check the king head-on along the e-file from a safe square.' },
  { id: 'damiano', line: "Qh7#", steps: ["Queen up the h-file to h7. The pawn on g6 protects it, so the king can't take."], name: 'Damiano\u2019s mate', fen: '5rk1/5p2/6P1/8/8/8/8/6KQ w - - 0 1', n: 1,
    how: 'A pawn on g6 supports the queen on h7. The king can\u2019t take a protected queen.',
    tip: 'Slide the queen up the open h-file next to the king.' },
  { id: 'scholar', line: "Qxf7#", steps: ["Take on f7 with the queen. The bishop on c4 protects it."], name: 'Scholar\u2019s mate', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', n: 1,
    how: 'Queen and bishop both aim at f7, the weakest square at the start because only the king guards it.',
    tip: 'Take on f7 with the queen; the bishop protects it.' },
  { id: 'fool', line: "Qh4#", steps: ["Queen to h4. The diagonal to the king is open and nothing can block it."], name: 'Fool\u2019s mate (playing Black)', fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2', n: 1,
    how: 'The fastest mate in chess. White weakened the diagonal next to the king, and the black queen walks in.',
    tip: 'Look at the open diagonal from your queen to the white king.' },
  { id: 'ladder2', line: 'Rb7 Kf8 Ra8#', steps: ['Rook to b7 cuts the king off from the 7th rank.', 'The other rook checks on the 8th rank. The king can\u2019t climb: ladder mate.'], name: 'Rook ladder', fen: '6k1/8/8/8/8/8/R7/1R4K1 w - - 0 1', n: 2,
    how: 'Two rooks work like a ladder: one cuts the king off from a rank, the other checks on the rank beyond it.',
    tip: 'First cut off the 7th rank, then check on the 8th.' },
  { id: 'qb3', line: 'Qd7 Kf8 Ba3+ Kg8 Qe8#', steps: ['Queen to d7 invades the 7th rank and eyes e8.', 'Bishop to a3 checks along the long diagonal and drives the king back.', 'Queen to e8 is mate: the bishop covers f8.'], name: 'Queen and bishop net', fen: '6k1/pp4pp/8/8/8/8/1B4PP/3Q2K1 w - - 0 1', n: 3,
    how: 'The queen and bishop take squares from different angles until the king has no room. A quiet first move sets up the net.',
    tip: 'Start with a quiet queen move into the 7th rank, then check with the bishop.' },
  { id: 'qr4', line: 'Qe5 g5 Rb8+ Kh7 Qf6 g4 Qxf7#', steps: ['Centralise the queen on e5, eyeing g7 and the back rank.', 'Rook to b8 with check forces the king to h7.', 'Queen to f6 attacks f7 and threatens mate on g7.', 'Take f7: the king is trapped by the rook on the 8th rank.'], name: 'Queen and rook attack', fen: '6k1/5pp1/7p/8/8/8/1Q3PPP/1R4K1 w - - 0 1', n: 4,
    how: 'A longer attack: the rook controls the back rank while the queen hunts the king. Each move makes a new threat, so the defender never gets time.',
    tip: 'Use the queen in the center first, then check with the rook.' },
];
const ENDINGS = [
  { id: 'kqk', name: 'King and queen vs king', fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1',
    how: 'Use the queen to shrink the king\u2019s box (stay a knight\u2019s move away), push it to the edge, then bring your king up and mate. Watch out for stalemate.' },
  { id: 'krk', name: 'King and rook vs king', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1',
    how: 'Cut the king off with the rook, walk your king in front of the enemy king (opposition), then check along the edge.' },
  { id: 'rr', name: 'Two-rook ladder', fen: '6k1/8/8/8/8/8/8/RR2K3 w - - 0 1',
    how: 'The rooks take turns checking, one rank at a time, like climbing a ladder, until the king hits the edge.' },
  { id: 'kp1', name: 'King and pawn: king in front', fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1', goal: 'promote',
    how: 'Walk your king in front of the pawn first, and take the opposition (kings face each other with one square between, and it\u2019s their move). Then push. Goal: make a queen the coach can\u2019t take.' },
  { id: 'kp2', name: 'King and pawn: the spare move', fen: '8/8/3k4/8/3K4/8/3P4/8 w - - 0 1', goal: 'promote',
    how: 'The kings face each other and it\u2019s your move, which is bad. A small pawn step passes the move back, so you win the opposition. Goal: make a queen the coach can\u2019t take.' },
  { id: 'lucena', name: 'Rook ending: build a bridge', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote',
    how: 'The famous Lucena position. Bring your rook to the 4th rank, walk the king out, and when the checks come, block with the rook (the bridge). Goal: make a queen the coach can\u2019t take.' }
];
const TRAPS = [
  { id: 'fool', name: 'Fool\u2019s mate', moves: 'f3 e5 g4 Qh4#', notes: ['White weakens the king\u2019s diagonal. Never push this pawn so early.', 'Black opens a path for the queen.', 'A second weakening move. The e1\u2013h4 diagonal is wide open.', 'Checkmate in two moves. Nothing can block or take the queen.'] },
  { id: 'scholar', name: 'Scholar\u2019s mate', moves: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', notes: ['Grab the center.', 'Black copies.', 'The bishop eyes f7, which only the king defends.', 'Natural, but doesn\u2019t defend f7.', 'Now queen and bishop both hit f7.', 'A mistake: it attacks the queen but ignores the threat. (g6 or Qe7 defends.)', 'Checkmate. To stop this as Black, play ...g6 or ...Qe7 when the queen comes to h5.'] },
  { id: 'legal', name: 'L\u00e9gal\u2019s mate (a queen sacrifice)', moves: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#', notes: ['Center pawn.', 'Center pawn.', 'Knight attacks e5.', 'Defends e5.', 'Bishop aims at f7.', 'Pins the knight to the queen.', 'Develops.', 'A slow move. Now the trap works.', 'Surprise! The knight jumps out of the pin and gives up the queen.', 'Greedy: Black takes the queen.', 'Check, and the king must step forward.', 'The only move.', 'Checkmate with three minor pieces. A queen sacrifice for mate is the best trade in chess.'] },
  { id: 'caro', name: 'Smothered mate trap in the Caro-Kann', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2 Ngf6 Nd6#', notes: ['Center.', 'The Caro-Kann.', 'Center.', 'Challenges e4.', 'Defends e4.', 'Takes.', 'Recaptures.', 'Normal.', 'A sneaky move: the queen lines up on the e-file with the black king.', 'A natural blunder. Now the e7 pawn is pinned.', 'Smothered mate: the e7 pawn can\u2019t take because the queen pins it.'] },
  { id: 'blackburne', name: 'Blackburne Shilling trap (as Black)', moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#', notes: ['Center.', 'Center.', 'Attacks e5.', 'Defends.', 'Italian setup.', 'A tricky move that seems to drop e5.', 'Greedy: White takes the bait.', 'Counterattack on g2 and the knight.', 'White keeps grabbing.', 'Black crashes through.', 'Saves the rook.', 'Check.', 'Forced block.', 'Smothered mate! The white pieces trap their own king.'] },
  { id: 'englund', name: 'Englund Gambit trap (as Black)', moves: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1#', notes: ['Queen\u2019s pawn.', 'A gambit.', 'Takes.', 'Attacks e5.', 'Defends.', 'Hits e5 again.', 'Defends e5 one more time.', 'Check, hitting b2 too.', 'Natural block.', 'Grabs b2, threatening the rook.', 'Attacks the queen, but walks into the trap.', 'Pins and attacks.', 'Looks solid...', 'Removes a defender.', 'Recaptures.', 'Back-rank checkmate.'] }
];

// ================= state =================
const S = { tab: 'play', mode: 'play', start: E.START, moves: [], user: 0, level: 1, hints: false, ended: false, v: 3, flip: false, drill: null, demo: null, demoStep: 0 };
let pos = new E.Pos();
let selected = -1, legalTargets = [], pendingPromo = null, reveal = false;
let editing = null; // {board: Array(64) of piece codes|0 (index 0 = a8), palette}
const cache = new Map(), pending = new Set();
let thinking = false, gen = 0;

function key(n = S.moves.length) { return S.start + '|' + S.moves.slice(0, n).join(' '); }
function rebuild() {
  pos = new E.Pos(S.start);
  const ok = [];
  for (const u of S.moves) { const m = pos.fromUci(u); if (!m) break; pos.make(m); ok.push(u); }
  S.moves = ok;
}
function save() {
  const snap = { v: 3, ended: S.ended, tab: S.tab, mode: S.mode, start: S.start, moves: S.moves, user: S.user, level: S.level, hints: S.hints, flip: S.flip, drill: S.drill, demo: S.demo, demoStep: S.demoStep, botStyle: S.botStyle || null };
  try { localStorage.setItem('cc-state', JSON.stringify(snap)); } catch (e) {}
  window.CCAccount?.changed();
  return snap;
}
function restore(d) {
  if (!d || !d.start) { try { d = JSON.parse(localStorage.getItem('cc-state') || 'null'); } catch (e) { d = null; } }
  if (d && d.start) {
    // older saves: hints were on by default and there were 4 levels
    if (d.v !== 3) { d.hints = false; d.level = d.level >= 2 ? 2 : d.level; d.v = 3; }
    Object.assign(S, d);
  }
  S.level = Math.max(0, Math.min(LEVELS.length - 1, S.level | 0));
  if (S.mode === 'review' || S.mode === 'online' || S.mode === 'puzzle' || S.mode === 'watch') S.mode = 'free';
  // screen watching can't survive a refresh: keep the moves as an entered game, or open a clean start
  if (S.mode === 'live') {
    if (S.moves && S.moves.length) S.mode = 'free';
    else { S.mode = 'play'; S.start = E.START; S.moves = []; S.user = 0; S.flip = false; S.ended = false; S.fromShot = false; }
  }
  // older saves could hold the starting setup with Black to move (from a screen read as Black): fix it
  if (S.start && S.start !== E.START && S.start.split(' ')[0] === E.START.split(' ')[0] && S.start.split(' ')[1] === 'b') { S.start = E.START; S.moves = []; }
  try { rebuild(); } catch (e) { S.start = E.START; S.moves = []; rebuild(); }
}

// ================= engine worker =================
const WORKER_SRC = ChessEngine.toString() + `
const E = ChessEngine();
function toU(p, m) { return m ? p.uci(m) : ''; }
onmessage = ev => {
  const { id, start, moves, job, time, level } = ev.data;
  const p = new E.Pos(start);
  for (const u of moves) { const m = p.fromUci(u); if (m) p.make(m); }
  let out = { id };
  if (job === 'analyze') {
    const r = E.search(p, { time });
    const pv = []; const q = new E.Pos(start); for (const u of moves) q.make(q.fromUci(u));
    for (const m of r.pv) { pv.push(q.uci(m)); q.make(m); }
    out = { id, best: toU(p, r.best), score: r.score, pv, depth: r.depth };
    // what would the opponent do if it were their move? (threat detection)
    if (!p.inCheck() && r.best) {
      p.makeNull(); const t = E.search(p, { time: Math.min(300, time / 3), depth: 5 }); p.unmakeNull();
      out.threat = { best: t.best ? p.uci(t.best) : '', score: t.score };
    }
  } else if (job === 'think') {
    const toPv = (r) => { const q = new E.Pos(start); for (const u of moves) q.make(q.fromUci(u)); return r.pv.map(m => { const u = q.uci(m); q.make(m); return u; }); };
    const cands = [], excl = [];
    for (let i = 0; i < 3; i++) {
      const r = E.search(p, { time: i ? time * 0.25 : time * 0.5, exclude: excl });
      if (!r.best) break; cands.push({ best: p.uci(r.best), score: r.score, pv: toPv(r) }); excl.push(r.best);
    }
    const forcing = [];
    for (const m of p.legal()) {
      const cap = E.mFlag(m) & 1; p.make(m); const chk = p.inCheck();
      if (cap || chk || E.mPromo(m)) { const r = E.search(p, { depth: 3, time: 80 }); forcing.push({ m: p.stack[p.stack.length - 1][0], u: '', score: -r.score, reply: r.best ? p.uci(r.best) : '' }); }
      p.unmake();
    }
    forcing.forEach(f => f.u = p.uci(f.m));
    out = { id, cands, forcing: forcing.map(f => ({ u: f.u, score: f.score, reply: f.reply })) };
  } else if (job === 'play') {
    if (level.kind === 'search') { const r = E.search(p, { time: level.time }); out.best = toU(p, r.best); }
    else if (level.kind === 'style') {
      const k = p.fen().split(' ').slice(0, 4).join(' '), bk = level.book && level.book[k];
      const legalU = new Set(p.legal().map(m => p.uci(m)));
      const fromBook = bk && bk.filter(u => legalU.has(u));
      if (fromBook && fromBook.length && Math.random() < 0.85) out.best = fromBook[Math.floor(Math.random() * fromBook.length)];
      else {
        const rs = E.rootScores(p, level.depth), ply = p.full * 2;
        let best = null, bv = -1e9;
        for (const r of rs) {
          let v = r.v + Math.random() * level.noise;
          const cap = E.mFlag(r.m) & 1, pc = p.b[E.mFrom(r.m)] & 7;
          p.make(r.m); const chk = p.inCheck(); p.unmake();
          if (cap) v += level.aggr * 40; if (chk) v += level.aggr * 30;
          if (pc === 5 && ply < 18) v += (level.queen - 0.3) * 60;
          if (pc === 6 && Math.abs(E.mTo(r.m) - E.mFrom(r.m)) === 2) v += (level.castle - 0.5) * 80;
          if (v > bv) { bv = v; best = r.m; }
        }
        out.best = toU(p, best);
      }
    }
    else {
      const rs = E.rootScores(p, level.depth);
      let best = null, bv = -1e9;
      for (const r of rs) { const v = r.v + Math.random() * level.noise; if (v > bv) { bv = v; best = r.m; } }
      out.best = toU(p, best);
    }
  }
  postMessage(out);
};`;
let worker = null, jobs = [], current = null, jobId = 0;
function spawn() {
  try { worker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }))); worker.onmessage = onResult; worker.onerror = () => { worker = null; }; }
  catch (e) { worker = null; }
}
function onResult(ev) {
  const d = ev.data; if (!current || d.id !== current.id) return;
  const j = current; current = null; j.cb(d); runNext();
}
function runNext() {
  if (current || !jobs.length) return;
  current = jobs.shift();
  const msg = { id: current.id, start: current.start, moves: current.moves, job: current.job, time: current.time, level: current.level };
  if (worker) worker.postMessage(msg);
  else setTimeout(() => { // fallback: run on the page
    const p = new E.Pos(msg.start); for (const u of msg.moves) p.make(p.fromUci(u));
    let out = { id: msg.id };
    if (msg.job === 'analyze') { const r = E.search(p, { time: Math.min(msg.time, 700) }); const q = new E.Pos(msg.start); for (const u of msg.moves) q.make(q.fromUci(u)); const pv = r.pv.map(m => { const u = q.uci(m); q.make(m); return u; }); out = { id: msg.id, best: r.best ? p.uci(r.best) : '', score: r.score, pv }; }
    else { const r = E.search(p, { time: msg.level.time || 300, depth: msg.level.depth ? msg.level.depth + 1 : 64 }); out.best = r.best ? p.uci(r.best) : ''; }
    onResult({ data: out });
  }, 30);
}
function enqueue(job, opts, cb) { jobs.push({ id: ++jobId, job, start: S.start, moves: S.moves.slice(), cb, ...opts }); runNext(); }
function resetJobs() {
  gen++; jobs = []; pending.clear(); if (typeof thinkPending !== 'undefined') thinkPending = '';
  if (current) { current = null; if (worker) { worker.terminate(); spawn(); } }
  thinking = false;
}

// ================= game flow =================
// While you play the computer the coach stays quiet; it teaches after the game.
function quietGame() { return (S.mode === 'play' && !S.ended && !pos.status()) || (S.mode === 'online' && !!ON.game && ON.game.status !== 'over'); }
// ---- online game against a friend (network side lives in js/friends.js) ----
const ON = { id: null, game: null };
const onlineOver = () => S.mode === 'online' && (!ON.game || ON.game.status === 'over');
// ---- shared move pool (what players of this app play in each opening position) ----
const POOL = new Map();
function poolFor(p, ply) {
  if (!window.CCPool || S.start !== E.START || ply >= window.CCPool.MAX_PLY) return null;
  const k = window.CCPool.keyOf(p.fen());
  if (POOL.has(k)) return POOL.get(k);
  POOL.set(k, 'wait');
  window.CCPool.get(p.fen()).then(d => { if (!d) { POOL.delete(k); return; } POOL.set(k, d); if (d.n) renderCoach(); });
  return 'wait';
}
// favour moves that won: a move's weight grows with how often its side went on to win
const poolWeight = m => m.c * (0.4 + 1.6 * (m.w || 0) / m.c);
// who won, from a saved result like "You won on time" / "Lost by checkmate"
function resultWinner(text, color) { if (/^(you )?won/i.test(text || '')) return color; if (/^(you )?lost/i.test(text || '')) return color ^ 1; return null; }
function poolPick(d) {
  let r = Math.random() * d.moves.reduce((a, m) => a + poolWeight(m), 0);
  for (const m of d.moves) { r -= poolWeight(m); if (r <= 0) return m.u; }
  return d.moves[0] && d.moves[0].u;
}
function poolHtml(p, d, opp) {
  const tot = d.moves.reduce((a, m) => a + m.c, 0) || 1;
  const rows = d.moves.filter(m => p.fromUci(m.u)).slice(0, 3).map(m => `<li><b>${esc(p.san(p.fromUci(m.u)))}</b> <span class="muted">${Math.round(m.c * 100 / tot)}% of players${m.c >= 2 ? `, won ${Math.round((m.w || 0) * 100 / m.c)}%` : ''}</span></li>`).join('');
  if (!rows) return '';
  return `<section class="card"><span class="lbl">\u{1F465} ${opp ? 'Your opponent will probably play' : 'What players here play'}</span><ul>${rows}</ul><p class="muted">From ${d.n} game${d.n === 1 ? '' : 's'} by players of this app, shared anonymously.</p></section>`;
}
function computerSide() {
  if (S.mode === 'play' || S.mode === 'drill') return S.user ^ 1;
  return -1;
}
function analyzeTime() { return S.mode === 'free' || S.mode === 'live' ? 1600 : 1100; }
function ensureAnalysis(k = key(), then) {
  if (cache.has(k)) { then && then(cache.get(k)); return; }
  if (pending.has(k)) { if (then) waiters.push([k, then]); return; }
  pending.add(k); const g = gen;
  if (then) waiters.push([k, then]);
  if (S.mode === 'live') {
    // live screen: a quick answer right away, then a deeper one that replaces it
    enqueue('analyze', { time: 250 }, r => {
      if (g !== gen) return;
      pending.delete(k); r.quick = true; cache.set(k, r);
      for (const [wk, fn] of waiters.splice(0)) { if (wk === k) fn(r); else waiters.push([wk, fn]); }
      renderCoach();
      enqueue('analyze', { time: 1400 }, r2 => { if (g !== gen) return; cache.set(k, r2); if (key() === k) renderCoach(); });
    });
    return;
  }
  enqueue('analyze', { time: analyzeTime() }, r => {
    if (g !== gen) return;
    pending.delete(k); cache.set(k, r);
    for (const [wk, fn] of waiters.splice(0)) { if (wk === k) fn(r); else waiters.push([wk, fn]); }
    renderCoach();
  });
}
const waiters = [];

function afterChange() {
  selected = -1; legalTargets = []; reveal = false;
  save(); renderBoard(); renderCoach(); renderMoves();
  if (S.mode === 'demo' || S.mode === 'review' || S.mode === 'puzzle' || editing) return;
  const st = pos.status();
  // analyse the position (also gives feedback on the move just played)
  if (!st) ensureAnalysis();
  else if (S.moves.length) cache.set(key(), { score: st === 'checkmate' ? -E.MATE : 0, best: '', pv: [], over: st });
  if (S.mode === 'live' && st === 'checkmate') saveLiveGame(); // save and learn from a shared game as soon as it ends
  if (((S.mode === 'play' && (st || S.ended)) || (S.mode === 'online' && ON.game && ON.game.status === 'over')) && S.moves.length) startPostReview();
  if (S.mode === 'drill' && !S.ended && drillPromoted()) { S.ended = true; save(); renderCoach(); }
  if (!st && !S.ended && pos.side === computerSide()) {
    thinking = true; renderCoach();
    const g = gen, k = key();
    const play = () => {
      const lvl = S.mode === 'drill' ? DRILL_LEVEL : S.botStyle ? S.botStyle : LEVELS[Math.min(S.level, LEVELS.length - 1)];
      // never miss a quick checkmate, the way people finish games: Medium and Hard (and bots) always take mate in 1 to 3, Easy takes mate in 1 and half of its mates in 2
      { const a = cache.get(k), mi = a && a.best ? E.mateIn(a.score) : 0;
        const reach = S.mode === 'play' && !S.botStyle && S.level === 0 ? (Math.random() < 0.5 ? 2 : 1) : S.mode === 'play' && !S.botStyle && S.level === 1 ? 3 : 99;
        if (mi > 0 && mi <= reach) { setTimeout(() => { if (g === gen) apply(a.best); }, 350); return; } }
      if (S.mode === 'play' && !S.botStyle && S.level < 2) {
        // play like real people in the opening, using everyone's games
        const d = poolFor(pos, S.moves.length);
        if (d && d !== 'wait' && d.n >= 3 && Math.random() < 0.75) { const u = poolPick(d); if (u && pos.fromUci(u)) { setTimeout(() => { if (g === gen) apply(u); }, 450); return; } }
      }
      if (S.mode === 'play' && !S.botStyle && S.level >= 2) {
        // Hard: while the opening is still level, reuse moves that keep winning for players of this side
        const d = poolFor(pos, S.moves.length), a = cache.get(k);
        const good = d && d !== 'wait' ? d.moves.filter(m => m.c >= 3 && m.w / m.c >= 0.55 && pos.fromUci(m.u)).sort((x, y) => poolWeight(y) - poolWeight(x)) : [];
        if (good.length && a && a.best && (good[0].u === a.best || Math.abs(a.score) < 80) && Math.random() < 0.6) { const u = good[0].u; setTimeout(() => { if (g === gen) apply(u); }, 350); return; }
      }
      if (lvl.kind === 'search' && lvl.time >= 1000 && cache.has(k) && cache.get(k).best) { setTimeout(() => apply(cache.get(k).best), 350); return; }
      enqueue('play', { level: lvl }, r => { if (g !== gen) return; setTimeout(() => { if (g === gen) apply(r.best); }, 250); });
    };
    ensureAnalysis(k, () => { if (g === gen && key() === k) play(); });
  }
  function apply(u) { thinking = false; if (key() !== k0) return; const m = pos.fromUci(u); if (m) doMove(m); else renderCoach(); }
  const k0 = key();
}
function doMove(m) {
  if (S.mode === 'puzzle' && (PZ.solved || PZ.failed || PZ.locked)) return;
  if (S.mode === 'watch') return;
  clockMove(pos.side, S.moves.length);
  S.moves.push(pos.uci(m)); pos.make(m);
  if (S.mode === 'online' && ON.game) {
    const st = pos.status();
    const patch = { moves: S.moves.slice(), turn: pos.side ? 'b' : 'w', drawOffer: null };
    if (CLK.tc) Object.assign(patch, { clock: { w: CLK.w, b: CLK.b }, lastMoveAt: CLK.last });
    if (st) Object.assign(patch, { status: 'over', result: st === 'checkmate' ? (pos.side ? '1-0' : '0-1') : '1/2-1/2', reason: st });
    Object.assign(ON.game, patch);
    window.CCOnline?.update(ON.id, patch).catch(e => { onlineMsg('Couldn\u2019t send your move: ' + (e.code || e.message)); });
  }
  if (S.mode === 'puzzle') puzzleMoved();
  afterChange();
}
function onlineMsg(t) { ON.msg = t; renderCoach(); }
function openOnline(id, game, uid) {
  rvStop(); resetJobs(); editing = null; showEditor(false);
  ON.id = id; ON.game = game; ON.uid = uid; ON.msg = '';
  S.mode = 'online'; S.drill = null; S.demo = null; S.ended = false; postKey = ''; $('postgame').innerHTML = '';
  S.user = game.white === uid ? 0 : 1; S.flip = S.user === 1; S.start = game.start; S.moves = (game.moves || []).slice();
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true;
  clockFromGame(game);
  rebuild(); setTab('play'); afterChange();
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function clockFromGame(g) {
  if (!g.tc) { CLK.tc = null; return; }
  CLK.tc = g.tc; CLK.w = g.clock ? g.clock.w : g.tc.base; CLK.b = g.clock ? g.clock.b : g.tc.base; CLK.last = g.lastMoveAt || 0;
}
// a newer copy of the game arrived from the server
function onlineUpdate(id, game) {
  if (S.mode !== 'online' || id !== ON.id) return;
  const mine = S.moves.join(' '), theirs = (game.moves || []).join(' ');
  const wasOver = ON.game && ON.game.status === 'over';
  ON.game = game; clockFromGame(game);
  if (game.status === 'over' && !wasOver && theirs === mine) { afterChange(); return; }
  if (theirs !== mine) {
    if (theirs.startsWith(mine) && game.moves.length === S.moves.length + 1) {
      const m = pos.fromUci(game.moves[game.moves.length - 1]);
      if (!m) { onlineMsg('Your friend\u2019s move isn\u2019t legal here. Reload the game.'); return; }
      S.moves.push(game.moves[game.moves.length - 1]); pos.make(m);
    } else { S.moves = game.moves.slice(); rebuild(); }
    afterChange(); return;
  }
  renderCoach(); renderBoard();
}

// ================= board =================
const boardEl = $('board'), arrowsEl = $('arrows');
function sqToIdx(s) { const r = s >> 4, f = s & 7; return S.flip ? r * 8 + (7 - f) : (7 - r) * 8 + f; }
function idxToSq(i) { const row = (i / 8) | 0, col = i % 8; return S.flip ? row * 16 + (7 - col) : (7 - row) * 16 + col; }
function renderBoard() {
  const last = S.moves.length ? S.moves[S.moves.length - 1] : '';
  const lf = last ? E.sqFrom(last.slice(0, 2)) : -1, lt = last ? E.sqFrom(last.slice(2, 4)) : -1;
  const chk = !editing && pos.inCheck() ? pos.kings[pos.side] : -1;
  let html = '';
  for (let i = 0; i < 64; i++) {
    const s = idxToSq(i), r = s >> 4, f = s & 7, light = (r + f) & 1;
    let p;
    if (editing) { const ei = (7 - r) * 8 + f; p = editing.board[ei]; } else p = pos.b[s];
    const cls = ['sq', light ? 'l' : 'd'];
    if (!editing && (s === lf || s === lt)) cls.push('last');
    if (s === selected) cls.push('sel');
    if (s === chk) cls.push('chk');
    const tgt = legalTargets.find(m => E.mTo(m) === s);
    if (tgt) cls.push(pos.b[s] || (E.mFlag(tgt) & 2) ? 'cap' : 'mv');
    const row = (i / 8) | 0, col = i % 8;
    let coords = '';
    if (col === 0) coords += `<span class="rk">${r + 1}</span>`;
    if (row === 7) coords += `<span class="fl">${'abcdefgh'[f]}</span>`;
    html += `<div class="${cls.join(' ')}" data-sq="${s}">${coords}${p ? `<img alt="" draggable="false" src="${PIECES[PIECE_KEY(p)]}">` : ''}</div>`;
  }
  boardEl.innerHTML = html;
  boardEl.setAttribute('aria-label', 'Chess board, ' + (pos.side ? 'Black' : 'White') + ' to move');
  animateLast();
  drawArrows();
  renderEval();
}
// ---- move animation: pieces glide, captures burst ----
let animKey = null;
const fxLayer = (() => { const d = document.createElement('div'); d.id = 'fx'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); return d; })();
function animateLast() {
  const k = key(), prev = animKey; animKey = k;
  const n = S.moves.length;
  if (editing || prev === null || !n || prev !== key(n - 1)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const p = new E.Pos(S.start); for (const u of S.moves.slice(0, n - 1)) p.make(p.fromUci(u));
  const m = p.fromUci(S.moves[n - 1]); if (!m) return;
  const f = E.mFrom(m), t = E.mTo(m), fl = E.mFlag(m);
  const capSq = fl & 2 ? (p.side ? t + 16 : t - 16) : t;
  const captured = fl & 1 ? p.b[capSq] : 0;
  const moved = p.b[f];
  const glides = [[f, t, moved]];
  if ((moved & 7) === 6 && (fl & 4)) { const rs = { 6: [7, 5], 2: [0, 3], 118: [119, 117], 114: [112, 115] }[t]; if (rs) glides.push([rs[0], rs[1], p.b[rs[0]]]); }
  const dur = 240;
  if (captured) burst(capSq, captured, dur * 0.8);
  for (const [a, b, pc] of glides) glide(a, b, pc, dur);
}
function sqRect(s) { const el = boardEl.querySelector(`[data-sq="${s}"]`); return el ? el.getBoundingClientRect() : null; }
function glide(a, b, pc, dur) {
  const ra = sqRect(a), rb = sqRect(b), dest = boardEl.querySelector(`[data-sq="${b}"] img`);
  if (!ra || !rb || !dest) return;
  const img = document.createElement('img');
  img.src = dest.src; img.className = 'fxpiece';
  Object.assign(img.style, { left: rb.left + rb.width * 0.03 + 'px', top: rb.top + rb.height * 0.03 + 'px', width: rb.width * 0.94 + 'px', height: rb.height * 0.94 + 'px' });
  fxLayer.appendChild(img); dest.style.visibility = 'hidden';
  const dx = ra.left - rb.left, dy = ra.top - rb.top;
  const an = img.animate([
    { transform: `translate(${dx}px,${dy}px) scale(1)` },
    { transform: `translate(${dx * 0.5}px,${dy * 0.5}px) scale(1.12)`, offset: 0.5 },
    { transform: 'translate(0,0) scale(1)' }
  ], { duration: dur, easing: 'cubic-bezier(.3,.7,.3,1)' });
  an.onfinish = an.oncancel = () => { img.remove(); dest.style.visibility = ''; };
}
function burst(s, pc, delay = 0) {
  const r = sqRect(s); if (!r) return;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, w = r.width;
  const wrap = document.createElement('div'); wrap.className = 'fxburst';
  Object.assign(wrap.style, { left: cx + 'px', top: cy + 'px' });
  // the taken piece spins away
  const ghost = document.createElement('img'); ghost.src = PIECES[PIECE_KEY(pc)]; ghost.className = 'fxghost';
  Object.assign(ghost.style, { width: w * 0.9 + 'px', height: w * 0.9 + 'px', left: -w * 0.45 + 'px', top: -w * 0.45 + 'px' });
  wrap.appendChild(ghost);
  const dir = Math.random() < 0.5 ? -1 : 1;
  ghost.animate([
    { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1, filter: 'brightness(1)' },
    { transform: `translate(${dir * w * 0.25}px,${-w * 0.35}px) rotate(${dir * 25}deg) scale(1.15)`, opacity: 1, filter: 'brightness(1.8)', offset: 0.3 },
    { transform: `translate(${dir * w * 0.7}px,${w * 0.5}px) rotate(${dir * 140}deg) scale(0.3)`, opacity: 0, filter: 'brightness(1)' }
  ], { duration: 650, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' });
  // shockwave ring
  const ring = document.createElement('i'); ring.className = 'fxring';
  Object.assign(ring.style, { width: w + 'px', height: w + 'px', left: -w / 2 + 'px', top: -w / 2 + 'px' });
  wrap.appendChild(ring);
  ring.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(.2)', opacity: 0.9, offset: 0.01 }, { transform: 'scale(1.6)', opacity: 0 }], { duration: 480, delay, easing: 'ease-out', fill: 'both' });
  // sparks
  const colors = (pc >> 3) ? ['#ffd36b', '#ff8a3d', '#fff2c4'] : ['#ffd36b', '#ffffff', '#9cc7ff'];
  for (let i = 0; i < 14; i++) {
    const sp = document.createElement('i'); sp.className = 'fxspark';
    const size = w * (0.05 + Math.random() * 0.05);
    Object.assign(sp.style, { width: size + 'px', height: size + 'px', left: -size / 2 + 'px', top: -size / 2 + 'px', background: colors[i % colors.length] });
    wrap.appendChild(sp);
    const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.4, dist = w * (0.6 + Math.random() * 0.6);
    sp.animate([{ transform: 'translate(0,0) scale(0)', opacity: 0 }, { transform: 'translate(0,0) scale(1)', opacity: 1, offset: 0.01 }, { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist}px) scale(.2)`, opacity: 0 }],
      { duration: 500 + Math.random() * 250, delay, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
  }
  fxLayer.appendChild(wrap);
  // the capturing piece lands with a little thump
  const board = boardEl.closest('.boardwrap') || boardEl;
  board.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(2px,-1px)' }, { transform: 'translate(-2px,1px)' }, { transform: 'translate(0,0)' }], { duration: 180, delay });
  setTimeout(() => wrap.remove(), 900 + delay);
}
function arrow(fromSq, toSq, color, w = 0.16) {
  const c = s => { const i = sqToIdx(s); return [i % 8 + 0.5, ((i / 8) | 0) + 0.5]; };
  const [x1, y1] = c(fromSq), [x2, y2] = c(toSq);
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  const hx = x2 - ux * 0.32, hy = y2 - uy * 0.32;
  const px = -uy, py = ux, hw = 0.28;
  return `<g fill="${color}" stroke="${color}" opacity=".82"><line x1="${x1 + ux * 0.2}" y1="${y1 + uy * 0.2}" x2="${hx}" y2="${hy}" stroke-width="${w}" stroke-linecap="round"/><path d="M${x2 - ux * 0.08} ${y2 - uy * 0.08} L${hx + px * hw} ${hy + py * hw} L${hx - px * hw} ${hy - py * hw}Z" stroke="none"/></g>`;
}
function drawArrows() {
  let svg = '';
  const bb = $('bigbadge'); bb.hidden = true;
  if (S.mode === 'review' && RV.r) {
    const c = RV.byN.get(S.moves.length);
    if (c) {
      if (c.best && c.best !== c.uci && c.label !== 'Best') svg += arrow(E.sqFrom(c.best.slice(0, 2)), E.sqFrom(c.best.slice(2, 4)), '#4fd36b');
      const g = GRADE[c.label] || ['', c.label], i = sqToIdx(E.sqFrom(c.uci.slice(2, 4)));
      bb.className = `rp-badge big g-${g[1]}`; bb.textContent = g[0];
      const fr = bb.parentElement.getBoundingClientRect(), ar = arrowsEl.getBoundingClientRect(), q = ar.width / 8;
      bb.style.left = `${ar.left - fr.left + ((i % 8) + 1) * q}px`; bb.style.top = `${ar.top - fr.top + ((i / 8) | 0) * q}px`;
      bb.hidden = false; bb.style.animation = 'none'; void bb.offsetWidth; bb.style.animation = '';
    }
  }
  if (!editing && S.mode !== 'demo' && S.mode !== 'review') {
    const a = cache.get(key());
    if (a && a.best && showSuggestion()) svg += arrow(E.sqFrom(a.best.slice(0, 2)), E.sqFrom(a.best.slice(2, 4)), 'var(--hint)');
  }
  arrowsEl.innerHTML = svg;
}
function renderEval() {
  const a = S.mode === 'puzzle' ? null : cache.get(key());
  let txt = '', pct = 50;
  if (a && !editing) {
    const sw = pos.side ? -1 : 1; let sc = a.score * sw;
    const mi = E.mateIn(a.score);
    if (a.over === 'checkmate') { pct = pos.side ? 100 : 0; txt = pos.side ? '1-0' : '0-1'; }
    else if (a.over) { txt = '½'; }
    else if (mi) { pct = mi * sw > 0 ? 100 : 0; txt = 'M' + Math.abs(mi); }
    else { pct = 50 + 50 * Math.tanh(sc / 500); txt = (sc > 0 ? '+' : '') + (sc / 100).toFixed(1); }
  }
  $('evalbar').classList.toggle('hidden-eval', quietGame() || (S.mode === 'play' && !S.moves.length));
  $('evalfill').style.height = (S.flip ? 100 - pct : pct) + '%';
  $('evalbar').classList.toggle('flip', S.flip);
  $('evaltxt').textContent = txt;
}
boardEl.addEventListener('click', e => {
  const el = e.target.closest('.sq'); if (!el) return;
  const s = +el.dataset.sq;
  if (editing) { editSquare(s); return; }
  if (S.mode === 'demo' || S.mode === 'review' || S.mode === 'watch' || pendingPromo) return;
  if (pos.status()) return;
  if (thinking || pos.side === computerSide() || (S.mode === 'play' && S.ended)) return;
  if (S.mode === 'online' && (!ON.game || ON.game.status !== 'active' || pos.side !== S.user)) return;
  const mv = legalTargets.filter(m => E.mTo(m) === s);
  if (selected >= 0 && mv.length) {
    if (mv.length > 1) { askPromo(mv); return; }
    doMove(mv[0]); return;
  }
  const p = pos.b[s];
  if (p && (p >> 3) === pos.side) { selected = s; legalTargets = pos.legal().filter(m => E.mFrom(m) === s); }
  else { selected = -1; legalTargets = []; }
  renderBoard();
});
function askPromo(mv) {
  pendingPromo = mv;
  const c = pos.side ? 'b' : 'w';
  $('promo').innerHTML = '<p>Promote to</p>' + [5, 4, 3, 2].map(t => `<button type="button" data-t="${t}" aria-label="${NAMES[t]}"><img alt="" src="${PIECES[c + ' PNBRQK'[t]]}"></button>`).join('');
  $('promo').hidden = false;
}
$('promo').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const m = pendingPromo.find(m => E.mPromo(m) === +b.dataset.t);
  pendingPromo = null; $('promo').hidden = true; if (m) doMove(m);
});

// ================= coach panel =================
function showSuggestion() {
  if (S.mode === 'demo' || S.mode === 'review' || S.mode === 'online') return false;
  if (S.mode === 'play') return false;
  if (pos.side === computerSide()) return false;
  if (S.mode === 'live') return true;
  // a position read from a screenshot: you asked for the best move, so show it
  if (S.mode === 'free' && S.fromShot && S.moves.length === 0) return true;
  return S.hints || reveal;
}
function cp(score) { const mi = E.mateIn(score); if (mi) return mi > 0 ? 10000 - mi * 10 : -10000 - mi * 10; return Math.max(-3000, Math.min(3000, score)); }
function sanLine(start, moves, pv, max = 8) {
  const p = new E.Pos(start); for (const u of moves) p.make(p.fromUci(u));
  const out = [];
  for (const u of pv.slice(0, max)) { const m = p.fromUci(u); if (!m) break; const num = p.side === 0 ? p.full + '. ' : (out.length === 0 ? p.full + '... ' : ''); out.push(num + p.san(m)); p.make(m); }
  return out.join(' ');
}
function evalWords(score, side) {
  const mi = E.mateIn(score);
  const who = side ? 'Black' : 'White', other = side ? 'White' : 'Black';
  if (mi > 0) return `${who} has a forced checkmate in ${mi}.`;
  if (mi < 0) return `${other} has a forced checkmate in ${-mi}. Defend carefully.`;
  const a = Math.abs(score), w = score > 0 ? who : other;
  if (a < 40) return 'The position is about equal.';
  if (a < 120) return `${w} is slightly better.`;
  if (a < 300) return `${w} is clearly better.`;
  return `${w} is winning.`;
}
function feedbackFor(n) {
  // feedback on move number n (1-based) using analyses before and after
  if (n < 1) return null;
  const before = cache.get(key(n - 1)), after = cache.get(key(n));
  if (!before || !after) return null;
  const p = new E.Pos(S.start); for (const u of S.moves.slice(0, n - 1)) p.make(p.fromUci(u));
  const u = S.moves[n - 1], m = p.fromUci(u); if (!m) return null;
  const san = p.san(m), bestM = p.fromUci(before.best);
  const bestSan = bestM ? p.san(bestM) : '';
  const played = after.over === 'checkmate' ? E.MATE : -after.score;
  const loss = cp(before.score) - cp(played);
  const bm = E.mateIn(before.score), pm = E.mateIn(played);
  let label, tone, text = '';
  if (after.over === 'checkmate') { label = 'Checkmate!'; tone = 'great'; text = 'Game over. Beautiful finish.'; }
  else if (u === before.best || loss <= 15) { label = bm > 0 ? 'Best: keeps the mating attack' : 'Best move'; tone = 'great'; text = bm > 0 && pm > 0 ? `Checkmate in ${pm} is still on the board.` : 'Exactly what the coach would play.'; }
  else if (bm > 0 && pm <= 0) { label = 'Missed checkmate'; tone = 'bad'; text = `${bestSan} would have forced mate in ${bm}.`; }
  else if (loss <= 50) { label = 'Good move'; tone = 'good'; text = `Also strong was ${bestSan}.`; }
  else if (loss <= 120) { label = 'Inaccuracy'; tone = 'meh'; text = `${bestSan} was better.`; }
  else if (loss <= 300) { label = 'Mistake'; tone = 'bad'; text = `${bestSan} was better.`; }
  else { label = 'Blunder'; tone = 'bad'; text = `${bestSan} was much better.`; }
  let why = [];
  if (tone !== 'great' && bestM) why = E.explain(p, bestM);
  let reply = '';
  if ((tone === 'bad') && after.best) {
    const q = new E.Pos(S.start); for (const x of S.moves.slice(0, n)) q.make(q.fromUci(x));
    const rm = q.fromUci(after.best);
    if (rm) { const rs = q.san(rm); const rw = E.explain(q, rm)[0]; reply = `Now the opponent can answer ${rs}: ${rw.charAt(0).toLowerCase() + rw.slice(1)}`; }
  }
  return { san, label, tone, text, why, reply, side: p.side };
}
function renderCoach() { renderCoachInner(); }
function renderCoachInner() {
  $('undo').disabled = $('new').disabled = S.mode === 'online'; if (S.mode === 'puzzle' || S.mode === 'watch') $('undo').disabled = true;
  const out = [];
  const st = pos.status();
  const a = cache.get(key());
  const sideName = pos.side ? 'Black' : 'White';
  // status
  let status = '';
  if (editing) status = 'Fix any wrong squares, then analyse.';
  else if (S.mode === 'demo') status = '';
  else if (S.mode === 'review') status = 'Replaying your game';
  else if (S.mode === 'watch') status = WT.game && WT.game.status === 'over' ? 'Game over.' : `Watching: ${sideName} to move.`;
  else if (S.mode === 'puzzle') status = PZ.solved ? 'Solved!' : PZ.failed ? 'Puzzle over.' : `Find the best move for ${sideName}.`;
  else if (S.mode === 'online') status = !ON.game ? '' : ON.game.status === 'invited' ? 'Waiting for your friend to accept\u2026' : ON.game.status === 'over' ? onlineResultText() : pos.side === S.user ? `Your move (${sideName}).` : `${esc(oppName())} is thinking\u2026`;
  else if (st === 'checkmate') status = `Checkmate. ${pos.side ? 'White' : 'Black'} wins.`;
  else if (st === 'stalemate') status = 'Stalemate: the side to move has no legal move but isn\u2019t in check. It\u2019s a draw.';
  else if (st) status = 'Draw (' + ({ insufficient: 'not enough material to mate', fifty: '50-move rule', repetition: 'threefold repetition' }[st]) + ').';
  else if (S.mode === 'play' && S.ended) status = S.timeout != null ? (S.timeout === S.user ? 'Game over. You ran out of time.' : 'You win: the computer ran out of time.') : 'Game over. You stopped the game.';
  else if (thinking || pos.side === computerSide()) status = 'The computer is thinking\u2026';
  else if (S.mode === 'free') status = `${sideName} to move.`;
  else if (S.mode === 'live') status = pos.side === S.user ? `Your move (${sideName}).` : `${sideName} to move. If it\u2019s really your turn, tap \u201cSwitch whose turn it is\u201d.`;
  else status = `Your move (${sideName}).`;
  $('status').textContent = status;

  if (S.mode === 'demo') { renderDemo(); return; }
  $('rvbar').hidden = S.mode !== 'review';
  document.body.classList.toggle('reviewing', S.mode === 'review');
  if (S.mode === 'review') { renderRV(); return; }
  if (S.mode === 'online') { renderOnline(); return; }
  if (S.mode === 'puzzle') { renderPuzzle(); drawArrows(); renderEval(); return; }
  if (S.mode === 'watch') { renderWatch(); drawArrows(); renderEval(); return; }
  if (editing) { $('coach').innerHTML = ''; return; }

  $('hintsrow').hidden = S.mode !== 'free';
  if (S.mode === 'play') {
    if (S.botStyle) out.push(`<section class="card drillinfo"><span class="lbl">\u{1F916} Practice bot</span><h3>Playing like ${esc(S.botStyle.name)}</h3><p class="muted">Learned from your ${S.botStyle.games} game${S.botStyle.games === 1 ? '' : 's'} together: ${esc(botAbout(S.botStyle))}. It replays their favourite opening moves.</p></section>`);
    if (S.retry) out.push(`<section class="card drillinfo"><span class="lbl">\u21BA Retry the moment</span><h3>Move ${S.retry.move}: last time you played ${esc(S.retry.san)}</h3><p class="muted">That was ${S.retry.label === 'Missed mate' ? 'a missed mate' : 'a ' + esc(S.retry.label.toLowerCase())}. Find something better, then play the game out against the computer.</p></section>`);
    if (quietGame()) out.push(`<section class="card"><p>No hints while you play. Play your own moves; when the game ends, the coach goes through it with you and shows what to learn.</p>${S.moves.length ? '<div class="row endrow"><button type="button" id="endgame">End game and review</button></div>' : ''}</section>`);
    $('coach').innerHTML = out.join('');
    drawArrows(); renderEval(); return;
  }

  // feedback on last human move
  const n = S.moves.length;
  let fbN = 0;
  if (S.mode === 'free') fbN = n;
  else if (S.mode === 'live') { for (let i = n; i >= 1; i--) { const p = new E.Pos(S.start); for (const u of S.moves.slice(0, i - 1)) p.make(p.fromUci(u)); if (p.side === S.user) { fbN = i; break; } } }
  else for (let i = n; i >= 1; i--) { const p = new E.Pos(S.start); for (const u of S.moves.slice(0, i - 1)) p.make(p.fromUci(u)); if (p.side === S.user) { fbN = i; break; } }
  const fb = feedbackFor(fbN);
  if (fb) {
    out.push(`<section class="card fb ${fb.tone}"><h3>${esc(fb.san)}: ${esc(fb.label)}</h3><p>${esc(fb.text)}</p>${fb.why.length ? `<ul>${fb.why.slice(0, 3).map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}${fb.reply ? `<p class="warn">${esc(fb.reply)}</p>` : ''}</section>`);
  } else if (fbN && pending.size) out.push('<section class="card fb"><p class="muted">Checking your last move\u2026</p></section>');

  if (!st && pos.side !== computerSide()) {
    // dangers
    const dang = E.dangers(pos, pos.side);
    if (a && a.threat && a.threat.best) {
      const tm = E.mateIn(a.threat.score);
      if (tm > 0) {
        const q = new E.Pos(S.start); for (const u of S.moves) q.make(q.fromUci(u)); q.makeNull(); const m = q.fromUci(a.threat.best); const s = m ? q.san(m) : '';
        dang.unshift(`Watch out: your opponent threatens checkmate${s ? ' starting with ' + s : ''}.`);
      }
    }
    if (pos.inCheck()) dang.unshift('You are in check: move the king, block, or capture the checking piece.');
    if (dang.length) out.push(`<section class="card danger"><h3>Watch out</h3><ul>${dang.slice(0, 3).map(d => `<li>${esc(d)}</li>`).join('')}</ul></section>`);

    if (!a) out.push('<section class="card sug"><p class="muted">The coach is calculating the best move\u2026</p></section>');
    else if (a.best) {
      const m = pos.fromUci(a.best);
      if (!showSuggestion()) out.push(`<section class="card sug"><p>${esc(evalWords(a.score, pos.side))}</p><button type="button" id="reveal" class="primary">Show the coach\u2019s move</button></section>`);
      else if (m) {
        const why = E.explain(pos, m, { pv: a.pv }), mi = E.mateIn(a.score);
        const line = sanLine(S.start, S.moves, a.pv, 9);
        out.push(`<section class="card sug"><div class="sugtop"><span class="lbl">Coach suggests</span>${mi > 0 ? `<span class="badge">Mate in ${mi}</span>` : ''}</div><p class="bigmove">${esc(pos.san(m))}</p><ul>${why.map(w => `<li>${esc(w)}</li>`).join('')}</ul><p class="muted">${esc(evalWords(a.score, pos.side))}</p>${line ? `<p class="line"><span>Plan</span> ${esc(line)}</p>` : ''}<div class="row"><button type="button" id="playbest">Play ${esc(pos.san(m))}</button><button type="button" id="think">Think it through</button></div></section>`);
        out.push(thinkHtml());
      }
    }
    const opp = S.mode === 'live' && pos.side !== S.user;
    if (showSuggestion() || opp) { const d = poolFor(pos, S.moves.length); if (d && d !== 'wait' && d.n) out.push(poolHtml(pos, d, opp)); }
  }
  if ((st || S.ended) && S.mode === 'drill') {
    const won = (st === 'checkmate' && pos.side !== S.user) || (S.ended && drillPromoted());
    if (won) { try { const d = JSON.parse(localStorage.getItem('cc-drills') || '{}'); if (!d[S.drill]) { d[S.drill] = Date.now(); localStorage.setItem('cc-drills', JSON.stringify(d)); window.CCAccount?.changed?.(); setTimeout(() => window.CCBadgeCheck?.(), 300); } } catch (e) {} }
    out.push(`<section class="card ${won ? 'fb great' : 'fb meh'}"><h3>${won ? 'You did it!' : 'Not quite'}</h3><p>${won ? 'That\u2019s the pattern. Try the next one, or play it again from the start.' : 'The coach escaped. Reset and try again; turn on the suggestion if you get stuck.'}</p><button type="button" id="retry">Try again</button></section>`);
  }
  if (S.mode === 'drill' && S.drill) {
    const d = PATTERNS.find(p => p.id === S.drill) || ENDINGS.find(p => p.id === S.drill);
    if (d) out.unshift(`<section class="card drillinfo"><h3>${esc(d.name)}</h3><p>${esc(d.how)}</p>${d.tip ? `<p class="muted">Hint: ${esc(d.tip)}</p>` : ''}</section>`);
  }
  $('coach').innerHTML = out.join('');
  drawArrows(); renderEval();
}
const thinkCache = new Map(); let thinkPending = '';
function thinkHtml() {
  const k = key();
  if (thinkPending === k) return '<section class="card think"><p class="muted">Thinking through every candidate move\u2026</p></section>';
  const t = thinkCache.get(k); if (!t) return '';
  const a = cache.get(k); const side = pos.side;
  const sanOf = (p0, u) => { const m = p0.fromUci(u); return m ? p0.san(m) : u; };
  const after = (u) => { const q = new E.Pos(S.start); for (const x of S.moves) q.make(q.fromUci(x)); q.make(q.fromUci(u)); return q; };
  // 1. opponent
  let opp = '';
  if (a && a.threat && a.threat.best) {
    const q = new E.Pos(S.start); for (const x of S.moves) q.make(q.fromUci(x)); q.makeNull(); const tm = q.fromUci(a.threat.best);
    if (tm) { const tsan = q.san(tm), mi = E.mateIn(a.threat.score); opp = mi > 0 ? `They threaten checkmate, starting with ${tsan}. Deal with that first.` : cp(a.threat.score) >= 200 ? `They threaten ${tsan}, winning material. Defend or counter-attack.` : `Nothing urgent. If you passed, their best idea would be ${tsan}.`; }
  }
  if (!opp && S.moves.length) { const q = new E.Pos(S.start); for (const x of S.moves.slice(0, -1)) q.make(q.fromUci(x)); const lm = q.fromUci(S.moves[S.moves.length - 1]); if (lm) opp = `Their last move ${q.san(lm)}: ${E.explain(q, lm, { threats: false })[0]}`; }
  // 2. forcing moves
  const bestScore = t.cands[0] ? cp(t.cands[0].score) : 0;
  const forcing = t.forcing.slice().sort((x, y) => y.score - x.score).slice(0, 8).map(f => {
    const san = sanOf(pos, f.u), d = bestScore - cp(f.score);
    let verdict, cls;
    if (d <= 30) { verdict = 'strong'; cls = 'good'; } else if (d <= 150) { verdict = 'playable'; cls = 'meh'; }
    else { cls = 'bad'; const q = after(f.u); verdict = f.reply ? `bad: ${sanOf(q, f.reply)} refutes it` : 'bad'; }
    return `<li><b>${esc(san)}</b> <span class="v-${cls}">${esc(verdict)}</span></li>`;
  });
  // 3. candidates
  const cands = t.cands.map((c, i) => {
    const m = pos.fromUci(c.best); if (!m) return '';
    const why = E.explain(pos, m, { pv: c.pv, threats: i === 0 }).slice(0, 2).join(' ');
    return `<li><b>${esc(pos.san(m))}</b> <span class="muted">${esc(evalWords(c.score, side))}</span><br>${esc(why)}<br><span class="small">Line: ${esc(sanLine(S.start, S.moves, c.pv, 6))}</span></li>`;
  });
  // 4. decision
  let decide = '';
  if (t.cands.length >= 2) {
    const m0 = pos.fromUci(t.cands[0].best), m1 = pos.fromUci(t.cands[1].best);
    const d = cp(t.cands[0].score) - cp(t.cands[1].score);
    const mm = E.mateIn(t.cands[0].score);
    decide = mm > 0 ? `${pos.san(m0)} forces checkmate in ${mm}. Always look for a forced mate before anything else.` : d >= 100 ? `${pos.san(m0)} is clearly best, about ${(d / 100).toFixed(1)} points better than ${pos.san(m1)}. Before you play it, blunder-check: after it, can they take something or check you?` : `${pos.san(m0)} and ${pos.san(m1)} are close. Pick the one whose plan you understand, then blunder-check it.`;
  } else if (t.cands.length) decide = `Only one move makes sense here: ${pos.san(pos.fromUci(t.cands[0].best))}.`;
  return `<section class="card think"><h3>How a strong player thinks here</h3><ol class="tsteps">
    <li><strong>What does my opponent want?</strong><br>${esc(opp || 'No threats yet.')}</li>
    <li><strong>My forcing moves: checks, captures, threats</strong>${forcing.length ? `<ul class="forcing">${forcing.join('')}</ul>` : '<br>None right now, so look for a plan: improve your worst piece, or target a weakness.'}</li>
    <li><strong>Candidate moves</strong><ol class="cands">${cands.join('')}</ol></li>
    <li><strong>Decision</strong><br>${esc(decide)}</li></ol></section>`;
}
function startThink() {
  const k = key(); if (thinkCache.has(k) || thinkPending === k) return;
  thinkPending = k; renderCoach(); const g = gen;
  enqueue('think', { time: 2200 }, r => { if (g !== gen) { thinkPending = ''; return; } thinkPending = ''; thinkCache.set(k, r); if (key() === k) renderCoach(); });
}
$('coach').addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'think') { startThink(); return; }
  if (id === 'reveal') { reveal = true; renderCoach(); }
  else if (id === 'playbest') { const a = cache.get(key()); const m = a && pos.fromUci(a.best); if (m && !thinking) doMove(m); }
  else if (id === 'retry') startDrill(S.drill);
  else if (id === 'endgame') { if (S.moves.length) { S.ended = true; resetJobs(); afterChange(); } }
});
function renderMoves() {
  const p = new E.Pos(S.start); const parts = [];
  S.moves.forEach((u, i) => { const m = p.fromUci(u); if (!m) return; const num = p.side === 0 ? `<b>${p.full}.</b>` : (i === 0 ? `<b>${p.full}\u2026</b>` : ''); parts.push(`${num}<span class="${i === S.moves.length - 1 ? 'cur' : ''}">${esc(p.san(m))}</span>`); p.make(m); });
  $('moves').innerHTML = parts.join(' ') || '<span class="muted">No moves yet.</span>';
  $('moves').scrollTop = 1e6;
}

// ================= controls =================
function newGame(start = E.START) {
  rvStop(); ON.id = null; ON.game = null; S.timeout = null;
  clockReset(S.mode === 'play' ? tcGet('play') : null);
  resetJobs(); editing = null; S.fromShot = false; S.ended = false; S.retry = null; postKey = ''; $('postgame').innerHTML = ''; S.start = start; S.moves = []; S.demo = null; rebuild();
  if (S.mode === 'play') S.flip = S.user === 1;
  showEditor(false); afterChange();
}
$('undo').addEventListener('click', () => {
  if (S.mode === 'online' || S.mode === 'puzzle') return; // no take-backs against friends
  if (S.mode === 'demo') { demoGo(S.demoStep - 1); return; }
  if (!S.moves.length) return;
  resetJobs();
  let n = 1;
  if (S.mode === 'play' || S.mode === 'drill') {
    // go back to the last position where it was your turn
    const p = new E.Pos(S.start); const sides = []; for (const u of S.moves) { sides.push(p.side); p.make(p.fromUci(u)); }
    n = 0; for (let i = S.moves.length - 1; i >= 0; i--) { n++; if (sides[i] === S.user) break; }
  }
  S.moves.splice(-n); S.ended = false; postKey = ''; $('postgame').innerHTML = ''; rebuild(); afterChange();
});
$('flip').addEventListener('click', () => { S.flip = !S.flip; save(); renderBoard(); });
$('new').addEventListener('click', () => {
  if (S.mode === 'online') return;
  if (S.mode === 'drill' && S.drill) startDrill(S.drill);
  else if (S.mode === 'puzzle') { if (PZ.kind === 'daily') { setTab('mates'); return; } startPuzzle(PZ.kind, PZ.list, PZ.i); }
  else if (S.mode === 'demo') demoGo(0);
  else newGame(S.mode === 'free' && S.start !== E.START ? S.start : E.START);
});
function setMode(mode) {
  S.mode = mode; S.drill = null; S.botStyle = null;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  $('playopts').hidden = mode !== 'play';
  newGame();
}
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { setTab('play'); setMode(b.dataset.mode); }));
document.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => {
  S.user = +b.dataset.color;
  document.querySelectorAll('[data-color]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  newGame();
}));
$('level').addEventListener('change', e => { S.level = +e.target.value; S.botStyle = null; save(); renderCoach(); });
$('hints').addEventListener('change', e => { S.hints = e.target.checked; save(); renderCoach(); renderBoard(); });

// tabs
function setTab(t) {
  S.tab = t;
  document.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.tab === t; b.setAttribute('aria-selected', String(on)); $('p-' + b.dataset.tab).hidden = !on; });
  save();
}
document.querySelectorAll('[role=tab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));

// ================= drills & demos =================
// endgame goal: you just made a queen and the coach can't take it at once
function drillPromoted() {
  const d = ENDINGS.find(p => p.id === S.drill); if (!d || d.goal !== 'promote') return false;
  const u = S.moves[S.moves.length - 1]; if (!u || u.length < 5 || pos.side === S.user) return false;
  if (pos.status() === 'stalemate') return false;
  const to = u.slice(2, 4); return !pos.legal().some(m => pos.uci(m).slice(2, 4) === to);
}
function startDrill(id) {
  const d = PATTERNS.find(p => p.id === id) || ENDINGS.find(p => p.id === id); if (!d) return;
  resetJobs(); editing = null; showEditor(false);
  S.mode = 'drill'; S.drill = id; S.demo = null; S.ended = false; S.start = d.fen; S.moves = []; rebuild();
  S.user = pos.side; S.flip = pos.side === 1;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true;
  setTab('play'); afterChange();
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function startDemo(id) {
  resetJobs(); editing = null; showEditor(false);
  const dm = getDemo(id); if (!dm) return;
  S.mode = 'demo'; S.demo = id; S.drill = null; S.start = dm.start; S.flip = new E.Pos(dm.start).side === 1;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true;
  setTab('play'); demoGo(0);
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function getDemo(id) {
  const t = TRAPS.find(x => x.id === id); if (t) return { name: t.name, start: E.START, moves: t.moves, notes: t.notes };
  const pt = PATTERNS.find(x => x.id === id.replace(/^p:/, ''));
  if (pt && pt.line) {
    const sans = pt.line.split(' '), notes = []; let k = 0;
    for (let i = 0; i < sans.length; i++) notes.push(i % 2 === 0 ? `Step ${k + 1}: ${pt.steps[k++] || ''}` : `Their reply: ${sans[i]}. ${i === 1 && sans.length > 2 ? 'It was forced or their best defence.' : ''}`);
    return { name: pt.name, start: pt.fen, moves: pt.line, notes };
  }
  return null;
}
function demoGo(step) {
  const t = getDemo(S.demo); if (!t) return;
  const sans = t.moves.split(' ');
  step = Math.max(0, Math.min(sans.length, step)); S.demoStep = step;
  S.start = t.start;
  const p = new E.Pos(t.start); const ms = [];
  for (const s of sans.slice(0, step)) { const m = p.legal().find(m => p.san(m) === s); if (!m) break; ms.push(p.uci(m)); p.make(m); }
  S.moves = ms; rebuild(); save(); renderBoard(); renderMoves(); renderCoach();
}
function renderDemo() {
  const t = getDemo(S.demo); if (!t) return;
  const sans = t.moves.split(' '), i = S.demoStep;
  const note = i === 0 ? 'Tap Next to play through it one move at a time.' : t.notes[i - 1];
  $('status').textContent = t.name;
  $('coach').innerHTML = `<section class="card demo"><p class="lbl">Move ${i} of ${sans.length}${i ? ': ' + esc(sans[i - 1]) : ''}</p><p class="note">${esc(note)}</p><div class="row"><button type="button" id="dprev" ${i === 0 ? 'disabled' : ''}>Back</button><button type="button" id="dnext" class="primary" ${i === sans.length ? 'disabled' : ''}>Next</button></div>${i === sans.length ? (S.demo.startsWith('p:') ? `<button type="button" data-drill="${esc(S.demo.slice(2))}">Now try it yourself</button>` : '<p class="muted">Now try the checkmate patterns to practise finishing games like this.</p>') : ''}</section>`;
}
$('coach').addEventListener('click', e => { if (e.target.id === 'dprev') demoGo(S.demoStep - 1); if (e.target.id === 'dnext') demoGo(S.demoStep + 1); });
function renderLibrary() {
  renderPuzzleLists();
  const groups = [[1, '1-step mates', 'One move and it\u2019s over. Spot these instantly.'], [2, '2-step mates', 'A check or sacrifice first, then the mate. Most need a surprising first move.'], [3, '3-step and longer mates', 'Build a net: quiet moves and checks that leave the king nowhere to go.']];
  $('patterns').innerHTML = groups.map(([n, title, sub]) => {
    const list = PATTERNS.filter(p => n === 3 ? p.n >= 3 : p.n === n);
    return `<h3 class="grp">${title}</h3><p class="muted small">${sub}</p>` + list.map(p => `<article class="pat"><div class="mini">${miniBoard(p.fen)}</div><div><h3>${esc(p.name)}</h3><p>${esc(p.how)}</p>
      <details><summary>Show the ${p.n} step${p.n > 1 ? 's' : ''}</summary><ol class="steps">${(p.steps || []).map((s, i) => { const mv = (p.line || '').split(' ')[i * 2]; const rep = (p.line || '').split(' ')[i * 2 + 1]; return `<li><strong>${esc(mv || '')}</strong> ${esc(s)}${rep ? ` <span class="muted">They answer ${esc(rep)}.</span>` : ''}</li>`; }).join('')}</ol></details>
      <div class="row"><button type="button" data-drill="${p.id}">Try it (mate in ${p.n})</button><button type="button" data-demo="p:${p.id}">Watch the steps</button></div></div></article>`).join('');
  }).join('');
  let doneE = {}; try { doneE = JSON.parse(localStorage.getItem('cc-drills') || '{}'); } catch (e) {}
  $('endings').innerHTML = `<p class="small muted">${ENDINGS.filter(p => doneE[p.id]).length} of ${ENDINGS.length} endings won</p>` + ENDINGS.map(p => `<article class="pat"><div class="mini">${miniBoard(p.fen)}</div><div><h3>${doneE[p.id] ? '\u2705 ' : ''}${esc(p.name)}</h3><p>${esc(p.how)}</p><button type="button" data-drill="${p.id}">Practise against the coach</button></div></article>`).join('');
  $('traps').innerHTML = TRAPS.map(t => `<article class="trap"><h3>${esc(t.name)}</h3><p class="muted">${esc(t.moves.split(' ').length)} moves</p><button type="button" data-demo="${t.id}">Watch it step by step</button></article>`).join('');
}
function miniBoard(fen) {
  const p = new E.Pos(fen); const flip = p.side === 1; let h = '';
  for (let i = 0; i < 64; i++) { const row = (i / 8) | 0, col = i % 8; const s = flip ? row * 16 + (7 - col) : (7 - row) * 16 + col; const pc = p.b[s]; h += `<i class="${((s >> 4) + (s & 7)) & 1 ? 'l' : 'd'}">${pc ? `<img alt="" src="${PIECES[PIECE_KEY(pc)]}">` : ''}</i>`; }
  return h;
}
document.addEventListener('click', e => {
  const d = e.target.closest('[data-drill]'); if (d) startDrill(d.dataset.drill);
  const t = e.target.closest('[data-demo]'); if (t) startDemo(t.dataset.demo);
});

// ================= screenshot reading =================
let shot = null, shotBox = null;
const prev = $('shotprev');
async function loadImage(file) {
  if (!file || !/^image\//.test(file.type)) { shotMsg('That file isn\u2019t an image. Use a PNG or JPG screenshot.', true); return; }
  shotMsg('Reading the screenshot\u2026');
  try {
    const bmp = await createImageBitmap(file);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
    return c;
  } catch (e) {
    return await new Promise((res, rej) => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); res(c); }; img.onerror = rej; img.src = URL.createObjectURL(file); });
  }
}
function shotMsg(t, bad) { const el = $('shotmsg'); el.textContent = t; el.classList.toggle('bad', !!bad); }
function drawPreview() {
  if (!shot) { prev.hidden = true; return; }
  prev.hidden = false;
  const maxW = Math.min(prev.parentElement.clientWidth || 360, 560), sc = Math.min(1, maxW / shot.width);
  prev.width = Math.round(shot.width * sc); prev.height = Math.round(shot.height * sc);
  const x = prev.getContext('2d'); x.drawImage(shot, 0, 0, prev.width, prev.height);
  if (shotBox) { x.strokeStyle = '#3d8bff'; x.lineWidth = 3; x.strokeRect(shotBox.x * sc, shotBox.y * sc, shotBox.size * sc, shotBox.size * sc); }
  prev.dataset.sc = sc;
}
async function handleShot(file, mode) {
  const c = await loadImage(file); if (!c) return;
  shot = c; await new Promise(r => setTimeout(r, 20));
  const box = V.detect(c);
  if (!box) { shotBox = null; drawPreview(); shotMsg('I couldn\u2019t find a chessboard in that image. Drag a square over the board in the preview, or crop the screenshot closer to the board.', true); return; }
  shotBox = box; drawPreview();
  if (mode === 'teach') teach(); else readShot();
}
function teach() {
  const r = V.calibrate(shot, shotBox);
  if (!r.ok) { shotMsg(r.msg, true); return; }
  LV.calibrate(shot, shotBox);
  try { localStorage.setItem('cc-cal', JSON.stringify(LV.exportCal())); localStorage.setItem('cc-cal2', JSON.stringify(V.exportCal())); } catch (e) {}
  window.CCAccount?.changed();
  shotMsg('Learned your board style. Now upload a screenshot of your game.');
  renderCal();
}
function renderCal() { $('calstate').textContent = V.isCalibrated() ? 'Board style learned. Readings use your site\u2019s pieces.' : 'Not taught yet: it uses common piece styles.'; $('calclear').hidden = !V.isCalibrated(); }
$('calclear').addEventListener('click', () => { V.importCal(null); LV.importCal(null); try { localStorage.removeItem('cc-cal'); localStorage.removeItem('cc-cal2'); } catch (e) {} renderCal(); });
function readShot() {
  const r = V.read(shot, shotBox);
  if (r.learned) LV.calibrate(shot, shotBox);
  let board = r.board.map(p => p ? (p.color === 'w' ? 0 : 8) | ' PNBRQK'.indexOf(p.type) : 0);
  if (r.flipped) board = board.reverse();
  editing = { board, palette: 0 };
  // guess who is playing: the side at the bottom of the screenshot
  S.flip = r.flipped; S.user = r.flipped ? 1 : 0;
  editState.turn = isStartBoard(board) ? 0 : S.user;
  showEditor(true);
  shotMsg(r.plausible ? `Found the board and ${r.pieces} pieces. Check it matches your screen, tap any square to fix it, then tap Analyse.` : `That reading can\u2019t be right (${r.pieces} pieces). Drag a square over just the board in the preview, or crop the screenshot closer to the board.`, !r.plausible);
  resetJobs(); renderBoard(); renderCoach();
  setTab('shot');
}
const editState = { turn: 0, palette: 'wK' };
function showEditor(on) {
  $('editor').hidden = !on;
  document.body.classList.toggle('editing', on);
  if (on) renderPalette();
}
function renderPalette() {
  const keys = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP', 'x'];
  $('palette').innerHTML = keys.map(k => `<button type="button" data-pal="${k}" aria-pressed="${editState.palette === k}" aria-label="${k === 'x' ? 'Empty square' : (k[0] === 'w' ? 'White ' : 'Black ') + NAMES[' PNBRQK'.indexOf(k[1])]}">${k === 'x' ? '<span>Clear</span>' : `<img alt="" src="${PIECES[k[0] + ' ' + k[1]] || PIECES[k[0] + ' ' + k[1]]}">`}</button>`).join('');
  document.querySelectorAll('[data-turn]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.turn === editState.turn)));
}
$('palette').addEventListener('click', e => { const b = e.target.closest('[data-pal]'); if (!b) return; editState.palette = b.dataset.pal; renderPalette(); });
document.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => { editState.turn = +b.dataset.turn; renderPalette(); }));
function editSquare(s) {
  const i = (7 - (s >> 4)) * 8 + (s & 7), k = editState.palette;
  const v = k === 'x' ? 0 : (k[0] === 'w' ? 0 : 8) | ' PNBRQK'.indexOf(k[1]);
  editing.board[i] = editing.board[i] === v ? 0 : v;
  renderBoard();
}
$('edflip').addEventListener('click', () => { editing.board.reverse(); renderBoard(); });
$('edcancel').addEventListener('click', () => { editing = null; showEditor(false); rebuild(); afterChange(); });
$('edclear').addEventListener('click', () => { editing.board.fill(0); renderBoard(); });
$('edstart').addEventListener('click', () => { const p = new E.Pos(); editing.board = []; for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) editing.board.push(p.b[r * 16 + f]); renderBoard(); });
$('edgo').addEventListener('click', () => {
  const b = editing.board; let fen = '';
  for (let r = 0; r < 8; r++) { let e = 0; for (let f = 0; f < 8; f++) { const p = b[r * 8 + f]; if (!p) { e++; continue; } if (e) { fen += e; e = 0; } const l = ' PNBRQK'[p & 7]; fen += p & 8 ? l.toLowerCase() : l; } if (e) fen += e; if (r < 7) fen += '/'; }
  const has = (i, p) => b[i] === p;
  let cr = (has(60, 6) && has(63, 4) ? 'K' : '') + (has(60, 6) && has(56, 4) ? 'Q' : '') + (has(4, 14) && has(7, 12) ? 'k' : '') + (has(4, 14) && has(0, 12) ? 'q' : '');
  fen += ` ${editState.turn ? 'b' : 'w'} ${cr || '-'} - 0 1`;
  let p;
  try { p = new E.Pos(fen); } catch (e) { shotMsg('Each side needs exactly one king. Fix the board and try again.', true); return; }
  const kings = b.filter(x => x === 6).length + b.filter(x => x === 14).length;
  if (kings !== 2) { shotMsg('Each side needs exactly one king. Fix the board and try again.', true); return; }
  if (p.inCheck(p.side ^ 1)) { shotMsg(`That can\u2019t be right: ${editState.turn ? 'White' : 'Black'} is in check but it\u2019s not their turn. Check whose turn it is.`, true); return; }
  editing = null; showEditor(false);
  S.mode = 'free'; S.drill = null; S.demo = null; S.user = editState.turn; S.flip = editState.turn === 1; S.fromShot = true;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === 'free')));
  $('playopts').hidden = true;
  resetJobs(); S.start = fen; S.moves = []; rebuild();
  setTab('play'); afterChange();
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('shotfile').addEventListener('change', e => { handleShot(e.target.files[0], 'read'); e.target.value = ''; });
$('teachfile').addEventListener('change', e => { handleShot(e.target.files[0], 'teach'); e.target.value = ''; });
document.addEventListener('paste', e => {
  const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
  if (it) { e.preventDefault(); setTab('shot'); handleShot(it.getAsFile(), 'read'); }
});
const drop = $('drop');
['dragover', 'dragenter'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) handleShot(f, 'read'); });
// drag a box on the preview by hand
let dragStart = null;
prev.addEventListener('pointerdown', e => { const r = prev.getBoundingClientRect(); dragStart = [e.clientX - r.left, e.clientY - r.top]; prev.setPointerCapture(e.pointerId); });
prev.addEventListener('pointermove', e => {
  if (!dragStart) return; const r = prev.getBoundingClientRect(), sc = +prev.dataset.sc * (prev.width / r.width);
  const x = e.clientX - r.left, y = e.clientY - r.top, s = Math.max(Math.abs(x - dragStart[0]), Math.abs(y - dragStart[1]));
  const k = prev.width / r.width;
  shotBox = { x: Math.min(x, dragStart[0]) * k / +prev.dataset.sc, y: Math.min(y, dragStart[1]) * k / +prev.dataset.sc, size: s * k / +prev.dataset.sc }; void sc;
  drawPreview();
});
prev.addEventListener('pointerup', () => { if (!dragStart) return; dragStart = null; if (shotBox && shotBox.size > 40) readShot(); });


// ================= live screen watching =================
const live = { stream: null, video: null, timer: 0, box: null, last: '', stable: 0, bad: 0, busy: false, applied: '', flipped: null };
// Phones and tablets can't share their screen with a web page: hide the live card there
if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) || matchMedia('(pointer: coarse) and (hover: none)').matches) { const lc = $('livecard'); if (lc) lc.hidden = true; }
function liveMsg(t, bad) { const el = $('livemsg'); el.textContent = t; el.classList.toggle('bad', !!bad); }
function boardKey(board) { return board.join(','); }
// the starting setup is always White to move, whichever side you play
const isStartBoard = b => boardKey(b) === boardKey(posBoard(new E.Pos(E.START)));
function posBoard(p) { const out = []; for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) out.push(p.b[r * 16 + f]); return out; }
async function startLive() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { liveMsg('This browser can\u2019t share the screen here. Open the downloaded Chess coach file in Chrome or Edge on your computer.', true); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }); }
  catch (e) {
    if (e && e.name === 'NotAllowedError' && /permission|policy|denied by system/i.test(e.message || '') && !/user/i.test(e.message || '')) liveMsg('Screen sharing is blocked inside this page. Open the downloaded Chess coach file in Chrome or Edge on your computer.', true);
    else liveMsg(e && e.name === 'NotAllowedError' ? 'Screen sharing was cancelled or blocked. If you are viewing this inside Claude, open the downloaded file in Chrome or Edge instead.' : 'Couldn\u2019t start screen sharing: ' + (e && e.message || e), true);
    return;
  }
  live.stream = stream; live.box = null; live.flipped = null; live.last = ''; live.stable = 0; live.bad = 0; live.applied = ''; live.thumb = null; live.moveSince = 0; live.lastRead = 0;
  const v = live.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play().catch(() => {});
  stream.getVideoTracks()[0].addEventListener('ended', stopLive);
  $('livestart').hidden = true; $('livestop').hidden = false;
  liveMsg('Watching. Looking for the board\u2026');
  S.mode = 'live'; S.drill = null; S.demo = null;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true;
  renderCoach();
  live.timer = setInterval(liveTick, 200);
}
function stopLive() {
  clearInterval(live.timer); live.timer = 0; saveLiveGame();
  if (live.stream) live.stream.getTracks().forEach(t => t.stop());
  live.stream = null; live.video = null;
  $('livestart').hidden = false; $('livestop').hidden = true;
  liveMsg('Stopped watching.');
}
function frameCanvas() {
  const v = live.video; if (!v || !v.videoWidth) return null;
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0); return c;
}
// a tiny grey picture of the board area: cheap to grab many times a second, tells us when something moved
const TH = 48; let thumbC = null;
function boardThumb() {
  const v = live.video, b = live.box; if (!v || !b) return null;
  if (!thumbC) thumbC = Object.assign(document.createElement('canvas'), { width: TH, height: TH });
  const x = thumbC.getContext('2d', { willReadFrequently: true });
  x.drawImage(v, b.x, b.y, b.size, b.size, 0, 0, TH, TH);
  const d = x.getImageData(0, 0, TH, TH).data, g = new Uint8Array(TH * TH);
  for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 5 + d[i * 4 + 2] * 2) / 10;
  return g;
}
function liveTick() {
  if (live.busy || !live.video) return;
  live.busy = true;
  try {
    if (!live.box) {
      const c = frameCanvas(); if (!c) return;
      const b = LV.detect(c);
      if (!b) { liveMsg('Can\u2019t see a chessboard yet. Share the window or tab that shows your game, with the whole board visible.', true); return; }
      live.box = b; live.thumb = null; live.applied = '';
    }
    // only read the pieces when the board has changed and then stopped moving
    const th = boardThumb(); if (!th) return;
    let changed = 0; if (live.thumb) for (let i = 0; i < th.length; i++) if (Math.abs(th[i] - live.thumb[i]) > 24) changed++;
    const first = !live.thumb; live.thumb = th;
    const now = Date.now();
    if (!first && changed > 12) { if (!live.moveSince) live.moveSince = now; if (now - live.moveSince < 1200) { live.dirty = true; return; } }
    live.moveSince = 0;
    if (!first && !live.dirty && now - live.lastRead < 4000) return; // nothing new (re-check every few seconds anyway)
    live.dirty = false; live.lastRead = now;
    const r = LV.read(live.video, live.box);
    let board = r.board.map(p => p ? (p.color === 'w' ? 0 : 8) | ' PNBRQK'.indexOf(p.type) : 0);
    const kings = r.plausible && board.filter(x => x === 6).length === 1 && board.filter(x => x === 14).length === 1;
    if (!kings) { live.dirty = true; if (!r.plausible || ++live.bad >= 3) { live.box = null; live.bad = 0; } liveMsg('Board is partly hidden or moving. Keep the whole board visible.', true); return; }
    live.bad = 0;
    // trust the board's coordinate labels; without them keep the side we already settled on
    let flipped = r.labels ? r.labels < 0 : live.flipped !== null ? live.flipped : r.flipped;
    live.flipped = flipped;
    if (flipped) board = board.reverse();
    const k = boardKey(board);
    if (k === live.applied) return;
    // sites draw move dots, rings and highlights when you click a piece. A reading that no legal move explains
    // and that adds pieces, or only changes piece types in place, is almost always that: wait before trusting it.
    const user = flipped ? 1 : 0;
    if (S.mode === 'live' && S.user === user && !liveExplain(board)) {
      const cur = posBoard(pos), cnt = b => b.filter(Boolean).length;
      const sameSquares = cur.every((v, i) => !!v === !!board[i]);
      const wait = cnt(board) > cnt(cur) ? 4000 : sameSquares ? 3000 : 1200;
      if (live.pendingKey !== k) { live.pendingKey = k; live.pendingAt = now; }
      if (now - live.pendingAt < wait) { live.dirty = true; return; }
    }
    live.pendingKey = '';
    live.applied = k;
    applyLiveBoard(board, flipped);
  } finally { live.busy = false; }
}
// ---- screen-shared games go to your history too (reviewed on a second engine so watching isn't slowed) ----
let bgWorker = null; const bgQueue = []; let bgBusy = false, bgId = 0;
function saveLiveGame() {
  if (S.mode !== 'live' || S.moves.length < 4) return;
  // short games count too when they really end in checkmate (like a 2-move Fool's mate)
  if (S.moves.length < 10) { const q = new E.Pos(S.start); for (const u of S.moves) q.make(q.fromUci(u)); if (q.status() !== 'checkmate') return; }
  const k = S.start + '|' + S.moves.join(' ');
  if (live.savedKey === k) return; live.savedKey = k;
  const p = new E.Pos(S.start); for (const u of S.moves) p.make(p.fromUci(u));
  const st = p.status();
  const result = st === 'checkmate' ? (p.side === S.user ? 'Lost by checkmate' : 'Won by checkmate') : st ? 'Draw' : 'Shared game (unfinished)';
  bgQueue.push({ start: S.start, moves: S.moves.slice(), color: S.user, result });
  liveMsg('Saved this game to your history. The coach is reviewing it in the background.');
  bgNext();
}
function bgNext() {
  if (bgBusy || !bgQueue.length) return;
  if (!bgWorker) { try { bgWorker = new Worker(URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }))); } catch (e) { bgWorker = null; } }
  if (!bgWorker) { bgQueue.length = 0; return; }
  bgBusy = true; const g = bgQueue.shift(); let n = 0;
  const step = () => {
    if (n > g.moves.length) {
      const r = summarise(g.start, g.moves, g.color);
      r.kind = 'screen'; r.opp = 'Read my game'; r.result = g.result; r.tc = '';
      saveReview(r); try { window.CCPool?.contribute(g.start, g.moves, E, { winner: resultWinner(r.result, g.color) }); } catch (e) {} renderPatterns(); renderPuzzleLists();
      bgBusy = false; bgNext(); return;
    }
    const k = rKey(g.start, g.moves, n);
    if (cache.has(k) && cache.get(k).best !== undefined) { n++; step(); return; }
    const p = new E.Pos(g.start); for (const u of g.moves.slice(0, n)) p.make(p.fromUci(u));
    const st = p.status();
    if (st) { cache.set(k, { score: st === 'checkmate' ? -E.MATE : 0, best: '', pv: [], over: st }); n++; step(); return; }
    const id = ++bgId;
    bgWorker.onmessage = ev => { if (ev.data.id !== id) return; cache.set(k, ev.data); n++; step(); };
    bgWorker.postMessage({ id, start: g.start, moves: g.moves.slice(0, n), job: 'analyze', time: 350 });
  };
  step();
}
function liveExplain(board) {
  const target = boardKey(board);
  if (boardKey(posBoard(pos)) === target) return [];
  for (const m1 of pos.legal()) {
    pos.make(m1);
    if (boardKey(posBoard(pos)) === target) { pos.unmake(); return [pos.uci(m1)]; }
    for (const m2 of pos.legal()) { pos.make(m2); const hit = boardKey(posBoard(pos)) === target; pos.unmake(); if (hit) { const u2 = (() => { pos.make(m2); const u = pos.uci(m2); pos.unmake(); return u; })(); pos.unmake(); return [pos.uci(m1), u2]; } }
    pos.unmake();
  }
  return null;
}
function applyLiveBoard(board, flipped) {
  const user = flipped ? 1 : 0;
  const cur = boardKey(posBoard(pos));
  if (S.mode === 'live' && S.user === user && cur === boardKey(board)) { liveMsg('Watching your game. Board matches.'); return; }
  // try to explain the change with one or two legal moves from the current position
  if (S.mode === 'live' && S.user === user) {
    const target = boardKey(board);
    for (const m1 of pos.legal()) {
      pos.make(m1);
      if (boardKey(posBoard(pos)) === target) { const u = pos.uci(m1); pos.unmake(); resetJobs(); S.moves.push(u); rebuild(); afterChange(); liveMsg('Watching your game. Saw a new move.'); return; }
      for (const m2 of pos.legal()) {
        pos.make(m2);
        if (boardKey(posBoard(pos)) === target) { const u2 = pos.uci(m2); pos.unmake(); const u1 = pos.uci(m1); pos.unmake(); resetJobs(); S.moves.push(u1, u2); rebuild(); afterChange(); liveMsg('Watching your game. Saw two new moves.'); return; }
        pos.unmake();
      }
      pos.unmake();
    }
  }
  // otherwise start fresh from this position; guess whose turn it is
  let turn = user;
  if (S.mode === 'live' && S.user === user) {
    // whoever's pieces changed made the last move
    const before = posBoard(pos); let wc = 0, bc = 0;
    for (let i = 0; i < 64; i++) { if (before[i] !== board[i]) { const a = before[i], b = board[i]; if ((a && !(a & 8)) || (b && !(b & 8))) wc++; if ((a && (a & 8)) || (b && (b & 8))) bc++; } }
    if (wc && !bc) turn = 1; else if (bc && !wc) turn = 0;
  }
  saveLiveGame();
  if (isStartBoard(board)) turn = 0;
  const fen = boardToFen(board, turn);
  let p; try { p = new E.Pos(fen); } catch (e) { return; }
  if (p.inCheck(turn ^ 1)) { turn ^= 1; }
  resetJobs(); S.mode = 'live'; S.user = user; S.flip = flipped; S.start = boardToFen(board, turn); S.moves = []; rebuild(); afterChange();
  liveMsg(`Watching your game. You are ${user ? 'Black' : 'White'}. If the turn is wrong, use the buttons below.`);
}
function boardToFen(b, turn) {
  let fen = '';
  for (let r = 0; r < 8; r++) { let e = 0; for (let f = 0; f < 8; f++) { const p = b[r * 8 + f]; if (!p) { e++; continue; } if (e) { fen += e; e = 0; } const l = ' PNBRQK'[p & 7]; fen += p & 8 ? l.toLowerCase() : l; } if (e) fen += e; if (r < 7) fen += '/'; }
  const has = (i, p) => b[i] === p;
  const cr = (has(60, 6) && has(63, 4) ? 'K' : '') + (has(60, 6) && has(56, 4) ? 'Q' : '') + (has(4, 14) && has(7, 12) ? 'k' : '') + (has(4, 14) && has(0, 12) ? 'q' : '');
  return fen + ` ${turn ? 'b' : 'w'} ${cr || '-'} - 0 1`;
}
$('livestart').addEventListener('click', startLive);
$('livestop').addEventListener('click', stopLive);
$('liveturn').addEventListener('click', () => {
  if (S.mode !== 'live') return;
  const b = posBoard(pos); const turn = pos.side ^ 1; const fen = boardToFen(b, turn);
  try { const p = new E.Pos(fen); if (p.inCheck(turn ^ 1)) { liveMsg('It can\u2019t be that side\u2019s turn: the other king is in check.', true); return; } } catch (e) { return; }
  resetJobs(); S.start = fen; S.moves = []; rebuild(); afterChange();
});
$('liverelocate').addEventListener('click', () => { live.box = null; live.flipped = null; live.last = ''; live.applied = ''; liveMsg('Looking for the board again\u2026'); });

// ================= game review & pattern profile =================
const CATS = {
  hang: { name: 'Left a piece undefended', tip: 'Before you let go of a piece, check: can it be taken for free? Watch the coach\u2019s "Watch out" box while you practise.' },
  tactic: { name: 'Missed a tactic that wins material', tip: 'Every move, scan checks, captures and threats for yourself first. Forks and free pieces hide there.' },
  missmate: { name: 'Missed a checkmate', tip: 'When the enemy king is exposed, look at every check before anything else. Practise the patterns in the Checkmates tab.', drill: 'back' },
  intomate: { name: 'Walked into checkmate', tip: 'Give your king an escape square (a pawn move like h3) and always ask what checks your opponent has.' },
  threat: { name: 'Ignored the opponent\u2019s threat', tip: 'After every opponent move, ask "what does it attack now?" before making your plan.' },
  position: { name: 'Slow or weakening move', tip: 'Follow the opening rules (center, develop, castle) and improve your least active piece.' }
};
const PHASES = { opening: 'Opening', middle: 'Middlegame', end: 'Endgame' };
const review = { running: false, gen: 0, result: null };
function winPct(cpv) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cpv)) - 1); }
function parseGame(text) {
  let start = E.START;
  const fenTag = text.match(/\[FEN\s+"([^"]+)"\]/i); if (fenTag) start = fenTag[1];
  const tags = {}; text.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k, v) => { tags[k] = v; return ''; });
  let body = text.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  let prevLen; do { prevLen = body.length; body = body.replace(/\([^()]*\)/g, ' '); } while (body.length !== prevLen);
  body = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ');
  const toks = body.split(/\s+/).filter(Boolean);
  const p = new E.Pos(start); const moves = [];
  const norm = s => s.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace(/=/, '');
  for (const t of toks) {
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) break;
    let m = p.legal().find(m => norm(p.san(m)) === norm(t));
    if (!m && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t)) m = p.fromUci(t);
    if (!m) return { error: `Couldn\u2019t read the move "${t}" (move ${p.full}).`, start, moves, tags };
    moves.push(p.uci(m)); p.make(m);
  }
  if (!moves.length) return { error: 'No moves found. Paste the game\u2019s PGN or a list like "1. e4 e5 2. Nf3 Nc6".', start, moves, tags };
  return { start, moves, tags };
}
function rKey(start, moves, n) { return start + '|' + moves.slice(0, n).join(' '); }
function analyseLine(start, moves, onDone) {
  const g = ++review.gen; review.running = true;
  const total = moves.length + 1; let done = 0;
  const step = n => {
    if (g !== review.gen) return;
    if (n > moves.length) { review.running = false; onDone(); return; }
    const k = rKey(start, moves, n);
    const tick = () => { done++; reviewProgress(done / total); step(n + 1); };
    if (cache.has(k) && cache.get(k).best !== undefined) { tick(); return; }
    const p = new E.Pos(start); for (const u of moves.slice(0, n)) p.make(p.fromUci(u));
    const st = p.status();
    if (st) { cache.set(k, { score: st === 'checkmate' ? -E.MATE : 0, best: '', pv: [], over: st }); tick(); return; }
    jobs.push({ id: ++jobId, job: 'analyze', start, moves: moves.slice(0, n), time: 350, cb: r => { if (g !== review.gen) return; cache.set(k, r); tick(); } });
    runNext();
  };
  step(0);
}
function classify(start, moves, n) {
  const before = cache.get(rKey(start, moves, n - 1)), after = cache.get(rKey(start, moves, n));
  if (!before || !after) return null;
  const p = new E.Pos(start); for (const u of moves.slice(0, n - 1)) p.make(p.fromUci(u));
  const m = p.fromUci(moves[n - 1]); if (!m) return null;
  const san = p.san(m), bestM = before.best ? p.fromUci(before.best) : 0, bestSan = bestM ? p.san(bestM) : '';
  const played = after.over === 'checkmate' ? E.MATE : -after.score;
  const loss = Math.max(0, cp(before.score) - cp(played));
  const bm = E.mateIn(before.score), pm = E.mateIn(played);
  let label = 'Good', cat = '';
  if (after.over === 'checkmate' || moves[n - 1] === before.best || loss <= 15) label = 'Best';
  else if (bm > 0 && pm <= 0) { label = 'Missed mate'; cat = 'missmate'; }
  else if (loss <= 50) label = 'Good';
  else if (loss <= 120) label = 'Inaccuracy';
  else if (loss <= 300) label = 'Mistake';
  else label = 'Blunder';
  if (!cat && (label === 'Mistake' || label === 'Blunder')) {
    if (pm < 0) cat = 'intomate';
    else {
      const q = new E.Pos(start); for (const u of moves.slice(0, n)) q.make(q.fromUci(u));
      const rm = after.best ? q.fromUci(after.best) : 0;
      const capVal = rm && (E.mFlag(rm) & 1) ? E.VAL[(E.mFlag(rm) & 2) ? 1 : q.b[E.mTo(rm)] & 7] : 0;
      const bestWhy = bestM ? E.explain(p, bestM).join(' ') : '';
      if (capVal >= 300 && loss >= 150) cat = 'hang';
      else if (/Wins the|Fork|winning material/.test(bestWhy)) cat = 'tactic';
      else if (before.threat && cp(before.threat.score) >= 250) cat = 'threat';
      else if (capVal >= 100) cat = 'hang';
      else cat = 'position';
    }
  }
  // phase
  let npm = 0; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const t = p.b[s] & 7; if (t > 1 && t < 6) npm += E.VAL[t]; }
  const phase = npm <= 2600 ? 'end' : p.full <= 12 ? 'opening' : 'middle';
  const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, winPct(cp(before.score)) - winPct(cp(played)))) - 3.1669));
  // a graded move can't score better than its grade allows
  const cap = { Blunder: 20, 'Missed mate': 25, Mistake: 50, Inaccuracy: 75 }[label];
  const acc2 = cap !== undefined ? Math.min(acc, cap) : acc;
  const why = cat ? reasonFor(cat, { p, start, moves, n, san, bestSan, bestM, before, after, pm, bm }) : '';
  return { n, side: p.side, san, bestSan, label, cat, phase, loss, acc: acc2, move: p.full, why, uci: moves[n - 1], best: before.best || '' };
}
const lc = t => t ? t.charAt(0).toLowerCase() + t.slice(1) : '';
// the reason always matches the kind of mistake
function reasonFor(cat, o) {
  const { p, start, moves, n, san, bestSan, bestM, before, after, pm, bm } = o;
  const q = new E.Pos(start); for (const u of moves.slice(0, n)) q.make(q.fromUci(u));
  const rm = after.best ? q.fromUci(after.best) : 0, rSan = rm ? q.san(rm) : '';
  const bestWhy = bestM ? (E.explain(p, bestM)[0] || '') : '';
  if (cat === 'intomate') return `After ${san} your opponent has checkmate in ${-pm}${rSan ? ', starting with ' + rSan : ''}.${bestSan ? ` ${bestSan} kept your king safe.` : ''}`;
  if (cat === 'missmate') return `${bestSan} would have forced checkmate in ${bm}.`;
  if (cat === 'hang') {
    if (rm && (E.mFlag(rm) & 1)) { const t = E.mFlag(rm) & 2 ? 1 : q.b[E.mTo(rm)] & 7; return `${san} leaves your ${NAMES[t].toLowerCase()} unprotected: they answer ${rSan} and win it.${bestSan ? ` ${bestSan} was safer.` : ''}`; }
    return `${san} gives away material${rSan ? ' after ' + rSan : ''}.${bestSan ? ` ${bestSan} was safer.` : ''}`;
  }
  if (cat === 'tactic') return `${bestSan} wins material: ${lc(bestWhy)}`;
  if (cat === 'threat') {
    let ts = ''; if (before.threat && before.threat.best) { const z = new E.Pos(start); for (const u of moves.slice(0, n - 1)) z.make(z.fromUci(u)); z.makeNull(); const tm = z.fromUci(before.threat.best); if (tm) ts = z.san(tm); }
    return `They were threatening ${ts || 'something'}, and ${san} didn\u2019t stop it.${bestSan ? ` ${bestSan} dealt with it.` : ''}`;
  }
  return `${bestSan} was better: ${lc(bestWhy)}`;
}
function summarise(start, moves, color) {
  const items = []; for (let n = 1; n <= moves.length; n++) { const c = classify(start, moves, n); if (c && c.side === color) items.push(c); }
  const counts = { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0, 'Missed mate': 0 };
  const cats = {}, phases = { opening: 0, middle: 0, end: 0 }, phaseMoves = { opening: 0, middle: 0, end: 0 };
  for (const c of items) { counts[c.label]++; phaseMoves[c.phase]++; if (c.cat) { cats[c.cat] = (cats[c.cat] || 0) + 1; phases[c.phase]++; } }
  // like the big chess sites: mix the plain average with the harmonic mean so blunders weigh heavily
  const mean = items.length ? items.reduce((a, c) => a + c.acc, 0) / items.length : 0;
  const harm = items.length ? items.length / items.reduce((a, c) => a + 1 / Math.max(5, c.acc), 0) : 0;
  const accuracy = Math.round((mean + harm) / 2);
  // white-side evaluation after every move, for the graph
  const evals = []; { const z = new E.Pos(start); for (let i = 0; i <= moves.length; i++) { const a = cache.get(rKey(start, moves, i)); let v = a ? (a.over === 'checkmate' ? -E.MATE : a.score) : 0; v = cp(v); evals.push(z.side ? -v : v); if (i < moves.length) z.make(z.fromUci(moves[i])); } }
  const p = new E.Pos(start); const open = []; for (const u of moves.slice(0, 6)) { const m = p.fromUci(u); open.push(p.san(m)); p.make(m); }
  const fin = new E.Pos(start); for (const u of moves) fin.make(fin.fromUci(u));
  const st = fin.status(); const result = st === 'checkmate' ? (fin.side === color ? 'Lost by checkmate' : 'Won by checkmate') : st ? 'Draw' : '';
  return { evals, date: new Date().toLocaleDateString(), color, plies: moves.length, accuracy, counts, cats, phases, phaseMoves, opening: open.join(' '), result, items, start, moves };
}
function loadReviews() { try { return JSON.parse(localStorage.getItem('cc-reviews') || '[]'); } catch (e) { return []; } }
function saveReview(r) {
  const list = loadReviews(); const slim = { ...r, ts: Date.now(), items: r.items.map(c => ({ n: c.n, san: c.san, bestSan: c.bestSan, label: c.label, cat: c.cat, phase: c.phase, move: c.move, uci: c.uci, best: c.best, why: c.why, loss: c.loss })) };
  list.unshift(slim);
  setTimeout(() => window.CCBadgeCheck?.(), 500);
  if (window.CCHistory) window.CCHistory.store(list); else { try { localStorage.setItem('cc-reviews', JSON.stringify(list.slice(0, 60))); } catch (e) {} window.CCAccount?.changed(); }
}
function reviewProgress(f) { const el = $('revprog'); el.hidden = f >= 1; $('revbar').style.width = Math.round(f * 100) + '%'; $('revpct').textContent = `Analysing every move\u2026 ${Math.round(f * 100)}%`; }
function startReview(start, moves, color, meta, done) {
  if (review.running) return false;
  if (!moves.length) { $('revmsg').textContent = 'There are no moves to review yet.'; return false; }
  $('revmsg').textContent = ''; $('revout').innerHTML = ''; reviewProgress(0);
  analyseLine(start, moves, () => {
    const r = summarise(start, moves, color); r.kind = 'pasted'; if (meta) Object.assign(r, meta, { result: meta.result || r.result }); review.result = r; saveReview(r);
    renderReview(r); renderPatterns(); renderPuzzleLists();
    // pasted games are real games between people: both sides teach the shared move pool (imports do this in their own callback)
    if (!meta) { try { window.CCPool?.contribute(start, moves, E, { winner: resultWinner(r.result, color) }); } catch (e) {} }
    if (done) done(r);
  });
  return true;
}
function bars(obj, labels, tone) {
  const max = Math.max(1, ...Object.values(obj));
  return Object.keys(labels).filter(k => obj[k]).map(k => `<div class="bar"><span>${esc(labels[k])}</span><i style="width:${Math.round(obj[k] / max * 100)}%" class="${tone || ''}"></i><b>${obj[k]}</b></div>`).join('') || '<p class="muted">None. Nice.</p>';
}
function renderReview(r, el = $('revout'), post = false) {
  const key = r.items.filter(c => c.cat).sort((a, b) => b.loss - a.loss).slice(0, 6);
  const cnt = r.counts;
  el.innerHTML = `${post ? postIntro(r) : ''}<section class="card"><div class="revhead"><div><span class="lbl">Your accuracy</span><p class="acc">${r.accuracy}%</p></div><div class="muted">${r.color ? 'Black' : 'White'} · ${Math.ceil(r.plies / 2)} moves${r.result ? ' · ' + esc(r.result) : ''}<br>${esc(r.opening)}</div></div>
    <div class="chips">${['Best', 'Good', 'Inaccuracy', 'Mistake', 'Blunder', 'Missed mate'].map(k => `<span class="chip c-${k.replace(' ', '')}"><b>${cnt[k]}</b> ${k}</span>`).join('')}</div></section>${!post && r.moves && r.items && r.items.length && r.items[0].uci ? '<section class="card"><button type="button" class="primary" data-bigreplay>\u25b6 Replay this game on the board</button></section>' : ''}
    <section class="card"><h3>Key moments</h3>${key.length ? `<ul class="moments">${key.map(c => `<li><button type="button" data-moment="${c.n}"><span class="lab c-${c.label.replace(' ', '')}">${esc(c.label)}</span> ${c.move}${c.side ? '\u2026' : '.'} ${esc(c.san)}<span class="muted"> · better ${esc(c.bestSan)} · ${esc(CATS[c.cat].name.toLowerCase())}</span>${c.why ? `<span class="why">${esc(c.why)}</span>` : ''}</button></li>`).join('')}</ul><p class="small">Tap a moment to go back to that position and see the coach\u2019s move explained.</p>` : '<p class="muted">No mistakes worth showing. Well played.</p>'}</section>${post ? lessons(r) + '<div class="row"><button type="button" id="again" class="primary">Play again</button></div>' : ''}`;
  el.querySelector('[data-bigreplay]')?.addEventListener('click', () => enterReview(r, 0));
}
// ---- animated replay of a reviewed game ----
const GRADE = { Best: ['\u2605', 'Best'], Good: ['\u2713', 'Good'], Inaccuracy: ['?!', 'Inaccuracy'], Mistake: ['?', 'Mistake'], Blunder: ['??', 'Blunder'], 'Missed mate': ['#?', 'Missedmate'] };
function mountReplay(root, r) {
  const start = r.start, moves = r.moves, user = r.color, flip = user === 1;
  const byN = new Map(r.items.map(c => [c.n, c]));
  root.innerHTML = `<div class="rp-board"><div class="rp-sqs">${Array.from({ length: 64 }, (_, i) => `<i class="${((i >> 3) + i) & 1 ? 'd' : 'l'}"></i>`).join('')}</div><div class="rp-pcs"></div><svg class="rp-arrows" viewBox="0 0 8 8"></svg><div class="rp-badge" hidden></div></div>
    <div class="rp-side"><div class="rp-info"></div>
    <div class="rp-ctrl"><button type="button" data-rp="first" aria-label="Start">\u23ee</button><button type="button" data-rp="prev" aria-label="Back">\u25c0</button><button type="button" data-rp="play" class="primary" aria-label="Play">\u25b6 Play</button><button type="button" data-rp="next" aria-label="Forward">\u25b6</button><button type="button" data-rp="last" aria-label="End">\u23ed</button></div>
    <label class="check small"><input type="checkbox" class="rp-only"> Only stop at my mistakes</label></div>
    <svg class="rp-graph" viewBox="0 0 400 90" preserveAspectRatio="none" aria-label="Who was better through the game"></svg>
    <div class="rp-strip"></div>`;
  const pcs = root.querySelector('.rp-pcs'), arrows = root.querySelector('.rp-arrows'), badge = root.querySelector('.rp-badge'), info = root.querySelector('.rp-info'), strip = root.querySelector('.rp-strip'), graph = root.querySelector('.rp-graph');
  const xy = s => { const r0 = s >> 4, f = s & 7; return flip ? [7 - f, r0] : [f, 7 - r0]; };
  let els = new Map(); // square -> img
  let ply = 0, timer = null;
  const place = (img, s) => { const [x, y] = xy(s); img.style.transform = `translate(${x * 100}%,${y * 100}%)`; };
  function build(n) {
    const p = new E.Pos(start); for (const u of moves.slice(0, n)) p.make(p.fromUci(u));
    pcs.innerHTML = ''; els = new Map();
    for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const pc = p.b[s]; if (!pc) continue; const img = document.createElement('img'); img.src = PIECES[PIECE_KEY(pc)]; img.alt = ''; img.className = 'nt'; place(img, s); pcs.appendChild(img); els.set(s, img); }
    requestAnimationFrame(() => pcs.querySelectorAll('img.nt').forEach(i => i.classList.remove('nt')));
  }
  function stepForward(n) { // animate move n (1-based) from position n-1
    const p = new E.Pos(start); for (const u of moves.slice(0, n - 1)) p.make(p.fromUci(u));
    const m = p.fromUci(moves[n - 1]); if (!m) { build(n); return; }
    const f = E.mFrom(m), t = E.mTo(m), fl = E.mFlag(m), pr = E.mPromo(m);
    const capSq = fl & 2 ? (p.side ? t + 16 : t - 16) : t;
    const victim = els.get(capSq);
    if (fl & 1 && victim) { els.delete(capSq); victim.classList.add('rp-dead'); setTimeout(() => victim.remove(), 600); }
    const mover = els.get(f); els.delete(f);
    if (mover) { place(mover, t); els.set(t, mover); mover.classList.add('rp-moving'); setTimeout(() => mover.classList.remove('rp-moving'), 320); if (pr) mover.src = PIECES[PIECE_KEY(pr | (p.side << 3))]; }
    if ((p.b[f] & 7) === 6 && (fl & 4)) { const rs = { 6: [7, 5], 2: [0, 3], 118: [119, 117], 114: [112, 115] }[t]; const rk = rs && els.get(rs[0]); if (rk) { els.delete(rs[0]); place(rk, rs[1]); els.set(rs[1], rk); } }
  }
  function arrowSvg(u, cls) {
    const a = xy(E.sqFrom(u.slice(0, 2))), b = xy(E.sqFrom(u.slice(2, 4)));
    const x1 = a[0] + .5, y1 = a[1] + .5, x2 = b[0] + .5, y2 = b[1] + .5, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, hx = x2 - ux * .4, hy = y2 - uy * .4;
    return `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${hx}" y2="${hy}"/><path d="M${x2} ${y2}L${hx - uy * .32} ${hy + ux * .32}L${hx + uy * .32} ${hy - ux * .32}Z"/></g>`;
  }
  function show(n, animate) {
    if (animate && n === ply + 1) stepForward(n); else build(n);
    ply = n;
    const c = byN.get(n);
    arrows.innerHTML = '';
    badge.hidden = true;
    let html;
    if (!n) html = `<p class="muted">Start position. Press play to watch your game move by move.</p>`;
    else {
      const p = new E.Pos(start); for (const u of moves.slice(0, n - 1)) p.make(p.fromUci(u)); const m = p.fromUci(moves[n - 1]);
      const label = `${p.full}${p.side ? '\u2026' : '.'} ${m ? p.san(m) : ''}`;
      if (c) {
        const g = GRADE[c.label] || ['', c.label];
        const [bx, by] = xy(E.sqFrom(moves[n - 1].slice(2, 4)));
        badge.className = `rp-badge g-${g[1]}`; badge.textContent = g[0]; badge.style.left = `${(bx + 1) * 12.5}%`; badge.style.top = `${by * 12.5}%`;
        badge.hidden = false; badge.style.animation = 'none'; void badge.offsetWidth; badge.style.animation = '';
        if (c.best && c.best !== c.uci && c.label !== 'Best') arrows.innerHTML = arrowSvg(c.best, 'better');
        html = `<p class="rp-move"><span class="lab c-${g[1]}">${esc(c.label)}</span> ${esc(label)}</p>${c.why ? `<p>${esc(c.why)}</p>` : c.label === 'Best' ? '<p class="muted">The move the coach would play.</p>' : c.bestSan ? `<p class="muted">${c.label === 'Good' ? 'Fine.' : 'Not the best.'} ${esc(c.bestSan)} was ${c.label === 'Good' ? 'slightly ' : ''}better.</p>` : ''}${arrows.innerHTML ? `<p class="small">Green arrow: the better move, ${esc(c.bestSan)}.</p>` : ''}`;
      } else html = `<p class="rp-move"><span class="muted">Opponent</span> ${esc(label)}</p>`;
    }
    info.innerHTML = html;
    strip.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.n === n));
    const on = strip.querySelector('button.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    graph.querySelector('.cur')?.setAttribute('x1', gx(n)); graph.querySelector('.cur')?.setAttribute('x2', gx(n));
  }
  // strip of all moves
  const p0 = new E.Pos(start);
  strip.innerHTML = moves.map((u, i) => { const m = p0.fromUci(u); const san = m ? p0.san(m) : u; const num = p0.side === 0 ? `${p0.full}.` : ''; const c = byN.get(i + 1); p0.make(m); const g = c ? GRADE[c.label] : null; return `<button type="button" data-n="${i + 1}" class="${c ? 'mine g-' + g[1] : 'theirs'}">${num ? `<small>${num}</small>` : ''}${esc(san)}${g && c.label !== 'Good' && c.label !== 'Best' ? `<b>${g[0]}</b>` : ''}</button>`; }).join('');
  // advantage graph from your side
  const ev = (r.evals || []).map(v => user ? -v : v);
  const N = Math.max(1, moves.length), gx = n => (n / N * 400).toFixed(1), gy = v => (45 - 42 * Math.tanh(v / 400)).toFixed(1);
  if (ev.length) {
    const pts = ev.map((v, i) => `${gx(i)},${gy(v)}`).join(' ');
    const dots = r.items.filter(c => ['Mistake', 'Blunder', 'Missed mate', 'Inaccuracy'].includes(c.label)).map(c => `<circle cx="${gx(c.n)}" cy="${gy(ev[c.n] || 0)}" r="4" class="g-${GRADE[c.label][1]}" data-n="${c.n}"/>`).join('');
    graph.innerHTML = `<polygon points="0,45 ${pts} 400,45" class="area"/><line x1="0" y1="45" x2="400" y2="45" class="mid"/><polyline points="${pts}" class="ln"/><line class="cur" x1="0" y1="0" x2="0" y2="90"/>${dots}`;
  }
  const isStop = n => { const c = byN.get(n); return c && ['Inaccuracy', 'Mistake', 'Blunder', 'Missed mate'].includes(c.label); };
  const onlyBox = root.querySelector('.rp-only');
  function stop() { clearInterval(timer); timer = null; root.querySelector('[data-rp=play]').textContent = '\u25b6 Play'; }
  function play() {
    if (ply >= moves.length) show(0);
    root.querySelector('[data-rp=play]').textContent = '\u23f8 Pause';
    timer = setInterval(() => {
      if (ply >= moves.length) { stop(); return; }
      if (onlyBox.checked) { let n = ply + 1; while (n < moves.length && !isStop(n)) n++; show(n, n === ply + 1); stop(); return; }
      show(ply + 1, true);
      if (isStop(ply)) { stop(); }
    }, 900);
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-rp]'), sb = e.target.closest('.rp-strip button'), dot = e.target.closest('circle[data-n]');
    if (sb || dot) { stop(); const n = +(sb || dot).dataset.n; show(n, n === ply + 1); return; }
    if (!b) return;
    const a = b.dataset.rp;
    if (a === 'play') { timer ? stop() : play(); return; }
    stop();
    if (a === 'first') show(0); else if (a === 'last') show(moves.length); else if (a === 'prev') show(Math.max(0, ply - 1)); else if (a === 'next' && ply < moves.length) show(ply + 1, true);
  });
  graph.addEventListener('click', e => { if (e.target.closest('circle')) return; const rc = graph.getBoundingClientRect(); stop(); show(Math.round((e.clientX - rc.left) / rc.width * N)); });
  show(0);
}
// ---- replay a reviewed game on the big board ----
const RV = { r: null, byN: new Map(), timer: null };
function enterReview(r, n = 0) {
  rvStop();
  resetJobs(); editing = null; showEditor(false);
  RV.r = r; RV.byN = new Map(r.items.map(c => [c.n, c]));
  S.mode = 'review'; S.drill = null; S.demo = null; S.start = r.start; S.user = r.color; S.flip = r.color === 1;
  S.moves = r.moves.slice(0, n);
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true;
  rebuild(); setTab('play'); afterChange();
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function rvGo(n) {
  const r = RV.r; if (!r) return;
  n = Math.max(0, Math.min(r.moves.length, n));
  S.moves = r.moves.slice(0, n); rebuild(); afterChange();
}
const rvIsStop = n => { const c = RV.byN.get(n); return c && ['Inaccuracy', 'Mistake', 'Blunder', 'Missed mate'].includes(c.label); };
function rvStop() { clearInterval(RV.timer); RV.timer = null; const pb = $('rvbar').querySelector('[data-rvb=play]'); if (pb) pb.textContent = '\u25b6'; const b = $('coach').querySelector('[data-rv=play]'); if (b) b.textContent = '\u25b6 Play'; }
function rvPlay() {
  const r = RV.r; if (!r) return;
  if (S.moves.length >= r.moves.length) rvGo(0);
  const only = () => $('coach').querySelector('.rv-only')?.checked;
  const tick = () => {
    const n = S.moves.length;
    if (n >= r.moves.length) { rvStop(); return; }
    if (only()) { let k = n + 1; while (k < r.moves.length && !rvIsStop(k)) k++; if (k === n + 1) rvGo(k); else { S.moves = r.moves.slice(0, k - 1); rebuild(); rvGo(k); } rvStop(); return; }
    if (RV.hold > 0) { RV.hold--; return; }
    rvGo(n + 1); if (rvIsStop(n + 1)) RV.hold = 2; // linger on your mistakes so you can read why
  };
  RV.hold = 0;
  RV.timer = setInterval(tick, 1000); tick();
  const b = $('coach').querySelector('[data-rv=play]'); if (b && RV.timer) b.textContent = '\u23f8 Pause';
  if (RV.timer) $('rvbar').querySelector('[data-rvb=play]').textContent = '\u23f8';
}
function renderRV() {
  const r = RV.r, n = S.moves.length, c = RV.byN.get(n);
  let info;
  if (!n) info = '<p class="muted">Start position. Press Play to watch your game move by move.</p>';
  else {
    const p = new E.Pos(r.start); for (const u of r.moves.slice(0, n - 1)) p.make(p.fromUci(u)); const m = p.fromUci(r.moves[n - 1]);
    const label = `${p.full}${p.side ? '\u2026' : '.'} ${m ? p.san(m) : ''}`;
    if (c) {
      const g = GRADE[c.label] || ['', c.label];
      info = `<p class="rp-move"><span class="lab c-${g[1]}">${esc(c.label)}</span> ${esc(label)}</p>${c.why ? `<p>${esc(c.why)}</p>` : c.label === 'Best' ? '<p class="muted">The move the coach would play.</p>' : c.bestSan ? `<p class="muted">${c.label === 'Good' ? 'Fine.' : 'Not the best.'} ${esc(c.bestSan)} was ${c.label === 'Good' ? 'slightly ' : ''}better.</p>` : ''}${c.best && c.best !== c.uci && c.label !== 'Best' ? `<p class="small">Green arrow: the better move, ${esc(c.bestSan)}.</p>` : ''}${['Inaccuracy', 'Mistake', 'Blunder', 'Missed mate'].includes(c.label) ? '<button type="button" data-rv="retry" class="primary">\u21BA Retry this moment</button>' : ''}`;
    } else info = `<p class="rp-move"><span class="muted">Opponent</span> ${esc(label)}</p>`;
  }
  const p0 = new E.Pos(r.start);
  const chips = r.moves.map((u, i) => { const m = p0.fromUci(u); const san = m ? p0.san(m) : u; const num = p0.side === 0 ? `${p0.full}.` : ''; const cc = RV.byN.get(i + 1); p0.make(m); const g = cc ? GRADE[cc.label] : null; return `<button type="button" data-rvn="${i + 1}" class="${cc ? 'mine g-' + g[1] : 'theirs'}${i + 1 === n ? ' on' : ''}">${num ? `<small>${num}</small>` : ''}${esc(san)}${g && cc.label !== 'Good' && cc.label !== 'Best' ? `<b>${g[0]}</b>` : ''}</button>`; }).join('');
  const ev = (r.evals || []).map(v => r.color ? -v : v), N = Math.max(1, r.moves.length);
  const gx = k => (k / N * 400).toFixed(1), gy = v => (45 - 42 * Math.tanh(v / 400)).toFixed(1);
  const pts = ev.map((v, i) => `${gx(i)},${gy(v)}`).join(' ');
  const dots = r.items.filter(x => ['Mistake', 'Blunder', 'Missed mate', 'Inaccuracy'].includes(x.label)).map(x => `<circle cx="${gx(x.n)}" cy="${gy(ev[x.n] || 0)}" r="4" class="g-${GRADE[x.label][1]}" data-rvn="${x.n}"/>`).join('');
  const wasOnly = $('coach').querySelector('.rv-only')?.checked;
  $('coach').innerHTML = `<section class="card rvpanel"><div class="rvhead"><span class="lbl">Replay \u00b7 accuracy ${r.accuracy}%</span><span class="muted small">${n} / ${r.moves.length}</span></div>
    <div class="rp-info">${info}</div>
    <div class="rp-ctrl"><button type="button" data-rv="first" aria-label="Start">\u23ee</button><button type="button" data-rv="prev" aria-label="Back">\u25c0</button><button type="button" data-rv="play" class="primary">${RV.timer ? '\u23f8 Pause' : '\u25b6 Play'}</button><button type="button" data-rv="next" aria-label="Forward">\u25b6</button><button type="button" data-rv="last" aria-label="End">\u23ed</button></div>
    <label class="check small"><input type="checkbox" class="rv-only"${wasOnly ? ' checked' : ''}> Only stop at my mistakes</label>
    ${pts ? `<svg class="rp-graph" viewBox="0 0 400 90" preserveAspectRatio="none" aria-label="Who was better through the game"><polygon points="0,45 ${pts} 400,45" class="area"/><line x1="0" y1="45" x2="400" y2="45" class="mid"/><polyline points="${pts}" class="ln"/><line class="cur" x1="${gx(n)}" y1="0" x2="${gx(n)}" y2="90"/>${dots}</svg>` : ''}
    <div class="rp-strip">${chips}</div>
    <div class="row"><button type="button" data-rv="exit">Exit replay</button><button type="button" data-rv="again" class="primary">Play again</button></div></section>`;
  // phones: a small bar under the board, so the replay works without scrolling
  const bar = $('rvbar'), lab = $('coach').querySelector('.rp-move');
  bar.querySelector('.rvbar-txt').innerHTML = lab ? lab.innerHTML : '<span class="muted">Start position</span>';
  bar.querySelector('[data-rvb=play]').textContent = RV.timer ? '\u23f8' : '\u25b6';
  const on = $('coach').querySelector('.rp-strip .on'); if (on) { const st = on.parentElement; st.scrollLeft = on.offsetLeft - st.clientWidth / 2 + on.clientWidth / 2; }
}
$('rvbar').addEventListener('click', e => {
  const b = e.target.closest('[data-rvb]'); if (!b || S.mode !== 'review') return;
  const a = b.dataset.rvb;
  if (a === 'play') { RV.timer ? rvStop() : rvPlay(); return; }
  rvStop();
  if (a === 'next') rvGo(S.moves.length + 1); else { S.moves = RV.r.moves.slice(0, Math.max(0, S.moves.length - 1)); rebuild(); afterChange(); }
});
$('coach').addEventListener('click', e => {
  if (S.mode !== 'review') return;
  const t = e.target.closest('[data-rv],[data-rvn]'), g = e.target.closest('.rp-graph');
  if (t && t.dataset.rvn) { rvStop(); const k = +t.dataset.rvn; if (k === S.moves.length + 1) rvGo(k); else { S.moves = RV.r.moves.slice(0, k); rebuild(); afterChange(); } return; }
  if (!t && g) { const rc = g.getBoundingClientRect(); rvStop(); S.moves = RV.r.moves.slice(0, Math.round((e.clientX - rc.left) / rc.width * RV.r.moves.length)); rebuild(); afterChange(); return; }
  if (!t) return;
  const a = t.dataset.rv;
  if (a === 'play') { RV.timer ? rvStop() : rvPlay(); return; }
  rvStop();
  if (a === 'first') { S.moves = []; rebuild(); afterChange(); }
  else if (a === 'last') { S.moves = RV.r.moves.slice(); rebuild(); afterChange(); }
  else if (a === 'prev') { S.moves = RV.r.moves.slice(0, Math.max(0, S.moves.length - 1)); rebuild(); afterChange(); }
  else if (a === 'next') rvGo(S.moves.length + 1);
  else if (a === 'exit') { setMode('play'); }
  else if (a === 'again') { setMode('play'); }
  else if (a === 'retry') retryMoment(S.moves.length);
});
// play on from the position before one of your mistakes, against the computer
function retryMoment(n) {
  const r = RV.r, c = RV.byN.get(n); if (!r || !c) return;
  const p = new E.Pos(r.start); for (const u of r.moves.slice(0, n - 1)) p.make(p.fromUci(u));
  S.botStyle = null; S.user = r.color; S.mode = 'play';
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === 'play')));
  $('playopts').hidden = false;
  newGame(p.fen());
  S.retry = { san: c.san, label: c.label, move: p.full }; S.flip = r.color === 1;
  setTab('play'); afterChange(); boardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function oppName() { const g = ON.game; return g ? (S.user ? g.whiteName : g.blackName) || 'Your friend' : ''; }
function onlineResultText() {
  const g = ON.game; if (!g) return '';
  const youWin = (g.result === '1-0' && S.user === 0) || (g.result === '0-1' && S.user === 1);
  const why = { time: 'on time', checkmate: 'by checkmate', resign: 'by resignation', stalemate: 'stalemate', insufficient: 'not enough material', fifty: '50-move rule', repetition: 'repetition', agreed: 'agreed' }[g.reason] || '';
  if (g.result === '1/2-1/2') return `Draw (${why || 'agreed'}).`;
  if (g.reason === 'declined') return 'Your friend declined the game.';
  return `${youWin ? 'You won' : 'You lost'} ${why}.`;
}
function renderOnline() {
  const g = ON.game; if (!g) { $('coach').innerHTML = ''; return; }
  const me = S.user ? 'Black' : 'White', them = oppName();
  const draw = g.drawOffer && g.status === 'active' ? (g.drawOffer === ON.uid ? '<p class="muted">You offered a draw.</p>' : `<p><b>${esc(them)}</b> offers a draw.</p><div class="row"><button type="button" data-on="acceptdraw" class="primary">Accept draw</button><button type="button" data-on="declinedraw">Keep playing</button></div>`) : '';
  let body;
  if (g.status === 'invited') body = `<p>Challenge sent to <b>${esc(them)}</b>. The game starts when they accept.</p><button type="button" data-on="cancel">Cancel challenge</button>`;
  else if (g.status === 'active') body = `${draw}<p class="small muted">No coach hints in games against friends. You get the full review when the game ends.</p><div class="row"><button type="button" data-on="draw"${g.drawOffer ? ' disabled' : ''}>Offer draw</button><button type="button" data-on="resign">Resign</button></div>`;
  else body = `<p>${esc(onlineResultText())}</p><p class="small muted">The coach is going through the game below.</p>`;
  $('coach').innerHTML = `<section class="card onl"><div class="onlhead"><span class="lbl">Online game</span><span class="small muted">You are ${me}</span></div><h3>vs ${esc(them)}</h3>${ON.msg ? `<p class="warn">${esc(ON.msg)}</p>` : ''}${body}</section>`;
}
$('coach').addEventListener('click', async e => {
  const b = e.target.closest('[data-on]'); if (!b || S.mode !== 'online' || !ON.game) return;
  const a = b.dataset.on, O = window.CCOnline; if (!O) return;
  try {
    if (a === 'resign') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to resign'; return; }
      const patch = { status: 'over', result: S.user ? '1-0' : '0-1', reason: 'resign', drawOffer: null }; Object.assign(ON.game, patch); await O.update(ON.id, patch);
    } else if (a === 'draw') { ON.game.drawOffer = ON.uid; await O.update(ON.id, { drawOffer: ON.uid }); }
    else if (a === 'acceptdraw') { const patch = { status: 'over', result: '1/2-1/2', reason: 'agreed', drawOffer: null }; Object.assign(ON.game, patch); await O.update(ON.id, patch); }
    else if (a === 'declinedraw') { ON.game.drawOffer = null; await O.update(ON.id, { drawOffer: null }); }
    else if (a === 'cancel') { await O.remove(ON.id); ON.game = null; setMode('play'); return; }
  } catch (err) { ON.msg = 'Couldn\u2019t reach the server: ' + (err.code || err.message); }
  afterChange();
});
// ---- chess clocks ----
const TCS = [['0', 'No clock'], ['1+0', '1 min'], ['3+0', '3 min'], ['3+2', '3 min + 2 s'], ['5+0', '5 min'], ['10+0', '10 min'], ['15+10', '15 min + 10 s'], ['30+0', '30 min'], ['custom', 'Custom\u2026']];
function tcGet(which) { try { return JSON.parse(localStorage.getItem('cc-tc-' + which) || 'null'); } catch (e) { return null; } } // {base: ms, inc: ms} or null
function tcSet(which, tc) { try { localStorage.setItem('cc-tc-' + which, JSON.stringify(tc)); } catch (e) {} }
function tcKey(tc) { return !tc ? '0' : `${tc.base / 60000}+${tc.inc / 1000}`; }
function tcLabel(tc) { return !tc ? 'No clock' : `${+(tc.base / 60000).toFixed(2)} min${tc.inc ? ` + ${tc.inc / 1000} s` : ''}`; }
function renderTcPickers() {
  document.querySelectorAll('.tcpick').forEach(el => {
    const which = el.dataset.tc, tc = tcGet(which), k = tcKey(tc), known = TCS.some(([v]) => v === k);
    el.innerHTML = `<label>${which === 'friends' ? 'Time for your challenges' : 'Clock'}<select class="tcsel">${TCS.map(([v, l]) => `<option value="${v}"${(known ? v === k : v === 'custom') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="tccustom"${known ? ' hidden' : ''}><label>Minutes<input type="number" class="tcmin" min="0.5" max="180" step="0.5" value="${tc ? +(tc.base / 60000).toFixed(2) : 10}"></label><label>+ seconds a move<input type="number" class="tcinc" min="0" max="60" step="1" value="${tc ? tc.inc / 1000 : 0}"></label></div>`;
  });
}
document.addEventListener('change', e => {
  const el = e.target.closest('.tcpick'); if (!el) return;
  const which = el.dataset.tc, sel = el.querySelector('.tcsel').value, cust = el.querySelector('.tccustom');
  let tc;
  if (sel === 'custom') {
    cust.hidden = false;
    const m = Math.max(0.5, Math.min(180, +el.querySelector('.tcmin').value || 10)), i = Math.max(0, Math.min(60, Math.round(+el.querySelector('.tcinc').value || 0)));
    tc = { base: Math.round(m * 60000), inc: i * 1000 };
  } else { cust.hidden = true; if (sel === '0') tc = null; else { const [m, i] = sel.split('+').map(Number); tc = { base: m * 60000, inc: i * 1000 }; } }
  tcSet(which, tc);
  if (which === 'play' && S.mode === 'play' && !S.moves.length) { clockReset(); renderClocks(); }
});
const CLK = { tc: null, w: 0, b: 0, last: 0 };
function clockReset(tc = S.mode === 'play' ? tcGet('play') : null) { CLK.tc = tc; CLK.w = CLK.b = tc ? tc.base : 0; CLK.last = 0; }
// time spent on the move just made by `side`; clocks start after White's first move
function clockMove(side, nMovesBefore) {
  if (!CLK.tc) return;
  const now = Date.now();
  if (nMovesBefore >= 1 && CLK.last) { const k = side ? 'b' : 'w'; CLK[k] = Math.max(0, CLK[k] - (now - CLK.last)) + CLK.tc.inc; }
  CLK.last = now;
}
function clockLeft(side) {
  if (!CLK.tc) return 0;
  const k = side ? 'b' : 'w';
  const running = CLK.last && S.moves.length >= 1 && pos.side === side && !clockStopped();
  return running ? CLK[k] - (Date.now() - CLK.last) : CLK[k];
}
function clockStopped() { return pos.status() || (S.mode === 'play' && S.ended) || (S.mode === 'online' && (!ON.game || ON.game.status !== 'active')); }
function fmtClock(ms) { ms = Math.max(0, ms); const t = Math.ceil(ms / 100) / 10; if (t < 10) return t.toFixed(1); const m = Math.floor(t / 60), s2 = Math.floor(t % 60); return `${m}:${String(s2).padStart(2, '0')}`; }
function renderClocks() {
  const on = !!CLK.tc && (S.mode === 'play' || S.mode === 'online');
  $('clocktop').hidden = $('clockbot').hidden = !on;
  if (!on) return;
  const bottom = S.flip ? 1 : 0;
  const names = S.mode === 'online' && ON.game ? [ON.game.whiteName, ON.game.blackName] : [S.user === 0 ? 'You' : 'Computer', S.user === 1 ? 'You' : 'Computer'];
  for (const [el, side] of [[$('clockbot'), bottom], [$('clocktop'), bottom ^ 1]]) {
    const left = clockLeft(side);
    el.querySelector('.cname').textContent = `${names[side] || ''} \u00b7 ${side ? 'Black' : 'White'}`;
    el.querySelector('.ctime').textContent = fmtClock(left);
    el.classList.toggle('run', !clockStopped() && pos.side === side && S.moves.length >= 1);
    el.classList.toggle('low', left < 20000);
  }
}
setInterval(() => {
  if (!CLK.tc || clockStopped() || S.moves.length < 1) { renderClocks(); return; }
  const side = pos.side, left = clockLeft(side);
  if (left <= 0) {
    // flag fall: the side to move loses on time
    CLK[side ? 'b' : 'w'] = 0; CLK.last = Date.now();
    if (S.mode === 'play') { S.ended = true; S.timeout = side; resetJobs(); afterChange(); }
    else if (S.mode === 'online' && ON.game && ON.game.status === 'active') {
      const patch = { status: 'over', result: side ? '1-0' : '0-1', reason: 'time', drawOffer: null, clock: { w: CLK.w, b: CLK.b } };
      Object.assign(ON.game, patch); window.CCOnline?.update(ON.id, patch).catch(() => {}); afterChange();
    }
  }
  renderClocks();
}, 200);
function postIntro(r) {
  return `<section class="card sug"><span class="lbl">After the game</span><h3>${esc(r.result || 'Game finished')}</h3><p>Here is how you played and what to take from this game.</p></section>`;
}
function lessons(r) {
  const top = Object.keys(r.cats).sort((a, b) => r.cats[b] - r.cats[a]).slice(0, 3);
  if (!top.length) return '<section class="card fb great"><h3>Lesson</h3><p>No big mistakes. Next time try a harder level.</p></section>';
  return `<section class="card"><h3>What to practise</h3><ol class="todo">${top.map(k => `<li><strong>${esc(CATS[k].name)}</strong> (${r.cats[k]}\u00d7). ${esc(CATS[k].tip)}</li>`).join('')}</ol></section>`;
}
function onMoment(e) {
  if (e.target.id === 'again') { newGame(); boardEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const b = e.target.closest('[data-moment]'); if (!b || !review.result) return;
  const n = +b.dataset.moment, r = review.result;
  resetJobs(); editing = null; showEditor(false);
  S.mode = 'free'; S.drill = null; S.demo = null; S.start = r.start; S.moves = r.moves.slice(0, n - 1); S.user = r.color; S.flip = r.color === 1;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === 'free')));
  $('playopts').hidden = true; S.ended = false; postKey = ''; $('postgame').innerHTML = ''; rebuild(); setTab('play'); afterChange();
  reveal = true; renderCoach();
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('revout').addEventListener('click', onMoment);
$('postgame').addEventListener('click', onMoment);
// review the game you just played against the computer, right under the board panel
let postKey = '';
function startPostReview() {
  const k = key() + (S.ended ? '|end' : '');
  if (postKey === k) return;
  if (review.running) { review.gen++; review.running = false; }
  postKey = k;
  const start = S.start, moves = S.moves.slice(), color = S.user, el = $('postgame');
  el.innerHTML = '<section class="card"><p class="muted" id="postpct">The coach is going through your game\u2026 0%</p><div class="prog"><i id="postbar"></i></div></section>';
  const g = ++review.gen; review.running = true;
  const total = moves.length + 1; let done = 0;
  const step = n => {
    if (g !== review.gen || postKey !== k) return;
    if (n > moves.length) {
      review.running = false;
      const r = summarise(start, moves, color);
      if (S.mode === 'online' && ON.game) r.result = onlineResultText().replace(/\.$/, '');
      else if (S.timeout != null) r.result = S.timeout === S.user ? 'Lost on time' : 'Won on time';
      else if (!r.result && S.ended) r.result = 'You stopped the game';
      r.kind = S.mode === 'online' ? 'friend' : 'computer';
      r.opp = S.mode === 'online' ? oppName() : S.botStyle ? S.botStyle.name + ' bot' : 'Computer · ' + (LEVELS[Math.min(S.level, LEVELS.length - 1)] || LEVELS[0]).name;
      r.tc = CLK.tc ? tcLabel(CLK.tc) : 'No clock';
      review.result = r; saveReview(r); try { window.CCPool?.contribute(start, moves, E, { onlySide: color, winner: resultWinner(r.result, color) }); } catch (e) {} renderReview(r, el, true); renderPatterns(); enterReview(r, moves.length); return;
    }
    const kk = rKey(start, moves, n);
    const tick = () => { done++; const pc = Math.round(done / total * 100); const a = $('postpct'), b = $('postbar'); if (a) a.textContent = `The coach is going through your game\u2026 ${pc}%`; if (b) b.style.width = pc + '%'; step(n + 1); };
    if (cache.has(kk) && cache.get(kk).best !== undefined) { tick(); return; }
    const p = new E.Pos(start); for (const u of moves.slice(0, n)) p.make(p.fromUci(u));
    const st = p.status();
    if (st) { cache.set(kk, { score: st === 'checkmate' ? -E.MATE : 0, best: '', pv: [], over: st }); tick(); return; }
    jobs.push({ id: ++jobId, job: 'analyze', start, moves: moves.slice(0, n), time: 400, cb: r => { if (g !== review.gen) return; cache.set(kk, r); tick(); } });
    runNext();
  };
  step(0);
}
// ---- weekly coach report: this week against last week ----
function weeklyReport() {
  const DAY = 864e5, now = Date.now(), list = loadReviews().filter(g => g.ts && g.items);
  const wk = list.filter(g => now - g.ts < 7 * DAY), prev = list.filter(g => now - g.ts >= 7 * DAY && now - g.ts < 14 * DAY);
  if (!wk.length) return null;
  const avg = (l, f) => l.length ? l.reduce((a, g) => a + f(g), 0) / l.length : null;
  const acc = avg(wk, g => g.accuracy), pacc = avg(prev, g => g.accuracy);
  const bl = avg(wk, g => (g.counts?.Blunder || 0) + (g.counts?.['Missed mate'] || 0)), pbl = avg(prev, g => (g.counts?.Blunder || 0) + (g.counts?.['Missed mate'] || 0));
  const wins = wk.filter(g => /^(you )?won/i.test(g.result || '')).length;
  const cats = {}; for (const g of wk) for (const k in (g.cats || {})) cats[k] = (cats[k] || 0) + g.cats[k];
  const top = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
  const phases = { opening: 0, middle: 0, end: 0 }; for (const g of wk) for (const k in (g.phases || {})) phases[k] += g.phases[k];
  const weakPhase = Object.keys(phases).sort((a, b) => phases[b] - phases[a])[0];
  const better = [];
  if (pacc != null && acc > pacc + 1) better.push(`Your accuracy went up from ${Math.round(pacc)}% to ${Math.round(acc)}%.`);
  if (pbl != null && bl < pbl - 0.2) better.push(`Fewer big mistakes: ${bl.toFixed(1)} a game, down from ${pbl.toFixed(1)}.`);
  if (wins) better.push(`You won ${wins} of ${wk.length} game${wk.length === 1 ? '' : 's'}.`);
  if (!better.length) better.push(pacc == null ? `You played ${wk.length} game${wk.length === 1 ? '' : 's'} this week. Next week the coach can compare.` : `Accuracy ${Math.round(acc)}% this week (${Math.round(pacc)}% last week). Keep going.`);
  const practise = [];
  if (top[0]) practise.push({ text: CATS[top[0]].tip, btn: '<button type="button" data-wk="mine">Fix your own mistakes</button>' });
  if (weakPhase === 'opening' && phases.opening) practise.push({ text: 'Most of your mistakes come in the opening. Drill the lines where you go wrong.', btn: '<button type="button" data-wk="open">Opening trainer</button>' });
  else if (weakPhase === 'end' && phases.end) practise.push({ text: 'Most of your mistakes come in the endgame. Win the basic endings against the computer.', btn: '<button type="button" data-wk="end">Endgame trainer</button>' });
  else practise.push({ text: 'Most of your mistakes come in the middlegame. Every move, check what your opponent is threatening first.', btn: '<button type="button" data-wk="daily">Daily challenge</button>' });
  if (top[1]) practise.push({ text: CATS[top[1]].tip, btn: '' });
  if (practise.length < 3) practise.push({ text: 'Play one longer game against the computer on Hard and review it slowly.', btn: '<button type="button" data-wk="play">Play the computer</button>' });
  return { games: wk.length, acc: Math.round(acc), pacc: pacc == null ? null : Math.round(pacc), better, worst: top[0] ? `${CATS[top[0]].name} (${cats[top[0]]} time${cats[top[0]] === 1 ? '' : 's'})` : 'None worth mentioning', practise: practise.slice(0, 3) };
}
function renderWeekly() {
  const el = $('weekout'); if (!el) return;
  const w = weeklyReport();
  if (!w) { el.innerHTML = ''; return; }
  el.innerHTML = `<section class="card week"><span class="lbl">\u{1F4C5} Your weekly coach report</span><h3>${w.games} game${w.games === 1 ? '' : 's'} this week \u00b7 ${w.acc}% accuracy${w.pacc != null ? ` <small class="${w.acc >= w.pacc ? 'good' : 'bad'}">${w.acc >= w.pacc ? '\u25B2' : '\u25BC'} ${Math.abs(w.acc - w.pacc)}</small>` : ''}</h3>
    <p class="small"><b>What got better</b></p><ul>${w.better.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    <p class="small"><b>Your most common mistake</b><br>${esc(w.worst)}</p>
    <p class="small"><b>Three things to practise next week</b></p><ol class="wkpr">${w.practise.map(x => `<li>${esc(x.text)} ${x.btn}</li>`).join('')}</ol></section>`;
}
$('weekout').addEventListener('click', e => {
  const b = e.target.closest('[data-wk]'); if (!b) return;
  const a = b.dataset.wk;
  if (a === 'play') { setMode('play'); setTab('play'); return; }
  setTab('mates');
  const id = { mine: 'mypuzzles', open: 'openingsout', end: 'endings', daily: 'dailyout' }[a];
  setTimeout(() => $(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
});
function renderPatterns() {
  renderWeekly();
  const list = loadReviews();
  if (!list.length) { $('patternsout').innerHTML = '<p class="muted">Review a game to start building your profile. After a few games you\u2019ll see which mistakes you repeat.</p>'; return; }
  const cats = {}, phases = { opening: 0, middle: 0, end: 0 }, counts = { Blunder: 0, Mistake: 0, 'Missed mate': 0 };
  let acc = 0;
  for (const g of list) { acc += g.accuracy; for (const k in g.cats) cats[k] = (cats[k] || 0) + g.cats[k]; for (const k in g.phases) phases[k] += g.phases[k]; for (const k in counts) counts[k] += g.counts[k] || 0; }
  const n = list.length, top = Object.keys(cats).sort((a, b) => cats[b] - cats[a]);
  const worstPhase = Object.keys(phases).sort((a, b) => phases[b] - phases[a])[0];
  const trend = list.slice(0, 10).reverse().map(g => g.accuracy);
  $('patternsout').innerHTML = `<section class="card"><div class="stats"><div><p class="acc">${Math.round(acc / n)}%</p><span class="lbl">average accuracy</span></div><div><p class="acc">${(counts.Blunder / n).toFixed(1)}</p><span class="lbl">blunders per game</span></div><div><p class="acc">${n}</p><span class="lbl">games reviewed</span></div></div>
    ${trend.length > 1 ? `<div class="trend" aria-label="Accuracy in your last games">${trend.map(a => `<i style="height:${Math.max(6, a)}%" title="${a}%"></i>`).join('')}</div><p class="small">Accuracy in your last ${trend.length} reviewed games, oldest first.</p>` : ''}</section>
    <section class="card"><h3>Mistakes you repeat</h3>${bars(cats, Object.fromEntries(Object.entries(CATS).map(([k, v]) => [k, v.name])), 'badbar')}</section>
    <section class="card"><h3>Where they happen</h3>${bars(phases, PHASES)}</section>
    ${top.length ? `<section class="card sug"><span class="lbl">What to work on</span><ol class="todo">${top.slice(0, 3).map(k => `<li><strong>${esc(CATS[k].name)}.</strong> ${esc(CATS[k].tip)}</li>`).join('')}${phases[worstPhase] ? `<li><strong>Your ${PHASES[worstPhase].toLowerCase()} needs the most care.</strong> ${worstPhase === 'opening' ? 'Read the opening rules in Learn and watch the traps in Checkmates.' : worstPhase === 'end' ? 'Practise the endgame drills until mating with a rook or queen is automatic.' : 'Slow down in complicated positions and check every capture before you move.'}</li>` : ''}</ol></section>` : ''}
    <button type="button" id="clearrev">Clear my history (starred games stay)</button>`;
}
$('patternsout').addEventListener('click', e => { if (e.target.id === 'clearrev') { const keep = loadReviews().filter(g => g.saved); try { localStorage.setItem('cc-reviews', JSON.stringify(keep)); } catch (er) {} window.CCAccount?.changed(); renderPatterns(); } });
document.querySelectorAll('[data-revcolor]').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('[data-revcolor]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
const revColor = () => +(document.querySelector('[data-revcolor][aria-pressed=true]')?.dataset.revcolor || 0);
$('revpaste').addEventListener('click', () => {
  const g = parseGame($('pgn').value || '');
  if (g.error) { $('revmsg').textContent = g.error; return; }
  startReview(g.start, g.moves, revColor());
});
$('revboard').addEventListener('click', () => {
  const color = S.mode === 'free' ? revColor() : S.user;
  startReview(S.start, S.moves.slice(), color);
});
renderPatterns();

// ================= import games from Chess.com / Lichess =================
const IMP = { site: localStorage.getItem('cc-imp-site') || 'chesscom', games: [] };
const impDone = () => { try { return JSON.parse(localStorage.getItem('cc-imported') || '{}'); } catch (e) { return {}; } };
function impSiteButtons() { document.querySelectorAll('[data-impsite]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.impsite === IMP.site))); }
document.querySelectorAll('[data-impsite]').forEach(b => b.addEventListener('click', () => { IMP.site = b.dataset.impsite; localStorage.setItem('cc-imp-site', IMP.site); impSiteButtons(); }));
$('impuser').value = localStorage.getItem('cc-imp-user') || '';
impSiteButtons();
async function fetchChessCom(user) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`;
  const a = await fetch(base); if (a.status === 404) throw new Error('No Chess.com player with that username.'); if (!a.ok) throw new Error('Chess.com didn\u2019t answer. Try again in a minute.');
  const months = ((await a.json()).archives || []).slice(-2).reverse();
  let games = [];
  for (const url of months) { const r = await fetch(url); if (!r.ok) continue; games = games.concat(((await r.json()).games || []).reverse()); if (games.length >= 15) break; }
  return games.filter(g => g.rules === 'chess' && g.pgn).slice(0, 15).map(g => {
    const me = g.white.username.toLowerCase() === user.toLowerCase() ? 0 : 1, mine = me ? g.black : g.white, opp = me ? g.white : g.black;
    const res = mine.result === 'win' ? 'Won' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(mine.result) ? 'Draw' : 'Lost';
    return { id: 'c:' + (g.uuid || g.url), pgn: g.pgn, color: me, opp: opp.username, result: res === 'Draw' ? 'Draw' : `${res}${opp.result === 'checkmated' || mine.result === 'checkmated' ? ' by checkmate' : mine.result === 'timeout' || opp.result === 'timeout' ? ' on time' : mine.result === 'resigned' || opp.result === 'resigned' ? ' by resignation' : ''}`, when: g.end_time * 1000, tc: g.time_class || '' };
  });
}
async function fetchLichess(user) {
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=15&pgnInJson=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`, { headers: { Accept: 'application/x-ndjson' } });
  if (r.status === 404) throw new Error('No Lichess player with that username.'); if (!r.ok) throw new Error('Lichess didn\u2019t answer. Try again in a minute.');
  const lines = (await r.text()).split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  return lines.filter(g => g.variant === 'standard' && g.pgn).map(g => {
    const wn = (g.players.white.user || {}).name || 'Anonymous', bn = (g.players.black.user || {}).name || 'Anonymous';
    const me = wn.toLowerCase() === user.toLowerCase() ? 0 : 1, myc = me ? 'black' : 'white';
    const how = { mate: ' by checkmate', resign: ' by resignation', outoftime: ' on time', timeout: ' on time' }[g.status] || '';
    return { id: 'l:' + g.id, pgn: g.pgn, color: me, opp: me ? wn : bn, result: !g.winner ? 'Draw' : (g.winner === myc ? 'Won' : 'Lost') + how, when: g.createdAt, tc: g.speed || '' };
  });
}
function renderImports() {
  const done = impDone();
  $('implist').innerHTML = IMP.games.length ? `<ul class="implist">${IMP.games.map((g, i) => `<li><span><b>${g.color ? '\u265A' : '\u2654'} vs ${esc(g.opp)}</b><small class="muted">${esc(g.result)}${g.tc ? ' \u00b7 ' + esc(g.tc) : ''} \u00b7 ${new Date(g.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></span>${done[g.id] ? '<button type="button" disabled>\u2713 Reviewed</button>' : `<button type="button" data-imp="${i}">Review</button>`}</li>`).join('')}</ul>${IMP.games.some(g => !done[g.id]) ? '<button type="button" id="impall">Review all new games</button>' : ''}` : '';
}
function reviewImport(i, then) {
  const g = IMP.games[i]; if (!g) return;
  const pg = parseGame(g.pgn);
  if (pg.error) { $('impmsg').textContent = `Couldn\u2019t read your game vs ${g.opp}: ${pg.error}`; if (then) setTimeout(then, 1500); return; }
  const site = g.id[0] === 'c' ? 'Chess.com' : 'Lichess';
  const ok = startReview(pg.start, pg.moves, g.color, { kind: 'import', opp: `${g.opp} (${site})`, result: g.result, tc: g.tc }, () => {
    const d = impDone(); d[g.id] = Date.now(); try { localStorage.setItem('cc-imported', JSON.stringify(d)); } catch (e) {}
    try { window.CCPool?.contribute(pg.start, pg.moves, E, { winner: resultWinner(g.result, g.color) }); } catch (e) {}
    renderImports(); if (then) then();
  });
  if (!ok) $('impmsg').textContent = 'The coach is still busy with another review. Try again in a moment.';
  else $('impmsg').textContent = `Reviewing your game vs ${g.opp}\u2026`;
}
$('implist').addEventListener('click', e => {
  const b = e.target.closest('[data-imp]'); if (b) { reviewImport(+b.dataset.imp); return; }
  if (e.target.id === 'impall') {
    const todo = IMP.games.map((g, i) => i).filter(i => !impDone()[IMP.games[i].id]);
    const next = () => { const i = todo.shift(); if (i == null) { $('impmsg').textContent = 'All your new games are reviewed. Your patterns, puzzles and progress are updated.'; return; } reviewImport(i, next); };
    next();
  }
});
$('impform').addEventListener('submit', async e => {
  e.preventDefault();
  const user = $('impuser').value.trim(); if (!/^[\w-]{2,30}$/.test(user)) { $('impmsg').textContent = 'Type your username first.'; return; }
  localStorage.setItem('cc-imp-user', user); $('impmsg').textContent = 'Looking for your games\u2026'; $('implist').innerHTML = '';
  try {
    IMP.games = IMP.site === 'lichess' ? await fetchLichess(user) : await fetchChessCom(user);
    $('impmsg').textContent = IMP.games.length ? `Found your last ${IMP.games.length} games. Pick one to review, or review them all.` : 'No standard games found for that username yet.';
    renderImports();
  } catch (er) { $('impmsg').textContent = er.message && !/fetch/i.test(er.message) ? er.message : 'Couldn\u2019t reach the site. Check your connection and try again.'; }
});

// ================= puzzles: your own mistakes + the daily challenge =================
const PZ = { kind: '', list: [], i: 0, tries: 0, t0: 0, solved: false, failed: false, wrong: '', hint: false, locked: false };
const pzLoad = () => { try { return JSON.parse(localStorage.getItem('cc-pz') || '{}'); } catch (e) { return {}; } };
const pzSave = o => { try { localStorage.setItem('cc-pz', JSON.stringify(o)); } catch (e) {} window.CCAccount?.changed?.(); };
const sanClean = s => String(s || '').replace(/[+#!?]/g, '');
// every Mistake, Blunder or Missed mate you made in a reviewed game becomes a puzzle
function myPuzzles() {
  const out = [], seen = new Set();
  for (const g of loadReviews()) {
    if (!g.moves || !g.items) continue;
    for (const c of g.items) {
      if (!c.best || !c.uci || c.best === c.uci || !['Mistake', 'Blunder', 'Missed mate'].includes(c.label)) continue;
      const p = new E.Pos(g.start); let ok = true;
      for (const u of g.moves.slice(0, c.n - 1)) { const m = p.fromUci(u); if (!m) { ok = false; break; } p.make(m); }
      if (!ok || !p.fromUci(c.best)) continue;
      const fen = p.fen(); if (seen.has(fen)) continue; seen.add(fen);
      out.push({ id: (g.ts || 0) + ':' + c.n, fen, best: [c.best], played: c.san, bestSan: c.bestSan, label: c.label, why: c.why, opp: g.kind === 'screen' ? 'your opponent' : g.opp || 'the computer', when: g.ts ? new Date(g.ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : (g.date || ''), ts: g.ts || 0 });
    }
  }
  return out.sort((a, b) => b.ts - a.ts);
}
// the daily challenge: the same position for everyone, changes at midnight UTC
function dailyDate() { return new Date().toISOString().slice(0, 10); }
function dailyPuzzle(date = dailyDate()) {
  const list = window.CC_DAILY || []; if (!list.length) return null;
  const n = Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5);
  const [fen, bms] = list[((n * 37) % list.length + list.length) % list.length];
  const p = new E.Pos(fen); const best = [];
  for (const m of p.legal()) if (bms.some(b => sanClean(b) === sanClean(p.san(m)))) best.push(p.uci(m));
  return { id: 'daily:' + date, date, fen, best, bestSan: bms.join(' or ') };
}
const dailyLoad = () => { try { return JSON.parse(localStorage.getItem('cc-daily') || '{}'); } catch (e) { return {}; } };
function dailyRecord(r) {
  const d = dailyLoad(); d.results = d.results || {};
  if (d.results[r.date]) return d;
  d.results[r.date] = { solved: r.solved, tries: r.tries, ms: r.ms };
  const y = new Date(Date.parse(r.date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  if (r.solved) { d.streak = d.last === y ? (d.streak || 0) + 1 : 1; d.last = r.date; d.best = Math.max(d.best || 0, d.streak); }
  else d.streak = 0;
  const keys = Object.keys(d.results).sort(); while (keys.length > 60) delete d.results[keys.shift()];
  try { localStorage.setItem('cc-daily', JSON.stringify(d)); } catch (e) {}
  window.CCAccount?.changed?.();
  window.CCDaily?.submit({ date: r.date, solved: r.solved, tries: r.tries, ms: r.ms, streak: d.streak || 0 });
  return d;
}
function startPuzzle(kind, list, i = 0) {
  const z = list[i]; if (!z) return;
  rvStop?.(); resetJobs(); editing = null; showEditor(false);
  Object.assign(PZ, { kind, list, i, tries: 0, t0: Date.now(), solved: false, failed: false, wrong: '', hint: false, locked: false });
  S.mode = 'puzzle'; S.drill = null; S.demo = null; S.ended = false; S.start = z.fen; S.moves = []; rebuild();
  S.user = z.line ? z.color : pos.side; S.flip = S.user === 1;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true; clockReset(null);
  setTab('play'); afterChange();
  if (z.line && pos.side !== S.user) { PZ.locked = true; setTimeout(() => { PZ.locked = false; const m = pos.fromUci(z.line[0]); if (m && S.mode === 'puzzle') doMove(m); }, 500); }
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function puzzleMoved() {
  const z = PZ.list[PZ.i]; const u = S.moves[S.moves.length - 1];
  if (PZ.kind === 'guess') { guessMoved(z, u); return; }
  if (z.line) {
    if ((pos.side ^ 1) !== S.user) return; // the coach's move in the line
    const idx = S.moves.length - 1;
    if (u === z.line[idx]) {
      PZ.wrong = '';
      if (S.moves.length >= z.line.length) { PZ.solved = true; finishPuzzle(true); return; }
      PZ.locked = true; setTimeout(() => { if (S.mode !== 'puzzle') return; PZ.locked = false; const m = pos.fromUci(z.line[S.moves.length]); if (m) doMove(m); }, 450);
      return;
    }
    const p0 = new E.Pos(z.fen); for (const x of S.moves.slice(0, -1)) p0.make(p0.fromUci(x)); const mm = p0.fromUci(u);
    PZ.tries++; PZ.wrong = mm ? p0.san(mm) : u; PZ.locked = true;
    setTimeout(() => { if (S.mode !== 'puzzle') return; S.moves.pop(); rebuild(); PZ.locked = false; afterChange(); }, 700);
    return;
  }
  const p0 = new E.Pos(z.fen); const m = p0.fromUci(u);
  const mate = (() => { const q = new E.Pos(z.fen); q.make(q.fromUci(u)); return q.status() === 'checkmate'; })();
  if (z.best.includes(u) || mate) {
    PZ.solved = true; finishPuzzle(true); return;
  }
  PZ.tries++; PZ.wrong = m ? p0.san(m) : u; PZ.locked = true;
  if (PZ.kind === 'daily' && PZ.tries >= 3) { PZ.failed = true; finishPuzzle(false); }
  setTimeout(() => { if (S.mode !== 'puzzle') return; S.moves = []; rebuild(); PZ.locked = false; afterChange(); }, 700);
}
// ---- guess the move: play through a famous game as the winner ----
const guessLoad = () => { try { return JSON.parse(localStorage.getItem('cc-guess') || '{}') || {}; } catch (e) { return {}; } };
function famousList() {
  return (window.CC_FAMOUS || []).map(f => { const g = parseGame(f.pgn); return g.error ? null : { ...f, fen: E.START, line: g.moves, color: f.side, best: [g.moves[g.moves.length - 1]], max: 3 * g.moves.filter((x, i) => i % 2 === f.side).length }; }).filter(Boolean);
}
function startGuess(id) {
  const list = famousList(), i = list.findIndex(f => f.id === id); if (i < 0) return;
  PZ.score = 0; PZ.last = null; PZ.auto = false;
  startPuzzle('guess', list, i);
}
function guessMoved(z, u) {
  if ((pos.side ^ 1) !== S.user) return; // the other side's move in the game
  const idx = S.moves.length - 1;
  const p0 = new E.Pos(z.fen); for (const x of S.moves.slice(0, -1)) p0.make(p0.fromUci(x));
  if (PZ.auto || u === z.line[idx]) {
    const san = p0.san(p0.fromUci(z.line[idx]));
    const pts = PZ.auto ? 0 : PZ.tries === 0 && !PZ.hint ? 3 : 1;
    PZ.score += pts; PZ.last = { ok: !PZ.auto, pts, san }; PZ.auto = false; PZ.tries = 0; PZ.hint = false; PZ.wrong = '';
    if (S.moves.length >= z.line.length) {
      PZ.solved = true; const o = guessLoad(); o[z.id] = Math.max(o[z.id] || 0, PZ.score); try { localStorage.setItem('cc-guess', JSON.stringify(o)); } catch (e) {} window.CCAccount?.changed?.();
      renderPuzzleLists(); return;
    }
    PZ.locked = true; setTimeout(() => { if (S.mode !== 'puzzle' || PZ.kind !== 'guess') return; PZ.locked = false; const m = pos.fromUci(z.line[S.moves.length]); if (m) doMove(m); }, 650);
    return;
  }
  const mm = p0.fromUci(u); PZ.tries++; PZ.wrong = mm ? p0.san(mm) : u; PZ.last = null; PZ.locked = true;
  setTimeout(() => {
    if (S.mode !== 'puzzle') return; S.moves.pop(); rebuild(); PZ.locked = false;
    if (PZ.tries >= 2) guessReveal(); else afterChange();
  }, 700);
}
function guessReveal() { const z = PZ.list[PZ.i]; const m = pos.fromUci(z.line[S.moves.length]); if (!m) return; PZ.auto = true; doMove(m); }
function renderGuess(z) {
  const who = z.side ? z.black : z.white, done = S.moves.filter((x, i) => i % 2 === z.side).length, total = z.line.filter((x, i) => i % 2 === z.side).length;
  let h = `<section class="card drillinfo"><span class="lbl">\u{1F3AF} Guess the move \u00b7 ${esc(z.name)} (${z.year})</span><h3>You are ${esc(who)}, playing ${z.side ? 'Black' : 'White'}</h3><p class="muted">${esc(z.story)} Find each move ${esc(who.split(' ').pop())} played: 3 points first try, 1 point on the second try or after a hint.</p><p><b>Score ${PZ.score}</b> <span class="muted">of ${z.max} \u00b7 move ${Math.min(done + 1, total)} of ${total}</span></p></section>`;
  if (PZ.solved) {
    const best = guessLoad()[z.id] || PZ.score, pct = Math.round(PZ.score * 100 / z.max);
    h += `<section class="card fb great"><h3>Game over: ${PZ.score} of ${z.max} points (${pct}%)</h3><p>${pct >= 70 ? 'You think like a master.' : pct >= 40 ? 'Good instincts. Play it again and beat your score.' : 'These players were brilliant. Try again now you know the ideas.'} Your best: ${best}.</p><div class="row"><button type="button" class="primary" id="gsagain">Play it again</button><button type="button" id="pzback">More games</button></div></section>`;
    return h;
  }
  if (PZ.last) h += `<section class="card fb ${PZ.last.ok ? 'great' : 'meh'}"><p>${PZ.last.ok ? `\u2713 Yes, ${esc(PZ.last.san)}! +${PZ.last.pts}` : `${esc(who.split(' ').pop())} played <b>${esc(PZ.last.san)}</b>.`}</p></section>`;
  if (PZ.wrong) h += `<section class="card fb meh"><p><b>${esc(PZ.wrong)}</b> isn\u2019t what was played. One more try for 1 point.</p></section>`;
  h += `<section class="card"><div class="row">${!PZ.hint ? '<button type="button" id="gshint">Hint (1 point)</button>' : `<p>${esc(puzzleHintText(z))}</p>`}<button type="button" id="gsshow">Show the move</button><button type="button" id="pzback">Stop</button></div></section>`;
  return h;
}
function renderGuessList() {
  const el = $('guessout'); if (!el) return;
  const best = guessLoad();
  el.innerHTML = famousList().map(f => `<article class="opline"><div><b>${esc(f.name)}</b> <span class="small muted">${esc(f.white)} vs ${esc(f.black)}, ${f.year} \u00b7 you play ${f.side ? 'Black' : 'White'}</span><p class="small">${best[f.id] != null ? `Your best: ${best[f.id]} of ${f.max}` : esc(f.story)}</p></div><button type="button" data-guess="${f.id}">${best[f.id] != null ? 'Play again' : 'Play'}</button></article>`).join('');
}
document.addEventListener('click', e => { const g = e.target.closest('[data-guess]'); if (g) startGuess(g.dataset.guess); });
function finishPuzzle(ok) {
  const z = PZ.list[PZ.i];
  if (PZ.kind === 'mine' || PZ.kind === 'line') { const o = pzLoad(); o.solved = o.solved || {}; o.failed = o.failed || {}; if (ok && !PZ.failed) o.solved[z.id] = Date.now(); else o.failed[z.id] = (o.failed[z.id] || 0) + 1; o.count = (o.count || 0) + (ok && !PZ.failed ? 1 : 0); pzSave(o); }
  if (PZ.kind === 'daily') dailyRecord({ date: z.date, solved: ok, tries: PZ.tries + (ok ? 1 : 0), ms: Date.now() - PZ.t0 });
  window.CCBadgeCheck?.();
  renderPuzzleLists();
}
function puzzleHintText(z) {
  if (z.line) { const p = new E.Pos(z.fen); for (const x of S.moves) p.make(p.fromUci(x)); const m = p.fromUci(z.line[S.moves.length] || ''); return m ? `Move your ${NAMES[p.b[E.mFrom(m)] & 7] || 'piece'} on ${z.line[S.moves.length].slice(0, 2)}.` : ''; }
  const p = new E.Pos(z.fen); const m = p.fromUci(z.best[0]); if (!m) return '';
  return `Move your ${NAMES[p.b[E.mFrom(m)] & 7] || 'piece'} on ${z.best[0].slice(0, 2)}.`;
}
function renderPuzzle() {
  const z = PZ.list[PZ.i]; if (!z) return;
  if (PZ.kind === 'guess') { $('coach').innerHTML = renderGuess(z); return; }
  const side = new E.Pos(z.fen).side ? 'Black' : 'White';
  let h = '';
  if (PZ.kind === 'daily') h += `<section class="card drillinfo"><span class="lbl">Daily challenge \u00b7 ${esc(z.date)}</span><h3>${side} to play and win</h3><p class="muted">Same puzzle for everyone today. You get 3 tries; your friends see how you did.</p></section>`;
  else if (PZ.kind === 'line') h += `<section class="card drillinfo"><span class="lbl">Opening trainer ${PZ.i + 1} of ${PZ.list.length}</span><h3>${esc(z.name)} as ${z.color ? 'Black' : 'White'}</h3><p class="muted">Play your moves; the coach plays the other side. At move ${Math.floor((z.line.length - 1) / 2) + 1} you played <b>${esc(z.played)}</b> before. Find the better move.</p><p class="small muted">${Math.max(0, Math.ceil((z.line.length - S.moves.length) / 2))} of your moves to go.</p></section>`;
  else h += `<section class="card drillinfo"><span class="lbl">Fix your mistake ${PZ.i + 1} of ${PZ.list.length}</span><h3>${side} to play. Find the best move.</h3><p class="muted">From your game vs ${esc(z.opp)}${z.when ? ' on ' + esc(z.when) : ''}. You played <b>${esc(z.played)}</b> here (${esc(z.label.toLowerCase())}).</p></section>`;
  if (PZ.solved || PZ.failed) {
    const p = new E.Pos(z.fen); if (z.line) for (const x of z.line.slice(0, -1)) p.make(p.fromUci(x)); const m = p.fromUci(z.best[0]);
    const why = m ? E.explain(p, m, {}).slice(0, 2).join(' ') : '';
    h += `<section class="card fb ${PZ.solved ? 'great' : 'meh'}"><h3>${PZ.solved ? (PZ.tries ? 'Solved!' : 'Solved first try!') : 'Out of tries'}</h3><p>The best move is <b>${esc(z.bestSan || (m ? p.san(m) : ''))}</b>. ${esc(z.why || why)}</p>
      <div class="row">${PZ.kind !== 'daily' && PZ.i + 1 < PZ.list.length ? '<button type="button" class="primary" id="pznext">Next</button>' : ''}${PZ.kind !== 'daily' && !PZ.solved ? '<button type="button" id="pzagain">Try again</button>' : ''}<button type="button" id="pzback">Back to puzzles</button></div></section>`;
  } else {
    if (PZ.wrong) h += `<section class="card fb meh"><p><b>${esc(PZ.wrong)}</b> isn\u2019t it. ${PZ.kind === 'daily' ? `${3 - PZ.tries} ${3 - PZ.tries === 1 ? 'try' : 'tries'} left.` : 'Try again.'}</p></section>`;
    h += `<section class="card"><div class="row">${!PZ.hint ? '<button type="button" id="pzhint">Hint</button>' : `<p>${esc(puzzleHintText(z))}</p>`}${PZ.kind !== 'daily' ? '<button type="button" id="pzshow">Show the answer</button>' : '<button type="button" id="pzgive">Give up</button>'}</div></section>`;
  }
  $('coach').innerHTML = h;
}
$('coach').addEventListener('click', e => {
  if (S.mode !== 'puzzle') return;
  const id = e.target.id;
  if (id === 'pzhint') { PZ.hint = true; if (PZ.kind === 'daily') PZ.tries = Math.max(PZ.tries, 1); renderCoach(); }
  else if (id === 'pzshow') { PZ.failed = true; finishPuzzle(false); afterChange(); }
  else if (id === 'gshint') { PZ.hint = true; renderCoach(); }
  else if (id === 'gsshow') { if (!PZ.locked) guessReveal(); }
  else if (id === 'gsagain') startGuess(PZ.list[PZ.i].id);
  else if (id === 'pzgive') { PZ.failed = true; finishPuzzle(false); afterChange(); }
  else if (id === 'pznext') startPuzzle(PZ.kind, PZ.list, PZ.i + 1);
  else if (id === 'pzagain') startPuzzle(PZ.kind, PZ.list, PZ.i);
  else if (id === 'pzback') { setTab('mates'); $('p-mates').scrollIntoView({ block: 'start' }); }
});
function renderPuzzleLists() {
  try { renderOpenings(); } catch (e) {}
  try { renderGuessList(); } catch (e) {}
  const dz = dailyPuzzle(), d = dailyLoad(), done = dz && d.results && d.results[dz.date];
  if ($('dailyout') && dz) {
    $('dailyout').innerHTML = `<article class="pat daily"><div class="mini">${miniBoard(dz.fen)}</div><div><h3>${new E.Pos(dz.fen).side ? 'Black' : 'White'} to play and win</h3>
      <p class="muted">${done ? (done.solved ? `Solved today in ${done.tries} ${done.tries === 1 ? 'try' : 'tries'} (${Math.round(done.ms / 1000)} s).` : 'Not solved today. New puzzle at midnight UTC.') : 'One puzzle a day, the same for everyone. 3 tries.'}${d.streak ? ` \u{1F525} ${d.streak}-day puzzle streak.` : ''}</p>
      <button type="button" class="${done ? '' : 'primary'}" id="pzdaily">${done ? 'See it again' : 'Solve today\u2019s puzzle'}</button><div id="dailyboard" class="dailyboard"></div></div></article>`;
    window.CCDaily?.board(dz.date);
  }
  if ($('mypuzzles')) {
    const all = myPuzzles(), o = pzLoad(), todo = all.filter(z => !(o.solved || {})[z.id]);
    $('mypuzzles').innerHTML = all.length ? `<p class="muted">${todo.length ? `${todo.length} position${todo.length === 1 ? '' : 's'} from your games where you went wrong. Find the move you missed.` : 'You\u2019ve fixed every mistake from your games. Play more games for new puzzles.'} Solved so far: ${Object.keys(o.solved || {}).length}.</p>
      <div class="row">${todo.length ? `<button type="button" class="primary" id="pzmine">Start (${Math.min(5, todo.length)} puzzle${Math.min(5, todo.length) === 1 ? '' : 's'})</button>` : ''}${all.length - todo.length ? `<button type="button" id="pzredo">Redo solved ones</button>` : ''}</div>`
      : '<p class="muted">Play a game against the computer or a friend. Every mistake you make turns into a puzzle here, so you practise exactly what you get wrong.</p>';
  }
}
document.addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'pzdaily') { const dz = dailyPuzzle(); const d = dailyLoad(); if (dz) { startPuzzle('daily', [dz], 0); if (d.results && d.results[dz.date]) { PZ.solved = d.results[dz.date].solved; PZ.failed = !PZ.solved; renderCoach(); } } }
  else if (id === 'pzmine') { const o = pzLoad(); startPuzzle('mine', myPuzzles().filter(z => !(o.solved || {})[z.id]).slice(0, 5), 0); }
  else if (id === 'pzredo') { const o = pzLoad(); startPuzzle('mine', myPuzzles().filter(z => (o.solved || {})[z.id]), 0); }
});

// ================= opening trainer =================
const OPENINGS = [
  ['e4 e5 Nf3 Nc6 Bb5', 'Ruy Lopez'], ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Italian Game'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Two Knights Defence'], ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'],
  ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'], ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Four Knights Game'], ['e4 e5 Nf3 Nf6', 'Petrov Defence'], ['e4 e5 Nf3 d6', 'Philidor Defence'],
  ['e4 e5 Nf3', 'King\u2019s Knight Opening'], ['e4 e5 f4', 'King\u2019s Gambit'], ['e4 e5 Nc3', 'Vienna Game'], ['e4 e5 Bc4', 'Bishop\u2019s Opening'], ['e4 e5 Qh5', 'Early queen attack (Wayward Queen)'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Sicilian, Najdorf'], ['e4 c5 Nc3', 'Sicilian, Closed'], ['e4 c5 c3', 'Sicilian, Alapin'], ['e4 c5', 'Sicilian Defence'],
  ['e4 e6', 'French Defence'], ['e4 c6', 'Caro-Kann Defence'], ['e4 d5', 'Scandinavian Defence'], ['e4 d6', 'Pirc Defence'], ['e4 g6', 'Modern Defence'], ['e4 Nf6', 'Alekhine Defence'], ['e4 Nc6', 'Nimzowitsch Defence'], ['e4', 'King\u2019s Pawn Opening'],
  ['d4 d5 c4 e6', 'Queen\u2019s Gambit Declined'], ['d4 d5 c4 dxc4', 'Queen\u2019s Gambit Accepted'], ['d4 d5 c4 c6', 'Slav Defence'], ['d4 d5 c4', 'Queen\u2019s Gambit'],
  ['d4 d5 Bf4', 'London System'], ['d4 Nf6 Bf4', 'London System'], ['d4 d5 Nf3 Nf6 Bf4', 'London System'],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4', 'King\u2019s Indian Defence'], ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defence'], ['d4 Nf6 c4 e6 Nf3 b6', 'Queen\u2019s Indian Defence'], ['d4 Nf6 c4 g6 Nc3 d5', 'Gr\u00fcnfeld Defence'], ['d4 Nf6 c4 c5', 'Benoni Defence'], ['d4 Nf6', 'Indian Defence'],
  ['d4 f5', 'Dutch Defence'], ['d4 d5', 'Queen\u2019s Pawn Game'], ['d4', 'Queen\u2019s Pawn Opening'],
  ['c4', 'English Opening'], ['Nf3', 'R\u00e9ti Opening'], ['f4', 'Bird\u2019s Opening'], ['b3', 'Nimzo-Larsen Attack'], ['g3', 'King\u2019s Fianchetto Opening']
];
function sansOf(start, moves, n) { const p = new E.Pos(start); const out = []; for (const u of moves.slice(0, n)) { const m = p.fromUci(u); if (!m) break; out.push(p.san(m).replace(/[+#]/g, '')); p.make(m); } return out; }
function openingName(sans) { const s = sans.join(' '); let best = null; for (const [line, name] of OPENINGS) if ((s + ' ').startsWith(line + ' ') && (!best || line.length > best[0].length)) best = [line, name]; return best ? best[1] : 'Unusual opening'; }
function lineText(start, moves) { const p = new E.Pos(start); const parts = []; for (const u of moves) { const m = p.fromUci(u); if (!m) break; parts.push((p.side === 0 ? p.full + '.' : (parts.length ? '' : p.full + '\u2026')) + p.san(m)); p.make(m); } return parts.join(' '); }
function openingStats() {
  const games = loadReviews().filter(g => g.moves && g.start === E.START);
  const rep = {}, wrong = {};
  for (const g of games) {
    const sans = sansOf(g.start, g.moves, 16), name = openingName(sans), k = (g.color ? 'b' : 'w') + '|' + name;
    const r = rep[k] || (rep[k] = { name, color: g.color, games: 0, wins: 0, acc: [], first: sans.slice(0, 4).join(' ') });
    r.games++; if (/won|you win/i.test(g.result || '')) r.wins++;
    const op = (g.items || []).filter(c => c.n <= 20 && c.label);
    if (op.length) r.acc.push(op.filter(c => c.label === 'Best' || c.label === 'Good').length / op.length);
    const bad = (g.items || []).find(c => c.n <= 20 && ['Inaccuracy', 'Mistake', 'Blunder', 'Missed mate'].includes(c.label) && c.best && c.best !== c.uci);
    if (bad) {
      const line = g.moves.slice(0, bad.n - 1).concat(bad.best), key = line.join(' ');
      const w = wrong[key] || (wrong[key] = { line, color: g.color, times: 0, played: bad.san, bestSan: bad.bestSan, why: bad.why, label: bad.label, name: openingName(sansOf(g.start, line, 16)) });
      w.times++;
    }
  }
  return { rep: Object.values(rep).sort((a, b) => b.games - a.games), wrong: Object.values(wrong).sort((a, b) => b.times - a.times || a.line.length - b.line.length) };
}
function renderOpenings() {
  const el = $('openingsout'); if (!el) return;
  const { rep, wrong } = openingStats();
  if (!rep.length) { el.innerHTML = '<p class="muted">Play a few games and the coach will find the openings you play most, and the moves where you go wrong in them.</p>'; return; }
  el.innerHTML = `<div class="oprep">${rep.slice(0, 6).map(r => `<div class="opitem"><b>${esc(r.name)}</b><span class="small muted">as ${r.color ? 'Black' : 'White'} \u00b7 ${r.games} game${r.games === 1 ? '' : 's'} \u00b7 won ${r.wins}${r.acc.length ? ` \u00b7 opening accuracy ${Math.round(r.acc.reduce((a, b) => a + b, 0) / r.acc.length * 100)}%` : ''}</span></div>`).join('')}</div>
    ${wrong.length ? `<h3 class="grp">Lines to fix</h3><p class="muted small">You play the line from the start; the coach plays the other side. Play your moves, and find the better move where you went wrong before.</p>
    ${wrong.slice(0, 6).map((w, i) => `<article class="opline"><div><b>${esc(w.name)}</b> <span class="small muted">as ${w.color ? 'Black' : 'White'}${w.times > 1 ? ` \u00b7 went wrong ${w.times} times` : ''}</span><p class="small">${esc(lineText(E.START, w.line.slice(0, -1)))} <span class="bad">\u2026you played ${esc(w.played)}</span></p></div><button type="button" data-opdrill="${i}">Train this line</button></article>`).join('')}
    ${wrong.length > 1 ? '<button type="button" class="primary" id="opall">Train all my lines</button>' : ''}` : '<p class="muted small">No opening mistakes in your reviewed games. Nice!</p>'}`;
}
function openingDrillList(idx) {
  const w = openingStats().wrong; const pick = idx == null ? w.slice(0, 6) : [w[idx]];
  return pick.filter(Boolean).map(x => ({ id: 'op:' + x.line.join(''), fen: E.START, line: x.line, color: x.color, best: [x.line[x.line.length - 1]], bestSan: x.bestSan, played: x.played, label: x.label, why: x.why, name: x.name }));
}
document.addEventListener('click', e => {
  const d = e.target.closest('[data-opdrill]'); if (d) { startPuzzle('line', openingDrillList(+d.dataset.opdrill), 0); return; }
  if (e.target.id === 'opall') startPuzzle('line', openingDrillList(null), 0);
});

// ================= watch a friend's game live =================
const WT = { id: null, game: null };
function watchStart(id, game) {
  rvStop(); resetJobs(); editing = null; showEditor(false);
  WT.id = id; WT.game = game;
  S.mode = 'watch'; S.drill = null; S.demo = null; S.ended = false; S.botStyle = null;
  S.start = game.start || E.START; S.moves = (game.moves || []).slice(); S.user = 0; S.flip = false; rebuild();
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('playopts').hidden = true; clockReset(null);
  setTab('play'); afterChange();
  if (S.moves.length) ensureAnalysis(key(S.moves.length - 1), () => { if (S.mode === 'watch') renderCoach(); });
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function watchUpdate(id, game) {
  if (S.mode !== 'watch' || id !== WT.id) return;
  const before = S.moves.length; WT.game = game;
  const moves = game.moves || [];
  if (moves.length !== before) { S.moves = moves.slice(); rebuild(); afterChange(); }
  else renderCoach();
}
function renderWatch() {
  const g = WT.game || {}; const n = S.moves.length;
  const fb = n ? feedbackFor(n) : null;
  const p = new E.Pos(S.start); for (const u of S.moves.slice(0, -1)) p.make(p.fromUci(u));
  const mover = n ? (p.side ? g.blackName : g.whiteName) : '';
  const res = g.status === 'over' ? (g.result === '1-0' ? `${g.whiteName} won` : g.result === '0-1' ? `${g.blackName} won` : g.result === '1/2-1/2' ? 'Draw' : 'Game ended') + (g.reason ? ` (${g.reason === 'time' ? 'on time' : g.reason})` : '') : '';
  $('coach').innerHTML = `<section class="card drillinfo"><span class="lbl">\u{1F441} Watching live</span><h3>${esc(g.whiteName || 'White')} (White) vs ${esc(g.blackName || 'Black')} (Black)</h3><p class="muted">${res ? esc(res) + '.' : `${esc(pos.side ? g.blackName : g.whiteName)} to move.`} The coach comments on every move. Only you see the comments.</p></section>
    ${fb ? `<section class="card fb ${fb.tone}"><h3>${esc(mover)} played ${esc(fb.san)}: ${esc(fb.label)}</h3><p>${esc(fb.text)}</p>${fb.why.length ? `<ul>${fb.why.slice(0, 2).map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</section>` : n ? '<section class="card"><p class="muted">The coach is looking at the last move\u2026</p></section>' : '<section class="card"><p class="muted">Waiting for the first move.</p></section>'}
    <section class="card"><button type="button" id="watchstop">Stop watching</button></section>`;
  if (n && !fb) { const k1 = key(n - 1), k2 = key(n); ensureAnalysis(k1, () => ensureAnalysis(k2, () => { if (S.mode === 'watch' && key() === k2) renderCoach(); })); }
}
$('coach').addEventListener('click', e => { if (e.target.id === 'watchstop') { window.CCWatch?.stop(); WT.id = null; newGame(); } });

// ================= a bot that plays like your friend =================
function friendGames(name) { return loadReviews().filter(g => g.kind === 'friend' && g.opp === name && g.moves && g.start === E.START); }
function botProfile(name) {
  const games = friendGames(name); if (!games.length) return null;
  const book = {}; let moves = 0, caps = 0, checks = 0, qEarly = 0, castleAt = [], wins = 0, losses = 0;
  const first = {};
  for (const g of games) {
    const them = g.color ^ 1; const p = new E.Pos(g.start); let qDone = false, castled = false;
    if (/won/i.test(g.result || '')) losses++; else if (/lost/i.test(g.result || '')) wins++;
    g.moves.forEach((u, i) => {
      const m = p.fromUci(u); if (!m) return;
      if (p.side === them) {
        if (i < 24) { const k = p.fen().split(' ').slice(0, 4).join(' '); (book[k] = book[k] || []).push(u); }
        if (i < 2) { const s = p.san(m); first[s] = (first[s] || 0) + 1; }
        if (i < 80) { moves++; if (E.mFlag(m) & 1) caps++; }
        if ((p.b[E.mFrom(m)] & 7) === 5 && i < 16 && !qDone) { qDone = true; qEarly++; }
        if ((p.b[E.mFrom(m)] & 7) === 6 && Math.abs(E.mTo(m) - E.mFrom(m)) === 2 && !castled) { castled = true; castleAt.push(i); }
      }
      p.make(m);
      if (p.side !== them && i < 80 && p.inCheck()) checks++;
    });
  }
  const aggr = Math.max(0, Math.min(1.5, ((caps + checks) / Math.max(1, moves) - 0.18) * 5));
  const decided = wins + losses, wr = decided ? wins / decided : 0.5;
  const noise = Math.round(Math.max(30, Math.min(200, 140 - wr * 110)));
  const fav = Object.entries(first).sort((a, b) => b[1] - a[1])[0];
  return { kind: 'style', name, depth: 2, noise, aggr: +aggr.toFixed(2), queen: qEarly / games.length, castle: castleAt.length / games.length, book, games: games.length, wr, fav: fav ? fav[0] : '' };
}
function botAbout(b) {
  const t = [];
  t.push(b.aggr > 0.7 ? 'loves captures and checks' : b.aggr < 0.25 ? 'plays quietly and avoids trades' : 'balances attack and defence');
  if (b.queen > 0.5) t.push('brings the queen out early');
  if (b.castle < 0.4) t.push('often skips castling');
  if (b.fav) t.push(`likes to start with ${b.fav}`);
  return t.join(', ');
}
function startBot(name, colour = 0) {
  const b = botProfile(name); if (!b) return false;
  S.botStyle = b; S.user = colour; S.mode = 'play';
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === 'play')));
  $('playopts').hidden = false;
  newGame(); S.botStyle = b; S.flip = colour === 1; setTab('play'); afterChange();
  boardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  return true;
}

// ================= boot =================
function start(d) {
  try { const c = JSON.parse(localStorage.getItem('cc-cal') || 'null'); if (c) LV.importCal(c); const c2 = JSON.parse(localStorage.getItem('cc-cal2') || 'null') || c; if (c2) V.importCal(c2); } catch (e) {}
  restore(d && d.start ? d : null);
  spawn();
  $('level').value = S.level; $('hints').checked = S.hints;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === S.mode)));
  document.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.color === S.user)));
  $('playopts').hidden = S.mode !== 'play';
  renderLibrary(); renderCal(); renderTcPickers(); clockReset(S.mode === 'play' && !S.moves.length ? tcGet('play') : null); setTab(S.tab || 'play');
  if (S.mode === 'demo' && S.demo) demoGo(S.demoStep || 0); else afterChange();
  window.claude?.hot?.snapshot?.(() => save());
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
setTimeout(() => window.CCBadgeCheck?.(), 2500);
addEventListener('cc-synced', () => { renderPuzzleLists(); });
// open a saved game from the account page (login.html links to ./#replay=<ts>)
function openReplayFromHash() {
  const m = /^#replay=(\d+)/.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  const r = loadReviews().find(g => String(g.ts) === m[1]);
  if (r && r.moves && r.items && r.items.length && r.items[0].uci) enterReview(r, 0);
}
openReplayFromHash(); addEventListener('hashchange', openReplayFromHash);
addEventListener('cc-synced', () => { if (/^#replay=/.test(location.hash)) openReplayFromHash(); });
window.__cc = { newGame, watchStart, watchUpdate, get watchId() { return S.mode === 'watch' ? WT.id : null; }, startBot, botProfile, botAbout, renderPuzzleLists, dailyPuzzle, startPuzzle, get PZ() { return PZ; }, quietGame, tcGet, openOnline, onlineUpdate, get onlineId() { return S.mode === 'online' ? ON.id : null; }, applyLiveBoard, live, S, E, V, LV, get pos() { return pos; }, cache, handleShot, startDrill, startDemo };
}

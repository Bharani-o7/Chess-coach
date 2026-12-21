// Run with: npm test   (or: node tests/engine.test.js)
const assert = require('assert');
const ChessEngine = require('../js/engine.js');
const E = ChessEngine();

function perft(p, d) { if (!d) return 1; let n = 0; for (const m of p.gen(false)) if (p.makeLegal(m)) { n += perft(p, d - 1); p.unmake(); } return n; }

const perftCases = [
  [E.START, 3, 8902],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]
];
for (const [fen, depth, expected] of perftCases) {
  assert.strictEqual(perft(new E.Pos(fen), depth), expected, `perft ${depth} of ${fen}`);
}
console.log('move generation: ok');

const mates = {
  '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1': ['Rd8#', 1],
  '5r1k/6pp/7N/8/8/1Q6/8/7K w - - 0 1': ['Qg8+', 2],
  '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16': ['Qb8+', 2]
};
for (const [fen, [san, n]] of Object.entries(mates)) {
  const p = new E.Pos(fen); const r = E.search(p, { time: 2000 });
  assert.strictEqual(p.san(r.best), san, fen); assert.strictEqual(E.mateIn(r.score), n, fen);
}
console.log('mate finding: ok');

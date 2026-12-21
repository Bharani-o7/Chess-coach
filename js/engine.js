// Chess rules + search engine. Plain JS, no dependencies.
// Runs both on the page and inside a Web Worker (built from this function's source).
function ChessEngine() {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const LET = ['', 'P', 'N', 'B', 'R', 'Q', 'K'];
  const N_OFF = [33, 31, 18, 14, -33, -31, -18, -14];
  const K_OFF = [1, -1, 16, -16, 17, 15, -17, -15];
  const B_OFF = [17, 15, -17, -15];
  const R_OFF = [1, -1, 16, -16];
  const MATE = 100000, INF = 1000000;
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  let seed = 0x9e3779b9;
  function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; }
  const ZP = []; for (let p = 0; p < 16; p++) { ZP[p] = new Uint32Array(128); for (let s = 0; s < 128; s++) ZP[p][s] = rnd(); }
  const ZSIDE = rnd(); const ZC = new Uint32Array(16); for (let i = 0; i < 16; i++) ZC[i] = rnd();
  const ZEP = new Uint32Array(128); for (let i = 0; i < 128; i++) ZEP[i] = rnd();
  const CM = new Uint8Array(128).fill(15);
  CM[0] = 13; CM[4] = 12; CM[7] = 14; CM[112] = 7; CM[116] = 3; CM[119] = 11;

  const sqName = s => 'abcdefgh'[s & 7] + ((s >> 4) + 1);
  const sqFrom = n => (n.charCodeAt(0) - 97) + (n.charCodeAt(1) - 49) * 16;
  const enc = (f, t, pr, fl) => f | (t << 7) | (pr << 14) | (fl << 17);
  const mFrom = m => m & 127, mTo = m => (m >> 7) & 127, mPromo = m => (m >> 14) & 7, mFlag = m => m >> 17;
  // flags: 1 capture, 2 en passant, 4 castle, 8 double push

  // piece-square tables, index 0 = a8 (white's view)
  const PST = [[],
    [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]];
  const KEG = [-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50];
  const PASSED = [0, 5, 10, 20, 35, 60, 100, 0];
  const pstIdx = (s, c) => c === 0 ? (7 - (s >> 4)) * 8 + (s & 7) : (s >> 4) * 8 + (s & 7);

  class Pos {
    constructor(fen) {
      this.b = new Uint8Array(128); this.side = 0; this.castle = 0; this.ep = -1;
      this.half = 0; this.full = 1; this.kings = [0, 0]; this.hash = 0; this.stack = []; this.hist = [];
      this.load(fen || START);
    }
    load(fen) {
      const parts = fen.trim().split(/\s+/);
      this.b.fill(0); this.kings = [-1, -1];
      const rows = parts[0].split('/');
      if (rows.length !== 8) throw new Error('Bad FEN');
      for (let i = 0; i < 8; i++) {
        let f = 0; const r = 7 - i;
        for (const ch of rows[i]) {
          if (/\d/.test(ch)) { f += +ch; continue; }
          const t = LET.indexOf(ch.toUpperCase());
          if (t < 1 || f > 7) throw new Error('Bad FEN');
          const p = t | (ch === ch.toUpperCase() ? 0 : 8);
          this.b[r * 16 + f] = p; if (t === K) this.kings[p >> 3] = r * 16 + f; f++;
        }
        if (f !== 8) throw new Error('Bad FEN');
      }
      if (this.kings[0] < 0 || this.kings[1] < 0) throw new Error('Each side needs a king');
      this.side = parts[1] === 'b' ? 1 : 0;
      const c = parts[2] || '-';
      this.castle = (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0);
      // drop rights that the position can't have
      const b = this.b;
      if (b[4] !== K) this.castle &= ~3; if (b[7] !== R) this.castle &= ~1; if (b[0] !== R) this.castle &= ~2;
      if (b[116] !== (K | 8)) this.castle &= ~12; if (b[119] !== (R | 8)) this.castle &= ~4; if (b[112] !== (R | 8)) this.castle &= ~8;
      this.ep = parts[3] && parts[3] !== '-' ? sqFrom(parts[3]) : -1;
      this.half = +(parts[4] || 0); this.full = +(parts[5] || 1);
      this.stack = []; this.hist = []; this.computeHash();
    }
    computeHash() {
      let h = 0;
      for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } if (this.b[s]) h ^= ZP[this.b[s]][s]; }
      if (this.side) h ^= ZSIDE; h ^= ZC[this.castle]; if (this.ep >= 0) h ^= ZEP[this.ep];
      this.hash = h >>> 0;
    }
    fen() {
      let out = '';
      for (let r = 7; r >= 0; r--) {
        let e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.b[r * 16 + f];
          if (!p) { e++; continue; }
          if (e) { out += e; e = 0; }
          const l = LET[p & 7]; out += p & 8 ? l.toLowerCase() : l;
        }
        if (e) out += e; if (r) out += '/';
      }
      let c = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
      return out + ' ' + (this.side ? 'b' : 'w') + ' ' + (c || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
    }
    attacked(s, by) {
      const b = this.b, c8 = by << 3;
      if (by === 0) {
        if (!((s - 15) & 0x88) && b[s - 15] === P) return true;
        if (!((s - 17) & 0x88) && b[s - 17] === P) return true;
      } else {
        if (!((s + 15) & 0x88) && b[s + 15] === (P | 8)) return true;
        if (!((s + 17) & 0x88) && b[s + 17] === (P | 8)) return true;
      }
      for (const o of N_OFF) { const t = s + o; if (!(t & 0x88) && b[t] === (N | c8)) return true; }
      for (const o of K_OFF) { const t = s + o; if (!(t & 0x88) && b[t] === (K | c8)) return true; }
      for (const o of B_OFF) {
        let t = s + o;
        while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (B | c8) || p === (Q | c8)) return true; break; } t += o; }
      }
      for (const o of R_OFF) {
        let t = s + o;
        while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (R | c8) || p === (Q | c8)) return true; break; } t += o; }
      }
      return false;
    }
    // list of squares of pieces of colour `by` attacking s
    attackers(s, by) {
      const out = [], b = this.b, c8 = by << 3;
      const pd = by === 0 ? [-15, -17] : [15, 17];
      for (const o of pd) { const t = s + o; if (!(t & 0x88) && b[t] === (P | c8)) out.push(t); }
      for (const o of N_OFF) { const t = s + o; if (!(t & 0x88) && b[t] === (N | c8)) out.push(t); }
      for (const o of K_OFF) { const t = s + o; if (!(t & 0x88) && b[t] === (K | c8)) out.push(t); }
      for (const o of B_OFF) { let t = s + o; while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (B | c8) || p === (Q | c8)) out.push(t); break; } t += o; } }
      for (const o of R_OFF) { let t = s + o; while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === (R | c8) || p === (Q | c8)) out.push(t); break; } t += o; } }
      return out;
    }
    inCheck(c = this.side) { return this.attacked(this.kings[c], c ^ 1); }
    gen(capsOnly) {
      const b = this.b, us = this.side, them = us ^ 1, list = [];
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const p = b[s]; if (!p || (p >> 3) !== us) continue;
        const t = p & 7;
        if (t === P) {
          const d = us ? -16 : 16, r = s >> 4, last = us ? 1 : 6, home = us ? 6 : 1;
          const fw = s + d;
          if (!(fw & 0x88) && !b[fw]) {
            if (r === last) { list.push(enc(s, fw, Q, 0)); if (!capsOnly) { list.push(enc(s, fw, R, 0), enc(s, fw, B, 0), enc(s, fw, N, 0)); } }
            else if (!capsOnly) {
              list.push(enc(s, fw, 0, 0));
              if (r === home && !b[fw + d]) list.push(enc(s, fw + d, 0, 8));
            }
          }
          for (const cd of [d - 1, d + 1]) {
            const c = s + cd; if (c & 0x88) continue;
            if (b[c] && (b[c] >> 3) === them) {
              if (r === last) { list.push(enc(s, c, Q, 1)); if (!capsOnly) list.push(enc(s, c, R, 1), enc(s, c, B, 1), enc(s, c, N, 1)); }
              else list.push(enc(s, c, 0, 1));
            } else if (c === this.ep) list.push(enc(s, c, 0, 3));
          }
        } else if (t === N || t === K) {
          for (const o of t === N ? N_OFF : K_OFF) {
            const d = s + o; if (d & 0x88) continue;
            if (!b[d]) { if (!capsOnly) list.push(enc(s, d, 0, 0)); }
            else if ((b[d] >> 3) === them) list.push(enc(s, d, 0, 1));
          }
        } else {
          const dirs = t === B ? B_OFF : t === R ? R_OFF : K_OFF;
          for (const o of dirs) {
            let d = s + o;
            while (!(d & 0x88)) {
              if (!b[d]) { if (!capsOnly) list.push(enc(s, d, 0, 0)); }
              else { if ((b[d] >> 3) === them) list.push(enc(s, d, 0, 1)); break; }
              d += o;
            }
          }
        }
      }
      if (!capsOnly) {
        if (us === 0) {
          if ((this.castle & 1) && !b[5] && !b[6] && b[7] === R && !this.attacked(4, 1) && !this.attacked(5, 1) && !this.attacked(6, 1)) list.push(enc(4, 6, 0, 4));
          if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === R && !this.attacked(4, 1) && !this.attacked(3, 1) && !this.attacked(2, 1)) list.push(enc(4, 2, 0, 4));
        } else {
          if ((this.castle & 4) && !b[117] && !b[118] && b[119] === (R | 8) && !this.attacked(116, 0) && !this.attacked(117, 0) && !this.attacked(118, 0)) list.push(enc(116, 118, 0, 4));
          if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (R | 8) && !this.attacked(116, 0) && !this.attacked(115, 0) && !this.attacked(114, 0)) list.push(enc(116, 114, 0, 4));
        }
      }
      return list;
    }
    make(m) {
      const b = this.b, f = mFrom(m), t = mTo(m), pr = mPromo(m), fl = mFlag(m), us = this.side;
      const p = b[f];
      let capSq = t;
      if (fl & 2) capSq = us ? t + 16 : t - 16;
      const cap = b[capSq];
      this.stack.push([m, cap, this.castle, this.ep, this.half, this.hash]);
      this.hist.push(this.hash);
      let h = this.hash;
      h ^= ZC[this.castle]; if (this.ep >= 0) h ^= ZEP[this.ep];
      if (cap) { h ^= ZP[cap][capSq]; b[capSq] = 0; }
      h ^= ZP[p][f]; b[f] = 0;
      const np = pr ? (pr | (us << 3)) : p;
      b[t] = np; h ^= ZP[np][t];
      if ((p & 7) === K) {
        this.kings[us] = t;
        if (fl & 4) {
          let rf, rt;
          if (t === 6) { rf = 7; rt = 5; } else if (t === 2) { rf = 0; rt = 3; } else if (t === 118) { rf = 119; rt = 117; } else { rf = 112; rt = 115; }
          const rp = b[rf]; b[rf] = 0; b[rt] = rp; h ^= ZP[rp][rf] ^ ZP[rp][rt];
        }
      }
      this.castle &= CM[f] & CM[t];
      this.ep = (fl & 8) ? (us ? t + 16 : t - 16) : -1;
      this.half = (cap || (p & 7) === P) ? 0 : this.half + 1;
      if (us) this.full++;
      this.side ^= 1; h ^= ZSIDE; h ^= ZC[this.castle]; if (this.ep >= 0) h ^= ZEP[this.ep];
      this.hash = h >>> 0;
    }
    unmake() {
      const [m, cap, castle, ep, half, hash] = this.stack.pop();
      this.hist.pop();
      const b = this.b, f = mFrom(m), t = mTo(m), pr = mPromo(m), fl = mFlag(m);
      this.side ^= 1; const us = this.side;
      if (us) this.full--;
      let p = b[t]; if (pr) p = P | (us << 3);
      b[f] = p; b[t] = 0;
      if (fl & 2) b[us ? t + 16 : t - 16] = cap; else b[t] = cap;
      if ((p & 7) === K) {
        this.kings[us] = f;
        if (fl & 4) {
          let rf, rt;
          if (t === 6) { rf = 7; rt = 5; } else if (t === 2) { rf = 0; rt = 3; } else if (t === 118) { rf = 119; rt = 117; } else { rf = 112; rt = 115; }
          b[rf] = b[rt]; b[rt] = 0;
        }
      }
      this.castle = castle; this.ep = ep; this.half = half; this.hash = hash;
    }
    makeLegal(m) { this.make(m); if (this.attacked(this.kings[this.side ^ 1], this.side)) { this.unmake(); return false; } return true; }
    makeNull() { this.stack.push([0, 0, this.castle, this.ep, this.half, this.hash]); this.hist.push(this.hash); let h = this.hash; if (this.ep >= 0) h ^= ZEP[this.ep]; this.ep = -1; this.side ^= 1; h ^= ZSIDE; this.hash = h >>> 0; }
    unmakeNull() { const [, , castle, ep, half, hash] = this.stack.pop(); this.hist.pop(); this.side ^= 1; this.castle = castle; this.ep = ep; this.half = half; this.hash = hash; }
    legal() { const out = []; for (const m of this.gen(false)) { if (this.makeLegal(m)) { this.unmake(); out.push(m); } } return out; }
    repeated(times = 1) {
      let n = 0; const h = this.hist, lim = Math.max(0, h.length - this.half - 1);
      for (let i = h.length - 2; i >= lim; i -= 2) if (h[i] === this.hash && ++n >= times) return true;
      return false;
    }
    insufficient() {
      let minors = 0;
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const t = this.b[s] & 7; if (!t || t === K) continue;
        if (t === P || t === R || t === Q) return false;
        minors++;
      }
      return minors <= 1;
    }
    status() {
      const moves = this.legal();
      if (!moves.length) return this.inCheck() ? 'checkmate' : 'stalemate';
      if (this.insufficient()) return 'insufficient';
      if (this.half >= 100) return 'fifty';
      if (this.repeated(2)) return 'repetition';
      return '';
    }
    uci(m) { return sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? 'pnbrqk'[mPromo(m) - 1] : ''); }
    fromUci(u) {
      if (!u || u.length < 4) return 0;
      const f = sqFrom(u.slice(0, 2)), t = sqFrom(u.slice(2, 4)), pr = u[4] ? 'pnbrqk'.indexOf(u[4]) + 1 : 0;
      for (const m of this.legal()) if (mFrom(m) === f && mTo(m) === t && mPromo(m) === pr) return m;
      return 0;
    }
    san(m) {
      const b = this.b, f = mFrom(m), t = mTo(m), p = b[f] & 7, fl = mFlag(m);
      let s;
      if (fl & 4) s = (t & 7) === 6 ? 'O-O' : 'O-O-O';
      else if (p === P) s = (fl & 1 ? 'abcdefgh'[f & 7] + 'x' : '') + sqName(t) + (mPromo(m) ? '=' + LET[mPromo(m)] : '');
      else {
        const others = this.legal().filter(o => o !== m && mTo(o) === t && (b[mFrom(o)] & 7) === p);
        let d = '';
        if (others.length) {
          if (!others.some(o => (mFrom(o) & 7) === (f & 7))) d = 'abcdefgh'[f & 7];
          else if (!others.some(o => (mFrom(o) >> 4) === (f >> 4))) d = String((f >> 4) + 1);
          else d = sqName(f);
        }
        s = LET[p] + d + (fl & 1 ? 'x' : '') + sqName(t);
      }
      this.make(m);
      if (this.inCheck()) s += this.legal().length ? '+' : '#';
      this.unmake();
      return s;
    }
    material(c) { let v = 0; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = this.b[s]; if (p && (p >> 3) === c) v += VAL[p & 7]; } return v; }
  }

  function evaluate(pos) {
    const b = pos.b;
    let mg = [0, 0], kmg = [0, 0], keg = [0, 0], phase = 0, bishops = [0, 0], npm = [0, 0], pawns = [0, 0];
    const pfile = [new Int8Array(8).fill(-1), new Int8Array(8).fill(-1)]; // most advanced pawn rank per file (white: max, black: min)
    const pcount = [new Uint8Array(8), new Uint8Array(8)];
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const c = p >> 3, t = p & 7, i = pstIdx(s, c);
      if (t === K) { kmg[c] = PST[K][i]; keg[c] = KEG[i]; continue; }
      mg[c] += VAL[t] + PST[t][i];
      if (t === N || t === B) phase += 1; else if (t === R) phase += 2; else if (t === Q) phase += 4;
      if (t === B) bishops[c]++;
      if (t !== P) npm[c] += VAL[t]; else { pawns[c]++; pcount[c][s & 7]++; }
    }
    phase = Math.min(24, phase);
    let score = [0, 0];
    for (let c = 0; c < 2; c++) {
      score[c] = mg[c] + ((kmg[c] * phase + keg[c] * (24 - phase)) / 24 | 0) + (bishops[c] >= 2 ? 30 : 0);
      for (let f = 0; f < 8; f++) if (pcount[c][f] > 1) score[c] -= 12 * (pcount[c][f] - 1);
    }
    // passed pawns
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if ((p & 7) !== P) continue;
      const c = p >> 3, f = s & 7, r = s >> 4; let passed = true;
      for (let ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1) && passed; ff++) {
        if (c === 0) { for (let rr = r + 1; rr < 7; rr++) if (b[rr * 16 + ff] === (P | 8)) { passed = false; break; } }
        else { for (let rr = r - 1; rr > 0; rr--) if (b[rr * 16 + ff] === P) { passed = false; break; } }
      }
      if (passed) { const adv = c === 0 ? r : 7 - r; score[c] += (PASSED[adv] * (34 - phase) / 24) | 0; }
    }
    // mop-up: drive a lone king to the edge and bring our king closer
    for (let c = 0; c < 2; c++) {
      const o = c ^ 1;
      if (npm[o] === 0 && pawns[o] === 0 && npm[c] >= 500) {
        const ek = pos.kings[o], ok = pos.kings[c];
        const ef = ek & 7, er = ek >> 4;
        const cmd = Math.max(3 - ef, ef - 4) + Math.max(3 - er, er - 4);
        const dist = Math.abs(ef - (ok & 7)) + Math.abs(er - (ok >> 4));
        score[c] += 300 + 20 * cmd + 8 * (14 - dist);
      }
    }
    const s = score[0] - score[1];
    return pos.side === 0 ? s : -s;
  }

  // ---------------- search ----------------
  const TT_BITS = 20, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
  let ttKey = null, ttMove, ttScore, ttDepth, ttFlag;
  function ttInit() {
    if (ttKey) return;
    ttKey = new Uint32Array(TT_SIZE); ttMove = new Int32Array(TT_SIZE); ttScore = new Int32Array(TT_SIZE);
    ttDepth = new Int8Array(TT_SIZE); ttFlag = new Uint8Array(TT_SIZE);
  }
  function ttClear() { if (ttKey) { ttKey.fill(0); ttMove.fill(0); ttDepth.fill(0); ttFlag.fill(0); } }

  function search(pos, opts = {}) {
    ttInit();
    const timeMs = opts.time ?? 1000, maxDepth = opts.depth ?? 64, excl = opts.exclude || null;
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const t0 = now();
    let nodes = 0, stop = false;
    const killers = []; for (let i = 0; i < 128; i++) killers.push([0, 0]);
    const histTab = new Int32Array(16 * 128);
    const pvT = []; const pvL = new Int32Array(130); for (let i = 0; i < 130; i++) pvT.push(new Int32Array(130));

    function order(moves, ply, ttm) {
      const sc = new Int32Array(moves.length), b = pos.b;
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        if (m === ttm) sc[i] = 1e7;
        else if (mFlag(m) & 1) { const v = mFlag(m) & 2 ? P : b[mTo(m)] & 7; sc[i] = 1e6 + VAL[v] * 10 - VAL[b[mFrom(m)] & 7] / 10; }
        else if (mPromo(m)) sc[i] = 9e5 + mPromo(m);
        else if (killers[ply][0] === m) sc[i] = 8e5;
        else if (killers[ply][1] === m) sc[i] = 7e5;
        else sc[i] = histTab[b[mFrom(m)] * 128 + mTo(m)];
      }
      return sc;
    }
    function pick(moves, sc, i) {
      let bi = i; for (let j = i + 1; j < moves.length; j++) if (sc[j] > sc[bi]) bi = j;
      if (bi !== i) { const tm = moves[i]; moves[i] = moves[bi]; moves[bi] = tm; const ts = sc[i]; sc[i] = sc[bi]; sc[bi] = ts; }
      return moves[i];
    }
    function checkTime() { if ((++nodes & 2047) === 0 && now() - t0 > timeMs) stop = true; }

    function qs(alpha, beta, ply) {
      checkTime(); if (stop) return 0;
      pvL[ply] = ply;
      const stand = evaluate(pos);
      if (ply > 100) return stand;
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      const moves = pos.gen(true), sc = order(moves, Math.min(ply, 127), 0);
      for (let i = 0; i < moves.length; i++) {
        const m = pick(moves, sc, i);
        if (!mPromo(m)) {
          const victim = VAL[mFlag(m) & 2 ? P : pos.b[mTo(m)] & 7], attacker = VAL[pos.b[mFrom(m)] & 7] || 2000;
          // delta pruning: even winning this piece can't lift us to alpha
          if (stand + victim + 200 < alpha) continue;
          // skip captures that just lose the capturing piece (bigger piece takes a defended smaller one)
          if (attacker > victim + 50 && pos.attacked(mTo(m), pos.side ^ 1)) continue;
        }
        if (!pos.makeLegal(m)) continue;
        const v = -qs(-beta, -alpha, ply + 1);
        pos.unmake();
        if (stop) return 0;
        if (v > alpha) { alpha = v; if (v >= beta) return v; }
      }
      return alpha;
    }

    function ab(depth, alpha, beta, ply, allowNull) {
      checkTime(); if (stop) return 0;
      pvL[ply] = ply;
      if (ply > 0) {
        if (pos.half >= 100 || pos.repeated(1) || pos.insufficient()) return 0;
        // mate distance pruning
        alpha = Math.max(alpha, -MATE + ply); beta = Math.min(beta, MATE - ply - 1); if (alpha >= beta) return alpha;
      }
      const inChk = pos.inCheck();
      if (inChk) depth++;
      if (depth <= 0 || ply > 100) return qs(alpha, beta, ply);
      const idx = pos.hash & TT_MASK; let ttm = 0;
      if (ttKey[idx] === pos.hash) {
        ttm = ttMove[idx];
        if (ply > 0 && ttDepth[idx] >= depth) {
          let v = ttScore[idx]; if (v > MATE - 1000) v -= ply; else if (v < -MATE + 1000) v += ply;
          const fl = ttFlag[idx];
          if (fl === 1 || (fl === 2 && v >= beta) || (fl === 3 && v <= alpha)) return v;
        }
      }
      const pvNode = beta - alpha > 1;
      if (allowNull && !inChk && !pvNode && depth >= 3 && ply > 0) {
        let np = 0; for (let s = 0; s < 128; s++) { if (s & 0x88) { s += 7; continue; } const p = pos.b[s]; if (p && (p >> 3) === pos.side && (p & 7) !== P && (p & 7) !== K) { np = 1; break; } }
        if (np && evaluate(pos) >= beta) {
          pos.makeNull(); const v = -ab(depth - 3, -beta, -beta + 1, ply + 1, false); pos.unmakeNull();
          if (stop) return 0;
          if (v >= beta && v < MATE - 1000) return beta;
        }
      }
      const moves = pos.gen(false), sc = order(moves, ply, ttm);
      let best = -INF, bestM = 0, legal = 0; const a0 = alpha;
      const fval = (!pvNode && !inChk && depth <= 2 && Math.abs(alpha) < MATE - 1000) ? evaluate(pos) + (depth === 1 ? 200 : 450) : INF;
      const futile = fval <= alpha;
      for (let i = 0; i < moves.length; i++) {
        const m = pick(moves, sc, i);
        if (ply === 0 && excl && excl.includes(m)) continue;
        if (futile && legal > 0 && !(mFlag(m) & 1) && !mPromo(m)) { if (pos.makeLegal(m)) { const gives = pos.inCheck(); pos.unmake(); if (!gives) { legal++; if (fval > best) best = fval; continue; } } else continue; }
        if (!pos.makeLegal(m)) continue;
        legal++;
        let v;
        if (legal === 1) v = -ab(depth - 1, -beta, -alpha, ply + 1, true);
        else {
          let red = 0;
          if (depth >= 3 && legal > 4 && !inChk && !(mFlag(m) & 1) && !mPromo(m) && !pos.inCheck()) red = legal > 10 ? 2 : 1;
          v = -ab(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
          if (v > alpha && (red || v < beta)) v = -ab(depth - 1, -beta, -alpha, ply + 1, true);
        }
        pos.unmake();
        if (stop) return 0;
        if (v > best) {
          best = v; bestM = m;
          if (v > alpha) {
            alpha = v;
            pvT[ply][ply] = m; for (let j = ply + 1; j < pvL[ply + 1]; j++) pvT[ply][j] = pvT[ply + 1][j]; pvL[ply] = pvL[ply + 1];
            if (v >= beta) {
              if (!(mFlag(m) & 1)) { if (killers[ply][0] !== m) { killers[ply][1] = killers[ply][0]; killers[ply][0] = m; } histTab[pos.b[mFrom(m)] * 128 + mTo(m)] += depth * depth; }
              break;
            }
          }
        }
      }
      if (!legal) return inChk ? -MATE + ply : 0;
      let store = best; if (store > MATE - 1000) store += ply; else if (store < -MATE + 1000) store -= ply;
      ttKey[idx] = pos.hash; ttMove[idx] = bestM; ttScore[idx] = store; ttDepth[idx] = depth;
      ttFlag[idx] = best >= beta ? 2 : best <= a0 ? 3 : 1;
      return best;
    }

    const rootMoves = pos.legal().filter(m => !excl || !excl.includes(m));
    if (!rootMoves.length) return { best: 0, score: pos.inCheck() ? -MATE : 0, pv: [], depth: 0 };
    let result = { best: rootMoves[0], score: 0, pv: [rootMoves[0]], depth: 0 };
    for (let d = 1; d <= maxDepth; d++) {
      const v = ab(d, -INF, INF, 0, false);
      if (stop && d > 1) break;
      const pv = Array.from(pvT[0].slice(0, pvL[0]));
      result = { best: pv[0] || result.best, score: v, pv: pv.length ? pv : [result.best], depth: d, nodes };
      if (stop) break;
      if (Math.abs(v) > MATE - 1000 && d >= (MATE - Math.abs(v)) + 2) break;
      if (now() - t0 > timeMs * 0.55) break;
      if (rootMoves.length === 1 && d >= 4) break;
    }
    result.time = Math.round(now() - t0);
    return result;
  }

  // score every root move at a fixed shallow depth (used for weaker play levels)
  function rootScores(pos, depth) {
    const out = [];
    for (const m of pos.legal()) {
      pos.make(m);
      const r = search(pos, { depth: Math.max(1, depth - 1), time: 400 });
      let v = depth <= 1 ? -evaluate(pos) : -r.score;
      const st = pos.status(); if (st === 'checkmate') v = MATE; else if (st && st !== 'checkmate') v = 0;
      pos.unmake();
      out.push({ m, v });
    }
    return out;
  }

  function mateIn(score) { if (score > MATE - 1000) return Math.ceil((MATE - score) / 2); if (score < -MATE + 1000) return -Math.ceil((MATE + score) / 2); return 0; }

  // ---------------- plain-language explanations ----------------
  function pieceAt(pos, s) { const p = pos.b[s]; return p ? NAMES[p & 7] : ''; }
  function isHanging(pos, s) {
    // piece on s (owner c) is attacked by a cheaper piece, or attacked and undefended
    const p = pos.b[s]; if (!p) return false;
    const c = p >> 3, atk = pos.attackers(s, c ^ 1); if (!atk.length) return false;
    const minAtk = Math.min(...atk.map(a => VAL[pos.b[a] & 7] || 2000));
    if (minAtk < VAL[p & 7]) return true;
    return !pos.attackers(s, c).length;
  }
  function explain(pos, m, opts = {}) {
    const b = pos.b, f = mFrom(m), t = mTo(m), fl = mFlag(m), us = pos.side, them = us ^ 1;
    const p = b[f] & 7, name = NAMES[p], why = [];
    const earlyGame = pos.full <= 12;
    const wasHanging = p !== K && isHanging(pos, f);
    let capName = '';
    if (fl & 2) capName = 'pawn'; else if (fl & 1) capName = pieceAt(pos, t);
    // threatened enemy pieces before the move (to detect new threats)
    if (fl & 4) why.push('Castles: the king tucks away safely behind its pawns and the rook joins the game.');
    if (capName) {
      const defended = pos.attackers(t, them).length > 0;
      if (!defended) why.push(`Wins the ${capName} on ${sqName(t)} for free; nothing can take back.`);
      else if (VAL[(fl & 2) ? P : b[t] & 7] > VAL[p]) why.push(`Captures the ${capName} on ${sqName(t)} with a cheaper piece, winning material.`);
      else why.push(`Captures the ${capName} on ${sqName(t)}.`);
    }
    if (mPromo(m)) why.push(`Promotes the pawn to a ${NAMES[mPromo(m)]}.`);
    pos.make(m);
    const check = pos.inCheck(), replies = pos.legal();
    if (check && !replies.length) why.unshift('Checkmate! The king is attacked and has no escape.');
    else if (!replies.length) why.push('Careful: this is stalemate, which is only a draw.');
    else {
      if (check) why.push(replies.length <= 2 ? `Check, and the king has only ${replies.length === 1 ? 'one reply' : 'two replies'}.` : 'Gives check, so your opponent must deal with it.');
      // new targets attacked by the moved piece
      const targets = [];
      const moved = pos.b[t];
      for (let s = 0; s < 128; s++) {
        if (s & 0x88) { s += 7; continue; }
        const q = pos.b[s]; if (!q || (q >> 3) !== them || (q & 7) === K) continue;
        if (!pos.attackers(s, us).includes(t)) continue;
        if (VAL[q & 7] > VAL[moved & 7] || !pos.attackers(s, them).length) targets.push(s);
      }
      if (targets.length >= 2 || (targets.length === 1 && check)) why.push(`Fork! It attacks ${check ? 'the king and ' : ''}${targets.map(s => `the ${pieceAt(pos, s)} on ${sqName(s)}`).join(' and ')}.`);
      else if (targets.length === 1) why.push(`Attacks the ${pieceAt(pos, targets[0])} on ${sqName(targets[0])}.`);
      const lone = pos.material(them) === 0 && pos.material(us) >= 500;
      if (lone) {
        const ek = pos.kings[them];
        const esc = replies.length;
        if (p === K) why.push('Brings your king closer: in these endings your king must help the other pieces deliver mate.');
        else why.push(`Takes squares from the enemy king, which now has ${esc} legal move${esc === 1 ? '' : 's'}. Keep shrinking its box toward the edge.`);
        void ek;
      }
      if (!lone && (p === N || p === B) && (f >> 4) === (us ? 7 : 0) && earlyGame) why.push(`Develops the ${name}, bringing a new piece into the game.`);
      const center = [51, 52, 67, 68];
      if (!lone && earlyGame && (center.includes(t) || (p === P && [50, 53, 66, 69].includes(t) === false && center.includes(t)))) why.push('Fights for the center, the most important squares early on.');
      if (p === P && !mPromo(m)) {
        const r = t >> 4, file = t & 7; let passed = true;
        for (let ff = Math.max(0, file - 1); ff <= Math.min(7, file + 1); ff++)
          for (let rr = 0; rr < 8; rr++) { const q = pos.b[rr * 16 + ff]; if (q === (P | (them << 3)) && (us === 0 ? rr > r : rr < r)) passed = false; }
        if (passed && (us === 0 ? r >= 4 : r <= 3)) why.push('Pushes a passed pawn toward promotion.');
      }
      if (wasHanging && !capName) why.push(`Moves the ${name} out of danger.`);
      if (p !== K && isHanging(pos, t) && !check && !capName) why.push(`Note: the ${name} can be taken on ${sqName(t)}, but the coach calculated that this works out.`);
      // what does the move threaten next? (let the opponent pass and look)
      if (!check && opts.threats !== false) {
        pos.makeNull();
        const tr = search(pos, { depth: 3, time: 60 });
        if (tr.best) {
          const tm = mateIn(tr.score), tsan = pos.san(tr.best);
          if (tm > 0) why.push(`Threatens checkmate${tm === 1 ? ' with ' + tsan : ''} next move.`);
          else if ((mFlag(tr.best) & 1) && tr.score >= 250) why.push(`Threatens ${tsan}, winning material.`);
        }
        pos.unmakeNull();
      }
    }
    pos.unmake();
    // what the forced line leads to
    if (opts.pv && opts.pv.length > 1 && !(why[0] || '').startsWith('Checkmate')) {
      const q = new Pos(pos.fen()); const before = q.material(us) - q.material(them); const sans = []; let mated = false;
      for (const u of opts.pv.slice(0, 8)) { const mm = q.fromUci(u); if (!mm) break; sans.push(q.san(mm)); q.make(mm); if (q.status() === 'checkmate') { mated = true; break; } }
      const gain = (q.material(us) - q.material(them)) - before;
      if (mated && q.side === them) why.push(`Leads to checkmate by force: ${sans.join(' ')}.`);
      else if (gain >= 150 && sans.length >= 3) why.push(`The idea: after ${sans.slice(0, 5).join(' ')} you come out about ${Math.round(gain / 100)} point${Math.round(gain / 100) === 1 ? '' : 's'} of material ahead.`);
    }
    if (!why.length) why.push(p === K ? 'A quiet king move that keeps it safe.' : `Improves the ${name}, putting it on a more useful square.`);
    return why;
  }

  // pieces of colour c that are under real threat right now
  function dangers(pos, c) {
    const out = [];
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = pos.b[s]; if (!p || (p >> 3) !== c || (p & 7) === K || (p & 7) === P) continue;
      if (isHanging(pos, s)) out.push(`Your ${NAMES[p & 7]} on ${sqName(s)} is under attack.`);
    }
    return out;
  }

  return { Pos, search, rootScores, evaluate, explain, dangers, mateIn, ttClear, sqName, sqFrom, mFrom, mTo, mPromo, mFlag, MATE, START, VAL, NAMES };
}
if (typeof module !== 'undefined') module.exports = ChessEngine;

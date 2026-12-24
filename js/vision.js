// Reads a chess position from a screenshot: finds the board, then recognises each square.
function BoardVision(TEMPLATE_SETS) {
  const TYPES = 'KQRBNP';
  const G = 64; // pixels per square when sampling

  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ---------- board detection ----------
  function detect(src) {
    const W = src.width, H = src.height;
    const sc = Math.min(1, 420 / Math.max(W, H));
    const w = Math.max(16, Math.round(W * sc)), h = Math.max(16, Math.round(H * sc));
    const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    const I = [0, 1, 2].map(() => new Float64Array((w + 1) * (h + 1)));
    for (let ch = 0; ch < 3; ch++) {
      const S = I[ch];
      for (let yy = 0; yy < h; yy++) {
        let row = 0;
        for (let xx = 0; xx < w; xx++) { row += d[(yy * w + xx) * 4 + ch]; S[(yy + 1) * (w + 1) + xx + 1] = S[yy * (w + 1) + xx + 1] + row; }
      }
    }
    const rect = (S, x0, y0, x1, y1) => { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.max(x0 + 1, Math.round(x1)); y1 = Math.max(y0 + 1, Math.round(y1)); return (S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
    const bg = new Float32Array(64 * 3);
    function score(bx, by, s, chans) {
      const q = s / 8, p = Math.max(1, q * 0.12), e = Math.max(0.5, q * 0.08);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        const x0 = bx + j * q, y0 = by + i * q, xa = x0 + e, xb = x0 + q - e - p, ya = y0 + e, yb = y0 + q - e - p;
        for (let ch = 0; ch < chans; ch++) {
          const S = I[ch];
          const v0 = rect(S, xa, ya, xa + p, ya + p), v1 = rect(S, xb, ya, xb + p, ya + p), v2 = rect(S, xa, yb, xa + p, yb + p), v3 = rect(S, xb, yb, xb + p, yb + p);
          bg[(i * 8 + j) * 3 + ch] = (v0 + v1 + v2 + v3 - Math.max(v0, v1, v2, v3) - Math.min(v0, v1, v2, v3)) / 2;
        }
      }
      const m = [[0, 0, 0], [0, 0, 0]];
      for (let k = 0; k < 64; k++) { const g = ((k >> 3) + (k & 7)) & 1; for (let ch = 0; ch < chans; ch++) m[g][ch] += bg[k * 3 + ch] / 32; }
      let sep = 0; for (let ch = 0; ch < chans; ch++) sep += (m[0][ch] - m[1][ch]) ** 2; sep = Math.sqrt(sep);
      if (sep < 10) return 0;
      let dev = 0;
      for (let k = 0; k < 64; k++) { const g = ((k >> 3) + (k & 7)) & 1; let dd = 0; for (let ch = 0; ch < chans; ch++) dd += (bg[k * 3 + ch] - m[g][ch]) ** 2; dev += Math.min(sep, Math.sqrt(dd)); }
      dev /= 64;
      return (sep - 2 * dev) / (sep + 10);
    }
    // cheap first look on 16 spread-out squares: throws out most places that can't be a board, so few need the full check
    const QK = [0, 2, 5, 7], qv = new Float32Array(16);
    function maybe(bx, by, s) {
      const q = s / 8, p = Math.max(1, q * 0.12), e = Math.max(0.5, q * 0.08), S = I[0];
      let a = 0, b = 0;
      for (let k = 0; k < 16; k++) {
        const i = QK[k >> 2], j = QK[k & 3], xa = bx + j * q + e, xb = bx + j * q + q - e - p, ya = by + i * q + e, yb = by + i * q + q - e - p;
        const v0 = rect(S, xa, ya, xa + p, ya + p), v1 = rect(S, xb, ya, xb + p, ya + p), v2 = rect(S, xa, yb, xa + p, yb + p), v3 = rect(S, xb, yb, xb + p, yb + p);
        const v = qv[k] = (v0 + v1 + v2 + v3 - Math.max(v0, v1, v2, v3) - Math.min(v0, v1, v2, v3)) / 2;
        if ((i + j) & 1) b += v; else a += v;
      }
      a /= 8; b /= 8; const sep = Math.abs(a - b); if (sep < 6) return false;
      let dev = 0; for (let k = 0; k < 16; k++) dev += Math.min(sep, Math.abs(qv[k] - ((QK[k >> 2] + QK[k & 3]) & 1 ? b : a)));
      return sep - 2 * dev / 16 > -0.1 * sep;
    }
    const md = Math.min(w, h), bonus = s => 1 + 0.15 * s / md;
    let cands = [];
    for (let s = md; s >= md * 0.2; s *= 0.96) {
      const st = Math.max(1.5, s / 36);
      for (let by = 0; by + s <= h; by += st) for (let bx = 0; bx + s <= w; bx += st) {
        if (!maybe(bx, by, s)) continue;
        const v = score(bx, by, s, 1) * bonus(s);
        if (v > 0.1) cands.push({ v, bx, by, s });
      }
    }
    cands.sort((a, b) => b.v - a.v);
    // keep distinct candidates
    const keep = [];
    for (const c0 of cands) { if (keep.length >= 10) break; if (keep.some(k => Math.abs(k.bx - c0.bx) < k.s / 16 && Math.abs(k.by - c0.by) < k.s / 16 && Math.abs(k.s - c0.s) < k.s / 16)) continue; keep.push(c0); }
    let best = { v: -1 };
    for (const k of keep) {
      let r = { v: score(k.bx, k.by, k.s, 3) * bonus(k.s), bx: k.bx, by: k.by, s: k.s };
      for (let it = 0; it < 4; it++) {
        const st = Math.max(0.5, r.s / 40) / (1 + it);
        const base = r;
        for (let ds = -2; ds <= 2; ds++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const s = base.s + ds * st, bx = base.bx + dx * st, by = base.by + dy * st;
          if (bx < 0 || by < 0 || bx + s > w || by + s > h) continue;
          const v = score(bx, by, s, 3) * bonus(s);
          if (v > r.v) r = { v, bx, by, s };
        }
      }
      if (r.v > best.v) best = r;
      if (best.v > 0.95) break; // a clean board: no need to polish the other candidates
    }
    if (best.v <= 0.15) return null;
    const box = { x: best.bx / sc, y: best.by / sc, size: best.s / sc, confidence: best.v };
    return snap(src, box);
  }

  // precise fit of the grid lines using edge strength near the rough box
  function snap(src, box) {
    const R = 512 / box.size; // work so the board is ~512px
    const pad = box.size * 0.08;
    const x0 = Math.max(0, box.x - pad), y0 = Math.max(0, box.y - pad);
    const x1 = Math.min(src.width, box.x + box.size + pad), y1 = Math.min(src.height, box.y + box.size + pad);
    const w = Math.round((x1 - x0) * R), h = Math.round((y1 - y0) * R);
    if (w < 64 || h < 64) return box;
    const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.5 + d[i * 4 + 2] * 0.2;
    const bx = (box.x - x0) * R, by = (box.y - y0) * R, S = box.size * R;
    const colP = new Float32Array(w), rowP = new Float32Array(h);
    const ya = Math.max(1, Math.round(by)), yb = Math.min(h - 1, Math.round(by + S));
    const xa = Math.max(1, Math.round(bx)), xb = Math.min(w - 1, Math.round(bx + S));
    for (let yy = ya; yy < yb; yy++) for (let xx = 1; xx < w; xx++) colP[xx] += Math.abs(L[yy * w + xx] - L[yy * w + xx - 1]);
    for (let yy = 1; yy < h; yy++) for (let xx = xa; xx < xb; xx++) rowP[yy] += Math.abs(L[yy * w + xx] - L[(yy - 1) * w + xx]);
    function fit(P, start, size) {
      let best = { v: -1, o: start, q: size / 8 };
      const val = t => { const i = Math.floor(t), f = t - i; if (i < 1 || i + 1 >= P.length) return 0; return Math.max(P[i], P[i + 1] * f + P[i] * (1 - f), P[i - 1] * 0.5); };
      for (let q = size / 8 * 0.95; q <= size / 8 * 1.05; q += 0.25) {
        for (let o = start - size / 16; o <= start + size / 16; o += 0.5) {
          let v = 0; for (let j = 1; j <= 7; j++) v += val(o + j * q);
          if (v > best.v) best = { v, o, q };
        }
      }
      return best;
    }
    const fx = fit(colP, bx, S), fy = fit(rowP, by, S);
    const q = (fx.q + fy.q) / 2;
    return { x: x0 + fx.o / R, y: y0 + fy.o / R, size: q * 8 / R, confidence: box.confidence };
  }

  // ---------- square reading ----------
  function blur(m, n) {
    const o = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || xx < 0 || yy >= n || xx >= n) continue; s += m[yy * n + xx]; c++; }
      o[y * n + x] = s / c;
    }
    return o;
  }
  function features(mask) {
    let x0 = G, y0 = G, x1 = -1, y1 = -1, area = 0;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (mask[y * G + x]) { area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const B = 16, bb = new Float32Array(B * B);
    if (area) {
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.max(bw, bh);
      const ox = x0 - (side - bw) / 2, oy = y0 - (side - bh) / 2;
      for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
        let s = 0, c = 0;
        for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
          const px = Math.floor(ox + (x + (sx + 0.5) / 2) * side / B), py = Math.floor(oy + (y + (sy + 0.5) / 2) * side / B);
          c++; if (px >= 0 && py >= 0 && px < G && py < G) s += mask[py * G + px];
        }
        bb[y * B + x] = s / c;
      }
    }
    return { sq: blur(mask, G), bb: blur(bb, B), area: area / (G * G), hRatio: area ? (y1 - y0 + 1) / G : 0, wRatio: area ? (x1 - x0 + 1) / G : 0 };
  }
  function grayMap(mask, lum) {
    let x0 = G, y0 = G, x1 = -1, y1 = -1;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (mask[y * G + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const g = new Uint8Array(256).fill(255); if (x1 < 0) return g;
    const side = Math.max(x1 - x0 + 1, y1 - y0 + 1), ox = x0 - (side - (x1 - x0 + 1)) / 2, oy = y0 - (side - (y1 - y0 + 1)) / 2;
    for (let cy = 0; cy < 16; cy++) for (let cx = 0; cx < 16; cx++) {
      let sl = 0, sa = 0, n = 0;
      for (let yy = Math.floor(oy + cy * side / 16); yy < Math.floor(oy + (cy + 1) * side / 16); yy++) for (let xx = Math.floor(ox + cx * side / 16); xx < Math.floor(ox + (cx + 1) * side / 16); xx++) {
        n++; if (xx < 0 || yy < 0 || xx >= G || yy >= G) continue; const i = yy * G + xx; if (mask[i]) { sa++; sl += lum[i]; }
      }
      if (n && sa / n >= 0.5) g[cy * 16 + cx] = Math.min(254, Math.round(sl / sa));
    }
    return g;
  }
  function grayDist(a, b) { let s = 0, n = 0; for (let i = 0; i < 256; i++) if (a[i] < 255 && b[i] < 255) { s += Math.abs(a[i] - b[i]); n++; } return n >= 20 ? s / n : 999; }
  function sim(a, b) { let mn = 0, mx = 0; for (let i = 0; i < a.length; i++) { const p = a[i], q = b[i]; if (p < q) { mn += p; mx += q; } else { mn += q; mx += p; } } return mx ? mn / mx : 0; }
  function tscore(f, T) { return 0.3 * sim(f.sq, T.sq) + 0.7 * sim(f.bb, T.bb) - 1.2 * Math.abs(f.rh - T.rh) - 0.6 * Math.abs(f.rw - T.rw); }
  function relSizes(list) { const m = Math.max(...list.map(f => f.hRatio)) || 1; for (const f of list) { f.rh = f.hRatio / m; f.rw = f.wRatio / m; } return m; }

  function decode(b64) {
    // templates are stored at 32x32; scale up to G
    const bin = atob(b64), m = new Uint8Array(G * G), k = G / 32;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const i = ((y / k) | 0) * 32 + ((x / k) | 0); m[y * G + x] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1; }
    return fillHoles(m);
  }
  const defaults = [];
  for (const set of TEMPLATE_SETS || []) {
    const one = [];
    for (const key in set) {
      const [mb, gb] = set[key].split('|');
      const f = features(decode(mb)); f.t = key[1]; f.c = key[0];
      if (gb) { const bin = atob(gb); f.gray = new Uint8Array(256); for (let i = 0; i < 256; i++) f.gray[i] = bin.charCodeAt(i); }
      one.push(f);
    }
    relSizes(one); defaults.push(one);
  }
  let calibrated = null;

  function sample(src, box) {
    const c = mk(G * 8, G * 8), x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, box.x, box.y, box.size, box.size, 0, 0, G * 8, G * 8);
    return x.getImageData(0, 0, G * 8, G * 8).data;
  }
  // a square's own colour: the middle value all the way round its rim, so labels in one or two corners don't count
  function squareBg(d, i, j) {
    const W = G * 8, X = j * G, Y = i * G, v = [[], [], []];
    for (let t = 3; t < G - 3; t++) for (const m of [3, 4]) for (const [x, y] of [[t, m], [t, G - 1 - m], [m, t], [G - 1 - m, t]]) {
      const o = ((Y + y) * W + X + x) * 4; for (let ch = 0; ch < 3; ch++) v[ch].push(d[o + ch]);
    }
    return v.map(a => { a.sort((p, q) => p - q); return a[a.length >> 1]; });
  }
  // fill closed outlines: a white piece on a near-white square only shows its outline
  function fillHoles(mask) {
    const out = new Uint8Array(G * G), st = [];
    const go = k => { if (!mask[k] && !out[k]) { out[k] = 1; st.push(k); } };
    for (let t = 0; t < G; t++) { go(t); go((G - 1) * G + t); go(t * G); go(t * G + G - 1); }
    while (st.length) { const k = st.pop(), x = k % G; if (x) go(k - 1); if (x < G - 1) go(k + 1); if (k >= G) go(k - G); if (k < G * (G - 1)) go(k + G); }
    for (let k = 0; k < G * G; k++) if (!out[k]) mask[k] = 1;
    return mask;
  }
  // the board's two square colours: [colour of the top-left square's kind, the other kind]
  function boardColours(d) {
    const v = [[[], [], []], [[], [], []]];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const b = squareBg(d, i, j); for (let ch = 0; ch < 3; ch++) v[(i + j) & 1][ch].push(b[ch]); }
    return v.map(k => k.map(a => { a.sort((x, y) => x - y); return (a[15] + a[16]) / 2; }));
  }
  // Coordinate labels (a-h, 1-8) are printed on the edge squares in the other square colour, and can touch the piece:
  // the "c" under a bishop on c1 made its base look wider, so it read as another piece. Rub the label out of the mask.
  function rubLabels(d, i, j, mask, other) {
    if (i !== 0 && i !== 7 && j !== 0 && j !== 7) return 0;
    const W = G * 8, hit = [];
    for (let y = 1; y < G - 1; y++) {
      if (y >= G * 0.36 && y < G * 0.64) continue;
      for (let x = 1; x < G - 1; x++) {
        if ((x >= G * 0.3 && x < G * 0.7) || !mask[y * G + x]) continue;
        const o = ((i * G + y) * W + j * G + x) * 4;
        if (Math.hypot(d[o] - other[0], d[o + 1] - other[1], d[o + 2] - other[2]) < 26) hit.push(y * G + x);
      }
    }
    if (hit.length < 6) return 0;
    for (const k of hit) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mask[k + dy * G + dx] = 0;
    return hit.length;
  }
  function squareInfo(d, i, j, other) {
    const W = G * 8, X = j * G, Y = i * G;
    const px = (x, y) => (((Y + y) * W) + X + x) * 4;
    const bg = squareBg(d, i, j);
    const mask = new Uint8Array(G * G), lum = new Float32Array(G * G);
    for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) {
      const o = px(x, y), r = d[o], g = d[o + 1], b = d[o + 2];
      lum[y * G + x] = 0.299 * r + 0.587 * g + 0.114 * b;
      if (Math.hypot(r - bg[0], g - bg[1], b - bg[2]) > 34) mask[y * G + x] = 1;
    }
    const rubbed = other ? rubLabels(d, i, j, mask, other) : 0;
    fillHoles(mask);
    // keep only big connected blobs (drops coordinate letters and specks)
    const lab = new Int16Array(G * G), sizes = [0];
    for (let i = 0; i < G * G; i++) {
      if (!mask[i] || lab[i]) continue;
      const id = sizes.length; let n = 0; const st = [i]; lab[i] = id;
      while (st.length) {
        const k = st.pop(); n++; const kx = k % G, ky = (k / G) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const xx = kx + dx, yy = ky + dy; if (xx < 0 || yy < 0 || xx >= G || yy >= G) continue;
          const kk = yy * G + xx; if (mask[kk] && !lab[kk]) { lab[kk] = id; st.push(kk); }
        }
      }
      sizes.push(n);
    }
    const big = Math.max(0, ...sizes);
    let centre = 0, total = 0; const lums = [];
    for (let i = 0; i < G * G; i++) {
      if (!mask[i]) continue;
      if (sizes[lab[i]] < big * 0.25 || sizes[lab[i]] < 40) { mask[i] = 0; continue; }
      total++; lums.push(lum[i]);
      const x = i % G, y = (i / G) | 0; if (x >= G * 0.31 && x < G * 0.69 && y >= G * 0.25 && y < G * 0.75) centre++;
    }
    let occupied = centre / (G * G * 0.38 * 0.5) > 0.12 && total > G * G * 0.07;
    // sites draw a round dot on squares a selected piece can move to: small, centred, filled, flat colour. Not a piece.
    if (occupied && total < G * G * 0.2) {
      let x0 = G, y0 = G, x1 = 0, y1 = 0;
      for (let i = 0; i < G * G; i++) if (mask[i]) { const x = i % G, y = (i / G) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const m = lums.reduce((a, b) => a + b, 0) / lums.length, sd = Math.sqrt(lums.reduce((a, b) => a + (b - m) * (b - m), 0) / lums.length);
      const round = Math.abs(bw - bh) <= G * 0.08 && bw < G * 0.5 && Math.abs(cx - G / 2) < G * 0.1 && Math.abs(cy - G / 2) < G * 0.1 && total / (bw * bh) > 0.62;
      if (round && sd < 14) occupied = false;
    }
    let tone = 0;
    if (occupied) {
      // tone of the piece's inside (one pixel in from its outline), so thin outlines don't decide the colour
      const inner = [];
      for (let y = 1; y < G - 1; y++) for (let x = 1; x < G - 1; x++) {
        const i = y * G + x; if (!mask[i]) continue;
        if (x > 2 && y > 2 && x < G - 3 && y < G - 3 && mask[i - 2] && mask[i + 2] && mask[i - 2 * G] && mask[i + 2 * G] && mask[i - 1] && mask[i + 1] && mask[i - G] && mask[i + G]) inner.push(lum[i]);
      }
      const src = inner.length >= 30 ? inner : lums;
      src.sort((a, b) => a - b); tone = src[Math.floor(src.length * 0.65)];
    }
    const color = '';
    return { occupied, color, tone, mask, bg, rubbed, gray: occupied ? grayMap(mask, lum) : null };
  }

  // split pieces into light and dark by their tone (2-means)
  function assignColours(infos) {
    const occ = infos.filter(s => s.occupied); if (!occ.length) return false;
    const t = occ.map(s => s.tone);
    let a = Math.min(...t), b = Math.max(...t);
    if (b - a < 60) { const th = 128; occ.forEach(s => s.color = s.tone > th ? 'w' : 'b'); return false; }
    for (let it = 0; it < 10; it++) {
      const A = t.filter(v => Math.abs(v - a) <= Math.abs(v - b)), Bc = t.filter(v => Math.abs(v - a) > Math.abs(v - b));
      if (A.length) a = A.reduce((x, y) => x + y, 0) / A.length; if (Bc.length) b = Bc.reduce((x, y) => x + y, 0) / Bc.length;
    }
    const th = (a + b) / 2; occ.forEach(s => s.color = s.tone > th ? 'w' : 'b');
    // true when the two sides' tones are far apart and no piece sits in between
    return b - a > 90 && t.every(v => Math.abs(v - th) > (b - a) * 0.25);
  }
  function read(src, box, noAuto) {
    const d = sample(src, box), cells = [], infos = [], cols = boardColours(d);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const other = cols[(i + j + 1) & 1], s = squareInfo(d, i, j, other);
      s.f = s.occupied ? features(s.mask) : null;
      // on boards whose light squares match the white pieces, rubbing can nibble the piece: score the untouched shape too
      if (s.f && s.rubbed) { const raw = squareInfo(d, i, j); if (raw.occupied) s.raw = features(raw.mask); }
      infos.push(s);
    }
    // a board that is exactly the starting setup teaches the piece style automatically
    if (!noAuto && infos.every((s, k) => s.occupied === ((k >> 3) <= 1 || (k >> 3) >= 6))) {
      const r = calibrate(src, box); if (r.ok) { const out = read(src, box, true); out.learned = true; return out; }
    }
    const top = relSizes(infos.filter(s => s.f).map(s => s.f));
    for (const s of infos) if (s.raw) { s.raw.rh = s.raw.hRatio / top; s.raw.rw = s.raw.wRatio / top; }
    const clear = assignColours(infos);
    // every piece on a board comes from the same set, so read them all with the set that fits the whole board best
    const match = (s, T) => s.raw ? Math.max(tscore(s.f, T), tscore(s.raw, T)) : tscore(s.f, T);
    // (a style learned from one site is only a candidate: it must not decide what the pieces on another site are)
    let pool = defaults[0], bestFit = -1e9;
    for (const set of calibrated ? [calibrated, ...defaults] : defaults) {
      let fit = 0; for (const s of infos) if (s.f) fit += Math.max(...set.map(T => match(s, T)));
      if (fit > bestFit) { bestFit = fit; pool = set; }
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const s = infos[i * 8 + j];
      if (!s.occupied) { cells.push(null); continue; }
      const f = s.f;
      const scores = {};
      for (const t of TYPES) scores[t] = -9;
      for (const T of pool) { const v = match(s, T); if (v > scores[T.t]) scores[T.t] = v; }
      // colour: compare the inside shading with white and black versions of the likely piece types
      const best2 = Object.keys(scores).sort((a, b) => scores[b] - scores[a]).slice(0, 2);
      const dist = { w: 999, b: 999 };
      for (const T of pool) if (T.gray && best2.includes(T.t)) { const v = grayDist(s.gray, T.gray); if (v < dist[T.c]) dist[T.c] = v; }
      if (!clear && (dist.w < 999 || dist.b < 999)) s.color = dist.w <= dist.b ? 'w' : 'b';
      cells.push({ color: s.color, scores, row: i });
    }
    // orientation: first from the board's own coordinate labels (1 vs 8, a vs h), then from where the white pieces stand
    const labels = labelOrientation(d, infos, cols);
    let wb = 0, wt = 0;
    cells.forEach((c, k) => { if (c && c.color === 'w') { if ((k >> 3) >= 4) wb++; else wt++; } });
    const flipped = labels !== 0 ? labels < 0 : wt > wb;
    const ranked = c => Object.keys(c.scores).sort((a, b) => c.scores[b] - c.scores[a]);
    const board = cells.map(c => c ? { color: c.color, type: ranked(c)[0] } : null);
    // pawns can't stand on the first or last rank
    board.forEach((p, k) => { if (p && p.type === 'P' && ((k >> 3) === 0 || (k >> 3) === 7)) p.type = ranked(cells[k]).find(t => t !== 'P' && t !== 'K') || 'Q'; });
    // exactly one king per colour
    for (const col of 'wb') {
      const idx = board.map((p, k) => p && p.color === col ? k : -1).filter(k => k >= 0);
      if (!idx.length) continue;
      const kings = idx.filter(k => board[k].type === 'K');
      const keep = (kings.length ? kings : idx).sort((a, b) => cells[b].scores.K - cells[a].scores.K)[0];
      for (const k of kings) if (k !== keep) board[k].type = ranked(cells[k]).find(t => t !== 'K' && !(t === 'P' && ((k >> 3) % 7 === 0))) || 'Q';
      board[keep].type = 'K';
    }
    // piece counts must be possible: extra queens/rooks/bishops/knights only through promotion
    const BASE = { Q: 1, R: 2, B: 2, N: 2 };
    for (const col of 'wb') {
      for (let guard = 0; guard < 40; guard++) {
        const idx = board.map((p, k) => p && p.color === col ? k : -1).filter(k => k >= 0);
        const cnt = { K: 0, Q: 0, R: 0, B: 0, N: 0, P: 0 }; idx.forEach(k => cnt[board[k].type]++);
        const promo = Math.min(1, Math.max(0, 8 - cnt.P)); // more than one promoted piece is very rare
        const extra = t => Math.max(0, cnt[t] - BASE[t]);
        const totalExtra = ['Q', 'R', 'B', 'N'].reduce((a, t) => a + extra(t), 0);
        const pawnsOk = cnt.P <= 8;
        if (totalExtra <= promo && pawnsOk) break;
        // pick the over-full type and its least certain square, move it to the best type that still has room
        const over = pawnsOk ? ['Q', 'R', 'B', 'N'].filter(t => extra(t) > 0) : ['P'];
        let bestK = -1, bestT = '', bestLoss = 1e9;
        for (const k of idx) {
          const t0 = board[k].type; if (!over.includes(t0)) continue;
          for (const t of TYPES) {
            if (t === t0 || t === 'K') continue;
            if (t === 'P' && ((k >> 3) === 0 || (k >> 3) === 7 || cnt.P >= 8)) continue;
            if (t !== 'P' && cnt[t] >= BASE[t] && !(t0 === 'P')) continue;
            const loss = cells[k].scores[t0] - cells[k].scores[t];
            if (loss < bestLoss) { bestLoss = loss; bestK = k; bestT = t; }
          }
        }
        if (bestK < 0) break;
        board[bestK].type = bestT;
      }
    }
    const conf = cells.filter(Boolean).map(c => { const r = ranked(c); return c.scores[r[0]] - c.scores[r[1]]; });
    // a reading that can't be a real game (too many pieces, a side with more than 16) is rejected by the caller
    const nW = board.filter(p => p && p.color === 'w').length, nB = board.filter(p => p && p.color === 'b').length;
    const plausible = nW + nB <= 32 && nW <= 16 && nB <= 16 && nW >= 1 && nB >= 1;
    return { board, flipped, labels, plausible, tones: infos.map(s => s.occupied ? Math.round(s.tone) : null), pieces: conf.length, margin: conf.length ? conf.reduce((a, b) => a + b, 0) / conf.length : 0 };
  }

  // ---------- coordinate labels ----------
  // ink bounding box of a small label in one corner of a square (pixels that aren't the square colour or the piece)
  function glyph(d, infos, i, j, corner, other) {
    const W = G * 8, X = j * G, Y = i * G, s = infos[i * 8 + j], bg = s.bg;
    const xr = corner & 1 ? [Math.round(G * 0.64), G - 1] : [1, Math.round(G * 0.36)];
    const yr = corner & 2 ? [Math.round(G * 0.6), G - 1] : [1, Math.round(G * 0.4)];
    let x0 = G, y0 = G, x1 = -1, y1 = -1, n = 0;
    for (let y = yr[0]; y < yr[1]; y++) for (let x = xr[0]; x < xr[1]; x++) {
      if (s.occupied && s.mask[y * G + x]) continue;
      const o = ((Y + y) * W + X + x) * 4;
      const away = Math.hypot(d[o] - bg[0], d[o + 1] - bg[1], d[o + 2] - bg[2]);
      if (away < 45) continue;
      // labels are printed in the other square colour; anything else here is the edge of a piece
      if (other && Math.hypot(d[o] - other[0], d[o + 1] - other[1], d[o + 2] - other[2]) > away) continue;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (n < 6) return null;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (h < 4 || h > G * 0.3 || w > G * 0.24) return null;
    // a label is a compact letter clear of the piece: thin slivers and shapes cut off by the search box are piece edges
    if (n < w * h * 0.28 || (corner & 1 ? x0 === xr[0] : x1 === xr[1] - 1) || (corner & 2 ? y0 === yr[0] : y1 === yr[1] - 1)) return null;
    return { w, h, n };
  }
  // +1 = white at the bottom, -1 = black at the bottom, 0 = can't tell
  function labelOrientation(d, infos, cols) {
    const vote = labelVote(d, infos, cols);
    return vote || labelVote(d, infos, null); // some sites print labels in a colour of their own
  }
  function labelVote(d, infos, cols) {
    const glyphAt = (i, j, c) => glyph(d, infos, i, j, c, cols && cols[(i + j + 1) & 1]);
    let vote = 0;
    for (let c = 0; c < 4; c++) {
      // ranks: the same corner of the top and bottom square in an edge column holds "8" and "1"; "1" is the narrow one
      for (const j of [0, 7]) {
        const top = glyphAt(0, j, c), bot = glyphAt(7, j, c);
        if (!top || !bot || Math.abs(top.h - bot.h) > Math.max(top.h, bot.h) * 0.3) continue;
        if (Math.max(top.n, bot.n) > Math.min(top.n, bot.n) * 3) continue;
        // "1" also takes clearly less ink than "8", in every font: the most reliable sign, so it counts double
        if (bot.w < top.w * 0.75 || bot.n < top.n * 0.8) vote += 2; else if (top.w < bot.w * 0.75 || top.n < bot.n * 0.8) vote -= 2;
      }
      // files: the same corner of the left and right square in an edge row holds "a" and "h"; "h" is the taller one
      for (const i of [0, 7]) {
        const l = glyphAt(i, 0, c), r = glyphAt(i, 7, c);
        if (!l || !r || Math.max(l.h, r.h) > Math.min(l.h, r.h) * 1.5) continue;
        if (l.h < r.h * 0.85) vote += 1; else if (r.h < l.h * 0.85) vote -= 1;
      }
    }
    return Math.sign(vote);
  }

  // learn this site's piece style from a screenshot of the starting position
  function calibrate(src, box) {
    const d = sample(src, box);
    const start = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR'];
    // figure out orientation from colours of row 0
    const cols = boardColours(d), infos = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) infos.push(squareInfo(d, i, j, cols[(i + j + 1) & 1]));
    const avg = rows => { let t = 0, n = 0; for (const r of rows) for (let j = 0; j < 8; j++) { const s = infos[r * 8 + j]; if (s.occupied) { t += s.tone; n++; } } return n ? t / n : 0; };
    const flipped = avg([0, 1]) > avg([6, 7]);
    const acc = {}, out = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const r = flipped ? 7 - i : i, f = flipped ? 7 - j : j;
      const ch = start[r][f]; if (!ch) continue;
      const s = infos[i * 8 + j]; if (!s.occupied) return { ok: false, msg: 'That doesn\u2019t look like the starting position: some home squares look empty.' };
      const key = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
      (acc[key] = acc[key] || []).push(s);
    }
    for (const key in acc) for (const q of acc[key]) { const f = features(q.mask); f.t = key[1]; f.c = key[0]; f.gray = q.gray; out.push(f); }
    relSizes(out);
    calibrated = out;
    return { ok: true, flipped };
  }
  function exportCal() { return calibrated ? calibrated.map(f => ({ t: f.t, c: f.c, sq: Array.from(f.sq, v => Math.round(v * 100)), bb: Array.from(f.bb, v => Math.round(v * 100)), area: f.area, hRatio: f.hRatio, wRatio: f.wRatio, rh: f.rh, rw: f.rw, gray: Array.from(f.gray || []) })) : null; }
  function importCal(a) { calibrated = a ? a.map(f => ({ ...f, sq: Float32Array.from(f.sq, v => v / 100), bb: Float32Array.from(f.bb, v => v / 100), gray: f.gray && f.gray.length ? Uint8Array.from(f.gray) : null })) : null; }

  return { detect, read, calibrate, exportCal, importCal, isCalibrated: () => !!calibrated };
}

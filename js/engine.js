/* Luật cờ tướng + AI. Không phụ thuộc giao diện: chạy được trong trang, trong Web Worker và trong Node.
   Bàn cờ: mảng 90 ô, ô = hàng*9 + cột, hàng 0 là đáy quân Đen, hàng 9 là đáy quân Đỏ.
   Quân: Đỏ dương, Đen âm. 1 Tướng, 2 Sĩ, 3 Tượng, 4 Mã, 5 Xe, 6 Pháo, 7 Tốt.
   Nước đi: from*90 + to. */
function XQFactory() {
  const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7;
  const START = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR';
  const CH = { k: K, a: A, e: E, h: H, r: R, c: C, p: P };
  const ROW = new Int8Array(90), COL = new Int8Array(90);
  for (let i = 0; i < 90; i++) { ROW[i] = (i / 9) | 0; COL[i] = i % 9; }
  const inB = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
  const palace = (r, c, s) => c >= 3 && c <= 5 && (s > 0 ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
  const home = (r, s) => (s > 0 ? r >= 5 : r <= 4);

  // Bảng bước tính sẵn cho từng ô
  const rays = [], horse = [], horseFrom = [], kingT = [[], []], advT = [[], []], eleT = [[], []], pawnT = [[], []];
  const D4 = [[-1, 0], [1, 0], [0, -1], [0, 1]], X4 = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (let i = 0; i < 90; i++) {
    const r = ROW[i], c = COL[i];
    rays.push(D4.map(([dr, dc]) => { const l = []; for (let a = r + dr, b = c + dc; inB(a, b); a += dr, b += dc) l.push(a * 9 + b); return l; }));
    const h = [], hf = [];
    for (const [dr, dc] of X4) for (const [m, n] of [[2, 1], [1, 2]]) {
      const a = r + dr * m, b = c + dc * n;
      if (!inB(a, b)) continue;
      const leg = m === 2 ? (r + dr) * 9 + c : r * 9 + c + dc;          // chân mã khi đi từ i
      const legBack = m === 2 ? (a - dr) * 9 + b : a * 9 + b - dc;      // chân mã khi quân ở a,b ăn vào i
      h.push(a * 9 + b, leg); hf.push(a * 9 + b, legBack);
    }
    horse.push(h); horseFrom.push(hf);
    for (const s of [1, -1]) {
      const k = s > 0 ? 0 : 1;
      kingT[k].push(palace(r, c, s) ? D4.map(d => [r + d[0], c + d[1]]).filter(q => palace(q[0], q[1], s)).map(q => q[0] * 9 + q[1]) : []);
      advT[k].push(palace(r, c, s) ? X4.map(d => [r + d[0], c + d[1]]).filter(q => palace(q[0], q[1], s)).map(q => q[0] * 9 + q[1]) : []);
      const e = [];
      for (const d of X4) { const a = r + d[0] * 2, b = c + d[1] * 2; if (inB(a, b) && home(a, s) && home(r, s)) e.push(a * 9 + b, (r + d[0]) * 9 + c + d[1]); }
      eleT[k].push(e);
      const p = [], f = r - s;
      if (inB(f, c)) p.push(f * 9 + c);
      if (!home(r, s)) { if (c > 0) p.push(i - 1); if (c < 8) p.push(i + 1); }
      pawnT[k].push(p);
    }
  }

  function parse(fen) {
    const b = new Int8Array(90);
    let i = 0;
    for (const ch of fen) {
      if (ch === '/') continue;
      if (ch >= '1' && ch <= '9') { i += +ch; continue; }
      const t = CH[ch.toLowerCase()];
      b[i++] = ch === ch.toLowerCase() ? -t : t;
    }
    return b;
  }
  const start = () => parse(START);

  // Sinh nước giả hợp lệ, gồm cả "lộ mặt tướng" như một nước ăn tướng
  function gen(b, s, capsOnly) {
    const out = [], k = s > 0 ? 0 : 1;
    const add = (f, t) => { const v = b[t] * s; if (v < 0 || (v === 0 && !capsOnly)) out.push(f * 90 + t); };
    for (let i = 0; i < 90; i++) {
      const p = b[i] * s;
      if (p <= 0) continue;
      if (p === R || p === C) {
        for (const ray of rays[i]) {
          let j = 0;
          for (; j < ray.length && !b[ray[j]]; j++) if (!capsOnly) out.push(i * 90 + ray[j]);
          if (p === C) for (j++; j < ray.length && !b[ray[j]]; j++);
          if (j < ray.length && b[ray[j]] * s < 0) out.push(i * 90 + ray[j]);
        }
      } else if (p === H) { const h = horse[i]; for (let j = 0; j < h.length; j += 2) if (!b[h[j + 1]]) add(i, h[j]); }
      else if (p === E) { const e = eleT[k][i]; for (let j = 0; j < e.length; j += 2) if (!b[e[j + 1]]) add(i, e[j]); }
      else if (p === P) for (const t of pawnT[k][i]) add(i, t);
      else if (p === A) for (const t of advT[k][i]) add(i, t);
      else {
        for (const t of kingT[k][i]) add(i, t);
        for (const t of rays[i][s > 0 ? 0 : 1]) if (b[t]) { if (b[t] === -s * K) out.push(i * 90 + t); break; }
      }
    }
    return out;
  }

  function inCheck(b, s) {
    let k = -1;
    const a = s > 0 ? 63 : 0;
    for (let i = a; i < a + 27; i++) if (b[i] === s * K) { k = i; break; }
    if (k < 0) return true;
    for (let d = 0; d < 4; d++) {
      const ray = rays[k][d];
      let n = 0;
      for (let j = 0; j < ray.length; j++) {
        const v = b[ray[j]] * -s;
        if (!v) continue;
        if (n === 0) { if (v === R || (v === K && d < 2)) return true; if (v === P && j === 0 && (d > 1 || (s > 0 ? d === 0 : d === 1))) return true; }
        else { if (v === C) return true; break; }
        n++;
      }
    }
    const h = horseFrom[k];
    for (let j = 0; j < h.length; j += 2) if (b[h[j]] === -s * H && !b[h[j + 1]]) return true;
    return false;
  }

  function legal(b, s) {
    return gen(b, s, false).filter(m => {
      const f = (m / 90) | 0, t = m % 90, cap = b[t];
      if (cap === -s * K) return false;
      b[t] = b[f]; b[f] = 0;
      const ok = !inCheck(b, s);
      b[f] = b[t]; b[t] = cap;
      return ok;
    });
  }

  // ---------- Lượng giá ----------
  const VAL = [0, 20000, 210, 210, 450, 1000, 480, 90];
  const PST = new Int16Array(15 * 90);
  for (let i = 0; i < 90; i++) {
    const r = ROW[i], c = COL[i], adv = 9 - r, mid = 4 - Math.abs(4 - c);
    const v = [0, 0, 0, 0, 0, 0, 0, 0];
    v[K] = (c === 4 ? 12 : 0) - adv * 14;
    v[A] = r === 8 && c === 4 ? 8 : 0;
    v[E] = c === 4 ? 12 : c === 0 || c === 8 ? -10 : 0;
    v[H] = mid * 7 + Math.min(adv, 7) * 9 - (r === 9 ? 25 : 0) - (adv === 9 ? 40 : 0) - (r === 8 && c === 4 ? 40 : 0);
    v[R] = mid * 5 + (r < 9 ? 14 : 0) + (adv >= 5 ? 14 : 0) + (adv === 7 || adv === 8 ? 10 : 0);
    v[C] = (c === 4 ? 26 : mid * 3) + (r === 9 ? -6 : 0) + (adv === 9 ? 22 : 0);
    v[P] = adv < 5 ? (adv === 4 ? 14 : 0) + (c % 4 === 0 ? 0 : 6) : adv === 9 ? 25 : 80 + mid * 16 + Math.min(adv - 5, 2) * 22;
    for (let p = 1; p < 8; p++) { PST[(p + 7) * 90 + i] = VAL[p] + v[p]; PST[(7 - p) * 90 + 89 - i] = -(VAL[p] + v[p]); }
  }

  // ---------- Tìm kiếm ----------
  let seed = 20240607;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = new Int32Array(1350), Z2 = new Int32Array(1350);
  for (let i = 0; i < 1350; i++) { Z1[i] = rnd(); Z2[i] = rnd(); }
  const SZ1 = rnd(), SZ2 = rnd(), TN = 1 << 19;
  let tk, tm, ts, td; // bảng băm: khoá, nước, điểm, độ sâu|cờ
  const MATE = 30000;

  function think(board, side, opt) {
    const b = Int8Array.from(board), t0 = Date.now(), limit = opt.ms || 1000, maxD = opt.depth || 20;
    if (!tk) { tk = new Int32Array(TN); tm = new Int16Array(TN); ts = new Int16Array(TN); td = new Int16Array(TN); }
    tk.fill(0); td.fill(0);
    let sc = 0, k1 = 0, k2 = 0, nodes = 0, stop = false;
    for (let i = 0; i < 90; i++) if (b[i]) { const x = (b[i] + 7) * 90 + i; sc += PST[x]; k1 ^= Z1[x]; k2 ^= Z2[x]; }
    if (side < 0) { k1 ^= SZ1; k2 ^= SZ2; }
    const hist = new Int32Array(8100), path = [];

    function make(m) {
      const f = (m / 90) | 0, t = m % 90, p = b[f], q = b[t];
      const x = (p + 7) * 90;
      sc += PST[x + t] - PST[x + f]; k1 ^= Z1[x + t] ^ Z1[x + f] ^ SZ1; k2 ^= Z2[x + t] ^ Z2[x + f] ^ SZ2;
      if (q) { const y = (q + 7) * 90 + t; sc -= PST[y]; k1 ^= Z1[y]; k2 ^= Z2[y]; }
      b[t] = p; b[f] = 0;
      return q;
    }
    function undo(m, q, s0, a, c) { const f = (m / 90) | 0, t = m % 90; b[f] = b[t]; b[t] = q; sc = s0; k1 = a; k2 = c; }
    function order(ms, best) {
      const w = ms.map(m => {
        if (m === best) return 1e9;
        const q = b[m % 90];
        return q ? 1e8 + VAL[Math.abs(q)] * 16 - VAL[Math.abs(b[(m / 90) | 0])] : hist[m];
      });
      return ms.map((m, i) => i).sort((x, y) => w[y] - w[x]).map(i => ms[i]);
    }
    const tick = () => { if ((++nodes & 1023) === 0 && Date.now() - t0 > limit) stop = true; };

    function quiet(s, al, be, ply) {
      tick(); if (stop) return 0;
      const chk = ply < 40 && inCheck(b, s);
      if (!chk) { const v = sc * s; if (v >= be) return v; if (v > al) al = v; }
      let best = chk ? -MATE + ply : al;
      for (const m of order(gen(b, s, !chk), -1)) {
        if (Math.abs(b[m % 90]) === K) return MATE - ply;
        const s0 = sc, a = k1, c = k2, q = make(m);
        const v = -quiet(-s, -be, -al, ply + 1);
        undo(m, q, s0, a, c);
        if (stop) return 0;
        if (v > best) { best = v; if (v > al) { al = v; if (v >= be) return v; } }
      }
      return best;
    }
    function search(s, d, al, be, ply, nul) {
      if (d <= 0) return quiet(s, al, be, ply);
      tick(); if (stop) return 0;
      for (let i = path.length - 4; i >= 0; i -= 2) if (path[i] === k1) return 0;
      const ix = k1 & (TN - 1), o = al;
      let hm = -1;
      if (tk[ix] === k2 && td[ix]) {
        hm = tm[ix];
        const f = td[ix] & 3, dd = td[ix] >> 2, v = ts[ix];
        if (dd >= d && (f === 3 || (f === 1 && v <= al) || (f === 2 && v >= be))) return v;
      }
      const chk = inCheck(b, s);
      if (chk && ply < 24) d++;
      if (nul && !chk && d >= 3 && sc * s >= be) {
        const a = k1, c = k2; k1 ^= SZ1; k2 ^= SZ2; path.push(a);
        const v = -search(-s, d - 3, -be, -be + 1, ply + 1, false);
        path.pop(); k1 = a; k2 = c;
        if (stop) return 0;
        if (v >= be && v < MATE - 200) return v;
      }
      let best = -MATE + ply, bm = -1, n = 0;
      path.push(k1);
      for (const m of order(gen(b, s, false), hm)) {
        if (Math.abs(b[m % 90]) === K) { best = MATE - ply; bm = m; break; }
        const s0 = sc, a = k1, c = k2, q = make(m);
        let v;
        if (n++ === 0) v = -search(-s, d - 1, -be, -al, ply + 1, true);
        else {
          const red = !q && !chk && n > 6 && d >= 3 ? 1 : 0;
          v = -search(-s, d - 1 - red, -al - 1, -al, ply + 1, true);
          if (v > al && (red || v < be)) v = -search(-s, d - 1, -be, -al, ply + 1, true);
        }
        undo(m, q, s0, a, c);
        if (stop) { path.pop(); return 0; }
        if (v > best) { best = v; bm = m; if (v > al) { al = v; if (v >= be) { if (!q) hist[m] += d * d; break; } } }
      }
      path.pop();
      if (Math.abs(best) < MATE - 200) { tk[ix] = k2; tm[ix] = bm; ts[ix] = best; td[ix] = (Math.min(d, 60) << 2) | (best <= o ? 1 : best >= be ? 2 : 3); }
      return best;
    }

    const avoid = new Set(opt.avoid || []);
    let root = legal(b, side);
    if (root.length > 1) { const r2 = root.filter(m => !avoid.has(m)); if (r2.length) root = r2; }
    if (!root.length) return { move: -1, score: -MATE, depth: 0 };
    let list = root.map(m => ({ m, v: b[m % 90] ? VAL[Math.abs(b[m % 90])] : 0 })).sort((x, y) => y.v - x.v);
    const wide = opt.noise || 0;
    let done = list, depth = 0, result = list[0];
    for (let d = 1; d <= maxD; d++) {
      let al = -MATE;
      const cur = [];
      for (const { m } of list) {
        const s0 = sc, a = k1, c = k2, q = make(m);
        // Với mức có độ ngẫu nhiên cần điểm chính xác trong khoảng "wide"
        const lo = Math.max(-MATE, al - wide - 1);
        const v = -search(-side, d - 1, -MATE, -lo, 1, true);
        undo(m, q, s0, a, c);
        if (stop) break;
        cur.push({ m, v });
        if (v > al) al = v;
      }
      if (stop) { if (cur.length && cur[0].m === list[0].m) { const top = cur.reduce((x, y) => (y.v > x.v ? y : x)); if (!wide) result = top; } break; }
      cur.sort((x, y) => y.v - x.v);
      list = done = cur; depth = d; result = cur[0];
      if (Math.abs(cur[0].v) > MATE - 200 || Date.now() - t0 > limit * 0.6) break;
    }
    if (wide && Math.abs(result.v) < MATE - 200) {
      const ok = done.filter(x => x.v >= done[0].v - wide);
      result = ok[(Math.random() * ok.length) | 0];
    }
    return { move: result.m, score: result.v, depth, nodes };
  }

  // ---------- Ván cờ ----------
  const NAMES = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'];
  const keyOf = (b, s) => { let k = s > 0 ? 'w' : 'b'; for (let i = 0; i < 90; i++) k += String.fromCharCode(b[i] + 77); return k; };

  function notation(b, m) {
    const f = (m / 90) | 0, t = m % 90, p = b[f], s = Math.sign(p), a = Math.abs(p);
    const file = c => (s > 0 ? 9 - c : c + 1), dr = (ROW[f] - ROW[t]) * s;
    let who = NAMES[a] + ' ' + file(COL[f]);
    if (a > 3) {
      const same = [];
      for (let r = 0; r < 10; r++) if (b[r * 9 + COL[f]] === p) same.push(r);
      if (s < 0) same.reverse();
      if (same.length > 1) { const i = same.indexOf(ROW[f]); who = NAMES[a] + (i === 0 ? ' trước' : i === same.length - 1 ? ' sau' : ' giữa'); }
    }
    if (dr === 0) return who + ' bình ' + file(COL[t]);
    return who + (dr > 0 ? ' tấn ' : ' thoái ') + (a >= 2 && a <= 4 ? file(COL[t]) : Math.abs(dr));
  }

  class Game {
    constructor(moves) {
      this.b = start(); this.turn = 1; this.log = []; this.keys = [keyOf(this.b, 1)]; this.result = null;
      for (const m of moves || []) { if (this.result || !this.legal().includes(m)) break; this.play(m); }
    }
    legal(from) { const l = legal(this.b, this.turn); return from == null ? l : l.filter(m => ((m / 90) | 0) === from); }
    play(m) {
      const f = (m / 90) | 0, t = m % 90, cap = this.b[t], text = notation(this.b, m);
      this.b[t] = this.b[f]; this.b[f] = 0; this.turn = -this.turn;
      const check = inCheck(this.b, this.turn);
      this.log.push({ m, cap, text, check, side: -this.turn });
      this.keys.push(keyOf(this.b, this.turn));
      this.result = this.judge(check);
      return this.log[this.log.length - 1];
    }
    undo() {
      const e = this.log.pop(); if (!e) return;
      const f = (e.m / 90) | 0, t = e.m % 90;
      this.b[f] = this.b[t]; this.b[t] = e.cap; this.turn = -this.turn; this.keys.pop(); this.result = null;
    }
    judge(check) {
      if (!legal(this.b, this.turn).length) return { win: -this.turn, why: check ? 'Chiếu bí' : 'Hết nước đi' };
      const k = this.keys[this.keys.length - 1], at = [];
      this.keys.forEach((x, i) => { if (x === k) at.push(i); });
      if (at.length >= 3) {
        // Lặp 3 lần: bên nào chiếu liên tục trong cả vòng lặp thì thua (trường chiếu)
        const seg = this.log.slice(at[0]);
        const all = s => { const l = seg.filter(e => e.side === s); return l.length > 0 && l.every(e => e.check); };
        const r = all(1), d = all(-1);
        if (r !== d) return { win: r ? -1 : 1, why: `Quân ${r ? 'Đỏ' : 'Đen'} phạm lỗi trường chiếu` };
        return { win: 0, why: 'Lặp lại thế cờ 3 lần' };
      }
      if (this.log.length >= 120 && this.log.slice(-120).every(e => !e.cap)) return { win: 0, why: '60 hiệp không ăn quân' };
      let force = false;
      for (let i = 0; i < 90; i++) if (Math.abs(this.b[i]) > 3) { force = true; break; }
      return force ? null : { win: 0, why: 'Không bên nào còn quân tấn công' };
    }
    // Những nước đưa ván về thế đã gặp 2 lần, hoặc tiếp tục chiếu lặp lại thế cũ: AI nên tránh
    repeats() {
      const prev = this.log[this.log.length - 2]; // nước trước của chính bên đang đi
      return this.legal().filter(m => {
        const f = (m / 90) | 0, t = m % 90, cap = this.b[t];
        this.b[t] = this.b[f]; this.b[f] = 0;
        const k = keyOf(this.b, -this.turn), chasing = prev && prev.check && inCheck(this.b, -this.turn);
        this.b[f] = this.b[t]; this.b[t] = cap;
        return this.keys.filter(x => x === k).length >= (chasing ? 1 : 2);
      });
    }
  }
  return { K, A, E, H, R, C, P, NAMES, parse, start, gen, legal, inCheck, think, notation, Game };
}
const XQ = XQFactory();
if (typeof module !== 'undefined') module.exports = XQ;

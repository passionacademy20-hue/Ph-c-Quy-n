// Thế giới mở vô hạn: vùng đất, đường mòn, đền trùm, hồ nước, cây cối sinh theo seed.
import { T, G, Geo, O, baseH, worldMat, scene, U, drumTex, charMat } from './gfx.js';
import { TAU, clamp, lerp, smooth, dist, hash, rng, noise } from './util.js';

export const CH = 24, CELL = 100;
export const BIO = [
  { n: ['Rừng Tre', 'Lũy Tre', 'Trúc Lâm'], a: '#639c3e', b: '#37763a', fog: '#a9d9a4', sun: '#fff0bd', sky: '#c8efd2', gnd: '#5a8240', water: '#2fa79a', m: ['stump', 'fox'], amb: 'leaf', ec: '#7bd34a' },
  { n: ['Đầm Sen', 'Bến Sen', 'Hồ Liên Hoa'], a: '#5aa07a', b: '#3a7a70', fog: '#f0b3c0', sun: '#ffd2b4', sky: '#ffd0dc', gnd: '#4a7f70', water: '#2a8c9e', m: ['crab', 'wisp'], amb: 'petal', ec: '#ff8fc0' },
  { n: ['Rừng Phượng', 'Đồi Lửa Hạ', 'Ngàn Phượng Vĩ'], a: '#b3a04c', b: '#858238', fog: '#f8c88c', sun: '#ffdc94', sky: '#ffe2b8', gnd: '#a8743a', water: '#3f9fa0', m: ['fox', 'stump'], amb: 'red', ec: '#ff6a3a' },
  { n: ['Động Pha Lê', 'Hang Thạch Nhũ', 'Vực Tinh Thạch'], a: '#7a63b4', b: '#4c3d82', fog: '#7c68c0', sun: '#d8c8ff', sky: '#b8a4ff', gnd: '#5a4890', water: '#5fe8e0', m: ['golem', 'wisp'], amb: 'spark', ec: '#7ae8ff' },
  { n: ['Hỏa Diệm Sơn', 'Lò Lửa', 'Núi Than Hồng'], a: '#5e4744', b: '#38292a', fog: '#a04a30', sun: '#ffb684', sky: '#ff9a70', gnd: '#603028', water: '#ff5a10', lava: 1, m: ['golem', 'crab'], amb: 'ember', ec: '#ff7a2a' },
  { n: ['Đỉnh Tuyết', 'Đèo Mây', 'Non Băng'], a: '#e6eff6', b: '#b4cde2', fog: '#cde2f2', sun: '#fff3dc', sky: '#dcecff', gnd: '#a4bcd4', water: '#62b4dc', m: ['wisp', 'golem', 'fox'], amb: 'snow', ec: '#a8e4ff' },
  { n: ['Bờ San Hô', 'Bãi Thủy Cung', 'Cồn Ngọc Trai'], a: '#f2dca6', b: '#e2be7c', fog: '#9ee2e6', sun: '#fff2cc', sky: '#c4f4f8', gnd: '#c8a870', water: '#18bcc8', m: ['crab', 'fox'], amb: 'spark', ec: '#38e8d8' },
].map(b => ({ ...b, ca: new T.Color(b.a), cb: new T.Color(b.b), cf: new T.Color(b.fog), cs: new T.Color(b.sun), ck: new T.Color(b.sky), cg: new T.Color(b.gnd), cw: new T.Color(b.water) }));
const ADJ = ['Cổ Thụ', 'Sương Mờ', 'Thiên Cổ', 'U Tịch', 'Huyền Bí', 'Linh Thiêng', 'Gió Hú', 'Vạn Năm', 'Lãng Quên', 'Tiên Cảnh', 'Rồng Ngủ', 'Trăng Rơi', 'Sấm Rền', 'Hồn Thiêng', 'Mây Phủ', 'Vô Tận'];
const PLACE = ['Phong Châu', 'Mê Linh', 'Tản Viên', 'Cổ Loa', 'Nghĩa Lĩnh', 'Động Đình', 'Văn Lang', 'Âu Lạc', 'Bạch Hạc', 'Chí Linh', 'Tam Đảo', 'Yên Tử', 'Hoa Lư', 'Lam Kinh', 'Hồng Lĩnh', 'Trà Lũ', 'Sóc Sơn', 'Đằng Giang', 'Cửu Long', 'Hải Vân'];

// ---- ô vùng đất ----
let cells = new Map();
function hueM(t) { const c = Math.cos(t), s = Math.sin(t), k = (1 - c) / 3, q = s * .57735; return [c + k, k - q, k + q, k + q, c + k, k - q, k - q, k + q, c + k]; }
export function cell(i, j) {
  const key = i + ',' + j; let c = cells.get(key); if (c) return c; if (cells.size > 4000) cells = new Map();
  const o = i === 0 && j === 0, id = o ? 0 : ((((i + 3 * j) % 7) + 7) % 7), ring = Math.hypot(i, j);
  const h = hash(i, j, 5); c = { key, i, j, x: (i + (o ? 0 : (hash(i, j, 1) - .5) * .6)) * CELL, z: (j + (o ? 0 : (hash(i, j, 2) - .5) * .6)) * CELL, b: BIO[id], id, tint: ring > 1.6 ? hueM((h - .5) * Math.min(1.7, ring * .28)) : null };
  c.name = c.b.n[hash(i, j, 3) * 3 | 0] + ' ' + (o ? 'Phong Châu' : hash(i, j, 6) < .5 ? ADJ[hash(i, j, 4) * 16 | 0] : PLACE[hash(i, j, 4) * 20 | 0]); cells.set(key, c); return c;
}
const W9 = Array.from({ length: 9 }, () => ({ c: null, d: 0, w: 0 }));
export function weights(x, z) {
  x += (noise(x * .03, z * .03, 11) - .5) * 44; z += (noise(x * .03, z * .03, 12) - .5) * 44; const i = Math.round(x / CELL), j = Math.round(z / CELL); let n = 0, mn = 1e9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = W9[n++]; q.c = cell(i + a, j + b); q.d = dist(x, z, q.c.x, q.c.z); if (q.d < mn) mn = q.d; }
  let s = 0; for (const q of W9) s += q.w = Math.exp((mn - q.d) / 5); for (const q of W9) q.w /= s; return W9;
}
export function mainCell(x, z) { let b; for (const q of weights(x, z)) if (!b || q.w > b.w) b = q; return b.c; }
export const zoneLv = (x, z) => 1 + Math.floor(Math.max(0, Math.hypot(x, z) - 15) / 22);

// ---- chuỗi đền & đường mòn vô tận ----
let alt = [{ x: 0, z: 0 }], grid = new Map(), head = 0;
const gk = (x, z) => Math.floor(x / 48) + ',' + Math.floor(z / 48);
const put = (x, z, f) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = gk(x + a * 24, z + b * 24); let g = grid.get(k); if (!g) grid.set(k, g = { a: [], s: [] }); f(g); } };
export function resetWorld() { alt = [{ x: 0, z: 0, n: 0 }]; grid = new Map(); cells = new Map(); head = hash(0, 0, 77) * TAU; put(0, 0, g => g.a.push(alt[0])); }
export function altar(n) {
  while (alt.length <= n) {
    const k = alt.length, p = alt[k - 1], a = head + (noise(k * .45, 3, 78) - .5) * 2.6, q = { x: p.x + Math.sin(a) * 74, z: p.z + Math.cos(a) * 74, n: k }; alt.push(q); put(q.x, q.z, g => { if (!g.a.includes(q)) g.a.push(q); });
    const s = [p, q]; for (let t = 0; t <= 1; t += .2) put(lerp(p.x, q.x, t), lerp(p.z, q.z, t), g => { if (!g.s.includes(s)) g.s.push(s); });
  } return alt[n];
}
export function ensurePath(x, z) { const d = Math.hypot(x, z) + 330; let l = altar(alt.length - 1); while (Math.hypot(l.x, l.z) < d) l = altar(alt.length); }
export function near(x, z) {
  const g = grid.get(gk(x, z)); let ad = 99, rd = 99, A = null; if (g) {
    for (const a of g.a) { const d = dist(x, z, a.x, a.z); if (d < ad) { ad = d; A = a; } }
    if (g.s.length) { const X = x + (noise(x * .06, z * .06, 21) - .5) * 14, Z = z + (noise(x * .06, z * .06, 22) - .5) * 14; for (const [p, q] of g.s) { const vx = q.x - p.x, vz = q.z - p.z, t = clamp(((X - p.x) * vx + (Z - p.z) * vz) / (vx * vx + vz * vz)), d = dist(X, Z, p.x + vx * t, p.z + vz * t); if (d < rd) rd = d; } }
  } return { ad, rd, A };
}
export function lake(x, z, nr) { const n = noise(x * .042, z * .042, 31) * .75 + noise(x * .12, z * .12, 32) * .25; if (n < .6) return 0; nr = nr || near(x, z); return smooth(.6, .72, n) * smooth(13, 18, nr.ad) * smooth(3.5, 7.5, nr.rd) * smooth(12, 20, Math.hypot(x, z)); }
export const height = (x, z) => baseH(x, z) - lake(x, z) * 1.5;

// ---- mẫu cây cối ----
const T_ = {}; const V = Math.PI / 2;
const lump = [0, 1, 2, 3].map(v => { const g = new T.IcosahedronGeometry(1, 1), P = g.attributes.position, m = new Map(); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(q => q.toFixed(2)).join(); if (!m.has(k)) m.set(k, .82 + ((m.size * 7919 + v * 131) % 97) / 97 * .34); const q = m.get(k); P.setXYZ(i, P.getX(i) * q, P.getY(i) * q, P.getZ(i) * q); } return g; }); let ln = 0;
function blob(g, x, y, z, s, c, c2, sw = .5) { ln++; g.add(lump[ln % 4], { flat: 1, r: [0, ln * 1.7, 0], p: [x, y, z], s: [s, s * .82, s], col: c, col2: c2, sway: sw, swayAll: 1 }); }
const blade = (() => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute([-.05, 0, 0, .05, 0, 0, .03, 1, .22], 3)); b.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); return b; })();
export function initProps() {
  const D = (n, f) => { T_[n] = [0, 1, 2].map(v => { const g = new Geo(), r = rng(v, 9, n.length * 7); f(g, r, v); return g; }); };
  const tuft = (c, c2, h = .6) => (g, r) => { for (let i = 0; i < 6; i++) g.add(blade, { p: [(r() - .5) * .5, 0, (r() - .5) * .5], r: [(r() - .5) * .3, r() * TAU, 0], s: [1.5, h * (.6 + r() * .8), 1.4], col: c, col2: c2, sway: .8 }); };
  D('g0', tuft('#4c9a30', '#a6d850')); D('g1', tuft('#3f8a68', '#8fe0a8', .75)); D('g2', tuft('#8a7a2c', '#e0cc5c', .7)); D('g3', tuft('#5a48a0', '#a48cff', .5)); D('g4', tuft('#4a3030', '#d8582c', .4)); D('g5', tuft('#a8c4dc', '#ffffff', .4)); D('g6', tuft('#8ea04c', '#d4e07c', .7));
  D('bamboo', (g, r) => {
    for (let i = 0; i < 5; i++) {
      const a = r() * TAU, d = .25 + r() * .7, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 4 + r() * 2.4, tl = (r() - .5) * .16; for (let k = 0; k < 4; k++) g.add(G.cyl(.92, 1, 6), { p: [x + tl * k * h / 4, h * (k + .5) / 4, z], s: [.1, h / 4 * .98, .1], r: [0, 0, -tl * .5], col: k % 2 ? '#8cc24a' : '#79ae3e', sway: .2 * k, swayAll: 1 });
      for (let k = 0; k < 6; k++) { const b = r() * TAU, y = h * (.5 + r() * .52); g.add(G.cone(4), { p: [x + tl * y * .8 + Math.cos(b) * .5, y, z + Math.sin(b) * .5], r: [Math.sin(b) * 1.9, 0, -Math.cos(b) * 1.9], s: [.17, 1.2, .3], col: '#4c9a3a', col2: '#c0e868', sway: .9, swayAll: 1 }); }
    }
  });
  const tree = (c, c2, tk = '#6b4a34') => (g, r) => { const h = 1.7 + r() * .8; g.add(G.cyl(.6, 1, 7), { p: [0, h / 2, 0], s: [.26, h, .26], col: tk }); g.add(G.cyl(.5, 1, 5), { p: [.35, h * .85, .1], r: [0, 0, -.8], s: [.13, .9, .13], col: tk }); for (let i = 0; i < 9; i++) { const a = i * TAU / 6 + r() * .5, lo = i && i < 7, d = i ? (lo ? .95 + r() * .3 : .4) : 0; blob(g, Math.cos(a) * d, h + (i ? (lo ? .2 + r() * .4 : 1) : 1.35), Math.sin(a) * d, (lo ? .55 : .66) + r() * .22, new T.Color(c).multiplyScalar(.8 + r() * .35), new T.Color(c2).multiplyScalar(.78 + r() * .35)); } };
  D('leafy', tree('#3a8a3c', '#9ed84e')); D('willow', (g, r) => { tree('#3f9a7a', '#a0e8b0')(g, r); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; g.add(G.cone(4), { p: [Math.cos(a) * 1.4, 1.5, Math.sin(a) * 1.4], r: [Math.PI, 0, 0], s: [.2, 1.7, .2], col: '#7fd8a0', col2: '#3f9a7a', sway: .8, swayAll: 1 }); } });
  D('flame', tree('#d8301c', '#ff8a3c', '#5e3a30')); D('gold', tree('#e08a1c', '#ffd850', '#5e3a30'));
  D('pine', (g, r) => { const h = 3.6 + r() * 1.4; g.add(G.cyl(.7, 1, 6), { p: [0, .5, 0], s: [.2, 1, .2], col: '#5a4238' }); for (let i = 0; i < 4; i++) { const y = .9 + i * h * .2, s = 1.35 - i * .28; g.add(G.cone(8), { p: [0, y + .5, 0], s: [s, 1.3, s], col: '#2f6a62', col2: '#5a9a8c', sway: .15 * i, swayAll: 1, flat: 1 }); g.add(G.cone(8), { p: [0, y + .78, 0], s: [s * .66, .82, s * .66], col: '#f4faff', sway: .15 * i, swayAll: 1, flat: 1 }); } });
  D('palm', (g, r) => { const h = 3 + r(), l = .5 + r() * .5; let x = 0; for (let i = 0; i < 6; i++) { x = l * i * i / 25; g.add(G.cyl(.85, 1, 7), { p: [x, h * (i + .5) / 6, 0], r: [0, 0, -l * i * .06], s: [.17, h / 6 * 1.05, .17], col: i % 2 ? '#a87c50' : '#916a44' }); } x += .15; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + r() * .3; for (let k = 0; k < 3; k++) { const d = .4 + k * .6; g.add(G.sph(6), { p: [x + Math.cos(a) * d, h + .22 - k * k * .2, Math.sin(a) * d], r: [0, -a, -.2 - k * .4], s: [.42, .05, .24 - k * .04], col: '#2f9a50', col2: '#7ede60', sway: .4 + k * .4, swayAll: 1 }); } } for (let i = 0; i < 3; i++) g.add(G.sph(7), { p: [x + Math.cos(i * 2) * .2, h - .05, Math.sin(i * 2) * .2], s: .16, col: '#7a4a28' }); });
  const rock = (c, c2) => (g, r) => { for (let i = 0; i < 3; i++) g.add(G.dod(), { p: [(r() - .5) * 1.2, .2 + r() * .2, (r() - .5) * 1.2], r: [r() * 3, r() * 3, 0], s: [.3 + r() * .5, .3 + r() * .5, .3 + r() * .4], col: c, col2: c2, flat: 1 }); };
  D('rock', rock('#6e766e', '#a8b494')); D('rock5', rock('#8aa0b8', '#ffffff')); D('rock6', rock('#c0a078', '#f4e0b4')); D('rock4', (g, r) => { rock('#2c2224', '#5a4240')(g, r); for (let i = 0; i < 3; i++) g.add(G.ico(0), { p: [(r() - .5), .25, (r() - .5)], s: [.24, .14, .24], col: '#ff5a14', glow: 1, flat: 1 }); });
  D('spire', (g, r) => { for (let i = 0; i < 4; i++) { const h = 1 + r() * 3; g.add(G.cone(5), { p: [(r() - .5) * 1.3, h / 2, (r() - .5) * 1.3], r: [(r() - .5) * .2, r() * 3, (r() - .5) * .2], s: [.35 + r() * .3, h, .35 + r() * .3], col: '#281e20', col2: '#7a4a40', flat: 1 }); } g.add(G.cone(5), { p: [0, .5, 0], s: [.3, 1, .3], col: '#ff4a10', glow: .8, flat: 1 }); });
  const cry = (a, b) => (g, r) => { for (let i = 0; i < 6; i++) { const h = .7 + r() * 2.4, an = r() * TAU, d = r() * .7; g.add(G.cyl(.55, 1, 6), { p: [Math.cos(an) * d, h * .4, Math.sin(an) * d], r: [Math.sin(an) * .35, 0, -Math.cos(an) * .35], s: [.2, h, .2], col: a, col2: b, glow: .22, flat: 1 }); g.add(G.cone(6), { p: [Math.cos(an) * (d + h * .32), h * .87 + .05, Math.sin(an) * (d + h * .32)], r: [Math.sin(an) * .35, 0, -Math.cos(an) * .35], s: [.11, .3, .11], col: b, glow: .7, flat: 1 }); } };
  D('cryA', cry('#6a4ae0', '#7ff0ff')); D('cryB', cry('#c040c0', '#ffa8e8'));
  D('coral', (g, r) => { const c = ['#ff6a7a', '#ff9a4a', '#c86aff'][r() * 3 | 0]; for (let i = 0; i < 8; i++) { const a = r() * TAU, l = .3 + r() * .5; g.add(G.cap(.12, 1), { p: [Math.cos(a) * l * .6, .5 + r() * .4, Math.sin(a) * l * .6], r: [Math.sin(a) * l, 0, -Math.cos(a) * l], s: [1, .8 + r() * .5, 1], col: c, col2: '#ffb090', glow: .04 }); } });
  D('shell', (g, r) => { g.add(G.cone(9), { p: [0, .12, 0], r: [1.2, r() * 6, 0], s: [.26, .5, .26], col: '#fff0e0', col2: '#ff9aa8' }); });
  D('lotus', (g, r) => { for (let i = 0; i < 4; i++) { const a = r() * TAU, d = .3 + r() * .9; g.add(G.cyl(1, .9, 12), { p: [Math.cos(a) * d, .02 + i * .008, Math.sin(a) * d], s: [.5 + r() * .25, .03, .5 + r() * .25], col: '#3c9a5c', col2: '#78d080' }); } for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + k * .4, t = .9 - k * .45; g.add(G.sph(6), { p: [Math.cos(a) * .2, .26 + k * .1, Math.sin(a) * .2], r: [0, -a, t - 1.57], s: [.3, .06, .13], col: '#ff7ab0', col2: '#ffd8ea', glow: .12 }); } g.add(G.cyl(1, .6, 8), { p: [0, .3, 0], s: [.1, .16, .1], col: '#ffd84a', glow: .4 }); });
  D('flower', (g, r, v) => { const c = ['#ffffff', '#ffd84a', '#ff8ab8'][v]; for (let i = 0; i < 4; i++) { const x = (r() - .5) * .9, z = (r() - .5) * .9, h = .3 + r() * .25; g.add(blade, { p: [x, 0, z], s: [.6, h, .3], col: '#4a9a3c' }); for (let k = 0; k < 5; k++) g.add(G.sph(5), { p: [x + Math.cos(k * 1.257) * .09, h, z + Math.sin(k * 1.257) * .09], s: [.07, .03, .07], col: c, glow: .08, sway: .3, swayAll: 1 }); g.add(G.sph(5), { p: [x, h + .02, z], s: .05, col: '#ffb020' }); } });
  D('shroom', (g, r) => { for (let i = 0; i < 4; i++) { const x = (r() - .5) * 1.1, z = (r() - .5) * 1.1, h = .25 + r() * .5; g.add(G.cyl(.7, 1, 6), { p: [x, h / 2, z], s: [.06, h, .06], col: '#e8dcff' }); g.add(G.sph(9), { p: [x, h, z], s: [.24, .15, .24], col: '#5af0e0', col2: '#9a6aff', glow: .14 }); } });
  D('reed', (g, r) => { for (let i = 0; i < 6; i++) { const x = (r() - .5) * .8, z = (r() - .5) * .8, h = 1 + r() * .7; g.add(blade, { p: [x, 0, z], r: [0, r() * 6, 0], s: [1, h, .8], col: '#3f8a5c', col2: '#9ad880', sway: 1 }); g.add(G.cap(.05, .2), { p: [x, h, z], col: '#7a4a2a', sway: 1, swayAll: 1 }); } });
  D('stele', (g, r) => { g.add(G.box(), { p: [0, .15, 0], s: [1, .3, .7], col: '#7c8074', flat: 1 }); g.add(G.box(), { p: [0, 1, 0], r: [0, 0, .06], s: [.7, 1.6, .26], col: '#8c9082', col2: '#b4bca0', flat: 1 }); g.add(G.tor(.12, 16), { p: [0, 1.25, .14], s: [.2, .2, .2], col: '#ffcf70', glow: .3 }); });
}
// [mẫu, số lượng/chunk, tỉ lệ min, max, bán kính va chạm, chỉ mọc ven/ trong nước]
const PROP = [
  [['bamboo', 7, .8, 1.15, .7], ['leafy', 2.4, .9, 1.4, .45], ['rock', 2, .7, 1.4, .6], ['flower', 9, .8, 1.3]],
  [['willow', 3.4, .9, 1.4, .45], ['lotus', 14, .8, 1.4, 0, 1], ['reed', 9, .8, 1.3], ['rock', 1.5, .6, 1, .5], ['flower', 6, .8, 1.2]],
  [['flame', 4.2, 1, 1.5, .45], ['gold', 2, .9, 1.4, .45], ['rock', 2, .7, 1.3, .6], ['flower', 5, .8, 1.2]],
  [['cryA', 3.4, .8, 1.6, .8], ['cryB', 2, .7, 1.3, .7], ['shroom', 7, .8, 1.5], ['rock', 2, .8, 1.4, .6]],
  [['spire', 3.6, .8, 1.5, .8], ['rock4', 5, .7, 1.5, .6]],
  [['pine', 6, .8, 1.25, .5], ['rock5', 3, .7, 1.5, .6]],
  [['palm', 4, .9, 1.3, .4], ['coral', 5, .7, 1.3, .5], ['shell', 6, .7, 1.4], ['rock6', 1.6, .7, 1.2, .6]],
];

// ---- chunk ----
export const chunks = new Map(); const queue = []; let gTex, gMat, wMat, frames = 0;
export function initWorld() {
  initProps(); const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const x = Math.random() * 256, y = Math.random() * 256, v = 185 + Math.random() * 70 | 0, l = 4 + Math.random() * 9; g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = 1 + Math.random() * 1.6; for (const ox of [0, -256]) for (const oy of [0, -256]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + (Math.random() - .5) * 4, y + oy + l); g.stroke(); } }
  gTex = new T.CanvasTexture(c); gTex.wrapS = gTex.wrapT = T.RepeatWrapping; gTex.colorSpace = T.SRGBColorSpace; gTex.anisotropy = 4;
  gMat = new T.MeshLambertMaterial({ vertexColors: true, map: gTex });
  wMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, {}]), vertexShader: 'attribute vec3 col;attribute vec2 k;varying vec3 c;varying vec2 K,p;\n#include <fog_pars_vertex>\nvoid main(){c=col;K=k;vec4 w=modelMatrix*vec4(position,1.);p=w.xz;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}', fragmentShader: `uniform float uT;varying vec3 c;varying vec2 K,p;\n#include <fog_pars_fragment>\nfloat w(vec2 q){return sin(q.x*1.3+uT)+sin(q.y*1.7-uT*1.1+sin(q.x*.8+uT*.5)*1.4)+sin((q.x+q.y)*.9+uT*.7);}
    void main(){float n=w(p*1.3),n2=w(p*2.7+4.);float d=K.x;vec3 o=mix(c*1.25+.05,c*.55,smoothstep(.2,1.,d));o+=smoothstep(1.7,2.6,n+n2*.4)*(.28+c*.5);float f=smoothstep(.32,.05,d+n*.035)*step(.02,d);o=mix(o,vec3(.95),f*.75*(1.-K.y));
    if(K.y>.5){float m=smoothstep(-.6,2.2,n+n2*.5);o=mix(c*2.6,vec3(.16,.03,.015),m*.85)+c*f*2.;}gl_FragColor=vec4(o,smoothstep(.02,.14,d)*(.84+.16*K.y));\n#include <fog_fragment>\n}` }); wMat.uniforms.uT = U.uT;
}
const ck = (i, j) => i + ',' + j;
function genChunk(i, j) {
  const X = i * CH, Z = j * CH, N = 16, st = CH / N, r = rng(i, j, 50), ch = { i, j, x: X + CH / 2, z: Z + CH / 2, col: [], poi: [], key: ck(i, j), g: new T.Group(), dis: [] };
  // mặt đất
  const n1 = N + 1, P = new Float32Array(n1 * n1 * 3), C = new Float32Array(n1 * n1 * 3), UV = new Float32Array(n1 * n1 * 2), Lk = new Float32Array(n1 * n1), wc = new Float32Array(n1 * n1 * 3), wk = new Float32Array(n1 * n1 * 2), Nr = new Float32Array(n1 * n1 * 3); let hasW = 0;
  for (let b = 0; b < n1; b++) for (let a = 0; a < n1; a++) {
    const k = b * n1 + a, x = X + a * st, z = Z + b * st, nr = near(x, z), lk = lake(x, z, nr), y = baseH(x, z) - lk * 1.5; P[k * 3] = a * st; P[k * 3 + 1] = y; P[k * 3 + 2] = b * st; UV[k * 2] = a * st / 6; UV[k * 2 + 1] = b * st / 6; Lk[k] = lk; if (lk > .02) hasW = 1;
    const e = .5, hx = height(x + e, z) - height(x - e, z), hz = height(x, z + e) - height(x, z - e), l = Math.hypot(hx, 1, hz); Nr[k * 3] = -hx / l; Nr[k * 3 + 1] = 1 / l; Nr[k * 3 + 2] = -hz / l;
    const m = smooth(.3, .7, noise(x * .09, z * .09, 41) * .7 + noise(x * .3, z * .3, 42) * .3); let R = 0, Gg = 0, B = 0, wr = 0, wg = 0, wb = 0, lv = 0;
    for (const q of weights(x, z)) { if (q.w < .01) continue; const c = q.c.b, t = q.c.tint, r0 = lerp(c.ca.r, c.cb.r, m), g0 = lerp(c.ca.g, c.cb.g, m), b0 = lerp(c.ca.b, c.cb.b, m); if (t) { R += q.w * Math.max(0, t[0] * r0 + t[1] * g0 + t[2] * b0); Gg += q.w * Math.max(0, t[3] * r0 + t[4] * g0 + t[5] * b0); B += q.w * Math.max(0, t[6] * r0 + t[7] * g0 + t[8] * b0); } else { R += q.w * r0; Gg += q.w * g0; B += q.w * b0; } wr += c.cw.r * q.w; wg += c.cw.g * q.w; wb += c.cw.b * q.w; if (c.lava) lv += q.w; }
    const rd = 1 - smooth(1.2, 2.6, nr.rd), pav = 1 - smooth(8, 10.5, nr.ad), dm = Math.max(rd * .72, pav * .8) * (1 - lv * .5); R = lerp(R, .56, dm); Gg = lerp(Gg, .42, dm); B = lerp(B, .25, dm); const sh = smooth(.05, .4, lk); R = lerp(R, wr * .6 + .1, sh); Gg = lerp(Gg, wg * .6 + .08, sh); B = lerp(B, wb * .6 + .05, sh);
    C[k * 3] = R; C[k * 3 + 1] = Gg; C[k * 3 + 2] = B; wc[k * 3] = wr; wc[k * 3 + 1] = wg; wc[k * 3 + 2] = wb; wk[k * 2] = lk; wk[k * 2 + 1] = lv > .5 ? 1 : 0;
  }
  const I = []; for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const k = b * n1 + a; I.push(k, k + n1, k + 1, k + 1, k + n1, k + n1 + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setAttribute('normal', new T.BufferAttribute(Nr, 3)); g.setIndex(I); g.computeBoundingSphere(); const gm = new T.Mesh(g, gMat); gm.receiveShadow = true; ch.g.add(gm); ch.dis.push(g);
  if (hasW) { const wg = new T.BufferGeometry(), WP = P.slice(); for (let k = 0; k < n1 * n1; k++) WP[k * 3 + 1] = P[k * 3 + 1] + Lk[k] * 1.5 - .42; wg.setAttribute('position', new T.BufferAttribute(WP, 3)); wg.setAttribute('col', new T.BufferAttribute(wc, 3)); wg.setAttribute('k', new T.BufferAttribute(wk, 2)); wg.setIndex(I); wg.computeBoundingSphere(); const w = new T.Mesh(wg, wMat); ch.g.add(w); ch.dis.push(wg); }
  // cây cối
  const deco = new Geo(), free = (x, z, q = 0) => { const n = near(x, z); return n.ad > 11 + q && n.rd > 2.4 + q && Math.hypot(x, z) > 9; }; const mc = mainCell(ch.x, ch.z);
  const pcol = [];
  for (const cc of new Set([mc, mainCell(X + 3, Z + 3), mainCell(X + CH - 3, Z + CH - 3)])) for (const [n, q, s0, s1, cr, wet] of PROP[cc.id]) {
    const cnt = Math.floor(q * (cr ? 2 : 1.5) + r()); for (let k = 0; k < cnt; k++) {
      const x = X + r() * CH, z = Z + r() * CH, v = r() * 3 | 0, s = lerp(s0, s1, r()), ry = r() * TAU, kk = .88 + r() * .24; if (mainCell(x, z) !== cc || !free(x, z, cr || 0)) continue; const lk = lake(x, z); if (wet ? lk < .3 : lk > .08) continue; if (cr && pcol.some(p => dist(p.x, p.z, x, z) < p.r + cr * s + 1.1)) continue;
      deco.stamp(T_[n][v], x - X, wet ? baseH(x, z) - .41 : height(x, z) - .04, z - Z, ry, s, cc.tint, kk); if (cr) pcol.push({ x, z, r: cr * s });
    }
  }
  for (let k = 0; k < 230; k++) { const x = X + r() * CH, z = Z + r() * CH, v = r() * 3 | 0, s = .6 + r() * .7, ry = r() * TAU; if (noise(x * .12, z * .12, 43) < .36 || lake(x, z) > .05 || !free(x, z, -.6)) continue; const c = mainCell(x, z); deco.stamp(T_['g' + c.id][v], x - X, baseH(x, z), z - Z, ry, s, c.tint, .85 + r() * .3); }
  // điểm khám phá
  const spot = () => { for (let k = 0; k < 8; k++) { const x = X + 4 + r() * (CH - 8), z = Z + 4 + r() * (CH - 8), n = near(x, z); if (n.ad > 16 && n.rd > 3 && Math.hypot(x, z) > 14 && lake(x, z) < .02 && !pcol.some(p => dist(p.x, p.z, x, z) < p.r + 1.6)) return { x, z }; } };
  const h = r(); if (h < .17) { const s = spot(); if (s) ch.poi.push({ k: 'chest', ...s, id: 'c' + ch.key }); } else if (h < .225) { const s = spot(); if (s) { ch.poi.push({ k: 'shrine', ...s, id: 's' + ch.key }); pcol.push({ x: s.x, z: s.z, r: .9 }); } } else if (h < .27) { const s = spot(); if (s) { deco.stamp(T_.stele[0], s.x - X, baseH(s.x, s.z), s.z - Z, r() - .5, 1.3, null); pcol.push({ x: s.x, z: s.z, r: .7 }); ch.poi.push({ k: 'stele', ...s, id: 't' + ch.key }); } }
  if (ck(Math.floor(7 / CH), Math.floor(-7 / CH)) === ch.key) ch.poi.push({ k: 'chest', x: 7, z: -7, id: 'start', first: 1 });
  if (deco.p.length) { const dg = deco.build(), m = new T.Mesh(dg, worldMat); m.castShadow = m.receiveShadow = true; ch.g.add(m); ch.dis.push(dg); }
  ch.pcol = pcol;
  // đền
  const gA = grid.get(gk(ch.x, ch.z)); if (gA) for (const a of gA.a) if (Math.floor(a.x / CH) === i && Math.floor(a.z / CH) === j) { const m = altarMesh(a); m.position.set(a.x - X, 0, a.z - Z); ch.g.add(m); m.traverse(o => o.geometry && ch.dis.push(o.geometry)); for (let k = 0; k < 6; k++) { const an = k * TAU / 6; pcol.push({ x: a.x + Math.cos(an) * 8.8, z: a.z + Math.sin(an) * 8.8, r: .6 }); } }
  ch.g.position.set(X - O.x, 0, Z - O.z); scene.add(ch.g); return ch;
}
function altarMesh(a) {
  const g = new T.Group(), dg = new T.CircleGeometry(5.2, 48, 0, TAU); dg.rotateX(-V); const rg = new T.RingGeometry(0, 5.2, 40, 6); rg.rotateX(-V); const P = rg.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, baseH(a.x + P.getX(i), a.z + P.getZ(i)) + .07); rg.computeVertexNormals(); dg.dispose();
  const d = new T.Mesh(rg, new T.MeshLambertMaterial({ map: drumTex, emissive: '#ffb84a', emissiveMap: drumTex, emissiveIntensity: .28 })); d.receiveShadow = true; g.add(d);
  const q = new Geo(); for (let k = 0; k < 6; k++) {
    const an = k * TAU / 6, x = Math.cos(an) * 8.8, z = Math.sin(an) * 8.8, y = baseH(a.x + x, a.z + z) - .1; q.add(G.box(), { p: [x, y + .2, z], r: [0, -an, 0], s: [1.1, .4, 1.1], col: '#6e6a60', flat: 1 }); q.add(G.cyl(.8, 1, 8), { p: [x, y + 1.5, z], s: [.36, 2.4, .36], col: '#8a2a20', col2: '#c8482c' });
    for (const h of [.6, 1.5, 2.5]) q.add(G.tor(.16, 12), { p: [x, y + h, z], r: [V, 0, 0], s: .37, col: '#e0a848' }); q.add(G.cyl(1, .5, 10), { p: [x, y + 2.9, z], s: [.55, .35, .55], col: '#b87a30', col2: '#f0c060' }); q.add(G.sph(8), { p: [x, y + 3.25, z], s: [.3, .62, .3], col: '#ffb020', col2: '#ff4a0c', glow: 1, sway: .5 });
  }
  const m = new T.Mesh(q.build(), worldMat); m.castShadow = true; g.add(m); return g;
}
function drop(c) { scene.remove(c.g); c.dis.forEach(d => d.dispose()); chunks.delete(c.key); hooks.off(c); }
export const hooks = { on() { }, off() { } };
export function clearWorld() { for (const c of [...chunks.values()]) drop(c); queue.length = 0; }
export function streamWorld(px, pz, all) {
  if (!all && frames++ % 2) return; const ci = Math.floor(px / CH), cj = Math.floor(pz / CH), RAD = 2; ensurePath(px, pz); let best, bd = 1e9;
  for (let a = -RAD; a <= RAD; a++) for (let b = -RAD - 1; b <= RAD; b++) { const k = ck(ci + a, cj + b); if (chunks.has(k)) continue; if (all) { const c = genChunk(ci + a, cj + b); chunks.set(k, c); hooks.on(c); continue; } const d = dist(px, pz - 4, (ci + a + .5) * CH, (cj + b + .5) * CH); if (d < bd) { bd = d; best = [ci + a, cj + b]; } }
  if (best) { const c = genChunk(...best); chunks.set(c.key, c); hooks.on(c); }
  for (const c of chunks.values()) if (Math.abs(c.i - ci) > RAD + 1 || Math.abs(c.j - cj) > RAD + 2) drop(c);
}
export function rebase(px, pz) { const nx = Math.round(px / 512) * 512, nz = Math.round(pz / 512) * 512; if (Math.abs(px - O.x) < 400 && Math.abs(pz - O.z) < 400) return null; const d = [nx - O.x, nz - O.z]; O.x = nx; O.z = nz; for (const c of chunks.values()) c.g.position.set(c.i * CH - nx, 0, c.j * CH - nz); return d; }
// Va chạm: đẩy khỏi thân cây, trượt theo mép nước
export function moveBody(e, dx, dz, r = .4) {
  const cur = lake(e.x, e.z), ok = (x, z) => { const l = lake(x, z); return l < .3 || l <= cur; }; let x = e.x + dx, z = e.z + dz, hit = 0;
  if (!ok(x, z)) { hit = 1; if (ok(x, e.z)) z = e.z; else if (ok(e.x, z)) x = e.x; else { x = e.x; z = e.z; } }
  const ci = Math.floor(x / CH), cj = Math.floor(z / CH); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = chunks.get(ck(ci + a, cj + b)); if (c) for (const p of c.pcol) { const ddx = x - p.x, ddz = z - p.z, m = p.r + r; if (Math.abs(ddx) < m && Math.abs(ddz) < m) { const d = Math.hypot(ddx, ddz); if (d < m) { hit = 1; const q = d > .001 ? m / d : 1; x = p.x + ddx * q + (d > .001 ? 0 : m); z = p.z + ddz * q; } } } }
  e.x = x; e.z = z; return hit;
}

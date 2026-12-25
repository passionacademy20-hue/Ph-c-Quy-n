// Hàm dùng chung: ngẫu nhiên có seed, nhiễu, công thức tăng trưởng, định dạng số.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

let SEED = 1;
export const setSeed = s => { SEED = s | 0; };
export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s + SEED) | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function rng(x, y, s) {
  let a = hash(x, y, s) * 4294967296 | 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function noise(x, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), u), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v);
}

// Tăng trưởng dạng luỹ thừa (không phải hàm mũ) nên cấp hàng triệu vẫn không tràn số.
export const S = L => Math.pow(1 + .16 * (L - 1), 1.9);
// Số hạng thứ hai bù cho phần sức mạnh người chơi cộng dồn từ điểm tiềm năng + cường hóa + kỹ năng.
export const mobHp = L => 38 * Math.pow(1 + .17 * (L - 1), 2.07) * Math.pow(1 + .35 * (L - 1), .95);
export const mobDmg = L => 12 * Math.pow(1 + .15 * (L - 1), 1.98) * Math.pow(1 + .25 * (L - 1), 1.05);
export const defK = L => 16 * S(L) * (1 + .06 * L);
export const mobXp = L => 4 * (1 + .25 * (L - 1));
export const mobGold = L => 3 * Math.pow(S(L), .95);
export const xpNeed = L => Math.round(30 * Math.pow(1 + .25 * (L - 1), 1.6));

const UN = ['', 'K', 'M', 'B', 'T'];
export function fmt(n) {
  n = Math.floor(n); if (n < 10000) return '' + n;
  let e = Math.floor(Math.log10(n) / 3 + 1e-9), m = n / Math.pow(10, e * 3);
  const k = e - 5, u = e < 5 ? UN[e] : String.fromCharCode(97 + (k / 26 | 0) % 26, 97 + k % 26);
  return (m < 10 ? m.toFixed(2) : m < 100 ? m.toFixed(1) : Math.floor(m)) + u;
}
export const pct = v => (v * 100 < 10 ? (v * 100).toFixed(1) : Math.round(v * 100)) + '%';

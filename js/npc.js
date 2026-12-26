// NPC ở các đền đã khai thông: già làng, thợ rèn, lái buôn, thầy thuốc, võ sư. Có việc hằng ngày và dịch vụ.
import { T, O, scene, baseH, part, charMat, Geo, G, quality } from './gfx.js';
import { TAU, dist, rand, mobGold, fmt } from './util.js';
import * as It from './items.js';
import * as Wd from './world.js';
import { X } from './models.js';
import { body, pose, shade } from './doithu.js';
import * as M from './main.js';
import { g, p } from './main.js';
const V = Math.PI / 2;
export const NPCS = {
  gia: { n: 'Già Làng Văn Lang', job: 'Việc hằng ngày', look: 4, wg: 'phudong', at: [-3.2, 1.5], c: '#ffd884', t: 'Ba việc mỗi ngày, xong là có thưởng. Đi xa bao nhiêu, làng vẫn nhớ tên con.' },
  ren: { n: 'Thợ Rèn Đông Sơn', job: 'Cường hóa cả bộ', look: 2, wg: 'thachsanh', at: [-3.3, -2], c: '#ff9a4a', t: 'Đưa cả bộ đây, ta nện đều sáu món một lượt, rẻ hơn tự làm một phần mười.' },
  buon: { n: 'Lái Buôn Phương Nam', job: 'Đổi ngọc, Ấn Thần, rương', look: 1, wg: 'auco', at: [3.3, -2], c: '#5af0e0', t: 'Vàng nhiều để làm gì, đổi lấy ngọc quý chẳng hơn sao?' },
  thuoc: { n: 'Thầy Thuốc Núi Tản', job: 'Thuốc tăng lực', look: 5, wg: 'kimquy', at: [3.2, 1.5], c: '#8affa0', t: 'Mỗi thang thuốc hiệu nghiệm mười phút. Uống trước khi vào đền hoặc lên đài.' },
  vosu: { n: 'Võ Sư Đấu Trường', job: 'Bảng xếp hạng', look: 0, wg: 'thuanthien', at: [0, -4.2], c: '#ff7a5a', t: '' },
};
export const DQ = { kill: ['Hạ quái', 60, 'gem', 25], boss: ['Hạ trùm', 2, 'gem', 40], duel: ['Thắng tỉ thí', 3, 'seal', 1] };
export const BUFF = { atk: ['Thang Hổ Cốt', 'Công +20%', 30], hp: ['Thang Nhân Sâm', 'Máu +20%', 30], xp: ['Trà Tuệ Tâm', 'Kinh nghiệm +50%', 20] };
const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
export const dq = () => { const P = M.P; if (P.dq?.d !== day()) P.dq = { d: day(), kill: 0, boss: 0, duel: 0, got: [], seal: 0 }; return P.dq; };
export function daily(k, n) { if (DQ[k]) { const q = dq(), o = q[k]; q[k] += n; if (o < DQ[k][1] && q[k] >= DQ[k][1]) M.UI.toast(`Xong việc hằng ngày: ${DQ[k][0].toLowerCase()}. Gặp Già Làng để nhận thưởng`, '#8affc0'); } }
export function takeDq(k) { const q = dq(), d = DQ[k]; if (q.got.includes(k) || q[k] < d[1]) return false; q.got.push(k); M.P[d[2]] += d[3]; M.UI.toast(`Nhận ${d[3]} ${d[2] === 'gem' ? 'ngọc' : 'Ấn Thần'}`, '#ffd884'); M.save(); return true; }
export const has = k => (M.P.buff?.[k] || 0) > Date.now(), left = k => Math.max(0, Math.ceil(((M.P.buff?.[k] || 0) - Date.now()) / 6e4));
export function drink(k) { const P = M.P, c = BUFF[k][2]; if (P.gem < c) return false; P.gem -= c; P.buff = P.buff || {}; P.buff[k] = Math.max(Date.now(), P.buff[k] || 0) + 6e5; M.calc(); if (k === 'hp') p.hp = g.st.hp; return true; }
// Rèn cả bộ: luôn nâng món thấp nhất trước, dừng khi hết vàng hoặc đủ số lần
export function forge(n, dry) { const its = Object.values(M.P.eq).filter(Boolean), v = its.map(i => ({ it: i, p: i.p })); let gold = M.P.gold, sum = 0, c = 0; const lim = Math.min(n * its.length, 6000); while (c < lim) { const q = v.reduce((a, b) => b.p < a.p ? b : a), k = Math.ceil(It.enhCost({ ...q.it, p: q.p }) * .9); if (k > gold) break; gold -= k; sum += k; q.p++; c++; } if (!dry && c) { M.P.gold = gold; for (const q of v) q.it.p = q.p; M.quest('enh', c); M.calc(); } return { c, sum, low: Math.min(...v.map(q => q.p)) }; }
export const SHOP = { gem: { n: '20 ngọc', d: 'Đổi bao nhiêu lần cũng được', cost: () => ['gold', mobGold(M.P.lv) * 220] }, seal: { n: '1 Ấn Thần', d: 'Mỗi ngày 2 lần', cost: () => ['gem', 150 * (1 + dq().seal)], ok: () => dq().seal < 2 }, box: { n: 'Rương Phương Nam', d: 'Một món đồ từ Sử Thi trở lên, đúng cấp của bạn', cost: () => ['gem', 45] } };
export function buy(k) { const P = M.P, s = SHOP[k], [t, c] = s.cost(); if (P[t] < c || (s.ok && !s.ok())) return false; P[t] -= c; if (k === 'gem') P.gem += 20; if (k === 'seal') { P.seal++; dq().seal++; } if (k === 'box') M.gainItem(It.makeItem(P.lv + 1, Math.max(3, It.rollTier(.25)))); return true; }

// ---------- Dựng hình ----------
const WD = '#6a3c1c', WD2 = '#b8803e', IR = '#4a5260', IR2 = '#aab4c0', GD = '#e8b84a';
const PROP = {
  gia(q) { q.add(G.cyl(1, .86, 20), { p: [.95, .42, .1], s: [.46, .7, .46], col: '#6a4a1c', col2: GD, metal: .5 }).add(G.cyl(1, 1, 20), { p: [.95, .79, .1], s: [.5, .06, .5], col: GD, col2: '#fff0b0', metal: .8 }).add(G.sph(8), { p: [.95, .83, .1], s: [.12, .04, .12], col: '#fff0b0', glow: .5 }); },
  ren(q) { q.add(G.cyl(.9, 1, 8), { p: [.95, .25, .2], s: [.34, .5, .34], col: WD, col2: WD2 }).add(G.box(), { p: [.95, .62, .2], s: [.62, .2, .3], col: IR, col2: IR2, metal: .8 }).add(G.cone(6), { p: [1.36, .64, .2], r: [0, 0, -V], s: [.12, .34, .12], col: IR2, metal: .8 }).add(G.cyl(.8, 1, 9), { p: [-1.05, .34, 0], s: [.42, .68, .42], col: '#4a3a34', col2: '#8a7468', flat: 1 }).add(G.sph(9), { p: [-1.05, .7, 0], s: [.3, .14, .3], col: '#ff5a10', col2: '#ffd050', glow: 1.4 }); },
  buon(q) { for (const s of [-1, 1]) { q.add(G.cyl(1, .7, 14), { p: [s * .95, .3, .1], s: [.42, .52, .42], col: '#8a5a24', col2: '#e0b468' }); for (let i = 0; i < 7; i++) q.add(G.sph(8), { p: [s * .95 + Math.cos(i * .9) * .22, .6 + (i % 3) * .05, .1 + Math.sin(i * .9) * .22], s: .13, col: ['#d8402c', '#3a9a4a', '#ffb830'][i % 3] }); } q.add(G.oct(), { p: [.95, .86, .1], s: [.14, .2, .14], col: '#3af0d8', glow: .8, flat: 1 }); },
  thuoc(q) { q.add(G.cyl(1, 1, 4), { p: [.95, .3, .1], r: [0, .78, 0], s: [.6, .6, .45], col: WD, col2: WD2, flat: 1 }); for (let i = 0; i < 3; i++) { const x = .72 + i * .23, c = ['#ff7a5a', '#7affa0', '#7ac8ff'][i]; q.add(G.sph(10), { p: [x, .72, .1], s: [.1, .12, .1], col: c, glow: .5 }).add(G.cyl(1, 1, 8), { p: [x, .86, .1], s: [.035, .1, .035], col: WD2 }); } q.add(X.leaf(), { p: [-.9, 0, .1], r: [.2, 0, .3], s: [.3, .8, .06], col: '#2f7a3a', col2: '#a8e070' }).add(X.leaf(), { p: [-.9, 0, .1], r: [-.1, 0, -.4], s: [.3, .7, .06], col: '#2f7a3a', col2: '#a8e070' }); },
  vosu(q) { for (const s of [-1, 1]) { q.add(G.cyl(1, 1, 8), { p: [s * 1, 1.35, -.2], s: [.045, 2.7, .045], col: WD, col2: WD2 }).add(G.box(), { p: [s * 1 + s * .3, 2.1, -.2], s: [.58, 1.05, .03], col: '#7a1410', col2: '#d8402c' }).add(G.oct(), { p: [s * 1 + s * .3, 2.12, -.17], s: [.14, .2, .03], col: GD, glow: .5 }).add(G.cone(6), { p: [s * 1, 2.82, -.2], s: [.08, .26, .08], col: GD, metal: .7 }); } },
};
const hat = q => q.add(G.cone(24), { p: [0, 0, 0], s: [.44, .3, .44], col: '#c89a50', col2: '#fff0c4' }).add(G.tor(.03, 30), { p: [0, -.14, 0], r: [V, 0, 0], s: .44, col: '#8a5a24' });
export const camp = []; let mt, wait = 0;
function make(k) {
  const d = NPCS[k], b = body({ look: d.look, wg: d.wg, ev: 0, st: k === 'vosu' ? 2 : 0 }), q = new Geo(), pr = new T.Group(); mt = mt || charMat(1); PROP[k](q); const me = new T.Mesh(q.build(), mt); me.castShadow = true; pr.add(me); if (k !== 'vosu') b.hero.wp.visible = false;
  if (k === 'gia' || k === 'buon' || k === 'thuoc') { const e = new Geo(); hat(e); const o = new T.Mesh(e.build(), mt); o.position.set(0, .3, -.01); o.castShadow = true; b.hero.bones[4].add(o); } b.ph = camp.length * 1.7; scene.add(b.root, pr); camp.push({ k, ...d, b, pr, x: 0, z: 0, f: camp.length });
}
export function updCamp(dt) {
  const P = M.P; wait -= dt; const n = Wd.near(p.x, p.z), A = n.A, on = g.state === 'play' && !g.boss && A && A.n < P.altar && n.ad < 24; g.talk = null; if (on && camp.length < 5 && wait < 0) { wait = .12; make(Object.keys(NPCS)[camp.length]); }
  for (const c of camp) {
    c.b.root.visible = c.pr.visible = !!on; if (!on) continue; if (c.q !== quality) { c.q = quality; shade(c.b, quality > 1); } c.x = A.x + c.at[0]; c.z = A.z + c.at[1]; const D = dist(c.x, c.z, p.x, p.z), a = D < 4.5 ? Math.atan2(p.x - c.x, p.z - c.z) : Math.atan2(A.x - c.x, A.z + 3 - c.z);
    c.a0 = c.a0 === undefined ? a : c.a0 + Math.atan2(Math.sin(a - c.a0), Math.cos(a - c.a0)) * Math.min(1, dt * 5); if (D < 2.3 && (!g.talk || D < g.talk.D)) g.talk = c; c.D = D; c.f++; c.dt = (c.dt || 0) + dt; if (D < 2.6 || c.f % (quality > 1 ? 3 : 5) === 0) { pose(c.b, { show: 1 }, c.x, c.z, c.a0, 1.3, Math.min(.1, c.dt)); c.dt = 0; } else { c.b.root.position.x = c.x - O.x; c.b.root.position.z = c.z - O.z; }
    const f = Math.atan2(A.x - c.x, A.z + 3 - c.z); c.pr.position.set(c.x - O.x, baseH(c.x, c.z), c.z - O.z); c.pr.rotation.y = f; if (c.k === 'ren' && Math.random() < dt * 8) { const x = c.x - Math.cos(f) * 1.05, z = c.z + Math.sin(f) * 1.05; part(x + rand(-.2, .2), baseH(x, z) + .8, z + rand(-.2, .2), rand(-.4, .4), rand(1, 2), 0, .14, .8, '#ff8a2a', 2.4); }
  }
}

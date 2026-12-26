// Đối thủ offline: bảng xếp hạng 100 cao thủ theo mùa, tỉ thí 1 đấu 1, và lữ khách đi săn ngoài đồng.
import { O, scene, baseH, burst, decal, pillar, slash, part, quality } from './gfx.js';
import { TAU, clamp, dist, rand, pick, rng, angDiff, lerp, mobGold, defK, fmt } from './util.js';
import * as It from './items.js';
import * as Wd from './world.js';
import { buildHero, animHero, clothHero, LOOKS } from './hero.js';
import { attachEvo, animEvo } from './tienhoa.js';
import * as M from './main.js';
import { g, p } from './main.js';


const HO = ['Bạch', 'Hắc', 'Thanh', 'Huyết', 'Tử', 'Kim', 'Ngọc', 'Lôi', 'Phong', 'Hàn', 'Thiên', 'Vân'], NAM = ['Kiếm Khách', 'Long Vệ', 'Đao Vương', 'Thần Tiễn', 'Hiệp Sĩ', 'Chiến Tướng', 'Cuồng Phu', 'Du Hiệp', 'Hổ Tướng'], NU = ['Tiên Nữ', 'Nguyệt Nữ', 'Hoa Vũ', 'Linh Nhi', 'Phượng Nữ', 'Thần Nữ', 'Kiếm Nương', 'Vũ Cơ', 'Băng Tâm'];
const WG = ['thuanthien', 'auco', 'thachsanh', 'loicong', 'phudong', 'thuytinh', 'kimquy', 'longquan'], DAY = 864e5;
export const TOP = 100;
export const freshArena = () => ({ s: 1, r: TOP + 1, base: 0, t0: 0, w: 0, l: 0, ch: 0, day: 0, seen: 0 });
// Sát thương mỗi giây ước tính (đòn thường, thần khí, ba kỹ năng, linh thú): dùng cho độ khó và máu đối thủ
export function dps(s) {
  const P = M.P, L = P.sk, up = l => 1 + .14 * (l - 1), w = P.eq.weapon, l = P.pets[P.pet] || 0, st = P.petv[P.pet] || 0; let k = s.w.m * s.w.rate * s.aspd * (w?.god ? 1.8 + .06 * (w.t - 6) : 1.15);
  k += (2.6 * up(L[0]) / 7 + (P.lv >= 3 ? 9 * up(L[1]) * (.5 + .5 * Math.min(5, 1 + (L[1] / 8 | 0))) / 9 : 0) + (P.lv >= 6 ? 13 * up(L[2]) / 15 : 0)) * s.sp / s.cdr; if (l) k += .3 * (1 + .1 * l) * (1 + .5 * st) * ((2 + (st >> 1)) / 1.3 + (st > 1 ? 2.5 / (9 - st) : 0)); return s.atk * (1 + s.crit * (s.cdmg - 1)) * k;
}

function person(i, s) {
  const r = rng(i, s, 900), f = r() < .45, a = i % 12, b = (Math.floor(i / 12) + a * 2) % 9, ls = LOOKS.map((q, k) => k).filter(k => !!LOOKS[k].f === f);
  return { n: `${HO[a]} ${(f ? NU : NAM)[b]}`, look: ls[r() * ls.length | 0], wg: WG[r() * WG.length | 0], f };
}
// Cao thủ hạng i của mùa hiện tại. Lực chiến đi theo mốc lúc mở mùa và tự tăng 2% mỗi ngày thật.
export function rival(i) {
  const A = M.P.arena, k = (TOP - i) / (TOP - 1), up = 1 + .02 * Math.min(60, Math.max(0, (Date.now() - A.t0) / DAY));
  return { rk: i, ...person(i, A.s), pow: Math.round(A.base * .5 * Math.pow(10, k) * up), ev: Math.min(4, k * 4.6 | 0), st: Math.min(3, k * 3.6 | 0) };
}
export function openSeason() { const A = M.P.arena; if (A.base) return; A.base = Math.max(1, g.st.pow); A.t0 = Date.now(); A.seen = Date.now(); }
export const foes = () => { const r = M.P.arena.r, o = new Set([r - 1, r - Math.max(2, Math.round(r * .08)), r - Math.max(3, Math.round(r * .18))]); return [...o].filter(x => x > 0).sort((a, b) => a - b); };
export const prize = rk => ({ gem: 10 + Math.round((TOP + 1 - rk) * .6), gold: mobGold(M.P.lv) * (60 + (TOP + 1 - rk) * 3) });
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY);
export const canPay = () => M.P.arena.r <= TOP && M.P.arena.day !== today();
export const pay = () => { const r = M.P.arena.r; return { gem: 15 + (TOP + 1 - r), gold: mobGold(M.P.lv) * (150 + (TOP + 1 - r) * 6) }; };
export function takePay() { if (!canPay()) return; const q = pay(); M.P.arena.day = today(); M.P.gem += q.gem; M.P.gold += q.gold; M.UI.toast(`Thưởng hạng ${M.P.arena.r}: +${fmt(q.gem)} ngọc, +${fmt(q.gold)} vàng`, '#ffd884'); M.save(); }
// Khi vắng mặt từ 4 giờ, những người xếp sau nhưng mạnh hơn có thể vượt lên (tối đa 3 hạng)
export function awayRivals() {
  const A = M.P.arena; if (!A.base) return; const h = (Date.now() - A.seen) / 36e5; A.seen = Date.now(); if (h < 4 || A.r > TOP) return; let n = 0, last; for (let i = A.r + 1; i <= TOP && n < 3; i++) { const q = rival(i); if (q.pow > g.st.pow) { n++; last = last || q; } }
  n = Math.min(n, TOP - A.r); if (n) { A.r += n; M.UI.toast(`${last.n} đã vượt bạn trên bảng xếp hạng, còn hạng ${A.r}`, '#ff9a7a'); }
}

// ---------- Thân hình ----------
export function body(q) {
  const w = It.makeGod(q.wg); w.t = 7; w.ev = q.ev || 0; const eq = { weapon: w }; if (q.st > 1) eq.helm = Object.assign(It.makeGod('mu'), { ev: 0 }); const h = attachEvo(buildHero(eq, q.look), eq, q.look, q.st || 0); h.root.rotation.order = 'YXZ'; h.halo.visible = false;
  return { root: h.root, m: h.m, hero: h, col: It.colOf(w), free() { scene.remove(h.root); h.root.traverse(o => o.geometry?.dispose()); h.mats.forEach(m => m.dispose()); h.skel.dispose(); } };
}
// chỉ đổ bóng ở mức đồ họa Đẹp để đỡ nặng máy
export const shade = (b, on) => b.root.traverse(o => { if (o.isMesh) { if (o.userData.sh === undefined) o.userData.sh = o.castShadow; o.castShadow = on && o.userData.sh; } });
export function pose(b, s, x, z, a, sc, dt, y = 0) { const h = b.hero; animHero(h, { t: g.t + (b.ph || 0), spd: 0, atk: -1, combo: 0, roll: -1, cast: -1, ...s }, dt); animEvo(h, g.t, s.spd || 0, !!s.form); h.root.scale.setScalar(sc); h.root.position.set(x - O.x, baseH(x, z) + (h.root.userData.lift || 0) + y, z - O.z); h.root.rotation.y = a; h.root.updateMatrixWorld(); clothHero(h, dt, g.t); }

// ---------- Tỉ thí ----------
export const LIMIT = 90, RING = 15; // võ đài tròn, không ai ra ngoài được
export function startDuel(q, wild) {
  if (g.state !== 'play' || g.duel) return false; if (g.boss) { M.UI.toast('Hãy đánh xong trùm trước đã'); return false; }
  const s = g.st, f = clamp(q.pow / Math.max(1, s.pow), .2, 8), back = [p.x, p.z]; let ax = q.x, az = q.z; if (g.panel) M.UI.close();
  if (!wild) { const a = Wd.altar(Math.max(0, M.P.altar - 1)); ax = a.x; az = a.z; M.teleport(ax, az + 4.5); p.a = Math.PI; az -= 4; } else { g.proj.length = 0; M.clearMobs(); }
  const b = body(q), e = M.spawn('rival', ax, az, M.P.lv, { angry: 1, m: b, col: b.col }), red = .75 * s.def / (s.def + defK(M.P.lv));
  e.n = q.n; e.ax = ax; e.az = az; e.cd = 1.8; e.a = Math.atan2(p.x - ax, p.z - az); e.max = e.hp = dps(s) * 26 * Math.pow(f, .6); e.dmg = s.hp * .13 * Math.pow(f, .55) / (1 - red); e.kind = b.hero.kind; b.anim = anim;
  g.boss = e; g.duel = { q, wild, back, t: LIMIT, e }; p.rage = 0; p.form = 0; p.hp = s.hp; p.inv = 1.2; for (let i = 0; i < 4; i++) p.cd[i] = 0;
  pillar(ax, az, 1.2, 8, b.col, .9); decal(2, ax, az, 3.6, b.col, 1.2); M.sfx('roar2'); M.UI.banner(q.n, wild ? `Lữ khách, lực chiến ${fmt(q.pow)}` : `Hạng ${q.rk}, lực chiến ${fmt(q.pow)}`, 1); return true;
}
function anim(e, dt) {
  const s = { spd: e.mv }, k = e.k, w = e.st === 'wind', a = e.st === 'act', t = w ? .42 * e.wind : .42 + .58 * Math.min(1, e.s / .42);
  if (a && k === 'roll') s.roll = Math.min(.999, e.s / .4); else if ((w || a) && (k === 'chem' || k === 'charge')) { s.atk = Math.min(.999, t); s.combo = k === 'charge' ? 2 : (e.re || 0) % 3; } else if (w || a) { s.cast = Math.min(.999, t); s.sk = k === 'slam' ? 0 : k === 'fan' ? 1 : 2; }
  s.form = !!e.rg; s.hit = e.flash; pose(e.m, s, e.x, e.z, e.a, 1.3 * (e.rg ? 1.08 : 1) * Math.max(.01, e.pop), dt);
}
export function duelEnd(win) {
  const d = g.duel; if (!d) return; g.duel = null; g.boss = null; const A = M.P.arena, q = d.q; g.proj = g.proj.filter(x => !x.foe);
  if (win) {
    g.slow = .8; pillar(p.x, p.z, 1.4, 9, '#ffd060', 1.2, 0, p); burst(d.e.x, baseH(d.e.x, d.e.z) + 1, d.e.z, 50, d.e.col, 9, .2, 1, 3); M.sfx('unlock'); M.quest('duel');
    if (d.wild) { const gm = 8, go = mobGold(M.P.lv) * 60; M.P.gem += gm; M.P.gold += go; M.UI.banner('Thắng Tỉ Thí', `${q.n} bái phục: +${gm} ngọc, +${fmt(go)} vàng`); }
    else { A.w++; const up = q.rk < A.r, z = prize(q.rk); if (up) { A.r = q.rk; M.P.gem += z.gem; M.P.gold += z.gold; } if (up && q.rk === 1) { A.ch++; A.s++; A.r = TOP + 1; A.base = 0; M.P.seal += 3; M.calc(); openSeason(); M.UI.banner('Vô Địch Thiên Hạ', `Công và máu +3% vĩnh viễn, +3 Ấn Thần. Mở mùa ${A.s}`); } else M.UI.banner('Chiến Thắng', up ? `Lên hạng ${A.r}: +${fmt(z.gem)} ngọc, +${fmt(z.gold)} vàng` : `Hạ ${q.n}`); }
  } else { A.l += d.wild ? 0 : 1; if (!d.e.gone) M.removeEnt(d.e); M.sfx('die'); p.dead = false; p.inv = 2; M.UI.banner('Thua Trận', d.t <= 0 ? 'Hết giờ thi đấu. Nâng cấp rồi thử lại' : `${q.n} thắng. Nâng cấp rồi phục thù`, 1); }
  p.hp = g.st.hp; if (!d.wild) M.after(2.4, () => { if (!g.boss && !g.duel && g.state === 'play') M.teleport(...d.back); }); else { const o = folk.find(o => o.q === q); if (o) { o.x = p.x + 60; o.b.root.visible = true; } } M.save();
}

// ---------- Lữ khách ngoài đồng ----------
export const folk = []; let nx = 3;
const SAY = ['Quái vùng này dữ thật!', 'Ta sắp lên hạng rồi.', 'Có gan thì tỉ thí một trận!', 'Đền phía trước có trùm đấy.', 'Thần thú của ngươi đẹp quá.', 'Săn nhanh lên, ta lấy hết bây giờ.', 'Hẹn gặp ở đấu trường.'];
function wander(i) { const s = M.P.arena.s * 7 + 500 + Math.floor(Date.now() / 36e5), q = person((s * 31 + i * 17) % 108, s), f = rand(.55, 1.35); q.f0 = f; q.ev = Math.min(4, M.P.lv / 30 | 0); q.st = Math.min(3, M.P.lv / 40 | 0); q.wild = 1; return q; }
function spotFar() { for (let i = 0; i < 12; i++) { const a = rand(TAU), r = rand(15, 21), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Wd.lake(x, z) < .05 && Wd.near(x, z).ad > 11) return [x, z]; } return null; }
export function updFolk(dt) {
  if (g.state !== 'play') return; if (g.duel) { const e = g.duel.e; for (const o of [p, e]) { const d = dist(o.x, o.z, e.ax, e.az); if (d > RING) { o.x = lerp(e.ax, o.x, RING / d); o.z = lerp(e.az, o.z, RING / d); } } if ((g.duel.rt = (g.duel.rt || 0) - dt) < 0) { g.duel.rt = .1; for (let i = 0; i < 12; i++) { const a = rand(TAU), x = e.ax + Math.cos(a) * RING, z = e.az + Math.sin(a) * RING; part(x, baseH(x, z) + .1, z, 0, rand(.8, 2), 0, .24, 1, e.col, 2.4); } } g.duel.t -= dt; if (g.duel.t <= 0) duelEnd(false); }
  const max = M.P.opt.folk === false || M.P.lv < 3 ? 0 : quality ? 2 : 1; while (folk.length > max) folk.pop().b.free();
  if (folk.length < max && !g.boss && (nx -= dt) < 0) { nx = 6; const s = spotFar(); if (s) { const q = wander(folk.length + (Math.random() * 9 | 0)), b = body(q); b.ph = rand(9); shade(b, quality > 1); scene.add(b.root); folk.push({ q, b, x: s[0], z: s[1], a: rand(TAU), spd: 0, atk: -1, combo: 0, wt: 0, say: '', sayT: rand(4, 9), kills: 0 }); } }
  for (const o of folk) {
    const D = dist(o.x, o.z, p.x, p.z), hide = !!g.boss; o.b.root.visible = !hide && D < 30; if (hide) continue; if (D > 34) { const s = spotFar(); if (s) [o.x, o.z] = s; o.tg = null; continue; }
    o.q.pow = Math.round(g.st.pow * o.q.f0); o.sayT -= dt; if (o.sayT < 0) { if (o.say) { o.say = ''; o.sayT = rand(9, 20); } else { o.say = pick(SAY); o.sayT = 3.6; } }
    if (o.tg && (o.tg.dead || o.tg.gone || dist(o.tg.x, o.tg.z, p.x, p.z) < 4)) o.tg = null; if (!o.tg) { let bd = 15; for (const e of g.ents) if (!e.dead && !e.boss && !e.elite && e.st === 'idle' && dist(e.x, e.z, p.x, p.z) > 6) { const d = dist(e.x, e.z, o.x, o.z); if (d < bd) { bd = d; o.tg = e; } } }
    let tx = o.wx ?? o.x, tz = o.wz ?? o.z, stop = .6; if (o.tg) { tx = o.tg.x; tz = o.tg.z; stop = o.tg.r + (o.b.hero.kind === 'no' ? 5 : 1.4); } else if ((o.wt -= dt) < 0) { o.wt = rand(4, 9); const a = rand(TAU), r = rand(5, 12); o.wx = p.x + Math.cos(a) * r; o.wz = p.z + Math.sin(a) * r; }
    const d = dist(tx, tz, o.x, o.z), a = Math.atan2(tx - o.x, tz - o.z), go = d > stop && o.atk < 0 && !(D < 3.2 && !o.tg); if (d > .3) o.a += angDiff(o.a, D < 3.2 && !o.tg ? Math.atan2(p.x - o.x, p.z - o.z) : a) * Math.min(1, dt * 8); o.spd = lerp(o.spd, go ? .8 : 0, Math.min(1, dt * 8)); if (go) Wd.moveBody(o, Math.sin(a) * 4.8 * dt, Math.cos(a) * 4.8 * dt, .4);
    if (o.atk >= 0) { o.atk += dt / .7; if (!o.hit && o.atk > .4) { o.hit = 1; const e = o.tg, y = baseH(o.x, o.z) + 1; slash(o.x, y, o.z, o.a, 2.2, 1.1, o.b.col, o.combo % 2 ? 1 : -1, .2); if (e && !e.dead) { e.hp -= e.max * .17; e.flash = 1; burst(e.x, y, e.z, 4, o.b.col, 4, .12, .3, 2); if (e.hp <= 0) { o.kills++; M.lost(e); o.tg = null; } } } if (o.atk >= 1) o.atk = -1; } else if (o.tg && d <= stop + .3) { o.atk = 0; o.hit = 0; o.combo = (o.combo + 1) % 3; }
    if (D < 26) pose(o.b, { spd: o.spd, atk: o.atk, combo: o.combo }, o.x, o.z, o.a, 1.3, dt);
  }
}
export const nearFolk = () => folk.find(o => o.b.root.visible && dist(o.x, o.z, p.x, p.z) < 3.4);
export function duelFolk(o) { const q = o.q; q.x = o.x; q.z = o.z; if (startDuel(q, 1)) { o.b.root.visible = false; o.tg = null; } }

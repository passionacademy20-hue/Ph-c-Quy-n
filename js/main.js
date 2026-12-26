// Vòng lặp chính, chiến đấu, AI quái và trùm, chỉ số, lưu game.
import { T, O, R, scene, cam, sun, hemi, U, post, initGfx, resize, setQuality, quality, render, part, burst, decal, slash, updateFx, pillar, zap, spike, trail, shiftFx, baseH, fxGlow, Geo, G, lin, FX, impact, thumb } from './gfx.js';
import * as Wd from './world.js';
import { TAU, clamp, lerp, dist, rand, pick, angDiff, smooth, setSeed, hash, S, mobHp, mobDmg, mobXp, mobGold, defK, xpNeed, fmt } from './util.js';
import * as It from './items.js';
import { attachEvo, animEvo, lookBonus } from './tienhoa.js';
import { buildBeast, freeBeast, animBeast, petCol, SZ } from './thu.js';
import { attachGear, updGear, setColor } from './gear.js';
import { buildMob, animMob, buildPoi, dragonHead, PETS, phoenix } from './models.js';
import { initFx3, updFx3, dragonBody, sigil, lotus } from './fx3.js';
import { buildHero, animHero, clothHero, ghostOf, tipOf, LOOKS } from './hero.js';
import * as Au from './audio.js';
import * as UI from './ui.js';
const { sfx } = Au;

export const KEY = 'lachong_v1';
export let P = null; // dữ liệu người chơi (lưu lại)
export const g = { t: 0, state: 'title', ents: [], proj: [], drops: [], pois: [], hero: null, st: null, auto: false, boss: null, zone: 1, cell: null, near: null, shake: 0, stop: 0, zoom: 1, panel: false, input: { x: 0, z: 0, atk: false }, fps: 60 };
const p = { x: 0, z: 0, a: 0, hp: 100, atkT: -1, atkD: 1, hitDone: true, combo: 0, roll: -1, cast: -1, spd: 0, inv: 0, cd: [0, 0, 0, 0], blades: 0, bladeT: 0, regen: 0, dead: false, kx: 0, kz: 0, vx: 0, vz: 0, rage: 0, form: 0, fx: 0 }; export { p };

// ---------- Lưu / tải ----------
const fresh = () => ({ v: 1, seed: Math.random() * 1e9 | 0, lv: 1, xp: 0, gold: 0, gem: 5, pts: 0, attr: { str: 0, vit: 0, agi: 0, spi: 0 }, sk: [1, 1, 1], eq: { weapon: Object.assign(It.makeItem(1, 0, 'weapon', 'kiem'), { n: 'Kiếm Đồng', q: 1, a: [] }) }, bag: [], x: 0, z: 3, wp: [0, 3], altar: 1, kills: 0, regions: ['0,0'], opened: [], quest: null, qn: 0, gods: {}, seal: 0, pets: {}, petv: {}, pet: null, look: 0, lookv: {}, day: null, streak: 0, ach: {}, opt: { mv: .7, sv: .8, q: -1, autoAtk: true, shake: true, aura: true, evo: true }, far: 0, t: Date.now(), tut: 0 });
export function save() { if (!P || g.state === 'title') return; P.x = p.x; P.z = p.z; P.hp = p.hp; P.t = Date.now(); if (P.opened.length > 3000) P.opened.splice(0, 500); if (P.regions.length > 4000) P.regions.splice(1, 500); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { } }
const valid = o => o && o.v === 1 && Number.isFinite(o.lv) && o.attr && o.eq && Array.isArray(o.bag);
function load() { try { const o = JSON.parse(localStorage.getItem(KEY)); if (valid(o)) { const f = fresh(), q = { ...f, ...o, opt: { ...f.opt, ...o.opt } }; if (!('seal' in o)) { q.seal = Math.max(0, o.altar - 1); if (o.opt?.music === false) q.opt.mv = 0; if (o.opt?.sfx === false) q.opt.sv = 0; } for (const k in q.eq) if (q.eq[k]?.god) q.gods[q.eq[k].god] = q.eq[k]; return q; } } catch { } return null; }
export const exportSave = () => { save(); return btoa(unescape(encodeURIComponent(JSON.stringify(P)))); };
export function importSave(s) { try { const o = JSON.parse(decodeURIComponent(escape(atob(s.trim())))); if (!valid(o)) return false; localStorage.setItem(KEY, JSON.stringify(o)); g.state = 'title'; location.reload(); return true; } catch { return false; } }
export function wipe() { g.state = 'title'; try { localStorage.removeItem(KEY); } catch { } location.reload(); }

// ---------- Chỉ số ----------
const soft = (v, cap) => cap * v / (v + cap);
export function calc() {
  It.setCostLv(P.lv); for (const k in P.gods) P.gods[k].lv = P.lv; let atk = 5 * S(P.lv), hp = 85 * S(P.lv), def = 2 * S(P.lv); const a = {}; for (const k in It.AFF) a[k] = 0;
  for (const k in P.eq) { const it = P.eq[k]; if (!it) continue; const s = It.itemStats(it); atk += s.atk; hp += s.hp; def += s.def; for (const f of it.a) a[f[0]] += It.affVal(it, f); }
  const pl = P.pets[P.pet] || 0, pv = 1 + .25 * (P.petv[P.pet] || 0), own = Object.keys(P.gods).length, wear = Object.values(P.eq).filter(i => i?.god).length; if (pl) { if (P.pet === 'lac') a.gold += (.2 + .05 * pl) * pv; if (P.pet === 'quy') a.hpP += (.1 + .02 * pl) * pv; if (P.pet === 'nghe') a.atkP += (.1 + .02 * pl) * pv; if (P.pet === 'rong') { a.atkP += (.08 + .02 * pl) * pv; a.hpP += (.08 + .02 * pl) * pv; } }
  const t = P.attr, w = It.KINDS[P.eq.weapon?.kind || 'kiem']; atk *= 1 + a.atkP + t.str * .025; hp *= 1 + a.hpP + t.vit * .03; atk *= 1 + own * .1; hp *= 1 + own * .1; if (wear >= 6) { atk *= 1.5; hp *= 1.5; } const sb = (1 + It.setInfo(P.eq).b) * (1 + lookBonus(P)); atk *= sb; hp *= sb; def *= 1 + t.vit * .015;
  const s = { atk, hp, def, crit: soft(.05 + a.crit + t.agi * .004, .85), cdmg: 1.6 + a.cdmg + t.agi * .008, leech: soft(a.leech, .18), aspd: 1 + soft(a.spd + t.agi * .006, 1.4), burn: soft(a.burn, .8), chain: soft(a.chain, .7), frost: soft(a.frost, .5), gold: 1 + a.gold, cdr: 1 - soft(a.cdr + t.spi * .004, .6), sp: 1 + t.spi * .03, mv: (6.3 + soft(t.agi * .01, 1.6)) * (P.eq.boots?.god ? 1.2 : 1), w, own, wear };
  s.pow = Math.round((atk * 6 * (1 + s.crit * (s.cdmg - 1)) * s.aspd * w.m * w.rate / 2 + hp + def * 4) * (1 + P.sk.reduce((x, y) => x + y - 1, 0) * .02)); g.st = s; p.hp = Math.min(p.hp, hp); checkSet(); return s;
}
let trailCol = '#fff';
export function refreshHero(view) { if (g.hero) { scene.remove(g.hero.root); g.hero.root.traverse(o => o.geometry?.dispose()); g.hero.mats.forEach(m => m.dispose()); g.hero.skel.dispose(); } { const eq = view ? { ...P.eq, [view.slot]: view } : P.eq; g.hero = buildHero(eq, P.look); if (P.opt.evo !== false) attachEvo(g.hero, eq, P.look || 0, P.lookv[P.look || 0] || 0); } scene.add(g.hero.root); attachGear(g.hero); trailCol = P.eq.weapon?.god ? It.colOf(P.eq.weapon) : FX.jade; makeGhosts(); }
// Bóng mờ khi lướt: vài bản sao dựng sẵn, chỉ chép tư thế nên không tạo đối tượng mới lúc chơi
const ghosts = []; let ghM;
function makeGhosts() { for (const o of ghosts) { scene.remove(o.r); o.m.dispose(); o.k.skeleton.dispose(); } ghosts.length = 0; const w = g.hero.wp.children[0]; for (let i = 0; i < FX.ghosts[quality]; i++) { const m = new T.MeshBasicMaterial({ color: lin(FX.jade), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), r = new T.Group(), c = new T.Mesh(w.geometry, m), k = ghostOf(g.hero, m); r.visible = false; c.matrixAutoUpdate = false; c.frustumCulled = false; r.add(c, k); scene.add(r); ghosts.push({ r, m, c, k, w, t: 9 }); } }
function dropGhost() { const o = ghosts.find(o => o.t > .24); if (!o) return; o.t = 0; o.ox = O.x; o.oz = O.z; g.hero.root.updateMatrixWorld(); o.k.snap(); o.c.matrix.copy(o.w.matrixWorld); o.r.visible = true; }
function updGhosts(dt) { for (const o of ghosts) if (o.r.visible) { o.t += dt; o.r.position.set(o.ox - O.x, 0, o.oz - O.z); o.k.at.copy(o.r.position); o.m.opacity = .3 * Math.max(0, 1 - o.t / .24); if (o.t > .24) o.r.visible = false; } }
export function portrait() { const h = buildHero({ ...P.eq, weapon: null }, P.look); h.wp.visible = false; h.wings.forEach(w => w.visible = false); animHero(h, { t: 0, spd: 0, atk: -1, combo: 0, roll: -1, cast: -1 }, .016); h.root.position.set(0, 0, 0); h.root.rotation.y = .42; h.root.scale.setScalar(1); h.root.updateMatrixWorld(); clothHero(h, .016); const u = thumb(h.root, 160, { c: [.02, 1.69, 0], r: .235 }); h.root.traverse(o => o.geometry?.dispose()); h.mats.forEach(m => m.dispose()); h.skel.dispose(); return u; }
// Ảnh toàn thân của một bộ trang phục ở bậc tiến hóa cho trước
export function lookPic(i, st, sz) { const h = attachEvo(buildHero({}, i), {}, i, st); h.wp.visible = false; animHero(h, { t: 0, spd: 0, atk: -1, combo: 0, roll: -1, cast: -1, show: 1 }, .016); animEvo(h, 1.1, 0, false); h.root.position.set(0, 0, 0); h.root.rotation.y = .3; h.root.scale.setScalar(1); h.root.updateMatrixWorld(); clothHero(h, .016); const u = thumb(h.root, sz, { c: [0, st > 2 ? 1.2 : sz > 200 ? 1.02 : 1.2, 0], r: st > 2 ? 1.22 : sz > 200 ? 1.1 : .88 }); h.root.traverse(o => o.geometry?.dispose()); if (i !== (P.look || 0)) h.m.map?.dispose(); h.mats.forEach(m => m.dispose()); h.skel.dispose(); return u; }
export const RANK = ['Phàm Nhân', 'Lạc Dân', 'Lạc Binh', 'Lạc Tướng', 'Lạc Hầu', 'Bồ Chính', 'Hùng Vương', 'Sơn Thần', 'Long Quân', 'Thiên Thánh'];
export const rank = () => { const i = Math.floor(P.lv / 10), c = Math.floor(i / 10); return RANK[i % 10] + (c ? ' ★' + c : ''); };

// ---------- Kỹ năng ----------
export const SK = [
  { n: 'Trống Đồng Chấn', d: l => `Nện trống đồng, chấn động bán kính ${rSk(0, l).toFixed(1)} m, gây ${Math.round(mSk(0, l) * 100)}% sát thương và làm choáng.`, cd: 7, lv: 1 },
  { n: 'Lạc Long Hỏa', d: l => `Gọi rồng lửa xuyên phá, ${Math.round(mSk(1, l) * 100)}% sát thương mỗi lần cắn, gọi ${nSk(l)} rồng.`, cd: 9, lv: 3 },
  { n: 'Kiếm Trận', d: l => `${Math.min(14, 5 + (l / 4 | 0))} linh kiếm xoay quanh người trong 7 giây, mỗi nhát ${Math.round(mSk(2, l) * 100)}% sát thương.`, cd: 15, lv: 6 },
];
const mSk = (i, l) => [2.6, 1.5, .6][i] * (1 + .14 * (l - 1)), rSk = (i, l) => 4.6 + soft(l * .12, 3.5), nSk = l => Math.min(5, 1 + (l / 8 | 0));
export const skCost = l => Math.ceil(3 * Math.pow(l, 1.15));
export function castSkill(i) {
  if (g.state !== 'play' || p.dead || p.roll >= 0) return false; const s = SK[i]; if (P.lv < s.lv) { UI.toast(`${s.n} mở ở cấp ${s.lv}`); sfx('no'); return false; } if (p.cd[i] > 0) return false;
  p.cd[i] = s.cd * g.st.cdr; p.cast = 0; p.sk = i; p.atkT = -1; const l = P.sk[i], m = mSk(i, l) * g.st.sp;
  if (i === 0) { const r = rSk(0, l); sfx('drum'); post.ab = .2; for (let k = 0; k < 14; k++) { const a = k * TAU / 14; for (let q = 1; q < 3; q++) spike(p.x + Math.sin(a) * r * q * .42, p.z + Math.cos(a) * r * q * .42, (1 + q * .5) * .62, .2, '#a87a3c', .5, q * .08); } decal(2, p.x, p.z, r, FX.bronze, .7, { bright: .8 }); decal(3, p.x, p.z, r * 1.1, FX.gold, .4); sigil(2, p.x, p.z, r * 1.08, '#ff9a30', '#ffe08a', .75); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + .3; pillar(p.x + Math.sin(a) * r * .72, p.z + Math.cos(a) * r * .72, .5, 2, '#ff8a28', .55, 1); } g.shake = .35; burst(p.x, baseH(p.x, p.z) + .2, p.z, 22, '#d8a860', r * 2.6, .2, .5, 1.6, -4); for (const e of g.ents) if (!e.dead && dist(e.x, e.z, p.x, p.z) < r + e.r) { hurt(e, m, { knock: 7, stun: e.boss ? .25 : 1.5, skill: 1 }); } }
  if (i === 1) { sfx('fire'); const t = target(16), a = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.a, n = nSk(l); p.a = a; for (let k = 0; k < n; k++) dragons.push({ x: p.x, z: p.z, a: a + (k - (n - 1) / 2) * .38, t: 0, m, hits: new Map(), tr: [], h: dragonHead(), b: dragonBody(), c: ['#ff8a18', '#ffc850'] }), scene.add(dragons.at(-1).h, dragons.at(-1).b); sigil(1, p.x, p.z, 3, '#ff9a28', '#ffe08a', .8, { bright: .8 }); }
  if (i === 2) { sfx('blade'); p.blades = Math.min(14, 5 + (l / 4 | 0)); p.bladeT = 7; p.bladeM = m; decal(3, p.x, p.z, 3.2, FX.gold, .35); sigil(0, p.x, p.z, 3.1, '#8a5cff', '#ff9ae0', 7, { follow: p, spin: .5, bright: .62, alive: () => p.bladeT > .3 && !p.dead }); lotus(p.x, p.z, 2.5, '#ff86cc', .95, { follow: p, bright: .55 }); }
  return true;
}
export function roll() { if (g.state !== 'play' || p.dead || p.roll >= 0 || p.cd[3] > 0) return false; p.roll = 0; p.cd[3] = 1.5 * g.st.cdr; p.atkT = -1; p.inv = Math.max(p.inv, .45); const m = Math.hypot(g.mx, g.mz); if (m > .2) p.a = Math.atan2(g.mx, g.mz); sfx('roll'); for (let i = 0; i < 10; i++) part(p.x + rand(-.3, .3), baseH(p.x, p.z) + .2, p.z + rand(-.3, .3), rand(-1, 1), rand(1), rand(-1, 1), .5, .5, '#fff0d0', .2); p.gh = 0; return true; }

// ---------- Quái ----------
const MOB = {
  fox: { n: 'Hồ Tinh', hp: .8, dmg: 1, sp: 5.2, r: .5, h: 1.3, xp: 1 }, stump: { n: 'Mộc Tinh', hp: 1.6, dmg: 1.4, sp: 2.5, r: .6, h: 2, xp: 1.4 }, crab: { n: 'Giải Tinh', hp: 1.25, dmg: 1.15, sp: 3.4, r: .65, h: 1.3, xp: 1.2 },
  wisp: { n: 'Ma Trơi', hp: .65, dmg: .9, sp: 3, r: .45, h: 2, xp: 1.1 }, golem: { n: 'Thạch Quỷ', hp: 2.1, dmg: 1.6, sp: 2.1, r: .7, h: 2.2, xp: 1.8 },
  ogre: { n: 'Chằn Tinh', hp: 34, dmg: 1.5, sp: 3, r: 1.7, h: 5.4, xp: 15, boss: 1, sc: 1.95 }, nine: { n: 'Hồ Ly Chín Đuôi', hp: 28, dmg: 1.4, sp: 5.4, r: 1.5, h: 4, xp: 15, boss: 1, sc: 2.1 }, naga: { n: 'Thuồng Luồng', hp: 31, dmg: 1.45, sp: 4.4, r: 1.3, h: 3.2, xp: 15, boss: 1, sc: 1.35 },
};
const TINT = { fox: ['#ff8a3a', '#ff6a9a', '#d8402a', '#a86aff', '#ff4a1a', '#9ac8f0', '#ffc04a'], stump: ['#5ab03c', '#6ac8a0', '#ff6a2a', '#a07aff', '#d83a1a', '#e8f4ff', '#c8d050'], crab: ['#e06a3a', '#e8588a', '#d84a2a', '#8a5ae0', '#c8301a', '#7ab0e0', '#ff7a4a'], wisp: ['#5affa0', '#ff7ac8', '#ffb03a', '#7ad0ff', '#ff6a1a', '#8ae0ff', '#4affe0'], golem: ['#8aff5a', '#5affd0', '#ffc83a', '#7af0ff', '#ff5a14', '#6ac8ff', '#3affd8'], ogre: ['#5c8a4a'], nine: ['#fff'], naga: ['#1f8a7a'] };
const bossAlt = n => ['ogre', 'nine', 'naga'][(n - 1) % 3];
function spawn(type, x, z, lv, o = {}) {
  const d = MOB[type], tn = TINT[type], c = tn[(o.bio || 0) % tn.length], el = o.elite, m = buildMob(type, c, el), e = { type, d, x, z, hx: x, hz: z, a: rand(TAU), lv, m, sc: (d.sc || 1) * (el ? 1.5 : rand(.94, 1.08)), elite: el, boss: d.boss, t: rand(9), st: 'idle', s: rand(1, 3), cd: rand(.6, 1.6), mv: 0, wind: 0, act: 0, kx: 0, kz: 0, flash: 0, stun: 0, slow: 0, burn: 0, pop: 0, col: c, chunk: o.chunk, n: d.n };
  e.r = d.r * (el ? 1.4 : 1); e.h = d.h * (el ? 1.5 : 1); e.max = e.hp = mobHp(lv) * d.hp * (el ? 4 : 1); e.dmg = mobDmg(lv) * d.dmg * (el ? 1.35 : 1); if (o.angry) e.st = 'chase';
  scene.add(m.root); m.segs?.forEach(s => scene.add(s)); if (m.segs) e.trail = Array.from({ length: 200 }, (_, i) => ({ x: x, z: z - i * .1, y: 0 })); m.root.scale.setScalar(.01); g.ents.push(e); return e;
}
function removeEnt(e) { e.gone = 1; scene.remove(e.m.root); e.m.segs?.forEach(s => scene.remove(s)); e.m.m.dispose(); e.tel?.forEach(t => t.off()); }
const cleared = new Map();
function popChunk(c) {
  for (const q of c.poi) { const o = { ...q, y: Wd.height(q.x, q.z), open: P.opened.includes(q.id), chunk: c }; if (q.k !== 'stele') { o.m = buildPoi(q.k); o.m.position.y = o.y; o.m.rotation.y = q.k === 'chest' ? (hash(c.i, c.j, 61) - .5) : 0; scene.add(o.m); if (o.open && q.k === 'chest') { o.m.userData.lid.rotation.x = -1.9; } } g.pois.push(o); }
  c.spot = Math.hypot(c.x, c.z) > 17 && Wd.near(c.x, c.z).ad > 13 && (hash(c.i, c.j, 63) < .82 || c.poi.some(q => q.k === 'chest'));
}
// Quái chỉ xuất hiện khi người chơi tới gần (ngoài tầm nhìn) và biến mất khi đã đi xa
function population() {
  for (const e of g.ents) if (!e.boss && !e.dead && e.st === 'idle' && D2(e) > 36) removeEnt(e); g.ents = g.ents.filter(e => !e.gone); if (g.boss) return;
  for (const c of Wd.chunks.values()) { if (!c.spot || (cleared.get(c.key) || 0) > g.t) continue; const d = dist(c.x, c.z, p.x, p.z); if (d > 15 && d < 26 && g.ents.length < 22 && !g.ents.some(e => e.chunk?.key === c.key)) pack(c.x + rand(-4, 4), c.z + rand(-4, 4), c); }
}
function pack(x, z, c) {
  if (dist(x, z, p.x, p.z) < 12.5) return; const b = Wd.mainCell(x, z), lv = Wd.zoneLv(x, z), n = lv < 3 ? 2 + (Math.random() * 2 | 0) : 3 + (Math.random() * 3 | 0), ty = pick(b.b.m), el = lv > 1 && Math.random() < .16;
  for (let i = 0; i < n; i++) { const a = rand(TAU), r = rand(1, 3.4), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (Wd.lake(X, Z) > .1) continue; spawn(Math.random() < .75 ? ty : pick(b.b.m), X, Z, lv, { bio: b.id, chunk: c, elite: el && i === 0 }); }
}
Wd.hooks.on = c => { if (P && g.state !== 'boot') popChunk(c); };
Wd.hooks.off = c => { for (const e of g.ents) if (e.chunk === c && !e.boss && e.st === 'idle') removeEnt(e); for (const q of g.pois) if (q.chunk === c) { q.gone = 1; if (q.m) { scene.remove(q.m); q.m.traverse(o => o.geometry?.dispose()); } } g.ents = g.ents.filter(e => !e.gone); g.pois = g.pois.filter(q => !q.gone); };

// ---------- Sát thương ----------
export const nums = [];
const num = (x, y, z, s, c, sz = 1, e, d) => { const k = sz > 1.2 ? 'lc' : 'ln', l = e?.[k]; if (l && l.t < FX.numMerge && l.w + FX.numMerge * 2 > g.t) { l.d += d; l.s = fmt(Math.max(1, l.d)); l.t = Math.min(l.t, .1); return; } if (l) l.t = Math.max(l.t, FX.numLife * .72); if (nums.length > 40) nums.shift(); nums.push({ x, y, z, s, c, sz, d, t: 0, w: g.t, cr: k === 'lc', e, vx: e ? 0 : rand(-.4, .4) }); if (e) e[k] = nums.at(-1); };
export function hurt(e, m, o = {}) {
  if (e.dead || e.gone) return; const s = g.st, cr = !o.dot && Math.random() < s.crit; let d = s.atk * m * (p.form > 0 ? 2.2 : 1) * rand(.9, 1.1) * (cr ? s.cdmg : 1); if (e.lv > P.lv + 4) d *= Math.pow(.94, e.lv - P.lv - 4); if (e.type === 'golem') d *= .9; if (e.boss && P.eq.weapon?.god) d = Math.min(d, e.max * .04); e.hp -= d; e.flash = 1; if (e.st === 'idle') wake(e);
  if (!o.dot && !o.pet && P.eq.weapon?.god) addRage(.008); num(e.x, baseH(e.x, e.z) + e.h * .9 + .3, e.z, fmt(Math.max(1, d)), o.dot ? '#ff9a4a' : cr ? '#ffd23a' : o.chain ? '#8af0ff' : '#ffffff', cr ? 1.3 : o.dot ? .75 : 1, e, d);
  if (!o.dot) { const y = baseH(e.x, e.z) + e.h * .5; const q = Math.atan2(p.x - e.x, p.z - e.z), hx = e.x + Math.sin(q) * e.r * .75, hz = e.z + Math.cos(q) * e.r * .75; impact(hx, y, hz, cr ? 1.15 : .6, FX.gold, cr); burst(hx, y, hz, cr ? 9 : 4, FX.gold, cr ? 8 : 5, cr ? .13 : .1, .28, 3); sfx(cr ? 'crit' : 'hit'); if (cr) g.shake = Math.max(g.shake, .14); }
  if (s.leech && !o.dot) p.hp = Math.min(s.hp, p.hp + Math.min(d, e.max) * s.leech * (o.skill || o.chain ? .3 : 1));
  if (o.knock && !e.boss) { const a = Math.atan2(e.x - p.x, e.z - p.z), k = o.knock / (e.elite ? 2 : 1) / (e.type === 'golem' ? 1.6 : 1); e.kx = Math.sin(a) * k; e.kz = Math.cos(a) * k; } if (o.stun && !e.boss) { e.stun = Math.max(e.stun, o.stun); cancel(e); }
  if (o.proc) {
    if (Math.random() < s.burn) { e.burn = 3; e.burnM = m * .3; } if (Math.random() < s.frost) { e.slow = 2.5; burst(e.x, 1, e.z, 8, '#a8f0ff', 3, .2, .5, 2); }
    if (Math.random() < s.chain) { let q = e, hit = new Set([e]); sfx('zap'); for (let i = 0; i < 4; i++) { const n = g.ents.filter(k => !k.dead && !hit.has(k) && dist(k.x, k.z, q.x, q.z) < 6)[0]; if (!n) break; bolt(q, n); hit.add(n); hurt(n, m * .55, { chain: 1 }); q = n; } }
  }
  if (e.hp <= 0) kill(e);
}
function bolt(a, b) { const n = 12; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? .3 : 0; part(lerp(a.x, b.x, t) + rand(-j, j), baseH(a.x, a.z) + 1 + rand(-j, j), lerp(a.z, b.z, t) + rand(-j, j), 0, 0, 0, .34, .22, '#9af4ff', 3.4); } }
function wake(e) { for (const k of g.ents) if (k === e || (k.st === 'idle' && dist(k.x, k.z, e.x, e.z) < 7)) { k.st = 'chase'; k.cd = rand(.3, 1); } }
function cancel(e) { e.tel?.forEach(t => t.off()); e.tel = null; if (e.st === 'wind' || e.st === 'act') e.st = 'chase'; e.wind = e.act = 0; e.cd = Math.max(e.cd, .7); }
function kill(e) {
  e.dead = .001; cancel(e); P.kills++; if (P.eq.weapon?.god) addRage(e.boss ? .5 : e.elite ? .15 : .045); quest('kill'); if (e.elite) quest('elite'); const d = e.d, y = baseH(e.x, e.z), df = clamp(1 + (e.lv - P.lv) * .08, .1, 1.6); addXp(mobXp(e.lv) * d.xp * (e.elite ? 4 : 1) * df);
  burst(e.x, y + e.h * .4, e.z, e.boss ? 70 : 12, e.col, e.boss ? 13 : 5, e.boss ? .4 : .2, e.boss ? 1.3 : .55, 2.4, -5); decal(3, e.x, e.z, e.r * (e.boss ? 5 : 2), e.col, .35);
  const go = mobGold(e.lv) * d.xp * (e.elite ? 4 : 1); drop('gold', e.x, e.z, go, e.boss ? 24 : e.elite ? 8 : 2 + (Math.random() * 2 | 0)); if (Math.random() < .1 || e.elite) drop('heart', e.x, e.z, .2);
  if (e.elite) { drop('gem', e.x, e.z, 1, 2); drop('item', e.x, e.z, It.makeItem(e.lv + 1, Math.max(1, It.rollTier(.12)))); } else if (!e.boss && Math.random() < .13) drop('item', e.x, e.z, It.makeItem(e.lv, It.rollTier()));
  if (e.boss) {
    g.boss = null; g.shake = 1; g.slow = 1.1; sfx('roar'); for (const k of g.ents) if (k !== e && k.sum) { k.hp = 0; kill(k); } g.proj = g.proj.filter(q => !q.foe); const first = e.altar === P.altar; if (first) { P.altar++; P.seal++; quest('boss'); UI.toast('Nhận 1 Ấn Thần, mở mục Thần khí để dùng', '#ffc93a'); } pillar(e.x, e.z, 4, 14, '#ffd060', 1.6); post.flash = FX.flashMax; post.fc.set('#ffe0a0'); post.ab = .4; const l = e.lv + 2;
    drop('gem', e.x, e.z, first ? 9 + Math.floor(Math.sqrt(e.lv) * 2) : 4, 8); drop('item', e.x, e.z, It.makeItem(l, Math.max(first ? 3 : 2, It.rollTier(.25)), e.altar === 1 && first ? 'weapon' : undefined)); for (let i = 0; i < (first ? 3 : 1); i++) drop('item', e.x, e.z, It.makeItem(l, Math.max(1, It.rollTier(.18)))); const a = Wd.altar(e.altar); P.wp = [a.x, a.z + 3]; p.hp = g.st.hp; UI.banner(first ? 'Đền Đã Khai Thông' : 'Đại Thắng', `${e.n} cấp ${e.lv} bị hạ`); setTimeout(save, 400);
  }
  if (e.chunk && !g.ents.some(k => k !== e && !k.dead && k.chunk === e.chunk)) cleared.set(e.chunk.key, g.t + 75);
}
export function addXp(v) { P.xp += v; let up = 0; while (P.xp >= xpNeed(P.lv)) { P.xp -= xpNeed(P.lv); P.lv++; P.pts += 3; up++; if (up > 5000) break; } if (up) { calc(); p.hp = g.st.hp; sfx('up'); decal(2, p.x, p.z, 4, '#ffd23a', 1.3, { follow: p }); pillar(p.x, p.z, 1.2, 6, '#ffd860', .8, 0, p); post.fc.set('#ffd880'); post.flash = Math.max(post.flash, .08); for (let i = 0; i < 24; i++) { const a = rand(TAU), r = rand(.6, 1.4); part(p.x + Math.cos(a) * r, baseH(p.x, p.z) + rand(.5), p.z + Math.sin(a) * r, 0, rand(2, 6), 0, .28, rand(.6, 1.4), '#ffd860', 3); } UI.levelUp(P.lv); const s = SK.findIndex(s => s.lv === P.lv); if (s > 0) UI.toast(`Mở khóa kỹ năng: ${SK[s].n}`, '#ffd884'); } }
export function hitPlayer(d, lv, fx = 0, fz = 0) {
  if (p.inv > 0 || p.form > 0 || p.dead || g.state !== 'play') return false; const red = .75 * g.st.def / (g.st.def + defK(lv)); d = Math.max(1, d * (1 - red) * rand(.9, 1.1)); p.hp -= d; p.inv = .3; p.regen = 4; post.hurt = Math.min(1, .5 + d / g.st.hp * 2); g.shake = Math.max(g.shake, .3); sfx('hurt'); num(p.x, baseH(p.x, p.z) + 2.4, p.z, '-' + fmt(d), '#ff5a4a', 1.15); p.kx = fx * 5; p.kz = fz * 5; g.hero.flash = 1;
  if (p.hp <= 0 && P.eq.weapon?.god) { enterForm(true); return true; } if (p.hp <= 0) { p.hp = 0; p.dead = true; g.state = 'dead'; sfx('die'); g.slow = .8; setTimeout(() => UI.death(), 1300); } return true;
}
export function revive() {
  p.dead = false; p.form = 0; p.hp = g.st.hp; if (g.boss) { removeEnt(g.boss); g.ents = g.ents.filter(e => !e.gone && !e.sum); g.boss = null; } g.proj.length = 0; for (const e of [...g.ents]) if (e.sum) removeEnt(e); g.ents = g.ents.filter(e => !e.gone); teleport(P.wp[0], P.wp[1]); p.inv = 2.5; g.hero.root.rotation.x = 0; g.state = 'play'; save();
}
export function teleport(x, z) { for (const e of g.ents) removeEnt(e); g.ents.length = 0; g.boss = null; g.proj.length = 0; for (const d of g.drops) dropOff(d); g.drops.length = 0; p.x = x; p.z = z; Wd.clearWorld(); doRebase(); Wd.streamWorld(x, z, true); g.snap = 1; decal(2, x, z, 5, '#8affe0', 1); }
function doRebase() { const d = Wd.rebase(p.x, p.z); if (d) { shiftFx(d[0], d[1]); camP.x -= d[0]; camP.z -= d[1]; } }

// ---------- Vật rơi ----------
let coinM, gemM, heartM, bladeMesh, orbM; const itemMs = [], dragons = [], dm = new T.Object3D();
function drop(k, x, z, v, n = 1) { for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(1.5, 4.5), d = { k, x, z, y: .8, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: rand(4, 7), v: k === 'gold' ? v / n : k === 'gem' ? v / n : v, t: 0, r: rand(TAU) }; if (k === 'item') { d.m = itemMesh(v.t); d.vx *= .7; d.vz *= .7; } g.drops.push(d); } }
const beamG = new T.CylinderGeometry(.09, .2, 1, 8, 1, true); beamG.translate(0, .5, 0);
function itemMesh(t) { const o = new T.Group(), c = lin(It.tierCol(t)), m = new T.Mesh(G.oct(), new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.8) })); m.scale.set(.24, .34, .24); m.position.y = .5; o.add(m); const b = new T.Mesh(beamG, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: c } }, vertexShader: 'varying float h;void main(){h=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 c;void main(){gl_FragColor=vec4(c*2.*pow(1.-h,1.6),1.);}' })); b.scale.set(1 + t * .14, 1.5 + t * 1.3, 1 + t * .14); o.add(b); scene.add(o); return o; }
function dropOff(d) { d.gone = 1; if (d.m) { scene.remove(d.m); d.m.children.forEach(c => c.material.dispose()); } }
export const BAG = 48;
export function gainItem(it) {
  if (P.eq[it.slot]?.god) { const v = It.sellVal(it) * 2; P.gold += v; num(p.x, baseH(p.x, p.z) + 2.6, p.z, '+' + fmt(v) + ' vàng', '#ffd23a', .8); sfx('coin'); return; }
  if (P.bag.length >= BAG) { const w = P.bag.reduce((a, b) => It.score(a) < It.score(b) ? a : b), q = It.score(w) < It.score(it) ? w : it; if (q === w) P.bag.splice(P.bag.indexOf(w), 1); P.gold += It.sellVal(q); UI.toast(`Túi đầy, tự bán ${q.n}`); if (q === it) return; }
  P.bag.push(it); const up = It.score(it) > It.score(P.eq[it.slot]); UI.loot(it, up); sfx('loot');
}
function updDrops(dt) {
  let nc = 0, ng = 0, nh = 0;
  for (const d of g.drops) {
    d.t += dt; const b = Math.max(baseH(d.x, d.z), baseH(d.x, d.z)); if (d.vy !== null) { d.vy -= 18 * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.z += d.vz * dt; if (d.y < .15) { d.y = .15; if (d.vy < -3) { d.vy *= -.4; d.vx *= .5; d.vz *= .5; } else d.vy = null; } }
    const D = dist(d.x, d.z, p.x, p.z); if (d.t > .55 && !p.dead && D < (d.t > 1.6 ? 13 : 5)) { const q = Math.min(1, dt * (6 + d.t * 3)); d.x = lerp(d.x, p.x, q); d.z = lerp(d.z, p.z, q); d.y = lerp(d.y, .9, q); d.vy = null; if (D < .8) { dropOff(d); if (d.k === 'gold') { P.gold += d.v * g.st.gold; sfx('coin'); } else if (d.k === 'gem') { P.gem += d.v; sfx('gem'); } else if (d.k === 'heart') { const h = g.st.hp * d.v; p.hp = Math.min(g.st.hp, p.hp + h); num(p.x, 2.4, p.z, '+' + fmt(h), '#6aff9a'); sfx('gem'); } else gainItem(d.v); burst(p.x, 1.2, p.z, 3, d.k === 'gem' ? '#5af0e0' : '#ffd23a', 2, .2, .3); continue; } }
    if (d.t > 60) { if (d.k === 'item') gainItem(d.v); dropOff(d); continue; }
    const X = d.x - O.x, Z = d.z - O.z; if (d.m) { d.m.position.set(X, b + d.y - .15, Z); d.m.children[0].rotation.y = d.t * 2.5; continue; }
    dm.position.set(X, b + d.y + .18, Z); dm.rotation.set(d.k === 'gold' ? Math.PI / 2 : 0, 0, 0); if (d.k === 'gold') dm.rotation.set(Math.PI / 2, 0, d.t * 5 + d.r); else dm.rotation.y = d.t * 3; dm.scale.setScalar(1); dm.updateMatrix(); if (d.k === 'gold' && nc < 90) coinM.setMatrixAt(nc++, dm.matrix); else if (d.k === 'gem' && ng < 40) gemM.setMatrixAt(ng++, dm.matrix); else if (d.k === 'heart' && nh < 20) heartM.setMatrixAt(nh++, dm.matrix);
  }
  g.drops = g.drops.filter(d => !d.gone); coinM.count = nc; gemM.count = ng; heartM.count = nh; coinM.instanceMatrix.needsUpdate = gemM.instanceMatrix.needsUpdate = heartM.instanceMatrix.needsUpdate = true;
}

// ---------- Người chơi ----------
function target(r) { let b, bd = r; for (const e of g.ents) { if (e.dead) continue; const d = dist(e.x, e.z, p.x, p.z) - e.r; if (d < bd) { bd = d; b = e; } } return b; }
function attack() {
  const w = g.st.w, t = target(w.r + (g.input.atk ? 1.6 : .3)); if (!t && !g.input.atk) return; if (t) p.a = Math.atan2(t.x - p.x, t.z - p.z); p.atkT = 0; p.atkD = 1 / (w.rate * g.st.aspd); p.hitDone = false; p.combo = (p.combo + 1) % 3;
}
function strike() {
  const w = g.st.w, k = P.eq.weapon?.kind || 'kiem', tr = P.eq.weapon?.t || 0, c = trailCol, gk = P.eq.weapon?.god, y = baseH(p.x, p.z) + 1.05, fin = p.combo === 2, m = w.m * (fin ? 1.45 : 1); if (gk && (fin || p.form > 0)) godFx(gk, c, w.m * (1.5 + .12 * (tr - 6)) * (p.form > 0 && !fin ? .7 : 1));
  if (k === 'no') { sfx('bolt'); const n = Math.min(7, 1 + (tr >> 1) + (fin ? 2 : 0)); for (let i = 0; i < n; i++) { const a = p.a + (i - (n - 1) / 2) * .13; g.proj.push({ x: p.x + Math.sin(p.a) * .7, z: p.z + Math.cos(p.a) * .7, y: 1.1, a, v: 24, r: .3, t: .55, m: w.m * (i === (n - 1) >> 1 ? 1 : .6), c, len: 3 }); } return; }
  sfx(k === 'kiem' ? 'swing' : 'swing_' + k); if (gk) for (let i = 0; i < 3; i++) { const a = p.a + rand(-w.arc, w.arc); part(p.x + Math.sin(a) * w.r * .8, y + rand(-.3, .4), p.z + Math.cos(a) * w.r * .8, Math.sin(a) * 3, rand(1, 3), Math.cos(a) * 3, .22, .45, c, 3); } if (k === 'giao') { slash(p.x + Math.sin(p.a) * .6, y, p.z + Math.cos(p.a) * .6, p.a, w.r * 1.02, .32, c, 1, .2); for (let i = 0; i < 7; i++) part(p.x + Math.sin(p.a) * (1 + i * .5), y, p.z + Math.cos(p.a) * (1 + i * .5), Math.sin(p.a) * 6, 0, Math.cos(p.a) * 6, .3, .2, c, 3); if (fin) slash(p.x, y, p.z, p.a, w.r * .9, 1.5, c, -1, .25); }
  else slash(p.x, y - .1, p.z, p.a, w.r * (fin ? 1.12 : 1), w.arc * (fin ? 1.15 : 1), c, p.combo ? 1 : -1, FX.slashDur * (fin ? 1.12 : 1), fin ? .14 : p.combo ? .08 : -.08);
  let n = 0; for (const e of g.ents) { if (e.dead) continue; const d = dist(e.x, e.z, p.x, p.z); if (d < w.r + e.r && (d < e.r + .8 || Math.abs(angDiff(p.a, Math.atan2(e.x - p.x, e.z - p.z))) < (fin && k === 'giao' ? 1.4 : w.arc) + e.r / Math.max(1, d) * .6)) { hurt(e, m, { knock: k === 'riu' ? 9 : fin ? 7 : 3.5, proc: 1 }); n++; } }
  if (n && k === 'riu') { g.shake = Math.max(g.shake, .22); }
}
function updPlayer(dt) {
  const s = g.st; for (let i = 0; i < 4; i++) p.cd[i] = Math.max(0, p.cd[i] - dt); p.inv = Math.max(0, p.inv - dt); p.regen -= dt; if (!p.dead) p.hp = Math.min(s.hp, p.hp + s.hp * dt * (p.regen < 0 && !g.boss ? .06 : .004));
  let mx = g.input.x, mz = g.input.z; if (g.auto && Math.hypot(mx, mz) < .15) [mx, mz] = autopilot(dt); if (g.state !== 'play' || p.dead) mx = mz = 0; g.mx = mx; g.mz = mz; const m = Math.min(1, Math.hypot(mx, mz)); let vx = 0, vz = 0;
  if (p.roll >= 0) { p.roll += dt / .42; vx = Math.sin(p.a) * 13; vz = Math.cos(p.a) * 13; if (p.roll >= 1) p.roll = -1; } else if (m > .12) { const a = Math.atan2(mx, mz), sl = p.atkT >= 0 ? (s.w === It.KINDS.no ? .7 : .55) : p.cast >= 0 ? .4 : 1; if (p.atkT < 0) p.a += angDiff(p.a, a) * Math.min(1, dt * 16); vx = Math.sin(a) * m * s.mv * sl; vz = Math.cos(a) * m * s.mv * sl; }
  p.vx = vx; p.vz = vz; p.kx *= Math.exp(-dt * 8); p.kz *= Math.exp(-dt * 8); p.hitWall = Wd.moveBody(p, (vx + p.kx) * dt, (vz + p.kz) * dt, .4); p.spd = lerp(p.spd, p.roll >= 0 ? 0 : Math.hypot(vx, vz) / s.mv, Math.min(1, dt * 12));
  if (p.roll < 0 && p.spd > .4) { p.stp = (p.stp || 0) + dt * 11.5 * p.spd; if (p.stp > Math.PI) { p.stp -= Math.PI; sfx('step'); if (P.eq.boots?.god) decal(3, p.x, p.z, .7, It.colOf(P.eq.boots), .4); } } if (p.roll >= 0 && (p.gh = (p.gh || 0) - dt) <= 0) { p.gh = .1; dropGhost(); }
  if (p.spd > .5 && Math.random() < dt * 9) part(p.x, baseH(p.x, p.z) + .1, p.z, rand(-.5, .5), .6, rand(-.5, .5), .45, .5, '#e8d8b0', .25);
  if (p.atkT >= 0) { p.atkT += dt / p.atkD; if (!p.hitDone && p.atkT > .36) { p.hitDone = true; strike(); } if (p.atkT >= 1) p.atkT = -1; } if (p.cast >= 0) { p.cast += dt / .4; if (p.cast >= 1) p.cast = -1; }
  if (g.state === 'play' && !p.dead && p.atkT < 0 && p.roll < 0 && p.cast < 0 && (g.input.atk || P.opt.autoAtk || g.auto)) attack();
  updForm(dt); updPet(dt);
  // linh kiếm
  let n = 0; if (p.bladeT > 0) { p.bladeT -= dt; n = p.blades; const rr = 2.7; for (let i = 0; i < n; i++) { const a = g.t * 4.2 + i * TAU / n, x = p.x + Math.cos(a) * rr, z = p.z + Math.sin(a) * rr; dm.position.set(x - O.x, baseH(x, z) + 1, z - O.z); dm.rotation.set(Math.PI / 2, 0, a + Math.PI, 'YXZ'); dm.rotation.set(Math.PI / 2, -a, 0, 'YXZ'); dm.scale.setScalar(Math.min(1, p.bladeT * 2)); dm.updateMatrix(); bladeMesh.setMatrixAt(i, dm.matrix); if (Math.random() < .35) part(x, baseH(x, z) + 1, z, 0, 0, 0, .16, .18, FX.gold, 1.6); for (const e of g.ents) if (!e.dead && (e.bl || 0) < g.t && dist(e.x, e.z, x, z) < e.r + .75) { e.bl = g.t + .3; hurt(e, p.bladeM, { knock: 1.5, skill: 1 }); } } bladeMesh.instanceMatrix.needsUpdate = true; } bladeMesh.count = n;
}
function updDragons(dt) {
  for (const d of dragons) { d.t += dt; const v = 15; d.x += Math.sin(d.a) * v * dt; d.z += Math.cos(d.a) * v * dt; const off = Math.sin(d.t * 9) * 1.1, x = d.x + Math.cos(d.a) * off, z = d.z - Math.sin(d.a) * off, y = baseH(x, z) + 1.3 + Math.sin(d.t * 6) * .3; d.tr.unshift([x, y, z]); if (d.tr.length > 90) d.tr.pop(); d.h.position.set(x - O.x, y, z - O.z); d.h.rotation.y = d.a + Math.cos(d.t * 9) * .6;
    d.h.scale.setScalar(1.15); d.b.pose(d.tr, Math.min(7.5, d.t * v)); d.b.visible = d.t > .06; for (let i = 0; i < 3; i++) part(x + rand(-.4, .4), y + rand(-.3, .3), z + rand(-.4, .4), rand(-1, 1), rand(2), rand(-1, 1), .7, .5, pick(d.c), 2);
    for (const e of g.ents) if (!e.dead && (d.hits.get(e) || 0) < d.t && dist(e.x, e.z, x, z) < e.r + 1.2) { d.hits.set(e, d.t + .22); hurt(e, d.m, { knock: 4, skill: 1 }); e.burn = 3; e.burnM = .25 * d.m; } if (d.t > 1.5) { d.gone = 1; scene.remove(d.h); d.h.geometry.dispose(); d.h.material.dispose(); scene.remove(d.b); d.b.geometry.dispose(); d.b.material.dispose(); burst(x, y, z, 26, '#ffb030', 8, .4, .7, 3); lotus(x, z, 2.2, '#ffb040', .55); } }
  for (let i = dragons.length; i--;) if (dragons[i].gone) dragons.splice(i, 1);
}

// ---------- Thần khí: đòn riêng, Hóa Thần, linh thú ----------
const birds = [], FORM = 10; const addRage = v => { if (p.form > 0) return; const o = p.rage; p.rage = Math.min(1, p.rage + v * (P.eq.ring?.god ? 1.5 : 1)); if (o < 1 && p.rage >= 1) { UI.toast('Hóa Thần đã sẵn sàng', '#ffc93a'); sfx('gem'); } };
const area = (x, z, r, m, o) => { let n = 0; for (const e of g.ents) if (!e.dead && dist(e.x, e.z, x, z) < r + e.r) { hurt(e, m, { knock: 5, skill: 1, ...o }); if (o?.burn) { e.burn = 3; e.burnM = m * .2; } if (o?.slow) e.slow = 2.5; n++; } return n; };
function godFx(k, c, m) {
  const sx = Math.sin(p.a), cz = Math.cos(p.a), y = baseH(p.x, p.z) + 1; g.shake = Math.max(g.shake, .2);
  if (k === 'thuanthien') { sfx('wave'); for (const d of p.form > 0 ? [-.4, 0, .4] : [0]) { const a = p.a + d; g.proj.push({ x: p.x, z: p.z, y: 1, a, v: 19, r: 1.7, t: .62, m, c, hs: new Set() }); slash(p.x, y, p.z, a, 2.6, 1.05, c, 1, .62, 0, { wave: 1, vx: Math.sin(a) * 19, vz: Math.cos(a) * 19, grow: .5 }); slash(p.x, y + .15, p.z, a, 1.7, .8, '#ff9a20', 1, .5, 0, { wave: 1, vx: Math.sin(a) * 19, vz: Math.cos(a) * 19, grow: .5 }); } }
  if (k === 'auco') { sfx('phoenix'); const h = phoenix(c); scene.add(h); birds.push({ x: p.x, z: p.z, a: p.a, t: 0, h, m, c, hs: new Map() }); const v = g.st.hp * .04; p.hp = Math.min(g.st.hp, p.hp + v); }
  if (k === 'thachsanh') { sfx('rock'); for (let i = 1; i < 6; i++) { const x = p.x + sx * (1 + i * 1.5), z = p.z + cz * (1 + i * 1.5); for (let q = 0; q < 4; q++) spike(x + rand(-.7, .7), z + rand(-.7, .7), rand(1.1, 1.9) + i * .15, rand(.25, .45), pick(['#a8764a', '#d89a5a', c]), .9, i * .06); after(i * .06, () => { area(x, z, 1.6, m, { stun: .8 }); burst(x, y - .6, z, 9, '#e0a060', 6, .35, .5, 1.4); decal(3, x, z, 1.8, c, .4); }); } }
  if (k === 'loicong') { let n = p.form > 0 ? 7 : 4; const ts = g.ents.filter(e => !e.dead && D2(e) < 9).sort((a, b) => D2(a) - D2(b)); for (let i = 0; i < n; i++) { const e = ts[i % Math.max(1, ts.length)], x = e ? e.x + (i < ts.length ? 0 : rand(-1, 1)) : p.x + sx * 3 + rand(-3, 3), z = e ? e.z + (i < ts.length ? 0 : rand(-1, 1)) : p.z + cz * 3 + rand(-3, 3); if (!e && i > 1) break; after(i * .07, () => strikeAt(x, z, c, m * .8)); } }
  if (k === 'phudong') { sfx('fire'); for (let i = 1; i < 4; i++) { const x = p.x + sx * i * 2.5, z = p.z + cz * i * 2.5; after(i * .09, () => { pillar(x, z, 1.35, 4.6, '#ff6a20', .85, 1); pillar(x, z, .8, 5.4, '#ffd060', .7, 1); decal(3, x, z, 2.2, c, .5); burst(x, y - .4, z, 14, '#ff8a20', 6, .4, .7, 3, 3); area(x, z, 2, m, { burn: 1 }); }); } }
  if (k === 'thuytinh') { sfx('ice'); decal(3, p.x, p.z, 5, c, .5); for (let q = 0; q < 3; q++) { const R = 1.7 + q * 1.35, n = 7 + q * 4; for (let i = 0; i < n; i++) { const a = i * TAU / n + q; spike(p.x + Math.sin(a) * R, p.z + Math.cos(a) * R, rand(1, 1.8), .24, pick(['#8ae8ff', '#d8faff', c]), .8, q * .08); } } burst(p.x, y, p.z, 24, '#c8f6ff', 9, .25, .6, 3, 0); area(p.x, p.z, 4.7, m, { slow: 1 }); }
  if (k === 'kimquy') { sfx('blade'); for (let i = 0; i < 10; i++) g.proj.push({ x: p.x, z: p.z, y: 1.2, a: p.a + (i - 4.5) * .3, v: 17, r: .3, t: 1.1, m: m * .42, c, len: 3.4, home: 9 }); }
  if (k === 'longquan') { sfx('roar2'); for (const d of p.form > 0 ? [-.35, .35] : [0]) { const o = { x: p.x, z: p.z, a: p.a + d, t: 0, m: m * .7, hits: new Map(), tr: [], h: dragonHead(c), b: dragonBody(c), c: [c, '#e8ffb0'] }; dragons.push(o); scene.add(o.h, o.b); } }
}
function strikeAt(x, z, c, m) { zap(x, z, c); zap(x, z, '#ffffff', 15, 2, .2); decal(3, x, z, 2.2, c, .4); burst(x, baseH(x, z) + .3, z, 14, c, 8, .25, .45, 3.5); pillar(x, z, .7, 3, c, .4); sfx('thunder'); area(x, z, 1.9, m, { stun: .5 }); }
export function enterForm(auto) {
  if (g.state !== 'play' || p.dead || p.form > 0 || !P.eq.weapon?.god) return false; if (!auto && p.rage < 1) { UI.toast('Linh khí chưa đầy, hãy hạ thêm quái', '#d3b79a'); sfx('no'); return false; }
  const c = It.colOf(P.eq.weapon); p.form = p.formMax = FORM + (P.eq.charm?.god ? 5 : 0) + (g.st.wear >= 6 ? 5 : 0); p.rage = 0; p.hp = g.st.hp; p.cast = 0; p.sk = 2; p.atkT = -1; p.inv = .5; g.zoomT = .8; g.slow = .45; g.shake = .5; sfx('form'); post.fc.set(c); post.flash = FX.flashMax; post.ab = .4;
  pillar(p.x, p.z, 1, 9, c, .7, 0, p); decal(2, p.x, p.z, 6, c, 1, { bright: .6 }); decal(3, p.x, p.z, 8, c, .5); burst(p.x, 1.2, p.z, 34, c, 12, .15, .7, 2.4, 0); for (let i = 0; i < 5; i++) after(i * .09, () => { const a = i * TAU / 5; zap(p.x + Math.sin(a) * 4, p.z + Math.cos(a) * 4, c); }); area(p.x, p.z, 7, 3, { knock: 12, stun: 1.2 }); g.proj = g.proj.filter(q => !q.foe); UI.banner(auto ? 'Thần Khí Hộ Thể' : 'Hóa Thần', `Bất khả xâm phạm trong ${p.formMax} giây`); return true;
}
let fDec = null; function updForm(dt) {
  const c = trailCol; if (p.form > 0) {
    p.form -= dt; if (p.dead) p.form = 0; if (!fDec) fDec = decal(2, p.x, p.z, 2.6, c, .9, { follow: p, hold: 1, bright: .38 }); if (fDec.d) { fDec.d.t = .28; } if (Math.random() < dt * 18) { const a = rand(TAU), q = rand(.6, 1.1); part(p.x + Math.cos(a) * q, baseH(p.x, p.z) + rand(1), p.z + Math.sin(a) * q, 0, rand(1.5, 3), 0, .12, .6, c, 2.4); }
    p.fzT = (p.fzT || 0) - dt; if (p.fzT < 0) { p.fzT = 1.1; const t = target(9); if (t) strikeAt(t.x, t.z, c, 1.2); } post.fc.set(c); post.god = lerp(post.god, .1, dt * 4); if (p.form <= 0) { p.form = 0; UI.toast('Hết Hóa Thần', '#d3b79a'); }
  } else { post.god = lerp(post.god, 0, Math.min(1, dt * 4)); if (fDec) { fDec.off(); fDec = null; } }
  for (const d of birds) { d.t += dt; d.x += Math.sin(d.a) * 15 * dt; d.z += Math.cos(d.a) * 15 * dt; const y = baseH(d.x, d.z) + 1.5; d.h.position.set(d.x - O.x, y, d.z - O.z); d.h.rotation.y = d.a; const f = Math.sin(d.t * 13) * .6; d.h.wings[0].rotation.z = f; d.h.wings[1].rotation.z = -f; for (let i = 0; i < 3; i++) part(d.x + rand(-1.2, 1.2), y + rand(-.3, .3), d.z + rand(-1.2, 1.2), 0, -.6, 0, .42, .7, pick([d.c, '#ffb040']), 2); for (const e of g.ents) if (!e.dead && (d.hs.get(e) || 0) < d.t && dist(e.x, e.z, d.x, d.z) < e.r + 1.7) { d.hs.set(e, d.t + .25); hurt(e, d.m * .8, { knock: 4, skill: 1 }); } if (d.t > 1.3) { d.gone = 1; scene.remove(d.h); d.h.traverse(o => o.geometry?.dispose()); d.h.m.dispose(); burst(d.x, y, d.z, 30, d.c, 8, .4, .8, 3, 0); } } for (let i = birds.length; i--;) if (birds[i].gone) birds.splice(i, 1);
}
let pet = null; const PR = [1.55, 1.7, 1.85, 2, 2.15];
function updPet(dt) {
  const st = P.petv[P.pet] || 0; if (pet && (pet.k !== P.pet || pet.st !== st)) { scene.remove(pet.root); freeBeast(pet); const q = pet; pet = null; if (P.pet === q.k) { pillar(q.x, q.z, 1.1, 7, petCol(q.k, st), .9, 0); burst(q.x, baseH(q.x, q.z) + 1, q.z, 34, petCol(q.k, st), 7, .15, .9, 2.4, 0); } }
  if (!P.pet) return; if (!pet) { pet = buildBeast(P.pet, st); scene.add(pet.root); pet.x = p.x - 1.2; pet.z = p.z - .8; pet.cd = 1; pet.sk = 4; pet.mv = 0; pet.a = p.a; pet.kick = 0; }
  const l = P.pets[P.pet], R = PR[st], a0 = p.a + 2.4, tx = p.x + Math.sin(a0) * R, tz = p.z + Math.cos(a0) * R, D = dist(tx, tz, pet.x, pet.z), k = D > 15 ? 1 : Math.min(1, dt * 4.5), ox = pet.x, oz = pet.z; pet.x = lerp(pet.x, tx, k); pet.z = lerp(pet.z, tz, k); const v = dist(ox, oz, pet.x, pet.z) / Math.max(dt, .001), t = target(9.5), a = v > 2.5 ? Math.atan2(pet.x - ox, pet.z - oz) : t ? Math.atan2(t.x - pet.x, t.z - pet.z) : p.a; pet.a += angDiff(pet.a, a) * Math.min(1, dt * 8); pet.kick = Math.max(0, pet.kick - dt * 3.2); pet.mv = lerp(pet.mv, Math.min(1, v / 5), Math.min(1, dt * 8));
  const c = petCol(P.pet, st), y = baseH(pet.x, pet.z) + (pet.fly ? 1.55 + st * .09 + Math.sin(g.t * 2.1) * .12 : 0), sc = 1.2 * SZ[st]; pet.root.position.set(pet.x - O.x, y, pet.z - O.z); pet.root.scale.setScalar(sc); pet.root.rotation.set(0, pet.a, pet.fly ? clamp(angDiff(pet.a, a), -.4, .4) * -.6 : 0, 'YXZ'); animBeast(pet, { t: g.t, mv: pet.mv, kick: Math.sin(pet.kick * Math.PI) }, dt);
  if (Math.random() < dt * (5 + st * 5)) part(pet.x + rand(-.4, .4) * sc * .6, y + rand(.1, .7) * sc * (pet.fly ? .4 : 1), pet.z + rand(-.4, .4) * sc * .6, 0, st > 2 ? .7 : .25, 0, .1 + st * .015, .8, c, 2.2);
  if (P.pet === 'quy' && !p.dead) p.hp = Math.min(g.st.hp, p.hp + g.st.hp * .01 * (1 + .25 * st) * dt); pet.cd -= dt; pet.sk -= dt; if (!t || g.state !== 'play' || p.dead) return; const m = .3 * (1 + .1 * l) * (1 + .5 * st), fire = P.pet === 'rong';
  if (pet.cd <= 0) { pet.cd = 1.3; pet.kick = 1; sfx('pet'); const n = (fire ? 3 : 2) + (st >> 1); for (let i = 0; i < n; i++) g.proj.push({ x: pet.x, z: pet.z, y: 1.6, a: pet.a + (i - (n - 1) / 2) * .4, v: 15, r: .26 + st * .03, t: 1.2, m, c, home: 8, pet: 1, burn: fire }); }
  // từ Thần Thú trở lên: thần kỹ quanh mục tiêu
  if (st > 1 && pet.sk <= 0) { pet.sk = 9 - st; pet.kick = 1; const r = 2.6 + st * .35, x = t.x, z = t.z; sigil(fire ? 1 : P.pet === 'quy' ? 2 : 0, x, z, r, c, '#fff4d0', .8, { bright: .55 }); pillar(x, z, r * .4, 3.2, c, .6, fire || P.pet === 'nghe' ? 1 : 0); burst(x, baseH(x, z) + .4, z, 16, c, 7, .16, .55, 1.8, -3); sfx(fire ? 'fire' : P.pet === 'nghe' ? 'drum' : 'up'); for (const e of [...g.ents]) if (!e.dead && dist(e.x, e.z, x, z) < r + e.r) { hurt(e, m * 2.5, { pet: 1, skill: 1, stun: P.pet === 'nghe' ? (e.boss ? .2 : 1.2) : 0 }); if (fire) { e.burn = 3; e.burnM = m * .5; } } if (P.pet === 'quy') { p.hp = Math.min(g.st.hp, p.hp + g.st.hp * .12); num(p.x, baseH(p.x, p.z) + 2.2, p.z, 'Hồi máu', '#7affc0', 1); } }
}
export const petCost = (k, l = P.pets[k]) => l ? Math.ceil(5 * Math.pow(l, 1.12)) : PETS[k].cost;
export function wearGod(k) { const it = P.gods[k], o = P.eq[it.slot]; if (o === it) return; if (o) { [it.p, o.p] = [Math.max(it.p, o.p), Math.min(it.p, o.p)]; if (!o.god) { P.gold += It.sellVal(o); } } P.eq[it.slot] = it; calc(); refreshHero(); }
export function unlockGod(k) { const c = It.sealCost(Object.keys(P.gods).length); if (P.gods[k] || P.seal < c) return false; P.seal -= c; P.gods[k] = It.makeGod(k); P.gods[k].lv = P.lv; wearGod(k); P.bag = P.bag.filter(i => { if (i.slot !== It.GODS[k].slot) return true; P.gold += It.sellVal(i); return false; }); p.hp = g.st.hp; save(); return true; }

// ---------- Quà mỗi ngày và thành tựu ----------
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
export const GIFT = [['v', 1], ['g', 10], ['v', 2], ['g', 20], ['v', 3], ['g', 35], ['s', 1]]; const giftGold = n => mobGold(P.lv) * 150 * n; export const giftTxt = ([k, n]) => k === 'v' ? fmt(giftGold(n)) + ' vàng' : k === 'g' ? n + ' ngọc' : n + ' Ấn Thần';
export const canGift = () => P.day !== today(); export function takeGift() { if (!canGift()) return; const q = GIFT[P.streak % 7]; if (q[0] === 'v') P.gold += giftGold(q[1]); if (q[0] === 'g') P.gem += q[1]; if (q[0] === 's') P.seal += q[1]; UI.toast('Nhận ' + giftTxt(q), '#ffd884'); P.day = today(); P.streak++; save(); }
export const ACH = { kills: { n: 'Hạ yêu quái', v: () => P.kills, at: i => Math.round(50 * Math.pow(i + 1, 1.7)), r: i => ['g', 6 + 3 * i] }, altar: { n: 'Khai thông đền', v: () => P.altar - 1, at: i => 3 * (i + 1), r: () => ['s', 1] }, lv: { n: 'Đạt cấp', v: () => P.lv, at: i => 10 * (i + 1), r: i => ['g', 10 + 5 * i] }, regions: { n: 'Khám phá vùng đất', v: () => P.regions.length, at: i => 4 * (i + 1), r: i => ['g', 8 + 3 * i] }, gods: { n: 'Sở hữu thần khí', v: () => Object.keys(P.gods).length, at: i => i + 1, r: i => ['g', 20 + 10 * i] } };
export const achDone = k => ACH[k].v() >= ACH[k].at(P.ach[k] || 0) && (k !== 'gods' || (P.ach[k] || 0) < 13); export function takeAch(k) { if (!achDone(k)) return; const i = P.ach[k] || 0, [t, n] = ACH[k].r(i); if (t === 'g') P.gem += n; else P.seal += n; P.ach[k] = i + 1; UI.toast(`Nhận ${n} ${t === 'g' ? 'ngọc' : 'Ấn Thần'}`, '#ffd884'); }

// ---------- AI quái ----------
const face = (e, a, k, dt) => { e.a += angDiff(e.a, a) * Math.min(1, dt * k); };
function shoot(e, a, v, o = {}) { g.proj.push({ foe: 1, x: e.x + Math.sin(a) * e.r, z: e.z + Math.cos(a) * e.r, y: 1.1, a, v, r: o.r || .34, t: o.t || 2.4, d: e.dmg * (o.m || .9), lv: e.lv, c: o.c || e.col, turn: o.turn || 0 }); }
function updMob(e, dt) {
  e.t += dt; e.pop = Math.min(1, e.pop + dt * 3); e.flash = Math.max(0, e.flash - dt * 7); const o = e.m.root;
  if (e.dead) { e.dead += dt; const k = Math.max(0, 1 - e.dead / (e.boss ? .9 : .32)); place(e, k); if (!k) removeEnt(e); return; }
  const dx = p.x - e.x, dz = p.z - e.z, D = Math.hypot(dx, dz), to = Math.atan2(dx, dz), pl = !p.dead && g.state === 'play'; let v = 0, va = e.a; const slow = e.slow > 0 ? .45 : 1; e.slow -= dt;
  if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) - dt; if (Math.random() < dt * 14) part(e.x + rand(-.3, .3), baseH(e.x, e.z) + rand(.4, e.h), e.z + rand(-.3, .3), 0, 2, 0, .45, .4, '#ff7a1a', 2.5); if (e.bt <= 0) { e.bt = .5; hurt(e, e.burnM, { dot: 1 }); if (e.dead) return; } }
  if (e.stun > 0) { e.stun -= dt; if (Math.random() < dt * 6) part(e.x + Math.cos(e.t * 8) * .5, baseH(e.x, e.z) + e.h + .3, e.z + Math.sin(e.t * 8) * .5, 0, 0, 0, .3, .4, '#ffe86a', 2.5); }
  else if (e.boss) [v, va] = bossAI(e, dt, D, to, pl);
  else if (e.st === 'idle') { e.s -= dt; if (e.s < 0) { e.s = rand(1.5, 4); e.wa = Math.random() < .5 ? null : Math.atan2(e.hx + rand(-3, 3) - e.x, e.hz + rand(-3, 3) - e.z); } if (e.wa != null) { v = e.d.sp * .25; va = e.wa; } if (pl && D < 9) wake(e); }
  else if (e.st === 'chase') {
    e.cd -= dt; if (!pl || D > 26) { e.st = 'idle'; e.hx = e.x; e.hz = e.z; } va = to; const y = e.type, rg = { fox: 4.2, stump: 2.3, golem: 2.6, crab: 7, wisp: 8.5 }[y] + e.r; v = e.d.sp; if (y === 'wisp') { v = D < 5 ? -e.d.sp * .8 : D > 8 ? e.d.sp : 0; } else if (D < e.r + 1.1) v = 0;
    if (e.cd <= 0 && D < rg) { e.st = 'wind'; e.s = 0; e.aim = to; const W = { fox: .5, stump: .85, golem: .95, crab: .75, wisp: .55 }[y]; e.w = W; e.tel = []; const L = 5.2; if (y === 'stump' || y === 'golem') { e.sr = (y === 'golem' ? 2.9 : 2.5) * (e.elite ? 1.3 : 1); e.tx = e.x + Math.sin(to) * Math.min(D, 1.5); e.tz = e.z + Math.cos(to) * Math.min(D, 1.5); e.tel.push(decal(0, e.tx, e.tz, e.sr, FX.danger, W)); } if (y === 'crab') e.tel.push(decal(1, e.x + Math.sin(to) * L * .8, e.z + Math.cos(to) * L * .8, 1, FX.danger, W, { a: to, w: e.r + .2, l: L * .8 })); }
  } else if (e.st === 'wind') { e.s += dt * slow; e.wind = e.s / e.w; e.tel?.forEach(t => t.prog?.(e.wind)); va = e.aim; if (e.type === 'fox' || e.type === 'wisp') { e.aim = to; va = to; } if (e.s >= e.w) { e.st = 'act'; e.s = 0; e.act = 1; e.wind = 0; e.hit = 0; e.tel?.forEach(t => t.off()); e.tel = null; if (e.type === 'stump' || e.type === 'golem') slam(e, e.tx, e.tz, e.sr); if (e.type === 'wisp') { const n = e.elite ? 5 : 1; for (let i = 0; i < n; i++) shoot(e, e.aim + (i - (n - 1) / 2) * .26, 8.5); sfx('bolt'); } } }
  else if (e.st === 'act') { e.s += dt; const y = e.type; va = e.aim; if (y === 'fox') { v = 15; if (e.s > .32) fin(e); } else if (y === 'crab') { v = 13; if (e.s > .62) fin(e); if (Math.random() < .5) part(e.x, baseH(e.x, e.z) + .2, e.z, 0, 1, 0, .5, .4, '#e8d8b0', .4); } else if (e.s > .35) fin(e); if ((y === 'fox' || y === 'crab') && !e.hit && D < e.r + .75) { e.hit = 1; hitPlayer(e.dmg, e.lv, Math.sin(e.aim), Math.cos(e.aim)); } }
  for (const k of g.ents) if (k !== e && !k.dead && !e.boss) { const ax = e.x - k.x, az = e.z - k.z, m = (e.r + k.r) * .85, d = Math.hypot(ax, az); if (d < m && d > .01) { e.x += ax / d * (m - d) * .3; e.z += az / d * (m - d) * .3; } }
  e.kx *= Math.exp(-dt * 7); e.kz *= Math.exp(-dt * 7); face(e, va, e.boss ? 6 : 9, dt); v *= slow; const mvx = Math.sin(va) * v, mvz = Math.cos(va) * v; Wd.moveBody(e, (mvx + e.kx) * dt, (mvz + e.kz) * dt, e.r * .7); e.mv = lerp(e.mv, Math.min(1, Math.abs(v) / e.d.sp), Math.min(1, dt * 8));
  if (e.elite && Math.random() < dt * 5) part(e.x + rand(-.6, .6), baseH(e.x, e.z) + rand(.2), e.z + rand(-.6, .6), 0, rand(1, 2), 0, .12, .8, '#ffb030', 2.2);
  if (o.visible !== false) animMob(e.m, { t: e.t, mv: e.mv, wind: e.wind, act: e.act }, dt); place(e, 1); if (e.trail) naga(e, dt);
}
const fin = e => { e.st = 'chase'; e.act = 0; e.cd = rand(.9, 2) / (e.elite ? 1.4 : 1); };
function place(e, k) { const o = e.m.root, s = e.sc * e.pop * k, em = e.m.m.emissive; o.scale.set(s * (1 + e.flash * .06), s * (1 - e.flash * .05), s * (1 + e.flash * .06)); o.position.set(e.x - O.x, baseH(e.x, e.z) + (e.lift || 0), e.z - O.z); o.rotation.y = e.a; if (e.flash > 0) em.setRGB(e.flash * .09, e.flash * .06, e.flash * .035); else if (e.slow > 0) em.set('#103850'); else em.set(0); if (e.dead && e.m.segs) e.m.segs.forEach(q => q.scale.setScalar(k)); }
function naga(e, dt) { const y = 1.1 + Math.sin(e.t * 2) * .2 + (e.lift || 0); e.m.root.position.y += y * 1; const h = e.trail[0]; if (dist(h.x, h.z, e.x, e.z) > .1) { e.trail.unshift({ x: e.x, z: e.z }); e.trail.pop(); } else if (e.mv < .1) { for (let i = 1; i < 12; i++) { } } e.m.segs.forEach((s, i) => { const k = Math.min(199, 5 + i * 5), q = e.trail[k], q0 = e.trail[Math.max(0, k - 4)], sw = Math.sin(e.t * 3 - i * .55); const a = Math.atan2(q0.x - q.x, q0.z - q.z); s.position.set(q.x - O.x + Math.cos(a) * sw * .35, baseH(q.x, q.z) + lerp(y, .5, Math.min(1, i / 5)) + Math.max(0, sw) * .35, q.z - O.z - Math.sin(a) * sw * .35); s.rotation.y = a; s.scale.setScalar(s.userData.s * e.sc * e.pop); }); }
function slam(e, x, z, r, m = 1) { sfx('slam'); g.shake = Math.max(g.shake, e.boss ? .5 : .2); decal(3, x, z, r * 1.1, FX.lava, .3); burst(x, baseH(x, z) + .2, z, e.boss ? 26 : 10, '#a89078', r * 2.4, .26, .5, .7, -9); if (dist(x, z, p.x, p.z) < r + .25) hitPlayer(e.dmg * m, e.lv, Math.sign(p.x - x) * .8, Math.sign(p.z - z) * .8); }

// ---------- Trùm ----------
export function summonBoss(n) {
  const a = Wd.altar(n), lv = Wd.zoneLv(a.x, a.z), ty = bossAlt(n); for (const e of g.ents) if (dist(e.x, e.z, a.x, a.z) < 14) removeEnt(e); g.ents = g.ents.filter(e => !e.gone); const e = spawn(ty, a.x, a.z - 5, lv, { angry: 1 }); if (P.eq.weapon?.god) e.max = e.hp *= 6; e.altar = n; e.a = 0; e.cd = 1.6; e.q = []; e.ax = a.x; e.az = a.z; const cyc = Math.floor((n - 1) / 3); if (cyc) e.n += ' ' + 'I'.repeat(Math.min(3, cyc % 4)) + (cyc > 3 ? ' ★' + (cyc >> 2) : ''); g.boss = e; sfx('roar'); g.shake = .8; decal(2, a.x, a.z - 5, 6, '#ff4a2a', 1.4); burst(a.x, 1, a.z - 5, 60, '#ff6a2a', 11, .5, 1.1, 3); UI.banner(e.n, `Trùm trấn đền thứ ${n}, cấp ${lv}`, 1); return e;
}
const later = []; const after = (t, f) => later.push({ t, f });
function bossAI(e, dt, D, to, pl) {
  let v = 0, va = to; const rage = e.hp < e.max * .45, sp = rage ? 1.35 : 1; if (rage && !e.rg) { e.rg = 1; sfx('roar'); g.shake = .7; UI.toast(`${e.n} nổi giận!`, '#ff7a5a'); decal(3, e.x, e.z, 7, '#ff3a1a', .6); } if (rage && Math.random() < dt * 20) part(e.x + rand(-1.2, 1.2), rand(.3, e.h), e.z + rand(-1.2, 1.2), 0, 2, 0, .5, .7, '#ff4a1a', 2.4);
  if (dist(p.x, p.z, e.ax, e.az) > 34) { removeEnt(e); g.boss = null; UI.toast('Bạn đã rời khỏi đền, trùm trở về ngủ'); return [0, to]; }
  if (e.st === 'chase') { e.cd -= dt * sp; v = D > e.r + 1.3 ? e.d.sp * sp : e.type === 'naga' ? e.d.sp * .7 : 0; if (e.type === 'naga') va = to + Math.sin(e.t * .8) * (D < 7 ? 1.5 : .6); if (e.cd <= 0 && pl) { const L = { ogre: ['slam', 'slam', 'charge', 'rocks', 'summon'], nine: ['charge', 'charge', 'fan', 'ring', 'summon'], naga: ['spiral', 'fan', 'geyser', 'charge', 'ring'] }[e.type]; let k; do k = pick(L); while (k === e.last && Math.random() < .8 || (k === 'summon' && g.ents.length > 9)); e.last = k; begin(e, k, D, to, rage); } }
  else if (e.st === 'wind') { e.s += dt * sp; e.wind = clamp(e.s / e.w, .01, 1); va = e.aim; if (e.s >= e.w) { e.wind = 0; e.act = 1; e.st = 'act'; e.s = 0; e.hit = 0; e.tel = null; act(e, rage); } }
  else if (e.st === 'act') { e.s += dt; va = e.aim; if (e.k === 'charge') { v = 20; for (let i = 0; i < 2; i++) part(e.x + rand(-.8, .8), baseH(e.x, e.z) + rand(1.5), e.z + rand(-.8, .8), 0, 1, 0, .8, .4, e.type === 'nine' ? '#ff7ab8' : '#ffb070', 1.4); if (!e.hit && D < e.r + .8) { e.hit = 1; hitPlayer(e.dmg * 1.15, e.lv, Math.sin(e.aim), Math.cos(e.aim)); } if (e.s > .55) { if (e.re-- > 0) { begin(e, 'charge', D, to, rage, 1); } else bfin(e, sp); } } else if (e.s > (e.k === 'spiral' ? 1.9 : .6)) bfin(e, sp); }
  return [v, va];
}
const bfin = (e, sp) => { e.st = 'chase'; e.act = 0; e.cd = rand(1, 1.9) / sp; };
function begin(e, k, D, to, rage, again) {
  e.k = k; e.st = 'wind'; e.s = 0; e.act = 0; e.aim = to; e.tel = []; const W = e.w = { slam: 1, charge: again ? .5 : .85, rocks: .7, summon: .9, fan: .6, ring: .8, spiral: .7, geyser: .6 }[k];
  if (k === 'slam') { e.sr = 4.6; const d = Math.min(D, 2.6); e.tx = e.x + Math.sin(to) * d; e.tz = e.z + Math.cos(to) * d; e.tel.push(decal(0, e.tx, e.tz, e.sr, FX.danger, W / (rage ? 1.35 : 1))); } if (k === 'charge') { if (!again) e.re = e.type === 'nine' ? (rage ? 3 : 2) : rage ? 1 : 0; e.tel.push(decal(1, e.x + Math.sin(to) * 6, e.z + Math.cos(to) * 6, 1, FX.danger, W / (rage ? 1.35 : 1), { a: to, w: e.r + .3, l: 6 })); } if (k === 'ring' || k === 'spiral') decal(3, e.x, e.z, 4, e.type === 'nine' ? '#ff7ab8' : '#4affd0', W);
}
function act(e, rage) {
  const c = e.type === 'nine' ? '#ff5aa0' : e.type === 'naga' ? '#3affd0' : '#ff8a3a';
  if (e.k === 'slam') { slam(e, e.tx, e.tz, e.sr, 1.3); if (rage) for (let i = 0; i < 10; i++) shoot(e, i * TAU / 10, 7, { c, m: .7 }); }
  if (e.k === 'fan') { sfx('fire'); const n = rage ? 9 : 6; for (let i = 0; i < n; i++) shoot(e, e.aim + (i - (n - 1) / 2) * .19, 10, { c, m: .8, r: .4 }); if (rage) after(.3, () => { if (!e.dead && !e.gone) for (let i = 0; i < n - 1; i++) shoot(e, e.aim + (i - (n - 2) / 2) * .19, 10, { c, m: .8, r: .4 }); }); }
  if (e.k === 'ring') { sfx('fire'); for (let w = 0; w < (rage ? 3 : 2); w++) after(w * .4, () => { if (!e.dead && !e.gone) for (let i = 0; i < 16; i++) shoot(e, (i + w * .5) * TAU / 16, 7.5, { c, m: .75, t: 3 }); }); }
  if (e.k === 'spiral') for (let i = 0; i < (rage ? 46 : 30); i++) after(i * .045, () => { if (!e.dead && !e.gone) { shoot(e, i * .42, 8, { c, m: .7, t: 2.6 }); shoot(e, i * .42 + Math.PI, 8, { c, m: .7, t: 2.6 }); if (i % 4 === 0) sfx('bolt'); } });
  if (e.k === 'rocks' || e.k === 'geyser') { const n = rage ? 9 : 6; for (let i = 0; i < n; i++) after(i * .22, () => { if (e.dead || e.gone) return; const x = p.x + (i % 3 ? rand(-4.5, 4.5) : p.vx * .5), z = p.z + (i % 3 ? rand(-4.5, 4.5) : p.vz * .5), r = 2.1; decal(0, x, z, r, FX.danger, .85); after(.85, () => { if (e.gone) return; slam(e, x, z, r, .95); for (let q = 0; q < 14; q++) part(x + rand(-.7, .7), .3, z + rand(-.7, .7), rand(-1, 1), rand(5, 12), rand(-1, 1), .6, .8, c, 2, -14); }); }); }
  if (e.k === 'summon') { sfx('roar'); const b = Wd.mainCell(e.x, e.z); for (let i = 0; i < (rage ? 4 : 3); i++) { const a = rand(TAU), m = spawn(pick(b.b.m), e.x + Math.cos(a) * 4, e.z + Math.sin(a) * 4, Math.max(1, e.lv - 1), { bio: b.id, angry: 1 }); m.sum = 1; m.max = m.hp *= .6; decal(3, m.x, m.z, 1.8, c, .5); } }
}
function updProj(dt) {
  let n = 0; for (const q of g.proj) {
    q.t -= dt; if (q.home) { let b = null, bd = 13; for (const e of g.ents) if (!e.dead) { const d = dist(e.x, e.z, q.x, q.z); if (d < bd) { bd = d; b = e; } } if (b) q.a += clamp(angDiff(q.a, Math.atan2(b.x - q.x, b.z - q.z)), -dt * q.home, dt * q.home); } q.x += Math.sin(q.a) * q.v * dt; q.z += Math.cos(q.a) * q.v * dt; const y = baseH(q.x, q.z) + q.y; if (q.t <= 0) { q.gone = 1; if (!q.hs) burst(q.x, y, q.z, 4, q.c, 2, .2, .3); continue; }
    if (q.foe) { if (dist(q.x, q.z, p.x, p.z) < q.r + .38 && p.roll < 0 && !p.dead) { if (hitPlayer(q.d, q.lv, Math.sin(q.a) * .5, Math.cos(q.a) * .5)) { q.gone = 1; burst(q.x, y, q.z, 12, q.c, 5, .3, .4); continue; } } }
    else if (q.hs) { for (const e of g.ents) if (!e.dead && !q.hs.has(e) && dist(q.x, q.z, e.x, e.z) < q.r + e.r) { q.hs.add(e); hurt(e, q.m, { knock: 6, skill: 1 }); } if (Math.random() < .8) part(q.x + rand(-q.r, q.r), y + rand(-.3, .3), q.z + rand(-.5, .5), 0, 1, 0, .4, .35, q.c, 2.2); continue; }
    else for (const e of g.ents) if (!e.dead && dist(q.x, q.z, e.x, e.z) < q.r + e.r) { if (q.pet) { hurt(e, q.m, { pet: 1, skill: 1 }); if (q.burn) { e.burn = 3; e.burnM = q.m * .4; } q.gone = 1; break; } hurt(e, q.m, { knock: 3, proc: 1 }); q.gone = 1; break; } if (q.gone) continue;
    if (n < 160) { dm.position.set(q.x - O.x, y, q.z - O.z); dm.rotation.set(0, q.a, 0); dm.scale.set(q.r * (q.len ? .35 : 1), q.r * (q.len ? .35 : 1), q.r * (q.len || 1.15)); dm.updateMatrix(); orbM.setMatrixAt(n, dm.matrix); orbM.setColorAt(n++, tc.copy(lin(q.c)).multiplyScalar(q.foe ? 2.2 : 2.6)); } if (Math.random() < .55) part(q.x, y, q.z, 0, 0, 0, q.r * 2.4, .28, q.c, 1.3);
  } g.proj = g.proj.filter(q => !q.gone); orbM.count = n; orbM.instanceMatrix.needsUpdate = true; if (orbM.instanceColor) orbM.instanceColor.needsUpdate = true;
}
const tc = new T.Color();

// ---------- Tự động ----------
const ap = { k: 0, tg: null };
function autopilot(dt) {
  if (g.panel || g.state !== 'play') return [0, 0]; const s = g.st, A = Wd.altar(P.altar), za = Wd.zoneLv(A.x, A.z), need = za + 1; let tx, tz, stop = 1.5, t = null; NV.t -= dt; if (NV.t < 0 || dist(NV.x, NV.z, p.x, p.z) > 5) { NV.t = .35; navScan(); } let bd = 15; for (const e of g.ents) { if (e.dead || e.skip > g.t) continue; const k = reach(e.x, e.z); if (k < 0) continue; const q = NV.d[k] - (e === ap.tg ? 3 : 0); if (q < bd) { bd = q; t = e; } } if (t !== ap.tg || (t && t.hp !== ap.thp)) { ap.tt = g.t; ap.thp = t?.hp; } ap.tg = t; if (t && !t.boss && g.t - ap.tt > 9) { t.skip = g.t + 30; t = null; }
  for (const e of g.ents) if (e.st === 'wind' && e.tel?.length && !e.dead) { const c = e.type === 'crab' || e.k === 'charge'; if (e.wind > .55 && (c ? dist(e.x, e.z, p.x, p.z) < 11 && Math.abs(angDiff(e.aim, Math.atan2(p.x - e.x, p.z - e.z))) < .3 : e.tx !== undefined && dist(e.tx, e.tz, p.x, p.z) < e.sr + .3)) { const a = c ? e.aim + Math.PI / 2 : Math.atan2(p.x - e.tx, p.z - e.tz); g.mx = Math.sin(a); g.mz = Math.cos(a); if (roll()) return [g.mx, g.mz]; return [g.mx, g.mz]; } }
  if (t) { const d = dist(t.x, t.z, p.x, p.z), near = g.ents.filter(e => !e.dead && dist(e.x, e.z, p.x, p.z) < 5).length; if (t.boss || t.elite || near > 2) { if (p.rage >= 1 && P.eq.weapon?.god) enterForm(); if (P.lv >= 6 && p.cd[2] <= 0 && d < 6) castSkill(2); else if (P.lv >= 3 && p.cd[1] <= 0 && d < 9 && p.cast < 0) castSkill(1); else if (p.cd[0] <= 0 && d < 4 + t.r && p.cast < 0) castSkill(0); } tx = t.x; tz = t.z; stop = s.w.r * .75 + t.r; if (s.w === It.KINDS.no && d < 4.5) { tx = 2 * p.x - t.x; tz = 2 * p.z - t.z; stop = 0; } }
  else { const ch = g.pois.find(q => q.k === 'chest' && !q.open && !(q.skip > g.t) && dist(q.x, q.z, p.x, p.z) < 26 && NV.d[reach(q.x, q.z)] < 24); if (ch) { if (ch !== ap.ch) { ap.ch = ch; ap.ct = g.t; } if (g.t - ap.ct > 25) { ch.skip = g.t + 200; ap.ch = null; } tx = ch.x; tz = ch.z; stop = 1; } else if (P.lv >= need) { tx = A.x; tz = A.z; stop = 3; if (dist(p.x, p.z, A.x, A.z) < 5 && !g.boss && p.hp > s.hp * .9) summonBoss(P.altar); } else { const a = Wd.altar(Math.max(0, P.altar - 1)), f = .5 + .42 * Math.sin(ap.k); tx = lerp(a.x, A.x, f); tz = lerp(a.z, A.z, f); if (dist(tx, tz, p.x, p.z) < 6) ap.k += dt * 1.2 + .02; } }
  if (p.hp < s.hp * .35 && !g.boss && t && !t.boss && D2(t) < 9 && p.cd[3] <= 0) { g.mx = p.x - t.x; g.mz = p.z - t.z; roll(); }
  if (g.t > (ap.ck || 0)) { ap.ck = g.t + 5; if (!t && !g.boss && dist(ap.px || 0, ap.pz || 0, p.x, p.z) < 5) { ap.sd = -(ap.sd || 1); ap.det = g.t + 10; ap.da = Math.atan2(tx - p.x, tz - p.z) + ap.sd * rand(1.1, 2.1); } ap.px = p.x; ap.pz = p.z; } if (!t && ap.det > g.t) { tx = p.x + Math.sin(ap.da) * 40; tz = p.z + Math.cos(ap.da) * 40; }
  const d = dist(tx, tz, p.x, p.z); if (d < stop) return [0, 0]; return goTo(tx, tz);
}
// Tìm đường cục bộ: loang BFS trên lưới quanh nhân vật, dùng chung cho mọi mục tiêu
const NV = { H: 24, ST: 1.4, t: 0 }; NV.W = NV.H * 2 + 1; NV.d = new Int16Array(NV.W ** 2); NV.par = new Int32Array(NV.W ** 2); NV.ok = new Uint8Array(NV.W ** 2); NV.q = new Int32Array(NV.W ** 2);
function navScan() {
  const { W, H, ST, d, par, ok, q } = NV; NV.x = p.x; NV.z = p.z; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) ok[j * W + i] = Wd.lake(p.x + (i - H) * ST, p.z + (j - H) * ST) < .26 ? 1 : 0;
  for (const c of Wd.chunks.values()) for (const o of c.pcol) { const r = o.r + .45, i0 = Math.ceil((o.x - r - p.x) / ST) + H, i1 = Math.floor((o.x + r - p.x) / ST) + H, j0 = Math.ceil((o.z - r - p.z) / ST) + H, j1 = Math.floor((o.z + r - p.z) / ST) + H; for (let j = Math.max(0, j0); j <= Math.min(W - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) if (Math.hypot(p.x + (i - H) * ST - o.x, p.z + (j - H) * ST - o.z) < r) ok[j * W + i] = 0; }
  d.fill(-1); const s = H * W + H; ok[s] = 1; d[s] = 0; par[s] = -1; q[0] = s; let h = 0, n = 1; while (h < n) { const k = q[h++], i = k % W, j = (k - i) / W; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= W) continue; const m = y * W + x; if (d[m] >= 0 || !ok[m] || (a && b && k !== s && (!ok[j * W + x] || !ok[y * W + i]))) continue; d[m] = d[k] + 1; par[m] = k; q[n++] = m; } } NV.n = n;
}
const cellOf = (x, z) => { const i = Math.round((x - NV.x) / NV.ST) + NV.H, j = Math.round((z - NV.z) / NV.ST) + NV.H; return i < 0 || j < 0 || i >= NV.W || j >= NV.W ? -1 : j * NV.W + i; };
function reach(x, z) { const { W, d } = NV, k = cellOf(x, z); if (k < 0) return -1; if (d[k] >= 0) return k; let b = -1; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const m = k + j * W + i; if (m >= 0 && m < d.length && d[m] >= 0 && (b < 0 || d[m] < d[b])) b = m; } return b; }
function follow(k) {
  const { W, H, ST, d, par, ok } = NV, pos = m => [NV.x + (m % W - H) * ST, NV.z + (Math.floor(m / W) - H) * ST], ln = []; while (k >= 0 && d[k] > 0) { ln.push(k); k = par[k]; } if (!ln.length) return [0, 0]; ln.reverse(); let w = pos(ln[0]);
  for (let i = 1; i < Math.min(8, ln.length); i++) { const t = pos(ln[i]), n = Math.ceil(dist(...t, p.x, p.z) / .7); let c = 1; for (let s = 1; s <= n && c; s++) { const m = cellOf(lerp(p.x, t[0], s / n), lerp(p.z, t[1], s / n)); if (m < 0 || !ok[m]) c = 0; } if (c) w = t; } const a = Math.atan2(w[0] - p.x, w[1] - p.z); return [Math.sin(a), Math.cos(a)];
}
function goTo(x, z) { let k = reach(x, z); if (k < 0) { let b = 1e9; for (let i = 0; i < NV.n; i++) { const m = NV.q[i], c = dist(NV.x + (m % NV.W - NV.H) * NV.ST, NV.z + (Math.floor(m / NV.W) - NV.H) * NV.ST, x, z) * 1.7 + NV.d[m] * NV.ST; if (c < b) { b = c; k = m; } } } return follow(k); }
const D2 = e => dist(e.x, e.z, p.x, p.z);

// ---------- Khám phá & nhiệm vụ ----------
const QT = { kill: ['Hạ quái', 14, 5], elite: ['Hạ tinh anh', 2, 7], chest: ['Mở rương báu', 2, 6], region: ['Khám phá vùng mới', 1, 6], enh: ['Cường hóa trang bị', 3, 4], boss: ['Hạ trùm trấn đền', 1, 10] };
export const questInfo = q => ({ n: QT[q.k][0], gem: QT[q.k][2] });
function newQuest() { const o = ['kill', 'enh', 'chest', 'kill', 'boss', 'region', 'elite'], k = o[P.qn % o.length]; P.quest = { k, need: Math.ceil(QT[k][1] * (k === 'kill' ? 1 + Math.min(2, P.qn * .04) : 1)), have: 0 }; }
export function quest(k, n = 1) { const q = P.quest; if (!q || q.k !== k) return; q.have += n; if (q.have >= q.need) { const gm = QT[k][2], go = mobGold(Math.max(1, P.lv)) * 14; P.gem += gm; P.gold += go; P.qn++; UI.toast(`Xong nhiệm vụ: +${fmt(go)} vàng, +${gm} ngọc`, '#8affc0'); sfx('gem'); newQuest(); addXp(xpNeed(P.lv) * .08); } }
function explore() {
  const c = Wd.mainCell(p.x, p.z); g.zone = Wd.zoneLv(p.x, p.z); P.far = Math.max(P.far, Math.hypot(p.x, p.z)); if (c !== g.cell) { g.cell = c; if (g.state === 'play') { const nw = !P.regions.includes(c.key); if (nw) { P.regions.push(c.key); P.gem += 5; quest('region'); addXp(xpNeed(P.lv) * .1); sfx('loot'); } UI.banner(c.name, nw ? 'Vùng đất mới, +5 ngọc' : `Vùng cấp ${g.zone}`); } }
  g.near = null; for (const q of g.pois) { const d = dist(q.x, q.z, p.x, p.z); if (q.k === 'chest' && !q.open && d < 1.9) openChest(q); else if (q.k === 'shrine' && d < 3 && !q.used) { q.used = 1; p.hp = g.st.hp; P.wp = [q.x, q.z + 2]; UI.toast('Miếu thờ: hồi đầy máu, lưu điểm hồi sinh', '#8affc0'); sfx('up'); decal(2, q.x, q.z, 4, '#5affc0', 1.2); burst(q.x, 1.4, q.z, 40, '#5affc0', 5, .3, 1.2, 3, 1); save(); } else if (q.k === 'shrine' && d > 12) q.used = 0; else if (q.k === 'stele' && !q.open && d < 2.4) { q.open = 1; P.opened.push(q.id); P.pts++; P.gem += 2; UI.toast('Bia cổ: +1 điểm tiềm năng, +2 ngọc', '#ffd884'); sfx('up'); burst(q.x, 1.6, q.z, 30, '#ffd060', 5, .3, 1, 3, 0); } }
  if (!g.boss && !p.dead) { const n = Wd.near(p.x, p.z); if (n.ad < 7 && n.A && n.A.n > 0 && n.A.n <= P.altar) g.near = n.A.n; }
}
function openChest(q) {
  q.open = 1; P.opened.push(q.id); quest('chest'); sfx('loot'); q.anim = 1; const l = Wd.zoneLv(q.x, q.z); burst(q.x, 1, q.z, 40, '#ffd23a', 7, .35, 1, 3); decal(2, q.x, q.z, 2.6, '#ffb83a', .8); drop('gold', q.x, q.z, mobGold(l) * 9, 10); drop('gem', q.x, q.z, 3, 3);
  if (q.first) { drop('item', q.x, q.z, It.makeItem(1, 1, 'helm')); drop('item', q.x, q.z, It.makeItem(1, 1, 'armor')); } else { drop('item', q.x, q.z, It.makeItem(l, Math.max(1, It.rollTier(.15)))); if (Math.random() < .45) drop('item', q.x, q.z, It.makeItem(l, It.rollTier(.1))); }
}

// ---------- Môi trường ----------
const env = { f: new T.Color(), s: new T.Color(), k: new T.Color(), g: new T.Color(), on: 0 }, c1 = new T.Color();
function ambience(dt) {
  const w = Wd.weights(p.x, p.z), q = { f: [0, 0, 0], s: [0, 0, 0], k: [0, 0, 0], g: [0, 0, 0] }; let main = null; for (const x of w) { if (!main || x.w > main.w) main = x; const b = x.c.b; for (const [k, c] of [['f', b.cf], ['s', b.cs], ['k', b.ck], ['g', b.cg]]) { q[k][0] += c.r * x.w; q[k][1] += c.g * x.w; q[k][2] += c.b * x.w; } }
  const k = env.on ? Math.min(1, dt * 1.6) : 1; env.on = 1; for (const n in q) env[n].lerp(c1.setRGB(...q[n]), k); if (g.boss) env.f.lerp(c1.set('#7a2a30'), Math.min(1, dt * 2.2)); scene.fog.color.copy(env.f); scene.background.copy(env.f); sun.color.copy(env.s); hemi.color.copy(env.k).lerp(c1.set('#ffffff'), .45); hemi.groundColor.copy(env.g); U.uRim.value.copy(env.s);
  const a = main.c.b.amb, n = quality ? 26 : 10; if (Math.random() < dt * n) { const x = p.x + rand(-13, 13), z = p.z + rand(-16, 10), y = baseH(x, z); if (a === 'snow') part(x, y + rand(4, 8), z, rand(-.8, .2), -1.4, rand(-.3, .3), .15, 5, '#ffffff', .9, 0, 0, 1); else if (a === 'ember') part(x, y, z, rand(-.5, .5), rand(.8, 2.2), 0, .15, 4, '#ff7a20', 3.5); else if (a === 'spark') part(x, y + rand(2.5), z, rand(-.2, .2), rand(.4), rand(-.2, .2), .18, 3, main.c.b.ec, 2.2); else { const c = a === 'leaf' ? pick(['#b8e05a', '#7ac040']) : a === 'petal' ? pick(['#ffb0d0', '#ff8ab8']) : pick(['#ff5a2a', '#ff8a3a', '#ffc040']); part(x, y + rand(2, 6), z, rand(-1.4, -.4), rand(-.9, -.4), rand(-.4, .4), .19, 4.5, c, .9, 0, 0, 1); } if (a === 'leaf' && Math.random() < .3) part(x, y + rand(.5, 2), z, rand(-.4, .4), .2, rand(-.4, .4), .16, 2.5, '#f0ff7a', 2.6); }
}

// ---------- Camera ----------
const camP = new T.Vector3(), cv = new T.Vector3(); export const proj2 = (x, y, z) => { cv.set(x - O.x, y, z - O.z).project(cam); return [(cv.x * .5 + .5) * innerWidth, (-cv.y * .5 + .5) * innerHeight, cv.z < 1]; };
let titleK = 1;
function camera(dt) {
  const port = innerWidth < innerHeight, y = baseH(p.x, p.z); titleK = lerp(titleK, g.state === 'title' ? 1 : 0, Math.min(1, dt * 2)); const pk = g.panelK = lerp(g.panelK || 0, g.panel ? 1 : 0, Math.min(1, dt * 7)), z = Math.max(titleK, pk);
  const D = lerp((port ? 22 : 16) * (g.boss ? 1.14 : 1), port ? 8.5 + pk * 2.2 : 7 + pk, z), el = lerp(.98, .3, z), an = titleK * Math.sin(g.t * .25) * .3; g.zoomT = Math.max(0, (g.zoomT || 0) - dt); g.camD = lerp(g.camD || D, g.zoomT > 0 ? D * .68 : D, Math.min(1, dt * (g.zoomT > 0 ? 9 : 4))); if (z > .01) g.camD = D;
  const lx = p.x - O.x + (1 - z) * p.vx * .16, lz = p.z - O.z + (1 - z) * p.vz * .16, k = g.snap || z > .02 ? 1 : Math.min(1, dt * 7); camP.x = lerp(camP.x, lx, k); camP.z = lerp(camP.z, lz, k); camP.y = lerp(camP.y, y, g.snap ? 1 : Math.min(1, dt * 6)); g.snap = 0; g.shake = Math.max(0, g.shake - dt * 1.9); const sh = P?.opt.shake && !RM ? g.shake * g.shake * .7 : 0, c = Math.cos(el) * g.camD;
  cam.position.set(camP.x + Math.sin(an) * c + rand(-sh, sh), camP.y + Math.sin(el) * g.camD + 1 + rand(-sh, sh), camP.z + Math.cos(an) * c + rand(-sh, sh)); cam.lookAt(camP.x, camP.y + lerp(.7, 1.15, z), camP.z);
  const W = innerWidth, H = innerHeight; if (z > .01) { const ox = port ? 0 : (pk * .2) * W, oy = port ? pk * .27 * H - titleK * .03 * H : -titleK * .05 * H; cam.setViewOffset(W, H, ox, oy, W, H); } else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateMatrixWorld();
  scene.fog.near = g.camD + lerp(9, 6, z); scene.fog.far = g.camD + lerp(36, 40, z); const q = R.getPixelRatio(), s = proj2(p.x, y + 1, p.z); U.uPS.value.set(s[0] * q, (H - s[1]) * q); U.uPD.value = g.camD; U.uOcc.value = Math.max(Wd.roofNear(p.x, p.z), 1 + z * 2.4); const sx = p.x - O.x, sz = p.z - O.z - (z > .5 ? 0 : 3); sun.target.position.set(sx, 0, sz); sun.position.set(sx - 13, 25, sz + 9);
}
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Vòng lặp ----------
function step(dt) {
  g.t += dt; U.uT.value = g.t; doRebase(); Wd.streamWorld(p.x, p.z);
  if (g.state !== 'title') { updPlayer(dt); for (const e of g.ents) if (!e.gone) updMob(e, dt); g.ents = g.ents.filter(e => !e.gone); updProj(dt); updDragons(dt); for (let i = 0; i < later.length; i++) { const l = later[i]; l.t -= dt; if (l.t <= 0) { later.splice(i--, 1); l.f(); } } updDrops(dt); if (g.state === 'play') explore(); g.popT = (g.popT || 0) - dt; if (g.popT < 0) { g.popT = .4; population(); } }
  const h = g.hero, y = baseH(p.x, p.z); animHero(h, { t: g.t, spd: p.spd, atk: p.atkT, combo: p.combo, roll: p.roll, cast: p.cast, sk: p.sk, dead: p.dead, form: p.form > 0, hit: h.flash || 0, guard: p.form > 0 || (p.gd = !p.dead && (p.inv > .5 || (!!p.gd && p.inv > 0))) }, dt); animEvo(h, g.t, p.dead ? 0 : p.spd, p.form > 0); p.fs = lerp(p.fs || 0, p.form > 0 ? 1 : 0, Math.min(1, dt * 6)); h.root.scale.setScalar(1.3 * (1 + p.fs * .1)); h.root.position.set(p.x - O.x, y + (h.root.userData.lift || 0) + (p.dead ? .25 : 0), p.z - O.z); const ta = g.state === 'title' ? Math.sin(g.t * .4) * .25 : g.panel ? .25 : p.a; if (g.state === 'title') p.a = ta; h.root.rotation.y = ta; h.root.rotation.order = 'YXZ'; h.flash = Math.max(0, (h.flash || 0) - dt * 5); h.m.emissive.setRGB(h.flash * .35, h.flash * .06, h.flash * .04); updGhosts(dt); h.root.updateMatrixWorld(); clothHero(h, dt, g.t); gearFx(h, dt, 1.3, y + (h.root.userData.lift || 0)); const wo = q => [q[0] + O.x, q[1], q[2] + O.z]; trail(wo(tipOf(h, h.len * .78)), wo(tipOf(h, h.len + .08)), h.kind !== 'no' && p.atkT > .3 && p.atkT < .62, trailCol);
  for (const q of g.pois) if (q.m) { q.m.position.set(q.x - O.x, q.y, q.z - O.z); if (q.anim && q.anim < 2) { q.anim += dt * 3; q.m.userData.lid.rotation.x = -1.9 * smooth(1, 2, q.anim); } else if (q.k === 'chest' && !q.open && Math.random() < dt * 3) part(q.x + rand(-.5, .5), q.y + rand(.3, 1), q.z + rand(-.4, .4), 0, 1, 0, .22, .9, '#ffd860', 3); else if (q.k === 'shrine' && Math.random() < dt * 6) part(q.x + rand(-.4, .4), q.y + 1, q.z + rand(-.4, .4), 0, 1.4, 0, .22, 1, '#5affc0', 2.6); }
  ambience(dt); post.hurt = Math.max(post.hurt - dt * 1.8, !p.dead && g.st && p.hp < g.st.hp * .28 && g.state === 'play' ? .35 + Math.sin(g.t * 6) * .15 : 0); post.dark = lerp(post.dark, g.state === 'dead' ? .65 : 0, Math.min(1, dt * 2)); updateFx(dt); updFx3(dt);
}
let lt = 0, acc = 0, fr = 0, lowT = 0, sv = 0;
export function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (now - lt) / 1000 || .016); const real = (now - lt) / 1000; lt = now; if (document.hidden || g.manual) return; fr++; acc += real; if (acc > 1) { g.fps = fr / acc; fr = acc = 0; if (P.opt.q < 0 && g.t > 6 && g.state === 'play') { lowT = g.fps < 33 ? lowT + 1 : 0; if (lowT > 3 && quality > 0) { setQuality(quality - 1); lowT = 0; } } }
  tick(dt); sv += real; if (sv > 5) { sv = 0; save(); }
}
export function tick(dt) { let d = dt; if (g.stop > 0) { g.stop -= dt; d = dt * .06; } else if (g.slow > 0) { g.slow -= dt; d = dt * .3; } if (g.panel) { d = 0; } if (g.panel) idle(dt); else step(d); camera(dt); Au.mood.theme = g.state === 'title' ? 'title' : g.boss ? 'boss' : p.form > 0 ? 'god' : g.cell ? g.cell.id : 0; render(); UI.draw(dt); }
// Khí tượng trang bị: tự mờ khi đang ở giữa đám đông để không che đòn địch. g.pv: mốc xem thử trong bảng Trang bị
let bz = 0; function gearFx(h, dt, sc, y) { if (g.pvT > 0 && (g.pvT -= dt) <= 0) g.pv = 0; const it = P.eq.weapon, n = g.state === 'play' && !g.panel ? g.ents.reduce((a, e) => a + (!e.dead && !e.gone && Math.abs(e.x - p.x) < 6 && Math.abs(e.z - p.z) < 6 ? (e.tel ? 2 : 1) : 0), 0) : 0; bz = lerp(bz, Math.min(1, n / 7), Math.min(1, dt * 3)); const at = It.SETFX[g.pv - 1]?.at; updGear(h, dt, { st: g.state === 'title' ? 0 : p.dead ? 0 : g.pv || g.set || 0, w: at ? { ...it, p: at } : it, x: p.x, z: p.z, y, sc, busy: bz, spd: g.panel ? 0 : p.spd, on: P.opt.aura !== false || !!g.pv, tip: t => { const q = tipOf(h, .25 + (h.len - .25) * t); return [q[0] + O.x, q[1], q[2] + O.z]; } }); }
// Báo khi cả bộ vừa chạm mốc mới
export function checkSet() { const st = It.setInfo(P.eq).st, o = g.set; g.set = st; if (o === undefined || st <= o) return; const f = It.SETFX[st - 1]; g.pv = 0; UI.banner(f.n, `Cường hóa bộ +${f.at}: công và máu +${Math.round(f.b * 100)}%`); decal(2, p.x, p.z, 4, setColor(st), 1, { bright: .6 }); pillar(p.x, p.z, .9, 7, setColor(st), .7, 0, p); burst(p.x, baseH(p.x, p.z) + 1, p.z, 30, setColor(st), 7, .13, .8, 2.2, 0); sfx('unlock'); }
function idle(dt) { g.t += dt; U.uT.value = g.t; const h = g.hero; animHero(h, { t: g.t, spd: 0, atk: -1, combo: 0, roll: -1, cast: -1, show: 1 }, dt); animEvo(h, g.t, 0, false); h.root.rotation.y = lerp(h.root.rotation.y, .25 + (g.spin || 0), .15); h.root.position.set(p.x - O.x, baseH(p.x, p.z), p.z - O.z); h.root.scale.setScalar(1.18); h.root.updateMatrixWorld(); clothHero(h, dt, g.t); gearFx(h, dt, 1.18, baseH(p.x, p.z)); updateFx(dt); updFx3(dt); if (h.god && Math.random() < dt * 16) { const a = rand(TAU), q = rand(.4, 1); part(p.x + Math.cos(a) * q, baseH(p.x, p.z) + rand(.2, 1.6), p.z + Math.sin(a) * q, 0, rand(.6, 1.6), 0, .13, 1, h.col, 2.6); } }
export function start() {
  g.state = 'play'; Au.initAudio(); g.cell = null; const h = Math.min(8, (Date.now() - P.t) / 36e5); if (h > .15 && P.kills > 5) { const v = mobGold(P.lv) * 160 * h; P.gold += v; UI.toast(`Vắng mặt ${h.toFixed(1)} giờ: nhận ${fmt(v)} vàng`, '#ffd884'); } for (const c of Wd.chunks.values()) if (!g.pois.some(q => q.chunk === c)) popChunk(c); if (P.lv === 1 && !P.kills) UI.toast('Hạ trùm Đền 1 để nhận thần khí đầu tiên', '#ffd884');
}
function boot() {
  g.state = 'title'; const old = load(); P = old || fresh(); g.has = !!old; setSeed(P.seed); Object.assign(Au.opt, { mv: P.opt.mv, sv: P.opt.sv }); addEventListener('pointerdown', () => Au.initAudio()); initGfx(document.getElementById('c')); initFx3(); Wd.initWorld(); Wd.resetWorld(); Wd.altar(P.altar + 1);
  const inst = (ge, m, n) => { const q = new T.InstancedMesh(ge, m, n); q.count = 0; q.frustumCulled = false; scene.add(q); return q; }, gm = (c, e = .5) => new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });
  const cg = new T.CylinderGeometry(.17, .17, .05, 14), hg = new T.SphereGeometry(.2, 12, 9); coinM = inst(cg, gm('#ffc62a', .75), 90); gemM = inst(new T.OctahedronGeometry(.2), gm('#3af0d8', 1.1), 40); heartM = inst(hg, gm('#ff3a5a', 1.2), 20); coinM.castShadow = true; orbM = inst(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ color: '#fff' }), 160); orbM.setColorAt(0, new T.Color());
  const b = new Geo(); b.add(G.cone(4), { p: [0, .42, 0], s: [.085, 1.05, .03], col: '#ffb838', col2: '#fff6d0' }); b.add(G.box(), { p: [0, -.12, 0], s: [.26, .05, .07], col: '#c8842c' }); b.add(G.box(), { p: [0, -.27, 0], s: [.045, .26, .045], col: '#8a4a1c' }); b.add(G.cone(4), { p: [0, -.75, 0], r: [Math.PI, 0, 0], s: [.05, .8, .02], col: '#e89a2c', col2: '#6a3a0c' }); bladeMesh = inst(b.build(), new T.MeshBasicMaterial({ color: new T.Color(1.5, 1.4, 1.2), vertexColors: true }), 14);
  p.x = P.x; p.z = P.z; if (!Number.isFinite(p.x + p.z)) p.x = p.z = 0; calc(); p.hp = P.hp > 0 ? Math.min(P.hp, g.st.hp) : g.st.hp; refreshHero(); if (!P.quest) newQuest(); const mob = Math.min(innerWidth, innerHeight) < 700 && (navigator.hardwareConcurrency || 8) <= 4; setQuality(P.opt.q >= 0 ? P.opt.q : mob ? 1 : 2); doRebase(); Wd.streamWorld(p.x, p.z, true); g.snap = 1; UI.init(); addEventListener('resize', resize); requestAnimationFrame(frame);
  addEventListener('visibilitychange', () => { if (document.hidden) save(); Au.suspend(document.hidden); }); addEventListener('pagehide', save); document.documentElement.classList.add('ready');
}
if (window.top === window && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => caches.open('lachong-8')).then(c => c.addAll(['./', 'index.html', 'style.css', 'manifest.json', 'icon-192.png', 'lib/three.module.min.js', ...['util', 'items', 'audio', 'gfx', 'fx3', 'world', 'models', 'hiep', 'hero', 'gear', 'thu', 'tienhoa', 'main', 'ui'].map(n => `js/${n}.js`), ...performance.getEntriesByType('resource').map(r => r.name).filter(n => n.endsWith('.woff2'))])).catch(() => { });
window.__game = { g, p, ap, get P() { return P; }, tick, castSkill, roll, summonBoss, teleport, Wd, It, calc, refreshHero, lookPic, buildBeast, spawn, hurt, UI, R: () => R, start, revive, addXp, gainItem, enterForm, unlockGod, wearGod, godFx, PETS, LOOKS };
try { boot(); } catch (e) { console.error(e); document.getElementById('loadmsg').textContent = 'Thiết bị này không chạy được đồ hoạ WebGL 2. Hãy cập nhật trình duyệt hoặc mở bằng Chrome/Safari mới.'; }

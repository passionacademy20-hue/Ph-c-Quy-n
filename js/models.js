// Nhân vật, quái, trùm: dựng hoàn toàn bằng mã, không dùng tệp mô hình.
import { T, G, Geo, charMat, U, worldMat } from './gfx.js';
import { TAU, lerp } from './util.js';
import { tierCol } from './items.js';
const V = Math.PI / 2;
const mesh = (g, m) => { const o = new T.Mesh(g.build ? g.build() : g, m); o.castShadow = true; return o; };
const grp = (x = 0, y = 0, z = 0, ...c) => { const g = new T.Group(); g.position.set(x, y, z); c.forEach(k => g.add(k)); return g; };
const SK = '#e0a070', SK2 = '#f0bc8c', BR = '#c8893a', BR2 = '#ffd884', RED = '#a8281e', RED2 = '#e04a30', DK = '#2a1a1c';

export function weaponGeo(kind, tier) {
  const g = new Geo(), c = tierCol(tier), gl = tier ? Math.min(1.1, .25 + tier * .14) : 0, bl = tier ? c : '#e8e0c8', w = 1 + Math.min(.5, tier * .06);
  if (kind === 'giao') {
    g.add(G.cyl(1, 1, 7), { p: [0, .35, 0], s: [.045, 2.7, .045], col: '#6b3a22' }); g.add(G.cone(4), { p: [0, 2.05, 0], s: [.17 * w, .85, .05], col: bl, col2: '#ffffff', glow: gl, flat: 1 }); g.add(G.sph(7), { p: [0, 1.62, 0], s: [.12, .1, .12], col: BR2 });
    for (let i = 0; i < 5; i++) g.add(G.cone(4), { p: [Math.cos(i * 1.26) * .09, 1.42, Math.sin(i * 1.26) * .09], r: [Math.PI, 0, 0], s: [.05, .4, .05], col: RED2 });
  } else if (kind === 'riu') {
    g.add(G.cyl(1, 1, 7), { p: [0, .55, 0], s: [.055, 1.9, .055], col: '#5a3220' }); for (const s of tier > 2 ? [1, -1] : [1]) { g.add(G.cyl(1, 1, 14), { p: [0, 1.25, .3 * s], r: [0, 0, V], s: [.46 * w, .07, .34 * w], col: bl, glow: gl }); g.add(G.box(), { p: [0, 1.25, .14 * s], s: [.13, .34, .3], col: BR, col2: BR2 }); } g.add(G.sph(8), { p: [0, 1.52, 0], s: .1, col: BR2 });
  } else if (kind === 'no') {
    g.add(G.box(), { p: [0, .35, 0], s: [.11, 1.15, .13], col: '#6b3a22', col2: '#a86a34' }); g.add(G.tor(.055, 14, Math.PI), { p: [0, .62, 0], s: [.68 * w, .3, .7], col: BR, col2: bl, glow: gl * .5 }); g.add(G.box(), { p: [0, .62, 0], s: [1.34 * w, .018, .018], col: '#fff4d0', glow: gl });
    for (let i = 0; i < Math.min(5, 1 + (tier >> 1)); i++) g.add(G.cone(4), { p: [(i - Math.min(4, tier >> 1) / 2) * .1, 1.05, .08], s: [.04, .32, .04], col: bl, glow: gl });
  } else {
    g.add(G.cyl(1, 1, 7), { p: [0, 0, 0], s: [.045, .34, .045], col: '#4a2018' }); g.add(G.sph(8), { p: [0, -.2, 0], s: .075, col: BR2 }); g.add(G.box(), { p: [0, .2, 0], s: [.09, .08, .4], col: BR, col2: BR2 }); g.add(G.box(), { p: [0, .78, 0], s: [.045, 1.1, .17 * w], col: bl, col2: tier ? c : '#ffffff', glow: gl, flat: 1 }); g.add(G.cone(4), { p: [0, 1.46, 0], r: [0, 0, 0], s: [.032, .3, .12 * w], col: '#ffffff', glow: gl, flat: 1 }); g.add(G.box(), { p: [0, .72, 0], s: [.06, .9, .04], col: '#fff8dc', glow: gl * 1.3 });
  }
  return g;
}

export function buildHero(eq) {
  const m = charMat(), t = s => eq[s] ? eq[s].t : -1, ta = t('armor'), th = t('helm'), tb = t('boots'), ca = ta > 0 ? tierCol(ta) : BR2, root = grp(), body = grp(0, .62, 0); root.add(body);
  const tor = new Geo(), vest = ta < 0 ? '#8e2a1e' : '#6e1f1a';
  tor.add(G.cap(.5, .5), { p: [0, .33, 0], s: [.56, .5, .4], col: vest, col2: '#d2452e' }); tor.add(G.box(), { p: [0, .4, .19], r: [-.08, 0, 0], s: [.13, .42, .04], col: SK2 }); for (const s of [-1, 1]) { tor.add(G.box(), { p: [s * .08, .4, .205], r: [-.08, 0, s * .06], s: [.035, .46, .04], col: BR2, glow: .06 }); tor.add(G.sph(10), { p: [s * .3, .55, 0], s: [.15, .12, .16], col: vest, col2: '#e0563a' }); }
  tor.add(G.cyl(.8, 1, 10), { p: [0, .68, 0], s: [.13, .16, .13], col: SK2 }); tor.add(G.cyl(.62, 1, 14), { p: [0, -.04, 0], s: [.42, .4, .34], col: '#7a1c18', col2: RED2 }); tor.add(G.cyl(1, 1, 14), { p: [0, -.225, 0], s: [.425, .05, .345], col: BR2 }); tor.add(G.tor(.2, 16), { p: [0, .13, 0], r: [V, 0, 0], s: [.29, .24, .3], col: BR2, glow: .08 }); tor.add(G.cyl(1, 1, 12), { p: [0, .13, .27], r: [V, 0, 0], s: [.1, .05, .1], col: '#ffe9b0', glow: .3 }); tor.add(G.box(), { p: [0, -.1, .32], r: [-.24, 0, 0], s: [.2, .4, .03], col: BR2, col2: '#e0a848' }); tor.add(G.box(), { p: [0, -.1, .34], r: [-.24, 0, 0], s: [.1, .3, .03], col: RED });
  if (ta >= 0) { tor.add(G.sph(12), { p: [0, .38, .1], s: [.31, .25, .2], col: BR, col2: ta > 0 ? ca : BR2 }); tor.add(G.cyl(1, 1, 14), { p: [0, .4, .3], r: [V, 0, 0], s: [.13, .05, .13], col: ca, glow: .15 + Math.min(1, ta * .18) }); for (const s of [-1, 1]) { tor.add(G.sph(10), { p: [s * .4, .56, 0], s: [.2, .15, .21], col: BR, col2: ca }); if (ta > 1) tor.add(G.cone(5), { p: [s * .52, .7, 0], r: [0, 0, -s * .7], s: [.07, .36, .1], col: ca, glow: .3 }); } }
  body.add(mesh(tor, m));
  const head = grp(0, .74, 0), h = new Geo(); h.add(G.sph(14), { p: [0, .3, 0], s: [.33, .34, .32], col: SK2 }); h.add(G.sph(12), { p: [0, .38, -.05], s: [.355, .33, .33], col: DK }); h.add(G.sph(10), { p: [0, .72, -.08], s: [.15, .13, .15], col: DK }); h.add(G.tor(.25, 12), { p: [0, .64, -.08], r: [V, 0, 0], s: .1, col: RED2 }); h.add(G.sph(6), { p: [0, .2, .325], s: [.03, .025, .03], col: SK }); h.add(G.box(), { p: [0, .12, .3], s: [.09, .018, .03], col: '#a04a3a' });
  for (const s of [-1, 1]) { h.add(G.sph(8), { p: [s * .125, .27, .3], s: [.05, .075, .03], col: '#241418' }); h.add(G.sph(5), { p: [s * .125 + .015, .3, .325], s: .018, col: '#fff', glow: 1 }); h.add(G.box(), { p: [s * .13, .385, .3], r: [0, 0, s * .2], s: [.13, .03, .03], col: DK }); h.add(G.sph(6), { p: [s * .33, .27, 0], s: [.05, .08, .05], col: SK }); h.add(G.tor(.25, 10), { p: [s * .35, .17, 0], s: .05, col: BR2 }); }
  h.add(G.cyl(1, 1, 16), { p: [0, .42, -.01], s: [.36, .1, .345], col: th > 0 ? tierCol(th) : RED2, glow: th > 1 ? .25 : 0 }); h.add(G.cyl(1, 1, 12), { p: [0, .44, .34], r: [V, 0, 0], s: [.09, .04, .09], col: BR2, glow: .3 });
  if (th >= 0) { const n = Math.min(11, 3 + th * 2), tc = tierCol(th); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .27, l = .72 - Math.abs(a) * .16; h.add(G.sph(6), { p: [Math.sin(a) * l * .75, .52 + Math.cos(a) * l * .62, -.14], r: [-.22, 0, -a], s: [.085, l * .55, .03], col: i % 2 ? '#fff4dc' : RED2, col2: th > 0 ? tc : '#ffffff', glow: th > 2 ? .12 : .03 }); } }
  head.add(mesh(h, m)); body.add(head);
  const arm = s => { const g = new Geo(); g.add(G.cap(.3, 1), { p: [0, -.2, 0], s: [.31, .34, .31], col: SK, col2: SK2 }); g.add(G.sph(8), { p: [0, -.47, 0], s: .115, col: SK2 }); g.add(G.cyl(1, .85, 10), { p: [0, -.32, 0], s: [.125, .17, .125], col: ta >= 0 ? ca : BR, glow: ta > 2 ? .2 : 0 }); return grp(s * .38, .53, 0, mesh(g, m)); };
  const aL = arm(1), aR = arm(-1), w = eq.weapon || { kind: 'kiem', t: 0 }, wp = grp(0, -.46, .04, mesh(weaponGeo(w.kind, w.t), m)); wp.rotation.x = V * .9; aR.add(wp); body.add(aL, aR);
  const leg = s => { const g = new Geo(), c = tb > 0 ? tierCol(tb) : '#6a3c26'; g.add(G.cap(.3, 1), { p: [0, -.24, 0], s: [.36, .3, .36], col: SK, col2: SK2 }); g.add(G.sph(8), { p: [0, -.52, .06], s: [.12, .09, .19], col: c, glow: tb > 2 ? .3 : 0 }); g.add(G.cyl(1, .9, 9), { p: [0, -.4, 0], s: [.13, .2, .13], col: tb >= 0 ? BR : '#6a3c26', col2: c }); return grp(s * .16, .6, 0, mesh(g, m)); };
  const lL = leg(1), lR = leg(-1); root.add(lL, lR);
  const cape = []; let par = grp(0, .56, -.22); body.add(par); for (let i = 0; i < 5; i++) { const g = new Geo(); g.add(G.box(), { p: [0, -.1, 0], s: [.42 + i * .07, .215, .03], col: i === 4 ? BR2 : i % 2 ? RED : '#b83022', glow: i === 4 ? .15 : 0 }); par.add(mesh(g, m)); cape.push(par); if (i < 4) { const n = grp(0, -.2, 0); par.add(n); par = n; } }
  const wings = []; if (ta >= 4) for (const s of [-1, 1]) { const g = new Geo(), n = Math.min(9, 4 + (ta >> 1)); for (let i = 0; i < n; i++) { const a = .1 + i * .24, l = 1.35 - i * .1; g.add(G.sph(6), { p: [s * Math.cos(a) * l * .55, Math.sin(a) * l * .55, -.04 * i], r: [0, 0, s * a - s * V], s: [.09, l * .52, .025], col: ca, col2: '#ffeec0', glow: .22 }); } const p = grp(s * .14, .5, -.28, mesh(g, m)); body.add(p); wings.push(p); }
  root.scale.setScalar(1.22); return { root, body, head, aL, aR, lL, lR, cape, wings, wp, m, kind: w.kind };
}
export function animHero(h, s, dt) {
  // s: {t, spd 0..1, atk 0..1|-1, combo, roll 0..1|-1, cast 0..1|-1, dead}
  const w = s.t * 11, k = s.spd, L = (o, p, v, r = 14) => { o[p] += (v - o[p]) * Math.min(1, dt * r); };
  let bx = k * .2, by = 0, aRx = -Math.sin(w) * .8 * k + Math.sin(s.t * 2) * .05, aRz = -.18, aLx = Math.sin(w) * .8 * k, aLz = .18, rx = 0, wx = V * .9; const hop = Math.abs(Math.sin(w)) * .09 * k + Math.sin(s.t * 2.4) * .015 * (1 - k);
  if (h.kind === 'no' && s.atk < 0) { aRx -= .5; wx += .4; }
  if (s.atk >= 0) {
    const p = s.atk, e = p < .3 ? p / .3 : 1, f = p < .3 ? 0 : Math.min(1, (p - .3) / .25);
    if (h.kind === 'giao') { aRx = lerp(-.6 * e, -1.6, f); by = lerp(-.6 * e, .5, f); bx = f * .35; }
    else if (h.kind === 'no') { aRx = -1.55 + (f && 1 - f) * .3; aLx = -1.35; by = .15; }
    else if (h.kind === 'riu' || s.combo === 2) { aRx = lerp(-2.9 * e, -.2, f); bx = lerp(-.2 * e, .5, f); }
    else { const d = s.combo ? -1 : 1; aRx = -1.45; aRz = lerp(-.5 * d * e, .6 * d, f) - .2; by = lerp(-.95 * d * e, 1 * d, f); }
  }
  if (s.atk >= 0) wx = h.kind === 'riu' || (s.combo === 2 && h.kind === 'kiem') ? V * 1.35 : V * 1.9;
  if (s.cast >= 0) { wx = V * 1.9; aRx = aLx = -2.7 + s.cast * 1.6; aRz = -.4; aLz = .4; bx = -.12; }
  if (s.roll >= 0) { rx = s.roll * TAU; aRx = aLx = -1; }
  const q = s.atk >= 0 || s.cast >= 0 ? 32 : 14; L(h.body.rotation, 'x', bx, q); L(h.body.rotation, 'y', by, q); L(h.aR.rotation, 'x', aRx, q); L(h.aR.rotation, 'z', aRz, q); L(h.aL.rotation, 'x', aLx, q); L(h.aL.rotation, 'z', aLz, q);
  L(h.wp.rotation, 'x', wx, q); h.lL.rotation.x = -Math.sin(w) * .85 * k; h.lR.rotation.x = Math.sin(w) * .85 * k; h.body.position.y = .62 + hop; h.head.rotation.y = -h.body.rotation.y * .7; h.head.rotation.x = -h.body.rotation.x * .5;
  h.root.rotation.x = s.dead ? Math.max(-V, h.root.rotation.x - dt * 5) : rx; h.root.userData.lift = s.roll >= 0 ? Math.sin(s.roll * Math.PI) * .6 : 0;
  h.cape.forEach((c, i) => { c.rotation.x = (i ? 0 : .12) + k * (i ? .1 : .75) + Math.sin(s.t * (4 + k * 6) - i * .9) * (.05 + k * .07); }); h.wings.forEach((g, i) => { const f = Math.sin(s.t * (3 + k * 5)) * .28; g.rotation.y = (i ? 1 : -1) * (f - .25); });
}

// ---------- Quái ----------
const gc = {}; const geo = (k, f) => gc[k] || (gc[k] = f().map(g => g.build()));
const eyes = (g, x, y, z, s, c = '#fff27a') => { for (const d of [-1, 1]) g.add(G.sph(7), { p: [d * x, y, z], s: [s, s * 1.25, s * .5], col: c, glow: 1.3 }); };
const DEF = {
  fox(c) {
    const b = new Geo(), h = new Geo(), l = new Geo(), t = new Geo(); b.add(G.sph(10), { p: [0, .55, 0], s: [.26, .27, .5], col: c, col2: '#fff0dc' }); b.add(G.sph(8), { p: [0, .56, .34], s: [.2, .22, .16], col: '#fff4e4' });
    h.add(G.sph(10), { s: [.25, .23, .25], col: c }); h.add(G.cone(8), { p: [0, -.06, .3], r: [V, 0, 0], s: [.12, .3, .1], col: '#fff0dc' }); h.add(G.sph(6), { p: [0, -.04, .45], s: .04, col: DK }); for (const s of [-1, 1]) h.add(G.cone(5), { p: [s * .15, .26, -.02], r: [0, 0, -s * .2], s: [.09, .26, .07], col: c, col2: DK }); eyes(h, .11, .04, .21, .04);
    l.add(G.cyl(1, .7, 6), { p: [0, -.18, 0], s: [.07, .4, .07], col: DK, col2: c }); t.add(G.sph(8), { p: [0, .12, -.36], r: [.4, 0, 0], s: [.14, .16, .42], col: c }); t.add(G.sph(7), { p: [0, .3, -.72], r: [.4, 0, 0], s: [.11, .12, .2], col: '#fff6e8' }); return [b, h, l, t];
  },
  stump(c) {
    const b = new Geo(), h = new Geo(), l = new Geo(), a = new Geo(); b.add(G.cyl(.8, 1.05, 9), { p: [0, .72, 0], s: [.44, 1.1, .4], col: '#5a3a2a', col2: '#8a6040', flat: 1 }); eyes(b, .15, .86, .37, .075, '#ffd23a'); b.add(G.sph(8), { p: [0, .6, .36], s: [.2, .07, .08], col: '#ff8a20', glow: .8 }); b.add(G.cone(5), { p: [0, .74, .46], r: [V, 0, 0], s: [.06, .26, .06], col: '#6a4430' });
    for (let i = 0; i < 6; i++) { const x = i * TAU / 6; h.add(G.ico(1), { p: [Math.cos(x) * .34, .1 + (i % 2) * .12, Math.sin(x) * .34], s: .32, col: c, col2: '#e4f08a' }); } h.add(G.ico(1), { p: [0, .35, 0], s: .36, col: c, col2: '#e4f08a' });
    l.add(G.cyl(1, .7, 6), { p: [0, -.15, 0], s: [.15, .4, .15], col: '#4a2e22' }); a.add(G.cyl(.7, 1, 6), { p: [0, -.36, 0], s: [.1, .72, .1], col: '#6a4430' }); a.add(G.dod(), { p: [0, -.75, 0], s: .2, col: '#7a5238', flat: 1 }); return [b, h, l, a];
  },
  crab(c) {
    const b = new Geo(), h = new Geo(), l = new Geo(), a = new Geo(); b.add(G.sph(12), { p: [0, .48, 0], s: [.56, .32, .44], col: '#ffe0bc', col2: c }); for (let i = 0; i < 5; i++) b.add(G.cone(5), { p: [(i - 2) * .2, .76 - Math.abs(i - 2) * .06, -.1], s: [.07, .2, .07], col: '#fff0dc' });
    for (const s of [-1, 1]) { h.add(G.cyl(1, 1, 5), { p: [s * .16, .1, 0], s: [.03, .26, .03], col: c }); h.add(G.sph(7), { p: [s * .16, .25, 0], s: .085, col: '#fffbe0', glow: .4 }); h.add(G.sph(6), { p: [s * .16, .25, .06], s: .045, col: DK }); }
    for (let i = 0; i < 3; i++) { l.add(G.cyl(1, .4, 5), { p: [.16, 0, (i - 1) * .2], r: [0, 0, .9], s: [.05, .5, .05], col: c }); l.add(G.cyl(1, .3, 5), { p: [.42, -.24, (i - 1) * .22], r: [0, 0, .15], s: [.04, .42, .04], col: DK, col2: c }); }
    a.add(G.cyl(1, 1, 6), { p: [0, 0, .18], r: [V, 0, 0], s: [.07, .36, .07], col: c }); a.add(G.sph(9), { p: [0, .03, .48], s: [.2, .16, .26], col: '#ffe0bc', col2: c }); for (const s of [-1, 1]) a.add(G.cone(6), { p: [s * .1, .03, .76], r: [V, 0, s * -.2], s: [.07, .32, .07], col: '#fff0dc' }); return [b, h, l, a];
  },
  golem(c) {
    const b = new Geo(), h = new Geo(), l = new Geo(), a = new Geo(), S1 = '#5c5664', S2 = '#a49cac'; b.add(G.dod(), { p: [0, 1.05, 0], s: [.56, .5, .42], col: S1, col2: S2, flat: 1 }); b.add(G.oct(), { p: [0, 1.05, .4], s: [.17, .24, .1], col: c, glow: 1.1, flat: 1 }); b.add(G.dod(), { p: [0, .62, 0], s: [.32, .26, .28], col: S1, flat: 1 });
    for (const s of [-1, 1]) b.add(G.cone(5), { p: [s * .4, 1.5, -.1], r: [-.2, 0, -s * .4], s: [.13, .5, .13], col: c, glow: .5, flat: 1 }); h.add(G.dod(), { s: [.26, .23, .25], col: S1, col2: S2, flat: 1 }); eyes(h, .1, .02, .22, .05, c); l.add(G.dod(), { p: [0, -.22, 0], s: [.2, .3, .22], col: S1, flat: 1 }); a.add(G.dod(), { p: [0, -.2, 0], s: [.18, .28, .18], col: S2, flat: 1 }); a.add(G.dod(), { p: [0, -.62, .04], s: [.27, .26, .27], col: S1, col2: S2, flat: 1 }); a.add(G.ico(0), { p: [0, -.4, 0], s: .14, col: c, glow: .7, flat: 1 }); return [b, h, l, a];
  },
  wisp(c) {
    const b = new Geo(), h = new Geo(), l = new Geo(); b.add(G.sph(12), { p: [0, 1.15, 0], s: [.36, .4, .36], col: '#fffdf0', col2: c, glow: .3 }); b.add(G.cone(10), { p: [0, .72, 0], r: [Math.PI, 0, 0], s: [.33, .7, .33], col: c, col2: '#fff', glow: .5, sway: .8 }); for (let i = 0; i < 3; i++) b.add(G.cone(6), { p: [(i - 1) * .17, 1.6 + (i === 1 ? .14 : 0), 0], r: [0, 0, (1 - i) * .3], s: [.12, .5, .12], col: c, glow: .9, sway: 1 });
    for (const s of [-1, 1]) b.add(G.sph(7), { p: [s * .13, 1.18, .32], s: [.06, .1, .04], col: '#1a0c20' }); b.add(G.sph(7), { p: [0, 1, .33], s: [.06, .05, .03], col: '#1a0c20' }); l.add(G.sph(7), { s: .1, col: c, glow: 1.2 }); return [b, h, l];
  },
  ogre(c) {
    const b = new Geo(), h = new Geo(), l = new Geo(), a = new Geo(), w = new Geo(); b.add(G.sph(14), { p: [0, 1.1, .06], s: [.72, .72, .64], col: '#a8c468', col2: c }); b.add(G.sph(12), { p: [0, 1.62, -.02], s: [.72, .42, .5], col: c }); b.add(G.cyl(.8, 1, 12), { p: [0, .66, .03], s: [.68, .4, .6], col: '#7a4a28', col2: '#c88a48' }); b.add(G.tor(.13, 18), { p: [0, .86, .04], r: [V, 0, 0], s: [.71, .64, .6], col: BR2 }); for (let i = 0; i < 5; i++) b.add(G.sph(7), { p: [(i - 2) * .2, 1.55 - (2 - Math.abs(i - 2)) * .07, .5], s: .09, col: '#fff0d8' });
    h.add(G.sph(12), { p: [0, .2, 0], s: [.4, .38, .38], col: c, col2: '#a4c45c' }); h.add(G.sph(8), { p: [0, .02, .26], s: [.3, .15, .2], col: c }); for (const s of [-1, 1]) { h.add(G.cone(7), { p: [s * .3, .56, 0], r: [0, 0, -s * .5], s: [.11, .52, .11], col: '#fff0d0', col2: '#c86a30' }); h.add(G.cone(6), { p: [s * .17, .14, .43], s: [.055, .24, .055], col: '#fffbe8' }); h.add(G.cone(5), { p: [s * .46, .24, 0], r: [0, 0, -s * 1.4], s: [.1, .34, .06], col: c }); } eyes(h, .15, .3, .34, .07, '#ff4a20'); h.add(G.sph(8), { p: [0, .18, .4], s: [.11, .08, .1], col: '#e08a6a' }); for (let i = 0; i < 5; i++) h.add(G.cone(5), { p: [0, .56 - i * .06, -.1 - i * .1], r: [-.4 - i * .25, 0, 0], s: [.1, .36, .1], col: '#d8401c' });
    l.add(G.cyl(1, .85, 9), { p: [0, -.2, 0], s: [.24, .5, .24], col: c }); l.add(G.sph(8), { p: [0, -.46, .1], s: [.24, .13, .33], col: c }); a.add(G.cap(.3, 1), { p: [0, -.36, 0], s: [.62, .5, .62], col: c, col2: '#a4c45c' }); a.add(G.sph(9), { p: [0, -.8, 0], s: .22, col: c }); a.add(G.cyl(1, 1, 9), { p: [0, -.62, 0], s: [.21, .14, .21], col: BR2 }); w.add(G.cyl(1, .45, 9), { p: [0, .75, 0], s: [.27, 1.7, .27], col: '#4a2a1a', col2: '#8a5630' }); for (let i = 0; i < 9; i++) w.add(G.cone(5), { p: [Math.cos(i * 2.1) * .27, .85 + i * .08, Math.sin(i * 2.1) * .27], r: [Math.sin(i * 2.1) * V, 0, -Math.cos(i * 2.1) * V], s: [.07, .24, .07], col: '#ffe0a0' }); return [b, h, l, a, w];
  },
  nine() {
    const b = new Geo(), h = new Geo(), l = new Geo(), t = new Geo(), W2 = '#fff6f0', P = '#ff9ac8'; b.add(G.sph(12), { p: [0, .72, 0], s: [.32, .32, .62], col: P, col2: W2 }); for (let i = 0; i < 7; i++) b.add(G.cone(6), { p: [Math.cos(i * .9) * .2, .76 + Math.sin(i * .9) * .2, .42], r: [2, 0, Math.cos(i * .9) * .5], s: [.13, .4, .1], col: W2 });
    h.add(G.sph(12), { s: [.29, .27, .28], col: W2 }); h.add(G.cone(8), { p: [0, -.07, .34], r: [V, 0, 0], s: [.13, .36, .1], col: W2 }); h.add(G.sph(6), { p: [0, -.05, .53], s: .04, col: '#c8306a' }); for (const s of [-1, 1]) { h.add(G.cone(5), { p: [s * .17, .34, -.03], r: [0, 0, -s * .2], s: [.1, .4, .07], col: W2, col2: P }); h.add(G.sph(5), { p: [s * .22, -.04, .2], s: [.02, .03, .08], col: '#ff3a7a', glow: .7 }); } eyes(h, .13, .05, .24, .05, '#ff5a9a'); h.add(G.oct(), { p: [0, .17, .25], s: [.05, .09, .04], col: '#ff5a9a', glow: 1.4 });
    l.add(G.cyl(1, .6, 7), { p: [0, -.26, 0], s: [.09, .56, .09], col: P, col2: W2 }); t.add(G.sph(8), { p: [0, 0, -.4], s: [.12, .13, .46], col: W2 }); t.add(G.sph(8), { p: [0, .13, -.92], r: [.35, 0, 0], s: [.17, .18, .36], col: W2 }); t.add(G.sph(8), { p: [0, .3, -1.22], r: [.6, 0, 0], s: [.12, .13, .24], col: P, glow: .8 }); return [b, h, l, t];
  },
  naga(c) {
    const h = new Geo(), s = new Geo(), t = new Geo(); h.add(G.sph(12), { p: [0, 0, 0], s: [.46, .4, .56], col: c, col2: '#3fd8b0' }); h.add(G.box(), { p: [0, -.06, .6], s: [.44, .22, .56], col: c, col2: '#5ae8c0' }); h.add(G.box(), { p: [0, -.24, .52], r: [.2, 0, 0], s: [.36, .1, .5], col: '#ffd8b0' }); for (const d of [-1, 1]) { h.add(G.cone(6), { p: [d * .24, .48, -.3], r: [-.9, 0, -d * .25], s: [.1, .85, .1], col: '#ffe0a0', col2: '#ff9a40' }); h.add(G.sph(7), { p: [d * .14, .08, .86], s: .07, col: c }); h.add(G.cone(4), { p: [d * .5, -.02, -.2], r: [-1.2, 0, -d * .8], s: [.16, .6, .05], col: '#ff6a4a' }); for (let i = 0; i < 3; i++) h.add(G.cone(4), { p: [d * .18, -.18, .5 + i * .14], r: [Math.PI, 0, 0], s: [.035, .14, .035], col: '#fff' }); h.add(G.cyl(.4, 1, 5), { p: [d * .4, -.05, .95], r: [V, 0, d * -.7], s: [.03, .8, .03], col: '#ffd070', glow: .4 }); } eyes(h, .3, .16, .32, .09, '#ffe03a');
    s.add(G.sph(10), { s: [.42, .38, .46], col: c, col2: '#58f0c8' }); s.add(G.sph(8), { p: [0, -.12, 0], s: [.32, .32, .44], col: '#ffe4b8' }); s.add(G.cone(4), { p: [0, .46, -.05], r: [-.35, 0, 0], s: [.09, .5, .22], col: '#ff7a3a', glow: .25 }); t.add(G.cone(4), { p: [0, 0, -.35], r: [-V, 0, 0], s: [.36, .9, .1], col: '#ff7a3a', glow: .4 }); return [h, s, t];
  },
};
export function buildMob(type, col) {
  const g = geo(type + col, () => DEF[type](col)), m = charMat(), root = grp(), o = { root, m, type, legs: [], arms: [] }, M = i => mesh(g[i], m), add = (i, x, y, z, k) => { const p = grp(x, y, z, M(i)); root.add(p); if (k) o[k].push(p); return p; };
  o.body = add(0, 0, 0, 0);
  if (type === 'fox' || type === 'nine') { const y = type === 'fox' ? .4 : .54, z = type === 'fox' ? .28 : .36; o.head = add(1, 0, type === 'fox' ? .82 : 1.12, type === 'fox' ? .5 : .66); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) add(2, a * .15, y, b * z, 'legs'); o.tails = []; const n = type === 'fox' ? 1 : 9; for (let i = 0; i < n; i++) { const t = add(3, 0, type === 'fox' ? .58 : .8, type === 'fox' ? -.4 : -.5); t.userData = { a: (i - (n - 1) / 2) * .27 }; o.tails.push(t); } }
  if (type === 'stump') { o.head = add(1, 0, 1.25, 0); add(2, .2, .3, 0, 'legs'); add(2, -.2, .3, 0, 'legs'); add(3, .46, 1, 0, 'arms'); add(3, -.46, 1, 0, 'arms'); }
  if (type === 'golem') { o.head = add(1, 0, 1.66, .08); add(2, .24, .52, 0, 'legs'); add(2, -.24, .52, 0, 'legs'); add(3, .62, 1.3, 0, 'arms'); add(3, -.62, 1.3, 0, 'arms'); }
  if (type === 'crab') { o.head = add(1, 0, .7, .28); add(2, .4, .42, 0, 'legs'); const l = add(2, -.4, .42, 0, 'legs'); l.rotation.y = Math.PI; add(3, .42, .5, .3, 'arms'); add(3, -.42, .5, .3, 'arms'); }
  if (type === 'wisp') { o.orbs = [0, 1, 2].map(() => add(2, 0, 1.1, 0)); }
  if (type === 'ogre') { o.head = add(1, 0, 1.92, .16); add(2, .32, .58, 0, 'legs'); add(2, -.32, .58, 0, 'legs'); add(3, .82, 1.72, 0, 'arms'); const r = add(3, -.82, 1.72, 0, 'arms'), w = grp(0, -.8, .05, M(4)); w.rotation.x = V * .9; r.add(w); }
  if (type === 'naga') { o.segs = []; for (let i = 0; i < 15; i++) { const s = M(i === 14 ? 2 : 1); s.userData.s = i < 3 ? .95 + i * .04 : 1.05 * (1 - (i - 3) / 15); o.segs.push(s); } }
  return o;
}
export function animMob(o, s, dt) {
  // s: {t, mv 0..1, wind 0..1, act}
  const w = s.t * 9, k = s.mv, y = o.type; o.root.rotation.z = 0;
  if (y === 'fox' || y === 'nine') { o.legs.forEach((l, i) => { l.rotation.x = s.act ? (i < 2 ? -1 : 1) : Math.sin(w * 1.5 + (i === 0 || i === 3 ? 0 : Math.PI)) * .8 * k; }); o.body.position.y = Math.abs(Math.sin(w * 1.5)) * .06 * k - s.wind * .12; o.head.rotation.x = s.wind * .3; o.tails.forEach((t, i) => { const a = t.userData.a; t.rotation.set(.75 - Math.abs(a) * .45 + Math.sin(s.t * 2.6 + i) * .12 + s.wind * .4, a + Math.sin(s.t * 2 + i * .7) * .14, 0); }); }
  else if (y === 'stump' || y === 'golem' || y === 'ogre') { o.legs.forEach((l, i) => l.rotation.x = Math.sin(w + i * Math.PI) * .6 * k); o.root.rotation.z = Math.sin(w) * .06 * k; const up = s.act ? -.5 : s.wind ? -2.7 * Math.min(1, s.wind * 1.7) : 0; o.arms.forEach((a, i) => { const tg = s.wind || s.act ? up : Math.sin(w + i * Math.PI + Math.PI) * .5 * k + Math.sin(s.t * 1.5 + i) * .06; a.rotation.x += (tg - a.rotation.x) * Math.min(1, dt * (s.act ? 30 : 10)); a.rotation.z = (i ? -1 : 1) * .16; }); o.head.rotation.y = Math.sin(s.t * .9) * .15; }
  else if (y === 'crab') { o.legs.forEach((l, i) => { l.rotation.x = Math.sin(w * 1.6 + i * 2) * .2 * k; l.position.y = .42 + Math.sin(w * 1.6 + i * Math.PI) * .04 * k; }); o.arms.forEach((a, i) => { a.rotation.y = (i ? -1 : 1) * (.25 + Math.sin(s.t * 3) * .1 + s.wind * .6); a.rotation.x = -s.wind * .8; }); }
  else if (y === 'wisp') { o.body.position.y = Math.sin(s.t * 2.4) * .14; o.body.scale.setScalar(1 + s.wind * .3); o.orbs.forEach((b, i) => { const a = s.t * 2.2 + i * TAU / 3; b.position.set(Math.cos(a) * .62, 1.05 + Math.sin(s.t * 3 + i) * .18, Math.sin(a) * .62); }); }
  else if (y === 'naga') { o.body.rotation.x = -s.wind * .5; }
}

// ---------- Vật thể trong thế giới ----------
const objM = () => charMat(); let oM;
export function buildPoi(k) {
  oM = oM || objM(); const g = new Geo(), r = grp();
  if (k === 'chest') { g.add(G.box(), { p: [0, .3, 0], s: [1.1, .55, .72], col: '#7a2018', col2: '#b83a28' }); for (const x of [-.45, 0, .45]) g.add(G.box(), { p: [x, .3, 0], s: [.11, .6, .77], col: BR, col2: BR2 }); r.add(mesh(g, oM)); const l = new Geo(); l.add(G.cyl(1, 1, 12), { p: [0, 0, .36], r: [0, 0, V], s: [.37, 1.1, .37], col: '#a83024' }); for (const x of [-.45, 0, .45]) l.add(G.cyl(1, 1, 12), { p: [x, 0, .36], r: [0, 0, V], s: [.4, .11, .4], col: BR2 }); l.add(G.cyl(1, 1, 10), { p: [0, -.02, .76], r: [V, 0, 0], s: [.13, .07, .13], col: '#ffe9a0', glow: .5 }); const lid = grp(0, .58, -.36, mesh(l, oM)); r.add(lid); r.userData.lid = lid; const c = new Geo(); c.add(G.sph(8), { p: [0, .52, 0], s: [.44, .16, .26], col: '#ffcf4a', glow: .8 }); r.add(mesh(c, oM)); }
  else if (k === 'shrine') { g.add(G.box(), { p: [0, .2, 0], s: [1.7, .4, 1.4], col: '#7c7a70', flat: 1 }); for (const x of [-.6, .6]) for (const z of [-.42, .42]) g.add(G.cyl(1, 1, 8), { p: [x, 1.05, z], s: [.08, 1.35, .08], col: '#b83022' }); for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { g.add(G.box(), { p: [s * (.42 - i * .1), 1.95 + i * .42, 0], r: [0, 0, -s * .55], s: [1.12 - i * .4, .1, 1.7 - i * .5], col: '#a83a24', col2: '#e07038' }); g.add(G.cone(5), { p: [s * (.98 - i * .3), 1.78 + i * .52, 0], r: [0, 0, -s * .8], s: [.09, .4, .5], col: BR2 }); } g.add(G.oct(), { p: [0, 1.1, 0], s: [.2, .34, .2], col: '#5af0c0', glow: 1.4, flat: 1 }); g.add(G.cyl(1, .7, 10), { p: [0, .56, 0], s: [.34, .3, .34], col: BR, col2: BR2 }); r.add(mesh(g, oM)); }
  return r;
}
export function dragonHead() { const g = new Geo(), c = '#ff9a20'; g.add(G.sph(10), { s: [.42, .36, .5], col: c, col2: '#fff0a0', glow: .8 }); g.add(G.box(), { p: [0, -.02, .55], s: [.38, .22, .5], col: c, col2: '#fff0a0', glow: .8 }); for (const s of [-1, 1]) { g.add(G.cone(6), { p: [s * .22, .42, -.3], r: [-1, 0, -s * .2], s: [.09, .8, .09], col: '#fff0c0', glow: 1 }); g.add(G.sph(6), { p: [s * .26, .14, .3], s: .09, col: '#ffffff', glow: 2 }); g.add(G.cone(4), { p: [s * .5, 0, -.2], r: [-1.2, 0, -s * .8], s: [.14, .6, .05], col: '#ff4a10', glow: 1 }); } return mesh(g, charMat()); }

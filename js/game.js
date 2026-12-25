/* Điều phối: ván cờ, diễn hoạt di chuyển và đòn đánh, máy đi, điều khiển, giao diện. */
{
  const $ = id => document.getElementById(id), T = THREE, PI = Math.PI, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = makeStage($('view')), fx = makeFX(stage.scene), V = fx.V, rnd = fx.rnd;
  const KEY = 'cotuong3d', NAME = XQ.NAMES, SIDE = { 1: 'Đỏ', '-1': 'Đen' };
  const HAN = { 1: ['', '帥', '仕', '相', '傌', '俥', '炮', '兵'], '-1': ['', '將', '士', '象', '馬', '車', '砲', '卒'] };
  const LEVEL = { de: { depth: 2, noise: 70, ms: 400 }, vua: { depth: 5, noise: 14, ms: 900 }, kho: { ms: 2800 } };
  const cfg = { mode: 'may', level: 'vua', side: '1', label: 'viet', speed: '1', cine: !calm, sound: true, gfx: 'auto', music: 'cam', vol: .6 };
  let game = new XQ.Game(), units = Array(90).fill(null), sel = -1, busy = false, started = false, cursor = -1, now = 0, hintMove = -1, moveList = [];
  const store = v => { try { if (v === undefined) return JSON.parse(localStorage.getItem(KEY) || '{}'); localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { return {}; } };
  const state = () => ({ cfg: { ...cfg }, moves: game.log.map(e => e.m), started, quit: game.quit || null });
  const save = () => store(state());

  // ---------- Nhịp thời gian: tween chạy theo đồng hồ trận đánh, có quay chậm ----------
  let tweens = [], slow = { v: 1, t: 0 };
  const lin = q => q, io = q => q * q * (3 - 2 * q), out = q => 1 - (1 - q) ** 3;
  const tw = (d, fn, e = io) => new Promise(ok => tweens.push({ t: 0, d: Math.max(d, .001), fn, e, ok }));
  const wait = d => tw(d, () => {}), hold = (v, t) => { slow = { v, t }; };
  const shake = a => { if (!calm) stage.shake.a = Math.max(stage.shake.a, a); };

  // ---------- Nhãn tên quân ----------
  const labels = {};
  function labelTex(type, side) {
    const k = cfg.label + type * side; if (labels[k]) return labels[k];
    const c = document.createElement('canvas'), viet = cfg.label === 'viet'; c.width = viet ? 512 : 256; c.height = 256; const g = c.getContext('2d'), w = c.width / 2; g.scale(2, 2);
    g.fillStyle = side > 0 ? '#7a2114' : '#232c3c'; g.strokeStyle = side > 0 ? '#c9a06a' : '#97a7b0'; g.lineWidth = 5; g.beginPath(); g.roundRect(8, 14, w - 16, 100, 14); g.fill(); g.stroke();
    g.fillStyle = '#f3e6cd'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = viet ? '800 62px "Be Vietnam Pro", system-ui, sans-serif' : '700 74px "Noto Serif TC", "Songti TC", "KaiTi", serif'; g.fillText(viet ? NAME[type] : HAN[side][type], w / 2, 68);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return (labels[k] = t);
  }
  const TOP = [0, 2.5, 2.1, 2.55, 2.55, 2.15, 1.85, 2.0];
const discGeo = {}; for (const s of [1, -1]) { const q = Army.SIDE[s]; discGeo[s] = [0, 1, 2].map(() => Army.merge([[Army.S.cyl(.8, .87, .12, 32), q.main, [0, .06, 0]], [Army.S.cyl(.7, .7, .035, 32), q.trim, [0, .125, 0]], [Army.S.cyl(.62, .62, .012, 28), q.dark, [0, .145, 0]]], s, [1, 1, 1], 2.2)); }

  function spawn(type, side, i) {
    const u = Army.make(type, side); u.i = i; u.y0 = .15;
    u.disc = new T.Mesh(discGeo[side][i % 3], Army.material); u.disc.rotation.y = i; u.disc.receiveShadow = u.disc.castShadow = true; u.root.add(u.disc);
    u.tag = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })); u.tag.position.y = TOP[type]; u.tag.renderOrder = 8; u.root.add(u.tag); retag(u);
    u.root.position.copy(stage.at(i)); u.root.rotation.y = side > 0 ? PI : 0; stage.scene.add(u.root); return u;
  }
  function retag(u) { u.tag.visible = cfg.label !== 'tat'; if (u.tag.visible) { u.tag.material.map = labelTex(u.type, u.side); u.tag.material.needsUpdate = true; const k = stage.view.tall ? 1.45 : .88; u.tag.scale.set((cfg.label === 'viet' ? .98 : .56) * k, (cfg.label === 'viet' ? .49 : .56) * k, 1); } }
  let extras = []; // quân đang bị hạ, không còn trên bàn
  function rebuild() {
    tweens = []; busy = false; slow.t = 0; fx.clear(); stage.cine.k = 0; stage.shake.a = 0; stopAI(); hintMove = -1;
    for (const u of [...units, ...extras]) if (u) { stage.scene.remove(u.root); u.tag.material.dispose(); }
    extras = []; units = Array.from(game.b, (p, i) => (p ? spawn(Math.abs(p), Math.sign(p), i) : null)); select(-1); refresh();
  }

  // ---------- Dấu trên bàn ----------
  const plane = new T.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const mark = (c, body, size) => { const m = new T.Mesh(plane, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new T.Color(c).convertLinearToSRGB() } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u; uniform float t; uniform vec3 c; void main(){ float d=length(u),a=atan(u.y,u.x),f=0.; ${body} gl_FragColor=vec4(c,f);}` })); m.scale.setScalar(size); m.position.y = .055; m.renderOrder = 3; m.visible = false; stage.scene.add(m); return m; };
  const DOT = 'float p=.5+.5*sin(t*4.); f=smoothstep(.42+.05*p,.3,d)+smoothstep(.09,.02,abs(d-.62-.06*p))*.8;', AIMR = 'float k=smoothstep(.13,.05,abs(d-.84)); f=k*step(.25,abs(sin(a*2.+t*1.6)))+smoothstep(1.,.2,d)*(.35+.2*sin(t*6.));';
  const dots = Array.from({ length: 20 }, () => mark(0x0fd6b0, DOT, .95)), aims = Array.from({ length: 10 }, () => mark(0xff2a12, AIMR, 2.15));
  const selM = mark(0xffe07a, 'f=smoothstep(.09,.02,abs(d-.88))*(.65+.35*sin(a*6.-t*5.))+smoothstep(.9,.5,d)*.3;', 2.15), chkM = mark(0xff1a0a, 'float q=fract(t*.9); f=smoothstep(.12,.0,abs(d-q))*(1.-q)*1.2+smoothstep(1.,.3,d)*.5;', 3.2);
  const CORNER = 'vec2 q=abs(u); float m=max(q.x,q.y); f=smoothstep(.0,.02,m-.82)*step(m,.94)*step(.5,min(q.x,q.y))*.95;', from = mark(0xffffff, CORNER, 1.9), to = mark(0xffe07a, CORNER, 1.98), curM = mark(0xffffff, CORNER, 2.1), hA = mark(0x3ff0ff, AIMR, 2.2), hB = mark(0x3ff0ff, AIMR, 2.2);
  const put = (m, i) => { m.visible = i >= 0; if (i >= 0) { m.position.x = stage.px(i); m.position.z = stage.pz(i); } };

  function select(i) {
    sel = i; moveList = i >= 0 ? game.legal(i) : []; put(selM, i); let a = 0, b = 0;
    dots.forEach(m => (m.visible = false)); aims.forEach(m => (m.visible = false));
    for (const m of moveList) { const t = m % 90; if (game.b[t]) put(aims[a++], t); else put(dots[b++], t); }
  }
  const human = () => started && !game.result && (cfg.mode === 'hai' || (cfg.mode === 'may' && game.turn === +cfg.side));

  // ---------- Di chuyển ----------
  const SPEED = [0, 4.6, 5.6, 4.6, 8.4, 9.5, 5.8, 5.6], STRIDE = [0, 2.3, 2.6, 1.8, 2.5, 2.6, 2.8, 2.7], STOP = [0, 1.35, 1.7, 1.5, 1.5, 1.85, 0, 1.3], ATK = [0, 1.5, 1.6, 1.35, 1.2, 1.05, 1.3, .95];
  const FOOT = [0, 'step', 'step', 'stomp', 'hoof', 'hoof', 'wheel', 'step'];
  const turn = (u, yaw, d = .18) => { const a = u.root.rotation.y; let k = (yaw - a) % (2 * PI); if (k > PI) k -= 2 * PI; if (k < -PI) k += 2 * PI; return Math.abs(k) < .02 ? Promise.resolve() : tw(d, q => { u.root.rotation.y = a + k * q; }); };
  const yawOf = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

  async function run(u, pts, hop) {
    const curve = pts.length > 2 ? new T.CatmullRomCurve3(pts, false, 'catmullrom', .35) : new T.LineCurve3(pts[0], pts[pts.length - 1]), len = curve.getLength(), d = Math.min(1.9, len / SPEED[u.type] + .18), p = V(), tan = V(); let foot = Math.floor(u.phase / PI), last = 0, wet = false;
    await turn(u, yawOf(pts[0], curve.getPointAt(Math.min(.15, 1))), .16);
    if (u.type === 4 && len > 3) Sound.play('neigh');
    await tw(d, q => {
      const s = .75 * q + .25 * io(q); curve.getPointAt(Math.min(1, s), p); curve.getTangentAt(Math.min(.999, s), tan);
      u.run = Math.min(1, q * 7, (1 - q) * 7 + .001); u.phase += (s - last) * len * STRIDE[u.type]; last = s;
      u.root.position.set(p.x, hop ? hop(s, p) : 0, p.z); u.root.rotation.y = Math.atan2(tan.x, tan.z);
      const f = Math.floor(u.phase / PI);
      if (f !== foot && u.root.position.y < .2) { foot = f; Sound.play(FOOT[u.type]); const w = Math.abs(p.z) < .85; if (w) { if (!wet) { wet = true; Sound.play('splash'); } for (let i = 0; i < 12; i++) fx.glow.add({ p: V(p.x + rnd(.4), .1, p.z + rnd(.4)), v: V(rnd(1.4), rnd(1.5, 3.6), rnd(1.4)), c: 0x9fe8ee, l: .55, s: .16, g: 9 }); } else fx.dust(p, 0xc9a67c, u.type === 3 ? 7 : 3, 1, u.type === 3 ? .8 : .5); if (u.type === 3) shake(.05); }
    }, lin);
    u.run = 0; u.root.position.y = 0; u.root.position.copy(pts[pts.length - 1]);
  }

  // ---------- Đòn đánh ----------
  const chest = v => V(v.root.position.x, .9, v.root.position.z);
  function kill(v, push, power, spin) { const p = chest(v); fx.shatter(v, push, power, spin); fx.soul(p, v.side > 0 ? 0xffb35a : 0x5ae6ff); extras = extras.filter(x => x !== v); v.tag.material.dispose(); Sound.play('crumble'); }
  const petals = (p, n) => { for (let i = 0; i < n; i++) fx.smoke.add({ p, v: V(rnd(5), rnd(-1, 5), rnd(5)), c: [0xff9fb2, 0xffd9e0, 0xf56a86][i % 3], l: rnd(1, 2.4), s: .2, e: .12, a: 1, k: 1.6, g: 1.6, sw: rnd(1.5) }); };

  const IMPACT = {
    async 7(u, v, dir, c) { const p = chest(v); Sound.play('hit'); fx.ball(p, c, .9, .22); fx.slash(p, yawOf(V(), dir), .2, c, 1.1); fx.sparks(p, c, 44, 8, { dir }); fx.ring(p, c, 1.6, .4); stage.burst(p, c, 70); shake(.16); hold(.12, .16); kill(v, V(dir.x * 5, 2, dir.z * 5), 2.6); },
    async 4(u, v, dir, c) { const p = chest(v), y = yawOf(V(), dir); Sound.play('whoosh'); Sound.play('hit'); fx.slash(p, y, 1.1, c, 2, .4); fx.slash(p, y + .5, -.7, 0xffffff, 1.6, .34); fx.sparks(p, c, 60, 10, { dir }); fx.ring(p, c, 2.6, .5); fx.dust(p, undefined, 10, 3, 1); stage.burst(p, c, 110); shake(.26); hold(.1, .22); kill(v, V(dir.x * 7, 4.5, dir.z * 7), 3.4, 14); },
    async 5(u, v, dir, c) {
      const p = chest(v); Sound.play('hit'); Sound.play('boom'); fx.ball(p, c, 1.5, .28); fx.sparks(p, c, 60, 11, { dir }); fx.ring(p, 0xffffff, 3.4, .5); fx.crack(p, c, 1.8, 3); fx.dust(p, undefined, 16, 4, 1.2); stage.burst(p, c, 130); shake(.42); hold(.08, .24);
      const a = v.root.position.clone(), b = a.clone().addScaledVector(dir, 6.5); let k = 0; v.tag.visible = false; tw(.6, q => (stage.cine.p.y = q * 1.1));
      await tw(.85, q => { v.root.position.lerpVectors(a, b, q); v.root.position.y = Math.sin(q * PI * .72) * 5; v.root.rotation.x = -q * 13; v.root.rotation.z = q * 5; if ((k += 1) % 2) { fx.glow.add({ p: v.root.position, v: V(rnd(.6), rnd(.6), rnd(.6)), c, l: .5, s: .9 }); fx.smoke.add({ p: v.root.position, c: 0x4a4040, l: .8, s: .5, e: 1.2, a: .4 }); } }, lin);
      const e = v.root.position.clone(); Sound.play('boom'); fx.boom(e, .85); petals(e, 20); stage.burst(e, c, 90); shake(.2); fx.shatter(v, V(dir.x * 2, 1, dir.z * 2), 5, 14); fx.soul(e, c); extras = extras.filter(x => x !== v);
    },
    async 3(u, v, dir, c) {
      const p = chest(v); Sound.play('stomp'); Sound.play('boom'); fx.crack(p, 0xff7a2a, 3, 4.5); fx.ring(p, 0xffe0a0, 4.6, .8); fx.ring(p, c, 2.6, .45); fx.dust(p, undefined, 34, 5, 1.7); fx.sparks(V(p.x, .2, p.z), 0xffc070, 40, 8); stage.burst(p, 0xffb060, 100); shake(.65); hold(.1, .2);
      for (let i = 0; i < 90; i++) if (units[i] && units[i] !== u) { const n = units[i], d = n.root.position.distanceTo(v.root.position); if (d < 6.5) tw(.42, q => { n.root.position.y = Math.sin(q * PI) * (.75 - d * .1); }, lin).then(() => (n.root.position.y = 0)); }
      await tw(.09, q => v.root.scale.set(1 + q * .55, 1 - q * .92, 1 + q * .55)); await wait(.45); kill(v, V(0, 1, 0), 2.4);
    },
    async 2(u, v, dir, c) {
      const o = v.root.position.clone(); Sound.play('wind'); fx.ring(o, c, 2.2, .6); v.guard = 0; v.run = 1; v.tag.visible = false; tw(1.1, q => (stage.cine.p.y = q * 1.7)); let y = v.root.rotation.y;
      await tw(1.15, q => {
        v.phase += .5; v.root.position.y = q * q * 3.8; v.root.rotation.y = y + q * q * 34; v.root.rotation.z = Math.sin(q * 20) * .25 * q;
        for (let i = 0; i < 4; i++) { const h = Math.random() * 4.6, r = .5 + h * .33, a = Math.random() * 6.28; fx.glow.add({ p: V(o.x + Math.cos(a) * r, h, o.z + Math.sin(a) * r), v: V(0, 1.6, 0), c: i % 2 ? c : 0xffffff, l: .5, s: .28, sw: -9, cx: o.x, cz: o.z, a: .8 }); }
        const a = Math.random() * 6.28; fx.smoke.add({ p: V(o.x + Math.cos(a) * .9, rnd(.2, 3), o.z + Math.sin(a) * .9), v: V(0, 1.5, 0), c: 0xff9fb2, l: .9, s: .17, e: .1, a: 1, sw: -7, cx: o.x, cz: o.z });
      }, lin);
      const p = chest(v); p.y = v.root.position.y + .7; Sound.play('boom'); fx.ball(p, c, 1.9, .35); fx.sparks(p, c, 50, 8); petals(p, 70); stage.burst(p, c, 80); shake(.22); hold(.15, .16); kill(v, V(0, 1, 0), 4.6, 14);
    },
    async 1(u, v, dir, c) {
      const p = chest(v); Sound.play('thunder'); Sound.play('hit'); fx.pillar(p, c, 1.25, 18, 1.1); fx.pillar(p, 0xffffff, .45, 18, .7); for (let i = 0; i < 4; i++) wait(i * .07).then(() => fx.bolt(V(p.x + rnd(1), 0, p.z + rnd(1)), i % 2 ? c : 0xffffff, 11));
      fx.slash(p, yawOf(V(), dir) + PI / 2, PI / 2, c, 2.3, .4); fx.ring(p, c, 5, .9); fx.ring(p, 0xffffff, 3, .5); fx.crack(p, c, 3.2, 4.5); fx.sparks(p, c, 80, 12); fx.dust(p, undefined, 16, 4, 1.2); stage.burst(p, c, 220); shake(.55); hold(.07, .3); kill(v, V(dir.x * 2, 3.5, dir.z * 2), 5.2, 14);
    },
    async 6(u, v, dir, c) { const p = chest(v); Sound.play('boom'); fx.boom(p, 1.15); fx.ring(p, 0xffb050, 4.2, .6); fx.crack(p, 0xff6a20, 2.6, 4.5); stage.burst(p, 0xffa040, 260); shake(.6); hold(.1, .22); kill(v, V(dir.x * 3, 5, dir.z * 3), 5.4, 15); }
  };
  const VOICE = [0, 'holy', 'whoosh', 'trumpet', 'neigh', 'roar', 'fuse', 'whoosh'];

  async function strike(u, v, dir) {
    const c = Army.SIDE[u.side].glow, h = Army.HIT[u.type], d = ATK[u.type]; let hit = false, end;
    Sound.play(VOICE[u.type]);
    if (u.type === 1) fx.ring(u.root.position, c, 2, .8);
    const swing = tw(d, q => {
      u.atk = q; const p = u.root.position;
      if (!hit && u.type === 1 && q < .45) for (let i = 0; i < 3; i++) { const a = rnd(PI), r = rnd(1, 2); fx.glow.add({ p: V(p.x + Math.cos(a) * r, rnd(.2, 2.2), p.z + Math.sin(a) * r), c, l: .4, s: .24, to: V(p.x, 2.6, p.z), k: 2 }); }
      if (!hit && u.type === 6 && q > .1) { const y = u.root.rotation.y; fx.glow.add({ p: V(p.x - Math.sin(y) * .12, .75, p.z - Math.cos(y) * .12), v: V(rnd(1.5), rnd(1, 3), rnd(1.5)), c: 0xffd070, l: .3, s: .16, g: 6 }); }
      if (!hit && q >= h) { hit = true; end = u.type === 6 ? shell(u, v, dir, c) : IMPACT[u.type](u, v, dir, c); }
    }, lin);
    await swing; u.atk = 0; await end;
  }
  async function shell(u, v, dir, c) {
    const a = u.root.position.clone().addScaledVector(dir, 1.25), b = chest(v); a.y = 1.0; const dist = a.distanceTo(b), top = 2.4 + dist * .16;
    Sound.play('fire'); shake(.2); stage.burst(a, 0xffb050, 120); fx.ball(a, 0xffc060, .9, .2); fx.sparks(a, 0xffb040, 30, 8, { dir });
    for (let i = 0; i < 16; i++) fx.smoke.add({ p: a, v: V(dir.x * rnd(1, 5) + rnd(.8), rnd(.2, 1.4), dir.z * rnd(1, 5) + rnd(.8)), c: 0xcfc4b8, l: rnd(.6, 1.3), s: .4, e: 1.6, a: .6, k: 3 });
    const m = new T.Mesh(new T.SphereGeometry(.2, 14, 10), new T.MeshBasicMaterial({ color: 0xffd080 })); stage.scene.add(m); const p = V();
    await tw(.35 + dist * .035, q => { p.lerpVectors(a, b, q); p.y += Math.sin(q * PI) * top; m.position.copy(p); if (cfg.cine) stage.cine.p.set(p.x, 0, p.z); for (let i = 0; i < 3; i++) fx.glow.add({ p, v: V(rnd(.5), rnd(.5), rnd(.5)), c: i ? 0xff7a20 : 0xffe090, l: rnd(.25, .55), s: .75, e: .05 }); fx.smoke.add({ p, c: 0x6a5a50, l: .9, s: .3, e: 1, a: .4 }); }, lin);
    stage.scene.remove(m); m.geometry.dispose(); m.material.dispose(); if (cfg.cine) stage.cine.p.set(b.x, 0, b.z); await IMPACT[6](u, v, dir, c);
  }

  async function perform(rec) {
    const f = (rec.m / 90) | 0, t = rec.m % 90, u = units[f], v = units[t], A = stage.at(f), B = stage.at(t), dir = B.clone().sub(A).normalize();
    units[f] = null; units[t] = u; u.i = t; put(from, f); put(to, -1); let pts = [A, B], hop = null;
    if (u.type === 4) { const d = B.clone().sub(A), leg = A.clone(); if (Math.abs(d.x) > Math.abs(d.z)) leg.x += d.x / 2; else leg.z += d.z / 2; pts = [A, leg, B]; if (!v) hop = s => Math.max(0, Math.sin((s - .35) / .65 * PI)) * (s > .35 ? 1 : 0) * 1.05; }
    if (v) {
      extras.push(v); if (rec.cap) banner(`${NAME[u.type]} hạ ${NAME[v.type]}`, u.side);
      if (cfg.cine) {
        const c = stage.cine; c.d = stage.view.tall ? 12.5 : 9.2; c.ph = .98; c.p.lerpVectors(A, B, u.type === 6 ? 0 : .85); c.p.y = 0;
        let k = (Math.atan2(dir.x, dir.z) + PI / 2 - stage.view.az) % PI; if (k > PI / 2) k -= PI; if (k < -PI / 2) k += PI; c.az = stage.view.az + Math.max(-.75, Math.min(.75, k)); tw(.6, q => (c.k = q));
      }
      turn(v, yawOf(B, A), .3); tw(.4, q => (v.guard = q));
      if (u.type === 6) { // bắn trước, rồi mới xông tới; nhảy qua ngòi
        await turn(u, yawOf(A, B), .3); await strike(u, v, dir); const L = A.distanceTo(B); let scr = -1; for (let i = 0; i < 90; i++) if (units[i] && i !== t) { const w = stage.at(i).sub(A), s = w.dot(dir); if (s > .5 && s < L - .5 && w.addScaledVector(dir, -s).length() < .3) scr = s; }
        if (scr > 0) hop = s => { const x = (s * L - scr) / 1.9; return Math.abs(x) < 1 ? (1 - x * x) * 3 : 0; };
        if (cfg.cine) tw(.5, q => (stage.cine.k = 1 - q)); await run(u, pts, hop);
      } else {
        const last = pts[pts.length - 2], gap = Math.min(STOP[u.type], last.distanceTo(B) * .7), dd = B.clone().sub(last).normalize(), stop = B.clone().addScaledVector(dd, -gap);
        await run(u, [...pts.slice(0, -1), stop]); await strike(u, v, dd); if (cfg.cine) tw(.55, q => (stage.cine.k = 1 - q)); await run(u, [stop, B]);
      }
    } else await run(u, pts, hop);
    if (u.type === 3) { Sound.play('stomp'); shake(.08); }
    await turn(u, u.side > 0 ? PI : 0, .2); put(to, t);
  }

  async function finale(res) {
    const k = units.findIndex(u => u && u.type === 1 && u.side === -res.win);
    if (res.win && k >= 0) {
      const v = units[k], c = Army.SIDE[res.win].glow; units[k] = null; extras.push(v); if (cfg.cine) { stage.cine.d = stage.view.tall ? 15 : 12; stage.cine.az = stage.view.az; stage.cine.p.copy(v.root.position); tw(.7, q => (stage.cine.k = q)); }
      tw(.5, q => (v.guard = q)); Sound.play('holy'); await wait(.8); await IMPACT[1](v, v, V(0, 0, res.win > 0 ? -1 : 1), c); await wait(.9); tw(1, q => (stage.cine.k = 1 - q));
      for (const u of units) if (u && u.side === res.win) tw(.4, q => (u.cheer = q));
      (async () => { for (let i = 0; i < 9; i++) { const p = V(rnd(9), rnd(4, 7), rnd(7)); fx.sparks(p, [0xffc04a, 0xff5a3a, 0x5af0ff, 0xff9fd0][i % 4], 60, 8); fx.ball(p, 0xffffff, 1.2, .3); Sound.play('crumble'); await wait(.42); } })();
    }
    const win = cfg.mode === 'may' ? res.win === +cfg.side : true; Sound.play(res.win && win ? 'win' : 'lose'); await wait(res.win ? 2.6 : .9);
    $('endT').textContent = !res.win ? 'Hòa cờ' : cfg.mode === 'may' ? (win ? 'Bạn thắng trận' : 'Bạn thua trận') : `Quân ${SIDE[res.win]} thắng`; $('endP').textContent = `${res.why}, sau ${Math.ceil(game.log.length / 2)} hiệp.`; open('end');
  }

  // ---------- Lượt đi ----------
  async function play(m) {
    busy = true; select(-1); hintMove = -1; put(hA, -1); put(hB, -1); put(chkM, -1); const rec = game.play(m); save(); refresh();
    const reply = !game.result && !human() ? ask(LEVEL[cfg.level]) : null;
    await perform(rec);
    if (rec.check && !game.result) { put(chkM, game.b.indexOf(game.turn)); Sound.play('check'); banner('Chiếu tướng!', rec.side); const k = units[game.b.indexOf(game.turn)]; if (k) tw(.9, q => (k.guard = Math.sin(q * PI))); if (reply) await wait(.7); }
    if (game.result) { await finale(game.result); return; }
    if (reply) { const r = await reply; await wait(cfg.mode === 'xem' ? .35 : .1); return play(r.move); }
    busy = false; refresh();
  }
  async function kick() { if (!game.result && !human() && started) { busy = true; refresh(); const r = await ask(LEVEL[cfg.level]); await wait(.3); play(r.move); } }

  // ---------- Đầu hàng, xin hòa ----------
  const DRAW = { thua: 120, can: 40 }; // máy nhận hòa khi kém hơn một Tốt, hoặc khi cân bằng từ hiệp 30
  let noDraw = -99; const can = () => started && !busy && human();
  function hoi(t, p, yes, no, fn) { $('askT').textContent = t; $('askP').textContent = p; $('yes').textContent = yes; $('yes').hidden = !fn; $('no').textContent = no; $('yes').onclick = () => { open(null); if (can()) fn(); }; open('ask'); $('no').focus({ preventScroll: true }); }
  async function endBy(res) { busy = true; select(-1); put(hA, -1); put(hB, -1); game.result = game.quit = res; save(); refresh(); await finale(res); }
  function resign() { if (!can()) return; const s = game.turn; hoi('Đầu hàng?', cfg.mode === 'may' ? 'Ván này sẽ tính là bạn thua.' : `Quân ${SIDE[s]} sẽ thua ván này.`, 'Đầu hàng', 'Đánh tiếp', () => endBy({ win: -s, why: cfg.mode === 'may' ? 'Bạn đã đầu hàng' : `Quân ${SIDE[s]} đầu hàng` })); }
  async function xinHoa() {
    if (!can()) return; const s = game.turn, hoa = { win: 0, why: 'Hai bên đồng ý hòa' };
    if (cfg.mode === 'hai') return hoi(`Quân ${SIDE[s]} xin hòa`, `Quân ${SIDE[-s]} có đồng ý hòa không?`, 'Đồng ý hòa', 'Từ chối, đánh tiếp', () => endBy(hoa));
    const n = game.log.length, left = Math.ceil((noDraw + 10 - n) / 2); if (left > 0) return hoi('Chưa xin hòa lại được', `Máy vừa từ chối. Bạn đánh thêm ${left} nước nữa rồi hãy xin lại.`, '', 'Đánh tiếp');
    busy = true; refresh(); $('turn').textContent = 'Máy đang cân nhắc'; const g = game, r = await ask({ ms: 900 }); if (g !== game || n !== game.log.length) return; busy = false; refresh();
    const ai = -r.score; // thế trận theo phía máy
    if (ai <= -DRAW.thua || (ai <= DRAW.can && n >= 60)) return endBy(hoa);
    noDraw = n; hoi('Máy từ chối hòa', ai > DRAW.can ? 'Máy thấy mình đang có lợi thế.' : 'Thế trận còn cân bằng, máy muốn đánh tiếp. Từ hiệp 30, máy dễ nhận hòa hơn.', '', 'Đánh tiếp');
  }

  // ---------- Máy tính nghĩ trong Web Worker ----------
  let worker, job = 0, pend = null;
  function stopAI() { job++; if (pend && worker) { worker.terminate(); worker = null; } pend = null; }
  function ask(opt) {
    const id = ++job, q = { id, b: Array.from(game.b), s: game.turn, opt: { ...opt, avoid: game.repeats() } };
    return new Promise(ok => {
      const local = () => setTimeout(() => { if (id === job) { pend = null; ok(XQ.think(q.b, q.s, { ...q.opt, ms: Math.min(q.opt.ms, 900) })); } }, 60);
      pend = id;
      if (worker === undefined || worker === null) try { worker = new Worker(URL.createObjectURL(new Blob([`const X=(${XQFactory})();onmessage=e=>postMessage({id:e.data.id,r:X.think(e.data.b,e.data.s,e.data.opt)})`], { type: 'text/javascript' }))); } catch (e) { worker = false; }
      if (!worker) return local();
      worker.onmessage = e => { if (e.data.id === job) { pend = null; ok(e.data.r); } }; worker.onerror = () => { worker = false; local(); }; worker.postMessage(q);
    });
  }

  // ---------- Giao diện ----------
  const chip = (p) => `<i class="${p > 0 ? 'r' : 'b'}" title="${NAME[Math.abs(p)]}">${NAME[Math.abs(p)]}</i>`;
  function refresh() {
    const r = game.result; $('turn').textContent = r ? (r.win ? `Quân ${SIDE[r.win]} thắng` : 'Hòa cờ') : !started ? 'Sẵn sàng' : cfg.mode === 'may' ? (human() ? 'Đến lượt bạn' : 'Máy đang tính') : `Lượt quân ${SIDE[game.turn]}`; $('turn').dataset.s = game.turn;
    for (const s of [1, -1]) { const l = game.log.filter(e => e.cap && e.side === s).map(e => e.cap).sort((a, b) => [0, 9, 3, 2, 5, 7, 4, 1][Math.abs(b)] - [0, 9, 3, 2, 5, 7, 4, 1][Math.abs(a)]), n = new Map(); l.forEach(p => n.set(p, (n.get(p) || 0) + 1)); $(s > 0 ? 'capR' : 'capB').innerHTML = [...n].map(([p, k]) => `<span>${chip(p)}${k > 1 ? `<b>${k}</b>` : ''}</span>`).join('') || '<em>Chưa hạ quân nào</em>'; $(s > 0 ? 'plR' : 'plB').classList.toggle('on', started && !r && game.turn === s); }
    $('undo').disabled = !(game.log.length || game.quit) || cfg.mode === 'xem'; $('hint').disabled = $('resign').disabled = $('draw').disabled = busy || !human();
    const rows = []; game.log.forEach((e, i) => { if (i % 2 === 0) rows.push([e.text + (e.check ? ' +' : '')]); else rows[rows.length - 1].push(e.text + (e.check ? ' +' : '')); });
    $('log').innerHTML = rows.map(x => `<li><span>${x[0]}</span><span>${x[1] || ''}</span></li>`).join('') || '<li class="nil">Chưa có nước đi nào.</li>'; $('log').scrollTop = 1e6;
  }
  function banner(s, side) { const b = $('banner'); b.textContent = s; b.dataset.s = side; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  const dlg = ['menu', 'end', 'set', 'rec', 'ask']; function open(id) { dlg.forEach(d => ($(d).hidden = d !== id)); const e = id && $(id).querySelector('button:not([hidden]),input'); if (e) e.focus({ preventScroll: true }); }
  function sync() { document.querySelectorAll('[data-k] button').forEach(b => { const v = cfg[b.parentElement.dataset.k]; b.setAttribute('aria-pressed', String(v) === b.value); }); $('rowLv').hidden = cfg.mode === 'hai'; $('rowSd').hidden = cfg.mode !== 'may'; Sound.on = cfg.sound; $('vol').value = cfg.vol * 100; $('ownName').textContent = Music.name ? 'Tệp đang có: ' + Music.name : 'Chưa có tệp nào. Tệp bạn chọn chỉ lưu trong trình duyệt này.'; }
  const face = snap => { stage.view.taz = cfg.mode === 'may' && cfg.side === '-1' ? PI : 0; stage.view.tph = !started ? 1.3 : stage.view.tall ? .5 : .84; stage.view.tz = started ? 1 : .8; if (snap) { stage.view.az = stage.view.taz; stage.view.ph = stage.view.tph; } };
  function begin(moves, quit) { game = new XQ.Game(moves); if (quit && !game.result) game.result = game.quit = quit; noDraw = -99; started = true; rebuild(); marks(); face(); open(null); save(); kick(); }
  function marks() { const e = game.log[game.log.length - 1]; put(from, e ? (e.m / 90) | 0 : -1); put(to, e ? e.m % 90 : -1); put(chkM, e && e.check ? game.b.indexOf(game.turn) : -1); put(hA, -1); put(hB, -1); }

  document.querySelectorAll('[data-k]').forEach(g => g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; Sound.init(); const k = g.dataset.k; cfg[k] = b.value === 'true' ? true : b.value === 'false' ? false : b.value; sync(); if (k === 'label') units.forEach(u => u && retag(u)); if (k === 'sound' && cfg.sound) Sound.play('select'); if (k === 'gfx') stage.quality(cfg.gfx); if (k === 'music') { if (cfg.music === 'rieng' && !Music.name) $('own').click(); Music.set(cfg.music, cfg.vol); } save(); }));
  $('vol').oninput = e => { cfg.vol = e.target.value / 100; Music.set(cfg.music, cfg.vol); save(); };
  $('pickOwn').onclick = () => $('own').click(); $('own').onchange = async e => { const f = e.target.files[0]; if (!f) return; e.target.value = ''; cfg.music = 'rieng'; try { const p = Music.file(f); sync(); await p; } catch (x) { cfg.music = 'cam'; sync(); $('ownName').textContent = 'Không đọc được tệp này. Hãy thử MP3, M4A hoặc WAV.'; } save(); };
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => Music.start(), true);
  $('start').onclick = () => { Sound.init(); begin(); }; $('resume').onclick = () => { Sound.init(); begin(saved.moves); };
  $('again').onclick = () => begin(); $('toMenu').onclick = $('new').onclick = () => { $('resume').hidden = true; $('back').hidden = !started; open('menu'); };
  $('back').onclick = () => open(null); document.querySelectorAll('.x').forEach(b => (b.onclick = () => open(null)));
  $('gear').onclick = () => open($('set').hidden ? 'set' : null); $('list').onclick = () => open($('rec').hidden ? 'rec' : null);
  $('resign').onclick = resign; $('draw').onclick = xinHoa; $('no').onclick = () => open(null);
  $('cam').onclick = () => { const v = stage.view; v.mode = ((v.mode || 0) + 1) % 4; const z = cfg.mode === 'may' && cfg.side === '-1' ? PI : 0; v.taz = z + [0, .75, 0, PI][v.mode]; v.tph = [v.tall ? .5 : .84, 1.32, .06, v.tall ? .5 : .84][v.mode]; v.tz = [1, .8, .95, 1][v.mode]; };
  $('undo').onclick = () => { if (!game.log.length && !game.quit) return; noDraw = -99; if (game.quit) game.quit = game.result = null; else do game.undo(); while (cfg.mode === 'may' && game.log.length && game.turn !== +cfg.side); rebuild(); marks(); open(null); save(); refresh(); kick(); };
  $('hint').onclick = async () => { if (busy || !human()) return; const n = game.log.length; $('hint').disabled = true; $('turn').textContent = 'Quân sư đang tính'; const r = await ask({ ms: 1100 }); if (n !== game.log.length || busy) return; refresh(); put(hA, (r.move / 90) | 0); put(hB, r.move % 90); $('turn').textContent = XQ.notation(game.b, r.move); };

  // ---------- Chạm, chuột, phím ----------
  const cv = $('view'), ray = new T.Raycaster(), box = new T.Box3(), ptr = new Map(); let drag = null, pinch = 0;
  function pick(x, y) {
    const r = cv.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), stage.cam);
    const h = V(), g = ray.ray.intersectPlane(new T.Plane(V(0, 1, 0), 0), h); let cell = -1, near = 9;
    if (g) { const c = Math.round(h.x / 2 + 4), q = Math.round(h.z / 2 + 4.5); if (c >= 0 && c < 9 && q >= 0 && q < 10) { cell = q * 9 + c; near = Math.hypot(h.x - stage.px(cell), h.z - stage.pz(cell)); } }
    let best = -1, bd = 1e9; for (let i = 0; i < 90; i++) if (units[i]) { const p = units[i].root.position; box.min.set(p.x - .55, 0, p.z - .6); box.max.set(p.x + .55, TOP[units[i].type] - .3, p.z + .6); if (ray.ray.intersectBox(box, h)) { const d = h.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = i; } } }
    return { cell, near, unit: best };
  }
  function act(i) {
    if (busy || !human()) return; const m = moveList.find(k => k % 90 === i);
    if (sel >= 0 && m != null) { play(m); return; }
    if (game.b[i] * game.turn > 0) { if (sel === i) return select(-1); select(i); Sound.play(moveList.length ? 'select' : 'deny'); const u = units[i]; tw(.35, q => { u.root.position.y = Math.sin(q * PI) * .35; }, lin); } else { if (sel >= 0) Sound.play('deny'); select(-1); }
  }
  function tap(x, y) {
    const { cell, near, unit } = pick(x, y), ok = i => i >= 0 && moveList.some(m => m % 90 === i); put(curM, -1); cursor = -1;
    if (sel >= 0) { if (ok(unit)) return act(unit); if (ok(cell) && (near < .6 || unit < 0) && unit !== cell) return act(cell); }
    act(unit >= 0 ? unit : cell >= 0 ? cell : 0);
  }
  cv.addEventListener('pointerdown', e => { Sound.init(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); drag = ptr.size === 1 ? { x: e.clientX, y: e.clientY, mv: false } : null; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', e => {
    const o = ptr.get(e.pointerId), v = stage.view; if (!o) { if (e.pointerType === 'mouse' && human() && !busy) { const p = pick(e.clientX, e.clientY), i = p.unit >= 0 ? p.unit : p.cell; cv.style.cursor = i >= 0 && (game.b[i] * game.turn > 0 || moveList.some(m => m % 90 === i)) ? 'pointer' : 'grab'; } return; }
    const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); v.tz = Math.min(1.35, Math.max(.35, v.tz * pinch / (d || 1))); pinch = d; return; }
    if (drag && (drag.mv || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9)) { drag.mv = true; v.taz -= dx * .006; v.tph = Math.min(1.5, Math.max(.05, v.tph - dy * .005)); }
  });
  const up = e => { if (ptr.has(e.pointerId) && ptr.size === 1 && drag && !drag.mv && e.type === 'pointerup') tap(e.clientX, e.clientY); ptr.delete(e.pointerId); drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); stage.view.tz = Math.min(1.35, Math.max(.35, stage.view.tz * Math.exp(e.deltaY * .001))); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (k) { e.preventDefault(); const f = Math.cos(stage.view.az) < 0 ? -1 : 1; if (cursor < 0) cursor = f > 0 ? 58 : 31; else { const c = Math.min(8, Math.max(0, cursor % 9 + k[0] * f)), r = Math.min(9, Math.max(0, ((cursor / 9) | 0) + k[1] * f)); cursor = r * 9 + c; } put(curM, cursor); }
    else if ((e.key === 'Enter' || e.key === ' ') && cursor >= 0) { e.preventDefault(); act(cursor); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (started && !$('menu').hidden) open(null); else if (!$('set').hidden || !$('rec').hidden) open(null); else select(-1); } });

  // ---------- Vòng lặp ----------
  let prev = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const raw = Math.min(.25, (ms - prev) / 1000 || .016); prev = ms; const dt = Math.min(.05, raw); if (raw < .2) stage.pace(raw);
    let g = dt * (cfg.speed === '2' && busy ? 1.7 : 1); if (slow.t > 0) { slow.t -= dt; g *= slow.v; } now += g;
    const run = tweens; tweens = []; const keep = run.filter(k => { k.t += g; const q = Math.min(1, k.t / k.d); k.fn(k.e(q)); if (q >= 1) k.ok(); return q < 1; }); tweens = keep.concat(tweens);
    if (!started && !calm) stage.view.taz += dt * .07;
    for (const u of units) if (u) draw(u); for (const u of extras) draw(u);
    for (const m of [...dots, ...aims, selM, chkM, hA, hB]) if (m.visible) m.material.uniforms.t.value = now;
    fx.step(g); stage.ambient(dt, now, fx, calm); stage.place(dt, now); const h = stage.size()[1] * stage.R.getPixelRatio() / (2 * Math.tan(stage.cam.fov * PI / 360)); fx.glow.m.uniforms.h.value = fx.smoke.m.uniforms.h.value = h; stage.render();
  }
  // Tượng tỉnh giấc: bụi bám lâu năm rũ xuống
  function wake(u) { const p = u.root.position; Sound.play('wake'); for (let i = 0; i < 12; i++) fx.smoke.add({ p: V(p.x + rnd(.4), rnd(.6, 1.8), p.z + rnd(.4)), v: V(rnd(.5), rnd(-.6, .2), rnd(.5)), c: 0xb5a288, l: rnd(.6, 1.3), s: .16, e: rnd(.5, .9), a: .5, k: 1.5, g: .8 }); for (let i = 0; i < 14; i++) fx.smoke.add({ p: V(p.x + rnd(.4), rnd(.5, 1.7), p.z + rnd(.4)), v: V(rnd(1), rnd(0, 1), rnd(1)), c: 0x6d6153, l: rnd(.5, 1), s: .07, e: .05, a: 1, g: 9 }); }
  function draw(u) {
    const on = u.run > 0 || u.atk > 0 || u.guard > 0 || u.cheer > 0 || (sel >= 0 && units[sel] === u) ? 1 : 0; if (on && u.live < .02 && !calm) wake(u); u.live += (on - u.live) * .12; if (u.live < .01) u.live = 0;
    Army.pose(u, calm ? 0 : now); u.body.position.y += u.y0 * (u.ds == null ? 1 : u.ds); const k = 1 - Math.min(1, u.run + (u.guard || u.atk > 0 ? 1 : 0)); u.ds = (u.ds == null ? 1 : u.ds) + (k - (u.ds == null ? 1 : u.ds)) * .25; u.disc.scale.set(.001 + u.ds, 1, .001 + u.ds); u.tag.material.opacity = u.ds; }

  new ResizeObserver(() => { const t = stage.view.tall; stage.resize(); if (t !== stage.view.tall) { face(!started); units.forEach(u => u && retag(u)); } }).observe(cv.parentElement);
  stage.resize(); face(true); $('load').hidden = true;
  const saved = store() || {}, boot = d => {
    const s = d && d.cfg ? d : saved; if (s.cfg) for (const k in cfg) if (typeof s.cfg[k] === typeof cfg[k]) cfg[k] = s.cfg[k]; if (!LEVEL[cfg.level]) cfg.level = 'vua'; saved.moves = Array.isArray(s.moves) ? s.moves : [];
    sync(); if (cfg.gfx !== 'auto') stage.quality(cfg.gfx); Music.set(cfg.music, cfg.vol); Music.load().then(sync); rebuild(); face(true); if (d && d.started) begin(d.moves, d.quit); else { $('resume').hidden = !(saved.moves.length && s.started && !s.quit && !new XQ.Game(saved.moves).result); open('menu'); }
    requestAnimationFrame(frame);
  };
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(state); if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  if (document.fonts) Promise.all(['700 60px Charm', '800 60px "Be Vietnam Pro"'].map(f => document.fonts.load(f, 'Tướng Sở Hà'))).catch(() => {}).then(() => { for (const k in labels) delete labels[k]; stage.drawLabel(); units.forEach(u => u && retag(u)); }); else stage.drawLabel();
  window.coTuong = { get game() { return game; }, get busy() { return busy; }, set(fen, turn) { rebuild(); game = new XQ.Game(); game.b = XQ.parse(fen); game.turn = turn; started = true; rebuild(); open(null); face(true); }, act, play, cfg, stage, sync, select };
}

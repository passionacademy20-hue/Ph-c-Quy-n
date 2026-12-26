// Âm thanh tổng hợp: đàn tranh (Karplus-Strong), sáo, đàn nhị, trống, chiêng, vang phòng. Không dùng tệp mp3.
let ac, out, musicG, duck, sfxG, nb, rev, revS, KS = {}; export const opt = { mv: .7, sv: .8 };
export const mood = { theme: 'title' }; // 'title' | 0..6 (vùng đất) | 'boss' | 'god'

// ---------- Khởi tạo ----------
export function setup(ctx) {
  ac = ctx; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18; out = ac.createGain(); out.gain.value = .8; comp.connect(out); out.connect(ac.destination);
  musicG = ac.createGain(); duck = ac.createGain(); sfxG = ac.createGain(); musicG.connect(duck); duck.connect(comp); sfxG.connect(comp);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const mkRev = (sec, dec) => { const b = ac.createBuffer(2, ac.sampleRate * sec, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length; lp += ((Math.random() * 2 - 1) - lp) * (.55 - t * .4); q[i] = lp * Math.pow(1 - t, dec); } } const n = ac.createConvolver(); n.buffer = b; return n; };
  rev = mkRev(2.6, 2.6); const rg = ac.createGain(); rg.gain.value = .8; rev.connect(rg); rg.connect(musicG); revS = mkRev(1.1, 3.2); const sg = ac.createGain(); sg.gain.value = .5; revS.connect(sg); sg.connect(sfxG);
  for (const f of [110, 220, 440, 880]) KS[f] = string(f); apply();
}
// Dây đàn gảy: nhiễu trắng chạy vòng qua bộ lọc trung bình, nghe gần với dây thật
function string(f) {
  const sr = ac.sampleRate, n = Math.round(sr / f), L = Math.floor(sr * (f < 200 ? 3 : 2.2)), b = ac.createBuffer(1, L, sr), y = b.getChannelData(0), k = new Float32Array(n); let p = 0, a = 0; for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * .62; k[i] = a; }
  for (let i = 0; i < n; i++) k[i] -= k[(i + (n * .13 | 0)) % n] * .5; const dec = Math.pow(.001, 1 / (f * (f < 200 ? 3.4 : f < 500 ? 2.6 : 1.9))); let mx = 0; for (let i = 0; i < L; i++) { const j = (p + 1) % n; y[i] = k[p]; k[p] = (k[p] * .56 + k[j] * .44) * dec; p = j; mx = Math.max(mx, Math.abs(y[i])); } for (let i = 0; i < L; i++) y[i] /= mx; return b;
}
export function initAudio() {
  if (ac) { ac.resume?.().catch(() => { }); return; }
  try { setup(new (window.AudioContext || window.webkitAudioContext)()); next = ac.currentTime + .2; setInterval(() => music(), 90); } catch { ac = null; }
}
export function apply() { if (!ac) return; const t = ac.currentTime; musicG.gain.setTargetAtTime(opt.mv * opt.mv * .85, t, .05); sfxG.gain.setTargetAtTime(opt.sv * opt.sv * .9, t, .05); }
export function suspend(h) { if (ac) (h ? ac.suspend() : ac.resume()).catch(() => { }); }

// ---------- Nhạc cụ ----------
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + d); };
function send(node, bus, wet, pan = 0) { let n = node; if (pan && ac.createStereoPanner) { n = ac.createStereoPanner(); n.pan.value = pan; node.connect(n); } n.connect(bus); if (wet) { const w = ac.createGain(); w.gain.value = wet; n.connect(w); w.connect(bus === musicG ? rev : revS); } }
function tranh(f, t, v, bend = 0, pan = 0, bus = musicG) { // đàn tranh, có nhấn nhá
  const b = f < 155 ? 110 : f < 311 ? 220 : f < 622 ? 440 : 880, s = ac.createBufferSource(), g = ac.createGain(), r = f / b; s.buffer = KS[b]; s.playbackRate.setValueAtTime(bend ? r * Math.pow(2, -bend / 12) : r, t); if (bend) s.playbackRate.linearRampToValueAtTime(r, t + .09);
  for (let i = 0; i < 5; i++) s.playbackRate.linearRampToValueAtTime(r * (1 + (i % 2 ? -.005 : .005)), t + .26 + i * .08); g.gain.value = v; s.connect(g); send(g, bus, .42, pan); s.start(t); s.stop(t + 2.4);
}
function sao(f, t, d, v, pan = .2) { // sáo trúc
  const o = ac.createOscillator(), o2 = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), g2 = ac.createGain(), n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(), e = t + d;
  o.type = 'sine'; o2.type = 'triangle'; g2.gain.value = .22; for (const q of [o, o2]) { q.frequency.setValueAtTime(f * .97, t); q.frequency.linearRampToValueAtTime(f, t + .07); } o2.frequency.linearRampToValueAtTime(f, t + .08); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .011, t + d * .6); l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  n.buffer = nb; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 3; ng.gain.value = .16; n.connect(nf); nf.connect(ng); ng.connect(g); o.connect(g); o2.connect(g2); g2.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .07); g.gain.setValueAtTime(v, Math.max(t + .08, e - .12)); g.gain.linearRampToValueAtTime(0, e + .1); send(g, musicG, .55, pan); for (const q of [o, o2, l, n]) { q.start(t); q.stop(e + .15); }
}
function nhi(f, t, d, v, pan = -.25) { // đàn nhị, dùng cho trùm
  const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), fl = ac.createBiquadFilter(), g = ac.createGain(), e = t + d; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * .94, t); o.frequency.exponentialRampToValueAtTime(f, t + .09); l.frequency.value = 6; lg.gain.value = f * .014; l.connect(lg); lg.connect(o.frequency); fl.type = 'bandpass'; fl.frequency.value = Math.min(2600, f * 2.6); fl.Q.value = .9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v * .8, Math.max(t + .06, e - .08)); g.gain.linearRampToValueAtTime(0, e + .06); o.connect(fl); fl.connect(g); send(g, musicG, .4, pan); o.start(t); l.start(t); o.stop(e + .1); l.stop(e + .1);
}
function pad(f, t, d, v) { const g = ac.createGain(), fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(320, t); fl.frequency.linearRampToValueAtTime(820, t + d * .5); fl.frequency.linearRampToValueAtTime(320, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d * 1.12); for (const [m, dt] of [[1, -5], [1, 6], [1.5, 0], [2, 4]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * m; o.detune.value = dt; o.connect(fl); o.start(t); o.stop(t + d * 1.15); } fl.connect(g); send(g, musicG, .5); }
function tone(f, t, d, v, type = 'sine', f2, bus = sfxG, wet = 0, pan = 0) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, .004, v, d); o.connect(g); send(g, bus, wet, pan); o.start(t); o.stop(t + d + .02); }
function hiss(t, d, v, f, q = 1, f2, bus = sfxG, wet = 0, type = 'bandpass') { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; env(g, t, Math.min(.02, d * .15), v, d); s.connect(b); b.connect(g); send(g, bus, wet); s.start(t, Math.random() * .9); s.stop(t + d + .02); }
const trong = (t, v, hi, bus = musicG) => { tone(hi ? 190 : 92, t, hi ? .22 : .5, v, 'sine', hi ? 110 : 42, bus, .25); hiss(t, .05, v * .5, hi ? 1800 : 700, .8, 0, bus); };
const mo = (t, v, f = 900) => tone(f, t, .07, v, 'triangle', f * .8, musicG, .2, .35); // mõ
const lac = (t, v) => hiss(t, .045, v, 7500, 1.5, 0, musicG);
function gong(t, v, f = 98, bus = musicG) { [1, 1.48, 2.02, 2.74, 3.41, 4.6].forEach((m, i) => tone(f * m, t, 3.4 / (1 + i * .5), v / (1 + i * .7), 'sine', f * m * .985, bus, .4)); hiss(t, .3, v * .3, 2400, .6, 900, bus); }
const clang = (t, v, f, d = .5) => [1, 2.76, 4.07, 5.4].forEach((m, i) => tone(f * m, t, d / (1 + i * .45), v / (1 + i * .8), i ? 'sine' : 'triangle', 0, sfxG, .5));

// ---------- Hiệu ứng ----------
const last = {}, R = (a, b) => a + Math.random() * (b - a);
const FX = {
  swing(t) { hiss(t, .17, .5, R(700, 1000), 1.4, R(2600, 3400)); hiss(t + .02, .12, .22, 5200, 2, 2600); }, swing_giao(t) { hiss(t, .13, .5, 1600, 2.2, 4200); tone(700, t, .08, .1, 'triangle', 1300); }, swing_riu(t) { hiss(t, .3, .7, 260, 1, 1300); tone(95, t, .26, .4, 'sine', 55); },
  bolt(t) { tone(R(300, 340), t, .13, .4, 'triangle', 120); hiss(t, .11, .4, 4200, 1.5, 1200); tone(1300, t, .05, .1, 'square', 500); },
  hit(t) { hiss(t, .07, .75, R(900, 1500), .8, 400); tone(R(150, 190), t, .13, .7, 'sine', 60); hiss(t, .025, .5, 5000, .8); }, crit(t) { FX.hit(t); clang(t, .22, R(820, 960), .45); tone(120, t, .28, .8, 'sine', 38); hiss(t, .22, .45, 2600, .7, 600, sfxG, .4); },
  hurt(t) { tone(170, t, .22, .5, 'sawtooth', 70); hiss(t, .14, .6, 500, .8); tone(75, t, .2, .7); }, roll(t) { hiss(t, .26, .5, 420, .9, 1900); }, step(t) { hiss(t, .055, .13, R(260, 420), .9); },
  coin(t) { const f = R(1500, 1750); clang(t, .1, f, .22); clang(t + .055, .1, f * 1.33, .28); }, gem(t) { [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, t + i * .045, .4, .13, 'sine', 0, sfxG, .7)); },
  loot(t) { [523, 659, 784, 1047].forEach((f, i) => { tranh(f, t + i * .07, .4, 0, 0, sfxG); tone(f * 2, t + i * .07, .4, .07, 'sine', 0, sfxG, .7); }); }, up(t) { [392, 494, 587, 784, 988, 1175].forEach((f, i) => tranh(f, t + i * .06, .5, 0, 0, sfxG)); gong(t + .3, .22, 196, sfxG); },
  drum(t) { trong(t, 1.3, 0, sfxG); tone(48, t, .9, 1, 'sine', 28); gong(t, .4, 82, sfxG); hiss(t, .5, .6, 180, .7, 60, sfxG, .5); }, fire(t) { hiss(t, .95, .85, 240, .7, 1700, sfxG, .3); tone(70, t, .8, .55, 'sawtooth', 190); FX.roar2(t); }, roar2(t) { tone(210, t, .55, .22, 'sawtooth', 95, sfxG, .6); },
  blade(t) { [1100, 1480, 1980, 2500].forEach((f, i) => clang(t + i * .055, .11, f, .5)); hiss(t, .4, .35, 3000, 2, 7000); }, slam(t) { tone(75, t, .55, 1.1, 'sine', 26); hiss(t, .38, .75, 210, .7, 70); hiss(t + .05, .4, .25, 1500, .6, 300, sfxG, .5); },
  zap(t) { for (let i = 0; i < 4; i++) hiss(t + i * .028, .05, .6, R(2500, 7000), 2.5); tone(2200, t, .13, .13, 'sawtooth', 200); }, thunder(t) { hiss(t, .06, 1.1, 5200, .5); hiss(t + .02, 1.3, 1, 420, .5, 60, sfxG, .7); tone(58, t, 1, .9, 'sine', 26); },
  roar(t) { for (const [f, d] of [[128, 0], [97, .03], [151, .05]]) tone(f, t + d, 1.35, .36, 'sawtooth', f * .36, sfxG, .6); hiss(t, 1.25, .75, 420, .9, 110, sfxG, .6); }, ice(t) { [2300, 3100, 3900, 5200].forEach((f, i) => tone(f, t + i * .03, .5, .1, 'sine', f * .96, sfxG, .8)); hiss(t, .35, .4, 6200, 1.4, 2500); }, rock(t) { for (let i = 0; i < 5; i++) hiss(t + i * .055, .13, .7, R(150, 420), .9); tone(62, t, .5, .9, 'sine', 30); },
  phoenix(t) { tone(880, t, .7, .22, 'triangle', 2100, sfxG, .8); tone(1320, t + .08, .7, .12, 'sine', 2900, sfxG, .8); hiss(t, .7, .4, 700, .8, 3200); }, wave(t) { hiss(t, .5, .65, 500, 1.1, 3800, sfxG, .4); clang(t, .14, 1240, .7); },
  form(t) { gong(t, .75, 73, sfxG); tone(55, t, 1.7, .9, 'sine', 110); hiss(t, 1.4, .55, 200, .7, 5000, sfxG, .7); [294, 392, 440, 587, 784, 880, 1175].forEach((f, i) => tranh(f, t + .12 + i * .055, .5, 0, 0, sfxG)); FX.roar(t + .18); }, unlock(t) { gong(t, .6, 98, sfxG); [392, 440, 587, 659, 784, 880, 1175, 1568].forEach((f, i) => { tranh(f, t + .15 + i * .085, .55, 0, 0, sfxG); tone(f * 2, t + .15 + i * .085, 1, .06, 'sine', 0, sfxG, 1); }); },
  ui(t) { mo2(t); }, enh(t) { clang(t, .32, 1050, .55); hiss(t, .04, .8, 3500, .7); tone(150, t, .1, .5, 'sine', 80); clang(t + .12, .16, 1400, .6); }, no(t) { tone(200, t, .13, .3, 'triangle', 130); tone(160, t + .1, .16, .3, 'triangle', 100); }, die(t) { [392, 349, 294, 220, 147].forEach((f, i) => tranh(f, t + i * .2, .6, 1, 0, sfxG)); gong(t + .8, .4, 65, sfxG); }, pet(t) { tone(1500, t, .1, .13, 'sine', 2100, sfxG, .5); tone(1900, t + .09, .12, .11, 'sine', 1500, sfxG, .5); },
};
const mo2 = t => { tone(980, t, .06, .3, 'triangle', 760); tone(1960, t, .03, .08); };
const GAP = { step: .16, thunder: .12, hit: .04 };
export function sfx(n, at) { if (!ac || (at === undefined && (opt.sv <= 0 || ac.state !== 'running'))) return; const t = at ?? ac.currentTime; if (at === undefined) { if (t - (last[n] ?? -9) < (GAP[n] || .05)) return; last[n] = t; if (n === 'form' || n === 'roar' || n === 'unlock') { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.35, t, .05); duck.gain.setTargetAtTime(1, t + 1.1, .5); } } FX[n]?.(t); }
export const FXN = Object.keys(FX);

// ---------- Nhạc nền: mỗi vùng một bài, cùng ngữ pháp A A' B A ----------
const SC = { bac: [0, 2, 5, 7, 9], nam: [0, 3, 5, 7, 10], xuan: [0, 2, 4, 7, 9], oan: [0, 2, 3, 7, 8], ai: [0, 1, 5, 7, 8] };
const TH = {
  title: { b: 72, r: 146.8, s: SC.xuan, lead: 'sao', den: .5, dr: 0, seed: 11 }, 0: { b: 92, r: 146.8, s: SC.bac, lead: 'tranh', den: .62, dr: 1, seed: 3 }, 1: { b: 76, r: 164.8, s: SC.nam, lead: 'sao', den: .5, dr: 1, seed: 5 }, 2: { b: 104, r: 174.6, s: SC.xuan, lead: 'tranh', den: .68, dr: 2, seed: 8 }, 3: { b: 70, r: 138.6, s: SC.oan, lead: 'tranh', den: .45, dr: 0, seed: 13 }, 4: { b: 100, r: 130.8, s: SC.ai, lead: 'nhi', den: .5, dr: 2, seed: 21 }, 5: { b: 68, r: 155.6, s: SC.nam, lead: 'sao', den: .42, dr: 0, seed: 34 }, 6: { b: 96, r: 164.8, s: SC.bac, lead: 'tranh', den: .66, dr: 1, seed: 55 },
  boss: { b: 138, r: 110, s: SC.ai, lead: 'nhi', den: .7, dr: 3, seed: 89 }, god: { b: 146, r: 146.8, s: SC.bac, lead: 'nhi', den: .78, dr: 3, seed: 144 },
};
let next = 0, step = 0, cur = null, song = null;
function compose(th, sec) {
  let a = th.seed * 7919 + sec * 104729; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const phrase = (lo, end) => { const p = Array(32).fill(null); let d = lo + (r() * 3 | 0); for (let i = 0; i < 32; i++) { const strong = i % 8 === 0, mid = i % 4 === 0, on = strong ? 1 : r() < (mid ? th.den * 1.25 : i % 2 ? th.den * .28 : th.den * .8); if (!on || i > 28) continue; d += [-2, -1, -1, 0, 1, 1, 2][r() * 7 | 0]; d = Math.max(lo - 2, Math.min(lo + 6, d)); p[i] = { d, o: r() < .22 }; } p[28] = { d: end, o: 0, long: 1 }; return p; };
  const A = phrase(5, 5), A2 = A.map((n, i) => i > 19 && n ? { ...n, d: i === 28 ? 7 : n.d + 1 } : n), B = phrase(8, 8); return { P: [A, A2, B, A], ch: [[0, 3, 1, 0], [0, 3, 2, 3], [1, 2, 3, 3], [0, 3, 1, 0]] };
}
const hz = (th, d) => th.r * Math.pow(2, (th.s[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12);
export function music(until, force) {
  if (!ac || (!force && (ac.state !== 'running' || opt.mv <= 0))) { if (ac) next = Math.max(next, ac.currentTime + .1); return; } const lim = until ?? ac.currentTime + .28; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
  while (next < lim) {
    const want = TH[mood.theme] ? mood.theme : 0, urgent = want === 'boss' || want === 'god' || cur === 'boss' || cur === 'god'; if (want !== cur && (cur === null || (urgent ? step % 4 === 0 : step % 32 === 0))) { cur = want; step = 0; song = null; if (want === 'boss' || want === 'god') gong(next, .4, 73); }
    const th = TH[cur], big = cur === 'boss' || cur === 'god', bar = step >> 5, sec = (bar >> 3) % 3; if (step % 256 === 0 || !song) song = compose(th, sec); const q = bar % 4, i = step % 32, n = song.P[q][i], st = 60 / th.b / 4, sw = i % 2 ? st * .12 : 0, t = next + sw, rest = !big && bar % 8 === 7 && i > 8, ch = song.ch[q][i >> 3];
    if (n && !rest) { let len = 1; while (len < 8 && i + len < 32 && !song.P[q][i + len]) len++; const f = hz(th, n.d), d = Math.min(len * st * .95, 1.5), alt = th.lead === 'sao' && bar % 8 < 2 && cur !== 'title'; if (th.lead === 'nhi') { nhi(f, t, d, .13); if (n.long || i % 8 === 0) tranh(f * 2, t, .22, 0, .3); } else if (th.lead === 'sao' && !alt) { sao(f * 2, t, d, .15); if (i % 16 === 0) tranh(f, t, .2, 0, -.3); } else { tranh(f, t, .5, n.o ? 2 : 0, -.12); if (n.o) tranh(hz(th, n.d + 1), t + st * .5, .22, 0, .15); if (bar % 8 > 3 && (i % 16 === 0 || n.long)) sao(f * 2, t, Math.max(d, st * 5), .07); } }
    if (i % (big ? 2 : 4) === 0 && (big || (i * 5 + bar) % 3)) tranh(hz(th, ch + [0, 2, 4, 2][(i >> 2) % 4]), t, big ? .3 : .22, 0, .3); // đệm rải
    if (i % 8 === 0) tranh(hz(th, ch - 5), t, .5); if (i % 16 === 0) pad(hz(th, ch - 5), t, st * 16, big ? .05 : .065); if (i === 28 && q === 3 && !big) for (let k = 0; k < 7; k++) tranh(hz(th, 4 + k), t + k * st * .33, .16, 0, k * .12 - .4); // vuốt dây
    const D = th.dr; if (D === 3) { if ([0, 6, 8, 14, 16, 22, 24, 27, 30].includes(i)) trong(t, .55); if (i % 8 === 4) trong(t, .42, 1); if (i % 2) lac(t, .09); if (bar % 4 === 3 && i > 23) trong(t, .3 + (i - 24) * .03, 1); } else if (D) { if (i % 16 === 0) trong(t, .34); if (i % 16 === 10 || (D === 2 && i % 16 === 6)) trong(t, .17, 1); if (i % 8 === 4) mo(t, .12); if (D === 2 && i % 4 === 2) lac(t, .05); } else if (i === 0 && bar % 2 === 0) gong(t, .09, 98);
    step++; next += st;
  }
}
export const resetMusic = () => { next = 0; step = 0; cur = null; song = null; };

// Âm thanh tổng hợp bằng WebAudio: hiệu ứng + nhạc ngũ cung tự sinh, không cần tệp mp3.
let ac, master, musicG, sfxG, nb; export const opt = { music: true, sfx: true };
export function initAudio() {
  if (ac) { ac.resume?.().catch(() => { }); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    musicG = ac.createGain(); sfxG = ac.createGain(); const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain();
    dl.delayTime.value = .38; fb.gain.value = .42; wet.gain.value = .35; musicG.connect(master); musicG.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master); sfxG.connect(master);
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply(); next = ac.currentTime + .3; setInterval(music, 120);
  } catch { ac = null; }
}
export function apply() { if (!ac) return; musicG.gain.value = opt.music ? .5 : 0; sfxG.gain.value = opt.sfx ? .55 : 0; }
export function suspend(h) { if (ac) (h ? ac.suspend() : ac.resume()).catch(() => { }); }
function tone(f, t, d, v, type = 'sine', f2, out = sfxG) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02);
}
function hiss(t, d, v, f, q = 1, f2) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b).connect(g).connect(sfxG); s.start(t, Math.random()); s.stop(t + d);
}
const last = {};
export function sfx(n) {
  if (!ac || !opt.sfx || ac.state !== 'running') return; const t = ac.currentTime; if (t - (last[n] || 0) < .045) return; last[n] = t;
  ({
    swing() { hiss(t, .16, .3, 900, 1.2, 2600); }, bolt() { hiss(t, .1, .25, 3000, 2, 900); tone(420, t, .09, .15, 'triangle', 160); },
    hit() { hiss(t, .09, .5, 700); tone(170, t, .1, .4, 'triangle', 70); }, crit() { hiss(t, .16, .7, 1500); tone(260, t, .2, .5, 'sawtooth', 60); tone(1400, t, .12, .15, 'square', 500); },
    hurt() { tone(150, t, .25, .5, 'sawtooth', 55); hiss(t, .15, .4, 400); }, roll() { hiss(t, .22, .3, 500, 1, 1500); },
    coin() { tone(1320, t, .09, .12, 'square'); tone(1760, t + .05, .14, .12, 'square'); }, gem() { [1568, 2093, 2637].forEach((f, i) => tone(f, t + i * .05, .25, .14)); },
    loot() { [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .07, .4, .2, 'triangle')); }, up() { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .07, .6, .22, 'triangle')); },
    drum() { tone(110, t, 1, 1, 'sine', 38); tone(330, t, .5, .22, 'triangle', 180); hiss(t, .25, .6, 220); }, fire() { hiss(t, .7, .6, 300, .8, 1400); tone(90, t, .6, .4, 'sawtooth', 200); },
    blade() { [900, 1200, 1500].forEach((f, i) => tone(f, t + i * .04, .3, .14, 'triangle', f * 1.4)); }, slam() { tone(80, t, .5, .8, 'sine', 30); hiss(t, .3, .5, 180); },
    zap() { hiss(t, .15, .45, 4000, 3, 1200); }, roar() { tone(130, t, 1.1, .6, 'sawtooth', 45); hiss(t, 1, .5, 350, 1, 120); }, ui() { tone(700, t, .06, .15, 'triangle', 900); }, enh() { tone(1200, t, .35, .25, 'triangle', 1250); hiss(t, .06, .5, 3000); }, no() { tone(180, t, .15, .25, 'square', 120); },
    die() { [392, 311, 262, 196].forEach((f, i) => tone(f, t + i * .18, .6, .3, 'triangle')); },
  })[n]?.();
}
let next = 0, step = 0, mel = 5; export const mood = { boss: false };
const PEN = [0, 2, 4, 7, 9];
const nt = (i, b = 220) => b * Math.pow(2, (PEN[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
function pluck(f, t, v, d) { tone(f, t, d, v, 'triangle', 0, musicG); tone(f * 2.01, t, d * .4, v * .35, 'sine', 0, musicG); }
function music() {
  if (!ac || ac.state !== 'running' || !opt.music) { if (ac) next = Math.max(next, ac.currentTime + .1); return; }
  while (next < ac.currentTime + .3) {
    const b = mood.boss, beat = b ? .165 : .3, s = step % 16;
    if (Math.random() < (b ? .75 : s % 4 === 0 ? .85 : s % 2 ? .22 : .5)) { mel += (Math.random() * 5 | 0) - 2; mel = Math.max(2, Math.min(12, mel)); pluck(nt(mel), next, b ? .13 : .16, b ? .5 : 1.3); }
    if (s % 8 === 0) pluck(nt([0, 3, 1, 2][(step >> 4) % 4], 110), next, .24, 2.4);
    if (b ? s % 4 === 0 || s === 6 || s === 14 : s === 0) tone(b ? 95 : 70, next, .35, b ? .5 : .22, 'sine', 40, musicG);
    step++; next += beat;
  }
}

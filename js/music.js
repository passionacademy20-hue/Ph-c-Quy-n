/* Nhạc nền: khúc cổ cầm nguyên bản, tổng hợp trực tiếp (dây gảy Karplus-Strong, bồi âm, tiêu, vang núi).
   Người chơi cũng có thể mở tệp nhạc của mình; tệp chỉ nằm trong trình duyệt này. */
const Music = (() => {
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = s => SEMI[s[0]] + 12 * (+s[1] + 1), hz = m => 440 * 2 ** ((m - 69) / 12);
  /* Mỗi đoạn 8 nhịp 4 phách. Ký hiệu nốt: tên:phách ; "/" vuốt lên từ dưới, "\\" vuốt xuống từ trên, "*" bồi âm, "~" rung ngân, "-" nghỉ */
  const PART = {
    mo: { q: 'D5*:1.5 A4*:.5 F5*:2 -:4 G5*:1 F5*:1 D5*:2 -:4 C5*:1 D5*:1 A4*:2 G4*:1 A4*:3 D5*:4 -:4', b: 'D2:8 G2:4 D2:4 F2:4 C2:4 D2:8' },
    a: { q: 'D3:1 /A3:2 G3:.5 F3:.5 /G3~:3 D3:1 F3:1 G3:.5 A3:.5 C4~:2 /A3~:4 D4:1.5 C4:.5 A3:1 G3:1 \\F3~:3 G3:1 C3:1 D3:.5 F3:.5 \\D3:2 D3~:4', b: 'D2:4 G2:4 F2:4 A2:4 D2:4 F2:4 C2:4 D2:4' },
    a2: { q: 'D4:.5 F4:.5 /G4~:3 F4:1 D4:1 C4~:2 A3:.5 C4:.5 /D4:2 A3:1 /G3~:4 F3:1 A3:1 /D4~:2 C4:.5 D4:.5 \\A3:3 G3:1 F3:.5 G3:.5 \\D3:2 D3~:4', b: 'G2:4 C2:4 D2:4 G2:4 F2:4 A2:4 C2:4 D2:4' },
    b: { q: 'D3:.5 A3:.5 D4:3 -:4 C3:.5 G3:.5 C4:3 -:2 A3:1 C4:1 F3:.5 C4:.5 F4:3 G3:.5 D4:.5 G4:3 A3:.5 F3:.5 G3:1 /A3:2 D3~:4', b: 'D2:8 C2:8 F2:4 G2:4 A2:4 D2:4', x: 'A4:4 G4:1 F4:1 D4:2 G4:3 A4:1 C5:2 A4:2 F4:3 G4:1 D4:4 C4:2 F4:2 D4:4' },
    c: { q: 'A4*:1 D5*:1 -:2 G4*:1 C5*:1 -:2 F4*:1 A4*:1 D5*:2 -:4 D3:1 F3:1 G3:1 A3:1 /C4~:3 A3:1 \\G3:2 F3:2 D3~:4', b: 'D2:4 C2:4 F2:8 G2:4 A2:4 C2:4 D2:4', x: '-:12 D5:3 C5:1 A4:4 G4:2 A4:2 F4:2 G4:2 D4:4' }
  };
  const ORDER = ['mo', 'a', 'a2', 'b', 'a', 'c', 'b', 'a2'], BEAT = 60 / 58;
  let nBuf = {}, rate0 = 0;

  function pluck(ac, m) { // dây tơ gảy: tiếng ồn đã làm mềm chạy vòng trong đường trễ
    const k = 'p' + m; if (nBuf[k]) return nBuf[k];
    const sr = ac.sampleRate, N = Math.round(sr / hz(m) - .5), len = Math.floor(sr * 6), buf = ac.createBuffer(1, len, sr), y = buf.getChannelData(0), ex = new Float32Array(N); let l = 0, s = m * 7919 + 13;
    const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1, soft = .16 + .1 * Math.min(1, (m - 36) / 30); for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) { l += (rn() - l) * soft; if (r) ex[i] = l; }
    const pos = Math.floor(N * .17); let mean = 0; for (let i = 0; i < N; i++) { y[i] = ex[i] - ex[(i + N - pos) % N]; mean += y[i]; } mean /= N; let mx = 0; for (let i = 0; i < N; i++) { y[i] -= mean; mx = Math.max(mx, Math.abs(y[i])); } for (let i = 0; i < N; i++) y[i] /= mx || 1;
    const T = 7.5 - (m - 36) * .09, g = 10 ** (-3 / (T * hz(m))); for (let i = N; i < len; i++) y[i] = g * .5 * (y[i - N] + (i > N ? y[i - N - 1] : 0));
    for (let i = 0; i < 60; i++) y[i] *= i / 60; for (let i = 0; i < 4000; i++) y[len - 1 - i] *= i / 4000;
    return (nBuf[k] = { buf, f: sr / (N + .5) });
  }
  function harm(ac, m) { // bồi âm: trong như chuông
    const k = 'h' + m; if (nBuf[k]) return nBuf[k]; const sr = ac.sampleRate, len = sr * 5, buf = ac.createBuffer(1, len, sr), y = buf.getChannelData(0), w = 2 * Math.PI * hz(m) / sr;
    for (let i = 0; i < len; i++) { const t = i / sr; y[i] = Math.min(1, i / 90) * (Math.sin(w * i) * Math.exp(-t * 1.15) + .32 * Math.sin(w * 2.001 * i) * Math.exp(-t * 2.2) + .12 * Math.sin(w * 3.003 * i) * Math.exp(-t * 4.5)) * .7 * Math.min(1, (len - i) / 4000); }
    return (nBuf[k] = { buf, f: hz(m) });
  }
  function rig(ac, dest) {
    if (rate0 !== ac.sampleRate) { nBuf = {}; rate0 = ac.sampleRate; }
    const inp = ac.createGain(), dry = ac.createGain(), wet = ac.createGain(), rev = ac.createConvolver(), out = ac.createGain(), n = Math.floor(ac.sampleRate * 3.4), ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const q = i / n; l += (Math.random() * 2 - 1 - l) * (.55 - .45 * q); d[i] = l * (1 - q) ** 3.2; } }
    rev.buffer = ir; let last = inp; for (const [f, g, q] of [[185, 5, 1.4], [430, 3, 1.2], [2600, -5, .7]]) { const b = ac.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.gain.value = g; b.Q.value = q; last.connect(b); last = b; }
    dry.gain.value = .75; wet.gain.value = .5; last.connect(dry); last.connect(rev); rev.connect(wet); dry.connect(out); wet.connect(out); out.connect(dest); return { ac, inp, out };
  }
  function string(R, t, m, v, d, o) {
    const ac = R.ac, b = o.h ? harm(ac, m) : pluck(ac, m), s = ac.createBufferSource(), g = ac.createGain(), r = hz(m) / b.f; s.buffer = b.buf; s.playbackRate.setValueAtTime(r, t);
    if (o.up || o.dn) { s.playbackRate.setValueAtTime(r * 2 ** ((o.up ? -2 : 2) / 12), t); s.playbackRate.setValueAtTime(r * 2 ** ((o.up ? -2 : 2) / 12), t + .13); s.playbackRate.linearRampToValueAtTime(r, t + .36); }
    if (o.vib) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 4.3; a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(0, t + .45); a.gain.linearRampToValueAtTime(r * .0075, t + .9); a.gain.linearRampToValueAtTime(0, t + 2.8); l.connect(a); a.connect(s.playbackRate); l.start(t); l.stop(t + 3); }
    g.gain.value = v; s.connect(g); g.connect(R.inp); s.start(t); s.stop(t + 5.5);
  }
  function xiao(R, t, m, d) { // tiếng tiêu xa
    const ac = R.ac, g = ac.createGain(), l = ac.createOscillator(), a = ac.createGain(), f = hz(m); l.frequency.value = 4.9; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(f * .007, t + Math.min(1.2, d)); l.connect(a);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.075, t + .22); g.gain.setValueAtTime(.075, t + Math.max(.25, d - .3)); g.gain.linearRampToValueAtTime(.0001, t + d + .12);
    for (const [k, v] of [[1, 1], [2, .16], [3, .06]]) { const o = ac.createOscillator(), q = ac.createGain(); o.frequency.value = f * k; q.gain.value = v; a.connect(o.frequency); o.connect(q); q.connect(g); o.start(t); o.stop(t + d + .2); } l.start(t); l.stop(t + d + .2); g.connect(R.inp);
  }
  function section(R, name, t0) { // xếp lịch một đoạn, trả về thời điểm kết thúc
    const P = PART[name], ev = []; let end = t0;
    const read = (s, fn) => { let t = t0; for (const w of s.split(' ')) { const [n, d] = w.split(':'), D = +d * BEAT; if (n !== '-') { const o = { up: n[0] === '/', dn: n[0] === '\\', vib: n.includes('~'), h: n.includes('*') }; ev.push([t, () => fn(ev.t, midi(n.replace(/[/\\~*]/g, '')), D, o), t]); } t += D; } end = Math.max(end, t); };
    read(P.q, (t, m, D, o) => string(R, t + Math.random() * .025, m, (o.h ? .3 : .5) * (.85 + Math.random() * .3), D, o));
    read(P.b, (t, m, D) => string(R, t, m, .34, D, {})); if (P.x) read(P.x, (t, m, D) => xiao(R, t, m, D));
    ev.sort((a, b) => a[0] - b[0]); return { end, ev };
  }
  const fire = (ev, until) => { while (ev.length && ev[0][0] < until) { const e = ev.shift(); ev.t = e[2]; e[1](); } };

  // ---------- Phát ----------
  let ac, R, timer, cur, step = 0, mode = 'cam', vol = .6, armed = false, own, raw, out2, seq = 0, name = '';
  const db = fn => new Promise(ok => { try { const q = indexedDB.open('cotuong3d', 1); q.onupgradeneeded = () => q.result.createObjectStore('nhac'); q.onerror = () => ok(null); q.onsuccess = () => { try { const r = fn(q.result.transaction('nhac', 'readwrite').objectStore('nhac')); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } }; } catch (e) { ok(null); } });
  function tick() { if (ac.state !== 'running') return; const t = ac.currentTime; if (!cur || (!cur.ev.length && cur.end - t < 1)) cur = section(R, ORDER[step++ % ORDER.length], Math.max(cur ? cur.end : 0, t + .15)); fire(cur.ev, t + .9); }
  function apply() {
    if (!armed) return; const cam = mode === 'cam', mine = mode === 'rieng' && raw;
    if ((cam || mine) && !ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); R = rig(ac, ac.destination); } catch (e) { return; }
    if (!ac) return; if (document.hidden || !(cam || mine)) { clearInterval(timer); timer = 0; ac.suspend().catch(() => {}); return; }
    ac.resume().catch(() => {}); R.out.gain.setTargetAtTime(cam ? vol * vol * 1.5 : 0, ac.currentTime, .15); if (cam && !timer) timer = setInterval(tick, 200); if (!cam) { clearInterval(timer); timer = 0; }
    if (!out2) { out2 = ac.createGain(); out2.gain.value = 0; out2.connect(ac.destination); } out2.gain.setTargetAtTime(mine ? vol * vol : 0, ac.currentTime, .15); if (mine && !own) play().catch(() => {});
  }
  document.addEventListener('visibilitychange', apply);
  // Giải mã thẳng trong trình duyệt, lặp vô hạn
  async function play() { const id = ++seq; own = {}; try { const b = await ac.decodeAudioData(await raw.arrayBuffer()); if (id !== seq) return; own = ac.createBufferSource(); own.buffer = b; own.loop = true; own.connect(out2); own.start(); } catch (e) { if (id === seq) { raw = own = null; name = ''; mode = 'cam'; apply(); throw e; } }  }
  const use = f => { seq++; if (own && own.stop) own.stop(); own = null; raw = f; name = f.name || 'Tệp của bạn'; };
  return {
    start() { if (!armed || (ac && ac.state !== 'running' && mode === 'cam' && !document.hidden)) { armed = true; apply(); } },
    set(m, v) { mode = m; vol = v; apply(); }, get name() { return name; },
    async load() { const f = await db(s => s.get('tep')); if (f && !raw) use(f); return name; },
    async file(f) { use(f); mode = 'rieng'; armed = true; own = {}; apply(); await play(); await db(s => s.put(f, 'tep')); },
    // Dựng ngoại tuyến để kiểm tra
    async render(sec, sr = 32000) { const o = new OfflineAudioContext(2, sec * sr, sr), r = rig(o, o.destination); let t = .1, i = 0; while (t < sec) { const s = section(r, ORDER[i++ % ORDER.length], t); fire(s.ev, 1e9); t = s.end; } const b = await o.startRendering(); nBuf = {}; rate0 = 0; return b; },
    get state() { return { mode, ac: ac && ac.state, own: !!(own && own.buffer), left: cur && cur.ev.length }; }, beats: () => Object.entries(PART).map(([k, p]) => [k, ...['q', 'b', 'x'].map(v => p[v] ? p[v].split(' ').reduce((a, w) => a + +w.split(':')[1], 0) : null)])
  };
})();

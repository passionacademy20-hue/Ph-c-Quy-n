/* Hiệu ứng: hệ hạt, vòng sóng, vệt chém, cột sáng, tia sét, vết nứt, mảnh vỡ có trọng lực; và âm thanh tổng hợp. */
const makeFX = (scene) => {
  const T = THREE, rnd = (a = 1, b) => (b == null ? (Math.random() * 2 - 1) * a : a + Math.random() * (b - a));
  const raw = c => new T.Color(c).convertLinearToSRGB(); // shader tự viết xuất thẳng sRGB
  const V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------- Hạt ----------
  function system(n, additive) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), size = new Float32Array(n);
    const d = Array.from({ length: n }, () => ({ l: 0 }));
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('col', new T.BufferAttribute(col, 4)); g.setAttribute('size', new T.BufferAttribute(size, 1));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; uniform float h; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size*h/-p.z; }',
      fragmentShader: additive ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),1.6); gl_FragColor=vec4(c.rgb*(1.+a*a*2.),a*c.a); }'
        : 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb,smoothstep(1.,.2,d)*c.a); }'
    });
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = additive ? 6 : 5; scene.add(pts);
    let cur = 0; const c = new T.Color();
    return {
      m,
      add(o) {
        const p = d[cur]; cur = (cur + 1) % n;
        c.set(o.c).convertLinearToSRGB();
        Object.assign(p, { x: o.p.x, y: o.p.y, z: o.p.z, vx: o.v ? o.v.x : 0, vy: o.v ? o.v.y : 0, vz: o.v ? o.v.z : 0, l: o.l || 1, m: o.l || 1, s: o.s || .2, e: o.e == null ? 0 : o.e, g: o.g || 0, k: o.k || 0, a: o.a == null ? 1 : o.a, r: c.r, gr: c.g, b: c.b, to: o.to || null, sw: o.sw || 0, cx: o.cx || 0, cz: o.cz || 0 });
      },
      step(dt) {
        for (let i = 0; i < n; i++) {
          const p = d[i];
          if (p.l <= 0) { if (size[i]) { size[i] = 0; col[i * 4 + 3] = 0; } continue; }
          p.l -= dt; const q = 1 - Math.max(0, p.l) / p.m, dr = Math.exp(-p.k * dt);
          p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.g * dt;
          if (p.to) { const f = dt * (2 + q * 14); p.vx += (p.to.x - p.x) * f; p.vy += (p.to.y - p.y) * f; p.vz += (p.to.z - p.z) * f; }
          if (p.sw) { const a = p.sw * dt, X = p.x - p.cx, Zz = p.z - p.cz, C = Math.cos(a), S = Math.sin(a); p.x = p.cx + X * C - Zz * S; p.z = p.cz + X * S + Zz * C; }
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.g > 0 && p.y < .03) { p.y = .03; p.vy *= -.35; p.vx *= .7; p.vz *= .7; }
          pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
          size[i] = p.l > 0 ? Math.max(0, p.s + (p.e - p.s) * q) : 0;
          col[i * 4] = p.r; col[i * 4 + 1] = p.gr; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * Math.min(1, (1 - q) * 2.2);
        }
        for (const k in g.attributes) g.attributes[k].needsUpdate = true;
      },
      clear() { d.forEach(p => (p.l = 0)); }
    };
  }
  const glow = system(1400, true), smoke = system(600, false);

  // ---------- Vật thể ngắn hạn ----------
  const live = []; // {t, d, step(q, dt), end}
  function temp(mesh, d, step) {
    scene.add(mesh); const o = { t: 0, d, step, end() { scene.remove(mesh); if (mesh.userData.own) mesh.geometry.dispose(); mesh.material.dispose(); } };
    live.push(o); step(0, 0); return mesh;
  }
  const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const ringMat = (c, frag) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: raw(c) }, a: { value: 1 }, q: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u; uniform vec3 c; uniform float a; uniform float q; void main(){ float d=length(u); ${frag} gl_FragColor=vec4(c*(1.+f),f*a); }` });
  const rubble = {}; for (const s of [1, -1]) rubble[s] = [0, 1, 2, 3].map(i => Army.merge([[new T.DodecahedronGeometry(.1), i % 2 ? 0x999999 : 0xdddddd, [0, 0, 0], [i, i * 2, 0], [1, .6 + i * .12, .8]]], s));
  const easeOut = q => 1 - (1 - q) ** 3;

  const fx = {
    glow, smoke, rnd, V,
    ring(p, c, r = 3, d = .6, y = .06) {
      const m = new T.Mesh(flat, ringMat(c, 'float f=smoothstep(.72,.95,d)*smoothstep(1.,.95,d);'));
      m.position.set(p.x, y, p.z); m.renderOrder = 4;
      temp(m, d, q => { m.scale.setScalar(.3 + r * 2 * easeOut(q)); m.material.uniforms.a.value = (1 - q) * .85; });
    },
    ball(p, c, r = 1.5, d = .4) {
      const m = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.userData.own = true; m.position.copy(p); temp(m, d, q => { m.scale.setScalar(.1 + r * easeOut(q)); m.material.opacity = (1 - q) ** 1.5 * .85; });
    },
    slash(p, yaw, tilt, c, r = 1.3, d = .32) {
      const g = new T.RingGeometry(.55, 1, 48, 1, 0, Math.PI * 1.15);
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: raw(c) }, q: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float q; void main(){ float r=length(u); float a=atan(u.y,u.x); if(a<0.)a+=6.2832; float k=a/3.613; float head=q*1.7; float f=smoothstep(head-.75,head,k)*smoothstep(head,head-.14,k)*smoothstep(1.,.8,k)*pow(smoothstep(.55,1.,r),1.7)*(1.-q*q); gl_FragColor=vec4(mix(c,vec3(1.),pow(f,2.))*2.,f);}' }));
      m.userData.own = true; m.position.copy(p); m.rotation.set(tilt, yaw, 0, 'YXZ'); m.scale.setScalar(r); m.renderOrder = 7;
      temp(m, d, q => { m.material.uniforms.q.value = q; m.scale.setScalar(r * (1 + q * .25)); });
    },
    pillar(p, c, r = .8, h = 14, d = .9) {
      const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 28, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: raw(c) }, a: { value: 1 } }, vertexShader: 'varying float y; varying float e; void main(){y=uv.y; vec3 n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); e=abs(dot(n,normalize(-p.xyz))); gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float y; varying float e; uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c*(1.+e*2.),a*pow(e,1.8)*(1.-y)*.9);}' }));
      m.userData.own = true; m.position.set(p.x, h / 2, p.z); m.renderOrder = 6;
      temp(m, d, q => { const w = r * (q < .15 ? q / .15 : 1 - (q - .15) * .9); m.scale.set(w, h, w); m.material.uniforms.a.value = (1 - q) * 1.3; });
    },
    bolt(p, c, h = 9) {
      const pts = []; let x = 0, z = 0;
      for (let i = 0; i <= 12; i++) { pts.push(V(p.x + x * (i / 12), i / 12 * h, p.z + z * (i / 12))); x = rnd(1.5); z = rnd(1.5); }
      const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', .05), 36, .055, 5);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(3), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.userData.own = true; temp(m, .28, q => { m.material.opacity = q < .15 || (q > .3 && q < .8) ? 1 - q * .6 : .15; });
    },
    crack(p, c, r = 2.2, d = 4) {
      const m = new T.Mesh(flat, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: raw(c) }, q: { value: 0 }, s: { value: Math.random() * 40 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u; uniform vec3 c; uniform float q; uniform float s; float h(float n){return fract(sin(n*91.7+s)*4375.5);} void main(){ float d=length(u); float a=atan(u.y,u.x)/6.2832+.5; float n=11.; float x=a*n+sin(d*13.+s)*.16; float id=mod(floor(x),n); float len=.45+.5*h(id); float w=abs(fract(x)-.5-.3*(h(id+7.)-.5))*d; float line=smoothstep(.055*(1.-d/len),.0,w)*step(d,len); float burn=smoothstep(.55,.0,d)*.55; float hot=max(0.,1.-q*3.); float al=max(line,burn)*(1.-smoothstep(.6,1.,q)); gl_FragColor=vec4(mix(vec3(.06,.03,.02),c*2.2,hot*line),al);}` }));
      m.position.set(p.x, .045, p.z); m.scale.setScalar(r * 2); m.renderOrder = 2; temp(m, d, q => { m.material.uniforms.q.value = q; });
    },
    sparks(p, c, n = 30, sp = 6, o = {}) { for (let i = 0; i < n; i++) { const v = V(rnd(), rnd(-.2, 1.1), rnd()).normalize().multiplyScalar(rnd(.25, 1) * sp); if (o.dir) v.addScaledVector(o.dir, sp * .7); glow.add({ p, v, c: i % 4 ? c : 0xffffff, l: rnd(.3, .9), s: rnd(.08, .22), g: 9, k: .8 }); } },
    dust(p, c = 0xb79a78, n = 8, sp = 1.6, s = .8) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; smoke.add({ p: V(p.x + Math.cos(a) * .2, .12, p.z + Math.sin(a) * .2), v: V(Math.cos(a) * sp * rnd(.4, 1), rnd(.2, .9), Math.sin(a) * sp * rnd(.4, 1)), c, l: rnd(.5, 1.1), s: s * .35, e: s * rnd(1, 1.7), a: .5, k: 2.6 }); } },
    boom(p, r = 1) {
      for (let i = 0; i < 46 * r; i++) { const v = V(rnd(), rnd(-.1, 1.2), rnd()).normalize().multiplyScalar(rnd(1, 5.5)); glow.add({ p, v, c: [0xff5a1a, 0xffa92e, 0xffe08a, 0xff3010][i % 4], l: rnd(.3, .75), s: rnd(.7, 1.5) * r, e: .1, k: 4 }); }
      for (let i = 0; i < 26 * r; i++) smoke.add({ p, v: V(rnd(2.6), rnd(.8, 3.4), rnd(2.6)), c: [0x3a322e, 0x57483f, 0x241f1e][i % 3], l: rnd(.9, 2), s: .5, e: rnd(1.6, 2.9) * r, a: .6, k: 1.9, g: -.6 });
      fx.sparks(p, 0xffb040, 40, 9); fx.ball(p, 0xffc060, 2.1 * r, .35);
    },
    // Quân bại trận rã thành từng bộ phận, rơi và nảy trên mặt bàn
    shatter(u, push, power = 4, spin = 9) {
      u.root.updateWorldMatrix(true, true);
      for (const k in u.parts) {
        const m = u.parts[k], w = new T.Mesh(m.geometry, m.material); w.castShadow = true;
        m.matrixWorld.decompose(w.position, w.quaternion, w.scale); scene.add(w);
        const v = V(rnd(), rnd(.5, 1.5), rnd()).multiplyScalar(power).add(push), ax = V(rnd(), rnd(), rnd()).normalize(), sp = rnd(.4, 1) * spin, s0 = w.scale.clone(), q4 = new T.Quaternion(), life = rnd(1.1, 1.9);
        live.push({ t: 0, d: life, step(q, dt) {
          v.y -= 13 * dt; w.position.addScaledVector(v, dt); w.quaternion.premultiply(q4.setFromAxisAngle(ax, sp * dt));
          if (w.position.y < .14) { w.position.y = .14; v.y = Math.abs(v.y) * .42; v.x *= .72; v.z *= .72; }
          w.scale.copy(s0).multiplyScalar(q > .7 ? Math.max(.001, 1 - (q - .7) / .3) : 1);
        }, end() { scene.remove(w); } });
      }
      // Vụn đá và bụi tung ra
      const c = V(); u.root.getWorldPosition(c); c.y += .7;
      for (let i = 0; i < 26; i++) {
        const w = new T.Mesh(rubble[u.side][i % 4], Army.material), sz = rnd(.35, 1.25) * (i < 5 ? 1.5 : 1), v = V(rnd(), rnd(.2, 1.5), rnd()).multiplyScalar(power * 1.1).addScaledVector(push, .8), rx = rnd(12), rz = rnd(12), life = rnd(1.4, 2.8);
        w.castShadow = true; w.position.set(c.x + rnd(.35), c.y + rnd(.5), c.z + rnd(.35)); w.scale.setScalar(sz); scene.add(w); let go = 1;
        live.push({ t: 0, d: life, step(q, dt) { v.y -= 14 * dt; w.position.addScaledVector(v, dt); w.rotation.x += rx * go * dt; w.rotation.z += rz * go * dt; if (w.position.y < .07 * sz) { w.position.y = .07 * sz; v.y = Math.abs(v.y) * .3; v.x *= .6; v.z *= .6; go *= .55; } if (q > .8) w.scale.setScalar(sz * Math.max(.001, (1 - q) / .2)); }, end() { scene.remove(w); } });
      }
      for (let i = 0; i < 26; i++) smoke.add({ p: V(c.x + rnd(.4), c.y + rnd(.6), c.z + rnd(.4)), v: V(rnd(2.4) + push.x * .3, rnd(.1, 1.8), rnd(2.4) + push.z * .3), c: [0xb9a68c, 0x9a8a76, 0xcdbda4][i % 3], l: rnd(.9, 2.1), s: .4, e: rnd(1.2, 2.3), a: .5, k: 2.2, g: .3 });
      scene.remove(u.root);
    },
    soul(p, c) { for (let i = 0; i < 34; i++) glow.add({ p: V(p.x + rnd(.4), rnd(.1, 1.2), p.z + rnd(.4)), v: V(rnd(.4), rnd(1.4, 3.6), rnd(.4)), c, l: rnd(.8, 1.8), s: rnd(.12, .34), g: -.8, k: .7, sw: 2.4, cx: p.x, cz: p.z }); },
    step(dt) {
      glow.step(dt); smoke.step(dt);
      for (let i = live.length - 1; i >= 0; i--) { const o = live[i]; o.t += dt; if (o.t >= o.d) { o.end(); live.splice(i, 1); } else o.step(o.t / o.d, dt); }
    },
    clear() { glow.clear(); smoke.clear(); live.forEach(o => o.end()); live.length = 0; }
  };
  return fx;
};

/* Âm thanh tổng hợp bằng WebAudio, không cần tệp nhạc */
const Sound = (() => {
  let ac, out, noiseBuf, on = true;
  const init = () => {
    if (!ac) try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .55; out.connect(g); g.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { on = false; }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  };
  const env = (g, t, v, d, a = .005) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const tone = (f0, f1, d, v, type = 'sine', w = 0, a) => { const t = ac.currentTime + w, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, d, a); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1); };
  const noise = (f0, f1, d, v, q = 1, type = 'bandpass', w = 0, a) => { const t = ac.currentTime + w, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, v, d, a); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + d + .1); };
  const clang = () => { noise(1900, 500, .09, .8, 2.5); noise(800, 200, .2, .6, 1.5); };
  const L = {
    step: () => noise(500, 180, .07, .16, 1, 'lowpass'), hoof: () => { tone(190, 70, .07, .28); noise(1300, 500, .04, .12); }, stomp: () => { tone(90, 36, .22, .6); noise(300, 80, .16, .3, 1, 'lowpass'); }, wheel: () => noise(320, 200, .12, .16, 3),
    select: () => { tone(520, 780, .09, .13, 'triangle'); }, deny: () => tone(170, 120, .13, .16, 'square'),
    whoosh: () => noise(500, 2600, .22, .4, 1.4, 'bandpass', 0, .06), hit: () => { clang(); noise(3000, 400, .18, .5); tone(150, 50, .2, .6); },
    boom: () => { tone(120, 26, .9, 1); noise(1800, 60, 1.1, .95, .6, 'lowpass'); noise(5000, 900, .12, .5); }, fire: () => { tone(200, 40, .4, .9); noise(2600, 120, .45, .8, .7, 'lowpass'); }, fuse: () => noise(6000, 7500, .45, .1, 2, 'bandpass', 0, .1),
    trumpet: () => { tone(330, 620, .32, .2, 'sawtooth', 0, .05); tone(610, 480, .4, .18, 'sawtooth', .3, .03); tone(335, 610, .32, .12, 'square', 0, .05); }, neigh: () => { for (let i = 0; i < 7; i++) tone(1150 - i * 80, 900 - i * 70, .07, .1, 'sawtooth', i * .065); }, roar: () => { tone(140, 62, .5, .35, 'sawtooth', 0, .06); noise(500, 160, .5, .4, 1, 'lowpass', 0, .06); },
    wind: () => { noise(260, 1500, .95, .5, 2.5, 'bandpass', 0, .35); noise(900, 300, .7, .25, 2, 'bandpass', .5); }, holy: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.01, 1, .12, 'triangle', i * .05, .04)); }, thunder: () => { noise(7000, 200, .25, .8, .5, 'lowpass'); tone(90, 28, 1.3, .8); noise(400, 60, 1.4, .7, .6, 'lowpass', .06); },
    crumble: () => { noise(420, 90, .5, .45, .7, 'lowpass'); for (let i = 0; i < 14; i++) noise(500 + Math.random() * 1500, 180, .05, .3 * Math.random() + .06, 1.6, 'bandpass', .04 + Math.random() * .9); }, wake: () => { noise(260, 420, .3, .3, 3, 'bandpass', 0, .05); noise(1500, 700, .16, .07, 2, 'bandpass', .05); }, splash: () => noise(1700, 500, .26, .22, .8, 'bandpass', 0, .02),
    check: () => { tone(98, 96, 1.3, .5, 'triangle'); [1, 2.4, 3.8].forEach(k => tone(196 * k, 190 * k, 1.4, .1 / k)); }, win: () => { [392, 523, 659, 784, 1046].forEach((f, i) => { tone(f, f, .45, .2, 'triangle', i * .13); tone(f / 2, f / 2, .45, .14, 'sawtooth', i * .13); }); }, lose: () => [392, 349, 311, 233].forEach((f, i) => tone(f, f * .98, .55, .2, 'triangle', i * .24))
  };
  return { init, play(n) { if (on && ac && ac.state === 'running') L[n](); }, get on() { return on; }, set on(v) { on = v; } };
})();

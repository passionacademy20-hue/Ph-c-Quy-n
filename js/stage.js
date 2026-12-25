/* Sân khấu: ánh sáng, bầu trời, núi non, bàn cờ, dòng sông, camera. Mỗi ô cờ rộng 2 đơn vị. */
const makeStage = (canvas) => {
  const T = THREE, PI = Math.PI, small = Math.min(screen.width, screen.height) < 600;
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .5, 400);
  const HAZE = 0xf3c9a0; scene.fog = new T.Fog(HAZE, 58, 190);
  const px = i => (i % 9 - 4) * 2, pz = i => (((i / 9) | 0) - 4.5) * 2, at = i => new T.Vector3(px(i), 0, pz(i));

  // ---------- Trời: bình minh xanh ngọc và hồng đào ----------
  const sky = new T.Mesh(new T.SphereGeometry(200, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d; void main(){ float h=d.y; vec3 a=vec3(.96,.66,.42),b=vec3(.90,.52,.42),c=vec3(.20,.42,.50),e=vec3(.06,.20,.30); vec3 k=mix(a,b,smoothstep(.0,.12,h)); k=mix(k,c,smoothstep(.08,.38,h)); k=mix(k,e,smoothstep(.35,.9,h)); float s=dot(normalize(d),normalize(vec3(-.55,.2,-.8))); k+=vec3(1.,.72,.4)*(smoothstep(.992,.995,s)*.9+pow(max(s,0.),18.)*.35); gl_FragColor=vec4(k,1.); }' }));
  scene.add(sky);

  // Môi trường phản chiếu cho giáp kim loại
  { const e = new T.Scene(), add = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new T.Color(0x39505a); add(0xffd9a8, 9, -6, 5, -5, 5, 4); add(0xfff4e0, 5, 5, 7, 3, 5, 5); add(0x8fd0e0, 3, 7, 1, -4, 3, 7); add(0xc07040, 1.2, 0, -6, 0, 14, 14); add(0xffffff, 3, 0, 3, 9, 8, 2);
    const g = new T.PMREMGenerator(R); scene.environment = g.fromScene(e, .03).texture; g.dispose(); }

  const sun = new T.DirectionalLight(0xffdcae, 3.3); sun.position.set(-17, 20, 7); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1536 : 2560); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 5, far: 55 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  const flash = new T.PointLight(0xffa040, 0, 14, 1.6);
  scene.add(sun, new T.HemisphereLight(0xbfe4ee, 0x8a5a3a, .75), flash);

  // ---------- Địa hình ----------
  let seed = 7; const rn = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Biển mây bên dưới, bàn cờ đặt trên một đỉnh núi đá
  const sea = new T.Mesh(new T.CircleGeometry(190, 48).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec3 w; void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec3 w; uniform float t; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float f(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+9.)*.15+n(p*9.)*.08;}
      void main(){ vec2 p=w.xz*.075+vec2(t*.03,0.); p+=vec2(f(p+t*.012),f(p+5.))*1.3; float a=f(p),b=f(p+vec2(.16,.1)); float lit=clamp((a-b)*3.4+.5,0.,1.); vec3 c=mix(vec3(.17,.38,.44),vec3(.55,.66,.66),smoothstep(.3,.56,a)); c=mix(c,mix(vec3(.72,.62,.60),vec3(1.,.87,.72),lit),smoothstep(.44,.72,a)); c=mix(c,vec3(.95,.68,.48),smoothstep(45.,165.,length(w.xz))); gl_FragColor=vec4(c,1.); }` }));
  sea.position.y = -11; scene.add(sea);
  const rock = new T.CylinderGeometry(17.5, 27, 13, 40, 7), rp = rock.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i), a = Math.atan2(z, x), y = rp.getY(i), r = Math.hypot(x, z); if (r < 1) continue; const k = 1 + .07 * Math.sin(a * 5 + y * .5) + .05 * Math.sin(a * 11 - y) + .03 * Math.sin(a * 23 + y * 2); rp.setX(i, x * k); rp.setZ(i, z * k); }
  rock.computeVertexNormals(); const cliff = new T.Mesh(rock, Army.stone({ color: 0x6c6553 }, .3)); cliff.position.y = -8.25; cliff.receiveShadow = true; scene.add(cliff);
  const mount = (x, z, r, h, c) => {
    const g = new T.ConeGeometry(r, h, 22, 9), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + .5, a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + .22 * Math.sin(a * 3 + x) + .13 * Math.sin(a * 7 + z + y * 6) + .3 * Math.sin(y * PI); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); const m = new T.Mesh(g, Army.stone({ color: c, envMapIntensity: .2 }, .16)); m.position.set(x, h / 2 - 14, z); m.rotation.y = rn() * 6; scene.add(m);
  };
  for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2 + rn() * .15, d = i % 2 ? 36 + rn() * 14 : 66 + rn() * 40; mount(Math.cos(a) * d, Math.sin(a) * d, i % 2 ? 5 + rn() * 3 : 9 + rn() * 9, i % 2 ? 9 + rn() * 7 : 22 + rn() * 30, [0x3f6b62, 0x56796a, 0x2f5a5c][i % 3]); }
  // Tùng, đá quanh sân
  const N = 70, trunk = new T.InstancedMesh(new T.CylinderGeometry(.12, .2, 1.4, 6), new T.MeshStandardMaterial({ color: 0x5b3a28, roughness: 1 }), N), leaf = new T.InstancedMesh(new T.ConeGeometry(1, 1.5, 8), Army.stone({ color: 0xffffff, envMapIntensity: .15 }, 1.1), N * 3);
  const o = new T.Object3D(), col = new T.Color();
  for (let i = 0; i < N; i++) { const a = rn() * 6.283, d = 15.7 + rn() * 1.9, s = .45 + rn() * .65, x = Math.cos(a) * d, z = Math.sin(a) * d; o.rotation.set(0, rn() * 6, 0); o.position.set(x, -1.7 + .6 * s, z); o.scale.setScalar(s); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix); for (let k = 0; k < 3; k++) { o.position.y = -1.7 + (1.5 + k * .8) * s; o.scale.setScalar(s * (1.15 - k * .28)); o.updateMatrix(); leaf.setMatrixAt(i * 3 + k, o.matrix); leaf.setColorAt(i * 3 + k, col.setHSL(.24 + rn() * .1, .3, .13 + k * .03)); } }
  scene.add(trunk, leaf);

  // ---------- Bàn cờ ----------
  // Nền gạch nung cũ: một canvas màu, một canvas độ cao cho gạch lồi, mạch lõm
  const W = 1152, H = 1280, mk = () => { const c = document.createElement('canvas'); c.width = W * 1.5; c.height = H * 1.5; const x = c.getContext('2d'); x.setTransform(1.5, 0, 0, 1.5, 0, 0); return x; }, g = mk(), hg = mk();
  const tex = new T.CanvasTexture(g.canvas), hTex = new T.CanvasTexture(hg.canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = hTex.anisotropy = 8;
  function drawBoard() { // 64px mỗi đơn vị; mặt bàn 18 x 20
    const X = c => 64 + c * 128, Y = r => 64 + r * 128; seed = 99;
    g.fillStyle = '#4b4238'; g.fillRect(0, 0, W, H); hg.fillStyle = '#3a3a3a'; hg.fillRect(0, 0, W, H);
    // Gạch xếp so le, mỗi viên một sắc độ, góc mẻ ngẫu nhiên
    const bw = 128 / 3, bh = 128 / 6;
    for (let r = 0; r < H / bh; r++) for (let c = -1; c < W / bw; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0) + 1.4 + rn(), y = r * bh + 1.4 + rn(), w = bw - 2.6 - rn() * 1.6, h = bh - 2.6 - rn() * 1.4, old = rn();
      const hue = 18 + rn() * 18, sat = old < .3 ? 6 : old > .9 ? 22 : 9 + rn() * 9, li = 32 + rn() * 15, k = [0, 1, 2, 3].map(() => (rn() < .24 ? 4 + rn() * 6 : 1 + rn() * 1.6));
      const path = z => { z.beginPath(); z.moveTo(x + k[0], y); z.lineTo(x + w - k[1], y); z.lineTo(x + w, y + k[1] * .7); z.lineTo(x + w, y + h - k[2] * .8); z.lineTo(x + w - k[2], y + h); z.lineTo(x + k[3], y + h); z.lineTo(x, y + h - k[3] * .7); z.lineTo(x, y + k[0] * .8); z.closePath(); z.fill(); };
      g.fillStyle = `hsl(${hue} ${sat}% ${li}%)`; path(g); const v = 150 + rn() * 70 | 0; hg.fillStyle = `rgb(${v},${v},${v})`; path(hg);
      g.fillStyle = 'rgba(255,225,190,.13)'; g.fillRect(x + 4, y, w - 8, 2); g.fillStyle = 'rgba(20,8,4,.24)'; g.fillRect(x + 4, y + h - 2.5, w - 8, 2.5);
      for (let i = 0; i < 9; i++) { const px = x + rn() * w, py = y + rn() * h, s = .6 + rn() * 2.1, d = rn() > .45; g.fillStyle = d ? 'rgba(30,16,10,.4)' : 'rgba(226,200,166,.28)'; g.fillRect(px, py, s, s); if (d) { hg.fillStyle = '#555'; hg.fillRect(px, py, s, s); } }
      if (rn() < .13) { let px = x + rn() * w, py = y; for (const z of [g, hg]) { z.strokeStyle = z === g ? 'rgba(24,12,8,.8)' : '#222'; z.lineWidth = 1.5; } g.beginPath(); hg.beginPath(); g.moveTo(px, py); hg.moveTo(px, py); while (py < y + h) { px += (rn() - .5) * 13; py += 6; g.lineTo(px, py); hg.lineTo(px, py); } g.stroke(); hg.stroke(); }
    }
    const blob = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (let i = 0; i < 70; i++) blob(rn() * W, rn() * H, 40 + rn() * 150, i % 3 ? '196,170,134' : '28,20,16', .07 + rn() * .15); // bụi và vết ố
    for (let i = 0; i < 900; i++) { const e = rn() < .6, x = rn() * W, y = e ? Math.round(rn() * H / bh) * bh + (rn() - .5) * 5 : rn() * H, u = n2(x / 150, y / 150); if (u < .52) continue; g.fillStyle = `rgba(${70 + rn() * 34 | 0},${84 + rn() * 30 | 0},${42 + rn() * 16 | 0},${.3 + rn() * .4})`; g.beginPath(); g.ellipse(x, y, 2 + rn() * 8, 1 + rn() * 2.4, 0, 0, 7); g.fill(); } // rêu ở mạch
    { // lớp bụi đất và ám khói theo từng điểm ảnh
      const m = document.createElement('canvas'); m.width = W; m.height = H; const z = m.getContext('2d'), im = z.createImageData(W, H), D = im.data;
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const a = n2(x / 95, y / 95) * .5 + n2(x / 31 + 9, y / 31) * .28 + n2(x / 7, y / 7 + 5) * .22, s = Math.random(), d = a > .5; D[i] = d ? 168 : 22; D[i + 1] = d ? 148 : 17; D[i + 2] = d ? 118 : 13; D[i + 3] = Math.min(150, Math.abs(a - .5) * 420 + s * 46); }
      z.putImageData(im, 0, 0); g.drawImage(m, 0, 0, W, H);
    }
    for (const q of [0, 7]) { g.fillStyle = q ? 'rgba(150,34,20,.2)' : 'rgba(30,48,84,.26)'; g.fillRect(X(3), Y(q), 256, 256); }
    // Đường kẻ: nẹp đá vôi sáng khảm vào nền, mòn và gãy từng đoạn
    const line = (a, b, c, d, w = 8) => {
      const x0 = X(a), y0 = Y(b), x1 = X(c), y1 = Y(d), L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; for (const z of [g, hg]) { z.lineCap = 'butt'; z.strokeStyle = z === g ? '#2b1f18' : '#1c1c1c'; z.lineWidth = w + 5; z.beginPath(); z.moveTo(x0, y0); z.lineTo(x1, y1); z.stroke(); }
      for (let s = 0; s < L;) { const l = Math.min(L - s, 22 + rn() * 46), t = 158 + rn() * 44 | 0, j = (rn() - .5) * 1.4; for (const z of [g, hg]) { z.strokeStyle = z === g ? `rgb(${t},${t * .91 | 0},${t * .76 | 0})` : '#e6e6e6'; z.lineWidth = w - rn() * 1.6; z.beginPath(); z.moveTo(x0 + ux * (s + .8) - uy * j, y0 + uy * (s + .8) + ux * j); z.lineTo(x0 + ux * (s + l - .8) - uy * j, y0 + uy * (s + l - .8) + ux * j); z.stroke(); } s += l; }
    };
    for (const q of [0, 5]) { line(3, q ? 7 : 0, 5, q ? 9 : 2, 5.5); line(5, q ? 7 : 0, 3, q ? 9 : 2, 5.5); for (let c = 0; c < 9; c++) line(c, q, c, q + 4); for (let r = q; r < q + 5; r++) line(0, r, 8, r); }
    line(0, 4, 0, 5); line(8, 4, 8, 5); const o = .17; line(-o, -o, 8 + o, -o, 6); line(-o, 9 + o, 8 + o, 9 + o, 6); line(-o, -o, -o, 9 + o, 6); line(8 + o, -o, 8 + o, 9 + o, 6);
    for (const [r, c] of [[2, 1], [2, 7], [7, 1], [7, 7], ...[0, 2, 4, 6, 8].flatMap(c => [[3, c], [6, c]])]) for (const s of [-1, 1]) for (const v of [-1, 1]) { if ((c === 0 && s < 0) || (c === 8 && s > 0)) continue; for (const [k, w] of [['#2b1f18', 7], ['#cfc0a2', 4]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(X(c) + s * 13, Y(r) + v * 32); g.lineTo(X(c) + s * 13, Y(r) + v * 13); g.lineTo(X(c) + s * 32, Y(r) + v * 13); g.stroke(); } }
    tex.needsUpdate = hTex.needsUpdate = true;
  }
  function n2(x, y) { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, m = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t); return m(m(h(i, j), h(i + 1, j), f), m(h(i, j + 1), h(i + 1, j + 1), f), k); }
  drawBoard();
  const top = new T.Mesh(new T.PlaneGeometry(18, 20).rotateX(-PI / 2), new T.MeshStandardMaterial({ map: tex, bumpMap: hTex, bumpScale: 2.4, roughness: .93, envMapIntensity: .4 })); top.receiveShadow = true; scene.add(top);
  const wood = Army.stone({ color: 0x8d7a66 }, .8), gold = Army.stone({ color: 0xa58e6c }, 1), stone = Army.stone({ color: 0x8f8472 }, .55), pole = new T.MeshStandardMaterial({ color: 0x3a261a, roughness: .9 });
  const box = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = b.castShadow = true; scene.add(b); return b; };
  box(18, .9, 20, 0, -.46, 0, wood); for (const s of [-1, 1]) { box(.6, 1.15, 21.2, s * 9.3, -.42, 0, wood); box(19.2, 1.15, .6, 0, -.42, s * 10.3, wood); box(.09, .05, 20, s * 9.12, .165, 0, gold); box(18.2, .05, .09, 0, .165, s * 10.12, gold); }
  box(21.6, .5, 23.6, 0, -1.2, 0, stone); box(24, .4, 26, 0, -1.55, 0, stone);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(.95, 1.4, .95, x * 9.3, -.38, z * 10.3, gold);

  // Sông chảy giữa bàn
  const label = document.createElement('canvas'); label.width = 2048; label.height = 200; const labelTex = new T.CanvasTexture(label);
  const river = new T.Mesh(new T.PlaneGeometry(17.7, 1.72, 1, 1).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, m: { value: labelTex }, flip: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u; uniform float t; uniform sampler2D m; uniform float flip; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec2 p=vec2(u.x*17.7,u.y*1.72); float a=n(p*vec2(1.1,3.)+vec2(-t*.9,0.)), b=n(p*vec2(2.3,6.)+vec2(-t*1.5,t*.2)); float w=abs(a+b*.6-.8); float foam=smoothstep(.07,.0,w); float ed=min(u.y,1.-u.y)*1.72; float bank=smoothstep(.0,.16,ed+(b-.5)*.09); vec3 c=mix(vec3(.05,.13,.13),vec3(.17,.33,.30),a*.8+b*.3); c+=foam*vec3(.30,.36,.30)*.38+ (1.-smoothstep(.1,.24,ed))*.1; vec2 q=flip>.5?1.-u:u; float l=texture2D(m,q+vec2((a-.5)*.004,(b-.5)*.03)).a; c=mix(c,vec3(.86,.80,.64),l*.85); gl_FragColor=vec4(c,bank*.96); }` }));
  river.position.y = .025; river.renderOrder = 1; scene.add(river);
  function drawLabel() { const c = label.getContext('2d'); c.clearRect(0, 0, 2048, 200); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 130px Charm, "Times New Roman", serif'; c.fillText('Sở Hà', 520, 104); c.fillText('Hán Giới', 1528, 104); labelTex.needsUpdate = true; }

  // ---------- Cờ trận và lư lửa ----------
  const flags = [];
  for (const s of [1, -1]) for (const x of [-10.9, 10.9]) for (const z of [4, 9]) {
    box(.11, 5.4, .11, x, 1.1, s * z, pole); const k = new T.Mesh(new T.SphereGeometry(.15, 12, 10), gold); k.position.set(x, 3.9, s * z); scene.add(k);
    const fg = new T.PlaneGeometry(1.7, 2.4, 10, 6); fg.translate(.85, 0, 0); const m = new T.Mesh(fg, new T.MeshStandardMaterial({ color: s > 0 ? 0x8a2a1c : 0x28365a, side: T.DoubleSide, roughness: .8, emissive: s > 0 ? 0x1c0503 : 0x05091a }));
    m.position.set(x, 2.45, s * z); m.rotation.y = x > 0 ? -.35 : PI + .35; m.castShadow = true; m.userData.b = fg.attributes.position.array.slice(); scene.add(m); flags.push(m);
  }
  const fires = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const b = new T.Mesh(new T.CylinderGeometry(.5, .26, .5, 10), gold); b.position.set(x * 9.3, .55, z * 10.3); b.castShadow = true; scene.add(b); fires.push(new T.Vector3(x * 9.3, .85, z * 10.3)); }
  // Mây trôi
  const cc = document.createElement('canvas'); cc.width = cc.height = 128; { const c = cc.getContext('2d'), q = c.createRadialGradient(64, 64, 4, 64, 64, 64); q.addColorStop(0, 'rgba(255,236,214,.75)'); q.addColorStop(1, 'rgba(255,236,214,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }
  const ct = new T.CanvasTexture(cc), clouds = []; for (let i = 0; i < 20; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: .55 })); const a = i / 20 * 6.283; s.position.set(Math.cos(a) * 58, 1 + rn() * 9, Math.sin(a) * 58); s.scale.set(30 + rn() * 26, 6 + rn() * 7, 1); scene.add(s); clouds.push(s); }

  // ---------- Camera: kéo xoay, chụm/lăn để phóng ----------
  const view = { az: 0, ph: .7, zoom: 1, taz: 0, tph: .7, tz: 1 }, cine = { k: 0, p: new T.Vector3(), d: 9, az: 0, ph: 1.02 }, shake = { a: 0 }, fit = { d: 30, y: 0 };
  let w = 0, h = 0, ratio = Math.min(devicePixelRatio || 1, 2);
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return; w = r.width; h = r.height; R.setPixelRatio(ratio); R.setSize(w, h, false); const off = w <= 640 ? 34 : 30; cam.aspect = w / h; cam.setViewOffset(w, h, 0, off, w, h); cam.updateProjectionMatrix();
    const t = Math.tan(cam.fov * PI / 360), a = w / h; view.tall = a < .8; fit.d = Math.max(20.5 / (2 * t) * .9 / (1 - 100 / h), 20 / (2 * t * a) + 5.5);
  }
  const A = new T.Vector3(), B = new T.Vector3(), L = new T.Vector3();
  function place(dt, t) {
    const e = 1 - Math.exp(-dt * 9); view.az += (view.taz - view.az) * e; view.ph += (view.tph - view.ph) * e; view.zoom += (view.tz - view.zoom) * e;
    const d = fit.d * view.zoom; A.set(Math.sin(view.az) * Math.sin(view.ph) * d, Math.cos(view.ph) * d, Math.cos(view.az) * Math.sin(view.ph) * d); L.set(0, 0, 0); A.z += Math.cos(view.az) * .4; L.z = Math.cos(view.az) * .4; L.x = Math.sin(view.az) * .4;
    if (cine.k > .001) { const k = cine.k * cine.k * (3 - 2 * cine.k); B.set(cine.p.x + Math.sin(cine.az) * Math.sin(cine.ph) * cine.d, cine.p.y + .6 + Math.cos(cine.ph) * cine.d, cine.p.z + Math.cos(cine.az) * Math.sin(cine.ph) * cine.d); A.lerp(B, k); L.lerp(B.set(cine.p.x, .7 + cine.p.y, cine.p.z), k); }
    if (shake.a > .001) { const s = shake.a; A.x += Math.sin(t * 71) * s; A.y += Math.sin(t * 93 + 1) * s; A.z += Math.cos(t * 83) * s; shake.a *= Math.exp(-dt * 6); }
    cam.position.copy(A); cam.lookAt(L); sky.position.copy(A); river.material.uniforms.flip.value = Math.cos(view.az) < 0 ? 1 : 0;
  }
  function ambient(dt, t, fx, calm) {
    river.material.uniforms.t.value = sea.material.uniforms.t.value = t;
    for (const f of flags) { const p = f.geometry.attributes.position, b = f.userData.b; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.array[i * 3 + 2] = Math.sin(x * 2.6 - t * 5 + f.position.z) * .16 * x; } p.needsUpdate = true; }
    clouds.forEach((c, i) => { const a = i / 20 * 6.283 + t * .004; c.position.x = Math.cos(a) * 58; c.position.z = Math.sin(a) * 58; });
    if (!calm) { for (const f of fires) if (Math.random() < dt * 26) fx.glow.add({ p: fx.V(f.x + fx.rnd(.2), f.y, f.z + fx.rnd(.2)), v: fx.V(fx.rnd(.25), fx.rnd(1, 2.2), fx.rnd(.25)), c: Math.random() < .5 ? 0xff6a1a : 0xffb347, l: .7, s: .75, e: .05 });
      if (Math.random() < dt * 5) fx.smoke.add({ p: fx.V(fx.rnd(11), 7, fx.rnd(11)), v: fx.V(.5, -.75, .3), c: 0xf59aa6, l: 9, s: .15, e: .13, a: .9, sw: .1 }); }
    flash.intensity *= Math.exp(-dt * 7);
  }
  const burst = (p, c, i = 120) => { flash.position.set(p.x, 1.8, p.z); flash.color.set(c); flash.intensity = i; };

  // Tự giảm độ phân giải khi máy yếu
  let acc = 0, cnt = 0, tick = 0; const pace = dt => { acc += dt; if (!R.shadowMap.autoUpdate) R.shadowMap.needsUpdate = ++tick % 3 === 0; if (++cnt === 50) { const m = acc / 50; if (m > .03) R.shadowMap.autoUpdate = false; if (m > .03 && ratio > .8) { ratio = Math.max(.75, ratio * .82); resize(); } acc = cnt = 0; } };
  return { R, scene, cam, at, px, pz, view, cine, shake, resize, place, ambient, burst, pace, drawLabel, render: () => R.render(scene, cam), size: () => [w, h] };
};

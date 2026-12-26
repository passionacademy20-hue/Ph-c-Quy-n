// Lõi đồ hoạ: renderer, vật liệu, hậu kỳ (bloom), hạt, vệt chém, vòng cảnh báo.
import * as T from '../lib/three.module.min.js';
import { TAU, clamp } from './util.js';
export { T };

// Mọi tham số hiệu ứng gom ở đây để tinh chỉnh một chỗ
export const FX = {
  jade: '#92f5dc', gold: '#ffc84a', bronze: '#c89b51', lava: '#ff782f', danger: '#ff4a1c',
  trailLife: .15, slashDur: .16,          // vệt kiếm bám đầu lưỡi, tan trong 120–180 ms
  impact: .13, impactCrit: .2,            // tia chạm (giây)
  numLife: .8, numMerge: .28,             // số sát thương: thời gian sống, khoảng gộp
  flashMax: .12,                          // trần chớp sáng toàn màn hình
  mist: [0, .16, .22], ghosts: [0, 3, 3], // sương rìa và bóng mờ theo mức đồ họa Nhẹ / Vừa / Đẹp
  deco: [.4, .75, 1],                     // tỉ lệ hạt trang trí theo mức đồ họa
};

export const U = { uT: { value: 0 }, uPS: { value: new T.Vector2() }, uPD: { value: 20 }, uRY: { value: 800 }, uOcc: { value: 1 }, uRim: { value: new T.Color('#ffe9c0') } };
// Gốc toạ độ di động (bội số 512) giữ độ chính xác khi đi xa vô hạn.
export const O = { x: 0, z: 0 };
const K = TAU / 512;
export const baseH = (x, z) => .42 * Math.sin(x * K * 6 + 1.3) + .36 * Math.sin(z * K * 8) + .28 * Math.sin((x + z) * K * 5 + 2.1);
const GH = `float bh(vec2 p){return .42*sin(p.x*${(K * 6).toFixed(8)}+1.3)+.36*sin(p.y*${(K * 8).toFixed(8)})+.28*sin((p.x+p.y)*${(K * 5).toFixed(8)}+2.1);}`;

// ---------- Vật liệu ----------
function inject(m, { occ = 0, rim = 0, glow = 3 } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); if (rim) { s.uniforms.uSw = m.userData.sw; s.uniforms.uSc = m.userData.sc; }
    s.vertexShader = 'attribute float glow;attribute float sway;varying float vGlow;uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vGlow=glow; if(sway>0.){vec3 w=(modelMatrix*vec4(position,1.)).xyz;transformed.x+=sin(uT*1.7+w.x*.4+w.z*.3)*.13*sway;transformed.z+=cos(uT*1.3+w.x*.3)*.08*sway;}`);
    s.fragmentShader = 'varying float vGlow;uniform vec2 uPS;uniform float uPD,uRY,uOcc,uT;uniform vec3 uRim;' + (rim ? 'uniform float uSw;uniform vec3 uSc;' : '') + '\n' + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${occ ? `if(uOcc>.5&&vViewPosition.z<uPD-1.6){float d=distance(gl_FragCoord.xy,uPS)/uRY;vec2 q=mod(floor(gl_FragCoord.xy),4.);float th=fract(dot(q,vec2(.25,.5625))+q.x*q.y*.3125);float o=.17*uOcc;if(d<o&&th>smoothstep(.35*o,o,d))discard;}` : ''}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vColor.rgb*max(vGlow,0.)*${glow.toFixed(1)};
      if(vGlow<0.){vec3 rf=reflect(-normalize(vViewPosition),normal);float e=smoothstep(-.15,.75,rf.y)*.55+smoothstep(.16,0.,abs(rf.y-.28))*.9+pow(max(0.,dot(rf,normalize(vec3(-.45,.75,.5)))),18.)*2.6;diffuseColor.rgb*=1.+.45*vGlow;totalEmissiveRadiance+=mix(vColor.rgb,vec3(1.,.95,.82),.18*e)*e*-vGlow*uRim;}
      ${rim ? `totalEmissiveRadiance+=uRim*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.)*${rim.toFixed(2)};if(uSw>.01){float sq=abs(fract(vViewPosition.y*.42+vViewPosition.x*.14+uT*.42)*2.-1.);totalEmissiveRadiance+=uSc*uSw*(pow(sq,22.)*(vGlow<0.?1.5:.5)+(vGlow<0.?.09:0.));}` : ''}`);
  };
  m.customProgramCacheKey = () => 'i' + occ + rim + glow; return m;
}
export const worldMat = inject(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { occ: 1 });
export const charMat = (two) => { const m = new T.MeshLambertMaterial({ vertexColors: true, side: two ? T.DoubleSide : T.FrontSide }); m.userData = { sw: { value: 0 }, sc: { value: new T.Color('#92f5dc') } }; return inject(m, { rim: .38 }); };
export const fxGlow = new T.MeshBasicMaterial({ color: '#fff' });

// ---------- Bộ dựng hình ----------
const _m = new T.Matrix4(), _n = new T.Matrix3(), _v = new T.Vector3(), _c = new T.Color(), _c2 = new T.Color(), _e = new T.Euler(), _q = new T.Quaternion(), _s = new T.Vector3();
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.w = []; this.i = []; }
  // o: {p,r,s: vị trí/xoay/tỉ lệ, col, col2: chuyển màu theo chiều cao, glow, sway, flat}
  add(geo, o = {}) {
    if (o.flat) { geo = geo.index ? geo.toNonIndexed() : geo.clone(); geo.computeVertexNormals(); }
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    _m.compose(_v.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...s)); _n.getNormalMatrix(_m);
    const P = geo.attributes.position, N = geo.attributes.normal, b = this.p.length / 3; _c.set(o.col || '#fff'); if (o.col2) _c2.set(o.col2);
    geo.computeBoundingBox(); const y0 = geo.boundingBox.min.y, yh = geo.boundingBox.max.y - y0 || 1;
    for (let i = 0; i < P.count; i++) {
      const t = (P.getY(i) - y0) / yh; _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      const c = o.col2 ? _c.clone().lerp(_c2, t) : _c; this.c.push(c.r, c.g, c.b); this.g.push(o.glow || -(o.metal || 0)); this.w.push(o.sway ? o.sway * (o.swayAll ? 1 : t) : 0);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.i.push(geo.index.getX(i) + b); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
    return this;
  }
  // Đóng dấu một mẫu (Geo khác) vào vị trí mới, có thể nhuộm màu bằng ma trận 3x3.
  stamp(g, x, y, z, ry, sc, tint, k = 1) {
    const b = this.p.length / 3, c = Math.cos(ry) * sc, s = Math.sin(ry) * sc, cn = Math.cos(ry), sn = Math.sin(ry), N = g.p.length;
    for (let i = 0; i < N; i += 3) {
      const px = g.p[i], pz = g.p[i + 2], nx = g.n[i], nz = g.n[i + 2]; this.p.push(x + px * c + pz * s, y + g.p[i + 1] * sc, z - px * s + pz * c); this.n.push(nx * cn + nz * sn, g.n[i + 1], -nx * sn + nz * cn);
      let r = g.c[i] * k, gg = g.c[i + 1] * k, bb = g.c[i + 2] * k; if (tint) { const t = tint, R = r, G = gg, B = bb; r = Math.max(0, t[0] * R + t[1] * G + t[2] * B); gg = Math.max(0, t[3] * R + t[4] * G + t[5] * B); bb = Math.max(0, t[6] * R + t[7] * G + t[8] * B); }
      this.c.push(r, gg, bb); this.g.push(g.g[i / 3]); this.w.push(g.w[i / 3]);
    }
    for (let i = 0; i < g.i.length; i++) this.i.push(g.i[i] + b);
  }
  build() {
    const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('glow', this.g, 1); f('sway', this.w, 1); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
// Khối cơ bản dùng lại
const cache = {}; const mk = (k, f) => cache[k] || (cache[k] = f());
export const G = {
  sph: (d = 12) => mk('s' + d, () => new T.SphereGeometry(1, d, Math.max(6, d * .7 | 0))), ico: (d = 0) => mk('i' + d, () => new T.IcosahedronGeometry(1, d)),
  box: () => mk('b', () => new T.BoxGeometry(1, 1, 1)), cyl: (a = 1, b = 1, n = 10) => mk('c' + a + '_' + b + '_' + n, () => new T.CylinderGeometry(a, b, 1, n)),
  cone: (n = 8) => mk('k' + n, () => new T.ConeGeometry(1, 1, n)), cap: (r = .3, l = 1) => mk('p' + r + '_' + l, () => new T.CapsuleGeometry(r, l, 4, 10)),
  tor: (t = .1, n = 24, a = TAU) => mk('t' + t + n + a, () => new T.TorusGeometry(1, t, 7, n, a)), oct: () => mk('o', () => new T.OctahedronGeometry(1)), dod: () => mk('d', () => new T.DodecahedronGeometry(1)),
  // thân tiện quanh trục (a0 = 0 là phía trước mặt) và hình phẳng vát cạnh
  lathe: (k, pts, n = 18, a0 = 0, al = TAU) => mk('L' + k + n + a0 + al, () => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n, a0, al)),
  ext: (k, pts, d = .2, bs = .04, bt = .4) => mk('E' + k, () => { const g = new T.ExtrudeGeometry(new T.Shape(pts().map(p => new T.Vector2(...p))), { depth: d, bevelEnabled: true, bevelSize: bs, bevelThickness: bt, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g; }),
};

// ---------- Mặt trống đồng Đông Sơn ----------
export function drumCanvas(sz = 512) {
  const c = document.createElement('canvas'); c.width = c.height = sz; const g = c.getContext('2d'), R = sz / 2; g.translate(R, R); g.scale(R / 100, R / 100);
  const gr = g.createRadialGradient(-20, -30, 5, 0, 0, 100); gr.addColorStop(0, '#d8a44c'); gr.addColorStop(.6, '#a06a28'); gr.addColorStop(1, '#6d4318');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 99, 0, TAU); g.fill(); g.strokeStyle = g.fillStyle = '#ffe2a0'; const ring = (r, w = .9) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
  for (const r of [28, 31, 39, 42, 64, 67, 74, 77, 86, 89]) ring(r); ring(97.5, 2.6);
  g.beginPath(); for (let i = 0; i < 28; i++) { const a = i * TAU / 28, r = i % 2 ? 9 : 26; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill();
  for (let i = 0; i < 14; i++) { g.save(); g.rotate((i + .5) * TAU / 14); g.lineWidth = .8; for (const q of [15, 18, 21]) { g.beginPath(); g.moveTo(q + 4, -q * .13); g.lineTo(q, 0); g.lineTo(q + 4, q * .13); g.stroke(); } g.restore(); }
  for (let i = 0; i < 36; i++) { g.save(); g.rotate(i * TAU / 36); g.beginPath(); g.arc(35, 0, 1.9, 0, TAU); g.lineWidth = .8; g.stroke(); g.beginPath(); g.arc(35, 0, .7, 0, TAU); g.fill(); g.restore(); }
  for (let i = 0; i < 10; i++) { // chim Lạc
    g.save(); g.rotate(i * TAU / 10); g.translate(0, -53); g.scale(1.12, 1.12); g.beginPath(); g.moveTo(-14, 1); g.lineTo(-7, -1.4); g.quadraticCurveTo(-5, -4, -3.6, -1.6); g.lineTo(1, -1.2); g.lineTo(-2, -9); g.lineTo(5, -1.5); g.lineTo(13, -3); g.lineTo(9, 0); g.lineTo(13, 3.4); g.lineTo(4, 2); g.lineTo(0, 7); g.lineTo(-.5, 1.6); g.closePath(); g.fill(); g.restore();
  }
  for (let i = 0; i < 64; i++) { g.save(); g.rotate(i * TAU / 64); g.beginPath(); g.moveTo(68, -3); g.lineTo(73, 0); g.lineTo(68, 3); g.lineWidth = .8; g.stroke(); g.beginPath(); g.moveTo(78, -3.6); g.lineTo(85, 0); g.lineTo(78, 3.6); g.fill(); g.beginPath(); g.arc(92.5, 0, 1.5, 0, TAU); g.lineWidth = .7; g.stroke(); g.restore(); }
  return c;
}
export let drumTex;

// ---------- Renderer + hậu kỳ ----------
export let R, scene, cam, sun, hemi, quality = 2; let rt, rb = [], fsQ, fsS, fsC, mB, mC, W = 1, H = 1;
export const post = { hurt: 0, dark: 0, flash: 0, ab: 0, god: 0, fc: new T.Color('#fff') };
export function initGfx(canvas) {
  R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping; R.info.autoReset = false;
  scene = new T.Scene(); scene.fog = new T.Fog('#a8d8b0', 30, 60); scene.background = new T.Color('#a8d8b0'); cam = new T.PerspectiveCamera(42, 1, 1, 140);
  sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const s = sun.shadow.camera; s.left = s.bottom = -19; s.right = s.top = 19; s.near = 5; s.far = 70; sun.shadow.bias = -.0012; sun.shadow.normalBias = .05;
  hemi = new T.HemisphereLight('#cfe8ff', '#557744', 1.7); scene.add(sun, sun.target, hemi);
  drumTex = new T.CanvasTexture(drumCanvas()); drumTex.colorSpace = T.SRGBColorSpace; drumTex.anisotropy = 4;
  fsS = new T.Scene(); fsC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); fsQ = new T.Mesh(g); fsQ.frustumCulled = false; fsS.add(fsQ);
  const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  mB = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new T.Vector2() }, th: { value: 0 } }, vertexShader: vs, fragmentShader: `varying vec2 v;uniform sampler2D t;uniform vec2 d;uniform float th;
    void main(){vec3 c=vec3(0.);if(th>0.){for(int x=0;x<2;x++)for(int y=0;y<2;y++){vec3 s=max(vec3(0.),min(texture2D(t,v+(vec2(x,y)*2.-1.)*d).rgb,vec3(5.)));float l=max(s.r,max(s.g,s.b));c+=s*max(0.,l-th)/max(l,.001)*.25;}}
    else{c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703;}gl_FragColor=vec4(c,1.);}` });
  mC = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, b1: { value: null }, b2: { value: null }, hurt: { value: 0 }, dark: { value: 0 }, bl: { value: 1 }, fl: { value: new T.Vector3() }, ab: { value: 0 }, gd: { value: new T.Vector3() }, ms: { value: new T.Vector4() }, uT: U.uT }, vertexShader: vs, fragmentShader: `varying vec2 v;uniform sampler2D t,b1,b2;uniform float hurt,dark,bl,ab,uT;uniform vec3 fl,gd;uniform vec4 ms;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec3 c=texture2D(t,v).rgb;if(ab>.001){vec2 q=(v-.5)*ab*.05;c.r=texture2D(t,v+q).r;c.b=texture2D(t,v-q).b;c=mix(c,(texture2D(t,v-q*1.6).rgb+texture2D(t,v-q*3.2).rgb)*.5,min(.5,ab*.5));}c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75)*bl;if(!(c.r+c.g+c.b<1e4))c=vec3(0.);if(ms.w>0.){float e=smoothstep(.62,1.05,abs(v.x-.5)*1.5+abs(v.y-.5)*.95+.12*sin(v.x*7.+uT*.21)+.1*sin(v.y*9.-uT*.17+v.x*4.));c=mix(c,ms.rgb,e*ms.w);}c=aces(c*.86);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.07);
    float r=length((v-.5)*vec2(1.05,1.15));c*=1.-smoothstep(.42,.95,r)*.55;c+=gd*smoothstep(.3,.85,r);c+=fl*(1.-r*.6);c=mix(c,vec3(.62,.03,.02),hurt*smoothstep(.25,.75,r));c*=1.-dark*.75;
    c=mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}` });
  initFx();
}
export function setQuality(q) { quality = q; sun.castShadow = q > 0; if (R) resize(); }
export function resize() {
  W = innerWidth; H = innerHeight; const pr = Math.min(devicePixelRatio || 1, [1, 1.35, 1.8][quality]); R.setPixelRatio(pr); R.setSize(W, H, false); const w = W * pr | 0, h = H * pr | 0; U.uRY.value = h;
  rt?.dispose(); rb.forEach(r => r.dispose()); rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: quality ? 4 : 0 });
  const o = { type: T.HalfFloatType, depthBuffer: false }; rb = [4, 4, 12, 12].map(k => new T.WebGLRenderTarget(Math.max(1, w / k | 0), Math.max(1, h / k | 0), o));
  cam.aspect = W / H; cam.updateProjectionMatrix();
}
function pass(m, src, dst, dx, dy, th = 0) { fsQ.material = m; m.uniforms.t.value = src.texture; m.uniforms.d.value.set(dx, dy); m.uniforms.th.value = th; R.setRenderTarget(dst); R.render(fsS, fsC); }
export function render() {
  R.info.reset(); R.setRenderTarget(rt); R.render(scene, cam); const [a, b, c, d] = rb;
  if (quality) {
    pass(mB, rt, a, 1 / rt.width, 1 / rt.height, 1.05); pass(mB, a, b, 1 / a.width, 0); pass(mB, b, a, 0, 1 / a.height); pass(mB, a, c, 0, 0); pass(mB, c, d, 1 / c.width, 0); pass(mB, d, c, 0, 1 / c.height); pass(mB, c, d, 2 / c.width, 0); pass(mB, d, c, 0, 2 / c.height);
  }
  const u = mC.uniforms; u.t.value = rt.texture; u.b1.value = a.texture; u.b2.value = c.texture; u.bl.value = quality ? 1 : 0; u.hurt.value = post.hurt; u.dark.value = post.dark; u.ab.value = quality ? post.ab : 0; { const f = scene.fog.color; u.ms.value.set(f.r * .75 + .12, f.g * .75 + .13, f.b * .75 + .12, FX.mist[quality]); } u.fl.value.set(post.fc.r, post.fc.g, post.fc.b).multiplyScalar(post.flash); u.gd.value.set(post.fc.r, post.fc.g, post.fc.b).multiplyScalar(post.god); fsQ.material = mC; R.setRenderTarget(null); R.render(fsS, fsC);
}

// Hoà màu có che nền một phần: hiệu ứng sáng nhưng không bị trắng trên nền sáng
export const PRE = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
// ---------- Hạt ----------
const NP = 1500; let pt, pi = 0, pA; const pv = new Float32Array(NP * 3), pl = new Float32Array(NP), pm = new Float32Array(NP), pg = new Float32Array(NP), pd = new Float32Array(NP), psz = new Float32Array(NP);
const colC = {}; export const lin = h => colC[h] || (colC[h] = new T.Color(h));
let decals = [], slashes = [], beams = [];
function initFx() {
  const g = new T.BufferGeometry(); pA = { pos: new T.BufferAttribute(new Float32Array(NP * 3), 3), col: new T.BufferAttribute(new Float32Array(NP * 4), 4), sz: new T.BufferAttribute(new Float32Array(NP), 1) };
  g.setAttribute('position', pA.pos); g.setAttribute('col', pA.col); g.setAttribute('sz', pA.sz);
  pt = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ry: U.uRY }, vertexShader: 'attribute vec4 col;attribute float sz;uniform float ry;varying vec4 c;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz*ry*1.3/-m.z;}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=c.a>=0.?smoothstep(1.,.1,d):smoothstep(1.,.75,d);float k=abs(c.a);if(a*k<.01)discard;gl_FragColor=vec4(c.rgb*a*k,c.a>=0.?a*k*.4:a*k);}' }));
  pt.frustumCulled = false; pt.renderOrder = 5; scene.add(pt);
  initFx2();
  const pg2 = new T.PlaneGeometry(2, 2, 14, 14); pg2.rotateX(-Math.PI / 2);
  for (let i = 0; i < 34; i++) {
    const m = new T.Mesh(pg2, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...PRE, uniforms: { p: { value: 0 }, a: { value: 1 }, k: { value: 0 }, c: { value: new T.Color() }, o: { value: new T.Vector2() }, asp: { value: 1 }, uT: U.uT, tx: { value: drumTex } }, vertexShader: GH + 'varying vec2 v;void main(){v=position.xz;vec4 w=modelMatrix*vec4(position,1.);w.y=bh(w.xz)+.1;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 v;uniform float p,a,k,asp,uT;uniform vec3 c;uniform sampler2D tx;void main(){float r=length(v);float o=0.;
      if(k<1.5){float q,ed,ps,ou;if(k<.5){ou=r;q=fract(atan(v.y,v.x)/6.28318*floor(asp*7.+.5)+uT*.25);ed=smoothstep(1.-.13/asp,1.-.1/asp,r);ps=r;}
      else{ou=max(abs(v.x),abs(v.y));float al=abs(v.x)>.92?v.y*asp:v.x;q=fract(al*(abs(v.x)>.92?1.6:2.5)-uT*.25);ed=max(step(.92,abs(v.x)),step(1.-.08/asp,abs(v.y)));ps=v.y*.5+.5;}
      if(ou>1.)discard;float da=ed*smoothstep(.0,.06,q)*smoothstep(.68,.62,q),fil=.13+.2*step(ps,p),ln=smoothstep(.035,0.,abs(ps-p))*.8;gl_FragColor=vec4(c*(fil+ln)+mix(c,vec3(1.,.5,.12),.3)*da*1.5,.2+.35*ed+.35*da);return;}
      if(k<2.5){if(r>1.)discard;vec3 t=texture2D(tx,v*.5+.5).rgb;o=pow(max(0.,t.g*1.5-.35),1.6)*1.05*smoothstep(p+.02,p-.15,r)+.8*smoothstep(.04,0.,abs(r-p));}
      else if(k<3.5){float q=p*.86;o=smoothstep(.1,0.,abs(r-q))*1.1+.1*step(r,q);}
      else{float q=abs(v.x)*.75+v.y*.6;o=step(q,.45)*step(.05,q+.35-abs(v.x)*.2)*step(-.6,v.y)*(.6+.6*v.y);if(v.y+.55<abs(v.x)*-.2+.45*(1.-abs(v.x)*1.6))o=0.;}
      gl_FragColor=vec4(c*o*a,min(.6,o*a*.5));}` })); m.visible = false; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); decals.push({ m, on: 0 });
  }
  const sg = new T.PlaneGeometry(1, 1, 30, 1), P = sg.attributes.position, UV = sg.attributes.uv; for (let i = 0; i < P.count; i++) { const a = (UV.getX(i) - .5) * 2, r = UV.getY(i) > .5 ? 1 : .45; P.setXYZ(i, a, 0, r); }
  for (let i = 0; i < 20; i++) {
    const m = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...PRE, uniforms: { p: { value: 0 }, w: { value: 1 }, c: { value: new T.Color() }, dir: { value: 1 }, wv: { value: 0 } }, vertexShader: 'uniform float w;varying vec2 v;void main(){v=uv;float a=position.x*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*position.z,0.,cos(a)*position.z,1.);}', fragmentShader: NOI + 'varying vec2 v;uniform float p,dir,wv;uniform vec3 c;void main(){vec2 q2=clamp(v,0.,1.);float x=dir>0.?q2.x:1.-q2.x;float h=p*1.5;float t=smoothstep(h-.75,h,x)*step(x,h);if(wv>.5)t=pow(max(0.,1.-abs(q2.x*2.-1.)),.7)*(1.-p*.4);float tp=pow(abs(q2.x*2.-1.),2.);float e=wv>.5?pow(q2.y,2.2)*smoothstep(1.,.9,q2.y)*1.5:smoothstep(.62+tp*.36,1.,q2.y)*smoothstep(1.,.94,q2.y)*.95;float st=ns(vec2(q2.x*4.-p*3.*dir,q2.y*16.));e*=.55+.8*st+.5*smoothstep(.9,1.,q2.y);float a=t*e*(1.-p*p);gl_FragColor=vec4(mix(pow(c,vec3(1.5)),vec3(1.),pow(q2.y,9.)*(wv>.5?.1:.3)+.22*smoothstep(.62,.9,st))*a*(wv>.5?2.2:1.8),min(.92,a*(wv>.5?1.7:1.4)));}' })); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); slashes.push({ m, t: 0, d: 0 });
  }
}
// Hạt: r,g,b có thể >1 để phát sáng; solid=1 là hạt đục (cánh hoa, tuyết)
export function part(x, y, z, vx, vy, vz, size, life, col, bright = 1, grav = 0, drag = 0, solid = 0) {
  const i = pi = (pi + 1) % NP, c = lin(col); pA.pos.setXYZ(i, x - O.x, y, z - O.z); pv[i * 3] = vx; pv[i * 3 + 1] = vy; pv[i * 3 + 2] = vz; pl[i] = pm[i] = life; pg[i] = grav; pd[i] = drag; psz[i] = size;
  const A = pA.col.array; A[i * 4] = c.r * bright; A[i * 4 + 1] = c.g * bright; A[i * 4 + 2] = c.b * bright; A[i * 4 + 3] = solid ? -1 : 1;
}
export function burst(x, y, z, n, col, sp = 5, size = .22, life = .5, bright = 2.5, grav = -8) {
  n = Math.ceil(n * FX.deco[quality]); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random() * 1.6 - .5, s = sp * (.35 + Math.random() * .65); part(x, y, z, Math.cos(a) * s, u * s, Math.sin(a) * s, size * (.5 + Math.random()), life * (.5 + Math.random() * .7), col, bright, grav, 2); }
}
export function shiftFx(dx, dz) { const a = pA.pos.array; for (let i = 0; i < NP; i++) { a[i * 3] -= dx; a[i * 3 + 2] -= dz; } }
// Cảnh báo (kind 0, 1) luôn có chỗ: khi hết thì lấy của vòng trang trí
export function decal(kind, x, z, r, col, dur, o = {}) {
  let d = decals.find(d => !d.on); if (!d && kind < 2) d = decals.find(d => d.kind > 1 && !d.hold); if (!d) return { off() { }, prog() { } }; Object.assign(d, { on: 1, t: 0, dur, kind, x, z, r, hold: o.hold, grow: o.grow, follow: o.follow, br: o.bright || 1 }); const u = d.m.material.uniforms; u.k.value = kind; u.c.value.copy(lin(col)); u.p.value = 0; u.a.value = d.br; u.asp.value = kind === 1 ? (o.l || r) / (o.w || r) : r; d.pr = null; d.m.renderOrder = kind < 2 ? 3 : 1;
  d.m.rotation.y = o.a || 0; d.m.scale.set(o.w || r, 1, o.l || r); d.m.visible = true; const id = d.id = Math.random(); d.off = () => { if (d.id === id) { d.on = 0; d.m.visible = false; } }; const off = d.off; return { off, d, prog(v) { if (d.id === id) d.pr = v; } };
}
export function slash(x, y, z, a, r, w, col, dir = 1, dur = .22, tilt = 0, o = {}) {
  const s = slashes.find(s => !s.m.visible) || slashes[0]; s.t = 0; s.d = dur; s.x = x; s.y = y; s.z = z; s.m.visible = true; s.m.scale.setScalar(r); s.m.rotation.set(0, a, tilt, 'YXZ'); const u = s.m.material.uniforms; u.w.value = w; u.dir.value = dir; u.c.value.copy(lin(col)); u.p.value = 0; u.wv.value = o.wave ? 1 : 0; s.vx = o.vx || 0; s.vz = o.vz || 0; s.gr = o.grow || 0;
}
export function updateFx(dt) {
  const a = pA.pos.array, C = pA.col.array, Z = pA.sz.array;
  for (let i = 0; i < NP; i++) {
    if (pl[i] <= 0) { Z[i] = 0; continue; } pl[i] -= dt; const j = i * 3, k = Math.max(0, 1 - pd[i] * dt); pv[j] *= k; pv[j + 1] = pv[j + 1] * k + pg[i] * dt; pv[j + 2] *= k; a[j] += pv[j] * dt; a[j + 1] += pv[j + 1] * dt; a[j + 2] += pv[j + 2] * dt;
    const f = clamp(pl[i] / pm[i]), s = Math.sign(C[i * 4 + 3]) || 1; C[i * 4 + 3] = s * Math.max(.001, f < .85 ? f / .85 : (1 - f) / .15); Z[i] = psz[i] * (.5 + .5 * f);
  }
  pA.pos.needsUpdate = pA.col.needsUpdate = pA.sz.needsUpdate = true;
  for (const d of decals) if (d.on) {
    d.t = d.pr === null ? d.t + dt : Math.min(d.pr, .98) * d.dur; const p = clamp(d.t / d.dur), u = d.m.material.uniforms; if (d.follow) { d.x = d.follow.x; d.z = d.follow.z; } d.m.position.set(d.x - O.x, 0, d.z - O.z); u.p.value = d.kind === 2 || d.kind === 3 ? 1 - Math.pow(1 - p, 3) : p; u.a.value = d.br * (d.kind >= 2 && d.kind < 4 ? 1 - p * p : d.kind === 4 ? .8 : 1); if (d.t >= d.dur && !d.hold) d.off();
  }
  updFx2(dt);
  for (const s of slashes) if (s.m.visible) { s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; if (s.gr) s.m.scale.multiplyScalar(1 + s.gr * dt); s.m.material.uniforms.p.value = s.t / s.d; s.m.position.set(s.x - O.x, s.y, s.z - O.z); if (s.t >= s.d) s.m.visible = false; }
}

// ---------- Cột sáng, sét, gai nhọn, dải lụa theo vũ khí ----------
const cols = [], zaps = [], spks = [], imps = []; let spkM; const _o = new T.Object3D(), NR = 44, HN = 14; export const ribbon = { h: [], m: null, col: '#ffffff', on: 0 };
const NOI = 'float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}';
const ADD = { transparent: true, depthWrite: false, side: T.DoubleSide, ...PRE };
function initFx2() {
  const cg = new T.CylinderGeometry(1, 1, 1, 26, 1, true); cg.translate(0, .5, 0); const put = (m, a, o) => { m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); a.push({ m, t: 0, d: 1, ...o }); };
  for (let i = 0; i < 12; i++) put(new T.Mesh(cg, new T.ShaderMaterial({ ...ADD, uniforms: { p: { value: 0 }, c: { value: new T.Color() }, uT: U.uT, k: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOI + `varying vec2 v;uniform float p,uT,k;uniform vec3 c;void main(){vec2 q2=clamp(v,0.,1.);float n=ns(vec2(q2.x*18.,q2.y*(k>.5?5.:2.)-uT*(k>.5?7.:5.)));float a=pow(1.-q2.y,1.4)*(.35+n*1.1)*(1.-p)*smoothstep(0.,.12,p);if(k>.5)a*=smoothstep(q2.y*.9,q2.y*.9+.35,n);gl_FragColor=vec4(mix(pow(c,vec3(1.5)),vec3(1.),n*n*.1)*a*(k>.5?2.:1.),min(.8,a*(k>.5?1.6:.6)));}` })), cols);
  const zg = new T.PlaneGeometry(1, 1); zg.translate(0, .5, 0);
  for (let i = 0; i < 10; i++) put(new T.Mesh(zg, new T.ShaderMaterial({ ...ADD, uniforms: { p: { value: 0 }, c: { value: new T.Color() }, s: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOI + `varying vec2 v;uniform float p,s;uniform vec3 c;void main(){float e=s+floor(p*5.)*7.3;float x=(v.x-.5)*2.;float k=min(1.,v.y*3.);float o=((ns(vec2(v.y*7.,e))-.5)*.75+(ns(vec2(v.y*23.,e+3.))-.5)*.3)*k;float o2=o+((ns(vec2(v.y*9.,e+9.))-.5)*1.1)*smoothstep(.9,.3,v.y)*k;float a=.035/(abs(x-o)+.012)+.012/(abs(x-o2)+.012);a*=smoothstep(1.,.6,abs(x))*(1.-p)*(1.-p);gl_FragColor=vec4(mix(pow(c,vec3(1.5)),vec3(1.),min(.8,a*.2))*a*1.6,min(.9,a));}` })), zaps);
  for (let i = 0; i < 12; i++) { put(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...ADD, depthTest: false, uniforms: { p: { value: 0 }, c: { value: new T.Color() }, n: { value: 3 }, s: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float p,n,s;uniform vec3 c;void main(){float r=length(v);if(r>1.)discard;float a=atan(v.y,v.x)+s;float k=pow(abs(cos(a*n)),mix(26.,60.,min(1.,r*1.6)))*(.65+.35*cos(a*2.+s));float q=smoothstep(1.,.05,r)*k*smoothstep(p*1.1-.45,p*1.1,r+.12)+smoothstep(.2,0.,r)*(1.-p);q*=1.-p*p;gl_FragColor=vec4(mix(c,vec3(1.,.97,.85),smoothstep(.5,0.,r))*q*2.4,min(1.,q));}' })), imps); imps.at(-1).m.renderOrder = 6; }
  spkM = new T.InstancedMesh(new T.ConeGeometry(1, 1, 5).toNonIndexed().translate(0, .5, 0), new T.MeshLambertMaterial({ emissive: '#1c1814' }), 70); spkM.geometry.computeVertexNormals(); spkM.frustumCulled = false; spkM.count = 0; spkM.setColorAt(0, new T.Color()); scene.add(spkM);
  const g = new T.BufferGeometry(), ix = []; for (let i = 0; i < NR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(new Float32Array(NR * 6), 3)); g.setAttribute('q', new T.BufferAttribute(new Float32Array(NR * 4), 2));
  ribbon.m = new T.Mesh(g, new T.ShaderMaterial({ ...ADD, uniforms: { c: { value: new T.Color() } }, vertexShader: 'attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 c;void main(){vec2 q2=clamp(v,0.,1.);float a=q2.x*(.03+pow(q2.y,3.))*.75;gl_FragColor=vec4(mix(pow(c,vec3(1.5)),vec3(1.),pow(q2.y,6.)*q2.x*.3)*a*1.9,min(.85,a*1.3));}' })); ribbon.m.frustumCulled = false; ribbon.m.renderOrder = 4; scene.add(ribbon.m);
}
// kind 0: cột sáng, 1: cột lửa
export function pillar(x, z, r, h, col, dur = .8, kind = 0, follow) { const e = cols.find(e => !e.m.visible) || cols[0], u = e.m.material.uniforms; Object.assign(e, { x, z, r, h, t: 0, d: dur, follow, k: kind }); u.c.value.copy(lin(col)); u.k.value = kind; u.p.value = 0; e.m.visible = true; }
export function zap(x, z, col, h = 15, w = 4, dur = .32) { const e = zaps.find(e => !e.m.visible) || zaps[0], u = e.m.material.uniforms; Object.assign(e, { x, z, h, w, t: 0, d: dur }); u.c.value.copy(lin(col)); u.s.value = Math.random() * 99; u.p.value = 0; e.m.visible = true; }
export function spike(x, z, h, w, col, life = .8, dl = 0) { if (spks.length > 68) spks.shift(); spks.push({ x, z, h, w, c: lin(col), t: -dl, d: life, rx: (Math.random() - .5) * .7, rz: (Math.random() - .5) * .7, ry: Math.random() * 6 }); }
// Tia chạm: ngôi sao nhỏ luôn quay về camera tại đúng điểm lưỡi kiếm chạm mục tiêu
export function impact(x, y, z, size, col, crit) { const e = imps.find(e => !e.m.visible) || imps[0], u = e.m.material.uniforms; Object.assign(e, { x, y, z, sz: size, t: 0, d: crit ? FX.impactCrit : FX.impact }); u.c.value.copy(lin(col)); u.n.value = crit ? 4 : 3; u.s.value = Math.random() * 6; u.p.value = 0; e.m.visible = true; }
export function trail(a, b, on, col) { ribbon.h.unshift({ a, b, on, t: 0 }); if (ribbon.h.length > HN) ribbon.h.pop(); if (on) ribbon.m.material.uniforms.c.value.copy(lin(col)); }
function updFx2(dt) {
  for (const e of cols) if (e.m.visible) { e.t += dt; const p = e.t / e.d; if (p >= 1) { e.m.visible = false; continue; } if (e.follow) { e.x = e.follow.x; e.z = e.follow.z; } const s = e.r * (e.k ? .7 + p * .5 : 1 - p * .45); e.m.position.set(e.x - O.x, baseH(e.x, e.z) - .1, e.z - O.z); e.m.scale.set(s, e.h * (e.k ? Math.min(1, p * 5) : 1), s); e.m.material.uniforms.p.value = p; }
  for (const e of zaps) if (e.m.visible) { e.t += dt; const p = e.t / e.d; if (p >= 1) { e.m.visible = false; continue; } e.m.position.set(e.x - O.x, baseH(e.x, e.z), e.z - O.z); e.m.scale.set(e.w, e.h, 1); e.m.material.uniforms.p.value = p; }
  for (const e of imps) if (e.m.visible) { e.t += dt; const p = e.t / e.d; if (p >= 1) { e.m.visible = false; continue; } e.m.position.set(e.x - O.x, e.y, e.z - O.z); e.m.quaternion.copy(cam.quaternion); e.m.scale.setScalar(e.sz * (.7 + p * .5)); e.m.material.uniforms.p.value = p; }
  let n = 0; for (const e of spks) { e.t += dt; if (e.t < 0 || e.t > e.d) continue; const p = e.t / e.d, k = Math.min(1, e.t * 14) * (p > .7 ? (1 - p) / .3 : 1); _o.position.set(e.x - O.x, baseH(e.x, e.z) - .1, e.z - O.z); _o.rotation.set(e.rx, e.ry, e.rz); _o.scale.set(e.w, Math.max(.01, e.h * k), e.w); _o.updateMatrix(); spkM.setMatrixAt(n, _o.matrix); spkM.setColorAt(n++, e.c); } for (let i = spks.length; i--;) if (spks[i].t > spks[i].d) spks.splice(i, 1); spkM.count = n; if (n) { spkM.instanceMatrix.needsUpdate = true; spkM.instanceColor.needsUpdate = true; }
  const P = ribbon.m.geometry.attributes.position, Q = ribbon.m.geometry.attributes.q, H = ribbon.h; let any = 0; for (const e of H) e.t += dt; let m = 0; while (m < H.length && H[m].on && H[m].t < FX.trailLife + .05) m++; const at = i => H[Math.max(0, Math.min(m - 1, i))];
  if (m > 1) for (let i = 0; i < NR; i++) { const f = i / (NR - 1) * (m - 1), j = Math.min(m - 2, f | 0), t = f - j, a = at(j - 1), b = at(j), c = at(j + 1), d = at(j + 2), cr = (k, q) => .5 * (2 * b[k][q] + (c[k][q] - a[k][q]) * t + (2 * a[k][q] - 5 * b[k][q] + 4 * c[k][q] - d[k][q]) * t * t + (3 * b[k][q] - a[k][q] - 3 * c[k][q] + d[k][q]) * t * t * t), al = Math.max(0, 1 - (b.t + (c.t - b.t) * t) / FX.trailLife); if (al) any = 1; P.setXYZ(i * 2, cr('a', 0) - O.x, cr('a', 1), cr('a', 2) - O.z); P.setXYZ(i * 2 + 1, cr('b', 0) - O.x, cr('b', 1), cr('b', 2) - O.z); Q.setXY(i * 2, al, 0); Q.setXY(i * 2 + 1, al, 1); } P.needsUpdate = Q.needsUpdate = true; ribbon.m.visible = !!any;
  post.flash = Math.min(FX.flashMax, Math.max(0, post.flash - dt * 1.2)); post.ab = Math.max(0, post.ab - dt * 2.4);
}
export function auraMat(col) { return new T.ShaderMaterial({ ...ADD, side: T.FrontSide, uniforms: { uT: U.uT, c: { value: lin(col).clone() }, a: { value: 0 } }, vertexShader: 'varying vec3 n,e;varying float y;void main(){vec4 w=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=-w.xyz;y=position.y;gl_Position=projectionMatrix*w;}', fragmentShader: 'varying vec3 n,e;varying float y;uniform float uT,a;uniform vec3 c;void main(){float f=1.-clamp(dot(normalize(n),normalize(e)),0.,1.);float q=f*f*f*(.75+.25*sin(y*9.-uT*6.))*a;gl_FragColor=vec4(c*q*1.3,q*.45);}' }); }
// Chụp mô hình 3D thành ảnh biểu tượng
export function thumb(ob, sz = 144, fr) {
  const s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20), l = new T.DirectionalLight('#fff4dc', 3), t = new T.WebGLRenderTarget(sz, sz, { samples: 4 }); l.position.set(-3, 5, 6); s.add(ob, l, new T.HemisphereLight('#ffffff', '#806050', 2)); const b = new T.Box3().setFromObject(ob), m = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), r = Math.max(z.x, z.y) * .53; c.left = c.bottom = -r; c.right = c.top = r; if (fr) { m.set(...fr.c); c.left = c.bottom = -fr.r; c.right = c.top = fr.r; } c.position.set(m.x, m.y, m.z + 8); c.updateProjectionMatrix();
  const oc = new T.Color(), oa = R.getClearAlpha(); R.getClearColor(oc); R.setClearColor(0, 0); R.setRenderTarget(t); R.clear(); R.render(s, c); const px = new Uint8Array(sz * sz * 4); R.readRenderTargetPixels(t, 0, 0, sz, sz, px); R.setRenderTarget(null); R.setClearColor(oc, oa); t.dispose(); const cv = document.createElement('canvas'); cv.width = cv.height = sz; const x = cv.getContext('2d'), im = x.createImageData(sz, sz);
  for (let j = 0; j < sz; j++) for (let i = 0; i < sz; i++) { const a = ((sz - 1 - j) * sz + i) * 4, d = (j * sz + i) * 4; for (let k = 0; k < 3; k++) im.data[d + k] = Math.pow(px[a + k] / 255, 1 / 2.2) * 255; im.data[d + 3] = px[a + 3]; } x.putImageData(im, 0, 0); return cv.toDataURL();
}

// Lõi đồ hoạ: renderer, vật liệu, hậu kỳ (bloom), hạt, vệt chém, vòng cảnh báo.
import * as T from '../lib/three.module.min.js';
import { TAU, clamp } from './util.js';
export { T };

export const U = { uT: { value: 0 }, uPS: { value: new T.Vector2() }, uPD: { value: 20 }, uRY: { value: 800 }, uOcc: { value: 1 }, uRim: { value: new T.Color('#ffe9c0') } };
// Gốc toạ độ di động (bội số 512) giữ độ chính xác khi đi xa vô hạn.
export const O = { x: 0, z: 0 };
const K = TAU / 512;
export const baseH = (x, z) => .42 * Math.sin(x * K * 6 + 1.3) + .36 * Math.sin(z * K * 8) + .28 * Math.sin((x + z) * K * 5 + 2.1);
const GH = `float bh(vec2 p){return .42*sin(p.x*${(K * 6).toFixed(8)}+1.3)+.36*sin(p.y*${(K * 8).toFixed(8)})+.28*sin((p.x+p.y)*${(K * 5).toFixed(8)}+2.1);}`;

// ---------- Vật liệu ----------
function inject(m, { occ = 0, rim = 0, glow = 3 } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'attribute float glow;attribute float sway;varying float vGlow;uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vGlow=glow; if(sway>0.){vec3 w=(modelMatrix*vec4(position,1.)).xyz;transformed.x+=sin(uT*1.7+w.x*.4+w.z*.3)*.13*sway;transformed.z+=cos(uT*1.3+w.x*.3)*.08*sway;}`);
    s.fragmentShader = 'varying float vGlow;uniform vec2 uPS;uniform float uPD,uRY,uOcc,uT;uniform vec3 uRim;\n' + s.fragmentShader
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${occ ? `if(uOcc>.5&&vViewPosition.z<uPD-1.6){float d=distance(gl_FragCoord.xy,uPS)/uRY;vec2 q=mod(floor(gl_FragCoord.xy),4.);float th=fract(dot(q,vec2(.25,.5625))+q.x*q.y*.3125);float o=.17*uOcc;if(d<o&&th>smoothstep(.35*o,o,d))discard;}` : ''}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vColor.rgb*vGlow*${glow.toFixed(1)};
      ${rim ? `totalEmissiveRadiance+=uRim*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.)*${rim.toFixed(2)};` : ''}`);
  };
  m.customProgramCacheKey = () => 'i' + occ + rim + glow; return m;
}
export const worldMat = inject(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { occ: 1 });
export const charMat = () => inject(new T.MeshLambertMaterial({ vertexColors: true }), { rim: .3 });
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
      const c = o.col2 ? _c.clone().lerp(_c2, t) : _c; this.c.push(c.r, c.g, c.b); this.g.push(o.glow || 0); this.w.push(o.sway ? o.sway * (o.swayAll ? 1 : t) : 0);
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
export const post = { hurt: 0, dark: 0 };
export function initGfx(canvas) {
  R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping; R.info.autoReset = false;
  scene = new T.Scene(); scene.fog = new T.Fog('#a8d8b0', 30, 60); scene.background = new T.Color('#a8d8b0'); cam = new T.PerspectiveCamera(42, 1, 1, 140);
  sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); const s = sun.shadow.camera; s.left = s.bottom = -19; s.right = s.top = 19; s.near = 5; s.far = 70; sun.shadow.bias = -.0012; sun.shadow.normalBias = .05;
  hemi = new T.HemisphereLight('#cfe8ff', '#557744', 1.7); scene.add(sun, sun.target, hemi);
  drumTex = new T.CanvasTexture(drumCanvas()); drumTex.colorSpace = T.SRGBColorSpace; drumTex.anisotropy = 4;
  fsS = new T.Scene(); fsC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); fsQ = new T.Mesh(g); fsQ.frustumCulled = false; fsS.add(fsQ);
  const vs = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
  mB = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new T.Vector2() }, th: { value: 0 } }, vertexShader: vs, fragmentShader: `varying vec2 v;uniform sampler2D t;uniform vec2 d;uniform float th;
    void main(){vec3 c=vec3(0.);if(th>0.){for(int x=0;x<2;x++)for(int y=0;y<2;y++){vec3 s=min(texture2D(t,v+(vec2(x,y)*2.-1.)*d).rgb,vec3(9.));float l=max(s.r,max(s.g,s.b));c+=s*max(0.,l-th)/max(l,.001)*.25;}}
    else{c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703;}gl_FragColor=vec4(c,1.);}` });
  mC = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, b1: { value: null }, b2: { value: null }, hurt: { value: 0 }, dark: { value: 0 }, bl: { value: 1 } }, vertexShader: vs, fragmentShader: `varying vec2 v;uniform sampler2D t,b1,b2;uniform float hurt,dark,bl;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec3 c=texture2D(t,v).rgb;c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.75)*bl;c=aces(c*.82);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.07);
    float r=length((v-.5)*vec2(1.05,1.15));c*=1.-smoothstep(.42,.95,r)*.55;c=mix(c,vec3(.62,.03,.02),hurt*smoothstep(.25,.75,r));c*=1.-dark*.75;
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
  const u = mC.uniforms; u.t.value = rt.texture; u.b1.value = a.texture; u.b2.value = c.texture; u.bl.value = quality ? 1 : 0; u.hurt.value = post.hurt; u.dark.value = post.dark; fsQ.material = mC; R.setRenderTarget(null); R.render(fsS, fsC);
}

// ---------- Hạt ----------
const NP = 1100; let pt, pi = 0, pA; const pv = new Float32Array(NP * 3), pl = new Float32Array(NP), pm = new Float32Array(NP), pg = new Float32Array(NP), pd = new Float32Array(NP), psz = new Float32Array(NP);
const colC = {}; export const lin = h => colC[h] || (colC[h] = new T.Color(h));
let decals = [], slashes = [], beams = [];
function initFx() {
  const g = new T.BufferGeometry(); pA = { pos: new T.BufferAttribute(new Float32Array(NP * 3), 3), col: new T.BufferAttribute(new Float32Array(NP * 4), 4), sz: new T.BufferAttribute(new Float32Array(NP), 1) };
  g.setAttribute('position', pA.pos); g.setAttribute('col', pA.col); g.setAttribute('sz', pA.sz);
  pt = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ry: U.uRY }, vertexShader: 'attribute vec4 col;attribute float sz;uniform float ry;varying vec4 c;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=sz*ry*1.3/-m.z;}', fragmentShader: 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=c.a>=0.?smoothstep(1.,.1,d):smoothstep(1.,.75,d);float k=abs(c.a);if(a*k<.01)discard;gl_FragColor=vec4(c.rgb*a*k,c.a>=0.?0.:a*k);}' }));
  pt.frustumCulled = false; pt.renderOrder = 5; scene.add(pt);
  const pg2 = new T.PlaneGeometry(2, 2, 14, 14); pg2.rotateX(-Math.PI / 2);
  for (let i = 0; i < 34; i++) {
    const m = new T.Mesh(pg2, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: T.AdditiveBlending, uniforms: { p: { value: 0 }, a: { value: 1 }, k: { value: 0 }, c: { value: new T.Color() }, o: { value: new T.Vector2() }, asp: { value: 1 }, tx: { value: drumTex } }, vertexShader: GH + 'varying vec2 v;void main(){v=position.xz;vec4 w=modelMatrix*vec4(position,1.);w.y=bh(w.xz)+.1;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 v;uniform float p,a,k,asp;uniform vec3 c;uniform sampler2D tx;void main(){float r=length(v);float o=0.;
      if(k<.5){if(r>1.)discard;o=.22+.5*step(r,p)+1.2*smoothstep(.93,.97,r)+.8*smoothstep(.06,0.,abs(r-p));}
      else if(k<1.5){float e=max(abs(v.x),abs(v.y));o=.22+.45*step(v.y,p*2.-1.)+1.1*smoothstep(.9,.96,abs(v.x))+step(.985,abs(v.y));}
      else if(k<2.5){if(r>1.)discard;vec3 t=texture2D(tx,v*.5+.5).rgb;o=pow(max(0.,t.g*1.5-.35),1.6)*2.2*smoothstep(p+.02,p-.15,r)+1.5*smoothstep(.09,0.,abs(r-p));}
      else if(k<3.5){o=smoothstep(.16,0.,abs(r-p))*1.6+.25*step(r,p);}
      else{float q=abs(v.x)*.75+v.y*.6;o=step(q,.45)*step(.05,q+.35-abs(v.x)*.2)*step(-.6,v.y)*(.6+.6*v.y);if(v.y+.55<abs(v.x)*-.2+.45*(1.-abs(v.x)*1.6))o=0.;}
      gl_FragColor=vec4(c*o*a,1.);}` })); m.visible = false; m.frustumCulled = false; m.renderOrder = 1; scene.add(m); decals.push({ m, on: 0 });
  }
  const sg = new T.PlaneGeometry(1, 1, 30, 1), P = sg.attributes.position, UV = sg.attributes.uv; for (let i = 0; i < P.count; i++) { const a = (UV.getX(i) - .5) * 2, r = UV.getY(i) > .5 ? 1 : .45; P.setXYZ(i, a, 0, r); }
  for (let i = 0; i < 10; i++) {
    const m = new T.Mesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { p: { value: 0 }, w: { value: 1 }, c: { value: new T.Color() }, dir: { value: 1 } }, vertexShader: 'uniform float w;varying vec2 v;void main(){v=uv;float a=position.x*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*position.z,0.,cos(a)*position.z,1.);}', fragmentShader: 'varying vec2 v;uniform float p,dir;uniform vec3 c;void main(){float x=dir>0.?v.x:1.-v.x;float h=p*1.5;float t=smoothstep(h-.75,h,x)*step(x,h);float e=pow(v.y,2.2)*smoothstep(1.,.9,v.y)*1.5;float a=t*e*(1.-p*p);gl_FragColor=vec4(mix(c,vec3(1.),pow(v.y,7.)*.6)*a*3.,1.);}' })); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); slashes.push({ m, t: 0, d: 0 });
  }
}
// Hạt: r,g,b có thể >1 để phát sáng; solid=1 là hạt đục (cánh hoa, tuyết)
export function part(x, y, z, vx, vy, vz, size, life, col, bright = 1, grav = 0, drag = 0, solid = 0) {
  const i = pi = (pi + 1) % NP, c = lin(col); pA.pos.setXYZ(i, x - O.x, y, z - O.z); pv[i * 3] = vx; pv[i * 3 + 1] = vy; pv[i * 3 + 2] = vz; pl[i] = pm[i] = life; pg[i] = grav; pd[i] = drag; psz[i] = size;
  const A = pA.col.array; A[i * 4] = c.r * bright; A[i * 4 + 1] = c.g * bright; A[i * 4 + 2] = c.b * bright; A[i * 4 + 3] = solid ? -1 : 1;
}
export function burst(x, y, z, n, col, sp = 5, size = .22, life = .5, bright = 2.5, grav = -8) {
  if (!quality) n = n / 2 | 0; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = Math.random() * 1.6 - .5, s = sp * (.35 + Math.random() * .65); part(x, y, z, Math.cos(a) * s, u * s, Math.sin(a) * s, size * (.5 + Math.random()), life * (.5 + Math.random() * .7), col, bright, grav, 2); }
}
export function shiftFx(dx, dz) { const a = pA.pos.array; for (let i = 0; i < NP; i++) { a[i * 3] -= dx; a[i * 3 + 2] -= dz; } }
export function decal(kind, x, z, r, col, dur, o = {}) {
  let d = decals.find(d => !d.on); if (!d) return { off() { } }; Object.assign(d, { on: 1, t: 0, dur, kind, x, z, r, hold: o.hold, grow: o.grow, follow: o.follow, br: o.bright || 1 }); const u = d.m.material.uniforms; u.k.value = kind; u.c.value.copy(lin(col)); u.p.value = 0; u.a.value = d.br;
  d.m.rotation.y = o.a || 0; d.m.scale.set(o.w || r, 1, o.l || r); d.m.visible = true; const id = d.id = Math.random(); d.off = () => { if (d.id === id) { d.on = 0; d.m.visible = false; } }; return { off: d.off, d };
}
export function slash(x, y, z, a, r, w, col, dir = 1, dur = .22, tilt = 0) {
  const s = slashes.find(s => !s.m.visible) || slashes[0]; s.t = 0; s.d = dur; s.x = x; s.y = y; s.z = z; s.m.visible = true; s.m.scale.setScalar(r); s.m.rotation.set(0, a, tilt, 'YXZ'); const u = s.m.material.uniforms; u.w.value = w; u.dir.value = dir; u.c.value.copy(lin(col)); u.p.value = 0;
}
export function updateFx(dt) {
  const a = pA.pos.array, C = pA.col.array, Z = pA.sz.array;
  for (let i = 0; i < NP; i++) {
    if (pl[i] <= 0) { Z[i] = 0; continue; } pl[i] -= dt; const j = i * 3, k = Math.max(0, 1 - pd[i] * dt); pv[j] *= k; pv[j + 1] = pv[j + 1] * k + pg[i] * dt; pv[j + 2] *= k; a[j] += pv[j] * dt; a[j + 1] += pv[j + 1] * dt; a[j + 2] += pv[j + 2] * dt;
    const f = clamp(pl[i] / pm[i]), s = Math.sign(C[i * 4 + 3]) || 1; C[i * 4 + 3] = s * Math.max(.001, f < .85 ? f / .85 : (1 - f) / .15); Z[i] = psz[i] * (.5 + .5 * f);
  }
  pA.pos.needsUpdate = pA.col.needsUpdate = pA.sz.needsUpdate = true;
  for (const d of decals) if (d.on) {
    d.t += dt; const p = clamp(d.t / d.dur), u = d.m.material.uniforms; if (d.follow) { d.x = d.follow.x; d.z = d.follow.z; } d.m.position.set(d.x - O.x, 0, d.z - O.z); u.p.value = d.kind === 2 || d.kind === 3 ? 1 - Math.pow(1 - p, 3) : p; u.a.value = d.br * (d.kind >= 2 && d.kind < 4 ? 1 - p * p : d.kind === 4 ? .8 : 1); if (d.t >= d.dur && !d.hold) d.off();
  }
  for (const s of slashes) if (s.m.visible) { s.t += dt; s.m.material.uniforms.p.value = s.t / s.d; s.m.position.set(s.x - O.x, s.y, s.z - O.z); if (s.t >= s.d) s.m.visible = false; }
}

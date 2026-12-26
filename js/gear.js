// Hiệu ứng trang bị: vầng sáng vũ khí theo cấp cường hóa và khí tượng khi cả bộ đạt +7 / +9 / +12.
// Tệp này chỉ lo hình ảnh; phần chỉ số nằm ở SETFX (items.js) và calc (main.js). Mỗi loại dựng một lần rồi dùng lại.
import { T, O, U, FX, lin, scene, quality, part, decal, drumTex, baseH } from './gfx.js';
import { TAU, lerp } from './util.js';
import { colOf, SETFX } from './items.js';
import { dragonHead } from './models.js';

const PM = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
const NOI = 'float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}';

// Vầng sáng vũ khí: phồng nhẹ quanh lưỡi, vân linh khí chạy từ chuôi lên mũi. a: cường độ, k: độ cháy của ngọn lửa
function bladeMat() {
  return new T.ShaderMaterial({ ...PM, side: T.FrontSide, uniforms: { uT: U.uT, c: { value: new T.Color() }, a: { value: 0 }, k: { value: 0 } },
    vertexShader: NOI + 'uniform float uT,k;varying vec3 vP,vN,vE;void main(){vec3 q=position;float n=ns(vec2(q.y*4.-uT*3.,q.x*6.+q.z*6.));q+=normal*(.014+k*.05*n*smoothstep(.1,.6,q.y));q.y+=k*.05*n;vP=position;vec4 w=modelViewMatrix*vec4(q,1.);vN=normalize(normalMatrix*normal);vE=-w.xyz;gl_Position=projectionMatrix*w;}',
    fragmentShader: NOI + 'uniform float uT,a,k;uniform vec3 c;varying vec3 vP,vN,vE;void main(){float f=1.-abs(dot(normalize(vN),normalize(vE))),h=smoothstep(.12,.34,vP.y),b=ns(vec2(vP.x*7.+vP.z*7.,vP.y*3.4-uT*2.6)),r=pow(max(0.,sin(vP.y*3.2-uT*4.2)),10.);float q=h*a*(f*f*.75+smoothstep(.45,.95,b)*(.3+k*.5)+r*.55);vec3 o=mix(c,vec3(1.,.97,.88),clamp(r*.6+b*b*.35,0.,.75));gl_FragColor=vec4(o*q*1.5,min(.5,q*.4));}' });
}
// Dải khí quấn quanh người: cùng một lưới cho dải lụa sáng (mode 0) và Kim Long có vảy, vây (mode 1)
const helix = s => { const a = U.uT.value * 1.9 - s * 6.2; return [Math.cos(a) * (.66 + .16 * Math.sin(s * 3.1)), .12 + 1.62 * s + .07 * Math.sin(U.uT.value * 2.2 + s * 9), Math.sin(a) * (.66 + .16 * Math.sin(s * 3.1)), a]; };
function tubeGeo(N = 90, M = 7) { const p = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) p.push(i / N, j / M * TAU, 0); for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * (M + 1) + j; ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
function helixMat(mode, ph) {
  return new T.ShaderMaterial({ ...PM, uniforms: { uT: U.uT, c: { value: new T.Color() }, c2: { value: new T.Color() }, a: { value: 0 } },
    vertexShader: `uniform float uT;varying float s,g,lit;void main(){s=position.x;g=position.y;float t=uT*${mode ? '1.9' : '2.3'}${ph ? '+' + ph.toFixed(3) : ''},an=t-s*${mode ? '6.2' : '3.6'},R=.66+.16*sin(s*3.1),y=${mode ? '.12+1.62*s+.07*sin(uT*2.2+s*9.)' : '.2+1.3*s+.1*sin(uT*1.7+s*5.)'};
      vec3 e=vec3(cos(an),0.,sin(an));float up=sin(g);float w=${mode ? '.082*smoothstep(0.,.55,s)*(1.-.35*smoothstep(.9,1.,s))*(1.+.75*smoothstep(.75,1.,up)*abs(sin(s*95.)))' : '.03*sin(s*3.1416)'};
      vec3 q=e*R+vec3(0.,y,0.)+(e*cos(g)*${mode ? '1.' : '.12'}+vec3(0.,up*${mode ? '1.' : '2.2'},0.))*w;lit=.55+.45*up;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
    fragmentShader: `uniform float uT,a;uniform vec3 c,c2;varying float s,g,lit;void main(){${mode ? 'float sc=.72+.28*step(.5,fract(s*46.+.5*step(.5,fract(g*1.114))));vec3 o=mix(c2,c,lit)*sc;o=mix(o,vec3(1.,.96,.75),smoothstep(.8,1.,lit)*.45);float k=a*smoothstep(0.,.3,s);gl_FragColor=vec4(o*k,k*.62);' : 'float k=a*pow(s,1.4)*smoothstep(1.,.93,s);gl_FragColor=vec4(mix(c2,c,s)*k*1.3,k*.35);'}}` });
}
let fx, shell, stage = -1, k0 = 0, moteT = 0, stepT = 0;
const SC = [null, ['#92f5dc', '#2a9a86'], ['#b9a2ff', '#5a6cff'], ['#ffd766', '#d8861c']];
function init() {
  const g = new T.Group(); g.visible = false; scene.add(g); const add = (geo, m) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; g.add(o); return o; }, tg = tubeGeo(), sg = tubeGeo(48, 5);
  // vòng trận dưới chân, ôm theo mặt đất
  const rg = new T.RingGeometry(.02, 1, 40, 4); rg.rotateX(-Math.PI / 2);
  const ring = add(rg, new T.ShaderMaterial({ ...PM, uniforms: { uT: U.uT, m: { value: drumTex }, c: { value: new T.Color() }, a: { value: 0 }, n: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform sampler2D m;uniform float uT,a,n;uniform vec3 c;varying vec2 v;void main(){float r=length(v),t=uT*.35,cs=cos(t),sn=sin(t);vec2 q=mat2(cs,-sn,sn,cs)*v;float d=texture2D(m,q*.5+.5).r,an=atan(q.y,q.x),e=smoothstep(.05,0.,abs(r-.9))*.8+smoothstep(.02,0.,abs(r-.98))*.6;float ray=step(1.5,n)*smoothstep(.35,.9,r)*pow(.5+.5*cos(an*(n>2.5?12.:8.)),6.)*.5;float k=a*(smoothstep(.45,.9,d)*.42*smoothstep(.3,.75,r)+e+ray)*smoothstep(1.,.97,r);gl_FragColor=vec4(c*k,k*.35);}' })); ring.renderOrder = 0;
  const dr = add(tg, helixMat(1, 0)), r1 = add(sg, helixMat(0, .001)), r2 = add(sg, helixMat(0, Math.PI)); for (const o of [dr, r1, r2]) o.renderOrder = 4;
  const hd = dragonHead('#ffb83a'); hd.castShadow = false; hd.scale.setScalar(.27); g.add(hd); fx = { g, ring, dr, r1, r2, hd };
}
// Gọi mỗi khi dựng lại nhân vật
export function attachGear(h) { if (shell) shell.material.dispose(); const w = h.wp.children[0]; shell = new T.Mesh(w.geometry, bladeMat()); shell.userData.fx = 1; shell.renderOrder = 4; shell.visible = false; h.wp.add(shell); h.mats.push(shell.material); }
export const weaponStage = p => p >= 12 ? 3 : p >= 9 ? 2 : p >= 7 ? 1 : 0;
// st: mốc bộ, wp: món vũ khí, busy: 0..1 mức độ đông địch/cảnh báo (hiệu ứng trang trí tự nhường chỗ)
export function updGear(h, dt, { st, w, x, z, y, sc, busy = 0, spd = 0, on = true, tip }) {
  if (!fx) init(); if (!on) st = 0; const ws = on ? weaponStage(w?.p || 0) : 0, u = shell.material.uniforms, wc = w?.god || w?.t ? colOf(w) : FX.jade;
  shell.visible = ws > 0 || !!(on && h.sig); if (!ws && shell.visible) { u.c.value.copy(lin('#6fb2ff')); u.a.value = .42; u.k.value = .5; } if (ws) { u.c.value.copy(lin(wc)); u.a.value = [0, .55, .85, 1.1][ws]; u.k.value = [0, 0, .45, 1][ws]; }
  for (const m of [h.m, h.m2]) { m.userData.sw.value = lerp(m.userData.sw.value, st ? [0, .5, .75, 1][st] : 0, Math.min(1, dt * 5)); if (st) m.userData.sc.value.copy(lin(SC[st][0])); }
  if (st !== stage) { stage = st; if (st) { const [a, b] = SC[st]; for (const o of [fx.dr, fx.r1, fx.r2]) { o.material.uniforms.c.value.copy(lin(a)); o.material.uniforms.c2.value.copy(lin(b)); } fx.ring.material.uniforms.c.value.copy(lin(a)); fx.ring.material.uniforms.n.value = st; } }
  k0 = lerp(k0, st ? 1 : 0, Math.min(1, dt * 4)); fx.g.visible = k0 > .02 && !!st; const q = k0 * (1 - busy * .55);
  if (fx.g.visible) {
    fx.g.position.set(x - O.x, y, z - O.z); fx.g.scale.setScalar(sc); const R = [0, .95, 1.1, 1.25][st]; fx.ring.scale.set(R, 1, R); fx.ring.position.y = .12; const hx = baseH(x + 1, z) - baseH(x - 1, z), hz = baseH(x, z + 1) - baseH(x, z - 1); fx.ring.rotation.set(Math.atan(hz / 2), 0, -Math.atan(hx / 2)); fx.ring.material.uniforms.a.value = [0, .55, .7, .8][st] * q;
    fx.r1.visible = st < 3; fx.r2.visible = st === 2; fx.dr.visible = fx.hd.visible = st > 2; fx.r1.material.uniforms.a.value = (st > 1 ? .9 : .6) * q; fx.r2.material.uniforms.a.value = .9 * q; fx.dr.material.uniforms.a.value = .85 * q;
    if (st > 2) { const [a, b, c, an] = helix(1); fx.hd.position.set(a, b, c); fx.hd.rotation.set(0, -an, 0); }
  }
  if (quality > 0) {
    moteT -= dt; if (st && moteT <= 0) { moteT = [0, .3, .17, .1][st] * (1 + busy * 2); const a = Math.random() * TAU, r = .55 + Math.random() * .5; part(x + Math.cos(a) * r, y + .1 + Math.random() * .5, z + Math.sin(a) * r, 0, .7 + Math.random() * .9, 0, .055 + st * .012, 1, SC[st][Math.random() < .7 ? 0 : 1], 2); }
    if (ws > 1 && tip && Math.random() < dt * (ws > 2 ? 22 : 9)) { const t = .3 + Math.random() * .7, c = tip(t); part(c[0], c[1], c[2], (Math.random() - .5) * .4, .5 + Math.random() * .8, (Math.random() - .5) * .4, .05 + ws * .018, .45, wc, 2.2); }
    // dấu chân sáng khi chạy
    if (st > 1 && spd > .4 && (stepT -= dt) <= 0 && busy < .6) { stepT = .3; decal(3, x, z, .55 + st * .1, SC[st][0], .5, { bright: .45 }); }
  }
}
export const setColor = st => SC[st]?.[0] || FX.jade;
export { SETFX };

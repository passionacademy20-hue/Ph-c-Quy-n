/* Sân khấu: ánh sáng, bầu trời, núi non, bàn cờ, dòng sông, camera. Mỗi ô cờ rộng 2 đơn vị. */
const makeStage = (canvas) => {
  const T = THREE, PI = Math.PI, small = Math.min(screen.width, screen.height) < 600;
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .5, 400);
  const HAZE = 0x80688f; scene.fog = new T.Fog(HAZE, 52, 230);
  const px = i => (i % 9 - 4) * 2, pz = i => (((i / 9) | 0) - 4.5) * 2, at = i => new T.Vector3(px(i), 0, pz(i));

  // ---------- Trời ảo mộng: hoàng hôn tím ngọc, trăng khổng lồ, cực quang, sao ----------
  const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float f4(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+9.)*.15+n(p*9.)*.08;}';
  const clock = { value: 0 }, moonTex = { value: new T.DataTexture(new Uint8Array([225, 220, 205, 255]), 1, 1) }; moonTex.value.needsUpdate = true;
  { const im = new Image(); im.onload = () => { const x = new T.Texture(im); x.anisotropy = 16; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter; x.needsUpdate = true; moonTex.value = x; }; im.src = MOON_JPG; }
  // Trời và trăng dùng chung cho bầu trời lẫn bóng trên mặt nước
  const SKY = `uniform sampler2D mt; const vec3 M1=vec3(-.128,.112,-.985), M2=vec3(.135,.118,.984); const float MR=.078;
    vec3 grad(float y){ vec3 k=mix(vec3(.74,.47,.60),vec3(.43,.33,.60),smoothstep(-.02,.12,y)); k=mix(k,vec3(.13,.19,.43),smoothstep(.08,.34,y)); return mix(k,vec3(.03,.055,.19),smoothstep(.3,.85,y)); }
    void moon(inout vec3 k,vec3 D,vec3 m,float gl){ m=normalize(m); float c=dot(D,m); if(c<.2) return; float a=acos(clamp(c,-1.,1.)); vec3 u=normalize(cross(m,vec3(0,1,0))),v=cross(u,m); vec2 q=vec2(dot(D,u),dot(D,v))/sin(MR); k+=vec3(1.,.90,.74)*(exp(-a*6.)*.20+exp(-max(0.,a-MR)*26.)*.24)*gl; vec3 x=texture2D(mt,q/1.01*.5+.5).rgb; float s=smoothstep(1.004,.99,length(q)); k=mix(k,k*.22+x*vec3(1.2,1.12,.98),s); }`;
  const sky = new T.Mesh(new T.SphereGeometry(300, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: clock, mt: moonTex },
    vertexShader: 'varying vec3 d; void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d; uniform float t; ${NOISE} ${SKY}
      void main(){ vec3 D=normalize(d); float y=D.y; vec3 k=grad(y);
        vec2 g=vec2(atan(D.x,D.z)*40.,y*70.); vec2 id=floor(g); vec2 o=fract(g)-.5-(vec2(h(id),h(id+7.))-.5)*.7; float st=step(.86,h(id+3.))*smoothstep(.13,.0,length(o))*(.55+.45*sin(t*2.+h(id)*40.)); k+=st*smoothstep(.16,.4,y)*vec3(.9,.95,1.);
        float az=atan(D.x,D.z); vec2 ci=normalize(D.xz); for(int i=0;i<3;i++){ float j=float(i); float w=.30+j*.13+.07*sin(az*2.+j*2.+t*.07)+.05*n(ci*2.+vec2(t*.1,j*5.)); float b=smoothstep(w-.012,w+.02,y)*smoothstep(w+.34,w+.02,y); float ray=.45+.75*n(ci*17.+vec2(j*9.+t*.25,y*1.5)); k+=b*ray*mix(vec3(.10,.62,.52),vec3(.62,.26,.66),clamp((y-w)*3.6,0.,1.))*.42; }
        moon(k,D,M1,1.); moon(k,D,M2,1.);
        float cl=smoothstep(.5,.78,f4(ci*2.6+vec2(t*.006,y*13.))); float nm=min(distance(D,normalize(M1)),distance(D,normalize(M2))); k=mix(k,vec3(.80,.62,.74),cl*smoothstep(.30,.03,y)*.5*smoothstep(.06,.2,nm)); gl_FragColor=vec4(k,1.); }` }));
  sky.frustumCulled = false; scene.add(sky);

  // Môi trường phản chiếu cho giáp kim loại
  { const e = new T.Scene(), add = (c, i, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new T.Color(0x4a4a72); add(0xfff0dc, 9, -6, 5, -5, 5, 4); add(0xffe6ee, 5, 5, 7, 3, 5, 5); add(0x8fe0e0, 3.4, 7, 1, -4, 3, 7); add(0xb08098, 1.2, 0, -6, 0, 14, 14); add(0xffffff, 3, 0, 3, 9, 8, 2);
    const g = new T.PMREMGenerator(R); scene.environment = g.fromScene(e, .03).texture; g.dispose(); }

  const sun = new T.DirectionalLight(0xffe6cc, 3.3); sun.position.set(-17, 20, 7); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 5, far: 55 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  const flash = new T.PointLight(0xffa040, 0, 14, 1.6);
  scene.add(sun, new T.HemisphereLight(0xc9c4ff, 0x7a5a68, .95), flash);

  // ---------- Địa hình ----------
  let seed = 7; const rn = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // ---------- Mặt nước: phổ sóng lặp liền mạch, bóng cảnh vật, bóng trăng và vệt trăng lấp lánh ----------
  // Ảnh sóng giữ độ dốc (R, G), độ dốc bình phương (B) để biết phần sóng quá nhỏ ở xa, và độ cao (A)
  const waveTex = (() => { const N = small ? 256 : 512, d = new Uint8Array(N * N * 4), sx = new Float32Array(N * N), sy = new Float32Array(N * N), hh = new Float32Array(N * N), sin = new Float32Array(N), cos = new Float32Array(N); for (let i = 0; i < N; i++) { sin[i] = Math.sin(i / N * PI * 2); cos[i] = Math.cos(i / N * PI * 2); }
    let q = 91; const rr = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let w = 0; w < 54; w++) { const k = 2 * 26 ** (w / 53), a = (rr() + rr() + rr() - 1.5) * 1.7, X = Math.round(Math.cos(a) * k), Y = Math.round(Math.sin(a) * k), L = Math.hypot(X, Y) || 1, amp = .155 / L ** 1.12, ph = rr() * N | 0; for (let y = 0; y < N; y++) for (let x = 0, i = y * N; x < N; x++, i++) { const f = (X * x + Y * y + ph + N * 64) % N, c = cos[f] * amp; sx[i] += c * X; sy[i] += c * Y; hh[i] += sin[f] * amp; } }
    for (let i = 0; i < N * N; i++) { const c = v => Math.max(0, Math.min(255, Math.round(v * 255))); d[i * 4] = c(sx[i] * .25 + .5); d[i * 4 + 1] = c(sy[i] * .25 + .5); d[i * 4 + 2] = c((sx[i] ** 2 + sy[i] ** 2) / 4); d[i * 4 + 3] = c(hh[i] * .8 + .5); }
    const x = new T.DataTexture(d, N, N); x.wrapS = x.wrapT = T.RepeatWrapping; x.magFilter = T.LinearFilter; x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 16; x.needsUpdate = true; return x; })();
  const SEA = -11, mirror = { rt: new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), cam: new T.PerspectiveCamera(), on: { value: 1 }, m: { value: new T.Matrix4() } };
  const seaG = new T.BufferGeometry(); { const A = small ? 96 : 160, B = small ? 90 : 150, v = [], ix = []; for (let j = 0; j <= B; j++) { const d = 14 + 330 * (j / B) ** 2.4; for (let i = 0; i <= A; i++) { const a = i / A * PI * 2; v.push(Math.sin(a) * d, 0, Math.cos(a) * d); } } for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } seaG.setAttribute('position', new T.Float32BufferAttribute(v, 3)); seaG.setIndex(ix); }
  const seaMat = new T.ShaderMaterial({ uniforms: { t: clock, mt: moonTex, wv: { value: waveTex }, rf: { value: mirror.rt.texture }, rm: mirror.m, ro: mirror.on },
    vertexShader: `varying vec3 w; varying vec4 rp; varying vec3 sw; uniform float t; uniform mat4 rm;
      void wave(vec2 p,vec2 d,float k,float a,inout vec3 o,inout vec2 s){ d=normalize(d); float f=dot(p,d)*k-t*sqrt(9.8*k)*.55; o+=vec3(-d.x*sin(f),cos(f),-d.y*sin(f))*a*vec3(.8,1.,.8); s+=d*(-sin(f))*a*k; }
      void main(){ w=(modelMatrix*vec4(position,1.)).xyz; rp=rm*vec4(w,1.); vec3 o=vec3(0.); vec2 s=vec2(0.); vec2 p=w.xz; wave(p,vec2(1.,.35),.21,.20,o,s); wave(p,vec2(.7,-.6),.34,.11,o,s); wave(p,vec2(.9,.9),.52,.065,o,s); wave(p,vec2(1.,-.1),.83,.035,o,s); float far=smoothstep(150.,60.,length(p)); w+=o*far; sw=vec3(s*far,o.y*far); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 w; varying vec4 rp; varying vec3 sw; uniform float t,ro; uniform sampler2D wv,rf; ${NOISE} ${SKY}
      vec4 W(vec2 p,float s,vec2 v,float r){ float c=cos(r),e=sin(r); vec2 q=mat2(c,-e,e,c)*p; vec4 x=texture2D(wv,q*s+v*t); vec2 g=(x.xy-.5)*4.; float var=max(0.,x.z*4.-dot(g,g)); return vec4(mat2(c,e,-e,c)*g,var,(x.w-.5)*1.25); }
      vec3 glit(vec3 V,vec3 m,vec2 s,float va){ m=normalize(m); vec3 H=normalize(V+m); vec2 e=H.xz/max(H.y,.05)+s; float v=va+.0011; float c=dot(m,V*vec3(-1.,1.,-1.)); float d=exp(-dot(e,e)/(2.*v))/(6.283*v); float F=.02+.98*pow(1.-max(dot(V,H),0.),5.); return vec3(1.,.88,.68)*d*F; }
      void main(){ vec3 E=cameraPosition-w; float L=length(E); vec3 V=E/L; vec2 p=w.xz;
        vec4 a=W(p,.043,vec2(.011,.004),.3), b=W(p,.097,vec2(-.012,.015),-.8), c=W(p,.31,vec2(.045,-.02),1.1);
        float gust=.55+.75*smoothstep(.25,.75,n(p*.035+vec2(t*.05,0.))); vec3 A=vec3(.27,.17,.085)*gust; vec2 s=sw.xy+a.xy*A.x+b.xy*A.y+c.xy*A.z; float va=(a.z*A.x*A.x+b.z*A.y*A.y+c.z*A.z*A.z)*.5;
        vec3 N=normalize(vec3(-s.x,1.,-s.y)); float cv=max(dot(N,V),.02); vec3 R=reflect(-V,N); R.y=abs(R.y)+sqrt(va)*.6; R=normalize(R);
        float F=.02+.98*pow(1.-cv,5.)/(1.+va*14.);
        vec3 sk=grad(R.y); vec3 az=sk; moon(sk,R,M1,.7); moon(sk,R,M2,.7); sk=mix(sk,az,smoothstep(.004,.03,va)*.75);
        vec2 st=rp.xy/rp.w*.5+.5; vec2 off=s*vec2(.055,.11)*clamp(30./L,.25,1.3); vec4 rr=texture2D(rf,clamp(st+off,.002,.998)); vec3 rc=rr.rgb/max(rr.a,.001); rc=pow(rc/(rc+.72)*1.2,vec3(.4545)); sk=mix(sk,rc,clamp(rr.a,0.,1.)*ro);
        float hgt=sw.z*1.6+a.w*A.x*2.+b.w*A.y; vec3 deep=mix(vec3(.018,.085,.155),vec3(.05,.27,.32),clamp(.40+hgt*1.0,0.,1.)); deep*=.72+.95*clamp(dot(N,normalize(vec3(-.62,.55,.30)))*1.9-.72,0.,1.4); /* sườn sóng đón sáng, sườn khuất tối */
        vec3 k=mix(deep,sk,clamp(F*1.12+.05,0.,1.)); float sh=1.-clamp(rr.a,0.,1.)*ro*.85; vec3 G=(glit(V,M1,s,va)+glit(V,M2,s,va))*.62*sh; k+=G/(1.+G*.55);
        vec3 S=normalize(vec3(-.6,.7,.25)); vec3 H=normalize(V+S); k+=vec3(.75,.85,1.)*pow(max(dot(N,H),0.),900.)*.5; /* ánh trời lấp lánh khi nhìn từ trên */
        float fo=smoothstep(.17,.42,hgt+c.w*.12)*smoothstep(.45,.8,n(p*3.1+t*.2)*.5+n(p*8.)*.5)*gust; k=mix(k,vec3(.62,.70,.80),fo*.35*smoothstep(110.,30.,L));
        k=mix(k,grad(.0),smoothstep(110.,330.,length(p))*.8); gl_FragColor=vec4(k,1.); }` });
  const sea = new T.Mesh(seaG, seaMat); sea.position.y = SEA; sea.frustumCulled = false; scene.add(sea);
  // Chụp cảnh soi gương qua mặt nước: chỉ núi, đảo, cây hoa, lầu, đèn (lớp 1), bàn cờ không cần
  const soi = (...o) => o.forEach(m => m.layers.enable(1)), vp = new T.Vector3(), vt = new T.Vector3(), pl = new T.Plane(), cp = new T.Vector4(), qv = new T.Vector4();
  function reflect() {
    if (!mirror.on.value) return; const c = mirror.cam; vp.copy(cam.position); vp.y = 2 * SEA - vp.y; cam.getWorldDirection(vt); vt.y *= -1; c.position.copy(vp); c.up.set(0, 1, 0); c.lookAt(vt.add(vp)); c.near = cam.near; c.far = cam.far; c.layers.set(1); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    mirror.m.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    pl.normal.set(0, 1, 0); pl.constant = -SEA - .05; pl.applyMatrix4(c.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = c.projectionMatrix.elements; qv.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(qv)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const W3 = Math.max(4, R.domElement.width >> 1), H3 = Math.max(4, R.domElement.height >> 1); if (mirror.rt.width !== W3 || mirror.rt.height !== H3) mirror.rt.setSize(W3, H3);
    const au = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate, tm = R.toneMapping, al = R.getClearAlpha(); R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; R.toneMapping = T.NoToneMapping; R.setClearAlpha(0); R.setRenderTarget(mirror.rt); R.clear(); R.render(scene, c); R.setRenderTarget(null); R.setClearAlpha(al); R.toneMapping = tm; R.shadowMap.autoUpdate = au; R.shadowMap.needsUpdate = nu;
  }
  const rock = new T.CylinderGeometry(17.5, 27, 13, 40, 7), rp = rock.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i), a = Math.atan2(z, x), y = rp.getY(i), r = Math.hypot(x, z); if (r < 1) continue; const k = 1 + .07 * Math.sin(a * 5 + y * .5) + .05 * Math.sin(a * 11 - y) + .03 * Math.sin(a * 23 + y * 2); rp.setX(i, x * k); rp.setZ(i, z * k); }
  rock.computeVertexNormals(); const cliff = new T.Mesh(rock, Army.stone({ color: 0x5d6a63 }, .3)); cliff.position.y = -8.25; cliff.receiveShadow = true; scene.add(cliff);
  // Ghép nhiều khối thành một để vẽ một lần
  const join = gs => { const l = gs.map(g => (g.index ? g.toNonIndexed() : g)), n = l.reduce((a, g) => a + g.attributes.position.count, 0), G = new T.BufferGeometry(); for (const k of ['position', 'normal']) { const a = new Float32Array(n * 3); let o = 0; for (const g of l) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } G.setAttribute(k, new T.BufferAttribute(a, 3)); } return G; };
  const O = new T.Object3D(), mats = [], V3 = (x, y, z) => new T.Vector3(x, y, z);
  // Trụ núi đá dựng đứng nhô khỏi biển mây
  const spire = (x, z, r, h, c) => { const g = new T.CylinderGeometry(r * .42, r * 1.25, h, 72, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + .5, a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .2 * Math.sin(a * 3 + x + y * 3) + .12 * Math.sin(a * 7 + z) + .07 * Math.sin(a * 15 + y * 9 + Math.sin(a * 4) * 2) + .035 * Math.sin(a * 31 + y * 23) + .14 * Math.sin(y * 13 + x), R0 = Math.hypot(p.getX(i), p.getZ(i)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); if (y > .72) { const q = (y - .72) / .28, w = Math.sqrt(Math.max(0, 1 - q * q * .96)) * (1 + .12 * Math.sin(a * 5 + x)); p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w); } if (y > .99) p.setY(i, p.getY(i) + (r * .42 - Math.min(r * .42, R0)) * .12); } g.computeVertexNormals(); const m = new T.Mesh(g, Army.stone({ color: c, envMapIntensity: .3 }, .2)); m.position.set(x, h / 2 - 13, z); soi(m); scene.add(m); };
  for (let i = 0; i < 34; i++) { const a = i / 34 * PI * 2 + rn() * .12, near = i % 3 === 0, d = near ? 46 + rn() * 12 : 95 + rn() * 90, z0 = Math.abs(Math.cos(a)); if (z0 > .82 && (near || i % 2)) continue; const low = z0 > .82 ? .5 : 1; spire(Math.sin(a) * d, Math.cos(a) * d, near ? 2.4 + rn() * 2 : 6 + rn() * 9, near ? 9 + rn() * 9 : (24 + rn() * 34) * low, [0x4d6a78, 0x5c6f86, 0x486b6c][i % 3]); }

  // Đảo bay: mặt cỏ, đáy đá nhọn, thác nước đổ xuống mây
  const trees = [], falls = [], isles = [[-27, -5.5, -13, 5], [28, -4.5, -10, 5.5], [-31, -7, 10, 5.5], [30, -7.5, 13, 5], [-19, -3, -32, 6], [21, -2, -35, 6.5], [-20, -3, 32, 6], [22, -4, 34, 6], [-50, 7, -46, 9], [48, 12, -62, 10], [34, 13, -84, 9], [-58, 10, 40, 9], [52, 9, 52, 10], [-34, 13, 86, 9]];
  const fallMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: clock }, vertexShader: 'varying vec2 u; void main(){u=uv; vec3 p=position; p.z+=pow(1.-u.y,1.6)*.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: `varying vec2 u; uniform float t; ${NOISE} void main(){ float s=n(vec2(u.x*16.,u.y*7.+t*2.6))*.6+n(vec2(u.x*42.,u.y*16.+t*4.2))*.4; float e=smoothstep(.0,.2,u.x)*smoothstep(1.,.8,u.x); float a=e*smoothstep(.0,.45,u.y)*(.35+.75*s); gl_FragColor=vec4(mix(vec3(.55,.86,.95),vec3(1.),s),a); }` });
  isles.forEach(([x, y, z, r], i) => {
    const g = new T.SphereGeometry(1, 44, 28), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j), a = Math.atan2(Z, X), k = r * (1 + .13 * Math.sin(a * 3 + i) + .07 * Math.sin(a * 8 + i * 2)); p.setXYZ(j, X * k, Y > 0 ? Y * r * .17 : Y * r * (1.05 + .16 * Math.sin(a * 5 + i) * Math.max(0, -Y)) * (1 + .07 * Math.sin(a * 13 + Y * 9)), Z * k); }
    g.computeVertexNormals(); const col = new Float32Array(p.count * 3), nn = g.attributes.normal; for (let j = 0; j < p.count; j++) { const c = nn.getY(j) > .45 ? [.13, .30, .17] : [.25, .26, .33]; col.set(c, j * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.Mesh(g, Army.stone({ vertexColors: true, envMapIntensity: .4 }, .55)); m.position.set(x, y, z); soi(m); scene.add(m);
    for (let k = 0; k < 2 + i % 2; k++) { const a = i * 2 + k * 2.2, d = r * (.35 + .25 * rn()); trees.push([x + Math.cos(a) * d, y + r * .13, z + Math.sin(a) * d, r * (.17 + rn() * .08)]); }
    const h = y + 12, w = r * .3, L = Math.hypot(x, z), f = new T.Mesh(new T.PlaneGeometry(w, h, 1, 1), fallMat); f.position.set(x - x / L * r * 1.0, y - h / 2 + .1, z - z / L * r * 1.0); f.rotation.y = Math.atan2(-x, -z); f.renderOrder = 2; soi(f); scene.add(f); falls.push(V3(f.position.x, -10.6, f.position.z));
  });

  // Cây hoa phát sáng: thân uốn cong, tán là hàng nghìn chùm hoa sắc nét
  for (const [a, d, s] of [[1.2, 16, .95], [1.75, 16.5, 1.15], [2.2, 17, .9], [-1.2, 16, 1.1], [-1.75, 16.3, .9], [-2.2, 17, 1.1], [.85, 17.4, .85], [-.85, 17.4, .8]]) trees.push([Math.sin(a) * d, -1.8, Math.cos(a) * d, s]);
  if (small) for (const [x, z, k] of [[-4.6, -17, .8], [4.2, -17.6, .95], [-.4, -19, .7], [-5.4, 18.6, .7], [5.2, 18.2, .75], [.6, 20, .55]]) trees.push([x, -1.8, z, k]);
  const limb = (pts, r0) => { const c = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(c, 12, r0, 8), p = g.attributes.position; for (let i = 0; i <= 12; i++) { const o = c.getPointAt(i / 12), k = 1 - i / 12 * .72; for (let j = 0; j <= 8; j++) { const q = i * 9 + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * k, o.y + (p.getY(q) - o.y) * k, o.z + (p.getZ(q) - o.z) * k); } } g.computeVertexNormals(); return g; };
  const tips = [[1.5, 3.5, .3], [-1.4, 3.8, .5], [.2, 4.5, -.9], [.3, 3.7, 1.4], [-.5, 4.7, .3], [1.0, 4.2, -1.1], [-1.3, 3.3, -.9]];
  const wood3 = join([limb([V3(0, -.3, 0), V3(.35, .8, .1), V3(-.1, 1.7, 0), V3(.1, 2.6, 0)], .26), ...tips.map(q => limb([V3(-.05, 1.7, 0), V3(q[0] * .45, 2.5, q[2] * .45), V3(...q)], .11))]);
  const trunks = new T.InstancedMesh(wood3, Army.stone({ color: 0x5a4450 }, 1.4), trees.length);
  const bc = document.createElement('canvas'); bc.width = bc.height = 256; { const c = bc.getContext('2d'); for (let i = 0; i < 26; i++) { const a = rn() * 6.28, d = Math.sqrt(rn()) * 96, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 12 + rn() * 13, t0 = rn() * 6, L = 74 + rn() * 20; for (let k = 0; k < 5; k++) { const b = t0 + k * 1.2566; c.fillStyle = `hsl(${338 + rn() * 14} ${60 + rn() * 30}% ${L}%)`; c.beginPath(); c.ellipse(x + Math.cos(b) * r * .55, y + Math.sin(b) * r * .55, r * .62, r * .42, b, 0, 7); c.fill(); } c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(x, y, r * .2, 0, 7); c.fill(); } }
  const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8; const PER = 230, card = new T.PlaneGeometry(1, 1); for (let i = 0; i < 4; i++) card.attributes.normal.setXYZ(i, 0, .9, .4);
  const bloomMat = new T.MeshLambertMaterial({ map: bt, alphaTest: .42, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: bt, emissiveIntensity: .3 });
  bloomMat.onBeforeCompile = sh => { sh.uniforms.t = clock; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=sin(t*1.3+instanceMatrix[3].x*1.7+instanceMatrix[3].y)*.09; transformed.y+=cos(t*1.1+instanceMatrix[3].z*1.9)*.06;'); };
  const blooms = new T.InstancedMesh(card, bloomMat, trees.length * PER), tint = new T.Color();
  trees.forEach(([x, y, z, s], i) => { const ry = rn() * 6.28; O.position.set(x, y, z); O.rotation.set(0, ry, 0); O.scale.setScalar(s); O.updateMatrix(); trunks.setMatrixAt(i, O.matrix); const M = O.matrix.clone();
    for (let k = 0; k < PER; k++) { const q = tips[k % tips.length], a = rn() * 6.28, b = Math.acos(rn() * 2 - 1), d = Math.cbrt(rn()) * 1.15; O.position.set(q[0] + Math.sin(b) * Math.cos(a) * d, q[1] + Math.cos(b) * d * .62, q[2] + Math.sin(b) * Math.sin(a) * d); O.rotation.set(rn() * 6, rn() * 6, rn() * 6); O.scale.setScalar(.42 + rn() * .36); O.updateMatrix(); blooms.setMatrixAt(i * PER + k, O.matrix.premultiply(M)); blooms.setColorAt(i * PER + k, i % 4 === 1 ? tint.setRGB(.62, .84, 1) : i % 4 === 3 ? tint.setRGB(1, .93, .96) : tint.setRGB(1, .72 + rn() * .14, .84)); } });
  trunks.frustumCulled = blooms.frustumCulled = false; soi(trunks, blooms); scene.add(trunks, blooms);

  // Lầu các mái cong trên đảo, đèn ấm bên trong
  { const roof = (r, y) => { const g = new T.LatheGeometry([[r * 1.12, .16], [r * .98, 0], [r * .72, .16], [r * .42, .5], [r * .16, .95], [.03, 1.35]].map(q => new T.Vector2(q[0], y + q[1] * r * .62)), 6); return g.toNonIndexed(); }, cyl = (r, h, x, y, z, n = 10) => new T.CylinderGeometry(r, r, h, n).translate(x, y, z), ring = (r, h, y, w) => [0, 1, 2, 3, 4, 5].map(k => cyl(w, h, Math.sin(k * PI / 3) * r, y, Math.cos(k * PI / 3) * r));
    const flat = g => { g.computeVertexNormals(); return g; }, R3 = join([flat(roof(1.75, 1.75)), flat(roof(1.25, 3.05)), flat(roof(.8, 4.15)), new T.SphereGeometry(.12, 12, 8).translate(0, 5, 0)]), C3 = join([...ring(1.2, 1.7, .95, .07), ...ring(.85, 1.1, 2.75, .06), ...ring(.52, .9, 3.85, .05), cyl(1.6, .2, 0, .05, 0, 6), cyl(1.75, .16, 0, -.1, 0, 6), cyl(1.1, .1, 0, 2.3, 0, 6)]), L3 = join([cyl(.75, 1.4, 0, .95, 0, 6), cyl(.5, .9, 0, 2.75, 0, 6), cyl(.3, .7, 0, 3.85, 0, 6)]);
    const at3 = [[4, 0, 0, .95], [5, 0, 0, 1], [6, 0, 0, .95], [7, 0, 0, 1], [8, 0, 0, 1.6], [9, 0, 0, 1.7], [10, 0, 0, 2.4], [12, 0, 0, 1.7], [13, 0, 0, 2.2], [1, 0, 0, .8], [2, 0, 0, .8]];
    for (const [g, m] of [[R3, new T.MeshStandardMaterial({ color: 0x2f7f86, roughness: .45, metalness: .25, side: T.DoubleSide, flatShading: true })], [C3, new T.MeshStandardMaterial({ color: 0xa8463c, roughness: .6 })], [L3, new T.MeshBasicMaterial({ color: 0xffc67a })]]) { const I = new T.InstancedMesh(g, m, at3.length); at3.forEach(([k, , , s], i) => { const q = isles[k]; O.position.set(q[0], q[1] + q[3] * .16, q[2]); O.rotation.set(0, i, 0); O.scale.setScalar(s); O.updateMatrix(); I.setMatrixAt(i, O.matrix); }); I.frustumCulled = false; soi(I); scene.add(I); } }

  // Sen khổng lồ phát sáng nở trên biển mây
  { const spots = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + rn() * .3, d = 28 + rn() * 24; spots.push([Math.sin(a) * d, Math.cos(a) * d, 1.3 + rn() * 1.5]); }
    const g = new T.SphereGeometry(1, 14, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * .42 * (1 - Math.max(0, y) * .35), y + 1, p.getZ(i) * .1 - (y + 1) * (y + 1) * .1); } g.computeVertexNormals();
    const I = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .5, emissive: 0xff8fc0, emissiveIntensity: .1 }), spots.length * 21), hearts = new T.InstancedMesh(new T.SphereGeometry(.32, 14, 10), new T.MeshBasicMaterial({ color: 0xffe9a0 }), spots.length); let q = 0; const base = new T.Object3D(); base.add(O);
    spots.forEach(([x, z, s], j) => { base.position.set(x, -11.25, z); base.scale.setScalar(s); base.updateMatrix(); for (const [n, tilt, k] of [[9, 1.12, 1], [7, .72, .9], [5, .34, .75]]) for (let i = 0; i < n; i++) { O.position.set(0, 0, 0); O.rotation.set(tilt, i / n * 6.283 + tilt, 0, 'YXZ'); O.scale.setScalar(k); O.updateMatrix(); I.setColorAt(q, tint.setHSL(j % 3 ? .93 : .58, .62, .56 + tilt * .14)); I.setMatrixAt(q++, O.matrix.premultiply(base.matrix)); } O.position.set(x, -10.75, z); O.rotation.set(0, 0, 0); O.scale.setScalar(s); O.updateMatrix(); hearts.setMatrixAt(j, O.matrix); });
    base.remove(O); I.frustumCulled = hearts.frustumCulled = false; soi(I, hearts); scene.add(I, hearts); }

  // Thiên đăng trôi, đom đóm, đàn hạc
  const NL = 54, lampG = new T.LatheGeometry([[.0, -.02], [.24, 0], [.33, .3], [.34, .62], [.2, .82], [0, .86]].map(q => new T.Vector2(...q)), 14), lamps = new T.InstancedMesh(lampG, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float y; varying vec3 q; void main(){y=position.y; q=normal; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying float y; void main(){ gl_FragColor=vec4(mix(vec3(1.,.93,.66),vec3(.96,.45,.22),smoothstep(.0,.85,y)),1.); }' }), NL);
  const lampP = Array.from({ length: NL }, () => { const a = rn() * 6.283, d = 17 + Math.sqrt(rn()) * 55; return [Math.sin(a) * d, rn() * 40, Math.cos(a) * d, .8 + rn() * 1.1, rn() * 6]; }); lamps.frustumCulled = false; soi(lamps); scene.add(lamps);
  const NF = small ? 260 : 620, fp = new Float32Array(NF * 3), fs = new Float32Array(NF); for (let i = 0; i < NF; i++) { const a = rn() * 6.283, d = 11 + rn() * 34; fp.set([Math.sin(a) * d, rn() * 17 - 9, Math.cos(a) * d], i * 3); fs[i] = rn(); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); fg.setAttribute('s', new T.BufferAttribute(fs, 1)); const pxH = { value: 800 };
  const flies = new T.Points(fg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: clock, h: pxH }, vertexShader: 'attribute float s; uniform float t,h; varying float a; varying float k; void main(){k=s; vec3 p=position+vec3(sin(t*.35+s*60.)*1.4,sin(t*.5+s*90.)*.9,cos(t*.3+s*70.)*1.4); a=.35+.65*pow(.5+.5*sin(t*1.7+s*200.),2.); vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=(.14+s*.16)*h/-v.z;}', fragmentShader: 'varying float a; varying float k; void main(){ float d=length(gl_PointCoord-.5)*2.; float f=pow(max(0.,1.-d),2.2)+smoothstep(.22,.1,d); gl_FragColor=vec4(mix(vec3(.45,1.,.86),vec3(1.,.72,.92),step(.5,k))*f,f*a);}' })); flies.frustumCulled = false; scene.add(flies);
  const crane = () => { const G = new T.Group(), w = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .7, side: T.DoubleSide, emissive: 0x8090b0, emissiveIntensity: .35 }), k = new T.MeshStandardMaterial({ color: 0x23262f, side: T.DoubleSide }), c = new T.MeshBasicMaterial({ color: 0xe0452f });
    G.add(new T.Mesh(join([new T.SphereGeometry(.3, 16, 12).scale(.8, .75, 2), new T.TubeGeometry(new T.CatmullRomCurve3([V3(0, .05, .5), V3(0, .16, .9), V3(0, .12, 1.4)]), 10, .06, 8), new T.SphereGeometry(.1, 10, 8).translate(0, .13, 1.45)]), w)); G.add(new T.Mesh(join([new T.ConeGeometry(.035, .4, 6).rotateX(PI / 2).translate(0, .11, 1.72), new T.CylinderGeometry(.02, .02, 1, 6).rotateX(PI / 2).translate(.06, -.06, -.95), new T.CylinderGeometry(.02, .02, 1, 6).rotateX(PI / 2).translate(-.06, -.06, -.95)]), k)); const cap = new T.Mesh(new T.SphereGeometry(.055, 8, 6), c); cap.position.set(0, .22, 1.43); G.add(cap);
    G.wings = [1, -1].map(s => { const P = new T.Group(), shape = (pts, m) => { const g = new T.ShapeGeometry(new T.Shape(pts.map(q => new T.Vector2(q[0] * s, q[1])))); g.rotateX(-PI / 2); return new T.Mesh(g, m); }; P.add(shape([[0, -.42], [1.2, -.62], [2.1, -.2], [2.5, .35], [1.3, .28], [0, .42]], w)); const t = shape([[1.2, .2], [2.45, .3], [2.3, .75], [1.9, .62], [1.6, .74], [1.2, .55]], k); t.position.y = -.01; P.add(t); G.add(P); return P; }); G.scale.setScalar(1.15); scene.add(G); return G; };
  const cranes = Array.from({ length: 9 }, crane);
  function dream(t, small2) {
    lampP.forEach(([x, y, z, s, k], i) => { const Y = ((y + t * .32) % 40) - 9; O.position.set(x + Math.sin(t * .13 + k) * 2, Y, z + Math.cos(t * .11 + k) * 2); O.rotation.set(Math.sin(t * .6 + k) * .1, k, Math.cos(t * .5 + k) * .1); O.scale.setScalar(s * Math.min(1, (Y + 9) / 3, (31 - Y) / 4)); O.updateMatrix(); lamps.setMatrixAt(i, O.matrix); }); lamps.instanceMatrix.needsUpdate = true;
    cranes.forEach((g, i) => { const b = i < 5 ? 0 : 1, j = b ? i - 5 : i, dir = b ? -1 : 1, a = dir * t * .075 + b * 2.4 - dir * Math.abs(j - (b ? 1.5 : 2)) * .075, R4 = (b ? 40 : 27) + (j - 2) * 2.3, y = b ? 9 : -2.5; g.position.set(Math.sin(a) * R4, y + Math.sin(t * .4 + i) * .7, Math.cos(a) * R4); g.rotation.y = a + dir * PI / 2; g.rotation.z = -dir * .16; const f = Math.sin(t * 2.6 + i * .8) * .5 * (.55 + .45 * Math.sin(t * .35 + i)); g.wings[0].rotation.z = f + .1; g.wings[1].rotation.z = -f - .1; });
  }

  // ---------- Bàn cờ ----------
  const RES = small ? 1.6 : 2.5;
  // Nền gạch nung cũ: một canvas màu, một canvas độ cao cho gạch lồi, mạch lõm
  const W = 1152, H = 1280, mk = () => { const c = document.createElement('canvas'); c.width = W * RES; c.height = H * RES; const x = c.getContext('2d'); x.setTransform(RES, 0, 0, RES, 0, 0); return x; }, g = mk(), hg = mk();
  const tex = new T.CanvasTexture(g.canvas), hTex = new T.CanvasTexture(hg.canvas); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = hTex.anisotropy = 16;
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
  const river = new T.Mesh(new T.PlaneGeometry(17.7, 1.72, 1, 1).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, uniforms: { t: clock, m: { value: labelTex }, flip: { value: 0 }, wv: { value: waveTex }, mt: moonTex },
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `varying vec2 u; varying vec3 w; uniform float t; uniform sampler2D m,wv; uniform float flip; ${NOISE} ${SKY}
      void main(){ vec2 p=vec2(u.x*17.7,u.y*1.72); vec4 a=texture2D(wv,p*vec2(.13,.19)+vec2(-t*.035,t*.004)),b=texture2D(wv,p.yx*vec2(.31,.23)+vec2(.3+t*.008,-t*.05)); vec2 s=(a.xy-.5)*4.*.26+(b.yx-.5)*4.*.17; float hg=(a.w-.5)+(b.w-.5)*.6;
        float ed=min(u.y,1.-u.y)*1.72+(b.w-.5)*.12; float bank=smoothstep(.0,.05,ed), dp=smoothstep(.0,.42,ed);
        vec3 V=normalize(cameraPosition-w), N=normalize(vec3(-s.x,1.,-s.y)); float cv=max(dot(N,V),.02), F=.03+.97*pow(1.-cv,5.); vec3 D=reflect(-V,N); D.y=abs(D.y); vec3 sk=grad(D.y)*1.25; moon(sk,D,M1,1.); moon(sk,D,M2,1.);
        vec2 r=p+s*.35*dp; vec2 st=r*vec2(3.2,3.2); float peb=n(st)*.5+n(st*2.7)*.35; vec3 bed=mix(vec3(.17,.15,.12),vec3(.40,.35,.27),peb); float ca=1.-abs(n(r*2.6+vec2(-t*.5,t*.1))+n(r*4.1-vec2(t*.6,0.))-1.); bed+=vec3(.35,.45,.38)*pow(ca,7.)*.8;
        vec3 c=mix(bed*1.25,vec3(.025,.25,.31),.22+.45*dp); c*=1.05+hg*1.7; c=mix(c,sk,clamp(F*1.1+.07,0.,1.));
        vec2 q=flip>.5?1.-u:u; float l=texture2D(m,q+s*vec2(.006,.05)).a; c=mix(c,vec3(.90,.83,.66)*(.92+hg*.8),l*.88);
        vec3 H=normalize(V+normalize(vec3(-17.,20.,7.))); c+=vec3(1.,.95,.85)*pow(max(dot(N,H),0.),90.)*.6; c+=vec3(.55,.62,.66)*(1.-smoothstep(.02,.10,ed))*.22; gl_FragColor=vec4(c,bank*.98); }` }));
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
  // ---------- Camera: kéo xoay, chụm/lăn để phóng ----------
  const view = { az: 0, ph: .7, zoom: 1, taz: 0, tph: .7, tz: 1 }, cine = { k: 0, p: new T.Vector3(), d: 9, az: 0, ph: 1.02 }, shake = { a: 0 }, fit = { d: 30, y: 0 };
  let w = 0, h = 0, dpr = devicePixelRatio || 1, ratio = Math.min(Math.max(dpr, 1.5), 2), post = true, auto = true;
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect(); if (!r.width || !r.height) return; w = r.width; h = r.height; R.setPixelRatio(ratio); R.setSize(w, h, false); const off = w <= 640 ? 34 : 30; cam.aspect = w / h; cam.setViewOffset(w, h, 0, off, w, h); cam.updateProjectionMatrix();
    const t = Math.tan(cam.fov * PI / 360), a = w / h; view.tall = a < .8; fit.d = Math.max(20.5 / (2 * t) * .9 / (1 - 100 / h), 20 / (2 * t * a) + 5.5);
  }
  // ---------- Cá chép: thân uốn trong shader; vẽ đúng chỗ ánh nhìn xuyên qua mặt nước nên đá, bờ và sen vẫn che được cá ----------
  const koiG = (() => { const v = [], nm = [], pt = [], ix = [], S = 26, C = 12, wid = s => .115 * Math.pow(Math.sin(Math.min(1, s * 1.02 + .035) ** .62 * PI), .85) * (1 - s * .12) + .012;
    const add = (x, y, z, a, b, c, k) => { v.push(x, y, z); nm.push(a, b, c); pt.push(k); return pt.length - 1; };
    for (let i = 0; i <= S; i++) { const s = i / S, r = wid(s); for (let j = 0; j <= C; j++) { const a = j / C * PI * 2; add(Math.sin(a) * r, Math.cos(a) * r * 1.05, .5 - s, Math.sin(a), Math.cos(a), 0, 0); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + C + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const fin = pts => { const o = pts.map(q => add(q[0], q[1], q[2], 0, 1, 0, q[3])); for (let i = 1; i < o.length - 1; i++) ix.push(o[0], o[i], o[i + 1]); };
    for (const d of [1, -1]) { fin([[0, .01, -.46, .3], [.02 * d, .012, -.5, .3], [.10 * d, .01, -.64, .7], [.15 * d, 0, -.80, 1], [.09 * d, 0, -.78, 1], [.03 * d, .01, -.68, .8], [0, .01, -.62, .7]]); fin([[.085 * d, -.02, .27, .3], [.17 * d, -.03, .27, .7], [.25 * d, -.04, .19, 1], [.24 * d, -.04, .12, 1], [.16 * d, -.03, .13, .8], [.09 * d, -.02, .19, .3]]); fin([[.06 * d, -.03, -.12, .3], [.13 * d, -.04, -.17, 1], [.10 * d, -.04, -.24, 1], [.05 * d, -.03, -.19, .3]]); }
    fin([[0, .125, .16, .3], [.012, .15, .0, .8], [.006, .12, -.2, .8], [-.006, .12, -.2, .8], [-.012, .15, 0, .8]]);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nm, 3)); g.setAttribute('fin', new T.Float32BufferAttribute(pt, 1)); g.setIndex(ix); return g; })();
  function koi(list, top, lift, song) { const g = new T.InstancedBufferGeometry(); g.index = koiG.index; Object.assign(g.attributes, koiG.attributes); g.instanceCount = list.length; g.setAttribute('a', new T.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q.slice(0, 4))), 4)); g.setAttribute('b', new T.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q.slice(4))), 4));
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: true, uniforms: { t: clock }, defines: song ? { SONG: 1 } : {},
      vertexShader: `attribute float fin; attribute vec4 a,b; uniform float t; varying vec3 q,nn; varying vec4 k; varying float s0; /* a: tâm x, z, bán kính, pha; b: tốc độ, cỡ, độ sâu, hạt giống */
        void main(){ q=position; nn=normal; float T=t*b.x+a.w, back=.5-position.z, w=t*(3.2+4.*abs(b.x))+b.w*40.; vec3 p=position; float sw=(.012+.085*back*back)*sin(w-back*4.6); p.x+=sw; if(fin>.0&&position.z>.05) p.y+=sin(w*.5)*.03*fin; p*=b.y;
        vec2 c,d;
        #ifdef SONG
          float L=21., x=mod(a.w+t*b.x,L)-L*.5; c=vec2(x,a.x+a.y*sin(x*a.z+b.w*20.)); d=normalize(vec2(1.,a.y*a.z*cos(x*a.z+b.w*20.))*sign(b.x)); k.x=smoothstep(8.75,8.1,abs(x));
        #else
          float r=a.z*(1.+.05*sin(T*3.+b.w*9.)); c=a.xy+vec2(sin(T),cos(T))*r; d=normalize(vec2(cos(T),-sin(T))*sign(b.x)+vec2(sin(T),cos(T))*.15*cos(T*3.+b.w*9.)); k.x=1.;
        #endif
        vec3 P=vec3(c.x+d.x*p.z+d.y*p.x,${top.toFixed(3)}-b.z*(1.+.25*sin(t*.4+b.w*30.))+p.y,c.y+d.y*p.z-d.x*p.x); P.xz+=b.y*.02*vec2(sin(t*2.1+P.z*2.),cos(t*1.8+P.x*2.));
        vec3 E=P-cameraPosition; float Y=${(top + lift).toFixed(3)}+(position.y+.2)*${(lift * .2).toFixed(4)}; vec3 Q=cameraPosition+E*((Y-cameraPosition.y)/min(E.y,-.001)); k.y=-normalize(E).y; k.z=length(E); k.w=fin; s0=b.w; gl_Position=projectionMatrix*viewMatrix*vec4(Q,1.); }`,
      fragmentShader: `varying vec3 q,nn; varying vec4 k; varying float s0; uniform float t; ${NOISE}
        void main(){ float s=s0*57.; float p1=smoothstep(.47,.53,n(q.xz*vec2(7.,5.5)+s)*.7+n(q.xz*15.+s)*.3), p2=smoothstep(.60,.65,n(q.xz*vec2(9.,7.)+s+31.)); float ty=fract(s0*7.31);
          vec3 w=vec3(.97,.94,.88), o=vec3(.96,.30,.07), bl=vec3(.07,.07,.10), c=ty<.42?mix(w,o,p1):ty<.62?mix(mix(w,o,p1),bl,p2):ty<.80?mix(vec3(1.,.66,.14),vec3(1.,.82,.36),p1):mix(o,vec3(1.,.48,.12),p1);
          vec2 sc=q.xz*vec2(46.,34.); sc.x+=step(1.,mod(sc.y,2.))*.5; float sl=length(fract(sc)-.5); float body=step(k.w,.01); c*=mix(1.,.86+.2*smoothstep(.55,.2,sl),body*step(q.z,.3)); c=mix(c,mix(w,c,.45),k.w*.8); c*=.55+.5*max(nn.y,0.);
          float eye=smoothstep(.022,.014,length(vec2(abs(q.x)-.052,q.z-.40)))*body; c=mix(c,vec3(.03),eye);
          float ca=pow(1.-abs(n(gl_FragCoord.xy*.0+q.xz*5.+vec2(t*.6,s))+n(q.xz*8.-vec2(t*.7,0.))-1.),7.); c+=vec3(.5,.6,.5)*ca*.35*body;
          float al=k.x*mix(1.,.62,k.w); #ifdef SONG
          c=mix(c,vec3(.03,.22,.28),.16); al*=.95;
          #else
          c=mix(c,vec3(.03,.20,.29),.26); al*=smoothstep(.10,.42,k.y)*.93*smoothstep(110.,60.,k.z);
          #endif
          if(al<.02) discard; gl_FragColor=vec4(c,al); }`.replace('k.w); #ifdef', 'k.w);\n          #ifdef') }));
    m.frustumCulled = false; m.renderOrder = 2; scene.add(m); }
  { const sea = [], song = []; // [tâm x, tâm z, bán kính, pha, vận tốc góc, cỡ, độ sâu, hạt giống]
    for (let s = 0; s < (small ? 5 : 8); s++) { const dir = s % 2 ? 1 : -1, r0 = 33.5 + (s * 5) % 15, p0 = s * 2.4 + 3.1; for (let i = 0; i < 6; i++) sea.push([0, 0, r0 + (i % 3 - 1) * 2.6 + rn(), p0 - dir * (i * .055 + rn() * .03), dir * (.028 + s * .003), 2.5 + rn() * 1.5, .7 + rn() * .8, rn()]); }
    for (const [x, z] of [[-10, -36], [12, -36], [-11, 36], [10, 36.5], [-38, 0], [38, 2]]) for (let i = 0; i < 4; i++) sea.push([x, z, 2.6 + i * .8, i * 1.7 + rn(), (i % 2 ? 1 : -1) * (.22 - i * .02), 2 + rn() * 1.2, .6 + rn() * .6, rn()]);
    for (let i = 0; i < 9; i++) song.push([(i % 3 - 1) * .36, .07 + rn() * .09, .7 + rn() * .5, i * 2.35 + rn(), (i % 4 === 3 ? -1 : 1) * (.32 + rn() * .3), .52 + rn() * .24, .1, rn()]);
    koi(sea, SEA, .42, false); koi(song, .025, .012, true); }

  const A = new T.Vector3(), B = new T.Vector3(), L = new T.Vector3();
  function place(dt, t) {
    const e = 1 - Math.exp(-dt * 9); view.az += (view.taz - view.az) * e; view.ph += (view.tph - view.ph) * e; view.zoom += (view.tz - view.zoom) * e;
    const d = fit.d * view.zoom; A.set(Math.sin(view.az) * Math.sin(view.ph) * d, Math.cos(view.ph) * d, Math.cos(view.az) * Math.sin(view.ph) * d); L.set(0, 0, 0); A.z += Math.cos(view.az) * .4; L.z = Math.cos(view.az) * .4; L.x = Math.sin(view.az) * .4; L.y = Math.max(0, view.ph - .95) * d * .42; /* góc thấp thì ngẩng lên ngắm trời */
    if (cine.k > .001) { const k = cine.k * cine.k * (3 - 2 * cine.k); B.set(cine.p.x + Math.sin(cine.az) * Math.sin(cine.ph) * cine.d, cine.p.y + .6 + Math.cos(cine.ph) * cine.d, cine.p.z + Math.cos(cine.az) * Math.sin(cine.ph) * cine.d); A.lerp(B, k); L.lerp(B.set(cine.p.x, .7 + cine.p.y, cine.p.z), k); }
    if (shake.a > .001) { const s = shake.a; A.x += Math.sin(t * 71) * s; A.y += Math.sin(t * 93 + 1) * s; A.z += Math.cos(t * 83) * s; shake.a *= Math.exp(-dt * 6); }
    cam.position.copy(A); cam.lookAt(L); sky.position.copy(A); river.material.uniforms.flip.value = Math.cos(view.az) < 0 ? 1 : 0;
  }
  function ambient(dt, t, fx, calm) {
    clock.value = t; dream(calm ? 0 : t); pxH.value = h * R.getPixelRatio() / (2 * Math.tan(cam.fov * PI / 360)); if (!calm) for (const f of falls) if (Math.random() < dt * 3) fx.smoke.add({ p: fx.V(f.x + fx.rnd(1), f.y + .5, f.z + fx.rnd(1)), v: fx.V(fx.rnd(.6), .5, fx.rnd(.6)), c: 0xdcecff, l: 2.6, s: 1, e: 3.4, a: .3 });
    for (const f of flags) { const p = f.geometry.attributes.position, b = f.userData.b; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.array[i * 3 + 2] = Math.sin(x * 2.6 - t * 5 + f.position.z) * .16 * x; } p.needsUpdate = true; }
    if (!calm) { for (const f of fires) if (Math.random() < dt * 26) fx.glow.add({ p: fx.V(f.x + fx.rnd(.2), f.y, f.z + fx.rnd(.2)), v: fx.V(fx.rnd(.25), fx.rnd(1, 2.2), fx.rnd(.25)), c: Math.random() < .5 ? 0xff6a1a : 0xffb347, l: .7, s: .75, e: .05 });
      if (Math.random() < dt * 5) fx.smoke.add({ p: fx.V(fx.rnd(11), 7, fx.rnd(11)), v: fx.V(.5, -.75, .3), c: 0xf59aa6, l: 9, s: .15, e: .13, a: .9, sw: .1 }); }
    flash.intensity *= Math.exp(-dt * 7);
  }
  const burst = (p, c, i = 120) => { flash.position.set(p.x, 1.8, p.z); flash.color.set(c); flash.intensity = i; };

  // ---------- Hậu kỳ: quầng sáng mộng ảo và làm nét ----------
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const pass = (u, f) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u; ' + f });
  const down = pass({ m: null, d: new T.Vector2() }, 'uniform sampler2D m; uniform vec2 d; void main(){ vec3 c=vec3(0.); for(int x=0;x<2;x++)for(int y=0;y<2;y++) c+=texture2D(m,u+(vec2(x,y)*2.-1.)*d).rgb; c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.72,1.,l),1.); }');
  const blur = pass({ m: null, d: new T.Vector2() }, 'uniform sampler2D m; uniform vec2 d; void main(){ vec3 c=texture2D(m,u).rgb*.227; c+=(texture2D(m,u+d*1.385).rgb+texture2D(m,u-d*1.385).rgb)*.316; c+=(texture2D(m,u+d*3.231).rgb+texture2D(m,u-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }');
  const mixP = pass({ m: null, a: null, b: null, d: new T.Vector2() }, `uniform sampler2D m,a,b; uniform vec2 d; void main(){ vec3 c=texture2D(m,u).rgb, n=texture2D(m,u+vec2(0.,d.y)).rgb, s=texture2D(m,u-vec2(0.,d.y)).rgb, e=texture2D(m,u+vec2(d.x,0.)).rgb, w=texture2D(m,u-vec2(d.x,0.)).rgb;
    vec3 lo=min(c,min(min(n,s),min(e,w))), hi=max(c,max(max(n,s),max(e,w))); c=clamp(c+(c*4.-n-s-e-w)*.2,lo-.035,hi+.035); /* làm nét có chặn viền */ vec3 g=texture2D(a,u).rgb*.3+texture2D(b,u).rgb*.42; c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(g,0.,1.)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22); vec2 v=u-.5; c*=1.-dot(v,v)*.32; gl_FragColor=vec4(c,1.); }`);
  let shot, rt = [], tock = 0; const mode2 = { low: false };
  function sizePost() { const W2 = R.domElement.width, H2 = R.domElement.height; if (shot) shot.dispose(); rt.forEach(t => t.dispose()); shot = new T.FramebufferTexture(W2, H2); shot.minFilter = shot.magFilter = T.LinearFilter; rt = [4, 4, 12, 12].map(k => new T.WebGLRenderTarget(Math.max(2, W2 / k | 0), Math.max(2, H2 / k | 0), { depthBuffer: false })); }
  const go = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qs, qc); }, zero = new T.Vector2();
  scene.traverse(o => { if (o.isLight) o.layers.enable(1); });
  function render() {
    if (mode2.low || ++tock % 2) reflect();
    R.render(scene, cam); if (!post) return; if (!shot || shot.image.width !== R.domElement.width || shot.image.height !== R.domElement.height) sizePost();
    const W2 = shot.image.width, H2 = shot.image.height; R.copyFramebufferToTexture(zero, shot); down.uniforms.m.value = shot; down.uniforms.d.value.set(1 / W2, 1 / H2); go(down, rt[0]);
    const bl = (a, b, t) => { blur.uniforms.m.value = a.texture; blur.uniforms.d.value.set(1 / b.width, 0); go(blur, b); blur.uniforms.m.value = b.texture; blur.uniforms.d.value.set(0, 1 / b.height); go(blur, t); };
    bl(rt[0], rt[1], rt[0]); bl(rt[0], rt[3], rt[2]); bl(rt[2], rt[3], rt[2]);
    const U = mixP.uniforms; U.m.value = shot; U.a.value = rt[0].texture; U.b.value = rt[2].texture; U.d.value.set(1 / W2, 1 / H2); go(mixP, null);
  }
  // Chất lượng: tự động giảm dần khi máy yếu, hoặc cố định theo lựa chọn
  function quality(q) { auto = q === 'auto'; post = q !== 'nhe'; mirror.on.value = +post; mode2.low = q === 'net'; ratio = q === 'nhe' ? Math.min(dpr, 1) : q === 'net' ? Math.max(dpr, 2) : Math.min(Math.max(dpr, 1.5), 2); R.shadowMap.autoUpdate = q !== 'nhe'; resize(); }
  let acc = 0, cnt = 0, tick = 0; const pace = dt => { if (!R.shadowMap.autoUpdate) R.shadowMap.needsUpdate = ++tick % 3 === 0; acc += dt; if (++cnt < 50) return; const m = acc / 50; acc = cnt = 0; if (!auto || m < .03) return; if (ratio > 1) { ratio = Math.max(1, ratio * .82); resize(); } else if (R.shadowMap.autoUpdate) R.shadowMap.autoUpdate = false; else if (mirror.on.value) mirror.on.value = 0; else if (post) post = false; else if (ratio > .75) { ratio = .75; resize(); } };
  return { R, scene, cam, at, px, pz, view, cine, shake, resize, place, ambient, burst, pace, drawLabel, render, quality, size: () => [w, h] };
};

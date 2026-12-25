/* Đội quân tượng đá cổ dựng hoàn toàn bằng code. Mỗi quân gồm nhiều bộ phận có khớp (đầu, tay, chân, vũ khí...).
   Quân quay mặt về +z. Vết sứt mẻ được đục thẳng vào khối hình; vân đá, vết nứt, rêu, bụi và vệt sơn phai
   do shader sinh ra, nên cả đội quân dùng chung một vật liệu và mỗi bộ phận chỉ tốn một lần vẽ. */
const Army = (() => {
  const T = THREE, PI = Math.PI;
  const S = {
    box: (w, h, d) => new T.BoxGeometry(w, h, d, ...[w, h, d].map(x => Math.min(8, Math.max(1, Math.round(x / .09))))),
    sph: (r, a = 22, b = 16) => new T.SphereGeometry(r, a, b),
    dome: (r, k = .5) => new T.SphereGeometry(r, 22, 10, 0, PI * 2, 0, PI * k),
    cyl: (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, n, Math.min(6, Math.max(1, Math.round(h / .09)))),
    cone: (r, h, n = 14) => new T.ConeGeometry(r, h, n, 3),
    cap: (r, l) => new T.CapsuleGeometry(r, l, 5, 14),
    tor: (r, t, arc = PI * 2) => new T.TorusGeometry(r, t, 7, 20, arc),
    // Tấm cong: dùng cho áo choàng, yên phủ, khiên
    shell: (a, b, h, arc) => new T.CylinderGeometry(a, b, h, 18, 6, true, PI - arc / 2, arc),
    blade: (pts, d) => { const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }
  };

  // Đá của mỗi bên: Đỏ là sa thạch đỏ, Đen là đá bazan xanh xám
  const ROCK = { 1: new T.Color(0x9c4a34), '-1': new T.Color(0x596571) };
  let seed = 1; const rn = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // Đục mẻ: ép các đỉnh quanh một điểm ngẫu nhiên xuống một mặt phẳng, như vết đá vỡ
  function chip(pos, nor, hurt, wear) {
    const n = pos.length / 3; let lo = [9, 9, 9], hi = [-9, -9, -9];
    for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
    const e = [0, 1, 2].map(k => hi[k] - lo[k]).sort((a, b) => a - b); if (e[0] < .07) return;
    for (let k = Math.floor((e[1] + e[2]) * 3.2 * wear + rn()); k > 0; k--) {
      const c = Math.floor(rn() * n) * 3, R = Math.min(.2, .07 + rn() * .13), cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
      let nx = nor[c] + (rn() - .5) * .9, ny = nor[c + 1] + (rn() - .5) * .9, nz = nor[c + 2] + (rn() - .5) * .9; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const dep = Math.min(e[0] * .2, R * (.2 + rn() * .3));
      for (let i = 0; i < pos.length; i += 3) { const x = pos[i] - cx, y = pos[i + 1] - cy, z = pos[i + 2] - cz; if (x * x + y * y + z * z > R * R) continue; const d = x * nx + y * ny + z * nz + dep; if (d > 0) { pos[i] -= nx * d; pos[i + 1] -= ny * d; pos[i + 2] -= nz * d; hurt[i / 3] = 1; } }
    }
  }

  // prim: [hình, màu gốc, [vị trí], [xoay], [tỉ lệ]]; k là tỉ lệ cả bộ phận
  function merge(prims, side, k = [1, 1, 1], wear = 1) {
    let n = 0; const K = new T.Matrix4().makeScale(...k), rock = ROCK[side], off = rn() * 40;
    const gs = prims.map(([g, col, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]]) => {
      if (g.index) g = g.toNonIndexed();
      g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)).premultiply(K));
      const P = g.attributes.position.array, N = g.attributes.normal.array, hurt = new Uint8Array(P.length / 3); chip(P, N, hurt, wear);
      for (let i = 0; i < hurt.length; i += 3) if (hurt[i] || hurt[i + 1] || hurt[i + 2]) { // mặt vỡ thì phẳng và sắc
        const a = i * 3, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z); if (l < 1e-9) continue; for (let j = 0; j < 3; j++) { N[a + j * 3] = x / l; N[a + j * 3 + 1] = y / l; N[a + j * 3 + 2] = z / l; }
      }
      n += hurt.length; const c = new T.Color(col), L = Math.pow(c.r * .3 + c.g * .59 + c.b * .11, .45);
      return [P, N, rock.clone().multiplyScalar(.62 + .75 * L), c, hurt];
    });
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n * 3), O = new Float32Array(n).fill(off); let o = 0;
    for (const [p, nn, c, m, h] of gs) { P.set(p, o); N.set(nn, o); for (let i = 0; i < h.length; i++, o += 3) { const b = h[i] ? 1.18 : 1; C[o] = c.r * b; C[o + 1] = c.g * b; C[o + 2] = c.b * b; M[o] = m.r; M[o + 1] = m.g; M[o + 2] = m.b; } }
    const G = new T.BufferGeometry(), set = (k, a, s) => G.setAttribute(k, new T.BufferAttribute(a, s));
    set('position', P, 3); set('normal', N, 3); set('color', C, 3); set('aM', M, 3); set('aO', O, 1); return G;
  }

  // Shader đá cổ. scale: cỡ vân; paint: có vệt sơn phai hay không
  function stone(opt, scale = 1, paint = false) {
    const m = new T.MeshStandardMaterial({ roughness: .94, metalness: 0, envMapIntensity: .55, ...opt });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vO,vWN; varying float vWY; ${paint ? 'attribute vec3 aM; attribute float aO; varying vec3 vM;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 wp=modelMatrix*vec4(position,1.); vWN=mat3(modelMatrix)*normal; vWY=wp.y; ${paint ? 'vO=position+aO; vM=aM;' : 'vO=wp.xyz;'}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vO,vWN; varying float vWY; ${paint ? 'varying vec3 vM;' : ''} float sH;
        float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
        vec3 bumpN(vec3 n,float h,float k){vec3 p=-vViewPosition,x=dFdx(p),y=dFdy(p),r1=cross(y,n),r2=cross(n,x);float d=dot(x,r1);return normalize(abs(d)*n-k*sign(d)*(clamp(dFdx(h),-.16,.16)*r1+clamp(dFdy(h),-.16,.16)*r2));}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q=vO*${scale.toFixed(2)}; float fw=length(fwidth(q)), f1=1.-smoothstep(.02,.06,fw), f2=1.-smoothstep(.008,.024,fw), a=n3(q*5.)*.6+n3(q*11.+3.)*.4, b=mix(.5,n3(q*27.),f1), c=mix(.5,n3(q*62.),f2);
        float cr=abs(n3(q*3.3+a*1.1+7.)-.5), crack=smoothstep(.026,.004,cr)*smoothstep(.42,.56,n3(q*1.9+19.)), pit=smoothstep(.66,.92,n3(q*15.+4.))*(.35+.65*f1);
        sH=a*.5+b*.26+c*.09-crack*.6*f1-pit*.4*f1;
        vec3 s=diffuseColor.rgb*(.5+.9*a)*(.7+.6*b)*(.8+.4*c);
        ${paint ? 's=mix(s,vM*(.45+.6*a),smoothstep(.5,.64,n3(q*3.7+31.))*.34*(1.-pit));' : ''}
        s*=1.-.72*crack; s*=1.-.5*pit; ${paint ? 'float run=n3(q*vec3(10.,1.1,10.)+60.); s*=1.-.5*smoothstep(.5,.78,run)*(1.-abs(normalize(vWN).y)); s=mix(s,vec3(.55,.50,.41)*(.7+.5*b),smoothstep(.6,.74,n3(q*6.3+80.)+.1*(c-.5))*.42);' : ''}
        float li=smoothstep(.63,.72,n3(q*4.6+53.)+.12*(b-.5)); s=mix(s,vec3(.23,.27,.15)*(.6+.9*b),li*.55);
        float up=smoothstep(.15,.95,normalize(vWN).y), du=up*(.3+.75*a)*(.75+.4*b)+${paint ? 'smoothstep(.55,.05,vWY)*.35' : '.0'}; s=mix(s,vec3(.47,.39,.29)*(.75+.4*b),clamp(du,0.,1.)*.62);
        diffuseColor.rgb=s;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpN(normal,sH,.03);');
    };
    m.customProgramCacheKey = () => 'stone' + scale + paint; return m;
  }
  const material = stone({ vertexColors: true, side: T.DoubleSide }, 1, true);

  const SIDE = {
    1: { main: 0xc9281c, dark: 0x74110f, trim: 0xf0b83c, cloth: 0xf6e3bd, skin: 0xf2bb90, hair: 0x2a1712, glow: 0xffb03a, boot: 0x4a2115, horse: 0xf1e6d6, mane: 0xb8321f, hide: 0xa9a29c, tusk: 0xfff4dc, wood: 0x8a4a22 },
    '-1': { main: 0x27345c, dark: 0x10142a, trim: 0xbfe3ea, cloth: 0x2f9aa6, skin: 0xd9a27a, hair: 0x0c0c12, glow: 0x48e6ff, boot: 0x15161f, horse: 0x2d2d38, mane: 0x2fa3b0, hide: 0x5a5e70, tusk: 0xe6f3f5, wood: 0x3b3444 }
  };

  // ---------- Người ----------
  function face(q, o = {}) {
    const g = [[S.sph(.25, 26, 20), q.skin, [0, .23, 0], , [.9, 1.06, .95]], [S.sph(.15), q.skin, [0, .08, .09], , [.95, .75, .9]]];
    for (const s of [-1, 1]) g.push(
      [S.sph(.042, 12, 10), q.skin, [s * .088, .245, .2], , [1.15, .62, .6]], [S.cap(.014, .07), q.skin, [s * .088, .272, .222], [0, 0, 1.57 + s * .12]], [S.cap(.01, .06), q.skin, [s * .088, .217, .218], [0, 0, 1.57]],
      [S.cap(.021, .09), o.brow || q.hair, [s * .092, .315, .208], [0, s * .25, 1.57 - s * (o.kind ? .1 : -.24)]], [S.sph(.05, 10, 10), q.skin, [s * .12, .16, .165], , [1, .8, .7]], [S.sph(.05, 10, 10), q.skin, [s * .23, .22, -.01], , [.5, 1.3, .9]]);
    g.push([S.cone(.045, .15, 8), q.skin, [0, .225, .238], [-.22, 0, 0], [.85, 1, .9]], [S.sph(.036, 10, 8), q.skin, [0, .165, .255], , [1.2, .8, 1]]);
    if (!o.beard) g.push([S.cap(.013, .07), q.skin, [0, .112, .222], [0, 0, 1.57]], [S.cap(.011, .05), q.skin, [0, .088, .22], [0, 0, 1.57]]);
    return g;
  }
  const beard = (c, l) => [[S.cone(.13, l, 10), c, [0, .1 - l / 2, .15], [PI + .18, 0, 0], [1, 1, .55]], [S.cap(.022, .13), c, [-.075, .135, .238], [0, 0, 1.15]], [S.cap(.022, .13), c, [.075, .135, .238], [0, 0, -1.15]]];

  function human(q, o) {
    const at = o.at || [0, .66, 0], par = o.parent, L = [];
    const robe = o.robe, W = o.wide || 1;
    const body = [
      [S.cyl(.17 * W, .25 * W, .5, 16), robe ? q.cloth : q.main, [0, .24, 0], , [1, 1, .8]],
      [S.sph(.24 * W), q.main, [0, .36, 0], , [1.05, .62, .78]],
      [S.cyl(.235 * W, .245 * W, .08, 16), q.trim, [0, .06, 0], , [1, 1, .84], 'm'],
      [S.sph(.055), q.trim, [0, .06, .2 * W], , , 'm']
    ];
    if (robe) {
      body.push([S.cyl(.23, .4, o.legs === false ? .3 : .62, 20), q.main, [0, o.legs === false ? -.12 : -.27, 0], , [1, 1, .86]],
        [S.cyl(.402, .412, .05, 18), q.trim, [0, o.legs === false ? -.25 : -.56, 0], , [1, 1, .86], 'm'],
        [S.box(.13, .5, .02), q.trim, [0, -.18, .3], [-.3, 0, 0], , 'l'],
        [S.box(.06, .42, .03), q.trim, [-.07, .26, .19], [-.1, 0, -.3], , 'l'], [S.box(.06, .42, .03), q.trim, [.07, .26, .19], [-.1, 0, .3], , 'l']);
    } else {
      body.push([S.cyl(.24 * W, .36 * W, .26, 8), q.dark, [0, -.08, 0], , [1, 1, .85]], [S.cyl(.362 * W, .37 * W, .035, 8), q.trim, [0, -.2, 0], , [1, 1, .85], 'm']);
      if (o.armor) body.push([S.sph(.2 * W), q.trim, [0, .3, .07], , [1, .85, .72], 'm'], [S.sph(.075), q.main, [0, .32, .205], , [1, 1, .5], 'g'],
        [S.sph(.13), q.trim, [-.3 * W, .43, 0], , [1.05, .72, 1], 'm'], [S.sph(.13), q.trim, [.3 * W, .43, 0], , [1.05, .72, 1], 'm']);
      else body.push([S.box(.09, .5, .03), q.trim, [0, .27, .2], [-.12, 0, .62], , 'l']);
    }
    if (o.cape) body.push([S.shell(.24, .46, .95, 2.5), o.cape, [0, -.02, -.03], [.12, 0, 0]], [S.tor(.2, .05), q.cloth, [0, .48, 0], [PI / 2, 0, 0], [1, .9, 1]]);
    if (o.legs === false) for (const s of [-1, 1]) body.push([S.cap(.095, .2), q.dark, [s * .24, -.06, .12], [1.1, 0, s * .5]], [S.cap(.085, .16), q.boot, [s * .33, -.27, .2], [.1, 0, s * .1]], [S.box(.13, .09, .24), q.boot, [s * .34, -.38, .25]]);
    L.push({ n: 'torso', p: par, at, g: body.concat(o.extra || []) });
    if (o.legs !== false) for (const s of [-1, 1]) L.push({ n: s < 0 ? 'legR' : 'legL', p: par, k: [1, 1.27, 1], at: [s * .135, at[1] - .02, 0], g: [[S.cap(.095, .2), robe ? q.cloth : q.dark, [0, -.17, 0]], [S.cyl(.09, .1, .16), q.boot, [0, -.36, 0]], [S.box(.17, .11, .28), q.boot, [0, -.44, .05]]] });
    L.push({ n: 'head', p: 'torso', k: [.72, .72, .72], at: [0, .5, 0], g: face(q, o).concat(o.beard ? beard(o.beard, o.bl || .22) : [], o.hat) });
    const arm = s => {
      const g = [[S.cap(.078, .16), o.armor ? q.dark : q.main, [0, -.12, 0]], [S.cap(.066, .12), o.armor ? q.trim : q.skin, [0, -.3, .02], [-.15, 0, 0], , o.armor ? 'm' : 's'], [S.sph(.078), q.skin, [0, -.42, .04], , , 's']];
      if (robe) g.push([S.cone(.15, .36, 12), q.main, [0, -.22, 0]], [S.tor(.135, .02), q.trim, [0, -.38, 0], [PI / 2, 0, 0], , 'm']);
      return g;
    };
    L.push({ n: 'armR', p: 'torso', at: [-.3 * W, .4, 0], g: arm(-1) }, { n: 'armL', p: 'torso', at: [.3 * W, .4, 0], g: arm(1).concat(o.shield || []) });
    if (o.weapon) L.push({ n: 'wpn', p: 'armR', at: [0, -.42, .05], g: o.weapon });
    return L;
  }

  const helmet = (q, plume) => [
    [S.dome(.285, .56), q.trim, [0, .25, -.01], , , 'm'], [S.tor(.278, .03), q.main, [0, .29, -.005], [PI / 2, 0, 0], [1, 1, 1], 'l'],
    [S.shell(.28, .36, .22, 3.4), q.dark, [0, .13, -.02]], [S.cone(.035, .16, 8), q.trim, [0, .58, 0], , , 'm'],
    [S.cone(.075, .3, 8), plume, [0, .72, -.06], [-.5, 0, 0]], [S.sph(.09, 10, 8), plume, [0, .62, -.02]]
  ];
  const spear = q => [[S.cyl(.024, .024, 1.75, 8), q.wood, [0, .2, 0]], [S.cone(.062, .3, 6), 0xf3f6fa, [0, 1.2, 0], , [1, 1, .45], 'm'], [S.sph(.055, 10, 8), q.trim, [0, 1.04, 0], , , 'm'], [S.cone(.1, .2, 10), q.main, [0, .93, 0]]];
  const glaive = q => [[S.cyl(.026, .026, 1.7, 8), q.dark, [0, .15, 0]], [S.blade([[-.03, 0], [.09, .02], [.2, .22], [.17, .46], [.02, .62], [.06, .34], [-.04, .2]], .03), 0xeef4fb, [0, .98, 0], [0, PI / 2, 0], , 'm'], [S.sph(.06, 10, 8), q.trim, [0, .98, 0], , , 'm'], [S.cone(.09, .2, 10), q.main, [0, .86, 0]], [S.cone(.03, .14, 8), q.trim, [0, -.76, 0], [PI, 0, 0], , 'm']];
  const sword = q => [[S.cyl(.03, .03, .22, 8), q.dark, [0, 0, 0]], [S.box(.24, .05, .08), q.trim, [0, .12, 0], , , 'm'], [S.sph(.045), q.trim, [0, -.13, 0], , , 'm'], [S.blade([[-.055, 0], [.055, 0], [.045, .72], [0, .86], [-.045, .72]], .026), 0xf6fbff, [0, .14, 0], [0, PI / 2, 0], , 'm'], [S.box(.03, .6, .02), q.glow, [0, .48, 0], , , 'e']];

  // ---------- Thú bốn chân ----------
  function horse(q) {
    const c = q.horse, L = [{ n: 'trunk', at: [0, .78, 0], g: [
      [S.cap(.235, .52), c, [0, 0, 0], [PI / 2, 0, 0], [1, 1, 1.08], 's'], [S.sph(.26), c, [0, .02, -.3], , [1, 1.03, 1], 's'], [S.sph(.25), c, [0, .02, .3], , [1, 1.1, 1], 's'],
      [S.shell(.275, .33, .5, 4.4), q.main, [0, .015, -.02], [-PI / 2, 0, 0], [1, 1, 1.05]], [S.tor(.29, .026), q.trim, [0, 0, .21], , , 'm'], [S.tor(.32, .026), q.trim, [0, 0, -.27], , , 'm'],
      [S.sph(.19), q.dark, [0, .23, -.03], , [1, .45, 1.25]], [S.sph(.2), q.trim, [0, -.02, .42], , [1, 1, .6], 'm'], [S.sph(.06), q.glow, [0, .02, .55], , , 'g']
    ] }];
    L.push({ n: 'neck', at: [0, .92, .4], g: [
      [S.cyl(.12, .19, .52, 12), c, [0, .2, .1], [.45, 0, 0], , 's'], [S.sph(.155), c, [0, .46, .23], , [.9, 1, 1.1], 's'], [S.cyl(.085, .125, .3, 12), c, [0, .37, .42], [1.95, 0, 0], , 's'], [S.sph(.095), c, [0, .315, .56], , [1, .9, .9], 's'],
      [S.blade([[-.12, 0], [.12, 0], [.07, .36], [-.07, .36]], .03), q.trim, [0, .36, .52], [-1.0, 0, 0], [.8, 1, 1], 'm'],
      ...[-1, 1].flatMap(s => [[S.sph(.032, 8, 8), q.hide, [s * .125, .49, .33], , , 'g'], [S.cone(.05, .15, 8), c, [s * .08, .66, .17], [-.1, 0, -s * .2]], [S.sph(.018, 6, 6), q.hide, [s * .05, .33, .645]]]),
      ...[0, 1, 2, 3, 4].map(i => [S.sph(.1, 8, 8), q.mane, [0, .62 - i * .13, .1 - i * .055], [.4, 0, 0], [.42, 1, .9]]), [S.cone(.06, .2, 8), q.main, [0, .72, .24], [.4, 0, 0]],
      [S.tor(.1, .016), q.dark, [0, .35, .47], [.35, 0, 0], , 'l']
    ] });
    for (const [n, x, z] of [['fL', .14, .32], ['fR', -.14, .32], ['bL', .15, -.32], ['bR', -.15, -.32]]) L.push({ n, at: [x, .68, z], g: [[S.cyl(.105, .06, .36, 10), c, [0, -.12, 0], , , 's'], [S.cyl(.052, .056, .28, 10), c, [0, -.42, 0], , , 's'], [S.tor(.055, .02), q.trim, [0, -.5, 0], [PI / 2, 0, 0], , 'm'], [S.cyl(.062, .085, .12, 10), 0x1c1412, [0, -.61, .01]]] });
    L.push({ n: 'tail', at: [0, .9, -.52], g: [[S.cap(.07, .34), q.mane, [0, -.18, -.1], [.45, 0, 0]], [S.cone(.09, .3, 8), q.mane, [0, -.42, -.2], [PI + .3, 0, 0]]] });
    return L;
  }
  function elephant(q) {
    const c = q.hide, L = [{ n: 'trunk', at: [0, .86, -.05], g: [
      [S.sph(.5, 20, 16), c, [0, 0, 0], , [.94, .9, 1.2], 's'], [S.shell(.49, .55, .72, 3.7), q.main, [0, .02, -.04], [-PI / 2, 0, 0], [1, 1, .97]], [S.tor(.505, .03, 3.6), q.trim, [0, .02, .32], [0, 0, -.23], , 'm'], [S.tor(.56, .03, 3.6), q.trim, [0, .02, -.4], [0, 0, -.23], , 'm'],
      ...[-1, 1].map(s => [S.sph(.1), q.trim, [s * .5, -.05, -.03], , [.35, 1, 1], 'm']),
      [S.box(.52, .07, .5), q.wood, [0, .5, -.06]], [S.box(.56, .16, .04), q.trim, [0, .6, .2], , , 'm'], [S.box(.56, .16, .04), q.trim, [0, .6, -.32], , , 'm'], [S.box(.04, .16, .5), q.trim, [.27, .6, -.06], , , 'm'], [S.box(.04, .16, .5), q.trim, [-.27, .6, -.06], , , 'm'],
      ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [S.cyl(.02, .02, .55, 6), q.trim, [x * .24, .85, z * .23 - .06], , , 'm']),
      [S.cone(.48, .26, 4), q.main, [0, 1.23, -.06], [0, PI / 4, 0]], [S.cyl(.49, .49, .035, 4), q.trim, [0, 1.1, -.06], [0, PI / 4, 0], , 'm'], [S.sph(.065), q.glow, [0, 1.4, -.06], , , 'e'],
      [S.cap(.12, .16), q.cloth, [0, .72, -.06]], [S.sph(.13), q.skin, [0, .95, -.03], , , 's'], [S.cone(.17, .12, 12), q.dark, [0, 1.05, -.03]],
      [S.cap(.03, .3), c, [0, -.05, -.62], [.2, 0, 0]], [S.sph(.05), q.hair, [0, -.24, -.66]]
    ] }];
    L.push({ n: 'neck', at: [0, 1.0, .5], g: [
      [S.sph(.33, 18, 14), c, [0, .04, .12], , [1, 1.06, .95], 's'], [S.sph(.17), c, [.1, .28, .1], , , 's'], [S.sph(.17), c, [-.1, .28, .1], , , 's'],
      [S.sph(.19), q.trim, [0, .2, .33], , [1, 1.15, .45], 'm'], [S.sph(.055), q.glow, [0, .22, .43], , , 'e'],
      ...[-1, 1].flatMap(s => [[S.sph(.04, 8, 8), q.hide, [s * .21, .1, .36], , , 'g'], [S.sph(.014, 6, 6), 0xffffff, [s * .21, .118, .398], , , 'e'],
        [S.cyl(.045, .062, .2, 10), q.tusk, [s * .17, -.16, .38], [1.15, 0, s * .1], , 'g'], [S.cone(.045, .3, 10), q.tusk, [s * .185, -.15, .6], [1.85, 0, 0], , 'g'], [S.tor(.06, .022), q.trim, [s * .17, -.14, .43], [.35, 0, 0], , 'm']])
    ] });
    for (const s of [-1, 1]) L.push({ n: s < 0 ? 'earR' : 'earL', p: 'neck', at: [s * .27, .12, .04], g: [[S.sph(.29, 14, 12), c, [s * .22, -.05, -.04], , [.95, 1.12, .16], 's'], [S.sph(.22, 12, 10), 0xd59a8c, [s * .21, -.05, .0], , [.9, 1.05, .12], 's'], [S.tor(.05, .014), q.trim, [s * .3, -.33, 0], , , 'm']] });
    L.push({ n: 't1', p: 'neck', at: [0, -.04, .4], g: [[S.cyl(.125, .1, .3, 12), c, [0, -.13, .02], , , 's'], [S.sph(.12), c, , , , 's']] },
      { n: 't2', p: 't1', at: [0, -.27, .02], g: [[S.sph(.1), c, , , , 's'], [S.cyl(.1, .075, .26, 12), c, [0, -.12, 0], , , 's']] },
      { n: 't3', p: 't2', at: [0, -.24, 0], g: [[S.sph(.075), c, , , , 's'], [S.cyl(.075, .055, .2, 12), c, [0, -.09, 0], , , 's'], [S.tor(.055, .02), c, [0, -.19, 0], [PI / 2, 0, 0], , 's']] });
    for (const [n, x, z] of [['fL', .25, .33], ['fR', -.25, .33], ['bL', .25, -.4], ['bR', -.25, -.4]]) L.push({ n, at: [x, .66, z], g: [[S.cyl(.19, .165, .6, 14), c, [0, -.3, 0], , , 's'], [S.cyl(.172, .182, .1, 14), q.trim, [0, -.46, 0], , , 'm'], ...[-1, 0, 1].map(i => [S.sph(.045, 8, 6), q.tusk, [i * .08, -.6, .15 - Math.abs(i) * .02], , , 's'])] });
    return L;
  }
  function rhinoChariot(q) {
    const c = q.hide, L = [{ n: 'trunk', at: [0, .56, .42], g: [
      [S.sph(.33, 18, 14), c, [0, 0, 0], , [1, .95, 1.3], 's'], [S.sph(.3), q.trim, [0, .06, -.2], , [1.12, .98, .75], 'm'], [S.sph(.3), q.main, [0, .07, .0], , [1.14, .98, .6], 'l'], [S.sph(.28), q.trim, [0, .08, .2], , [1.14, .98, .7], 'm'],
      ...[-.2, 0, .2].map(z => [S.cone(.045, .15, 8), q.tusk, [0, .39, z], [-.2, 0, 0], , 'g']),
      ...[-1, 1].map(s => [S.cyl(.025, .025, 1.0, 8), q.wood, [s * .39, -.02, -.42], [PI / 2, 0, 0]])
    ] }];
    L.push({ n: 'neck', at: [0, .58, .8], g: [
      [S.sph(.23, 16, 12), c, [0, 0, .06], , [.95, .95, 1.1], 's'], [S.cyl(.12, .19, .3, 12), c, [0, -.06, .26], [1.75, 0, 0], , 's'], [S.sph(.13), c, [0, -.08, .4], , [1.05, .85, .8], 's'],
      [S.cone(.085, .42, 10), q.tusk, [0, .14, .46], [.42, 0, 0], , 'g'], [S.cone(.06, .18, 10), q.tusk, [0, .14, .27], [.15, 0, 0], , 'g'], [S.sph(.18), q.trim, [0, .1, .06], , [1.05, .65, 1.1], 'm'],
      ...[-1, 1].flatMap(s => [[S.sph(.032, 8, 8), q.glow, [s * .17, .03, .24], , , 'e'], [S.cone(.065, .15, 8), c, [s * .15, .22, -.02], [0, 0, -s * .3]]])
    ] });
    for (const [n, x, z] of [['fL', .19, .64], ['fR', -.19, .64], ['bL', .19, .18], ['bR', -.19, .18]]) L.push({ n, at: [x, .4, z], g: [[S.cyl(.13, .1, .36, 12), c, [0, -.17, 0], , , 's'], [S.cyl(.11, .12, .07, 12), q.dark, [0, -.36, 0]]] });
    // Chiến xa
    L.push({ n: 'car', at: [0, .42, -.5], g: [
      [S.box(.66, .07, .6), q.wood], [S.shell(.36, .36, .4, 3.6), q.main, [0, .22, .02], [0, PI, 0], [1, 1, .85]], [S.tor(.36, .03, 3.5), q.trim, [0, .43, .02], [PI / 2, 0, -.18], [1, .85, 1], 'm'], [S.sph(.12), q.trim, [0, .24, .3], , [1, 1, .4], 'm'], [S.sph(.05), q.glow, [0, .24, .35], , , 'e'],
      [S.cyl(.03, .03, .95, 8), q.trim, [0, -.04, -.02], [0, 0, PI / 2], , 'm'], [S.cyl(.018, .018, 1.25, 6), q.trim, [.27, .62, -.24], , , 'm']
    ] });
    L.push({ n: 'flag', p: 'car', at: [.27, 1.2, -.24], g: [[S.blade([[0, 0], [0, -.46], [-.18, -.4], [-.46, -.44], [-.38, -.2], [-.46, .02]], .015), q.main, [0, 0, 0], [0, PI / 2 + PI, 0]], [S.sph(.05), q.trim, [0, .06, 0], , , 'm']] });
    for (const s of [-1, 1]) L.push({ n: s < 0 ? 'whR' : 'whL', at: [s * .44, .36, -.52], g: [[S.tor(.31, .042), q.dark, , [0, PI / 2, 0], , 'l'], [S.tor(.27, .018), q.trim, , [0, PI / 2, 0], , 'm'], [S.sph(.07), q.trim, , , , 'm'], [S.cone(.05, .16, 8), 0xeef4fb, [s * .11, 0, 0], [0, 0, -s * PI / 2], , 'm'], ...[0, 1, 2, 3].map(i => [S.cyl(.02, .02, .58, 6), q.wood, , [i * PI / 4, 0, 0]])] });
    return L;
  }
  function cannon(q) {
    const L = [{ n: 'gun', at: [0, .44, .42], g: [
      [S.cyl(.15, .2, .78, 18), q.trim, [0, .06, .06], [PI / 2, 0, 0], , 'm'], [S.sph(.2), q.trim, [0, .06, -.33], , , 'm'], [S.sph(.06), q.dark, [0, .06, -.54], , , 'm'],
      ...[-.2, .06, .3].map(z => [S.tor(.185, .028), q.main, [0, .06, z], , , 'l']),
      // Đầu rồng ở nòng
      [S.sph(.21), q.trim, [0, .1, .46], , [1, .85, .9], 'm'], [S.cyl(.12, .12, .1, 14), 0x080404, [0, .06, .625], [PI / 2, 0, 0]], [S.tor(.13, .035), q.main, [0, .06, .65], , , 'l'],
      ...[-1, 1].flatMap(s => [[S.sph(.045, 10, 8), q.glow, [s * .11, .22, .56], , , 'e'], [S.cone(.04, .28, 8), q.tusk, [s * .1, .32, .36], [-.8, 0, -s * .3], , 'g'], [S.cone(.022, .1, 6), q.tusk, [s * .08, .17, .68], [PI, 0, 0], , 'g'], [S.cone(.06, .2, 6), q.main, [s * .22, .1, .38], [-1.2, 0, -s * .6]]])
    ] }];
    L.push({ n: 'car', at: [0, .36, .36], g: [[S.box(.3, .1, .62), q.wood, [0, -.06, -.1]], [S.box(.08, .08, .5), q.wood, [.13, -.06, -.5]], [S.box(.08, .08, .5), q.wood, [-.13, -.06, -.5]], [S.cyl(.03, .03, .74, 8), q.trim, [0, -.06, .06], [0, 0, PI / 2], , 'm']] });
    for (const s of [-1, 1]) L.push({ n: s < 0 ? 'whR' : 'whL', at: [s * .33, .3, .42], g: [[S.tor(.26, .038), q.dark, , [0, PI / 2, 0], , 'l'], [S.sph(.06), q.trim, , , , 'm'], ...[0, 1, 2, 3].map(i => [S.cyl(.018, .018, .5, 6), q.wood, , [i * PI / 4, 0, 0]])] });
    return L;
  }

  // ---------- 7 loại quân ----------
  const RECIPE = {
    1: (q, s) => human(q, { robe: true, wide: 1.12, armor: false, cape: q.main, beard: s > 0 ? 0x2a1712 : 0xd8dee6, bl: .34, weapon: sword(q),
      extra: [[S.sph(.15), q.trim, [-.34, .42, 0], , [1.1, .7, 1], 'm'], [S.sph(.15), q.trim, [.34, .42, 0], , [1.1, .7, 1], 'm'], [S.sph(.09), q.trim, [0, .3, .2], , [1, 1, .4], 'm'], [S.sph(.045), q.glow, [0, .3, .24], , , 'e']],
      hat: s > 0 ? [[S.cyl(.24, .26, .13, 18), q.trim, [0, .42, 0], , , 'm'], [S.cyl(.14, .19, .16, 16), q.dark, [0, .55, -.02]], [S.box(.34, .035, .6), q.trim, [0, .65, .02], , , 'm'], [S.sph(.045), q.glow, [0, .43, .25], , , 'e'], ...[-1, 0, 1].flatMap(i => [[S.cyl(.008, .008, .17, 5), q.trim, [i * .11, .56, .31], , , 'm'], [S.sph(.024, 8, 6), 0xff5a3a, [i * .11, .46, .31], , , 'e']])]
        : [[S.dome(.285, .52), q.trim, [0, .26, -.01], , , 'm'], [S.cyl(.285, .29, .07, 18), q.dark, [0, .3, -.005]], [S.sph(.045), q.glow, [0, .32, .28], , , 'e'], ...[-1, 1].flatMap(i => [[S.cone(.06, .42, 10), q.tusk, [i * .26, .55, 0], [0, 0, -i * .45], , 'g'], [S.tor(.055, .02), q.trim, [i * .19, .4, 0], [PI / 2, i * .4, 0], , 'm']]), [S.cone(.05, .28, 8), q.cloth, [0, .66, 0]]] }),
    2: (q, s) => human(q, { robe: true, kind: true, cape: null, brow: q.hair, beard: 0xf2f2ee, bl: .26,
      hat: [[S.dome(.27, .5), q.hair, [0, .25, -.02]], [S.cyl(.16, .2, .22, 4), q.dark, [0, .5, 0], [0, PI / 4, 0]], [S.box(.32, .03, .3), q.trim, [0, .62, 0], , , 'm'], [S.sph(.04), q.glow, [0, .42, .23], , , 'e'], ...[-1, 1].map(i => [S.blade([[0, 0], [.3, .05], [.32, -.03], [0, -.04]], .015), q.trim, [i * .12, .42, -.1], [0, i > 0 ? 0 : PI, 0], , 'm'])],
      weapon: [[S.cyl(.02, .025, .3, 8), q.wood, [0, .1, 0]], ...[-3, -2, -1, 0, 1, 2, 3].map(i => [S.blade([[-.045, 0], [.045, 0], [.075, .32], [0, .46], [-.075, .32]], .012), i % 2 ? 0xffffff : q.cloth, [0, .2, 0], [0, 0, i * .27]]), [S.sph(.05), q.trim, [0, .24, 0], , , 'm'], [S.sph(.03), q.glow, [0, .24, .05], , , 'e']] }),
    3: q => elephant(q),
    4: q => horse(q).concat(human(q, { at: [0, .34, -.04], parent: 'trunk', legs: false, armor: true, cape: q.main, hat: helmet(q, q.mane), weapon: glaive(q) })),
    5: q => rhinoChariot(q).concat(human(q, { at: [0, .3, -.06], parent: 'car', legs: false, armor: true, hat: helmet(q, q.cloth), weapon: glaive(q) })),
    6: q => cannon(q).concat(human(q, { at: [0, .66, -.42], hat: [[S.dome(.275, .5), q.main, [0, .25, -.01]], [S.tor(.262, .045), q.cloth, [0, .3, 0], [PI / 2, 0, 0]], [S.cone(.05, .2, 8), q.cloth, [.24, .26, -.12], [2.4, 0, .6]]], weapon: [[S.cyl(.022, .022, .5, 8), q.wood, [0, .12, 0]], [S.sph(.05), 0x2a1712, [0, .38, 0]], [S.cone(.05, .16, 8), 0xffa030, [0, .47, 0], , , 'e']] })),
    7: (q, s) => human(q, { hat: s > 0 ? [[S.dome(.265, .5), q.hair, [0, .24, -.015]], [S.cone(.43, .27, 20), 0xeccf8a, [0, .46, 0]], [S.tor(.41, .018), q.main, [0, .335, 0], [PI / 2, 0, 0]], [S.sph(.04), q.main, [0, .6, 0]]] : [[S.dome(.285, .55), q.trim, [0, .25, -.01], , , 'm'], [S.shell(.28, .37, .2, 3.4), q.dark, [0, .13, -.02]], [S.cyl(.4, .4, .02, 18), q.dark, [0, .33, .02]], [S.cone(.05, .24, 8), q.cloth, [0, .66, 0]]],
      weapon: spear(q), shield: [[S.sph(.25, 18, 12), q.main, [.1, -.26, .08], [0, 0, 0], [.22, 1.15, 1], 'l'], [S.tor(.25, .024), q.trim, [.1, -.26, .08], [0, PI / 2, 0], [1, 1.15, 1], 'm'], [S.sph(.085), q.trim, [.15, -.26, .08], , [.5, 1, 1], 'm']] })
  };
  const SCALE = { 1: 1.16, 2: 1.04, 3: 1, 4: .95, 5: .95, 6: 1, 7: 1 };

  // Vài biến thể cho mỗi loại để không tượng nào mẻ giống hệt tượng nào
  const cache = {}, made = {};
  function spec(type, side) {
    const t = type * side, v = (made[t] = (made[t] || 0) + 1) % (type === 7 ? 3 : 2), k = t + '/' + v;
    if (!cache[k]) { seed = 9173 + (t + 8) * 811 + v * 5077; cache[k] = RECIPE[type](SIDE[side], side).map(p => ({ n: p.n, p: p.p, at: p.at, geo: merge(p.g, side, p.k) })); }
    return cache[k];
  }

  // Cây khớp: root (vị trí, hướng) > body (nhún, chồm) > các bộ phận
  function make(type, side) {
    const root = new T.Group(), body = new T.Group(), parts = {};
    root.add(body); body.scale.setScalar(SCALE[type]);
    for (const p of spec(type, side)) {
      const m = new T.Mesh(p.geo, material);
      m.castShadow = true; m.receiveShadow = true; m.position.set(...p.at); m.userData.at = m.position.clone();
      (p.p ? parts[p.p] : body).add(m); parts[p.n] = m;
    }
    return { type, side, root, body, parts, scale: SCALE[type], run: 0, atk: 0, guard: 0, cheer: 0, live: 0, phase: 0, seed: Math.random() * 9 };
  }

  // ---------- Diễn hoạt ----------
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  // Đặt tay phải và hướng vũ khí (0 thẳng đứng, PI/2 chĩa tới trước)
  const aim = (p, arm, pitch, z = 0) => { p.armR.rotation.set(arm, 0, z); if (p.wpn) p.wpn.rotation.set(pitch - arm, 0, -z); };
  const rear = (u, a, zb) => { u.body.rotation.x = -a; u.body.position.y += zb * Math.sin(a); u.body.position.z -= zb * (1 - Math.cos(a)); };

  function pose(u, t) {
    const p = u.parts, R = u.run, a = u.atk, s = Math.sin, w = u.phase, V = u.live, br = s(t * 2 + u.seed) * V;
    for (const k in p) { p[k].rotation.set(0, 0, 0); p[k].position.copy(p[k].userData.at); }
    u.body.position.set(0, 0, 0); u.body.rotation.set(0, 0, 0);
    if (p.torso) { p.torso.scale.y = 1 + br * .012; p.head.rotation.y = (s(u.seed * 3) * .12 * (1 - V) + s(t * .6 + u.seed * 3) * .22 * V) * (1 - R); p.head.rotation.x = -.04 + br * .02; aim(p, -.3 - R * .5, R * .35); p.armL.rotation.x = -.15 + br * .04; }

    if (p.legL) { // người đi bộ
      const st = u.type === 1 ? .7 : .95;
      p.legL.rotation.x = s(w) * st * R; p.legR.rotation.x = -s(w) * st * R;
      p.armL.rotation.x += s(w + PI) * .8 * R; u.body.position.y = Math.abs(s(w)) * .1 * R;
      p.torso.rotation.x = .2 * R; p.torso.rotation.y = s(w) * .12 * R; p.torso.position.y += Math.abs(s(w)) * .02 * R;
    }
    if (p.fL) { // bốn chân: ngựa, tê giác phi; voi bước nặng
      const g = u.type === 3, A = g ? .55 : .95, ph = g ? [0, PI, PI, 0] : [0, .6, PI, PI + .6];
      ['fL', 'fR', 'bL', 'bR'].forEach((n, i) => { p[n].rotation.x = s(w + ph[i]) * A * R; });
      u.body.position.y = (g ? .05 : .14) * Math.abs(s(w * (g ? 1 : .5) + .4)) * R;
      u.body.rotation.x = s(w + .8) * (g ? .03 : .1) * R;
      p.neck.rotation.x = s(t * 1.1 + u.seed) * .06 * (1 - R) * V + s(w + 1.6) * .14 * R;
      if (p.tail) p.tail.rotation.set(.15 + R * .75, 0, s(t * 1.7 + u.seed) * .22 * V);
      if (!R && u.type === 4) p.fL.rotation.x = -Math.max(0, s(t * 5) * .5) * V;
    }
    if (p.earL) { const e = s(t * 1.5 + u.seed) * .22 * V + .15 + s(w * 2) * .25 * R; p.earL.rotation.y = -e; p.earR.rotation.y = e; const k = .12 + s(t * 1.2 + u.seed) * .1 * V; p.t1.rotation.x = -k - R * .2; p.t2.rotation.x = -k * 1.4 - R * .3; p.t3.rotation.x = -k * 2 - R * .4; }
    if (p.whL) { p.whL.rotation.x = p.whR.rotation.x = w * 1.1; }
    if (p.flag) p.flag.rotation.y = s(t * 3 + u.seed) * .22 * V + s(w) * .15 * R;
    if (u.type === 5) { p.car.rotation.x = s(w * 2) * .04 * R; p.neck.rotation.x += .1 * R; }
    if (u.type === 6) { p.armL.rotation.x = -1.0; p.armR.rotation.x = -1.0; p.wpn.rotation.x = 1.0; p.torso.rotation.x += .18; p.gun.position.y += s(w * 2) * .015 * R; }

    // Đỡ đòn / hoảng sợ
    if (u.guard) {
      const g = u.guard, sh = s(t * 38) * .03 * g;
      u.body.position.x = sh; u.body.position.z -= .12 * g;
      if (p.torso) { p.torso.rotation.x -= .22 * g; p.armL.rotation.x = -1.7 * g; aim(p, -1.9 * g, -.3 * g); }
      if (p.fL) rear(u, .22 * g, -.5);
    }
    // Ăn mừng
    if (u.cheer) {
      const h = Math.abs(s(t * 5 + u.seed));
      u.body.position.y += h * .28 * u.cheer;
      if (p.torso) { aim(p, -2.8, -.2 + s(t * 8) * .3); p.armL.rotation.x = -2.8; p.armL.rotation.z = .3; }
      if (p.t1) { p.t1.rotation.x = -1.7; p.t2.rotation.x = -.8; }
    }
    if (a > 0) ATTACK[u.type](u, p, a, t);
  }

  // a chạy 0..1; điểm va chạm từng đòn ở Army.HIT
  const HIT = { 1: .55, 2: .5, 3: .56, 4: .6, 5: .5, 6: .4, 7: .5 };
  const ATTACK = {
    1(u, p, a) { const up = ss(0, .3, a), dn = ss(.47, .56, a), bk = ss(.78, 1, a); const arm = -.3 - 2.5 * up + 2.2 * dn; aim(p, arm * (1 - bk) - .3 * bk, (-.5 * up + 2.6 * dn) * (1 - bk)); p.torso.rotation.x = (-.25 * up + .6 * dn) * (1 - bk); p.armL.rotation.x = -1.4 * up * (1 - bk); u.body.position.y = up * (1 - dn) * .25; },
    2(u, p, a) { const k = ss(0, .2, a) * (1 - ss(.8, 1, a)), sp = ss(.08, .7, a); u.body.rotation.y = sp * PI * 4; u.body.position.y = k * .38; aim(p, -1.6 * k - .3, .9 * k, -.7 * k); p.armL.rotation.set(-1.4 * k, 0, .8 * k); },
    3(u, p, a) { const up = ss(0, .42, a) * (1 - ss(.48, .57, a)); rear(u, up * .72, -.45); p.fL.rotation.x = p.fR.rotation.x = -up * .9; p.t1.rotation.x = -1.9 * up - .2; p.t2.rotation.x = -.9 * up; p.t3.rotation.x = -.8 * up; p.earL.rotation.y = -.9 * up; p.earR.rotation.y = .9 * up; u.body.position.z += .45 * ss(.45, .57, a) * (1 - ss(.75, 1, a)); },
    4(u, p, a) { const up = ss(0, .34, a) * (1 - ss(.42, .58, a)), f = ss(.4, .58, a) * (1 - ss(.75, 1, a)); rear(u, up * .62, -.4); p.fL.rotation.x = -1.2 * up; p.fR.rotation.x = -.7 * up; p.neck.rotation.x = .3 * up; u.body.position.z += .5 * f; const arm = -.4 - 2.3 * ss(.05, .35, a) + 2.1 * ss(.46, .64, a); aim(p, arm, -.6 * up + 2.1 * f, -.35 * f); p.torso.rotation.y = .7 * up - .8 * f; },
    5(u, p, a) { const bk = ss(0, .3, a) * (1 - ss(.36, .5, a)), f = ss(.36, .5, a) * (1 - ss(.7, 1, a)); u.body.position.z = -.5 * bk + .85 * f; p.neck.rotation.x = .5 * bk - .75 * ss(.44, .55, a) * (1 - ss(.7, 1, a)); ['fL', 'bR'].forEach(n => p[n].rotation.x = Math.sin(a * 50) * .6 * (bk + f)); ['fR', 'bL'].forEach(n => p[n].rotation.x = -Math.sin(a * 50) * .6 * (bk + f)); aim(p, -1.5 * f - .5, 1.5 * f); p.whL.rotation.x = p.whR.rotation.x = u.phase + (f - bk) * 3; },
    6(u, p, a) { const lit = ss(.05, .3, a) * (1 - ss(.42, .6, a)), rc = ss(.4, .44, a) * (1 - ss(.5, .85, a)); p.gun.rotation.x = -.42 * ss(0, .25, a) * (1 - ss(.8, 1, a)); for (const n of ['gun', 'car', 'whL', 'whR']) p[n].position.z -= rc * .3; p.gun.position.y += rc * .1; aim(p, -1.25 * lit - .4, 1.2 * lit); p.torso.rotation.x = .3 * lit - .35 * rc; p.armL.rotation.set(-2.4 * lit, 0, .4 * lit); p.head.rotation.x = .2 * lit; },
    7(u, p, a) { const b = ss(0, .32, a) * (1 - ss(.4, .5, a)), f = ss(.4, .5, a) * (1 - ss(.68, 1, a)); aim(p, -.5 + .4 * b - 1.05 * f, 1.55 * Math.max(ss(0, .2, a) * (1 - ss(.8, 1, a)), 0)); p.torso.rotation.y = -.6 * b + .55 * f; p.torso.rotation.x = .3 * f; p.legL.rotation.x = -.7 * f; p.legR.rotation.x = .6 * f; u.body.position.z = -.15 * b + .5 * f; u.body.position.y = -.04 * f; }
  };

  return { make, pose, merge, S, SIDE, HIT, material, stone, ROCK };
})();

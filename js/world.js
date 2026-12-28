'use strict';
/* Lighting/weather presets, dune terrain, roads, trenches, buildings and other scenery. */
const ENVS = {
  night: { sun: [205, 42], sunCol: [.17, .22, .34], ambT: [.1, .14, .24], ambB: [.05, .06, .09], top: [.012, .02, .055], hor: [.075, .1, .175], glow: [.05, .07, .12], skyK: 3.2, fog: .00036, stars: 1, cloud: .25, shade: .4, sand: [.66, .56, .42], dark: true },
  dusk: { sun: [262, 13], sunCol: [1.12, .7, .4], ambT: [.42, .38, .5], ambB: [.32, .22, .19], top: [.16, .18, .36], hor: [.86, .47, .3], glow: [.6, .3, .06], skyK: 3.6, fog: .00036, cloud: .8, shade: .42, sand: [.85, .7, .53] },
  dawn: { sun: [98, 10], sunCol: [1.0, .68, .46], ambT: [.36, .4, .54], ambB: [.26, .21, .2], top: [.27, .42, .66], hor: [.93, .68, .55], glow: [.45, .28, .12], skyK: 4.2, fog: .00034, cloud: .7, shade: .4, sand: [.84, .68, .48] },
  day: { sun: [150, 44], sunCol: [.72, .67, .56], ambT: [.38, .43, .52], ambB: [.3, .25, .19], top: [.2, .42, .74], hor: [.86, .82, .72], glow: [.16, .13, .06], skyK: 5, fog: .00034, cloud: .55, shade: .46, sand: [.88, .72, .5] },
  oil: { sun: [235, 22], sunCol: [.98, .64, .36], ambT: [.3, .28, .29], ambB: [.24, .18, .13], top: [.085, .075, .08], hor: [.56, .37, .235], glow: [.55, .26, .05], skyK: 3.4, fog: .00052, cloud: .95, shade: .42, sand: [.72, .56, .38] },
  storm: { sun: [190, 38], sunCol: [.6, .42, .24], ambT: [.46, .36, .25], ambB: [.32, .23, .14], top: [.52, .37, .21], hor: [.72, .52, .31], glow: [.25, .17, .07], skyK: 2.2, fog: .0016, cloud: .4, shade: .25, sand: [.82, .67, .47], dust: 1 }
};

const World = {
  N: 300, CELL: 26, LIMIT: 2500,
  group: null, solids: [], roads: [], wells: [],

  init() {
    this.mat = Gfx.make(/* glsl */`
      attribute vec3 aSand; varying vec3 vN,vW,vC;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; vC=aSand; gl_Position=projectionMatrix*viewMatrix*w; }`, /* glsl */`
      varying vec3 vN,vW,vC; uniform sampler2D uNoise;
      void main(){
        float dist=distance(vW,cameraPosition);
        vec3 a=texture2D(uNoise,vW.xz*.0042).rgb, b=texture2D(uNoise,vW.xz*.03).rgb;
        float near=exp(-dist*.0045);
        float rip=sin(vW.x*.92+vW.z*.38+a.r*7.+b.r*2.6)*.5+.5;
        vec3 n=normalize(vN+vec3((b.r-.5)*.5+(rip-.5)*.16*near,0.,(b.g-.5)*.5+(rip-.5)*.07*near)*(.16+.84*near));
        if(uThermal>.5){ gl_FragColor=therm(.21+(a.r-.5)*.16+(b.g-.5)*.12*near+dot(vN,uSunDir)*.05,vW); return; }
        vec3 col=vC*(.86+a.r*.2+(b.r-.5)*.16)*(1.-.07*rip*near);
        col=mix(col,col*vec3(1.06,.96,.84),a.g);
        float nl=max(dot(n,uSunDir),0.);
        float cs=1.-uCloud*.3*smoothstep(.45,.75,texture2D(uNoise,vW.xz*.00035+uTime*.0012).r);
        vec3 c=col*(mix(uAmbB,uAmbT,n.y*.5+.5)+uSunCol*nl*cs+flashes(vW,n));
        gl_FragColor=vec4(fogged(c,vW),1.);
      }`);
    /* Ribbon surfaces (roads, trenches, revetment tracks). */
    this.ribbonMat = Gfx.make(/* glsl */`
      attribute vec3 aSand; attribute vec2 aUV; varying vec3 vW,vC; varying vec2 vU;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vC=aSand; vU=aUV; gl_Position=projectionMatrix*viewMatrix*w; }`, /* glsl */`
      varying vec3 vW,vC; varying vec2 vU; uniform sampler2D uNoise;
      void main(){
        float n=texture2D(uNoise,vW.xz*.05).r, e=abs(vU.x-.5)*2.;
        float a=smoothstep(1.,.8,e+(n-.5)*.28);
        if(uThermal>.5){ gl_FragColor=vec4(therm(.3+n*.05,vW).rgb,a*.8); return; }
        vec3 c=vC*(.8+n*.4);
        if(vC.b>.2&&vC.r<.4) c=mix(c,vec3(.72,.66,.5),step(e,.045)*step(.5,fract(vU.y*.06))*.8);
        c*=mix(uAmbB,uAmbT,.95)+uSunCol*max(uSunDir.y,.12)+flashes(vW,vec3(0.,1.,0.));
        gl_FragColor=vec4(fogged(c,vW),a);
      }`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.propMat = Gfx.lit(.55);
    this.seaMat = Gfx.make(`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, /* glsl */`
      varying vec3 vW; uniform sampler2D uNoise;
      void main(){
        float d=distance(vW,cameraPosition); if(uThermal>.5){ gl_FragColor=therm(.1,vW); return; }
        vec2 a=texture2D(uNoise,vW.xz*.011+uTime*.012).rg,b=texture2D(uNoise,vW.zx*.031-uTime*.02).rg; float k=.5/(1.+d*.004);
        vec3 n=normalize(vec3((a.r+b.r-1.)*k,1.,(a.g+b.g-1.)*k)),v=normalize(cameraPosition-vW),r=reflect(-v,n); r.y=abs(r.y);
        float f=.06+.94*pow(1.-max(dot(n,v),0.),4.); vec3 c=mix(vec3(.04,.17,.2)*(uAmbT*1.6+uSunCol*.5),skyCol(r),f); c+=uSunCol*pow(max(dot(r,uSunDir),0.),90.)*1.2;
        gl_FragColor=vec4(fogged(c,vW),1.);
      }`);
  },

  /* def: { env, seed, amp, mesa, pads:[[x,z,r]], roads:[[[x,z],...]] } */
  build(def) {
    if (this.group) { this.group.traverse(o => o.geometry && o.geometry.dispose()); Gfx.scene.remove(this.group); }
    this.group = new THREE.Group(); Gfx.scene.add(this.group);
    this.env = ENVS[def.env]; Gfx.setEnv(this.env);
    this.solids = []; this.wells = []; this.statics = new Geo();
    this.roads = def.roads || [];
    const N = this.N, C = this.CELL, half = N * C / 2, W = N + 1;
    this.half = half; const nz = new Noise(def.seed), amp = def.amp === undefined ? 1 : def.amp, mesa = def.mesa || 0;
    const base = (x, z) => 8 + nz.fbm(x / 1150 + 40, z / 1150 + 40, 3) * 46 * amp;
    const raw = (x, z) => {
      const wx = x + nz.at(x / 340 + 9, z / 340) * 170, wz = z + nz.at(x / 300, z / 300 + 31) * 120;
      let r = 1 - Math.abs(nz.at(wx / 235 + 70, wz / 420 + 70) * 2 - 1); r = r * r * r;
      let r2 = 1 - Math.abs(nz.at(wx / 120 + 11, wz / 190 + 5) * 2 - 1); r2 *= r2;
      let h = base(x, z) + r * 26 * amp + r2 * 7 * amp;
      const far = smooth(2300, 3700, hyp(x, z));
      h += far * nz.fbm(x / 700 + 3, z / 700 + 8, 3) * 90;
      const m = nz.at(x / 430 + 100, z / 430 + 55) + far * .12; let rock = 0;
      if (mesa) { rock = smooth(.76, .84, m) * mesa; h += rock * (44 + nz.at(x / 90, z / 90) * 10); }
      return [h, rock];
    };
    const pads = (def.pads || []).map(p => ({ x: p[0], z: p[1], r: p[2], h: base(p[0], p[1]) }));
    const H = this.H = new Float32Array(W * W), rockA = new Float32Array(W * W);
    const segs = []; for (const rd of this.roads) for (let i = 1; i < rd.length; i++) segs.push([rd[i - 1], rd[i]]);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = i * C - half, z = j * C - half; let [h, rk] = raw(x, z);
      for (const s of segs) {
        const [a, b] = s, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
        const d = hyp(x - a[0] - dx * t, z - a[1] - dz * t);
        if (d < 130) { const w = smooth(130, 34, d); h = lerp(h, base(a[0] + dx * t, a[1] + dz * t), w); rk *= 1 - w; }
      }
      for (const p of pads) { const d = hyp(x - p.x, z - p.z); if (d < p.r * 1.8) { const w = smooth(p.r * 1.8, p.r * .85, d); h = lerp(h, p.h, w); rk *= 1 - w; } }
      if (def.coast !== undefined) h = lerp(h, -9, smooth(def.coast, def.coast + 260, x + Math.sin(z / 260) * 60));
      H[j * W + i] = h; rockA[j * W + i] = rk;
    }
    /* Chunked mesh so off-screen dunes are culled. */
    const CH = 25, sand = this.env.sand, rockC = [.52, .4, .3];
    const hAt = (i, j) => H[clamp(j, 0, N) * W + clamp(i, 0, N)];
    const idx = new Uint16Array(CH * CH * 6); let q = 0;
    for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const a = j * (CH + 1) + i, b = a + 1, c = a + CH + 1, d = c + 1; idx.set([a, c, b, b, c, d], q); q += 6; }
    const ib = new THREE.BufferAttribute(idx, 1);
    for (let cj = 0; cj < N / CH; cj++) for (let ci = 0; ci < N / CH; ci++) {
      const n = (CH + 1) * (CH + 1), P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), S = new Float32Array(n * 3); let k = 0;
      for (let j = 0; j <= CH; j++) for (let i = 0; i <= CH; i++, k += 3) {
        const I = ci * CH + i, J = cj * CH + j, h = hAt(I, J), x = I * C - half, z = J * C - half;
        P[k] = x; P[k + 1] = h; P[k + 2] = z;
        const nx = hAt(I - 1, J) - hAt(I + 1, J), nzz = hAt(I, J - 1) - hAt(I, J + 1), l = hyp(nx, 2 * C, nzz);
        Nn[k] = nx / l; Nn[k + 1] = 2 * C / l; Nn[k + 2] = nzz / l;
        const slope = 1 - Nn[k + 1], rk = clamp(rockA[J * W + I] * 1.4 * smooth(.02, .16, slope) + smooth(.12, .3, slope), 0, 1), v = .9 + nz.at(x / 90, z / 90) * .2;
        for (let e = 0; e < 3; e++) S[k + e] = lerp(sand[e], rockC[e] * (sand[e] / .8), rk) * v;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('aSand', new THREE.BufferAttribute(S, 3));
      g.setIndex(ib); g.computeBoundingSphere();
      this.group.add(new THREE.Mesh(g, this.mat));
    }
    this.sea = def.coast !== undefined ? 1 : -1e9;
    if (def.coast !== undefined) { const m = new THREE.Mesh(new THREE.PlaneGeometry(9000, 14000).rotateX(-Math.PI / 2), this.seaMat); m.position.set(def.coast + 4400, this.sea, 0); m.frustumCulled = false; this.group.add(m); }
    for (const rd of this.roads) this.ribbon(rd, 15, [.3, .285, .27]);
    this.scatter(def, nz);
  },

  /* Exact height of the rendered triangle under x,z. */
  h(x, z) {
    const C = this.CELL, N = this.N, W = N + 1, H = this.H;
    const u = clamp((x + this.half) / C, 0, N - .001), v = clamp((z + this.half) / C, 0, N - .001);
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i], d = H[(j + 1) * W + i + 1];
    return Math.max(this.sea, fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz));
  },
  normal(x, z, out = new V3()) {
    const e = 9; return out.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize();
  },
  /* Distance along a ray to the ground, or max if it never lands. */
  ray(o, d, max = 3000) {
    let t = 0, last = 0;
    while (t < max) {
      const y = o.y + d.y * t - this.h(o.x + d.x * t, o.z + d.z * t);
      if (y < 0) { let a = last, b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (o.y + d.y * m < this.h(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } return b; }
      last = t; t += clamp(y * .7, 4, 60);
    }
    return max;
  },
  /* True when no dune stands between a and b. */
  los(a, b) {
    const n = clamp(Math.ceil(hyp(b.x - a.x, b.z - a.z) / 45), 3, 26);
    for (let i = 1; i < n; i++) { const t = i / n; if (lerp(a.y, b.y, t) < this.h(lerp(a.x, b.x, t), lerp(a.z, b.z, t)) - .5) return false; }
    return true;
  },
  solidAt(x, y, z) {
    for (const s of this.solids) if (Math.abs(x - s.x) < s.w && Math.abs(z - s.z) < s.d && y < s.y) return s;
    return null;
  },
  roof(x, z) { let y = this.h(x, z); for (const s of this.solids) if (Math.abs(x - s.x) < s.w + 8 && Math.abs(z - s.z) < s.d + 8) y = Math.max(y, s.y); return y; },

  /* Flat strip draped over the terrain through a list of points. */
  ribbon(pts, width, col, lift = .35) {
    const c = pts.length > 2 ? new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], 0, p[1])), false, 'centripetal') : new THREE.LineCurve3(new V3(pts[0][0], 0, pts[0][1]), new V3(pts[1][0], 0, pts[1][1]));
    const len = c.getLength(), n = Math.max(2, Math.ceil(len / 11)), P = [], S = [], U = [], I = [], M = 4;
    for (let i = 0; i <= n; i++) {
      const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), sx = -t.z, sz = t.x;
      for (let k = 0; k <= M; k++) {
        const o = (k / M - .5) * width, x = p.x + sx * o, z = p.z + sz * o;
        P.push(x, this.h(x, z) + lift, z); S.push(...col); U.push(k / M, i / n * len);
        if (i < n && k < M) { const a = i * (M + 1) + k, b = a + 1, d = a + M + 1, e = d + 1; I.push(a, b, d, b, e, d); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSand', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.ribbonMat); m.material.side = THREE.DoubleSide; m.renderOrder = 1; this.group.add(m); return c;
  },

  sandCol(k = 1) { return this.env.sand.map(v => v * k); },

  /* U-shaped sand berm that shelters a parked vehicle; opening faces yaw. */
  berm(x, z, r, yaw, arc = 4.4, hgt = 3.4) {
    const G = this.statics, n = 14, prof = [[-4.6, -1.5], [-1.2, hgt], [1, hgt], [4.4, -1.5]], rows = [];
    for (let i = 0; i <= n; i++) {
      const a = yaw + Math.PI - arc / 2 + arc * i / n, e = Math.min(1, Math.min(i, n - i) / 2 + .15);
      rows.push(prof.map(p => { const R = r + p[0], px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R; return [px, this.h(px, pz) + (p[1] < 0 ? p[1] : p[1] * e * (.9 + (i * 7 % 5) * .05)), pz]; }));
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) G.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k], this.sandCol(.96 + (i % 3) * .03), .42);
  },
  trench(pts) {
    this.ribbon(pts, 13, this.sandCol(.72), .3); this.ribbon(pts, 5, [.13, .1, .075], .42);
    const G = this.statics;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = hyp(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
      for (let d = 4; d < L; d += 8) for (const s of [-1, 1]) {
        const x = ax + (bx - ax) * d / L + Math.cos(yaw) * 5 * s, z = az + (bz - az) * d / L - Math.sin(yaw) * 5 * s;
        G.box(x, this.h(x, z) + .5, z, 2.6, 2.2, 8.6, this.sandCol(.95 + rand(.08)), { tw: .35, td: .94, ry: yaw, heat: .4 });
      }
    }
  },
  /* Flat-roofed mud-brick building. */
  house(x, z, w, d, h, tint = 1) {
    const G = this.statics, y = this.h(x, z), c = [.76 * tint, .66 * tint, .52 * tint], dk = [.16, .13, .12];
    G.box(x, y + h / 2 - 1, z, w, h + 2, d, c, { heat: .46 });
    G.box(x, y + h + .45, z, w + .8, .9, d + .8, c.map(v => v * .93), { heat: .5 });
    G.box(x, y + h + .95, z, w - 1.2, .12, d - 1.2, c.map(v => v * .74), { heat: .56 });
    for (let fl = 0; fl < Math.max(1, Math.round(h / 5)); fl++) {
      const yy = y + 2.6 + fl * 4.6;
      for (let k = -w / 2 + 2.4; k < w / 2 - 1.4; k += 4) for (const s of [-1, 1]) G.box(x + k, yy, z + s * d / 2, 1.5, 1.9, .3, dk, { heat: .52 });
      for (let k = -d / 2 + 2.4; k < d / 2 - 1.4; k += 4) for (const s of [-1, 1]) G.box(x + s * w / 2, yy, z + k, .3, 1.9, 1.5, dk, { heat: .52 });
    }
    if (h > 5) G.cyl(x + w * .25, y + h + 2, z - d * .2, 1.1, 2.2, 'y', 0x8d8a80, { heat: .5 });
    this.solids.push({ x, z, w: w / 2, d: d / 2, y: y + h });
  },
  tent(x, z, yaw, col = 0x8b7f5e) {
    this.statics.box(x, this.h(x, z) + 1.9, z, 8, 3.8, 12, col, { tw: .08, td: .98, ry: yaw, heat: .5 });
  },
  net(x, z, r, y = 6.2) {
    const G = this.statics, g = this.h(x, z), c = [.5, .45, .29], n = 7;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, b = (i + 1) / n * TAU, p = (t, R, yy) => [x + Math.sin(t) * R, g + yy, z + Math.cos(t) * R], k = .85 + (i % 3) * .1;
      G.tri(p(a, r, .8), p(b, r, .8), [x, g + y, z], c.map(v => v * k), .44);
      G.cyl(x + Math.sin(a) * r * .55, g + 2, z + Math.cos(a) * r * .55, .12, 4.6, 'y', 0x4a4235, { seg: 4 });
    }
  },
  well(x, z, size = 1) {
    const y = this.h(x, z), G = this.statics;
    G.cyl(x, y + 1.4, z, 1.5, 3, 'y', 0x2b2723, { heat: 1 }); G.box(x, y + .4, z, 7, 1.2, 7, 0x201c19, { heat: .8, tw: .8, td: .8 });
    this.wells.push({ x, y: y + 3, z, size });
    this.ribbon([[x - 24 * size, z - 5], [x + 26 * size, z + 6]], 44 * size, [.05, .04, .035], .3);
  },
  pump(x, z, yaw) {
    const G = this.statics, y = this.h(x, z), s = Math.sin(yaw), c = Math.cos(yaw);
    G.box(x, y + 4, z, 1.4, 8, 1.6, 0x5a5148, { tw: .3, td: .3, ry: yaw }); G.box(x, y + 8.4, z, .8, 1, 13, 0x7a3b2a, { ry: yaw, rx: .18 });
    G.box(x + s * 6.4, y + 9 - 2.6, z + c * 6.4, .9, 3, 1.6, 0x7a3b2a, { ry: yaw }); G.box(x - s * 5, y + 1.6, z - c * 5, 2.2, 3.2, 3.4, 0x4f4a44, { ry: yaw });
  },

  scatter(def, nz) {
    const rnd = seeded(def.seed + 5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3();
    const inst = (geo, n, f) => {
      const im = new THREE.InstancedMesh(geo, this.propMat, n); let k = 0;
      for (let t = 0; t < n * 6 && k < n; t++) { const r = f(); if (!r) continue; p.set(r[0], this.h(r[0], r[1]) + (r[4] || 0), r[1]); e.set(r[5] || 0, r[2], r[6] || 0); q.setFromEuler(e); s.setScalar(r[3]); if (r[7]) s.y *= r[7]; m.compose(p, q, s); im.setMatrixAt(k++, m); }
      im.count = k; im.frustumCulled = false; this.group.add(im); return im;
    };
    const clear = (x, z) => !(def.pads || []).some(a => hyp(a[0] - x, a[1] - z) < a[2] * .9) && !this.roads.some(rd => rd.some((a, i) => { if (!i) return false; const b = rd[i - 1], dx = a[0] - b[0], dz = a[1] - b[1], t = clamp(((x - b[0]) * dx + (z - b[1]) * dz) / (dx * dx + dz * dz), 0, 1); return hyp(x - b[0] - dx * t, z - b[1] - dz * t) < 22; }));
    const rk = new Geo().box(0, .6, 0, 2.4, 1.8, 2, [.55, .43, .32], { tw: .55, td: .6, tx: .2 }).box(1.3, .2, .7, 1.2, 1, 1.1, [.5, .39, .3], { tw: .6, td: .6, ry: .6 }).build();
    inst(rk, 420, () => { const x = (rnd() - .5) * 5600, z = (rnd() - .5) * 5600; return clear(x, z) && nz.at(x / 260 + 5, z / 260) > .5 ? [x, z, rnd() * 6, .5 + rnd() * rnd() * 3.4, -.2] : null; });
    const sh = new Geo(), g1 = [.36, .36, .2], g2 = [.44, .42, .24];
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; sh.tri([Math.sin(a) * .15, 0, Math.cos(a) * .15], [Math.sin(a + .5) * 1.1, .75, Math.cos(a + .5) * 1.1], [Math.sin(a - .1) * .7, 1.1, Math.cos(a - .1) * .7], i % 2 ? g1 : g2, .4); sh.tri([Math.sin(a - .1) * .7, 1.1, Math.cos(a - .1) * .7], [Math.sin(a + .5) * 1.1, .75, Math.cos(a + .5) * 1.1], [Math.sin(a) * .15, 0, Math.cos(a) * .15], i % 2 ? g1 : g2, .4); }
    inst(sh.build(), 700, () => { const x = (rnd() - .5) * 5200, z = (rnd() - .5) * 5200; return clear(x, z) && nz.at(x / 180 + 50, z / 180) > .48 ? [x, z, rnd() * 6, .8 + rnd() * 1.5] : null; });
    /* Power poles give speed and scale beside every road. */
    const pole = new Geo().cyl(0, 5.5, 0, .22, 13, 'y', 0x5b4a3a, { seg: 5, r2: .15 }).box(0, 11.2, 0, 4.4, .24, .24, 0x5b4a3a).box(0, 10, 0, 3, .2, .2, 0x5b4a3a).build();
    const pts = [];
    for (const rd of this.roads) {
      const c = rd.length > 2 ? new THREE.CatmullRomCurve3(rd.map(a => new V3(a[0], 0, a[1])), false, 'centripetal') : new THREE.LineCurve3(new V3(rd[0][0], 0, rd[0][1]), new V3(rd[1][0], 0, rd[1][1]));
      const n = Math.floor(c.getLength() / 75); for (let i = 0; i <= n; i++) { const a = c.getPointAt(i / n), t = c.getTangentAt(i / n); pts.push([a.x - t.z * 17, a.z + t.x * 17, Math.atan2(t.x, t.z)]); }
    }
    if (pts.length) { let i = 0; inst(pole, pts.length, () => i < pts.length ? [pts[i][0], pts[i][1], pts[i++][2], 1] : null); }
  },
  palms(list) {
    const g = new Geo(), leaf = [.3, .4, .17], lf2 = [.24, .33, .14];
    for (let i = 0; i < 5; i++) g.cyl(Math.sin(i * .32) * .5, i * 1.8 + .8, 0, .38 - i * .03, 2, 'y', i % 2 ? 0x6b5338 : 0x5d4830, { seg: 6 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, x = v => Math.sin(a) * v + .48, z = v => Math.cos(a) * v, w = 1.0, sx = Math.cos(a) * w, sz = -Math.sin(a) * w, y = 9.3 + (i % 2) * .4, A = [x(.2), y, z(.2)], B = [x(2.4) + sx, y + .7, z(2.4) + sz], B2 = [x(2.4) - sx, y + .7, z(2.4) - sz], C = [x(5), y - 1.9, z(5)]; for (const [p, q, r] of [[A, B, B2], [B2, B, A], [B, C, B2], [B2, C, B]]) g.tri(p, q, r, i % 2 ? leaf : lf2, .4); }
    const im = new THREE.InstancedMesh(g.build(), this.propMat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach((p, i) => { q.setFromAxisAngle(new V3(0, 1, 0), p[0]); m.compose(new V3(p[0], this.h(p[0], p[1]) - .2, p[1]), q, new V3().setScalar(.9 + (i * 37 % 10) * .04)); im.setMatrixAt(i, m); });
    im.frustumCulled = false; this.group.add(im);
  },
  /* Call after a mission has placed its scenery. */
  finish() {
    if (this.statics.p.length) { const m = new THREE.Mesh(this.statics.build(), this.propMat); m.frustumCulled = false; this.group.add(m); this.statics = new Geo(); }
  },
  finishLate() { this.finish(); }
};

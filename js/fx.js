'use strict';
/* Particles, tracers, smoke plumes, debris, scorch marks, flash lights and camera shake. */
const FX = {
  MAX: 1000, STREAKS: 260, PLUMES: 1100,
  init() {
    const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    const attr = (g, n, size, count) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    const premul = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

    /* CPU particles */
    const N = this.MAX, g = quad(); this.pg = g;
    this.a0 = attr(g, 'a0', 4, N); this.a1 = attr(g, 'a1', 4, N); this.a2 = attr(g, 'a2', 4, N);
    const pm = Gfx.make(/* glsl */`
      attribute vec4 a0,a1,a2; varying vec2 vU,vQ; varying vec4 vC; varying vec3 vW; varying vec2 vA;
      void main(){
        float c=cos(a2.x),s=sin(a2.x); vec2 q=position.xy; vQ=q; vec2 r=vec2(c*q.x-s*q.y,s*q.x+c*q.y);
        vec4 v=viewMatrix*vec4(a0.xyz,1.); float nr=smoothstep(2.,14.,-v.z); v.xy+=r*a0.w; vQ=r;
        vU=(vec2(mod(a2.y,4.),1.-floor(a2.y*.25))+q*.48+.5)*vec2(.25,.5);
        vC=vec4(a1.rgb,a1.a*nr); vA=a2.zw; vW=a0.xyz; gl_Position=projectionMatrix*v;
      }`, /* glsl */`
      varying vec2 vU,vQ; varying vec4 vC; varying vec3 vW; varying vec2 vA; uniform sampler2D uAtlas; uniform vec2 uSunScr;
      void main(){
        float a=texture2D(uAtlas,vU).a*vC.a; if(a<.004) discard; float ad=vA.x;
        if(uThermal>.5){ float h=vA.y; a*=mix(.35,1.,h); gl_FragColor=vec4(vec3(.84,1.,.9)*h*a,a*(1.-ad*.6)); return; }
        vec3 c=vC.rgb; float l=mix(.72,1.18,clamp(dot(vQ,uSunScr)*.5+.5,0.,1.));
        vec3 li=(uAmbT+uAmbB)*.55+uSunCol*l*.72+flashes(vW,vec3(0.,1.,0.))*.6;
        c=mix(c*li,c,ad); c=mix(c,fogged(c,vW),1.-ad*.7);
        gl_FragColor=vec4(c*a,a*(1.-ad));
      }`, premul);
    const pMesh = this.pMesh = new THREE.Mesh(g, pm); pMesh.frustumCulled = false; pMesh.renderOrder = 20; Gfx.scene.add(pMesh);
    this.P = Array.from({ length: N }, () => ({ on: false })); this.pi = 0; this.live = [];

    /* Tracers and rocket motors: camera-facing stretched quads. */
    const sg = quad(); this.sg = sg; this.s0 = attr(sg, 's0', 3, this.STREAKS); this.s1 = attr(sg, 's1', 3, this.STREAKS); this.s2 = attr(sg, 's2', 4, this.STREAKS); this.sn = 0;
    const sm = Gfx.make(/* glsl */`
      attribute vec3 s0,s1; attribute vec4 s2; varying vec4 vC; varying vec2 vQ;
      void main(){ vec3 d=s1-s0; vec3 p=mix(s0,s1,position.y*.5+.5); vec3 e=cameraPosition-p; float l=length(e);
        vec3 s=normalize(cross(d,e)+vec3(1e-5)); float w=max(s2.w,l*.0016); vC=vec4(s2.rgb,min(1.,s2.w/w+.35)); vQ=position.xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(p+s*position.x*w,1.); }`, /* glsl */`
      varying vec4 vC; varying vec2 vQ;
      void main(){ float e=1.-abs(vQ.x); float a=e*e*smoothstep(-1.,.3,vQ.y)*vC.a; vec3 c=mix(vC.rgb,vec3(1.),e*e*e*.7);
        if(uThermal>.5) c=vec3(.9,1.,.95); gl_FragColor=vec4(c*a,a*.1); }`, premul);
    const sMesh = new THREE.Mesh(sg, sm); sMesh.frustumCulled = false; sMesh.renderOrder = 22; Gfx.scene.add(sMesh);

    /* Long-lived smoke columns: every quad loops on the GPU, so burning wells cost no CPU. */
    const lg = quad(); this.lg = lg; this.l0 = attr(lg, 'l0', 4, this.PLUMES); this.l1 = attr(lg, 'l1', 4, this.PLUMES); this.l2 = attr(lg, 'l2', 4, this.PLUMES);
    const lm = Gfx.make(/* glsl */`
      attribute vec4 l0,l1,l2; varying vec2 vU,vQ; varying float vA,vT,vF; varying vec3 vW;
      /* l0 base+seed, l1 start,end,height,size, l2 windiness,fire?,tile,period */
      void main(){
        float t=uTime/l2.w+l0.w, age=fract(t), k=floor(t); float r=fract(sin(k*12.9+l0.w*78.2)*43758.5);
        float fire=l2.y; vec3 p=l0.xyz; float sz=mix(l1.w*.35,l1.w,pow(age,.7));
        p.y+=age*l1.z; p.xz+=uWind.xz*l2.x*pow(age,1.5); p.xz+=(vec2(r,fract(r*7.3))-.5)*sz*(.5+age*.9);
        float life=smoothstep(l1.x,l1.x+1.5,uTime)*(1.-smoothstep(l1.y-8.,l1.y,uTime));
        vA=life*smoothstep(0.,.07,age)*(1.-smoothstep(.55,1.,age)); vT=age; vF=fire;
        float ro=r*6.28+age*(r-.5)*3.; vec2 q=position.xy; vec2 s=vec2(cos(ro)*q.x-sin(ro)*q.y,sin(ro)*q.x+cos(ro)*q.y); vQ=s;
        vec4 v=viewMatrix*vec4(p,1.); vA*=smoothstep(sz*.4,sz*2.2+8.,-v.z); v.xy+=s*sz; vW=p;
        vU=(vec2(mod(l2.z,4.),1.-floor(l2.z*.25))+q*.48+.5)*vec2(.25,.5);
        gl_Position=life<.001?vec4(2.,2.,2.,1.):projectionMatrix*v;
      }`, /* glsl */`
      varying vec2 vU,vQ; varying float vA,vT,vF; varying vec3 vW; uniform sampler2D uAtlas; uniform vec2 uSunScr;
      void main(){
        float a=texture2D(uAtlas,vU).a*vA;
        if(a<.004) discard;
        if(vF>.5){ vec3 c=mix(vec3(1.,.82,.42),vec3(1.,.3,.05),vT); if(uThermal>.5)c=vec3(.95,1.,.97); a*=.85; gl_FragColor=vec4(c*a,a*.25); return; }
        if(uThermal>.5){ a*=.45*(1.-vT*.7); gl_FragColor=vec4(vec3(.3)*a,a); return; }
        float l=mix(.6,1.3,clamp(dot(vQ,uSunScr)*.5+.5,0.,1.));
        vec3 c=mix(vec3(.045,.04,.04),vec3(.16,.145,.14),vT)*((uAmbT+uAmbB)*1.1+uSunCol*l*.8)+vec3(.5,.2,.04)*(1.-smoothstep(0.,.16,vT))*.7;
        a=min(a*1.25,.92); c=fogged(c,vW); gl_FragColor=vec4(c*a,a);
      }`, premul);
    const lMesh = new THREE.Mesh(lg, lm); lMesh.frustumCulled = false; lMesh.renderOrder = 15; Gfx.scene.add(lMesh); this.ln = 0; this.li = 0;

    /* Scorch marks */
    const D = 70, dg = quad(); this.dg = dg; this.d0 = attr(dg, 'd0', 4, D); this.d1 = attr(dg, 'd1', 4, D); this.dn = 0; this.DN = D;
    const dm = Gfx.make(/* glsl */`
      attribute vec4 d0,d1; varying vec2 vQ; varying float vS; varying vec3 vW;
      void main(){ vec3 n=normalize(d1.xyz); vec3 u=normalize(cross(n,vec3(0.,.2,1.))),v=cross(n,u); vQ=position.xy; vS=d1.w; vec3 w=d0.xyz+(u*position.x+v*position.y)*d0.w+n*.3; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, /* glsl */`
      varying vec2 vQ; varying float vS; varying vec3 vW; uniform sampler2D uNoise;
      void main(){ float r=length(vQ); float an=atan(vQ.y,vQ.x); float n=texture2D(uNoise,vec2(an*.5+vS,r*.15+vS)).g; float a=smoothstep(1.,.25,r+(n-.5)*.8)*.72;
        if(uThermal>.5){gl_FragColor=vec4(vec3(.5)*a,a*.8);return;} vec3 c=fogged(vec3(.055,.045,.04)*(uAmbT+uSunCol),vW); gl_FragColor=vec4(c*a,a); }`,
      Object.assign({}, premul, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const dMesh = new THREE.Mesh(dg, dm); dMesh.frustumCulled = false; dMesh.renderOrder = 2; Gfx.scene.add(dMesh);

    /* Debris chunks */
    this.chunks = []; const cg = new Geo().box(0, 0, 0, 1, .5, .8, [.16, .14, .12], { tw: .6, td: .7, heat: .9 }).build();
    this.cm = new THREE.InstancedMesh(cg, Gfx.lit(), 60); this.cm.frustumCulled = false; this.cm.count = 0; Gfx.scene.add(this.cm);
    this.flash = Array.from({ length: NFLASH }, () => ({ t: 0, d: 1, c: [0, 0, 0] })); this.fi = 0; this.shake = 0; this.toss = [];
  },
  reset() {
    this.live.forEach(p => p.on = false); this.live = []; this.ln = this.li = this.dn = 0; this.dg.instanceCount = 0; this.lg.instanceCount = 0;
    this.chunks = []; this.shake = 0; this.toss.forEach(t => Gfx.scene.remove(t.m)); this.toss = []; this.flash.forEach(f => f.t = 0);
  },

  /* o: life, s0,s1 sizes, c0,c1 colours, a alpha, add, add1, tile, drag, grav, heat, spin */
  part(x, y, z, vx, vy, vz, o) {
    let p = null; for (let i = 0; i < 40; i++) { this.pi = (this.pi + 1) % this.MAX; if (!this.P[this.pi].on) { p = this.P[this.pi]; break; } }
    if (!p) return; p.on = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.o = o; p.L = o.life * rand(.8, 1.2); p.r = rand(TAU); p.sp = rand(-1, 1) * (o.spin === undefined ? .6 : o.spin); p.k = rand(.8, 1.2); this.live.push(p);
  },
  streak(a, b, c, w) {
    if (this.sn >= this.STREAKS) return; const i = this.sn++;
    this.s0.setXYZ(i, a.x, a.y, a.z); this.s1.setXYZ(i, b.x, b.y, b.z); this.s2.setXYZW(i, c[0], c[1], c[2], w);
  },
  light(x, y, z, r, c, d) {
    const i = this.fi = (this.fi + 1) % NFLASH, f = this.flash[i]; f.t = f.d = d; f.c = c; UNI.uFlashP.value[i].set(x, y, z, r);
  },
  decal(x, z, r) {
    const i = this.dn % this.DN; this.dn++; const n = World.normal(x, z); this.d0.setXYZW(i, x, World.h(x, z), z, r); this.d1.setXYZW(i, n.x, n.y, n.z, Math.random());
    this.d0.needsUpdate = this.d1.needsUpdate = true; this.dg.instanceCount = Math.min(this.dn, this.DN);
  },
  /* Adds a looping column. fire>0 adds flame quads at its foot. */
  plume(x, y, z, o) {
    const n = o.n || 12, now = UNI.uTime.value, put = (h, s, w, fire, tile, per) => {
      const i = this.li; this.li = (this.li + 1) % this.PLUMES; this.ln = Math.max(this.ln, i + 1);
      this.l0.setXYZW(i, x, y, z, Math.random()); this.l1.setXYZW(i, now - (o.old ? 9 : 0), now + (o.dur || 1e6), h, s); this.l2.setXYZW(i, w, fire, tile, per);
    };
    for (let i = 0; i < n; i++) put(o.h, o.s, o.w || 1, 0, i % 2, (o.per || 9) * rand(.9, 1.1));
    for (let i = 0; i < (o.fire || 0); i++) put(o.fh || o.h * .16, o.fs || o.s * .4, .05, 1, 2, rand(.7, 1.2) * (o.fper || 1));
    this.l0.needsUpdate = this.l1.needsUpdate = this.l2.needsUpdate = true; this.lg.instanceCount = this.ln;
  },

  dustKick(x, z, k = 1) {
    const y = World.h(x, z), s = World.env.sand;
    for (let i = 0; i < 2; i++) this.part(x + rand(-1, 1), y + .4, z + rand(-1, 1), rand(-2, 2), rand(3, 8) * k, rand(-2, 2), { life: .7, s0: .6 * k, s1: 3.4 * k, c0: s, c1: s, a: .7, tile: 6, drag: 2, grav: -3, heat: .3 });
  },
  sparks(x, y, z, n, sp = 14) {
    for (let i = 0; i < n; i++) this.part(x, y, z, rand(-sp, sp), rand(0, sp), rand(-sp, sp), { life: .35, s0: .34, s1: .08, c0: [1, .85, .5], c1: [1, .4, .1], a: 1, add: 1, tile: 7, drag: 1.5, grav: -16, heat: 1 });
  },
  /* The workhorse explosion. s: 1 = rocket, 2 = vehicle, 3+ = ammo or fuel. */
  boom(x, y, z, s = 1, o = {}) {
    const q = Main.lowFx ? .6 : 1, sand = World.env.sand, gy = World.h(x, z), air = y - gy > 9 * s;
    this.part(x, y + s, z, 0, 0, 0, { life: .13, s0: 5 * s, s1: 10 * s, c0: [1, .92, .7], c1: [1, .6, .25], a: 1, add: 1, tile: 3, heat: 1 });
    this.part(x, y + s, z, 0, 0, 0, { life: .5, s0: 9 * s, s1: 13 * s, c0: [1, .5, .18], c1: [.8, .2, .05], a: .55, add: 1, tile: 3, heat: .8 });
    for (let i = 0, n = (5 + s * 3) * q; i < n; i++) { const a = rand(TAU), e = rand(3, 9) * Math.sqrt(s); this.part(x + rand(-s, s), y + rand(0, s), z + rand(-s, s), Math.cos(a) * e, rand(3, 13) * Math.sqrt(s), Math.sin(a) * e, { life: .55 + s * .14, s0: 1.7 * s, s1: 4.6 * s, c0: [1, .8, .42], c1: [.75, .2, .04], a: 1, add: .75, add1: .1, tile: 2, drag: 2.6, grav: 4, heat: 1 }); }
    for (let i = 0, n = (4 + s * 2.4) * q; i < n; i++) { const a = rand(TAU), e = rand(1, 6) * Math.sqrt(s); this.part(x + rand(-s, s), y + rand(0, 2 * s), z + rand(-s, s), Math.cos(a) * e, rand(4, 11) * Math.sqrt(s), Math.sin(a) * e, { life: 1.7 + s * .5, s0: 2.2 * s, s1: 7.6 * s, c0: [.2, .16, .13], c1: [.36, .32, .29], a: .75, tile: i % 2, drag: 1.3, grav: 1.5, heat: .45 }); }
    if (!air) {
      for (let i = 0, n = (7 + s * 2) * q; i < n; i++) { const a = i / n * TAU + rand(.4), e = rand(11, 19) * Math.sqrt(s); this.part(x, gy + .6, z, Math.cos(a) * e, rand(1, 5), Math.sin(a) * e, { life: 1.1 + s * .25, s0: 1.4 * s, s1: 5.4 * s, c0: sand, c1: sand, a: .55, tile: 6, drag: 2.4, grav: -.4, heat: .32 }); }
      this.decal(x, z, 3.2 + s * 2.6);
    }
    this.sparks(x, y + 1, z, 5 * s * q, 12 + s * 7);
    for (let i = 0; i < s * 3 * q; i++) this.chunk(x, y + 1, z, s);
    this.light(x, y + 5 * s, z, 60 + 55 * s, [1.5, .8, .32], .3 + s * .13);
    const d = hyp(x - Player.p.x, y - Player.p.y, z - Player.p.z); this.kick(clamp(s * 26 / (d + 20), 0, 1.2) * .6);
    if (!o.quiet) Snd.boom(x, y, z, s);
  },
  chunk(x, y, z, s) {
    if (this.chunks.length >= 60) this.chunks.shift();
    this.chunks.push({ x, y, z, vx: rand(-13, 13) * Math.sqrt(s), vy: rand(9, 26), vz: rand(-13, 13) * Math.sqrt(s), r: rand(TAU), w: rand(-9, 9), s: rand(.35, 1.1) * (.6 + s * .3), t: 0 });
  },
  kick(a) { this.shake = Math.min(1.3, this.shake + a); },

  update(dt, cam) {
    const L = this.live, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; let w = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], o = p.o; p.t += dt; if (p.t >= p.L) { p.on = false; continue; }
      if (o.drag) { const k = Math.exp(-o.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; } if (o.grav) p.vy += o.grav * dt;
      if (o.wind) { p.vx += UNI.uWind.value.x * o.wind * dt; p.vz += UNI.uWind.value.z * o.wind * dt; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.sp * dt; p.d = (p.x - cx) ** 2 + (p.y - cy) ** 2 + (p.z - cz) ** 2; L[w++] = p;
    }
    L.length = w; L.sort((a, b) => b.d - a.d);
    const A = this.a0.array, B = this.a1.array, C = this.a2.array;
    for (let i = 0, k = 0; i < w; i++, k += 4) {
      const p = L[i], o = p.o, t = p.t / p.L, a = o.a * Math.min(1, t * 14 + .3) * (1 - t * t), ad = o.add || 0;
      A[k] = p.x; A[k + 1] = p.y; A[k + 2] = p.z; A[k + 3] = lerp(o.s0, o.s1, 1 - (1 - t) * (1 - t)) * p.k;
      B[k] = lerp(o.c0[0], o.c1[0], t); B[k + 1] = lerp(o.c0[1], o.c1[1], t); B[k + 2] = lerp(o.c0[2], o.c1[2], t); B[k + 3] = a;
      C[k] = p.r; C[k + 1] = o.tile || 0; C[k + 2] = o.add1 === undefined ? ad : lerp(ad, o.add1, t); C[k + 3] = (o.heat === undefined ? .4 : o.heat) * (1 - t * .6);
    }
    for (const a of [this.a0, this.a1, this.a2]) { a.clearUpdateRanges ? a.clearUpdateRanges() : 0; a.addUpdateRange && a.addUpdateRange(0, w * 4); a.needsUpdate = true; }
    this.pg.instanceCount = w;
    for (const a of [this.s0, this.s1, this.s2]) a.needsUpdate = true; this.sg.instanceCount = this.sn; this.sn = 0;

    const m = FX._m || (FX._m = new THREE.Matrix4()), q = FX._q || (FX._q = new THREE.Quaternion()), e = FX._e || (FX._e = new THREE.Euler()), v = FX._v || (FX._v = new V3()), s = FX._s || (FX._s = new V3()); let n = 0;
    this.chunks = this.chunks.filter(c => {
      c.t += dt; c.vy -= 24 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt; const g = World.h(c.x, c.z);
      if (c.y < g + .1) { c.y = g + .1; c.vy *= -.25; c.vx *= .4; c.vz *= .4; c.w *= .3; } if (c.t > 5) return false;
      if (c.t < 1.2 && Math.random() < dt * 14) this.part(c.x, c.y, c.z, 0, 1, 0, { life: .8, s0: .4, s1: 1.8, c0: [.25, .21, .18], c1: [.4, .36, .33], a: .45, tile: 0, heat: .5 });
      e.set(c.r, c.r * .7, c.r * 1.3); q.setFromEuler(e); m.compose(v.set(c.x, c.y, c.z), q, s.setScalar(c.s * (c.t > 4 ? 5 - c.t : 1))); this.cm.setMatrixAt(n++, m); return true;
    });
    this.cm.count = n; this.cm.instanceMatrix.needsUpdate = true;

    /* Turrets thrown off destroyed tanks. */
    for (const t of this.toss) {
      if (t.rest) continue; t.vy -= 20 * dt; t.m.position.x += t.vx * dt; t.m.position.y += t.vy * dt; t.m.position.z += t.vz * dt; t.m.rotation.x += t.w * dt; t.m.rotation.z += t.w * .6 * dt;
      if (Math.random() < dt * 30) this.part(t.m.position.x, t.m.position.y, t.m.position.z, 0, 1, 0, { life: 1.2, s0: 1, s1: 3.6, c0: [1, .5, .15], c1: [.2, .17, .15], a: .7, add: .6, add1: 0, tile: 0, heat: .9 });
      const g = World.h(t.m.position.x, t.m.position.z) + .5; if (t.vy < 0 && t.m.position.y < g) { t.m.position.y = g; t.rest = true; t.m.rotation.set(rand(-.25, .25) + Math.PI, rand(TAU), rand(-.25, .25)); this.dustKick(t.m.position.x, t.m.position.z, 2.4); }
    }
    for (let i = 0; i < NFLASH; i++) { const f = this.flash[i], U = UNI.uFlashC.value[i]; if (f.t > 0) { f.t = Math.max(0, f.t - dt); const k = f.t / f.d * (World.env.dark ? 1.3 : .8); U.set(f.c[0] * k, f.c[1] * k, f.c[2] * k); } else U.set(0, 0, 0); }
    this.shake = Math.max(0, this.shake - dt * 1.7);
  }
};

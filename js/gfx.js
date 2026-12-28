'use strict';
/* Renderer, shared shaders, sky, and the low-poly geometry builder.
   Every material shares one set of uniforms (UNI), so switching to the thermal
   sight or changing the weather is a single value change. */
THREE.ColorManagement.enabled = false;

const NFLASH = 4;
const UNI = {
  uTime: { value: 0 }, uThermal: { value: 0 },
  uSunDir: { value: new V3(0, 1, 0) }, uSunCol: { value: new V3() },
  uAmbT: { value: new V3() }, uAmbB: { value: new V3() },
  uTop: { value: new V3() }, uHor: { value: new V3() }, uGlow: { value: new V3() },
  uSkyK: { value: 4 }, uFogD: { value: .0004 }, uStars: { value: 0 }, uCloud: { value: 0 },
  uShade: { value: .4 }, uWind: { value: new V3(8, 0, 3) },
  uFlashP: { value: Array.from({ length: NFLASH }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uFlashC: { value: Array.from({ length: NFLASH }, () => new V3()) },
  uSunScr: { value: new THREE.Vector2(0, 1) },
  uNoise: { value: null }, uAtlas: { value: null }
};

const GLSL = /* glsl */`
precision highp float;
uniform float uTime,uThermal,uSkyK,uFogD,uStars,uCloud,uShade;
uniform vec3 uSunDir,uSunCol,uAmbT,uAmbB,uTop,uHor,uGlow,uWind;
uniform vec4 uFlashP[${NFLASH}]; uniform vec3 uFlashC[${NFLASH}];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 skyCol(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uTop,1.-exp(-h*uSkyK));
  float s=max(dot(d,uSunDir),0.);
  c+=uGlow*(pow(s,4.)*.22+pow(s,18.)*.3+pow(s,140.)*.35);
  return c;
}
float fogAmt(vec3 w,float k){float d=distance(w,cameraPosition)*uFogD*k;return 1.-exp(-pow(d,1.6));}
vec3 fogged(vec3 c,vec3 w){
  vec3 d=normalize(w-cameraPosition);
  return mix(c,skyCol(normalize(vec3(d.x,max(d.y,0.)*.6+.01,d.z))),fogAmt(w,1.));
}
vec3 flashes(vec3 w,vec3 n){
  vec3 s=vec3(0.);
  for(int i=0;i<${NFLASH};i++){vec3 v=uFlashP[i].xyz-w;float d=length(v);
    float a=max(0.,1.-d/uFlashP[i].w);s+=uFlashC[i]*a*a*(.35+.65*max(dot(n,v/max(d,.01)),0.));}
  return s;
}
`;
/* Thermal sight output: heat 0..1 to white-hot, with sensor grain. Fragment shaders only. */
const GLSL_THERM = /* glsl */`
vec4 therm(float h,vec3 w){
  h=mix(h,.16,fogAmt(w,.42));
  h+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.06;
  h=clamp(h,0.,1.);h=h*(.62+.38*h);
  return vec4(vec3(.84,1.,.9)*h,1.);
}
`;

const Gfx = {
  mats: [],
  make(vs, fs, extra = {}, own = {}) {
    const m = new THREE.ShaderMaterial(Object.assign({
      vertexShader: GLSL + vs, fragmentShader: GLSL + GLSL_THERM + fs,
      uniforms: Object.assign({}, UNI, own)
    }, extra));
    return m;
  },

  LIT_VS: /* glsl */`
    attribute vec4 aCol; varying vec4 vCol; varying vec3 vN,vW;
    void main(){
      vec4 p=vec4(position,1.); vec3 n=normal;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      vec4 w=modelMatrix*p; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); vCol=aCol;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
  LIT_FS: /* glsl */`
    varying vec4 vCol; varying vec3 vN,vW; uniform float uBurn,uHot,uHit;
    void main(){
      vec3 n=normalize(vN);
      if(uThermal>.5){ gl_FragColor=therm(vCol.a*uHot+n.y*.05+uHit*.4,vW); return; }
      vec3 b=mix(vCol.rgb,vec3(.055,.05,.045)+vCol.rgb*.06,uBurn);
      vec3 c=b*(mix(uAmbB,uAmbT,n.y*.5+.5)+uSunCol*max(dot(n,uSunDir),0.)+flashes(vW,n));
      vec3 v=normalize(cameraPosition-vW);
      c+=uSunCol*pow(max(dot(n,normalize(v+uSunDir)),0.),22.)*.16*(1.-uBurn);
      c+=vec3(1.,.75,.45)*uHit*.5;
      gl_FragColor=vec4(fogged(c,vW),1.);
    }`,
  /* One per vehicle: burn, heat and hit flash are its own; the rest is shared. */
  lit(hot = 1) {
    return this.make(this.LIT_VS, this.LIT_FS, {}, { uBurn: { value: 0 }, uHot: { value: hot }, uHit: { value: 0 } });
  },
  /* Flattens a model onto the ground plane along the sun, with stencil so parts never double up. */
  shadow() {
    return this.make(/* glsl */`
      uniform vec3 uBase,uPN; varying vec3 vW;
      void main(){
        vec4 w=modelMatrix*vec4(position,1.);
        vec3 s=normalize(vec3(uSunDir.x,max(uSunDir.y,.42),uSunDir.z));
        float t=max(dot(w.xyz-uBase,uPN),0.)/max(dot(s,uPN),.25);
        w.xyz-=s*t; w.xyz-=uPN*(dot(w.xyz-uBase,uPN)-.18); vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`, /* glsl */`
      varying vec3 vW;
      void main(){ if(uThermal>.5) discard; gl_FragColor=vec4(.07,.05,.05,uShade*(1.-fogAmt(vW,1.))); }`,
      { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.IncrementStencilOp },
      { uBase: { value: new V3() }, uPN: { value: new V3(0, 1, 0) } });
  },

  init(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    r.autoClear = false;
    r.debug.checkShaderErrors = /[?&]debug/.test(location.search) || !!window.BH_DEBUG;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(58, 1, 1.2, 9000);
    this.cam.rotation.order = 'YXZ';
    this.quality = Math.min(window.devicePixelRatio || 1, 2);
    UNI.uNoise.value = this.noiseTex(); UNI.uAtlas.value = this.atlasTex();
    this.scene.add(this.sky = this.makeSky());
  },

  /* Tileable grey noise: three octaves of lattice noise that wrap at the edge. */
  noiseTex() {
    const N = 256, d = new Uint8Array(N * N * 4), rnd = seeded(7);
    const oct = [8, 32, 128].map(n => ({ n, v: Float32Array.from({ length: n * n }, () => rnd()) }));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const out = [0, 0, 0];
      oct.forEach((o, i) => {
        const u = x / N * o.n, w = y / N * o.n, xi = Math.floor(u), yi = Math.floor(w);
        let fx = u - xi, fy = w - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const g = (a, b) => o.v[(a % o.n) + (b % o.n) * o.n];
        out[i] = lerp(lerp(g(xi, yi), g(xi + 1, yi), fx), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), fx), fy);
      });
      const k = (y * N + x) * 4;
      d[k] = (out[0] * .5 + out[1] * .3 + out[2] * .2) * 255; d[k + 1] = out[1] * 255; d[k + 2] = out[2] * 255; d[k + 3] = 255;
    }
    const t = new THREE.DataTexture(d, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.needsUpdate = true; return t;
  },

  /* 4x2 particle atlas: 0-1 smoke, 2 fire, 3 glow, 4 ring, 5 muzzle star, 6 dust, 7 dot. */
  atlasTex() {
    const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2;
    const g = c.getContext('2d'), rnd = seeded(11);
    const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 4) * S, (i >> 2) * S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, (i >> 2) * S + S / 2); f(); g.restore(); };
    const blob = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.55, `rgba(255,255,255,${a * .55})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-S / 2, -S / 2, S, S); };
    const puff = (n, r0, r1, a) => () => { for (let i = 0; i < n; i++) { const an = rnd() * TAU, d = Math.sqrt(rnd()) * 30; blob(Math.cos(an) * d, Math.sin(an) * d, r0 + rnd() * (r1 - r0), a); } };
    cell(0, puff(34, 10, 26, .34)); cell(1, puff(26, 12, 30, .3)); cell(2, puff(46, 6, 20, .42));
    cell(3, () => { blob(0, 0, 62, 1); blob(0, 0, 24, 1); });
    cell(4, () => { const q = g.createRadialGradient(0, 0, 30, 0, 0, 62); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.7, 'rgba(255,255,255,.55)'); q.addColorStop(.86, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-S / 2, -S / 2, S, S); });
    cell(5, () => { blob(0, 0, 30, 1); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 7; i++) { g.rotate(TAU / 7 + rnd() * .3); g.beginPath(); g.moveTo(-5, 0); g.lineTo(0, 34 + rnd() * 26); g.lineTo(5, 0); g.fill(); } });
    cell(6, puff(60, 5, 18, .16));
    cell(7, () => { blob(0, 0, 40, 1); blob(0, 0, 30, 1); });
    const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
  },

  makeSky() {
    const m = this.make(/* glsl */`
      varying vec3 vD;
      void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`, /* glsl */`
      varying vec3 vD; uniform sampler2D uNoise;
      void main(){
        vec3 d=normalize(vD);
        if(uThermal>.5){ gl_FragColor=therm(mix(.24,.1,smoothstep(0.,.35,d.y)),cameraPosition+d); return; }
        vec3 c=skyCol(d);
        float s=dot(d,uSunDir);
        if(d.y>.005){
          vec2 q=d.xz/(d.y+.12);
          float n=texture2D(uNoise,q*.05+uTime*.0006).r*.6+texture2D(uNoise,q*vec2(.16,.1)-uTime*.0009).g*.4;
          float cl=smoothstep(.5,.78,n)*uCloud*smoothstep(.01,.2,d.y);
          c=mix(c,uHor*.75+uGlow*(.25+.6*pow(max(s,0.),3.)),cl*.6);
          if(uStars>.01){
            vec3 g=d*170.;vec3 id=floor(g);float h=hash(id.xy+id.z*17.3);
            float st=step(.9965,h)*smoothstep(.5,.05,length(fract(g)-.5));
            c+=st*uStars*(.45+.55*fract(h*913.))*smoothstep(.02,.25,d.y)*(1.-cl);
          }
        }
        float disc=smoothstep(.9992,.99955,s);
        c=mix(c,uSunCol*1.6+.25,disc*(1.-uFogD*400.));
        gl_FragColor=vec4(c,1.);
      }`, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });
    const s = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), m); s.frustumCulled = false; s.renderOrder = -10; return s;
  },

  setEnv(e) {
    const set = (u, a) => UNI[u].value.set(a[0], a[1], a[2]);
    const az = e.sun[0] * DEG, el = e.sun[1] * DEG;
    UNI.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    set('uSunCol', e.sunCol); set('uAmbT', e.ambT); set('uAmbB', e.ambB);
    set('uTop', e.top); set('uHor', e.hor); set('uGlow', e.glow);
    UNI.uSkyK.value = e.skyK || 4; UNI.uFogD.value = e.fog; UNI.uStars.value = e.stars || 0;
    UNI.uCloud.value = e.cloud || 0; UNI.uShade.value = e.shade === undefined ? .42 : e.shade;
    const w = e.wind || [9, 0, 4]; set('uWind', w);
  }
};

/* Builds flat-shaded, vertex-coloured geometry. Alpha of the colour holds heat for the thermal sight. */
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; }
  static col(hex) { return [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; }
  tri(a, b, c, col, heat) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = hyp(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0] * 255, col[1] * 255, col[2] * 255, heat * 255); }
  }
  quad(a, b, c, d, col, heat = .5) { this.tri(a, b, c, col, heat); this.tri(a, c, d, col, heat); }
  xf(o, x, y, z) {
    if (!o.rx && !o.ry && !o.rz) return v => [v[0] + x, v[1] + y, v[2] + z];
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), t = new V3();
    return v => { t.set(v[0], v[1], v[2]).applyMatrix4(m); return [t.x + x, t.y + y, t.z + z]; };
  }
  /* Box centred on x,y,z. tw/td scale the top face, tx/tz shift it: enough for sloped armour. */
  box(x, y, z, w, h, d, hex, o = {}) {
    const col = typeof hex === 'number' ? Geo.col(hex) : hex, heat = o.heat === undefined ? .42 : o.heat;
    const tw = (o.tw === undefined ? 1 : o.tw) * w / 2, td = (o.td === undefined ? 1 : o.td) * d / 2, tx = o.tx || 0, tz = o.tz || 0;
    const X = w / 2, Y = h / 2, Z = d / 2, f = this.xf(o, x, y, z);
    const b = [[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], [-tw + tx, Y, -td + tz], [tw + tx, Y, -td + tz], [tw + tx, Y, td + tz], [-tw + tx, Y, td + tz]].map(f);
    const s = k => col.map(v => v * k), q = (i, j, k, l, m) => this.quad(b[i], b[j], b[k], b[l], s(m), heat);
    q(4, 7, 6, 5, 1.05); q(0, 1, 2, 3, .55); q(3, 2, 6, 7, .97); q(1, 0, 4, 5, .9); q(2, 1, 5, 6, .94); q(0, 3, 7, 4, .94);
    return this;
  }
  /* Cylinder or cone along axis 'x','y' or 'z', centred. r2 is the radius at the far (+) end. */
  cyl(x, y, z, r, len, axis, hex, o = {}) {
    const col = typeof hex === 'number' ? Geo.col(hex) : hex, heat = o.heat === undefined ? .42 : o.heat;
    const n = o.seg || 8, r2 = o.r2 === undefined ? r : o.r2, L = len / 2, f = this.xf(o, x, y, z);
    const at = (a, rr, l) => { const u = Math.cos(a) * rr, v = Math.sin(a) * rr * (o.flat || 1); return f(axis === 'y' ? [v, l, u] : axis === 'x' ? [l, u, v] : [u, v, l]); };
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * TAU, b = (i + 1.5) / n * TAU, k = .94 + (i % 2) * .06, cc = col.map(v => v * k);
      if (r2 > .001) this.quad(at(a, r, -L), at(b, r, -L), at(b, r2, L), at(a, r2, L), cc, heat);
      else this.tri(at(a, r, -L), at(b, r, -L), f(axis === 'y' ? [0, L, 0] : axis === 'x' ? [L, 0, 0] : [0, 0, L]), cc, heat);
      if (o.caps !== false) {
        const e0 = f(axis === 'y' ? [0, -L, 0] : axis === 'x' ? [-L, 0, 0] : [0, 0, -L]), e1 = f(axis === 'y' ? [0, L, 0] : axis === 'x' ? [L, 0, 0] : [0, 0, L]);
        this.tri(at(b, r, -L), at(a, r, -L), e0, col.map(v => v * .8), heat); if (r2 > .001) this.tri(at(a, r2, L), at(b, r2, L), e1, col, heat);
      }
    }
    return this;
  }
  mirror(f) { f(1); f(-1); return this; }
  build(scale = 1) {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(this.p); if (scale !== 1) for (let i = 0; i < p.length; i++) p[i] *= scale;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(Uint8ClampedArray.from(this.c), 4, true));
    g.computeBoundingSphere(); return g;
  }
}

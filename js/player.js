'use strict';
/* The player's Apache: flight model, damage, and the cockpit drawn around the camera. */
const Player = {
  p: new V3(), v: new V3(), look: new V3(0, 0, 1), yaw: 0, pitch: 0, byaw: 0, roll: 0, tilt: 0, alt: 40, hp: 100, alive: true, zoom: false, zf: 1, heat: 0, muzzle: 0, lockWarn: 0, radarT: 0, inbound: 1e9, inDir: null, bounds: 0, stats: { shots: 0, hits: 0 },
  reset(x, z, yaw) { this.p.set(x, World.h(x, z) + 34, z); this.v.set(0, 0, 0); this.yaw = this.byaw = yaw; this.pitch = -.06; this.roll = this.tilt = 0; this.alt = 34; this.hp = 100; this.alive = true; this.safe = false; this.zoom = false; this.zf = 1; this.heat = 0; this.inbound = 1e9; this.lockWarn = this.radarT = this.bounds = 0; this.stats = { shots: 0, hits: 0 }; this.dieT = 0; this.crit = false; this.spin = 0; },
  damage(d, from) {
    if (!this.alive || !Game.live || Game.god) return; d *= Game.diff.dmg; this.hp -= d; Game.taken += d; FX.kick(.1 + d * .035); HUD.hurt(from); UI.flash(Math.min(1, .2 + d * .05)); Snd.play('hit', Math.min(1, .35 + d * .05), rand(.7, 1.1)); UI.buzz(Math.min(90, 15 + d * 4)); UI.cracks(this.hp);
    if (this.hp < 30 && this.hp > 0 && !this.crit) { this.crit = true; Game.radio('Talon 2-2', pick(['You are trailing smoke, lead. Get back to the FARP.', 'Lead, you are hit bad. Break off and rearm.'])); Game.needFarp = true; }
    if (this.hp <= 0) { this.hp = 0; this.alive = false; this.dieT = 0; this.zoom = false; Snd.quiet(); Snd.play('boom1', 1.2); if (Coop.on) Coop.down(); else Game.lose('Your aircraft went down.', 3.4); }
  },
  update(dt, I) {
    const P = this; this.heat = Math.max(0, this.heat - dt * .09); this.lockWarn = Math.max(0, this.lockWarn - dt); this.radarT -= dt; this.muzzle = Math.max(0, this.muzzle - dt * 12);
    const Z = this.zoom ? 4 : 1; this.zf = damp(this.zf, Z, 11, dt);
    if (this.alive) {
      /* aim, slowed slightly when a target is under the crosshair */
      const fr = Weapons.tgt && Game.assist ? 1 - .38 * Math.min(1, Game.assist) : 1; this.yaw = wrapPi(this.yaw - I.lx * fr / this.zf); this.pitch = clamp(this.pitch - I.ly * fr / this.zf, -1.15, .62); I.lx = I.ly = 0;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), mx = I.mx, my = I.my, F = my > 0 ? 52 : 34, tx = s * my * F - c * mx * 38, tz = c * my * F + s * mx * 38; this.v.x = damp(this.v.x, tx, 1.25, dt); this.v.z = damp(this.v.z, tz, 1.25, dt);
      this.alt = clamp(this.alt + I.up * 30 * dt, 9, 150);
    } else { this.dieT += dt; this.spin = Math.min(3.2, this.spin + dt * 1.6); this.yaw += this.spin * dt; this.pitch = damp(this.pitch, -.5, .7, dt); this.alt = Math.max(2.4, this.alt - dt * (8 + this.dieT * 14)); this.v.multiplyScalar(Math.exp(-dt * .3)); FX.kick(dt * 2); if (Math.random() < dt * 40) FX.part(this.p.x + rand(-2, 2), this.p.y - 1, this.p.z + rand(-2, 2), rand(-3, 3), 3, rand(-3, 3), { life: 1.6, s0: 1.4, s1: 6, c0: [1, .5, .2], c1: [.13, .11, .1], a: .7, add: .5, add1: 0, tile: 0, heat: .9 }); }
    this.p.x += this.v.x * dt; this.p.z += this.v.z * dt;
    const d = hyp(this.p.x, this.p.z), L = World.LIMIT; this.bounds = d > L - 250 ? 1 : 0; if (d > L) { const k = (d - L) * 1.5 * dt / d; this.p.x -= this.p.x * k; this.p.z -= this.p.z * k; }
    /* terrain following: look ahead along the flight path so dunes are crested smoothly */
    let g = World.roof(this.p.x, this.p.z); for (const t of [.6, 1.3, 2]) g = Math.max(g, World.h(this.p.x + this.v.x * t, this.p.z + this.v.z * t) - t * 3); const ty = g + this.alt, oy = this.p.y; this.p.y = damp(this.p.y, ty, this.alive ? 1.9 : 3, dt); const min = World.h(this.p.x, this.p.z) + (this.alive ? 6 : 2.2); if (this.p.y < min) this.p.y = min; this.v.y = dt ? damp(this.v.y, (this.p.y - oy) / dt, 6, dt) : 0;
    dirFrom(this.yaw, this.pitch, this.look);
    const by = this.byaw; this.byaw = by + wrapPi(this.yaw - by) * (1 - Math.exp(-2.1 * dt)); const f = this.v.x * Math.sin(this.byaw) + this.v.z * Math.cos(this.byaw), r = -this.v.x * Math.cos(this.byaw) + this.v.z * Math.sin(this.byaw), turn = wrapPi(this.yaw - by);
    this.tilt = damp(this.tilt, -f * .0042, 3, dt); this.roll = damp(this.roll, -r * .0045 + clamp(turn, -.6, .6) * .18, 3, dt);
    /* rotor wash kicks up sand when low */
    const agl = this.p.y - World.h(this.p.x, this.p.z); if (agl < 20 && this.p.y > World.sea + 8 && Math.random() < dt * (24 - agl)) { const a = rand(TAU), R = rand(8, 15), s = World.env.sand; FX.part(this.p.x + Math.sin(a) * R, this.p.y - agl + .6, this.p.z + Math.cos(a) * R, Math.sin(a) * 14, rand(1, 4), Math.cos(a) * 14, { life: 1.4, s0: 1.4, s1: 6, c0: s, c1: s, a: .3, tile: 6, drag: 1.4, heat: .3 }); }
    /* camera */
    const cam = Gfx.cam, k = FX.shake * FX.shake * .02 / Math.sqrt(this.zf), t = UNI.uTime.value; cam.position.copy(this.p); cam.position.y += Math.sin(t * 1.7) * .1; cam.rotation.set(this.pitch + Math.sin(t * 71) * k + Math.sin(t * 38) * .00035 / this.zf, this.yaw + Math.PI + Math.cos(t * 83) * k, (this.zoom ? .15 : .5) * this.roll + (this.alive ? 0 : Math.sin(this.dieT * 2) * .3) + Math.sin(t * 57) * k); 
    const fov = Main.fov / this.zf * (1 + .02 * clamp(f / 50, 0, 1)); if (Math.abs(cam.fov - fov) > .002) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  }
};

const Cockpit = {
  init() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .04, 30); this.g = new THREE.Group(); this.scene.add(this.g); this.uSun = { value: new V3() }; this.uBlink = { value: 0 };
    const G = new Geo(), a = 0x2f332c, b = 0x23261f, k = 0x171915, e = { heat: .1 };
    /* glare shield with a raised centre, then the panel below it */
    G.box(0, -.445, -1.05, 2.5, .07, .5, b, Object.assign({ tw: .96, td: .8 }, e)); G.box(0, -.405, -1.02, .92, .06, .42, a, Object.assign({ tw: .82, td: .7 }, e)); G.box(0, -.39, -.84, .86, .012, .03, k, e);
    G.mirror(s => { G.box(.93 * s, -.395, -.94, .2, .05, .3, a, Object.assign({ tw: .8, td: .8 }, e)); 
      G.box(1.2 * s, -.62, -.6, .34, .5, 1.6, a, Object.assign({ tw: .7 }, e)); /* side consoles */
      const strut = (x0, y0, z0, x1, y1, z1, w, c) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l = hyp(dx, dy, dz); G.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, l, w * 1.3, c, { rz: -Math.atan2(dx, hyp(dy, dz)) , rx: Math.atan2(dz, dy), heat: .1 }); };
      strut(1.0 * s, -.44, -1.02, .8 * s, .74, -.82, .04, a); strut(1.02 * s, -.44, -1.0, .82 * s, .74, -.8, .022, k); strut(.8 * s, .74, -.82, .5 * s, .82, .4, .045, a); 
      G.cyl(.86 * s, -.33, -.98, .022, .05, 'z', k, { seg: 8, heat: .1 }); });
    G.box(0, .76, -.8, 1.66, .045, .06, a, e); G.box(0, .735, -.77, .3, .05, .03, k, e);
    const mat = this.mat = Gfx.make(/* glsl */`attribute vec4 aCol; varying vec3 vN; varying vec4 vC; void main(){ vN=normalize(mat3(modelMatrix)*normal); vC=aCol; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, /* glsl */`
      varying vec3 vN; varying vec4 vC; uniform vec3 uSunL; void main(){ vec3 n=normalize(vN); if(uThermal>.5){ gl_FragColor=vec4(vec3(.05,.06,.05)*(1.+n.y),1.); return; } vec3 c=vC.rgb*((uAmbT+uAmbB)*(.5+.25*n.y)+uSunCol*max(dot(n,uSunL),0.)*.9); gl_FragColor=vec4(c+vec3(.004,.007,.004),1.); }`, {}, { uSunL: this.uSun });
    this.g.add(new THREE.Mesh(G.build(), mat));
    this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = 512; this.tex = new THREE.CanvasTexture(this.cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1), Gfx.make(`varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, `varying vec2 vU; uniform sampler2D uT; void main(){ vec4 t=texture2D(uT,vU); if(uThermal>.5){ gl_FragColor=vec4(vec3(.035,.045,.035),1.); return; } vec3 l=(uAmbT+uAmbB)*.55+uSunCol*.16; float g=smoothstep(.25,.6,t.g-t.r*.55); gl_FragColor=vec4(t.rgb*mix(l+.05,vec3(.8),g),1.); }`, {}, { uT: { value: this.tex } })); this.panel.position.set(0, -.96, -.86); this.g.add(this.panel);
    /* main rotor: a faint disc with four soft blades sweeping through the top of the view */
    this.rot = new THREE.Mesh(new THREE.RingGeometry(1, 7.6, 40, 1), Gfx.make(`varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`, `varying vec2 vP; void main(){ float r=length(vP),a=atan(vP.y,vP.x)-uTime*30.; float b=pow(abs(cos(a*2.)),26.); float e=smoothstep(7.6,6.2,r); vec3 c=(uAmbT+uAmbB)*.12; gl_FragColor=vec4(c,(b*.32+.022)*e*(1.-uThermal*.6)); }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.rot.rotation.x = -Math.PI / 2; this.rot.position.set(0, 2.05, .4); this.g.add(this.rot);
  },
  /* Fits the cockpit to the screen shape so the frame hugs the edges in portrait and landscape. */
  resize(w, h) {
    const c = this.cam, t = Math.tan(Main.fov * DEG / 2), hw = t * w / h, off = Main.offY / h * 2 * t; c.fov = Main.fov; c.aspect = w / h; c.setViewOffset(w, h, 0, Main.offY, w, h); c.updateProjectionMatrix(); const bot = -t - off + 0, frac = w > h ? .17 : clamp(Main.padH / h + .02, .2, .42); this.top = bot + frac * 2 * t; this.sx = clamp(hw * 1.02, .3, 1.35); this.drawPanel(w, h);
  },
  drawPanel(w, h) {
    const x = this.cv.getContext('2d'), W = 1024, H = 512, ax = this.sx * 2.1 / 1, kx = W / ax, port = h > w; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#23261f'; x.fillRect(0, 0, W, H); const u = H, sq = u / H * kx * .5 / (H * 1) ; const S = (cx, cy, s, f) => { x.save(); x.translate(cx * W, cy * H); x.scale(kx * .001 * s, H * .001 * s); f(); x.restore(); };
    const mfd = f => () => { x.fillStyle = '#12140f'; x.fillRect(-190, -170, 380, 340); x.fillStyle = '#3a3f35'; for (let i = -2; i <= 2; i++) { x.fillRect(i * 62 - 16, -164, 32, 14); x.fillRect(i * 62 - 16, 150, 32, 14); } x.fillStyle = '#08170a'; x.fillRect(-160, -140, 320, 280); x.strokeStyle = '#59d64a'; x.fillStyle = '#59d64a'; x.lineWidth = 4; f(); };
    const dial = a => () => { x.fillStyle = '#0d0f0b'; x.beginPath(); x.arc(0, 0, 70, 0, TAU); x.fill(); x.strokeStyle = '#4a4f43'; x.lineWidth = 7; x.stroke(); x.strokeStyle = '#d8d8c8'; x.lineWidth = 4; for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; x.beginPath(); x.moveTo(Math.cos(t) * 50, Math.sin(t) * 50); x.lineTo(Math.cos(t) * 60, Math.sin(t) * 60); x.stroke(); } x.lineWidth = 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); x.stroke(); };
    const horizon = () => { x.beginPath(); x.moveTo(-120, 18); x.lineTo(120, -8); x.stroke(); for (const y of [-60, -30, 40, 70]) { x.beginPath(); x.moveTo(-40, y); x.lineTo(40, y); x.stroke(); } x.strokeRect(-14, -14, 28, 28); }, stores = () => { x.strokeRect(-36, -120, 72, 230); for (const s of [-1, 1]) { x.strokeRect(s * 90 - 24, -40, 48, 110); x.beginPath(); x.moveTo(s * 36, 10); x.lineTo(s * 66, 10); x.stroke(); } };
    x.strokeStyle = '#171914'; x.lineWidth = 6; for (const cy of [.34, .7]) { x.beginPath(); x.moveTo(0, cy * H); x.lineTo(W, cy * H); x.stroke(); }
    if (port) { S(.5, .24, .62, mfd(horizon)); S(.17, .2, .7, dial(2)); S(.83, .2, .7, dial(-1)); S(.17, .5, .6, dial(.6)); S(.83, .5, .6, dial(2.6)); }
    else { S(.29, .27, .92, mfd(stores)); S(.71, .27, .92, mfd(horizon)); S(.5, .15, .62, dial(-2)); S(.5, .33, .62, dial(1)); S(.09, .2, .7, dial(2.4)); S(.91, .2, .7, dial(-.4)); }
    x.fillStyle = '#5b6054'; for (const px of [.02, .4, .6, .98]) for (const py of [.04, .62, .95]) { x.beginPath(); x.ellipse(px * W, py * H, kx * .006, H * .006, 0, 0, TAU); x.fill(); } this.tex.needsUpdate = true;
  },
  render(r) {
    if (Player.zf > 1.25) return; const P = Player, g = this.g, rel = clamp(wrapPi(P.byaw - P.yaw) * .5, -.2, .2), sh = FX.shake * .012, t = UNI.uTime.value;
    g.scale.set(this.sx, 1, 1); g.rotation.set(P.tilt * .35 - clamp(P.pitch, -1, .6) * .07 + Math.sin(t * 61) * sh, rel, (P.roll * .5) + Math.sin(t * 47) * sh, 'YXZ'); g.position.set(Math.sin(t * 38) * .0012, this.top + .4 + Math.cos(t * 41) * .0012 - (P.zf - 1) * 1.2, 0); this.panel.position.y = -.955;
    const s = UNI.uSunDir.value, a = -(P.yaw + Math.PI); this.uSun.value.set(s.x * Math.cos(a) + s.z * Math.sin(a), s.y, -s.x * Math.sin(a) + s.z * Math.cos(a)); r.clearDepth(); r.render(this.scene, this.cam);
  }
};

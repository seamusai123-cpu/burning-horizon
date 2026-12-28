'use strict';
/* Everything on the map that can move, shoot or be destroyed. */
/* gun: rng range, rate shots/s, burst count, pause s, dmg, spr spread (rad), v speed, col tracer, w width */
const GREEN = [.45, 1, .35], AMBER = [1, .62, .25];
const DEF = {
  inf: { name: 'Rifleman', arm: 'inf', hp: 10, r: 2, h: 1.6, score: 25, scale: 1.5, model: 'soldier', speed: 5, foot: true, gun: { rng: 330, rate: 5, burst: 4, pause: 2.6, dmg: .5, spr: .03, v: 420, col: GREEN, w: .05 } },
  rpg: { name: 'RPG team', arm: 'inf', hp: 10, r: 2, h: 1.6, score: 50, scale: 1.5, model: 'soldier', variant: 'tube', speed: 4, foot: true, rpg: { rng: 430, reload: 7, dmg: 14 } },
  manpad: { name: 'SA-7 team', arm: 'inf', hp: 10, r: 2, h: 1.6, score: 100, scale: 1.5, model: 'soldier', variant: 'tube', speed: 3, foot: true, sam: { rng: 1150, lock: 2.6, reload: 19, dmg: 24, flare: .92, heat: true } },
  truck: { name: 'Supply truck', arm: 'soft', hp: 55, r: 5.5, h: 2.6, score: 75, scale: 1.5, model: 'truck', speed: 15, boom: 2 },
  fuel: { name: 'Fuel truck', arm: 'soft', hp: 45, r: 5.5, h: 2.6, score: 100, scale: 1.5, model: 'fuel', speed: 13, boom: 3.4, chain: 32 },
  guntruck: { name: 'Gun truck', arm: 'soft', hp: 60, r: 4.5, h: 2.2, score: 125, scale: 1.6, model: 'guntruck', speed: 19, boom: 1.6, gun: { rng: 720, rate: 8, burst: 9, pause: 1.7, dmg: 1.4, spr: .02, v: 480, col: GREEN, w: .09 } },
  bmp: { name: 'BMP-1', arm: 'light', hp: 150, r: 5, h: 2, score: 200, scale: 1.55, model: 'bmp', speed: 13, boom: 2, tracked: true, gun: { rng: 600, rate: 6, burst: 8, pause: 2.2, dmg: 1.2, spr: .018, v: 480, col: GREEN, w: .08 }, cannon: { rng: 700, reload: 6, dmg: 30 } },
  tank: { name: 'T-72', arm: 'heavy', hp: 340, r: 5.6, h: 2.2, score: 300, scale: 1.55, model: 'tank', speed: 10, boom: 2.3, tracked: true, toss: true, gun: { rng: 560, rate: 7, burst: 7, pause: 2.4, dmg: 1.3, spr: .02, v: 480, col: GREEN, w: .08 }, cannon: { rng: 1000, reload: 7, dmg: 60 } },
  zsu: { name: 'ZSU-23-4', arm: 'light', hp: 130, r: 5, h: 2.6, score: 300, scale: 1.55, model: 'zsu', speed: 10, boom: 2, tracked: true, prio: true, gun: { rng: 1050, rate: 15, burst: 24, pause: 1.9, dmg: 1.7, spr: .015, v: 560, col: GREEN, w: .11, radar: true } },
  aagun: { name: 'ZPU-4', arm: 'light', hp: 75, r: 5, h: 2, score: 175, scale: 1.5, model: 'aagun', boom: 1.6, prio: true, gun: { rng: 860, rate: 10, burst: 14, pause: 2.1, dmg: 1.4, spr: .021, v: 520, col: GREEN, w: .09 } },
  sam: { name: 'SA-8', arm: 'light', hp: 110, r: 6, h: 3, score: 400, scale: 1.5, model: 'sam', speed: 11, boom: 2.6, prio: true, sam: { rng: 1700, lock: 3.4, reload: 14, dmg: 34, flare: .72, radar: true } },
  scud: { name: 'Scud launcher', arm: 'soft', hp: 160, r: 9, h: 3.4, score: 750, scale: 1.5, model: 'scud', speed: 9, boom: 4.4, chain: 40, prio: true },
  radar: { name: 'Radar', arm: 'soft', hp: 150, r: 7, h: 5.5, score: 400, scale: 1.6, model: 'radar', boom: 2.4, prio: true },
  arty: { name: 'D-30 howitzer', arm: 'soft', hp: 85, r: 5, h: 1.6, score: 200, scale: 1.5, model: 'howitzer', boom: 2, arty: true },
  bunker: { name: 'Bunker', arm: 'struct', hp: 330, r: 9, h: 3, score: 350, scale: 1.25, model: 'bunker', boom: 3.2, gun: { rng: 560, rate: 8, burst: 9, pause: 1.9, dmg: 1.3, spr: .02, v: 480, col: GREEN, w: .08 } },
  ammo: { name: 'Ammo dump', arm: 'soft', hp: 100, r: 7, h: 2, score: 250, scale: 1.5, model: 'ammo', boom: 4.6, chain: 45, cook: true },
  tankfarm: { name: 'Fuel depot', arm: 'soft', hp: 110, r: 9, h: 4, score: 250, scale: 1.5, model: 'tankfarm', boom: 5, chain: 42 },
  hind: { name: 'Mi-24 Hind', arm: 'air', hp: 260, r: 7, h: 0, score: 750, scale: 1.4, model: 'hind', air: true, boom: 3, prio: true, gun: { rng: 780, rate: 11, burst: 12, pause: 2.3, dmg: 1.5, spr: .02, v: 560, col: GREEN, w: .1 }, rkt: { rng: 620, reload: 9 } },
  /* Friendly side */
  abrams: { name: 'M1A1 Abrams', arm: 'heavy', hp: 420, r: 5.6, h: 2.2, scale: 1.55, model: 'abrams', speed: 11, boom: 2.4, tracked: true, friend: true, cannon: { rng: 850, reload: 6.5, dmg: 75 } },
  humvee: { name: 'Humvee', arm: 'soft', hp: 160, r: 4, h: 1.8, scale: 1.5, model: 'humvee', speed: 13, boom: 1.6, friend: true },
  hemtt: { name: 'FARP tanker', arm: 'soft', hp: 9999, r: 6, h: 2.4, scale: 1.5, model: 'hemtt', boom: 2, friend: true },
  wing: { name: 'Talon 2-2', arm: 'air', hp: 9999, r: 7, h: 0, scale: 1.4, model: 'apache', air: true, friend: true, wing: true }
};
/* Damage multiplier by weapon and armour class. */
const MULT = {
  gun: { inf: 2, soft: 1.1, light: .7, heavy: .11, struct: .16, air: 1 },
  he: { inf: 3, soft: 1.4, light: 1, heavy: .5, struct: .85, air: 1 },
  fl: { inf: 6, soft: .8, light: .12, heavy: .01, struct: .02, air: .5 },
  hf: { inf: 2, soft: 1, light: 1, heavy: 1, struct: 1, air: 1 },
  aa: { inf: 1, soft: .4, light: .3, heavy: .1, struct: .1, air: 1 },
  hog: { inf: 4, soft: 2, light: 1.6, heavy: 1.15, struct: .5, air: .2 },
  blast: { inf: 3, soft: 1.2, light: .8, heavy: .35, struct: .5, air: .5 },
  shell: { inf: 2, soft: 1, light: 1, heavy: 1, struct: 1, air: 1 }
};

const Units = {
  all: [], dmgN: 0, mute: false, tv: new V3(), tn: new V3(), tm: new THREE.Matrix4(), tq: new THREE.Quaternion(), X: new V3(), Z: new V3(),
  clear() { for (const u of this.all) this.dispose(u); this.all = []; },
  dispose(u) { Gfx.scene.remove(u.m.group); u.m.mat.dispose(); if (u.m.shadowMat) u.m.shadowMat.dispose(); },
  /* o: yaw, obj (objective tag), path [[x,z]..], hold, group, alt, delay */
  spawn(type, x, z, o = {}) {
    const d = DEF[type], m = ModelBank.make(d.model, d.scale, { variant: d.variant, shadow: !d.air || d.friend });
    const u = Object.assign({ type, d, m, hp: d.hp, side: d.friend ? 1 : 0, alive: true, p: new V3(x, World.h(x, z), z), v: new V3(), yaw: o.yaw === undefined ? rand(TAU) : o.yaw, cool: rand(1, 3), burst: 0, seen: 0, los: false, losT: rand(.4), tyaw: 0, gp: 0, dead: 0, wp: 0, lockT: 0, reT: rand(3, 6), bob: rand(9) }, o);
    if (d.air) { u.alt = o.alt || rand(38, 60); u.p.y += u.alt; u.orb = rand(TAU); u.orbS = pick([-1, 1]); }
    if (d.scale && d.arm === 'struct') World.solids.push(u.solid = { x, z, w: 7, d: 6.5, y: u.p.y + 5, unit: u });
    u.c = new V3(); m.group.position.copy(u.p); this.seat(u, 1); Gfx.scene.add(m.group); this.all.push(u); if (Coop.host && !d.friend) Coop.spawned(u); return u;
  },
  squad(x, z, n, o = {}) { const g = { x, z, alarm: 0 }, out = []; for (let i = 0; i < n; i++) { const t = o.tubes && i < o.tubes.length ? o.tubes[i] : 'inf', a = rand(TAU), r = rand(2, o.r || 12); out.push(this.spawn(t, x + Math.sin(a) * r, z + Math.cos(a) * r, Object.assign({ squad: g }, o.u))); } return out; },
  convoy(path, types, gap = 24, o = {}) {
    const [a, b] = path, dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz), yaw = Math.atan2(dx, dz);
    return types.map((t, i) => this.spawn(t, a[0] - dx / l * gap * i, a[1] - dz / l * gap * i, Object.assign({ yaw, path: path.slice(1), wp: 0 }, o)));
  },
  /* Sits a ground unit on the terrain with the right tilt. */
  seat(u, k) {
    if (u.d.air) return; const g = u.m.group; u.p.y = World.h(u.p.x, u.p.z); g.position.copy(u.p);
    if (u.d.foot) { g.rotation.set(0, u.yaw, 0); } else { const n = World.normal(u.p.x, u.p.z, this.tn); u.n = u.n ? u.n.lerp(n, k).normalize() : n.clone(); this.Z.set(Math.sin(u.yaw), 0, Math.cos(u.yaw)); this.X.crossVectors(u.n, this.Z).normalize(); this.Z.crossVectors(this.X, u.n); this.tm.makeBasis(this.X, u.n, this.Z); g.quaternion.setFromRotationMatrix(this.tm); }
    if (u.m.shadowMat) { u.m.shadowMat.uniforms.uBase.value.copy(u.p); u.m.shadowMat.uniforms.uPN.value.copy(u.n || World.normal(u.p.x, u.p.z, this.tn)); }
  },
  centre(u) { return u.c.set(u.p.x, u.p.y + u.d.h * (u.d.scale || 1) * .6, u.p.z); },
  enemies() { return this.all.filter(u => u.alive && !u.side); },

  hit(u, dmg, kind, by = 'player') {
    if (!u.alive || this.mute) return 0; if (u.d.friend && u.hp > 9000) return 0;
    if (Coop.guest && u.id) { if (by === 'player') { u.m.mat.uniforms.uHit.value = 1; this.dmgN++; HUD.hit(false); Coop.send(['h', u.id, +dmg.toFixed(1), kind]); } return MULT[kind] ? MULT[kind][u.d.arm] : 1; }
    if (u.side && by === 'player') { Game.friendlyFire(); dmg *= .35; }
    const m = (MULT[kind] || MULT.blast)[u.d.arm]; u.hp -= dmg * m; u.m.mat.uniforms.uHit.value = 1; u.alarmed = true; if (u.squad) u.squad.alarm = 6;
    if (by === 'player' && !u.side) { this.dmgN++; HUD.hit(u.hp <= 0); }
    if (u.hp <= 0) this.kill(u, by, kind); return m;
  },
  kill(u, by, kind) {
    if (Coop.host && u.id) Coop.send(['k', u.id, by, kind]); u.alive = false; u.dead = .001; const c = this.centre(u); if (u.solid) World.solids = World.solids.filter(s => s !== u.solid);
    if (u.d.foot) { u.fall = rand(-1, 1); for (let i = 0; i < 3; i++) FX.dustKick(c.x, c.z, .6); }
    else {
      const s = u.d.boom || 2; FX.boom(c.x, c.y, c.z, s); u.m.mat.uniforms.uBurn.value = u.d.air ? .6 : 1; u.m.mat.uniforms.uHot.value = 1.6;
      if (!u.d.air) FX.plume(u.p.x, u.p.y + 1.5, u.p.z, { n: Main.lowFx ? 6 : 10, h: 55 + s * 9, s: 7 + s * 2.4, fire: 6, fh: 6 + s * 1.4, fs: 2 + s * .7, dur: 75, per: 8, w: 2.2 });
      if (u.d.toss && Math.random() < .65 && u.m.parts.turret) { const t = u.m.parts.turret; t.updateWorldMatrix(true, false); const p = new V3().setFromMatrixPosition(t.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(t.matrixWorld); u.m.group.remove(t); u.m.parts.turret = null; t.position.copy(p); t.quaternion.copy(q); Gfx.scene.add(t); t.children.slice().forEach(ch => ch.material === u.m.shadowMat && t.remove(ch)); FX.toss.push({ m: t, vx: rand(-7, 7), vy: rand(16, 25), vz: rand(-7, 7), w: rand(2, 6) }); }
      else if (u.m.parts.turret) u.m.parts.turret.rotation.set(rand(.1), u.m.parts.turret.rotation.y + rand(-.4, .4), rand(-.12, .12));
      if (u.d.cook) for (let i = 0; i < 9; i++) Game.after(.4 + i * .42 + rand(.3), () => FX.boom(u.p.x + rand(-13, 13), u.p.y + rand(1, 8), u.p.z + rand(-13, 13), rand(.7, 1.6)));
      if (u.d.chain && !Coop.guest) for (const o of this.all) if (o !== u && o.alive && !(o.side && o.hp > 9000)) { const dd = o.p.distanceTo(u.p); if (dd < u.d.chain) Game.after(.12 + dd * .006, () => o.alive && this.hit(o, 220 * (1 - dd / u.d.chain), 'blast', by)); }
      if (u.d.air) { u.v.y = 2; u.spin = rand(2, 4) * pick([-1, 1]); }
    }
    Game.killed(u, by, kind);
  },
  splash(x, y, z, r, dmg, kind, by, skip) {
    for (const u of this.all) { if (!u.alive || u === skip) continue; const c = this.centre(u), d = Math.max(0, hyp(c.x - x, c.y - y, c.z - z) - u.d.r * .6); if (d < r) this.hit(u, dmg * (1 - d / r * .65), kind, by); if (u.squad && d < 60) u.squad.alarm = 7; }
  },

  update(dt) {
    const t = UNI.uTime.value;
    for (let i = this.all.length - 1; i >= 0; i--) {
      const u = this.all[i], g = u.m.group, U = u.m.mat.uniforms; U.uHit.value = Math.max(0, U.uHit.value - dt * 6);
      const pd = u.pd = g.position.distanceTo(Player.p); if (u.m.shadowMat) { const on = pd < 750 && World.env.shade !== 0 && !UNI.uThermal.value; for (const s of u.m.shadows) s.visible = on; }
      if (!u.alive) {
        u.dead += dt; U.uHot.value = Math.max(.75, U.uHot.value - dt * .02);
        if (u.d.foot) { g.rotation.set(-Math.min(1.5, u.dead * 6), u.yaw, u.fall * .4); if (u.dead > 14) { this.dispose(u); this.all.splice(i, 1); } }
        else if (u.d.air && !u.down) { u.v.y -= 12 * dt; u.p.addScaledVector(u.v, dt); g.position.copy(u.p); g.rotation.y += u.spin * dt; g.rotation.z += dt * .5; if (Math.random() < dt * 40) FX.part(u.p.x, u.p.y, u.p.z, 0, 2, 0, { life: 1.8, s0: 2, s1: 8, c0: [1, .5, .2], c1: [.12, .1, .1], a: .8, add: .5, add1: 0, tile: 0, heat: .8 }); if (u.p.y < World.h(u.p.x, u.p.z) + 2) { u.down = true; FX.boom(u.p.x, u.p.y, u.p.z, 3.4); FX.plume(u.p.x, World.h(u.p.x, u.p.z) + 1, u.p.z, { n: 10, h: 80, s: 14, fire: 6, fh: 10, fs: 4, dur: 75, w: 2.2 }); U.uBurn.value = 1; } }
        continue;
      }
      const pup = Coop.guest && u.id; if (pup) Coop.puppet(u, dt); else if (u.d.air) this.fly(u, dt, t); else this.drive(u, dt, t);
      if (u.d.dish || u.type === 'radar') u.m.parts.turret.rotation.y += dt * 1.1;
      u.losT -= dt; if (u.losT < 0) { u.losT = .35; u.los = !u.side && pd < 1900 && World.los({ x: u.p.x, y: this.centre(u).y + 1.5, z: u.p.z }, Player.p); }
      if (pup) continue;
      /* T is who this enemy is fighting: always the player, unless two are flying. */
      const T = Coop.on && !u.side ? Coop.target(u, dt) : Player, los = T === Player ? u.los : u.tlos;
      u.seen = los ? Math.min(6, u.seen + dt) : Math.max(0, u.seen - dt * 1.5);
      if (!u.side && T.alive && Game.live && !T.safe) this.fight(u, dt, T === Player ? pd : u.p.distanceTo(T.p), T, los);
      this.duel(u, dt);
    }
  },
  drive(u, dt, t) {
    const d = u.d, sq = u.squad; let sp = 0;
    if (d.foot && sq) {
      sq.alarm = Math.max(0, sq.alarm - dt * .25);
      if (sq.alarm > 0 && !u.run) u.run = [sq.x + rand(-38, 38), sq.z + rand(-38, 38)];
      if (u.run) { const dx = u.run[0] - u.p.x, dz = u.run[1] - u.p.z, l = hyp(dx, dz); if (l < 2) { u.run = null; } else { u.yaw = turnTo(u.yaw, Math.atan2(dx, dz), 6 * dt); sp = d.speed; } }
      u.m.group.position.y = u.p.y;
    } else if (u.path && u.wp < u.path.length && !u.hold && !(u.delay > 0)) {
      const w = u.path[u.wp], dx = w[0] - u.p.x, dz = w[1] - u.p.z, l = hyp(dx, dz); if (l < 9) { u.wp++; if (u.wp >= u.path.length) { u.arrived = true; } }
      else { u.yaw = turnTo(u.yaw, Math.atan2(dx, dz), 1.1 * dt); const off = Math.abs(wrapPi(Math.atan2(dx, dz) - u.yaw)); sp = (u.spd || d.speed) * clamp(1.2 - off, .2, 1); let near = 99; for (const o of this.all) if (o !== u && o.alive && !o.d.foot && !o.d.air) { const ox = o.p.x - u.p.x, oz = o.p.z - u.p.z, od = hyp(ox, oz); if (od < 17 && ox * Math.sin(u.yaw) + oz * Math.cos(u.yaw) > od * .7) near = od; } if (near < 17) sp *= clamp((near - 10) / 7, 0, 1); }
    }
    if (u.delay > 0) u.delay -= dt; u.sp = damp(u.sp || 0, sp, 2, dt);
    if (u.sp > .2) {
      u.p.x += Math.sin(u.yaw) * u.sp * dt; u.p.z += Math.cos(u.yaw) * u.sp * dt; u.v.set(Math.sin(u.yaw) * u.sp, 0, Math.cos(u.yaw) * u.sp); this.seat(u, 1 - Math.exp(-6 * dt)); this.wheels(u, dt);
    } else u.v.set(0, 0, 0);
  },
  /* Running legs or a dust trail for anything moving on the ground. */
  wheels(u, dt) {
      if (u.d.foot) { u.bob += dt * 13; u.m.group.position.y += Math.abs(Math.sin(u.bob)) * .28; u.m.group.rotation.x = .16; }
      else { u.dust = (u.dust || 0) - dt; if (u.dust < 0 && u.pd < 1500) { u.dust = Main.lowFx ? .4 : .2; const s = World.env.sand; FX.part(u.p.x - Math.sin(u.yaw) * 5, u.p.y + .8, u.p.z - Math.cos(u.yaw) * 5, 0, rand(1, 2.4), 0, { life: 2.6, s0: 1.8, s1: 8, c0: s, c1: s, a: .34, tile: 6, drag: .6, wind: .25, heat: .3 }); } }
  },
  fly(u, dt, t) {
    const P = (u.tg || Player).p, wing = u.d.wing; u.orb += dt * (wing ? .1 : .14) * u.orbS;
    let tx, tz; if (wing) { tx = P.x - Math.sin(Player.byaw) * 10 + Math.cos(Player.byaw + .5) * 130; tz = P.z - Math.cos(Player.byaw) * 10 - Math.sin(Player.byaw + .5) * 130; } else { const R = 330 + 130 * Math.sin(t * .13 + u.bob); tx = P.x + Math.sin(u.orb) * R; tz = P.z + Math.cos(u.orb) * R; if (u.home && hyp(P.x - u.home[0], P.z - u.home[1]) > 1300) { tx = u.home[0] + Math.sin(u.orb) * 200; tz = u.home[1] + Math.cos(u.orb) * 200; } }
    const dx = tx - u.p.x, dz = tz - u.p.z, l = hyp(dx, dz) || 1, sp = Math.min(wing ? 60 : 46, l * .35), wx = dx / l * sp, wz = dz / l * sp; u.v.x = damp(u.v.x, wx, .8, dt); u.v.z = damp(u.v.z, wz, .8, dt); u.p.x += u.v.x * dt; u.p.z += u.v.z * dt;
    u.p.y = damp(u.p.y, Math.max(World.h(u.p.x, u.p.z), World.h(u.p.x + u.v.x * 2, u.p.z + u.v.z * 2)) + u.alt + Math.sin(t * .7 + u.bob) * 3, 1.1, dt);
    const face = wing ? (sp > 14 ? Math.atan2(u.v.x, u.v.z) : Player.byaw) : Math.atan2(P.x - u.p.x, P.z - u.p.z); u.yaw = turnTo(u.yaw, face, 1.2 * dt); this.pose(u, dt);
    if (wing) { u.reT -= dt; if (u.reT < 0 && Game.live) { u.reT = 11 + rand(8); const e = this.enemies().filter(e => !e.d.air && !e.d.foot && !e.obj && e.p.distanceTo(u.p) < 1200); if (e.length) { const q = pick(e); Weapons.missile(u.p.clone(), dirFrom(u.yaw, .1), q, 'hf', 'wing'); Snd.at('missile', u.p.x, u.p.y, u.p.z, .7); if (Math.random() < .4) Game.radio('Talon 2-2', pick(['Rifle!', 'Missile away.', 'Engaging, ' + q.d.name + '.'])); } } }
  },
  /* Banks an aircraft with its motion and spins the rotors. */
  pose(u, dt) {
    const g = u.m.group, f = u.v.x * Math.sin(u.yaw) + u.v.z * Math.cos(u.yaw), r = -u.v.x * Math.cos(u.yaw) + u.v.z * Math.sin(u.yaw);
    g.position.copy(u.p); g.rotation.order = 'YXZ'; g.rotation.set(f * .007, u.yaw, r * .011); u.m.parts.rotor.rotation.y += dt * 31; u.m.parts.tail.rotation.x += dt * 47;
  },
  /* Points turret and gun at a world position; returns true when lined up. */
  aim(u, tx, ty, tz, dt, rate = 1.6) {
    const M = u.m.parts, dx = tx - u.p.x, dz = tz - u.p.z, want = wrapPi(Math.atan2(dx, dz) - u.yaw), el = Math.atan2(ty - u.p.y - 2.5, hyp(dx, dz));
    if (M.turret && u.type !== 'radar') { u.tyaw = turnTo(u.tyaw, want, rate * dt); M.turret.rotation.y = u.tyaw; if (M.gun) M.gun.rotation.x = -(u.gp = damp(u.gp, clamp(el, -.1, 1.3), 4, dt)); return Math.abs(wrapPi(want - u.tyaw)) < .14; }
    if (u.d.foot && !u.run) u.yaw = turnTo(u.yaw, Math.atan2(dx, dz), 4 * dt); return true;
  },
  fight(u, dt, pd, T, los) {
    const d = u.d, P = T.p, k = Game.diff, c = this.centre(u);
    if (d.gun) {
      const G = d.gun, inR = los && pd < G.rng * (u.alarmed ? 1.15 : 1); if (G.radar && inR) T.radarT = .3;
      if (inR) {
        const tof = pd / G.v, aligned = this.aim(u, P.x, P.y, P.z, dt, 2); u.cool -= dt;
        if (u.cool < 0 && aligned && (u.seen > k.react || u.alarmed)) {
          if (u.burst <= 0) { u.burst = G.burst; u.err = [rand(-1, 1), rand(-1, 1), rand(-1, 1)]; }
          u.burst--; u.cool = u.burst > 0 ? 1 / G.rate : G.pause * rand(.8, 1.4) * k.pause;
          /* Bursts walk onto the target: a hovering gunship gets hit, a moving one mostly does not. */
          const walk = u.burst / G.burst, sp = hyp(T.v.x, T.v.z), miss = (pd * .02 + sp * .24) * (.35 + walk) * k.miss, lead = tof * .92;
          const x = P.x + T.v.x * lead + u.err[0] * miss, y = P.y + T.v.y * lead + u.err[1] * miss * .6, z = P.z + T.v.z * lead + u.err[2] * miss;
          const o = d.air ? { x: c.x + Math.sin(u.yaw) * 7, y: c.y - 1, z: c.z + Math.cos(u.yaw) * 7 } : c, dx = x - o.x, dy = y - o.y, dz = z - o.z, l = hyp(dx, dy, dz), s = G.spr;
          Weapons.enemyShot(o, dx / l + rand(-s, s), dy / l + rand(-s, s), dz / l + rand(-s, s), G, u); T.heat = 1;
        }
      } else if (u.burst > 0) u.burst = 0;
    }
    if (d.rpg && los && pd < d.rpg.rng) { this.aim(u, P.x, P.y, P.z, dt); u.reT -= dt; if (u.reT < 0 && u.seen > .8) { u.reT = d.rpg.reload * rand(.8, 1.5) * k.pause; const tof = pd / 130; Weapons.rpg(c, P.x + T.v.x * tof * .8 + rand(-9, 9) * k.miss, P.y + rand(-7, 7), P.z + T.v.z * tof * .8 + rand(-9, 9) * k.miss, d.rpg.dmg); Snd.at('rocket', c.x, c.y, c.z, .7); } }
    if (d.sam) {
      const S = d.sam; u.reT -= dt;
      if (los && pd < S.rng) { this.aim(u, P.x, P.y, P.z, dt); if (u.reT < 0) { u.lockT += dt; if (S.radar) { T.lockWarn = .3; } if (u.lockT > S.lock * k.react * 1.4) { u.lockT = 0; u.reT = S.reload * rand(.9, 1.4) * k.pause; Weapons.sam(c, S, u, T); } } } else u.lockT = Math.max(0, u.lockT - dt * 2);
    }
    if (d.rkt && los && pd < d.rkt.rng) { u.reT -= dt; if (u.reT < 0 && Math.abs(wrapPi(Math.atan2(P.x - u.p.x, P.z - u.p.z) - u.yaw)) < .2) { u.reT = d.rkt.reload * k.pause; for (let i = 0; i < 5; i++) Game.after(i * .16, () => { if (!u.alive) return; const o = this.centre(u); Weapons.rpg({ x: o.x + (i % 2 ? 4 : -4), y: o.y - 1, z: o.z }, P.x + T.v.x * 1.4 + rand(-16, 16), P.y + rand(-10, 10), P.z + T.v.z * 1.4 + rand(-16, 16), 9, 230); Snd.at('rocket', o.x, o.y, o.z, .6); }); } }
  },
  /* Tanks trade fire with the other side so the battle runs with or without you. */
  duel(u, dt) {
    const C = u.d.cannon; if (!C || !Game.live) return; u.ct = (u.ct === undefined ? rand(2, 8) : u.ct) - dt; if (u.ct > 0) return; u.ct = .6;
    let b = null, bd = C.rng; for (const o of this.all) if (o.alive && o.side !== u.side && !o.d.air && !o.d.foot && o.hp < 9000) { const d = o.p.distanceTo(u.p); if (d < bd) { bd = d; b = o; } } if (!b) return;
    u.ct = C.reload * rand(.8, 1.3); const c = this.centre(u).clone(), e = this.centre(b); if (u.m.parts.turret) { u.tyaw = wrapPi(Math.atan2(b.p.x - u.p.x, b.p.z - u.p.z) - u.yaw); if (u.side) u.m.parts.turret.rotation.y = u.tyaw; }
    const ok = Math.random() < .6, a = ok ? 0 : 13; Weapons.shell(c, e.x + rand(-a, a), e.y + (ok ? 0 : rand(-2, 4)), e.z + rand(-a, a), u.side ? C.dmg * .5 : C.dmg * Game.diff.dmg * .6, u); const w = Math.atan2(e.x - c.x, e.z - c.z); FX.part(c.x + Math.sin(w) * 9, c.y + 1, c.z + Math.cos(w) * 9, 0, 0, 0, { life: .14, s0: 3, s1: 7, c0: [1, .9, .6], c1: [1, .5, .2], a: 1, add: 1, tile: 5, heat: 1 }); FX.light(c.x, c.y + 4, c.z, 70, [1.2, .7, .3], .2); Snd.at('boom0', c.x, c.y, c.z, .5, 1.4);
  }
};

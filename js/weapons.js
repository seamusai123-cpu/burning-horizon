'use strict';
/* The gunship's stores, target locking, and every projectile in flight. */
const ICON = {
  gun: '<path d="M3 13h15l3-1.6v6.2L18 16H3zM21 12.2h13q6 .4 9 2.3-3 1.9-9 2.3H21z"/>',
  he: '<path d="M8 11h22q9 .6 13 3.5-4 2.9-13 3.5H8zM1 9l7 3v5l-7 3 2.4-5.5zM12 11v7h2.4v-7z"/>',
  fl: '<path d="M2 4l12 2.4L2 8.8zM17 3l12 2.4L17 7.8zM33 6l12 2.4L33 10.8zM7 13l12 2.4L7 17.8zM23 12l12 2.4L23 16.8zM3 21l12 2.4L3 25.8zM19 20.5l12 2.4L19 25.3zM34 18.5l11 2.4L34 23.3z"/>',
  hf: '<path d="M6 10.5h28q8 .6 11 4-3 3.4-11 4H6zM2 5h5l5 5.5H4zM4 18.5h8L7 24H2zM20 6.5h4l3 4h-7zM20 18.5h7l-3 4h-4z"/>',
  aa: '<path d="M7 12h31l7 2.5-7 2.5H7zM1 7h5l4 5H3zM3 17h7l-4 5H1zM32 8h2.5l2 4H32zM32 17h4.5l-2 4H32z"/>',
  hog: '<path d="M23 2q2.4 2 2.4 8H43q3 0 3 2v2.5l-20.6 1-.6 5.5h4.8v3h-13.2v-3h4.8l-.6-5.5L0 14.5V12q0-2 3-2h17.6q0-6 2.4-8z"/>'
};
const WPN = [
  { id: 'gun', name: '30 mm', full: 'M230 chain gun', max: 600, tip: 'Trucks, gun crews, light armour. Watch the barrel heat.' },
  { id: 'he', name: 'Rockets', full: 'Hydra 70, high explosive', max: 38, tip: 'Area damage. Two at a time while you hold fire.' },
  { id: 'fl', name: 'Flechette', full: 'Hydra 70, flechette', max: 14, tip: 'Bursts short of the target and sweeps troops.' },
  { id: 'hf', name: 'Hellfire', full: 'AGM-114 Hellfire', max: 8, tip: 'Wait for the lock. Kills any tank in one hit.' },
  { id: 'aa', name: 'Stinger', full: 'AIM-92 Stinger', max: 4, tip: 'Heat seeker for helicopters.' },
  { id: 'hog', name: 'A-10 run', full: 'Hog flight on call', max: 2, tip: 'Marks a strip of ground for a gun run.' }
];

const Weapons = {
  shots: [], cur: 0, cool: 0, side: 1, heat: 0, jam: false, lock: null, lockT: 0, locked: false, aim: new V3(), aimD: 0, tgt: null, hogs: [],
  reset() { this.shots = []; this.cur = 0; this.cool = 0; this.heat = 0; this.jam = false; this.lock = null; this.lockT = 0; this.locked = false; this.hogs.forEach(h => Gfx.scene.remove(h.m.group)); this.hogs = []; this.ammo = {}; for (const w of WPN) this.ammo[w.id] = w.max; this.flares = 16; },
  get w() { return WPN[this.cur]; },
  select(i) { if (i === this.cur || i < 0 || i >= WPN.length) return; this.cur = i; this.lock = null; this.lockT = 0; this.locked = false; this.cool = Math.max(this.cool, .15); Snd.ui(1); UI.weapons(); },

  /* Best target near the crosshair within ang radians. */
  near(ang, f) {
    let b = null, s = ang; const o = Gfx.cam.position, D = Player.look;
    for (const u of Units.all) { if (!u.alive || u.side || !f(u)) continue; const c = Units.centre(u), dx = c.x - o.x, dy = c.y - o.y, dz = c.z - o.z, l = hyp(dx, dy, dz), a = Math.acos(clamp((dx * D.x + dy * D.y + dz * D.z) / l, -1, 1)); u.ang = a; u.dist = l; const q = a - Math.min(.02, u.d.r / l * .8) - (u.d.prio ? .008 : 0); if (q < s && l < 2200) { s = q; b = u; } }
    return b;
  },
  track(dt) {
    const o = Gfx.cam.position, D = Player.look, z = Player.zoom ? .45 : 1;
    this.aimD = World.ray(o, D, 2600); const as = Game.assist; this.tgt = this.near((.028 + as * .034) * z, u => u.dist < 1500 || true);
    if (this.tgt && !World.los(o, Units.centre(this.tgt))) this.tgt = null;
    this.aim.copy(o).addScaledVector(D, Math.min(this.aimD, 1600));
    const id = this.w.id;
    if (id === 'hf' || id === 'aa') {
      const ok = id === 'hf' ? u => !u.d.foot : u => u.d.air, cone = (id === 'hf' ? .13 : .2) * (Player.zoom ? .6 : 1);
      if (this.lock && (!this.lock.alive || (Units.centre(this.lock), this.near(9, u => u === this.lock), this.lock.ang > cone * 1.9) || !World.los(o, Units.centre(this.lock)))) { this.lock = null; this.lockT = 0; this.locked = false; }
      const c = this.near(cone, u => ok(u)); if (c && c !== this.lock && World.los(o, Units.centre(c)) && (!this.lock || this.lock.ang > c.ang + .03)) { this.lock = c; this.lockT = 0; this.locked = false; }
      if (this.lock) { this.lockT += dt; const need = id === 'hf' ? .7 : .9; if (!this.locked && this.lockT > need) { this.locked = true; Snd.ui(1); } }
      Snd.tone('lock', id === 'hf' && this.locked, .016); Snd.tone('growl', id === 'aa' && !!this.lock, this.locked ? .07 : .03);
    } else { Snd.tone('lock', false); Snd.tone('growl', false); }
  },
  pylon(s, out = .8) { const y = Player.byaw, f = 1.6; return new V3(Player.p.x - Math.cos(y) * s * 3.6 + Math.sin(y) * f, Player.p.y - 1.9, Player.p.z + Math.sin(y) * s * 3.6 + Math.cos(y) * f); },

  update(dt, trig) {
    this.cool -= dt; this.heat = Math.max(0, this.heat - dt * (this.jam ? .42 : .2)); if (this.jam && this.heat < .25) { this.jam = false; }
    this.track(dt);
    if (Player.alive && Game.live && trig && this.cool <= 0) this.fire(); if (!trig) this.held = false;
    this.fly(dt); this.hogRun(dt);
  },
  fire() {
    const id = this.w.id, A = this.ammo;
    if (A[id] < 1) { if (!this.held) { this.held = true; Snd.ui(0); HUD.note(this.w.name + ' empty. Rearm at the FARP.', 1.6); UI.empty(id); } this.cool = .3; return; }
    if (id === 'gun') {
      if (this.jam) return; this.cool = 1 / 10.5; A.gun--; this.heat += .021; if (this.heat >= 1) { this.jam = true; HUD.note('Gun overheated. Let it cool.', 1.8); }
      const y = Player.byaw, o = new V3(Player.p.x + Math.sin(y) * 2.5, Player.p.y - 2.6, Player.p.z + Math.cos(y) * 2.5), V = 640, t = this.tgt && this.tgt.dist < 1500 ? this.tgt : null; let a = this.aim;
      if (t) { const c = Units.centre(t), tof = c.distanceTo(o) / V; a = new V3(c.x + t.v.x * tof, c.y + t.v.y * tof, c.z + t.v.z * tof); }
      const d = a.clone().sub(o).normalize(), s = .0042 + this.heat * .003; d.x += rand(-s, s); d.y += rand(-s, s) * .8; d.z += rand(-s, s);
      if (Coop.on) Coop.guns.push(d.x, d.y, d.z);
      this.shots.push({ k: 'gun', p: o, v: d.multiplyScalar(V), life: 3.2, dmg: 15, c: [1, .42, .16], w: .13, len: 13, by: 'player' });
      Player.stats.shots++; Snd.play('gun', .55, rand(.94, 1.06)); FX.kick(.05); Player.muzzle = 1; FX.part(o.x + d.x * .012, o.y + .1, o.z + d.z * .012, Player.v.x, 0, Player.v.z, { life: .06, s0: 1, s1: 1.9, c0: [1, .85, .5], c1: [1, .5, .2], a: .8, add: 1, tile: 5, heat: 1 }); FX.light(o.x, o.y, o.z, 34, [.8, .5, .2], .07); UI.buzz(8);
    } else if (id === 'he' || id === 'fl') {
      this.cool = id === 'he' ? .19 : .4; A[id]--; this.side *= -1; const o = this.pylon(this.side); let a = this.aim; if (this.tgt && this.tgt.dist < 1300) { const c = Units.centre(this.tgt), tof = c.distanceTo(o) / 260; a = new V3(c.x + this.tgt.v.x * tof, this.tgt.d.air ? c.y : World.h(c.x, c.z) + .5, c.z + this.tgt.v.z * tof); }
      const D = a.distanceTo(o), d = a.clone().sub(o).normalize(), s = id === 'he' ? .0095 : .006; d.x += rand(-s, s); d.y += rand(-s, s) * .6; d.z += rand(-s, s);
      if (Coop.on) Coop.fired(id, d, this.side, Math.round(D));
      this.shots.push({ k: id, p: o, v: d.clone().multiplyScalar(150), acc: 300, vmax: 340, life: 6, dmg: id === 'he' ? 95 : 0, r: 12, burst: id === 'fl' ? Math.max(40, D - 85) : 0, fl: 0, aim: a.clone(), by: 'player', motor: 1.1, c: [1, .75, .4], w: .3, len: 4 });
      Player.stats.shots++; Snd.play('rocket', .75, rand(.9, 1.1), this.side * -.5); FX.kick(.13); FX.light(o.x, o.y, o.z, 50, [1.1, .7, .35], .16); this.puff(o, d); UI.buzz(18);
    } else if (id === 'hf') {
      this.cool = 1.1; if (this.held) return; this.held = true; A.hf--; this.side *= -1; const o = this.pylon(this.side), m = this.missile(o, Player.look.clone().add(new V3(0, .16, 0)).normalize(), this.locked ? this.lock : null, 'hf', 'player'); Main.watch(m); if (Coop.on) Coop.fired('hf', m.v.clone().normalize(), this.side, m.tgt ? m.tgt.id : 0);
      Player.stats.shots++; Snd.play('missile', .9, 1, this.side * -.5); FX.kick(.22); FX.light(o.x, o.y, o.z, 60, [1.3, .8, .4], .3); this.puff(o, Player.look); UI.buzz(35); if (!this.locked) HUD.note('No lock. Missile follows your crosshair.', 1.8);
    } else if (id === 'aa') {
      if (this.held) return; this.held = true; if (!this.locked) { this.cool = .3; HUD.note(this.lock ? 'Seeker is locking. Hold steady.' : 'No aircraft in the seeker circle.', 1.4); this.held = true; return; }
      this.cool = .9; A.aa--; this.side *= -1; const o = this.pylon(this.side * 1.4), m = this.missile(o, Player.look, this.lock, 'aa', 'player'); Main.watch(m); if (Coop.on) Coop.fired('aa', m.v.clone().normalize(), this.side, this.lock.id); Player.stats.shots++; Snd.play('missile', .8, 1.3, this.side * -.6); FX.kick(.15); this.puff(o, Player.look); UI.buzz(30);
    } else if (id === 'hog') {
      if (this.held) return; this.held = true; if (this.aimD > 2400) { HUD.note('Aim at the ground to mark a strike.', 1.6); return; } this.cool = 3; A.hog--; const p = new V3().copy(Gfx.cam.position).addScaledVector(Player.look, this.aimD), y = Player.yaw + .55;
      Game.radio('Hog 1-1', pick(['Tally your mark. In hot, keep clear.', 'Hog is rolling in from the south.', 'I see it. Guns, guns, guns in five seconds.'])); this.callHog(p, y); if (Coop.on) Coop.fired('hog', p, y); UI.buzz(20);
    }
    UI.ammo();
  },
  callHog(p, y, ghost = false) { FX.part(p.x, p.y + 3, p.z, 0, 6, 0, { life: 9, s0: 3, s1: 15, c0: [.95, .25, .12], c1: [.7, .3, .22], a: .8, tile: 1, drag: .4, heat: .6 }); const m = ModelBank.make('hog', 1.7, { shadow: false }); Gfx.scene.add(m.group); this.hogs.push({ m, p, y, t: -5, n: 0, ghost }); m.group.visible = false; },
  puff(o, d) { for (let i = 0; i < 4; i++) FX.part(o.x - d.x * i * 1.5, o.y, o.z - d.z * i * 1.5, Player.v.x * .6 - d.x * 6, rand(1), Player.v.z * .6 - d.z * 6, { life: .8, s0: .8, s1: 3.6, c0: [.95, .9, .84], c1: [.8, .78, .75], a: .4, tile: i % 2, drag: 2, heat: .7 }); },
  missile(p, d, tgt, k, by) { const m = { k, p: p.clone(), v: d.clone().normalize().multiplyScalar(k === 'aa' ? 120 : 75), sp: k === 'aa' ? 120 : 75, vmax: k === 'aa' ? 330 : 250, acc: k === 'aa' ? 260 : 130, life: k === 'aa' ? 7 : 12, tgt, turn: k === 'aa' ? 3.6 : 2.5, dmg: k === 'aa' ? 330 : 430, r: k === 'aa' ? 10 : 13, by, trail: 0, loft: k === 'hf', c: [1, .8, .5], w: .45, len: 3 }; this.shots.push(m); return m; },
  enemyShot(o, dx, dy, dz, G, u) { if (this.shots.length > 230) return; const l = hyp(dx, dy, dz); if (Coop.host) Coop.tracers.push(u.id, dx / l, dy / l, dz / l); this.shots.push({ k: 'e', p: new V3(o.x, o.y, o.z), v: new V3(dx / l * G.v, dy / l * G.v, dz / l * G.v), life: 2.6, dmg: G.dmg, c: G.col, w: G.w, len: 15, by: 'enemy', src: u }); if (u.pd < 1500) { Snd.at('gun', o.x, o.y, o.z, .3, .8); if (Math.random() < .5) FX.part(o.x, o.y + 1, o.z, 0, 0, 0, { life: .07, s0: 1.4, s1: 2.4, c0: [1, .9, .6], c1: [1, .6, .2], a: 1, add: 1, tile: 5, heat: 1 }); } },
  rpg(o, x, y, z, dmg, sp = 130) { if (Coop.host) Coop.send(['rpg', ...[o.x, o.y, o.z, x, y, z].map(v => +v.toFixed(1)), dmg, sp]); const v = new V3(x - o.x, y - o.y, z - o.z).normalize().multiplyScalar(sp); this.shots.push({ k: 'rpg', p: new V3(o.x, o.y, o.z), v, life: 5, dmg, by: 'enemy', trail: 0, c: [1, .6, .3], w: .3, len: 3 }); },
  shell(o, x, y, z, dmg, u) { const v = new V3(x - o.x, y - o.y, z - o.z), l = v.length(); v.multiplyScalar(420 / l); this.shots.push({ k: 'shell', p: o, v, life: l / 420 + .05, dmg, by: u.side ? 'ally' : 'enemy', c: u.side ? AMBER : GREEN, w: .22, len: 14, side: u.side, src: u }); },
  sam(o, S, u, T = Player, sid = Coop.on ? ++Coop.sid : 0) { if (Coop.host) Coop.send(['sam', sid, u.id, T === Mate ? 1 : 0, ...[o.x, o.y, o.z].map(v => +v.toFixed(1))]); const v = new V3().copy(T.p).sub(o).normalize(); v.y += .5; v.normalize(); this.shots.push({ k: 'sam', p: new V3(o.x, o.y + 2, o.z), v: v.multiplyScalar(60), sp: 60, vmax: 190, acc: 95, life: 13, turn: 1.25, dmg: S.dmg, S, by: 'enemy', trail: 0, c: [1, .85, .6], w: .5, len: 4, tgt: T, sid, src: u }); Snd.at('missile', o.x, o.y, o.z, 1.1); for (let i = 0; i < 6; i++) FX.dustKick(o.x + rand(-4, 4), o.z + rand(-4, 4), 1.6); if (T === Player) { Player.heat = 1; Game.missileCall(o); } },

  dropFlares() {
    if (this.flares <= 0) { HUD.note('No flares left. Rearm at the FARP.', 1.5); return; } if (this.flT > UNI.uTime.value) return; this.flT = UNI.uTime.value + 1.1; this.flares--; UI.ammo(); UI.buzz(12); if (Coop.on) Coop.fired('flare', Player.v);
    for (let i = 0; i < 6; i++) Game.after(i * .09, () => { const s = i % 2 ? 1 : -1, y = Player.byaw; Snd.play('flare', .4, rand(.9, 1.1), -s * .5); const vx = -Math.cos(y) * s * rand(18, 30) - Math.sin(y) * 9 + Player.v.x, vz = Math.sin(y) * s * rand(18, 30) - Math.cos(y) * 9 + Player.v.z; this.shots.push({ k: 'flare', p: Player.p.clone().add(new V3(0, -2, 0)), v: new V3(vx, rand(2, 8), vz), life: 2.8, by: 'player', trail: 0 }); FX.light(Player.p.x, Player.p.y, Player.p.z, 90, [1.1, .8, .5], .4); });
    for (const m of this.shots) if (m.k === 'sam' && !m.fooled && m.tgt === Player) { const d = m.p.distanceTo(Player.p); if (d < 950 && Math.random() < m.S.flare * (d < 120 ? .6 : 1)) Game.after(rand(.15, .5), () => { m.fooled = true; m.off = new V3(rand(-60, 60), -40, rand(-60, 60)); if (Coop.on) Coop.send(['fool', m.sid]); }); }
  },

  fly(dt) {
    const S = this.shots, T = FX._t || (FX._t = new V3()), old = new V3();
    for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i]; s.life -= dt; let end = s.life <= 0; old.copy(s.p);
      if (s.k === 'flare') { s.v.multiplyScalar(Math.exp(-dt * .9)); s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); FX.part(s.p.x, s.p.y, s.p.z, 0, 0, 0, { life: .09, s0: 2, s1: 1.4, c0: [1, .95, .8], c1: [1, .8, .5], a: 1, add: 1, tile: 3, heat: 1 }); if ((s.trail -= dt) < 0) { s.trail = .06; FX.part(s.p.x, s.p.y, s.p.z, 0, .5, 0, { life: 1.5, s0: .7, s1: 3.2, c0: [.95, .93, .9], c1: [.75, .74, .72], a: .45, tile: 0, heat: .7 }); } if (end) S.splice(i, 1); continue; }
      if (s.tgt || s.k === 'hf' || s.k === 'aa' || s.k === 'sam') {
        s.sp = Math.min(s.vmax, s.sp + s.acc * dt); T.copy(s.ghost ? Mate.aim : this.aim);
        if (s.k === 'sam') { const G = s.tgt; if (s.fooled) T.copy(G.p).add(s.off); else { const d = s.p.distanceTo(G.p); T.copy(G.p).addScaledVector(G.v, clamp(d / s.vmax, 0, 2) * .8); if (G === Player) { Player.inbound = Math.min(Player.inbound, d); Player.inDir = s.p; } } }
        else if (s.tgt && s.tgt.alive) { const c = Units.centre(s.tgt), tof = c.distanceTo(s.p) / s.sp; T.set(c.x + s.tgt.v.x * tof, c.y + s.tgt.v.y * tof, c.z + s.tgt.v.z * tof); s.last = T.clone(); } else if (s.last) T.copy(s.last);
        if (s.loft) { const d = hyp(T.x - s.p.x, T.z - s.p.z); T.y += clamp((d - 90) * .22, 0, 75); }
        T.sub(s.p).normalize(); const c = s.v.clone().normalize(), a = Math.acos(clamp(c.dot(T), -1, 1)), k = a < .001 ? 1 : Math.min(1, s.turn * (s.fooled ? .7 : 1) * dt / a); c.lerp(T, k).normalize(); s.v.copy(c).multiplyScalar(s.sp);
      } else if (s.acc) { const l = Math.min(s.vmax, s.v.length() + s.acc * dt); s.v.setLength(l); s.motor -= dt; }
      if (s.k === 'gun') s.v.y -= 6 * dt;
      s.p.addScaledVector(s.v, dt); s.fl = (s.fl || 0) + s.v.length() * dt;
      const sp = s.v.length(), L = Math.min(s.len, s.fl); if (s.k !== 'hf' || s.p.distanceTo(Player.p) > 6) FX.streak(T.copy(s.p).addScaledVector(s.v, -L / sp), s.p, s.c, s.w);
      if (s.trail !== undefined || s.motor > 0) { s.trail = (s.trail || 0) - dt; if (s.trail < 0) { const big = s.k === 'hf' || s.k === 'sam' || s.k === 'aa'; s.trail = big ? .028 : .035; FX.part(s.p.x - s.v.x / sp * 2, s.p.y - s.v.y / sp * 2, s.p.z - s.v.z / sp * 2, rand(-.5, .5), rand(.5), rand(-.5, .5), { life: big ? 2 : .9, s0: big ? .7 : .45, s1: big ? 3.4 : 2, c0: [1, .95, .88], c1: [.8, .78, .75], a: big ? .55 : .4, tile: i % 2, wind: .1, heat: .8 }); } }

      if (s.k === 'fl' && s.fl > s.burst) { this.flechette(s); S.splice(i, 1); continue; }
      if (s.by === 'enemy' && s.k !== 'shell') {
        const R = s.k === 'e' ? 3.6 : s.k === 'sam' ? 9 : 6;
        /* A missile after the other player: only their phone decides the damage. */
        if (s.tgt === Mate) { if (this.segDist(old, s.p, Mate.p) < R) { FX.boom(s.p.x, s.p.y, s.p.z, .8); S.splice(i, 1); continue; } }
        else if (this.segDist(old, s.p, Player.p) < R) { if (s.k === 'e') Player.damage(s.dmg, s.src && s.src.p); else { Player.damage(s.dmg, old); FX.boom(s.p.x, s.p.y, s.p.z, .8); } S.splice(i, 1); continue; }
      } else if (s.k !== 'shell' || true) {
        let hit = null, bd = 1e9; for (const u of Units.all) { if (!u.alive || u === s.src || (s.by === 'enemy' && !u.side) || (s.by !== 'enemy' && u.side && s.by !== 'player') || u.d.wing) continue; if (s.k === 'sam') continue; const c = Units.centre(u), r = u.d.r * (s.k === 'gun' ? 1 : 1.05); if (Math.abs(c.x - s.p.x) > r + sp * dt || Math.abs(c.z - s.p.z) > r + sp * dt) continue; if (this.segDist(old, s.p, c) < r) { const d = c.distanceToSquared(old); if (d < bd) { bd = d; hit = u; } } }
        if (hit) { this.impact(s, hit, Units.centre(hit)); S.splice(i, 1); continue; }
      }
      const gy = World.h(s.p.x, s.p.z); if (s.p.y < gy || World.solidAt(s.p.x, s.p.y, s.p.z)) { const y0 = World.h(old.x, old.z), f = clamp((old.y - y0) / Math.max(.01, (old.y - y0) - (s.p.y - gy)), 0, 1); if (s.p.y < gy) { s.p.lerpVectors(old, s.p, f); s.p.y = World.h(s.p.x, s.p.z) + .2; } this.impact(s, null, s.p); S.splice(i, 1); continue; }
      if (end) { if (s.k === 'sam' || s.k === 'hf' || s.k === 'aa') FX.boom(s.p.x, s.p.y, s.p.z, .7); S.splice(i, 1); }
    }
  },
  segDist(a, b, c) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz, t = l ? clamp(((c.x - a.x) * dx + (c.y - a.y) * dy + (c.z - a.z) * dz) / l, 0, 1) : 0; return hyp(a.x + dx * t - c.x, a.y + dy * t - c.y, a.z + dz * t - c.z); },
  /* Counts a shot as a hit if it damaged at least one enemy, however many it touched. */
  impact(s, u, c) { const n = Units.dmgN; Units.mute = !!s.ghost; this.strike(s, u, c); Units.mute = false; if (s.by === 'player' && Units.dmgN > n) Player.stats.hits++; },
  strike(s, u, c) {
    const p = s.p; if (s.dead) return; s.dead = true;
    if (s.k === 'gun') { if (u) { FX.sparks(p.x, p.y, p.z, u.d.arm === 'heavy' ? 5 : 3, 12); Units.hit(u, s.dmg, 'gun'); if (Math.random() < .4) Snd.at('hit', p.x, p.y, p.z, .3, rand(.8, 1.3)); } else { FX.dustKick(p.x, p.z, 1); if (Math.random() < .4) FX.sparks(p.x, p.y, p.z, 2, 8); } Units.splash(p.x, p.y, p.z, 5, 7, 'gun', 'player', u); if (Math.random() < .3) FX.light(p.x, p.y + 2, p.z, 24, [.9, .5, .2], .08); return; }
    if (s.k === 'e') { if (Math.random() < .3) FX.dustKick(p.x, p.z, .7); if (u) Units.hit(u, s.dmg, 'gun', 'enemy'); return; }
    if (s.k === 'he') { FX.boom(p.x, p.y, p.z, 1.05); if (u) Units.hit(u, s.dmg, 'he'); Units.splash(p.x, p.y, p.z, s.r, s.dmg * .75, 'he', 'player', u); return; }
    if (s.k === 'fl') { this.flechette(s); return; }
    if (s.k === 'hf' || s.k === 'aa') { FX.boom(p.x, p.y, p.z, s.k === 'hf' ? 1.7 : 1.1); const by = s.by === 'wing' ? 'wing' : 'player'; if (u) Units.hit(u, s.dmg, s.k, by); Units.splash(p.x, p.y, p.z, s.r, s.dmg * .3, 'blast', by, u); return; }
    if (s.k === 'shell') { if (u) Units.hit(u, s.dmg, 'shell', s.by); FX.boom(p.x, p.y, p.z, .8); return; }
    FX.boom(p.x, p.y, p.z, s.k === 'rpg' ? .7 : 1.1); if (u && s.k === 'rpg') Units.hit(u, 40, 'he', 'enemy');
  },
  flechette(s) {
    const d = s.v.clone().normalize(), o = s.p; FX.part(o.x, o.y, o.z, d.x * 9, d.y * 9, d.z * 9, { life: 1.4, s0: 1.4, s1: 5.5, c0: [.85, .2, .12], c1: [.7, .32, .26], a: .75, tile: 0, drag: 2, heat: .8 }); Snd.at('pop', o.x, o.y, o.z, .6, 1.6); const a = s.aim, g = World.h(a.x, a.z), air = a.y - g > 9;
    const land = () => { const n = Units.dmgN; Units.mute = !!s.ghost; if (!air) for (let i = 0; i < 26; i++) { const t = rand(TAU), r = Math.sqrt(Math.random()) * 25; FX.dustKick(a.x + Math.sin(t) * r, a.z + Math.cos(t) * r, .5); } Units.splash(a.x, air ? a.y : g + 1, a.z, 29, 34, 'fl', 'player'); Units.mute = false; if (Units.dmgN > n) Player.stats.hits++; };
    for (let i = 0; i < 9; i++) { const t = new V3(a.x + rand(-24, 24), g, a.z + rand(-24, 24)); FX.streak(o, o.clone().lerp(t, .5), [1, .9, .8], .05); } Game.after(o.distanceTo(a) / 420, land);
  },
  hogRun(dt) {
    for (let i = this.hogs.length - 1; i >= 0; i--) {
      const h = this.hogs[i], g = h.m.group; if (h.t < -2.6 && h.t + dt >= -2.6) Snd.play('jet', .8); h.t += dt; const s = Math.sin(h.y), c = Math.cos(h.y), d = h.t * 125, x = h.p.x + s * (d - 170), z = h.p.z + c * (d - 170), alt = 62 + Math.max(0, h.t - .8) ** 2 * 11 + Math.max(0, -h.t) * 12; g.visible = h.t > -4.6; g.position.set(x, World.h(h.p.x, h.p.z) + alt, z); g.rotation.order = 'YXZ'; g.rotation.set(h.t < .8 ? .12 : -.32, h.y, h.t > 1.6 ? -.7 : 0);
      if (h.t > -1.1 && h.t < 1.2) {
        if (!h.snd) { h.snd = true; Snd.at('hog', h.p.x, h.p.y, h.p.z, 1.5, 1, 420); } h.n += dt * 30; const k = (h.t + 1.1) / 2.3, o = { x: x + s * 13, y: g.position.y - 1, z: z + c * 13 };
        while (h.n > 1) { h.n--; const along = lerp(-105, 105, k) + rand(-9, 9), ac = rand(-8, 8), px = h.p.x + s * along + c * ac, pz = h.p.z + c * along - s * ac, py = World.h(px, pz); FX.streak(o, new V3(lerp(o.x, px, rand(.3, .9)), lerp(o.y, py, .7), lerp(o.z, pz, .7)), [1, .7, .35], .2); FX.dustKick(px, pz, 2); if (Math.random() < .3) FX.boom(px, py + .5, pz, .55, { quiet: Math.random() < .6 }); Units.mute = h.ghost; Units.splash(px, py + 1, pz, 10, 34, 'hog', 'player'); Units.mute = false; } FX.kick(.02);
      } else if (h.t > 1.8 && h.t < 3 && Math.random() < dt * 14) this.shots.push({ k: 'flare', p: g.position.clone(), v: new V3(rand(-14, 14), -6, rand(-14, 14)), life: 2, by: 'player', trail: 0 });
      if (h.t > 9) { Gfx.scene.remove(g); this.hogs.splice(i, 1); }
    }
  }
};

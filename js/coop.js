'use strict';
/* Two-player Free hunt. The host's phone runs the enemies and the waves. Each phone flies its own Apache and
   judges its own hits, both given and taken, so aiming and dodging feel the same as flying alone.
   Events that must arrive (spawns, kills, missiles) go over Net.sure as JSON; positions and tracers go over
   Net.fast in one small binary packet about 30 times a second. */
const Mate = {
  p: new V3(), v: new V3(), look: new V3(0, 0, 1), aim: new V3(), net: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, byaw: 0, hp: 100, alive: true, safe: false, score: 0, heat: 0, lockWarn: 0, radarT: 0, m: null,
  get name() { return Net.role === 'host' ? 'Talon 2-2' : 'Talon 2-1'; },
  reset(x, z) { const y = World.h(x, z) + 34; this.p.set(x, y, z); this.net = { x, y, z }; this.v.set(0, 0, 0); this.yaw = this.byaw = N_; this.pitch = 0; this.hp = 100; this.alive = true; this.safe = false; this.score = 0; this.lockWarn = 0; this.crashed = false; this.drop(); this.m = ModelBank.make('apache', 1.4); Gfx.scene.add(this.m.group); },
  drop() { if (!this.m) return; Gfx.scene.remove(this.m.group); this.m.mat.dispose(); if (this.m.shadowMat) this.m.shadowMat.dispose(); this.m = null; },
  tick(dt) {
    const p = this.p, v = this.v, n = this.net; n.x += v.x * dt; n.y += v.y * dt; n.z += v.z * dt; p.addScaledVector(v, dt); if (hyp(n.x - p.x, n.y - p.y, n.z - p.z) > 60) p.set(n.x, n.y, n.z); else { const k = 1 - Math.exp(-9 * dt); p.x += (n.x - p.x) * k; p.y += (n.y - p.y) * k; p.z += (n.z - p.z) * k; }
    this.lockWarn = Math.max(0, this.lockWarn - dt); if (!this.m) return; const g = this.m.group, U = this.m.mat.uniforms; this.byaw = turnTo(this.byaw, this.nyaw === undefined ? this.byaw : this.nyaw, 4 * dt); dirFrom(this.yaw, this.pitch, this.look);
    const f = v.x * Math.sin(this.byaw) + v.z * Math.cos(this.byaw), r = -v.x * Math.cos(this.byaw) + v.z * Math.sin(this.byaw); g.position.copy(p); g.rotation.order = 'YXZ'; g.rotation.set(f * .006, this.byaw, r * .009); this.m.parts.rotor.rotation.y += dt * (this.alive ? 31 : 9); this.m.parts.tail.rotation.x += dt * 47;
    const pd = p.distanceTo(Player.p), on = pd < 750 && World.env.shade !== 0 && !UNI.uThermal.value; for (const s of this.m.shadows) s.visible = on; const S = this.m.shadowMat.uniforms; S.uBase.value.set(p.x, World.h(p.x, p.z), p.z); World.normal(p.x, p.z, S.uPN.value); U.uBurn.value = this.alive ? 0 : .7;
    if ((!this.alive || this.hp < 30) && !this.crashed && Math.random() < dt * (this.alive ? 12 : 40)) FX.part(p.x, p.y, p.z, 0, 2, 0, { life: 1.8, s0: 2, s1: 8, c0: [1, .5, .2], c1: [.12, .1, .1], a: .8, add: .5, add1: 0, tile: 0, heat: .8 });
    if (!this.alive && !this.crashed && p.y < World.h(p.x, p.z) + 5) { this.crashed = true; FX.boom(p.x, p.y, p.z, 2.6); }
  }
};

const Coop = {
  on: false, host: false, guest: false, run: false, over: false, built: false, ready: false, match: 0, ids: new Map(), nid: 0, sid: 0, q: [], out: [], guns: [], tracers: [], acc: 0, seq: 0, last: -1, downT: 0, diff: '', rx: 0, dv: new DataView(new ArrayBuffer(4096)),

  /* ---- match set-up ---- */
  start() { if (!Net.up || Net.role !== 'host' || this.on) return; HUNT.roll(); this.match = this.match + 1 & 255; this.send(['start', this.match, HUNT.env, HUNT.seed, HUNT.oil, Game.diffName]); this.prep(true, Game.diffName); },
  prep(host, diff) {
    Duo.tok++; Object.assign(this, { on: true, run: true, host, guest: !host, diff, over: false, built: false, ready: false, nid: 0, sid: 0, q: [], guns: [], tracers: [], seq: 0, last: -1, downT: 0, acc: 0, turn: 0 }); this.ids.clear(); const m = this.match;
    Game.m = HUNT; Game.playing = Game.live = Game.showHud = false; UI.go('loading'); $('lname').textContent = 'Free hunt, two players';
    setTimeout(() => {
      if (!this.on || m !== this.match) return; Game.build(HUNT); const x = host ? -35 : 35; Player.reset(x, 260, N_); Mate.reset(-x, 260); Game.from = Player.p.clone(); this.built = true;
      if (host) this.go(); else { this.send(['ready', m]); const q = this.q; this.q = []; for (const e of q) this.event(e); }
    }, 60);
  },
  /* The host waits for the guest's map before anything moves. */
  go() { if (!this.on || !this.built || (this.host && !this.ready)) return; if (this.host) this.send(['go']); UI.go('play'); Input.clear(); Game.playing = Game.live = Game.showHud = true; Main.last = 0; this.fresh = performance.now(); },
  end() { this.on = this.host = this.guest = false; Mate.drop(); for (const u of Units.all) u.tg = null; },
  /* Leaving on purpose from the pause menu. */
  quit() { const pc = Net.pc; this.send(['bye']); this.flush(); this.end(); setTimeout(() => { if (Net.pc === pc) Net.close(); }, 200); },
  lost(why) {
    if (!this.on) { if (UI.now === 'end' && this.run) UI.duoEnd(why); else if (UI.now === 'duo') Duo.fail(why); return; }
    const host = this.host, name = Mate.name, play = Game.playing || UI.now === 'pause'; this.end();
    if (!play) { this.run = false; Game.toMenu('duo'); Duo.fail(why); return; }
    if (host && Player.alive && !this.over) { HUD.note(`${name} is gone. You are on your own.`, 5); $('pmission').textContent = `${name} is gone. You can carry on alone.`; return; }
    Game.ended = true; Game.finish(false, why);
  },

  /* ---- sending ---- */
  send(e) { if (!this.out.length) queueMicrotask(() => this.flush()); this.out.push(e); },
  flush() { if (!this.out.length) return; const s = JSON.stringify(this.out); this.out = []; Net.send(false, s); },
  spawned(u) { u.id = ++this.nid; this.ids.set(u.id, u); this.send(['s', u.id, u.type, +u.p.x.toFixed(1), +u.p.z.toFixed(1), +u.yaw.toFixed(3), u.obj || '', Math.round(u.alt || 0)]); },
  fired(k, d, a, b) { const r = v => +v.toFixed(4); this.send(['f', k, r(d.x), r(d.y), r(d.z), a, b]); },
  packet() {
    const D = this.dv, P = Player; let i = 0; const u8 = v => { D.setUint8(i, v); i++; }, u16 = v => { D.setUint16(i, v); i += 2; }, i16 = v => { D.setInt16(i, clamp(Math.round(v), -32767, 32767)); i += 2; }, i8 = v => { D.setInt8(i, clamp(Math.round(v), -127, 127)); i++; }, f32 = v => { D.setFloat32(i, v); i += 4; }, vec = (a, j) => { i16(a[j] * 32000); i16(a[j + 1] * 32000); i16(a[j + 2] * 32000); };
    u8(3); u8(this.match); u16(this.seq = this.seq + 1 & 65535); f32(P.p.x); f32(P.p.y); f32(P.p.z); i16(P.v.x * 100); i16(P.v.y * 100); i16(P.v.z * 100); i16(wrapPi(P.yaw) * 1e4); i16(P.pitch * 1e4); i16(wrapPi(P.byaw) * 1e4); u8(clamp(Math.ceil(P.hp), 0, 100)); u8((P.safe ? 1 : 0) | (Mate.lockWarn > 0 ? 2 : 0)); D.setUint32(i, Math.max(0, Game.score)); i += 4;
    const g = this.guns, n = Math.min(12, g.length / 3); u8(n); for (let k = 0; k < n; k++) vec(g, k * 3); this.guns = [];
    if (this.host) {
      const t = this.tracers, m = Math.min(40, t.length / 4); u8(m); for (let k = 0; k < m; k++) { u16(t[k * 4]); vec(t, k * 4 + 1); } this.tracers = [];
      if (this.seq & 1) { const L = Units.all.filter(u => u.id && u.alive), c = Math.min(45, L.length); u8(c); for (let k = 0; k < c; k++) { const u = L[(this.turn + k) % L.length], v = u.d.air || u.sp > .2 ? u.v : { x: 0, z: 0 }; u16(u.id); i16(u.p.x * 10); i16(u.p.z * 10); i16(u.p.y * 10); i16(wrapPi(u.yaw) * 1e4); i16(wrapPi(u.tyaw) * 1e4); i8(u.gp * 80); u8(clamp(Math.ceil(u.hp / u.d.hp * 255), 1, 255)); i8(v.x * 2); i8(v.z * 2); } this.turn = L.length > 45 ? (this.turn + 45) % L.length : 0; } else u8(0);
    }
    Net.send(true, D.buffer.slice(0, i));
  },

  /* ---- receiving ---- */
  msg(fast, d) {
    this.rx = performance.now();
    if (!fast) { if (typeof d !== 'string' || d[0] !== '[') return false; let L; try { L = JSON.parse(d); } catch (e) { return true; } for (const e of L) if (Array.isArray(e)) this.event(e); return true; }
    if (!d.byteLength) return false; const D = new DataView(d), k = D.getUint8(0); if (k === 9) return true; if (k !== 3) return false;
    if (this.on && this.built && D.getUint8(1) === this.match) try { this.state(D); } catch (e) { /* cut short: the next one follows in 33 ms */ } return true;
  },
  state(D) {
    let i = 2; const u8 = () => D.getUint8(i++), u16 = () => { i += 2; return D.getUint16(i - 2); }, i16 = () => { i += 2; return D.getInt16(i - 2); }, i8 = () => D.getInt8(i++), f32 = () => { i += 4; return D.getFloat32(i - 4); }, vec = () => [i16() / 32000, i16() / 32000, i16() / 32000];
    const seq = u16(); if (this.last >= 0 && ((seq - this.last) & 65535) > 32767) return; this.last = seq; this.fresh = performance.now(); if (!Game.playing) return;
    const M = Mate, x = f32(), y = f32(), z = f32(); if (!isFinite(x + y + z)) return; M.net = { x, y, z }; M.v.set(i16() / 100, i16() / 100, i16() / 100); M.yaw = i16() / 1e4; M.pitch = i16() / 1e4; M.nyaw = i16() / 1e4; M.hp = u8(); const f = u8(); M.safe = !!(f & 1); if (f & 2 && this.guest) Player.lockWarn = .3; M.score = D.getUint32(i); i += 4;
    for (let n = u8(); n > 0; n--) this.ghostGun(vec());
    if (!this.guest) return;
    for (let n = u8(); n > 0; n--) { const u = this.ids.get(u16()), v = vec(); if (!u || !u.alive || !u.d.gun) continue; const c = Units.centre(u); Weapons.enemyShot(u.d.air ? { x: c.x + Math.sin(u.yaw) * 7, y: c.y - 1, z: c.z + Math.cos(u.yaw) * 7 } : c, v[0], v[1], v[2], u.d.gun, u); if (u.pd < 1000) Player.heat = 1; }
    for (let n = u8(); n > 0; n--) { const u = this.ids.get(u16()), s = { x: i16() / 10, z: i16() / 10, y: i16() / 10, yaw: i16() / 1e4, tyaw: i16() / 1e4, gp: i8() / 80, hp: u8() / 255, vx: i8() / 2, vz: i8() / 2 }; if (!u || !u.alive) continue; if (!u.net) { u.p.set(s.x, u.d.air ? s.y : u.p.y, s.z); u.yaw = s.yaw; } u.net = s; u.hp = Math.max(1, s.hp * u.d.hp); }
  },
  event(e) {
    const k = e[0], n = v => Number.isFinite(v) ? v : 0;
    if (k === 'start') { if (Net.role !== 'guest' || !ENVS[e[2]] || (UI.now !== 'duo' && UI.now !== 'end')) return; this.match = n(e[1]) & 255; HUNT.env = e[2]; HUNT.seed = n(e[3]); HUNT.oil = Array.isArray(e[4]) ? e[4].slice(0, 12).map(w => [n(w[0]), n(w[1])]) : null; this.prep(false, DIFF[e[5]] ? e[5] : 'pilot'); return; }
    if (k === 'bye') { this.lost(`${Mate.name} left the game.`); Net.close(); return; }
    if (!this.on) return; if (k === 'ready') { if (this.host && e[1] === this.match) { this.ready = true; this.go(); } return; }
    if (!this.built) { this.q.push(e); return; }
    if (k === 'go') { if (this.guest) this.go(); return; }
    if (k === 'pause') { Game.pause(true); return; } if (k === 'resume') { if (UI.now === 'pause') Game.resume(true); return; }
    if (k === 'down') { Mate.alive = false; HUD.note(`${Mate.name} is down. Stay alive until they are back.`, 3.5); return; }
    if (k === 'up') { Mate.alive = true; Mate.crashed = false; Mate.hp = 100; HUD.note(`${Mate.name} is back in the air`, 2.5); return; }
    if (k === 'f') { this.ghostFire(e[1], new V3(n(e[2]), n(e[3]), n(e[4])), e[5], e[6]); return; }
    if (k === 'fool') { const m = Weapons.shots.find(s => s.sid === e[1]); if (m) { m.fooled = true; m.off = new V3(rand(-60, 60), -40, rand(-60, 60)); } return; }
    if (this.host) { if (k === 'h') { const u = this.ids.get(e[1]); if (u && u.alive && MULT[e[3]]) Units.hit(u, clamp(n(e[2]), 0, 500), e[3], 'mate'); } return; }
    /* From here on: things only the host decides. */
    if (k === 's') { const d = Object.prototype.hasOwnProperty.call(DEF, e[2]) && DEF[e[2]]; if (d && !this.ids.has(e[1])) { const u = Units.spawn(e[2], n(e[3]), n(e[4]), { yaw: n(e[5]), obj: e[6] === 'wave' ? 'wave' : undefined, alt: n(e[7]) || undefined, id: e[1] }); this.ids.set(e[1], u); } }
    else if (k === 'k') { const u = this.ids.get(e[1]); if (u && u.alive) { const by = e[2] === 'mate' ? 'player' : e[2] === 'player' ? 'mate' : e[2]; if (by === 'player') HUD.hit(true); Units.kill(u, by, e[3]); } }
    else if (k === 'wave') HUNT.announce(n(e[1]), n(e[2])); else if (k === 'clear') Game.waveClear(n(e[1]));
    else if (k === 'rpg') { Weapons.rpg({ x: n(e[1]), y: n(e[2]), z: n(e[3]) }, n(e[4]), n(e[5]), n(e[6]), n(e[7]), n(e[8]) || 130); Snd.at('rocket', n(e[1]), n(e[2]), n(e[3]), .7); }
    else if (k === 'sam') { const u = this.ids.get(e[2]); if (u && u.d.sam) Weapons.sam(new V3(n(e[4]), n(e[5]), n(e[6])), u.d.sam, u, e[3] ? Player : Mate, e[1]); }
    else if (k === 'over') this.finish();
  },

  /* ---- the other player's weapons, shown here but harmless here ---- */
  muzzle(s = 0) { const y = Mate.byaw; return new V3(Mate.p.x + Math.sin(y) * 2.5 - Math.cos(y) * s * 3.6, Mate.p.y - 2.2, Mate.p.z + Math.cos(y) * 2.5 + Math.sin(y) * s * 3.6); },
  ghostGun(d) { const o = this.muzzle(); Weapons.shots.push({ k: 'gun', p: o, v: new V3(d[0], d[1], d[2]).multiplyScalar(640), life: 3.2, dmg: 0, c: [1, .42, .16], w: .13, len: 13, by: 'mate', ghost: true }); Snd.at('gun', o.x, o.y, o.z, .4, rand(.94, 1.06)); FX.part(o.x, o.y, o.z, Mate.v.x, 0, Mate.v.z, { life: .06, s0: 1, s1: 2.2, c0: [1, .85, .5], c1: [1, .5, .2], a: .8, add: 1, tile: 5, heat: 1 }); },
  ghostFire(k, d, a, b) {
    const n = v => Number.isFinite(v) ? v : 0; if (k === 'hog') { Weapons.callHog(new V3(d.x, d.y, d.z), n(a), true); return; }
    if (k === 'flare') { for (let i = 0; i < 6; i++) Game.after(i * .09, () => { const s = i % 2 ? 1 : -1, y = Mate.byaw; Weapons.shots.push({ k: 'flare', p: Mate.p.clone().add(new V3(0, -2, 0)), v: new V3(-Math.cos(y) * s * rand(18, 30) + Mate.v.x, rand(2, 8), Math.sin(y) * s * rand(18, 30) + Mate.v.z), life: 2.8, by: 'mate', ghost: true, trail: 0 }); }); return; }
    const o = this.muzzle(a === 1 ? 1 : -1); if (d.lengthSq() < .5) return; d.normalize();
    if (k === 'he' || k === 'fl') { const D = clamp(n(b), 45, 3000); Weapons.shots.push({ k, p: o, v: d.clone().multiplyScalar(150), acc: 300, vmax: 340, life: 6, dmg: 0, r: 12, burst: k === 'fl' ? Math.max(40, D - 85) : 0, fl: 0, aim: o.clone().addScaledVector(d, D), by: 'mate', ghost: true, motor: 1.1, c: [1, .75, .4], w: .3, len: 4 }); Snd.at('rocket', o.x, o.y, o.z, .7); }
    else if (k === 'hf' || k === 'aa') { Weapons.missile(o, d, this.ids.get(b) || null, k, 'mate').ghost = true; Snd.at('missile', o.x, o.y, o.z, .8); }
  },

  /* ---- host: who each enemy is after ---- */
  target(u, dt) {
    const ok = T => T.alive && !T.safe; u.tT = (u.tT || 0) - dt;
    if (!u.tg || u.tT < 0 || !ok(u.tg)) { u.tT = rand(1.5, 3); const a = u.p.distanceTo(Player.p) * (u.tg === Player ? .8 : 1), b = u.p.distanceTo(Mate.p) * (u.tg === Mate ? .8 : 1), T = ok(Player) && ok(Mate) ? (a <= b ? Player : Mate) : ok(Mate) ? Mate : Player; if (T !== u.tg) { u.tg = T; u.seen = u.lockT = 0; u.tlT = 0; u.tlos = false; } }
    if (u.tg === Mate) { u.tlT -= dt; if (u.tlT < 0) { u.tlT = .35; u.tlos = u.p.distanceTo(Mate.p) < 1900 && World.los({ x: u.p.x, y: Units.centre(u).y + 1.5, z: u.p.z }, Mate.p); } }
    return u.tg;
  },
  /* ---- guest: moves an enemy the way the host says ---- */
  puppet(u, dt) {
    const s = u.net; if (!s) return; const k = 1 - Math.exp(-8 * dt), g = u.m.group, M = u.m.parts; s.x += s.vx * dt; s.z += s.vz * dt; const ex = s.x - u.p.x, ez = s.z - u.p.z, far = hyp(ex, ez) > 50; u.p.x += far ? ex : s.vx * dt + (ex - s.vx * dt) * k; u.p.z += far ? ez : s.vz * dt + (ez - s.vz * dt) * k; u.v.set(s.vx, 0, s.vz); u.sp = hyp(s.vx, s.vz);
    const dy = wrapPi(s.yaw - u.yaw); u.yaw = wrapPi(u.yaw + dy * k); u.tyaw = wrapPi(u.tyaw + wrapPi(s.tyaw - u.tyaw) * k); u.gp += (s.gp - u.gp) * k; if (M.turret && u.type !== 'radar') { M.turret.rotation.y = u.tyaw; if (M.gun) M.gun.rotation.x = -u.gp; }
    if (u.d.air) { u.p.y += (s.y - u.p.y) * (1 - Math.exp(-5 * dt)); Units.pose(u, dt); } else { if (u.sp > .2 || hyp(ex, ez) > .05 || Math.abs(dy) > .01) Units.seat(u, 1 - Math.exp(-6 * dt)); if (u.sp > .2) Units.wheels(u, dt); }
  },

  /* ---- going down and coming back ---- */
  down() { this.downT = 15; this.send(['down']); },
  revive() { const S = Player.stats, x = Game.farp.p.x + (Net.role === 'host' ? -22 : 22); Player.reset(x, Game.farp.p.z, N_); Player.stats = S; for (const w of WPN) if (w.id !== 'hog') Weapons.ammo[w.id] = w.max; Weapons.flares = 16; Weapons.heat = 0; Weapons.jam = false; Game.needFarp = false; UI.ammo(); UI.cracks(100); UI.modes(); this.downT = 0; this.send(['up']); HUD.note('You are back in the air', 2.5); },
  finish() { if (this.over) return; this.over = true; if (this.host) this.send(['over']); Game.lose('Both aircraft went down.', 3.4); },
  update(dt) {
    Mate.tick(dt); if (Weapons.shots.some(s => s.ghost && s.k === 'hf' && !s.tgt)) Mate.aim.copy(Mate.p).addScaledVector(Mate.look, Math.min(1600, World.ray(Mate.p, Mate.look, 1600)));
    if (!Player.alive && !this.over) { this.downT -= dt; if (Mate.alive && this.downT <= 0) this.revive(); else if (this.host && !Mate.alive) this.finish(); }
    this.acc += dt; if (this.acc >= 1 / 30) { this.acc = Math.min(this.acc - 1 / 30, 1 / 30); this.packet(); }
    if (performance.now() - this.fresh > 1800 && !this.over) HUD.note(`Waiting for ${Mate.name}`, .3);
  },
  /* Runs from the moment the phones connect, in every screen: notices when the other phone goes silent. */
  watch() { clearInterval(this.timer); const pc = Net.pc; let prev = this.rx = performance.now(); this.timer = setInterval(() => { if (Net.pc !== pc) { clearInterval(this.timer); return; } const t = performance.now(); if (t - prev > 2500) this.rx = t; prev = t; Net.send(true, new Uint8Array([9]).buffer); if (t - this.rx > 15000) { clearInterval(this.timer); Net.close(); this.lost('The connection was lost.'); } }, 500); }
};

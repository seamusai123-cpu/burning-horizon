'use strict';
/* Mission runner (Game) and frame loop (Main). */
const DIFF = { recruit: { react: 1.5, pause: 1.6, miss: 1.7, dmg: .42, time: 1.35 }, pilot: { react: 1, pause: 1.15, miss: 1.2, dmg: .72, time: 1 }, veteran: { react: .6, pause: .8, miss: .75, dmg: 1.35, time: .85 } };
const COACH = [
  ['Left thumb: drag to fly forward, back and sideways', () => Player.p.distanceTo(Game.from) > 60],
  ['Right thumb: drag anywhere to aim', () => Game.turned > .5],
  ['Tap Thermal. Hot targets glow white', () => UNI.uThermal.value > .5],
  ['Hold Fire. Slide the same thumb to keep aiming', () => Player.stats.shots > 8],
  ['Tap a weapon below to switch. Hellfire kills anything it locks', () => Weapons.cur > 0],
  ['Up and Down change height. Stay low and dunes hide you', () => Game.climbed > .6]
];

const Game = {
  m: null, playing: false, live: false, showHud: false, diffName: Store.get('diff', 'pilot'), assist: Store.get('assist', 1), tags: {}, timers: [], say: [], score: 0, god: false,
  get diff() { return DIFF[Coop.run ? Coop.diff : this.diffName] || DIFF.pilot; },
  after(s, f) { this.timers.push({ t: s, f }); },
  radio(who, msg, delay = 0) { if (Coop.on && who === 'Talon 2-2') who = 'Sandman'; this.after(delay, () => this.say.push([who, msg])); },

  start(m) {
    Coop.run = false; this.m = m; this.playing = false; UI.go('loading'); $('lname').textContent = m.name;
    setTimeout(() => { this.build(m); UI.go('play'); Input.clear(); this.playing = this.live = this.showHud = true; Main.last = 0; }, 60);
  },
  build(m) {
    Main.pip = null; this.waveGap = this.stepping = false; Units.clear(); FX.reset(); Weapons.reset(); HUD.reset(); this.timers = []; this.say = []; this.sayT = 0; UI.hush(); UI.coach('');
    if (m.endless && !Coop.on) m.roll();
    World.build(m); this.dress(m); Main.hideActors();
    Player.reset(m.start[0], m.start[1], m.start[2]); UNI.uThermal.value = 0; this.score = 0; this.kills = {}; this.tags = {}; this.launched = this.breach = this.colLost = this.lineLost = 0; this.taken = 0; this.time = 0; this.ended = false; this.needFarp = false; this.rearming = false; this.chain = 0; this.chainT = 0; this.turned = 0; this.climbed = 0; this.ff = 0; this.coachI = m.id === 'm1' && !Store.get('coached', false) ? 0 : -1; this.coachT = 2.5; this.from = Player.p.clone(); this.si = -1; this.bonus = m.steps[0].bonus || null; this.nextStep(); World.finish(); UI.weapons(); UI.ammo(); UI.cracks(100); UI.modes(); UI.fl = 0;
  },
  /* Scenery that depends on the mission: FARP, burning wells, the town. */
  dress(m) {
    if (m.farp) { const [x, z] = m.farp, y = World.h(x, z); this.farp = { p: new V3(x, y, z) }; Units.spawn('hemtt', x - 24, z - 6, { yaw: .3, hold: true }); World.tent(x + 34, z + 18, 1.4, 0xb09a72); World.tent(x + 34, z + 32, 1.4, 0xb09a72); const G = World.statics; for (let i = 0; i < 10; i++) G.box(x + 22 + (i % 5) * 2.2, y + .6 + (i > 4 ? 1.1 : 0), z - 18, 2, 1.1, 1.4, i % 3 ? 0x7d7250 : 0x6a6a48); G.box(x, y + .14, z, 26, .3, 26, 0x5a544a, { tw: .98, td: .98 }); for (const [a, b, w, d] of [[-4, 0, 1.4, 12], [4, 0, 1.4, 12], [0, 0, 8, 1.4]]) G.box(x + a, y + .34, z + b, w, .1, d, 0xe6e2d6); for (let i = 0; i < 8; i++) G.box(x + Math.sin(i / 8 * TAU) * 17, y + .5, z + Math.cos(i / 8 * TAU) * 17, .5, .9, .5, 0x7cc7ff, { heat: 1 }); } else this.farp = null;
    for (const w of m.oil || []) World.well(w[0], w[1], .8 + Math.abs(w[0] * 7 % 5) * .12);
    for (const w of World.wells) FX.plume(w.x, w.y, w.z, { n: Main.lowFx ? 18 : 30, h: 330 * w.size, s: 62 * w.size, w: 26, per: 27, fire: 12, fh: 30 * w.size, fs: 9 * w.size, fper: 1.3, old: true });
    if (m.oil) for (let i = 0; i < 9; i++) { const w = m.oil[i % m.oil.length]; World.pump(w[0] + 60 + i * 7, w[1] - 40 - (i % 3) * 30, i); }
    if (m.town) { const r = seeded(4); for (let i = 0; i < 26; i++) { const x = -270 + (i % 6) * 46 + r() * 12, z = -420 + Math.floor(i / 6) * 58 + r() * 14; if (r() < .12) continue; World.house(x, z, 15 + r() * 10, 14 + r() * 10, r() < .25 ? 12 : 5.4 + r() * 2.6, .92 + r() * .2); } const p = []; for (let i = 0; i < 34; i++) p.push([-300 + r() * 330, -450 + r() * 330]); for (let i = 0; i < 16; i++) p.push([190 + r() * 40, -500 + i * 62]); World.palms(p); const G = World.statics, y = World.h(-20, -470); G.cyl(-20, y + 13, -470, 1, 26, 'y', 0xd8cdb4, { r2: 2, seg: 10 }); G.cyl(-20, y + 29, -470, 6, 6, 'y', 0xd8cdb4, { r2: 7.4, seg: 12 }); G.cyl(-20, y + 32.6, -470, 7.4, 1.4, 'y', 0x9fb8b4, { r2: 3, seg: 12 }); World.solids.push({ x: -20, z: -470, w: 6, d: 6, y: y + 33 }); }
  },
  nextStep() { this.si++; this.step = this.m.steps[this.si]; if (this.si) this.after(0, () => { HUD.note('New objective', 2.5); Snd.play('drum', .8, .8); }); this.step.start(); UI.objectives(); },
  isTarget(u) { return !u.side && u.obj && this.step && this.step.obj.some(o => o.tag === u.obj); },

  killed(u, by) {
    if (u.obj) { this.tags[u.obj] = (this.tags[u.obj] || 0) + 1; }
    if (u.side) { if (u.col !== undefined) { this.colLost++; this.radio('Steel Six', pick(['We just lost a tank!', 'Steel is taking hits, Talon!'])); if (this.step.colLimit && this.colLost >= this.step.colLimit) this.lose('The armoured column was cut to pieces.'); } if (u.line && ++this.lineLost >= 6) this.lose('The coalition line was overrun.'); UI.objectives(); return; }
    if (by === 'player') { this.chain = this.chainT > 0 ? Math.min(5, this.chain + 1) : 1; this.chainT = 2.2; const s = u.d.score * this.chain; this.score += s; this.kills[u.d.name] = (this.kills[u.d.name] || 0) + 1; HUD.pop(`+${s}${this.chain > 1 ? ` x${this.chain}` : ''}`, Units.centre(u)); if (u.d.score >= 300 && Math.random() < .3 && this.say.length < 1) this.radio(pick(['Talon Six', 'Sandman']), pick(['Good hit.', 'Splash one.', `${u.d.name} is burning.`, 'Good effect on target.']), .8); }
    UI.objectives(); this.check();
  },
  check() {
    if (this.ended || Coop.guest) return; const s = this.step; if (this.bonus && !this.bonus.got && (this.tags[this.bonus.tag] || 0) >= this.bonus.n) { this.bonus.got = true; this.score += 1000; HUD.note('Bonus objective complete, +1000', 2.5); }
    if (!s.obj.every(o => (this.tags[o.tag] || 0) >= o.n)) return;
    if (this.m.endless) { if (this.waveGap) return; this.waveGap = true; if (Coop.on) Coop.send(['clear', HUNT.wave]); this.waveClear(HUNT.wave); this.after(5, () => { this.waveGap = false; HUNT.next(); }); return; }
    if (this.m.steps[this.si + 1]) { this.score += 500; this.stepping || (this.stepping = true, this.after(2.5, () => { this.stepping = false; this.nextStep(); })); } else this.winGame();
  },
  waveClear(w) { this.score += 500 * w; HUD.note(`Wave ${w} cleared, +${500 * w}`, 3); if (Coop.on && !Player.alive && !Coop.over && Mate.alive) Coop.revive(); },
  friendlyFire() { if (this.ff > 0) return; this.ff = 3; this.score = Math.max(0, this.score - 250); this.radio('Talon Six', 'Check fire! Those are friendlies!'); HUD.note('Friendly fire, -250', 2); },
  missileCall(o) { if (this.mc > 0) return; this.mc = 6; const a = wrapPi(Math.atan2(o.x - Player.p.x, o.z - Player.p.z) - Player.yaw), h = ((12 - Math.round(a / TAU * 12)) % 12 + 12) % 12 || 12; this.say.length = 0; this.sayT = 0; this.radio('Talon 2-2', `Missile, ${h} o'clock! Flares!`); },
  winGame() { this.ended = true; for (const s of Weapons.shots) if (s.k === 'sam') s.fooled = true, s.off = new V3(0, 300, 0); this.say = []; this.sayT = 0; this.radio('Talon Six', this.m.win); this.after(5.2, () => this.finish(true, this.m.win)); this.god = true; },
  lose(why, t = 2.4) { if (this.ended) return; this.ended = true; this.after(t, () => this.finish(false, why)); },
  finish(win, why) {
    this.playing = this.live = this.showHud = false; this.god = false; Snd.quiet(); Main.pip = null; const S = Player.stats, acc = S.shots ? Math.min(100, Math.round(S.hits / S.shots * 100)) : 0, hull = Math.round(Player.hp); let bonus = 0;
    if (win) { bonus = Math.round(hull * 10 + acc * 10 + Math.max(0, 420 - this.time) * 3); this.score += bonus; } let stars = 0; if (win) { stars = 1 + (hull >= 50 ? 1 : 0) + ((this.bonus ? this.bonus.got : true) && acc >= 30 ? 1 : 0); }
    const rows = [['Hull left', hull + '%'], ['Accuracy', acc + '%'], ['Time', `${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')}`]]; if (win) rows.push(['Mission bonus', '+' + bonus.toLocaleString('en-US')]);
    const duo = Coop.run ? { name: Mate.name, score: Mate.score } : null; if (duo) { rows.push([duo.name, duo.score.toLocaleString('en-US')], ['Team score', (this.score + duo.score).toLocaleString('en-US')]); } if (this.m.endless) this.saveHunt(); Coop.end(); if (!this.m.endless && win) { const d = Object.assign({}, Store.get('done', {})), o = d[this.m.id]; d[this.m.id] = { stars: Math.max(stars, o ? o.stars : 0), score: Math.max(this.score, o ? o.score : 0) }; Store.set('done', d); }
    if (this.bonus) delete this.bonus.got; Input.clear(); UI.coach(''); UI.debrief({ win, why, stars, score: this.score, rows, kills: Object.entries(this.kills).sort((a, b) => b[1] - a[1]), endless: this.m.endless, wave: HUNT.wave, duo });
  },
  saveHunt() { if (Coop.run) { const b = Store.get('huntduo', null), score = this.score + Mate.score; if (!b || score > b.score) Store.set('huntduo', { wave: HUNT.wave, score }); return; } const b = Store.get('hunt', null); if (!b || this.score > b.score) Store.set('hunt', { wave: HUNT.wave, score: this.score }); },
  pause(remote) { if (!this.playing) return; if (Coop.on && remote !== true) Coop.send(['pause']); this.playing = false; Snd.quiet(); Input.clear(); $('pmission').textContent = Coop.on ? (remote === true ? `${Mate.name} paused the game.` : 'The game is paused for both of you.') : this.m.name; $('restart').hidden = Coop.run; UI.go('pause'); },
  resume(remote) { if (Coop.on && remote !== true) Coop.send(['resume']); Coop.fresh = performance.now(); UI.go('play'); this.playing = true; Main.last = 0; Snd.init(); },
  toMenu(screen = 'menu') { if (Coop.on) Coop.quit(); if (this.m && this.m.endless && !this.ended && this.score) this.saveHunt(); Coop.run = false; this.playing = this.live = this.showHud = false; if (this.bonus) delete this.bonus.got; Snd.quiet(); Main.menuScene(); UI.go(screen); },
  toggleZoom() { if (!Player.alive) return; Player.zoom = !Player.zoom; Snd.ui(Player.zoom); UI.modes(); },
  toggleFlir() { if (!Player.alive) return; UNI.uThermal.value = UNI.uThermal.value > .5 ? 0 : 1; Snd.ui(UNI.uThermal.value); UI.modes(); },

  update(dt, I) {
    this.time += dt; this.ff -= dt; this.mc = (this.mc || 0) - dt; this.chainT -= dt; this.turned += Math.abs(I.lx) + Math.abs(I.ly); this.climbed += Math.abs(I.up) * dt;
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; if (!t) continue; if ((t.t -= dt) <= 0) { this.timers.splice(i, 1); t.f(); if (!this.playing) return; } }
    this.sayT -= dt; if (this.sayT <= 0) { if (this.say.length) { const [w, m] = this.say.shift(); UI.say(w, m); Snd.radio(); this.sayT = 2.2 + m.length * .045; } else if (this.sayT < -.1 && this.sayT + dt >= -.1) UI.hush(); }
    /* coaching for the first flight */
    if (this.coachI >= 0) { this.coachT -= dt; const c = COACH[this.coachI]; if (!c) { this.coachI = -1; UI.coach(''); Store.set('coached', true); } else if (this.coachT < 0) { UI.coach(c[0]); if (this.coachT < -1.2 && c[1]()) { this.coachI++; this.coachT = .5; UI.coach(''); Snd.ui(1); } } }
    /* Scud countdowns */
    for (const u of Units.all) {
      if (u.launchIn !== undefined && !u.gone && u.alive) { u.launchIn -= dt; if (u.launchIn < 24) { u.m.parts.gun.rotation.x = -clamp(1 - (u.launchIn - 4) / 20, 0, 1) * Math.PI / 2; if (!u.warned) { u.warned = true; this.radio('Sandman', 'Scud is going vertical! Kill it now!'); } } if (u.launchIn <= 0) this.scud(u); }
      if (u.flying) { u.fv = (u.fv || 4) + dt * 22; u.flying.position.y += u.fv * dt; const p = u.flying.position; FX.part(p.x, p.y - 2, p.z, rand(-3, 3), -14, rand(-3, 3), { life: .5, s0: 3, s1: 5, c0: [1, .9, .6], c1: [1, .4, .1], a: 1, add: .9, add1: .4, tile: 2, heat: 1 }); FX.part(p.x, p.y - 6, p.z, rand(-3, 3), -4, rand(-3, 3), { life: 3.4, s0: 3, s1: 13, c0: [.95, .9, .85], c1: [.7, .68, .66], a: .6, tile: 0, wind: .3, heat: .6 }); if (p.y > 1500) { Gfx.scene.remove(u.flying); u.flying = null; } }
      if (u.arrived && u.obj === 'col' && u.alive) { u.alive = false; this.breach++; this.step.obj[0].passed = true; this.tags.col = (this.tags.col || 0) + 1; Units.dispose(u); u.remove = true; HUD.note(`${u.d.name} broke through the line`, 2.4); UI.objectives(); if (this.breach >= this.step.breachLimit) this.lose('The columns broke through the line.'); else this.check(); }
      if (u.careful && u.alive) { u.ck = (u.ck || 0) - dt; if (u.ck < 0) { u.ck = .6; u.hold = Units.all.some(e => e.alive && !e.side && !e.d.foot && !e.d.air && e.obj && e.p.distanceTo(u.p) < 560); } }
    }
    if (Units.all.some(u => u.remove)) Units.all = Units.all.filter(u => !u.remove);
    /* rearm and repair at the FARP */
    const A = Weapons.ammo; this.rearming = false;
    if (this.farp && Player.alive) { const d = hyp(Player.p.x - this.farp.p.x, Player.p.z - this.farp.p.z), slow = hyp(Player.v.x, Player.v.z) < 15; Player.safe = d < 85;
      if (d < 85) { let need = Player.hp < 100 || Weapons.flares < 16; for (const w of WPN) if (w.id !== 'hog' && A[w.id] < w.max) need = true; if (need && slow) { this.rearming = true; const rate = { gun: 110, he: 7, fl: 3, hf: 1.5, aa: .9 }; for (const k in rate) A[k] = Math.min(WPN.find(w => w.id === k).max, A[k] + rate[k] * dt); Weapons.flares = Math.min(16, Weapons.flares + 3 * dt); Player.hp = Math.min(100, Player.hp + 12 * dt); if (Player.hp > 40) Player.crit = false; UI.cracks(Player.hp); UI.ammo(); this.rt = (this.rt || 0) - dt; if (this.rt < 0) { this.rt = .45; Snd.play('tick', .5, .6); } } else if (need && !slow && this.time > 6) HUD.note('Slow down to rearm', .3); if (!need) this.needFarp = false; }
      else if (!this.needFarp && ((A.hf < 1 && A.he < 6) || A.gun < 40)) { this.needFarp = true; this.radio('Talon 2-2', 'You are running dry, lead. FARP is marked in blue.'); } }
  },
  scud(u) { u.gone = true; this.launched++; const g = u.m.parts.gun, p = new V3(); g.getWorldPosition(p); u.m.group.remove(g); g.position.copy(p); g.rotation.set(-Math.PI / 2, 0, 0); g.children.slice().forEach(c => g.remove(c)); Gfx.scene.add(g); u.flying = g; FX.boom(p.x, p.y, p.z, 1.4); for (let i = 0; i < 16; i++) FX.dustKick(p.x + rand(-9, 9), p.z + rand(-9, 9), 3); Snd.at('missile', p.x, p.y, p.z, 1.6, .5, 600); UI.objectives(); this.radio('Sandman', 'Scud launch! Scud launch!'); FX.toss.push({ m: g, rest: true }); if (this.launched >= this.step.scudLimit) this.lose('Two Scuds got away.', 5); }
};

const Main = {
  fov: 58, offY: 0, padH: 0, lowFx: false, last: 0, pip: null, ft: 16, fn: 0,
  init() {
    Gfx.init($('gl')); World.init(); FX.init(); Cockpit.init(); HUD.init(); UI.init(); Input.init(); Weapons.reset();
    this.hero = ModelBank.make('apache', 1.4); Gfx.scene.add(this.hero.group); this.resize(); addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 350)); if (window.visualViewport) visualViewport.addEventListener('resize', () => this.resize()); this.menuScene(); UI.go('menu'); requestAnimationFrame(t => this.loop(t));
  },
  resize() {
    View.fit(); const w = Math.round(View.w), h = Math.round(View.h); if (!w || !h) return; const port = h > w; document.body.classList.toggle('port', port); this.fov = port ? clamp(58 + (h / w - 1) * 10, 58, 69) : 52; this.offY = port ? h * .11 : h * .045; this.padH = port ? 236 : 0; this.w = w; this.h = h; Gfx.r.setPixelRatio(Gfx.quality); Gfx.r.setSize(w, h, false); const c = Gfx.cam; c.aspect = w / h; c.fov = this.fov; c.setViewOffset(w, h, 0, this.offY, w, h); c.updateProjectionMatrix(); HUD.resize(w, h); Cockpit.resize(w, h);
  },
  hideActors() { this.hero.group.visible = false; },
  menuScene() { Units.clear(); FX.reset(); Weapons.reset(); this.pip = null; UNI.uThermal.value = 0; document.body.classList.remove('flir'); Player.p.set(0, 60, 300); Player.v.set(0, 0, 0); Player.yaw = Math.PI; World.build(MENU_MAP); Game.farp = null; for (const w of MENU_MAP.oil) World.well(w[0], w[1], 1.05); for (const w of World.wells) FX.plume(w.x, w.y, w.z, { n: 34, h: 360 * w.size, s: 64 * w.size, w: 24, per: 26, fire: 14, fh: 34, fs: 11, fper: 1.3, old: true }); for (let i = 0; i < 6; i++) World.pump(-120 + i * 60, -330 - (i % 3) * 60, i); World.finish(); this.hero.group.visible = true; this.mt = 0; },
  menuFrame(dt) {
    this.mt += dt; const t = this.mt, g = this.hero.group, port = this.h > this.w, z = -120 + (t * 9) % 520, x = Math.sin(t * .21) * 9, y = World.h(x, z) * .3 + 30 + Math.sin(t * .6) * 1.4; g.position.set(x, y, z); g.rotation.order = 'YXZ'; g.rotation.set(.1 + Math.sin(t * .5) * .03, -.72 + Math.sin(t * .2) * .12, Math.sin(t * .4) * .07); this.hero.parts.rotor.rotation.y += dt * 33; this.hero.parts.tail.rotation.x += dt * 41; g.updateMatrixWorld(); const s = this.hero.shadowMat.uniforms; s.uBase.value.set(x, World.h(x, z), z); World.normal(x, z, s.uPN.value);
    const c = Gfx.cam; c.fov = this.fov; c.updateProjectionMatrix(); const d = port ? 40 : 25; c.position.set(x + (port ? 0 : -7) + Math.sin(t * .1) * 1.5, y + (port ? 1 : 1.4) + Math.sin(t * .13), z + d); c.rotation.set(port ? .04 : .0, port ? 0 : 0, 0); c.updateMatrixWorld(); Player.p.copy(c.position);
  },
  /* Picture-in-picture from the nose of the last guided missile. */
  watch(m) { if (this.lowFx) return; const port = this.h > this.w, w = port ? 124 : 148, h = port ? 88 : 92; this.pip = { m, t: 9, end: 0, r: { x: this.w - w - 12, y: port ? 108 : Coop.on ? 94 : 62, w, h }, cam: this.pip ? this.pip.cam : new THREE.PerspectiveCamera(46, w / h, 1.5, 6000), p: m.p.clone(), d: m.v.clone().normalize() }; this.pip.cam.aspect = w / h; this.pip.cam.updateProjectionMatrix(); },
  drawPip(dt, r) {
    const P = this.pip; if (!P) return; if (Weapons.shots.includes(P.m)) { P.p.copy(P.m.p); P.d.copy(P.m.v).normalize(); } else { P.end += dt; if (P.end > .9) { this.pip = null; return; } }
    const c = P.cam, b = P.end ? 16 : 1; c.position.copy(P.p).addScaledVector(P.d, -b); if (P.end) c.position.y = Math.max(c.position.y + 6, World.h(c.position.x, c.position.z) + 5); c.lookAt(P.p.x + P.d.x * 40, P.p.y + P.d.y * 40, P.p.z + P.d.z * 40); c.updateMatrixWorld(); const y = this.h - P.r.y - P.r.h, th = UNI.uThermal.value; UNI.uThermal.value = 1; r.setScissorTest(true); r.setScissor(P.r.x, y, P.r.w, P.r.h); r.setViewport(P.r.x, y, P.r.w, P.r.h); r.clear(); r.render(Gfx.scene, c); r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); UNI.uThermal.value = th;
  },
  pace(ms) {
    /* Drop resolution, then effects, if the phone cannot keep up; recover when it can. */
    this.ft += (ms - this.ft) * .04; if (++this.fn < 90) return; this.fn = 0; const max = View.dpr, q = Gfx.quality; let n = q; if (this.ft > 23) { n = Math.max(.7, q * .84); if (this.ft > 29 || n <= 1) this.lowFx = true; } else if (this.ft < 14.5 && q < max && (this.ups = (this.ups || 0) + 1) < 4) n = Math.min(max, q * 1.12); if (Math.abs(n - q) > .02) { Gfx.quality = n; Gfx.r.setPixelRatio(n); Gfx.r.setSize(this.w, this.h, false); }
  },
  step(dt) {
    UNI.uTime.value += dt; const I = Input.poll(dt);
    if (Game.playing) { Player.inbound = 1e9; Player.update(dt, I); Weapons.update(dt, I.fire); Units.update(dt); if (Game.playing) Game.update(dt, I); if (Game.playing && Coop.on) Coop.update(dt); Snd.tone('missile', Player.inbound < 1e8 && Player.alive, .035); Snd.tone('radar', Player.lockWarn > 0 && Player.inbound > 1e8 && Player.alive, .02); if (World.env.dust) this.dust(dt); } else if (!Game.m || UI.now !== 'pause') { if (this.hero.group.visible) this.menuFrame(dt); }
    FX.update(dt, Gfx.cam); Snd.update(dt, Game.playing); UI.tick(dt);
  },
  dust(dt) { const P = Player.p, s = World.env.sand, f = Player.look; if (Math.random() < dt * 26) FX.part(P.x + f.x * rand(20, 70) + rand(-40, 40), P.y + rand(-14, 18), P.z + f.z * rand(20, 70) + rand(-40, 40), rand(20, 34), rand(-2, 2), rand(8, 14), { life: 1.8, s0: 7, s1: 16, c0: s, c1: s, a: .13, tile: 6, heat: .2 }); },
  render(dt) {
    const r = Gfx.r, c = Gfx.cam, e = c.matrixWorld.elements, s = UNI.uSunDir.value; UNI.uSunScr.value.set(s.x * e[0] + s.y * e[1] + s.z * e[2], s.x * e[4] + s.y * e[5] + s.z * e[6]); r.clear(); r.render(Gfx.scene, c); if (Game.showHud) { Cockpit.render(r); this.drawPip(dt, r); } HUD.draw(dt);
  },
  loop(t) {
    requestAnimationFrame(q => this.loop(q)); const ms = this.last ? t - this.last : 16; this.last = t; if (UI.now === 'pause' || UI.now === 'loading' || UI.now === 'duo' || document.hidden) return; const dt = clamp(ms / 1000, .001, .05); if (ms < 200) this.pace(ms); this.step(dt); this.render(dt);
  }
};

'use strict';
/* Helmet-sight symbology, radar, target brackets and warnings, drawn on one 2D canvas. */
const HUD = {
  G: '#9dff86', R: '#ff6a4d', A: '#ffc25c', B: '#7cc7ff', M: '#c9eaff', notes: [], hitT: 0, killT: 0, arcs: [], pops: [], v: null,
  init() { this.c = $('hud'); this.x = this.c.getContext('2d'); this.v = new V3(); },
  resize(w, h) { this.W = w; this.H = h; const d = View.dpr; this.c.width = w * d; this.c.height = h * d; this.d = d; this.port = h > w; this.cx = w / 2; this.cy = h / 2 - Main.offY; },
  reset() { this.notes = []; this.arcs = []; this.pops = []; this.hitT = this.killT = 0; },
  hit(kill) { this.hitT = .16; if (kill) this.killT = .4; },
  note(t, d = 2) { this.notes = [{ t, d }]; },
  pop(t, p) { this.pops.push({ t, p: p.clone(), a: 1.3 }); if (this.pops.length > 6) this.pops.shift(); },
  hurt(from) { if (from) this.arcs.push({ x: from.x, z: from.z, t: 1 }); if (this.arcs.length > 5) this.arcs.shift(); },
  /* Every line gets a dark under-stroke so it stays readable over bright sand. */
  line(col, w, f) { const x = this.x; x.beginPath(); f(x); x.lineWidth = w + 2; x.strokeStyle = 'rgba(8,14,6,.42)'; x.stroke(); x.lineWidth = w; x.strokeStyle = col; x.stroke(); },
  text(s, X, Y, col = this.G, size = 13, al = 'center', wt = 400) { const x = this.x; x.font = `${wt} ${size}px "B612 Mono",ui-monospace,Menlo,monospace`; x.textAlign = al; x.textBaseline = 'middle'; x.lineWidth = 3; x.strokeStyle = 'rgba(8,14,6,.55)'; x.lineJoin = 'round'; x.strokeText(s, X, Y); x.fillStyle = col; x.fillText(s, X, Y); },
  proj(p) { const v = this.v.copy(p).project(Gfx.cam); return { x: (v.x * .5 + .5) * this.W, y: (-v.y * .5 + .5) * this.H, on: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1, back: v.z > 1 }; },

  draw(dt) {
    const x = this.x, { W, H, cx, cy, G, R, A, B } = this, P = Player, t = UNI.uTime.value, blink = Math.sin(t * 14) > 0; x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, W, H); if (!Game.showHud) return;
    const id = Weapons.w.id, hot = UNI.uThermal.value > .5, col = hot ? '#e9ffe4' : G;
    if (P.zoom) this.scope(col);
    /* contacts */
    const F = Weapons.lock || Weapons.tgt, list = F ? [F, ...Units.all.filter(u => u !== F)] : Units.all, lim = 1700, spots = []; const free = (X, Y, w) => { for (const s of spots) if (Math.abs(s[0] - X) < s[2] + w && Math.abs(s[1] - Y) < 15) return false; spots.push([X, Y, w]); return true; };
    for (const u of list) {
      if (!u.alive || u.d.wing) continue; const c = Units.centre(u), dist = u.pd; if (u.side ? (dist > 1300 || u.hp > 9000) : (dist > lim && !u.obj)) continue; const q = this.proj(c); if (!q.on || (this.port && q.y > H - 262)) continue;
      const main = Game.isTarget(u), foc = u === Weapons.tgt || u === Weapons.lock; if (!u.side && !main && !u.los && !foc) continue;
      const s = clamp(u.d.r * 1.25 / dist * H * .9 * Gfx.cam.projectionMatrix.elements[5] * .5, u.d.foot ? 3 : 8, 90);
      if (u.side) { this.line(B, 1.3, k => { k.moveTo(q.x - 5, q.y - s - 9); k.lineTo(q.x, q.y - s - 4); k.lineTo(q.x + 5, q.y - s - 9); }); continue; }
      const cc = main ? A : R; x.globalAlpha = foc ? 1 : dist > 1000 ? .55 : .85;
      if (u.d.foot && !foc) { this.line(cc, 1.2, k => { k.moveTo(q.x - 3, q.y - s - 7); k.lineTo(q.x, q.y - s - 3); k.lineTo(q.x + 3, q.y - s - 7); }); x.globalAlpha = 1; continue; }
      const e = s * .38; this.line(cc, foc ? 1.8 : 1.3, k => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.moveTo(q.x + a * s, q.y + b * (s - e)); k.lineTo(q.x + a * s, q.y + b * s); k.lineTo(q.x + a * (s - e), q.y + b * s); } });
      if (foc && u !== F) { /* second reticle target: bracket only */ } else if ((foc || (main && spots.length < 6)) && free(q.x, q.y - s - 10, foc ? 78 : 24)) { this.text(foc ? `${u.d.name}  ${Math.round(dist)} m` : `${Math.round(dist)} m`, q.x, foc && Math.abs(q.x - cx) < 70 ? Math.min(q.y - s - 10, cy - 36) : q.y - s - 10, cc, foc ? 13 : 12); if (foc && u.hp < u.d.hp) { const w = 40, f = clamp(u.hp / u.d.hp, 0, 1); x.fillStyle = 'rgba(8,14,6,.6)'; x.fillRect(q.x - w / 2 - 1, q.y + s + 4, w + 2, 5); x.fillStyle = cc; x.fillRect(q.x - w / 2, q.y + s + 5, w * f, 3); } }
      if (u.launchIn !== undefined && !u.gone && free(q.x, q.y + s + 14, 22)) { const s_ = Math.max(0, Math.ceil(u.launchIn)); this.text(`${Math.floor(s_ / 60)}:${String(s_ % 60).padStart(2, '0')}`, q.x, q.y + s + 14, s_ < 30 && blink ? '#fff' : R, 14, 'center', 700); }
      x.globalAlpha = 1;
    }
    this.pointers(blink); if (Coop.on) this.mate();
    if (Player.alive || !Coop.on) this.reticle(id, col, blink, t);
    this.flight(col); this.radar(blink); this.status(blink, col);
    /* score pops */
    this.pops = this.pops.filter(p => { p.a -= dt; p.p.y += dt * 9; const q = this.proj(p.p); if (q.on) { x.globalAlpha = clamp(p.a, 0, 1); this.text(p.t, q.x, q.y - 26, '#fff', 14, 'center', 700); x.globalAlpha = 1; } return p.a > 0; });
    /* hit marker */
    this.hitT -= dt; this.killT -= dt; if (this.hitT > 0 || this.killT > 0) { const k = this.killT > 0, a = k ? 13 : 9, b = k ? 22 : 15; this.line(k ? R : '#fff', 2, c => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(cx + i * a, cy + j * a); c.lineTo(cx + i * b, cy + j * b); } }); }
    /* damage direction */
    this.arcs = this.arcs.filter(a => { a.t -= dt * .9; const ang = wrapPi(Math.atan2(a.x - P.p.x, a.z - P.p.z) - P.yaw), r = Math.min(W, H) * .3; x.globalAlpha = clamp(a.t, 0, 1); this.line(R, 5, c => c.arc(cx, cy, r, -Math.PI / 2 - ang - .28, -Math.PI / 2 - ang + .28)); x.globalAlpha = 1; return a.t > 0; });
    this.notes = this.notes.filter(n => { n.d -= dt; x.globalAlpha = clamp(n.d * 3, 0, 1); this.text(n.t, cx, cy + Math.min(H * .17, 88), '#fff', W < 420 ? 12 : 13); x.globalAlpha = 1; return n.d > 0; });
    const wy = this.port ? cy - 82 : cy - Math.min(H * .23, 120);
    if (P.inbound < 1e8) { if (blink) this.text('MISSILE', cx, wy, R, 20, 'center', 700); this.text(`${Math.round(P.inbound)} m  drop flares`, cx, wy + 19, '#fff', 12); const an = wrapPi(Math.atan2(P.inDir.x - P.p.x, P.inDir.z - P.p.z) - P.yaw), r = Math.min(W, H) * .24, k = -Math.PI / 2 - an; this.line(R, 3, c => { const X = cx + Math.cos(k) * r, Y = cy + Math.sin(k) * r; c.moveTo(X + Math.cos(k + 2.5) * 13, Y + Math.sin(k + 2.5) * 13); c.lineTo(X, Y); c.lineTo(X + Math.cos(k - 2.5) * 13, Y + Math.sin(k - 2.5) * 13); }); }
    else if (P.lockWarn > 0) this.text('Radar lock', cx, wy, blink ? A : R, 16, 'center', 700); else if (P.bounds > 0) this.text('Leaving the battle area', cx, wy, A, 15, 'center', 700);
    if (Main.pip) { const p = Main.pip.r; this.line(col, 1.5, c => c.rect(p.x, p.y, p.w, p.h)); this.text('Missile cam', p.x + 6, p.y + 10, col, 11, 'left'); this.line(col, 1, c => { const a = p.x + p.w / 2, b = p.y + p.h / 2; c.moveTo(a - 9, b); c.lineTo(a - 3, b); c.moveTo(a + 3, b); c.lineTo(a + 9, b); c.moveTo(a, b - 9); c.lineTo(a, b - 3); c.moveTo(a, b + 3); c.lineTo(a, b + 9); }); }
  },

  /* The other player: a name over their Apache, their hull and score under yours. */
  mate() {
    const M = Mate, W = this.W, q = this.proj(this.mp = (this.mp || new V3()).set(M.p.x, M.p.y + 7, M.p.z)), d = M.p.distanceTo(Player.p);
    if (M.alive && q.on && !(this.port && q.y > this.H - 262)) { this.line(this.M, 1.8, k => { k.moveTo(q.x - 6, q.y - 7); k.lineTo(q.x, q.y); k.lineTo(q.x + 6, q.y - 7); }); this.text(`${M.name}  ${Math.round(d)} m`, q.x, q.y - 17, this.M, 12); }
    const X = W - 66, y = this.port ? 82 : 66; this.text(M.name, X, y, this.M, 11, 'right'); this.text(M.alive ? `${M.hp}%  ${M.score}` : 'Down', X, y + 15, M.alive && M.hp > 30 ? this.M : this.R, 12, 'right', 700);
    if (!Player.alive && !Coop.over) { this.text('You are down', this.cx, this.cy + 4, '#fff', 20, 'center', 700); this.text(M.alive ? `Back in the air in ${Math.max(0, Math.ceil(Coop.downT))}` : '', this.cx, this.cy + 28, '#fff', 14); }
  },

  scope(col) {
    const { cx, cy, W, H } = this, a = Math.min(W * .42, 205), b = Math.min(H * .26, 150), e = 22; this.line(col, 1.5, k => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { k.moveTo(cx + i * a, cy + j * (b - e)); k.lineTo(cx + i * a, cy + j * b); k.lineTo(cx + i * (a - e), cy + j * b); } k.moveTo(cx - a * .8, cy); k.lineTo(cx - 34, cy); k.moveTo(cx + 34, cy); k.lineTo(cx + a * .8, cy); k.moveTo(cx, cy - b * .86); k.lineTo(cx, cy - 34); k.moveTo(cx, cy + 34); k.lineTo(cx, cy + b * .86); });
    this.text(UNI.uThermal.value > .5 ? 'FLIR 4x' : 'DTV 4x', cx - a + 8, cy - b + 12, col, 11, 'left');
  },
  reticle(id, col, blink, t) {
    const { cx, cy, R } = this, L = Weapons.lock, tg = Weapons.tgt, c = tg && (id === 'gun' || id === 'he' || id === 'fl') ? '#fff' : col;
    if (id === 'gun') {
      this.line(c, 1.7, k => { for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { k.moveTo(cx + i * 7, cy + j * 7); k.lineTo(cx + i * 19, cy + j * 19); } }); this.x.fillStyle = c; this.x.fillRect(cx - 1, cy - 1, 2, 2);
      const h = Weapons.heat; if (h > .04) { this.line(Weapons.jam ? (blink ? R : '#fff') : h > .7 ? this.A : c, 3, k => k.arc(cx, cy, 27, Math.PI * .75, Math.PI * (.75 + 1.5 * clamp(h, 0, 1)))); if (Weapons.jam) this.text('Overheat', cx, cy + 42, R, 12); }
    } else if (id === 'he' || id === 'fl') { const w = id === 'fl' ? 24 : 15; this.line(c, 1.7, k => { k.moveTo(cx, cy - 24); k.lineTo(cx, cy + 24); k.moveTo(cx - w, cy - 24); k.lineTo(cx + w, cy - 24); k.moveTo(cx - w, cy + 24); k.lineTo(cx + w, cy + 24); if (id === 'fl') { k.moveTo(cx + 13, cy); k.arc(cx, cy, 13, 0, TAU); } }); }
    else if (id === 'hf') { const x = this.x; x.setLineDash([7, 6]); this.line(col, 1.4, k => k.rect(cx - 46, cy - 34, 92, 68)); x.setLineDash([]); this.line(col, 1.5, k => { k.moveTo(cx - 9, cy); k.lineTo(cx - 3, cy); k.moveTo(cx + 3, cy); k.lineTo(cx + 9, cy); k.moveTo(cx, cy - 9); k.lineTo(cx, cy - 3); k.moveTo(cx, cy + 3); k.lineTo(cx, cy + 9); }); }
    else if (id === 'aa') { this.line(col, 1.5, k => k.arc(cx, cy, 52, 0, TAU)); this.line(col, 1.5, k => k.arc(cx, cy, 3, 0, TAU)); }
    else { this.line(this.A, 1.8, k => { k.moveTo(cx, cy - 20); k.lineTo(cx + 20, cy); k.lineTo(cx, cy + 20); k.lineTo(cx - 20, cy); k.closePath(); k.moveTo(cx, cy - 34); k.lineTo(cx, cy - 20); k.moveTo(cx, cy + 20); k.lineTo(cx, cy + 34); }); this.text(Weapons.aimD < 2400 ? `Mark  ${Math.round(Weapons.aimD)} m` : 'Aim at the ground', cx, cy + 48, this.A, 12); }
    if (L && (id === 'hf' || id === 'aa')) { const q = this.proj(Units.centre(L)); if (q.on) { const need = id === 'hf' ? .7 : .9, p = clamp(Weapons.lockT / need, 0, 1), s = lerp(44, 19, p); const lc = Weapons.locked ? R : '#fff'; if (!Weapons.locked || blink || true) this.line(lc, Weapons.locked ? 2.6 : 1.6, k => { k.moveTo(q.x, q.y - s); k.lineTo(q.x + s, q.y); k.lineTo(q.x, q.y + s); k.lineTo(q.x - s, q.y); k.closePath(); }); this.text(Weapons.locked ? 'LOCK' : 'Locking', q.x, q.y + s + 12, lc, 13, 'center', 700); } }
    else if (id === 'hf' || id === 'aa') this.text(id === 'hf' ? 'Put a vehicle in the box' : 'Put an aircraft in the circle', cx, cy + (id === 'hf' ? 48 : 68), col, 12);
  },
  flight(col) {
    const { cx, cy, W } = this, P = Player, o = clamp(W * .27, 92, 190), kt = Math.round(hyp(P.v.x, P.v.z) * 2.6), ft = Math.round((P.p.y - World.h(P.p.x, P.p.z)) * 3.28);
    this.text(String(kt), cx - o, cy, col, 17, 'right', 700); this.text('kt', cx - o, cy + 15, col, 11, 'right'); this.text(String(ft), cx + o, cy, col, 17, 'left', 700); this.text('ft', cx + o, cy + 15, col, 11, 'left');
    /* altitude ladder */ const f = clamp(ft / 500, 0, 1); this.line(col, 1.2, k => { k.moveTo(cx + o - 9, cy - 34); k.lineTo(cx + o - 9, cy + 34); k.moveTo(cx + o - 15, cy + 34 - 68 * f); k.lineTo(cx + o - 9, cy + 34 - 68 * f); });
    /* compass tape */ const hd = compass(P.look.x, P.look.z), y = 17, w = this.port ? Math.min(66, W * .15) : 92, X = this.port ? 114 + w : cx; this.line(col, 1.1, k => { for (let d = -40; d <= 40; d += 5) { const a = Math.round((hd + d) / 5) * 5, off = wrapPi((a - hd) * DEG) / DEG; if (Math.abs(off) > 38) continue; const px = X + off / 38 * w; k.moveTo(px, y + 9); k.lineTo(px, y + (a % 15 ? 12 : 16)); } k.moveTo(X, y + 18); k.lineTo(X - 4, y + 24); k.lineTo(X + 4, y + 24); k.closePath(); });
    const nm = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }; for (let a = 0; a < 360; a += 45) { const off = wrapPi((a - hd) * DEG) / DEG; if (Math.abs(off) < 36) this.text(nm[a], X + off / 38 * w, y, col, 13, 'center', 700); }
  },
  /* Arrows at the screen edge toward objectives that are out of view. */
  pointers(blink) {
    const { cx, cy, W, H, A } = this, P = Player; const L = Units.all.filter(u => u.alive && Game.isTarget(u)).sort((a, b) => a.pd - b.pd).slice(0, 3); const list = L.map(u => ({ p: Units.centre(u).clone(), c: A, d: u.pd })); if (Game.needFarp && Game.farp) list.push({ p: Game.farp.p, c: this.B, d: P.p.distanceTo(Game.farp.p), n: 'FARP' });
    for (const o of list) { const q = this.proj(o.p); if (q.on) { if (o.n) { this.line(o.c, 1.6, k => k.rect(q.x - 7, q.y - 7, 14, 14)); this.text(`FARP ${Math.round(o.d)} m`, q.x, q.y - 17, o.c, 12); } continue; } const a = wrapPi(Math.atan2(o.p.x - P.p.x, o.p.z - P.p.z) - P.yaw), s = a > 0 ? -1 : 1, X = cx + s * Math.min(W * .42, 300), Y = cy + 46 + clamp((Math.abs(a) - .6) * 18, 0, 46); this.line(o.c, 2.4, k => { k.moveTo(X - s * 7, Y - 9); k.lineTo(X + s * 5, Y); k.lineTo(X - s * 7, Y + 9); }); this.text(`${o.n ? 'FARP ' : ''}${Math.round(o.d)}`, X - s * 12, Y, o.c, 12, s > 0 ? 'right' : 'left'); }
  },
  radar(blink) {
    const x = this.x, P = Player, r = this.port ? 44 : clamp(this.H * .125, 40, 56), X = 14 + r, Y = 12 + r, rng = 1300; x.fillStyle = 'rgba(10,16,9,.5)'; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); this.line('rgba(157,255,134,.75)', 1, k => { k.arc(X, Y, r, 0, TAU); }); x.beginPath(); x.arc(X, Y, r * .5, 0, TAU); x.moveTo(X, Y); const hf = Math.atan(Math.tan(Gfx.cam.fov * DEG / 2) * Gfx.cam.aspect); x.lineTo(X - Math.sin(hf) * r, Y - Math.cos(hf) * r); x.moveTo(X, Y); x.lineTo(X + Math.sin(hf) * r, Y - Math.cos(hf) * r); x.strokeStyle = 'rgba(157,255,134,.28)'; x.lineWidth = 1; x.stroke();
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw), at = (px, pz, pin) => { const dx = px - P.p.x, dz = pz - P.p.z; let u = (-dx * c + dz * s) / rng * r, v = -(dx * s + dz * c) / rng * r; const l = hyp(u, v); if (l > r - 3) { if (!pin) return null; u *= (r - 3) / l; v *= (r - 3) / l; } return [X + u, Y + v]; };
    const dot = (q, col, z) => { if (!q) return; x.fillStyle = col; x.fillRect(q[0] - z, q[1] - z, z * 2, z * 2); };
    for (const u of Units.all) { if (!u.alive || u.hp > 9000) continue; const m = Game.isTarget(u); if (u.side) dot(at(u.p.x, u.p.z), this.B, 1.4); else if (!m) dot(at(u.p.x, u.p.z), this.R, u.d.foot ? .8 : 1.5); }
    for (const u of Units.all) if (u.alive && Game.isTarget(u)) { const q = at(u.p.x, u.p.z, true); x.fillStyle = this.A; x.beginPath(); x.moveTo(q[0], q[1] - 3.6); x.lineTo(q[0] + 3.6, q[1]); x.lineTo(q[0], q[1] + 3.6); x.lineTo(q[0] - 3.6, q[1]); x.fill(); }
    if (Game.farp) { const q = at(Game.farp.p.x, Game.farp.p.z, true); x.strokeStyle = this.B; x.lineWidth = 1.6; x.strokeRect(q[0] - 3, q[1] - 3, 6, 6); }
    if (Coop.on && Mate.alive) dot(at(Mate.p.x, Mate.p.z, true), this.M, 2.6);
    for (const m of Weapons.shots) if (m.k === 'sam' && blink) dot(at(m.p.x, m.p.z, true), '#fff', 2); x.fillStyle = this.G; x.beginPath(); x.moveTo(X, Y - 5); x.lineTo(X + 3.5, Y + 4); x.lineTo(X - 3.5, Y + 4); x.fill();
  },
  status(blink, col) {
    const x = this.x, W = this.W, P = Player, w = this.port ? 62 : 96, X = W - 66 - w, h = clamp(P.hp / 100, 0, 1), c = h > .5 ? col : h > .25 ? this.A : blink ? '#fff' : this.R; this.text(this.port ? String(Game.score) : `Score ${Game.score}`, X + w, 18, col, 13, 'right', 700); x.fillStyle = 'rgba(8,14,6,.55)'; x.fillRect(X - 1, 29, w + 2, 9); x.fillStyle = c; x.fillRect(X, 30, w * h, 7); this.text('Hull', X + w, 47, c, 11, 'right');
    if (Game.rearming) this.text('Rearming', this.cx, this.cy + 62, this.B, 15, 'center', 700); 
  }
};

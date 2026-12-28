'use strict';
/* Every sound is synthesised at start-up, so there are no audio files to download. */
const Snd = {
  ctx: null, buf: {}, vol: Store.get('vol', .8), music: Store.get('music', true), tones: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx, sr = c.sampleRate;
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.release.value = .18;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = .5; this.mus.connect(this.master);
    const mk = (n, len, f) => { const b = c.createBuffer(1, Math.floor(sr * len), sr), d = b.getChannelData(0); f(d, d.length); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < d.length; i++) d[i] *= .95 / (m || 1); this.buf[n] = b; };
    /* noise through a one-pole low-pass whose cutoff follows cut(t) */
    const noise = (d, env, cut, mix) => { let y = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, k = 1 - Math.exp(-TAU * cut(t) / sr); y += ((Math.random() * 2 - 1) - y) * k; y2 += (y - y2) * Math.min(1, k * 1.6); d[i] += y2 * env(t) * mix; } };
    const sine = (d, f, env, mix) => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; p += TAU * f(t) / sr; d[i] += Math.sin(p) * env(t) * mix; } };
    mk('gun', .2, d => { noise(d, t => Math.exp(-t * 34), t => 3600 * Math.exp(-t * 26) + 300, 3); sine(d, t => 118 * Math.exp(-t * 9) + 46, t => Math.exp(-t * 24), 1.1); });
    mk('boom0', 2.6, d => { noise(d, t => Math.exp(-t * 2.2), t => 1700 * Math.exp(-t * 4.5) + 75, 5); sine(d, t => 74 * Math.exp(-t * 2.4) + 24, t => Math.exp(-t * 3), 1); });
    mk('boom1', 3.2, d => { noise(d, t => Math.exp(-t * 1.6) * (.75 + .25 * Math.sin(t * 31)), t => 1050 * Math.exp(-t * 3) + 60, 6); sine(d, t => 58 * Math.exp(-t * 1.6) + 20, t => Math.exp(-t * 2.2), 1.1); });
    mk('pop', .7, d => { noise(d, t => Math.exp(-t * 9), t => 2600 * Math.exp(-t * 9) + 120, 4); });
    mk('rocket', 1.1, d => { noise(d, t => Math.min(1, t * 60) * Math.exp(-t * 4), t => 5200 * Math.exp(-t * 3.4) + 350, 3); });
    mk('missile', 2.1, d => { noise(d, t => Math.min(1, t * 24) * Math.exp(-t * 1.8), t => 3000 * Math.exp(-t * 1.7) + 220, 3); sine(d, t => 190 - t * 50, t => Math.exp(-t * 3), .16); });
    mk('flare', .5, d => { noise(d, t => Math.exp(-t * 10), t => 6000 * Math.exp(-t * 6) + 700, 2); sine(d, t => 240 * Math.exp(-t * 14) + 70, t => Math.exp(-t * 18), .8); });
    mk('hit', .34, d => { noise(d, t => Math.exp(-t * 20), t => 2100, 2); sine(d, t => 340 - t * 300, t => Math.exp(-t * 15), .7); sine(d, t => 913, t => Math.exp(-t * 24), .35); });
    mk('hog', 2.3, d => { for (let i = 0; i < d.length; i++) { const t = i / sr, ph = (t * 66) % 1; d[i] = ((ph * 2 - 1) * .7 + (Math.random() * 2 - 1) * .5 * (1 - ph)) * Math.min(1, t * 14) * smooth(2.3, 1.7, t); } let y = 0; for (let i = 0; i < d.length; i++) { y += (d[i] - y) * .2; d[i] = y; } });
    mk('jet', 5, d => { noise(d, t => Math.exp(-((t - 2.3) ** 2) * 1.5), t => 700 + 2600 * Math.exp(-((t - 2.1) ** 2) * 2), 3); });
    mk('squelch', .1, d => { noise(d, t => .7, t => 4200, 2); });
    mk('drum', .9, d => { sine(d, t => 92 * Math.exp(-t * 12) + 44, t => Math.exp(-t * 5.5), 1); noise(d, t => Math.exp(-t * 40), t => 900, .8); });
    mk('tick', .09, d => { noise(d, t => Math.exp(-t * 60), t => 8000, 1); });
    /* One rotor loop: 5 blade slaps plus wash; playback speed follows airspeed. */
    mk('rotor', .4, (d, n) => { const slaps = 5; let y = 0; for (let i = 0; i < n; i++) { const t = (i / n * slaps) % 1, k = .05 + .1 * Math.exp(-t * 7); y += ((Math.random() * 2 - 1) - y) * k; d[i] = y * (.35 + 2.1 * Math.exp(-t * 6)) + Math.sin(t * 9.5) * Math.exp(-t * 7) * .55; } });
    const src = this.rotorSrc = c.createBufferSource(); src.buffer = this.buf.rotor; src.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 820; this.rotorG = c.createGain(); this.rotorG.gain.value = 0; src.connect(lp); lp.connect(this.rotorG); this.rotorG.connect(this.master); src.start();
    this.turb = c.createGain(); this.turb.gain.value = 0; for (const f of [612, 917, 1228]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = 200 / f * .2; o.connect(g); g.connect(this.turb); o.start(); } this.turb.connect(this.master);
    /* Held warning tones: lock growl, hostile radar, inbound missile. */
    const tone = (n, type, f, lfo, depth) => { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(), v = c.createGain(); o.type = type; o.frequency.value = f; l.type = 'square'; l.frequency.value = lfo; lg.gain.value = depth; v.gain.value = depth; g.gain.value = 0; l.connect(lg); lg.connect(v.gain); o.connect(v); v.connect(g); g.connect(this.master); o.start(); l.start(); this.tones[n] = g; };
    tone('lock', 'square', 1320, 7, .5); tone('growl', 'sawtooth', 164, 23, .5); tone('radar', 'square', 740, 3.4, .5); tone('missile', 'square', 990, 11, .5);
    this.beat = 0; this.next = c.currentTime + .2;
  },
  setVol(v) { this.vol = v; if (this.ctx) this.master.gain.value = v; Store.set('vol', v); },
  play(n, vol = 1, rate = 1, pan = 0, delay = 0, bus) {
    if (!this.ctx || !this.buf[n]) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); let o = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); o = p; } o.connect(bus || this.sfx); s.start(c.currentTime + delay);
  },
  where(x, y, z) { const dx = x - Player.p.x, dz = z - Player.p.z, d = hyp(dx, y - Player.p.y, dz); return { d, pan: d < 5 ? 0 : (-dx * Math.cos(Player.yaw) + dz * Math.sin(Player.yaw)) / d * .8 }; },
  at(n, x, y, z, vol, rate = 1, ref = 160) { const w = this.where(x, y, z), v = vol * ref / (ref + w.d); if (v > .012) this.play(n, v, rate, w.pan, Math.min(w.d / 700, 2.2)); },
  boom(x, y, z, s) { this.at(s < .8 ? 'pop' : s < 2 ? 'boom0' : 'boom1', x, y, z, Math.min(1.5, .5 + s * .35), rand(.85, 1.15) * (s > 3 ? .8 : 1), 210); },
  tone(n, on, v = .05) { const g = this.tones[n]; if (g) g.gain.setTargetAtTime(on ? v : 0, this.ctx.currentTime, .02); },
  quiet() { for (const n in this.tones) this.tone(n, false); if (this.ctx) { this.rotorG.gain.setTargetAtTime(0, this.ctx.currentTime, .1); this.turb.gain.setTargetAtTime(0, this.ctx.currentTime, .1); } },
  radio() { this.play('squelch', .13, 1.1); this.play('squelch', .09, .9, 0, .16); },
  ui(up) { this.play('tick', .5, up ? 1.3 : 1); },
  update(dt, flying) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (flying) { const sp = clamp(hyp(Player.v.x, Player.v.z) / 50, 0, 1); this.rotorG.gain.setTargetAtTime(.3 + sp * .07, t, .1); this.rotorSrc.playbackRate.setTargetAtTime(.97 + sp * .1, t, .2); this.turb.gain.setTargetAtTime(.05, t, .2); }
    /* Low percussion and bass pulse; busier while enemies are shooting. */
    if (!this.music) { this.next = t + .1; return; }
    if (this.next < t - 1) this.next = t;
    while (this.next < t + .12) {
      const b = this.beat % 32, hot = flying ? Player.heat : .35, st = 60 / 88 / 4, at = this.next - t, d = (v, r) => this.play('drum', v, r, 0, at, this.mus);
      if (b % 16 === 0) d(.6, .8); if (b === 10 || b === 26) d(.42, .95); if (hot > .3 && b % 16 === 6) d(.4, 1.25); if (hot > .5 && b % 4 === 2) d(.2, 1.7); if (b > 28) d(.3, 1.5 - (b - 28) * .12); if (hot > .4 && b % 2 === 0) this.play('tick', .07, .7, 0, at, this.mus);
      if (b % 16 === 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = [36.7, 36.7, 43.65, 34.65][(this.beat >> 5) % 4]; f.type = 'lowpass'; f.frequency.value = 190; g.gain.setValueAtTime(0, this.next); g.gain.linearRampToValueAtTime(.2, this.next + .5); g.gain.linearRampToValueAtTime(0, this.next + st * 17); o.connect(f); f.connect(g); g.connect(this.mus); o.start(this.next); o.stop(this.next + st * 17); }
      this.beat++; this.next += st;
    }
  }
};

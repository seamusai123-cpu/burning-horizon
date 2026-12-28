'use strict';
/* Small maths, noise and DOM helpers shared by every other file. */
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const V3 = THREE.Vector3;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
const turnTo = (a, b, max) => a + clamp(wrapPi(b - a), -max, max);
const hyp = Math.hypot;
const $ = id => document.getElementById(id);

/* World directions. yaw 0 looks along +Z; model noses point along +Z. */
const dirFrom = (yaw, pitch, out = new V3()) =>
  out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
/* Compass: north is -Z, east is +X. */
const compass = (x, z) => ((Math.atan2(x, -z) / DEG) + 360) % 360;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class Noise {
  constructor(seed) {
    const r = seeded(seed);
    this.t = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) this.t[i] = r();
  }
  at(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8, t = this.t;
    const a = t[x0 + y0], b = t[x1 + y0], c = t[x0 + y1], d = t[x1 + y1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  fbm(x, y, o = 4) {
    let s = 0, a = .5, n = 0;
    for (let i = 0; i < o; i++) { s += this.at(x, y) * a; n += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; }
    return s / n;
  }
}

/* Saved progress and settings. Storage can be missing, so every call is guarded. */
const Store = {
  data: {},
  load() { try { this.data = JSON.parse(localStorage.getItem('burning-horizon') || '{}') || {}; } catch (e) { this.data = {}; } },
  get(k, d) { return this.data[k] === undefined ? d : this.data[k]; },
  set(k, v) { this.data[k] = v; try { localStorage.setItem('burning-horizon', JSON.stringify(this.data)); } catch (e) { /* private mode */ } }
};
Store.load();

'use strict';
/* Low-poly models built from boxes and cylinders. Noses point along +Z, metres, y=0 on the ground.
   Each entry returns { parts: { name: [Geo, pivotXYZ, parentName] } }. */
const C_ = { tan: 0xb39d6e, tan2: 0xa08a5e, green: 0x6c6b46, dk: 0x2a2724, tyre: 0x24211f, steel: 0x54524d, us: 0xc2a77c, us2: 0xab9169, od: 0x5c6349, od2: 0x4b513d, glass: 0x1b2a30, white: 0xe6e2d6, red: 0x9c3526 };

const wheels = (g, zs, x, r = .62, w = .5) => zs.forEach(z => g.mirror(s => { g.cyl(x * s, r, z, r, w, 'x', C_.tyre, { heat: .62 }); g.cyl(x * s + s * .03, r, z, r * .45, w, 'x', C_.steel, { heat: .66, seg: 6 }); }));
const tracks = (g, x, len, r = .5, w = .62, n = 6, top = 1.05) => g.mirror(s => {
  g.box(x * s, .55, 0, w, top, len, C_.dk, { td: 1.1, heat: .62 }); g.box(x * s, .12, 0, w, .24, len * .8, C_.dk, { heat: .62, td: 1.18 });
  for (let i = 0; i < n; i++) g.cyl(x * s + s * .07, r, (i / (n - 1) - .5) * len * .82, r * .82, w, 'x', C_.steel, { heat: .72, seg: 8 });
});
const drum = (g, x, y, z, c) => g.cyl(x, y, z, .42, 1.5, 'x', c, { heat: .42 });

const MODELS = {
  tank() {
    const h = new Geo(), t = new Geo(), a = C_.tan, b = C_.tan2;
    tracks(h, 1.45, 6.3);
    h.box(0, .95, -.1, 2.4, .8, 6.2, b, { heat: .5 }); h.box(0, 1.42, -.45, 3.5, .34, 5.7, a, { heat: .5 });
    h.box(0, 1.15, 3, 3.1, .9, 1.4, a, { td: .1, tz: -.62, heat: .46 }); h.mirror(s => { h.box(1.5 * s, 1.24, 3, .7, .1, .9, b); h.cyl(.9 * s, 1.42, 2.85, .13, .16, 'z', C_.white, { seg: 6 }); });
    h.box(0, 1.66, -2.45, 2.7, .16, 1.7, C_.dk, { heat: 1 }); for (let i = 0; i < 4; i++) h.box(0, 1.76, -3.05 + i * .4, 2.3, .07, .16, b, { heat: .95 });
    drum(h, -.8, 1.75, -3.55, b); drum(h, .8, 1.75, -3.55, b); h.mirror(s => h.box(1.62 * s, 1.68, .2, .36, .22, 3.2, b));
    t.cyl(0, .42, 0, 1.5, .8, 'y', a, { r2: 1.02, seg: 10, heat: .5 }); t.box(0, .44, 1.05, 1.7, .62, 1, a, { tw: .7, td: .5, tz: -.2, heat: .5 });
    t.cyl(-.5, .95, -.2, .36, .3, 'y', b, { seg: 8 }); t.box(-.5, 1.2, .25, .12, .12, 1.2, C_.dk); t.box(0, .4, -1.45, 2.1, .5, .7, b, { tw: .85 }); t.box(.75, .75, .85, .4, .36, .34, C_.dk, { heat: .7 });
    t.cyl(0, .46, 3.2, .115, 4.6, 'z', b, { seg: 7, heat: .72 }); t.cyl(0, .46, 3.35, .19, .8, 'z', b, { seg: 7, heat: .72 }); t.cyl(0, .46, 1.7, .2, .7, 'z', a, { seg: 7 });
    return { hull: [h], turret: [t, [0, 1.6, .15]] };
  },
  bmp() {
    const h = new Geo(), t = new Geo(), a = C_.tan2, b = C_.tan;
    tracks(h, 1.25, 5.6, .42, .5, 6, .85);
    h.box(0, .95, -.5, 2.3, .8, 5, a); h.box(0, 1.5, -.6, 2.75, .5, 4.8, b, { tw: .84, td: .98 }); h.box(0, 1.12, 2.6, 2.7, 1, 2, b, { td: .06, tz: -.94, tw: .9 });
    h.box(.62, 1.62, 1.35, 1, .1, 1.1, C_.dk, { heat: 1, rx: .12 }); h.mirror(s => { h.box(.62 * s, 1.3, -3.05, 1, 1.05, .14, a); h.box(.55 * s, 1.8, -1.7, .85, .08, 1.5, a); for (let i = 0; i < 3; i++) h.box(1.24 * s, 1.5, -2.4 + i * .8, .1, .16, .25, C_.dk); });
    t.cyl(0, .26, 0, .9, .52, 'y', a, { r2: .6, seg: 9 }); t.cyl(0, .3, 1.4, .1, 1.7, 'z', C_.dk, { seg: 6, heat: .7 }); t.box(0, .62, .7, .14, .16, 1.3, C_.green); t.cyl(-.3, .62, -.1, .14, .16, 'y', C_.white, { seg: 6 });
    return { hull: [h], turret: [t, [0, 1.74, .1]] };
  },
  zsu() {
    const h = new Geo(), t = new Geo(), g = new Geo(), a = C_.tan, b = C_.tan2;
    tracks(h, 1.3, 5.6, .45, .55); h.box(0, 1.05, 0, 2.3, .8, 5.6, b); h.box(0, 1.42, 0, 3, .34, 5.4, a, { td: .95 }); h.box(0, 1.15, 2.8, 2.7, .7, .8, a, { td: .2, tz: -.3 }); h.box(0, 1.62, -2, 2.2, .14, 1.2, C_.dk, { heat: 1 });
    t.box(0, .5, -.1, 2.9, 1, 3, a, { tw: .86, td: .84, heat: .52 }); t.box(0, 1.25, -1.2, .3, .7, .3, b); t.cyl(0, 1.9, -1.15, .85, .22, 'z', b, { r2: .4, seg: 10, heat: .6 }); t.mirror(s => t.box(1.15 * s, .55, 1.45, .4, .6, .4, b));
    for (const x of [-.45, .45]) for (const y of [-.14, .2]) { g.cyl(x, y, 1, .075, 2.2, 'z', C_.dk, { seg: 6, heat: .95 }); g.cyl(x, y, .5, .13, .9, 'z', C_.steel, { seg: 6, heat: .8 }); } g.box(0, 0, -.1, 1.5, .7, .7, b);
    return { hull: [h], turret: [t, [0, 1.6, -.1]], gun: [g, [0, .6, 1.2], 'turret'] };
  },
  sam() {
    const h = new Geo(), t = new Geo(), a = C_.tan2, b = C_.tan;
    wheels(h, [2.8, 0, -2.8], 1.3, .72, .55); h.box(0, 1.35, 0, 2.7, 1.1, 8.6, a, { tw: .94, td: .97 }); h.box(0, 1.35, 4.4, 2.6, 1, 1.2, b, { td: .1, tz: -.45 }); h.box(0, 2.05, 2.9, 2.4, .55, 2.2, b, { tw: .85, td: .7 }); h.box(0, 2.15, 4.02 - .1, 1.8, .3, .1, C_.glass, { rx: -.5 }); h.box(0, 1.98, -3.2, 2.2, .14, 1.6, C_.dk, { heat: 1 });
    t.cyl(0, .3, 0, 1.05, .6, 'y', b, { seg: 10 }); t.box(0, 1, 0, 1.3, 1, 1.2, a); t.mirror(s => { t.box(1.15 * s, 1.35, 0, .8, .75, 3, b, { rx: -.35, heat: .55 }); t.cyl(1.15 * s, 1.85, 1.35, .24, .2, 'z', C_.white, { seg: 6, rx: -.35 }); });
    t.cyl(0, 1.3, .75, .75, .2, 'z', C_.steel, { r2: .5, seg: 10, heat: .7 }); t.box(0, 2.25, -.3, 2, .85, .16, C_.steel, { heat: .65, rx: -.15 });
    return { hull: [h], turret: [t, [0, 1.9, -.6]] };
  },
  truck() {
    const h = new Geo(), a = C_.green, b = 0x7b7650;
    wheels(h, [2.5, -1.3, -2.6], 1.05); h.box(0, .95, -.2, 1, .3, 7, C_.dk); h.box(0, 1.55, 3, 1.5, .9, 1.7, a, { tw: .9, heat: 1 }); h.mirror(s => { h.box(1 * s, 1.35, 2.7, .55, .3, 1.7, a); h.cyl(.85 * s, 1.4, 3.75, .18, .12, 'z', C_.white, { seg: 6 }); });
    h.box(0, 1.9, 1.45, 2.3, 1.6, 1.6, a, { tw: .92, td: .9, heat: .6 }); h.box(0, 2.25, 2.2, 1.9, .65, .12, C_.glass, { rx: -.12, heat: .7 }); h.mirror(s => h.box(1.12 * s, 2.25, 1.5, .1, .6, .9, C_.glass)); h.box(0, 1.45, -1.9, 2.5, .5, 4.6, b);
    h.cyl(0, 1.8, -1.9, 1.28, 4.5, 'z', 0x8f8660, { seg: 10, flat: 1.15 }); for (let i = 0; i < 4; i++) h.cyl(0, 1.8, -3.7 + i * 1.2, 1.32, .12, 'z', b, { seg: 10, flat: 1.15 });
    return { hull: [h] };
  },
  fuel() {
    const h = new Geo(), a = C_.tan2;
    wheels(h, [2.5, -1.3, -2.6], 1.05); h.box(0, .95, -.2, 1, .3, 7, C_.dk); h.box(0, 1.55, 3, 1.5, .9, 1.7, a, { tw: .9, heat: 1 }); h.box(0, 1.9, 1.45, 2.3, 1.6, 1.6, a, { tw: .92, td: .9, heat: .6 }); h.box(0, 2.25, 2.2, 1.9, .65, .12, C_.glass, { rx: -.12 });
    h.cyl(0, 2.1, -1.95, 1.15, 4.7, 'z', 0xb5a883, { seg: 12, heat: .36 }); h.box(0, 2.1, -1.95, 2.42, .34, 4.2, C_.red, { heat: .36 }); h.cyl(0, 3.3, -1.6, .35, .25, 'y', C_.steel, { seg: 7 }); h.box(0, 1.4, -4.2, 2, .5, .3, C_.dk);
    return { hull: [h] };
  },
  guntruck() {
    const h = new Geo(), t = new Geo(), g = new Geo(), a = 0xb8a988;
    wheels(h, [1.7, -1.5], .95, .5, .36); h.box(0, .95, 0, 1.9, .55, 5, a); h.box(0, 1.35, 1.95, 1.75, .4, 1.3, a, { td: .85, heat: 1 }); h.box(0, 1.7, .55, 1.8, 1, 1.5, a, { tw: .84, td: .72, heat: .6 }); h.box(0, 1.8, 1.22, 1.45, .6, .1, C_.glass, { rx: -.45 }); h.box(0, 1.35, -1.6, 1.9, .3, 1.9, 0x8d8064); h.box(0, .8, 2.55, 1.8, .3, .2, C_.dk);
    t.cyl(0, .3, 0, .3, .7, 'y', C_.steel, { seg: 7 }); t.box(0, 1.1, -.55, .4, 1, .34, 0x6d6647, { heat: .9 }); t.cyl(0, 1.75, -.55, .17, .34, 'y', C_.dk, { heat: .95, seg: 6 }); g.mirror(s => g.cyl(.22 * s, 0, .9, .055, 2.1, 'z', C_.dk, { seg: 5, heat: .9 })); g.box(0, 0, 0, .7, .3, .7, C_.steel); g.box(0, .12, .4, 1.2, .8, .06, 0x8d8064);
    return { hull: [h], turret: [t, [0, 1.45, -1.5]], gun: [g, [0, .85, .1], 'turret'] };
  },
  aagun() {
    const h = new Geo(), t = new Geo(), g = new Geo(), a = C_.green;
    h.cyl(0, .25, 0, 1.3, .3, 'y', C_.steel, { seg: 8 }); for (let i = 0; i < 4; i++) h.box(Math.sin(i * Math.PI / 2) * 1.6, .18, Math.cos(i * Math.PI / 2) * 1.6, .4, .2, 2.2, C_.steel, { ry: i * Math.PI / 2 });
    for (let i = 0; i < 12; i++) { const n = i / 12 * TAU; h.box(Math.sin(n) * 3.6, .55, Math.cos(n) * 3.6, 2, 1.2, .9, i % 2 ? 0xa8976e : 0x9b8a62, { ry: n, tw: .9, td: .6, heat: .42 }); }
    t.box(0, .75, -.1, 1.3, .9, 1.4, a, { tw: .7, td: .6 }); t.mirror(s => { t.box(.95 * s, .7, -.4, .42, .8, .42, 0x6d6647, { heat: .92 }); t.cyl(.95 * s, 1.27, -.4, .17, .32, 'y', C_.dk, { heat: .95, seg: 6 }); });
    for (const x of [-.32, .32]) for (const y of [-.12, .16]) g.cyl(x, y, 1.3, .06, 2.6, 'z', C_.dk, { seg: 5, heat: .9 }); g.box(0, 0, 0, 1, .55, .8, C_.steel); g.box(0, .1, .5, 1.8, 1, .07, a);
    return { hull: [h], turret: [t, [0, .4, 0]], gun: [g, [0, 1.15, .1], 'turret'] };
  },
  scud() {
    const h = new Geo(), m = new Geo(), a = C_.green, b = 0x7e7a55;
    wheels(h, [4.7, 2.6, -1.8, -3.9], 1.3, .78, .6); h.box(0, 1.35, 0, 1.8, .6, 12.4, C_.dk); h.box(0, 1.65, -.6, 3, .5, 10, b, { heat: .5 });
    h.mirror(s => { h.box(1.05 * s, 2.1, 5.1, .95, 1.5, 2.3, a, { tw: .86, td: .85, heat: .6 }); h.box(1.05 * s, 2.45, 6.18, .75, .55, .1, C_.glass, { rx: -.12 }); h.box(1.25 * s, 2.2, .8, .6, .8, 4.6, a); }); h.box(0, 2, 4.2, .9, .8, .7, C_.dk, { heat: 1 }); h.box(0, 2, -5.4, 1.6, 1, .7, a);
    m.cyl(0, .35, 4.3, .46, 8.8, 'z', 0x8b8a64, { seg: 10, heat: .5 }); m.cyl(0, .35, 9.7, .46, 2.2, 'z', 0x9d9a72, { r2: 0, seg: 10, heat: .5 }); m.cyl(0, .35, 7.7, .47, .3, 'z', C_.white, { seg: 10 }); for (let i = 0; i < 4; i++) { const n = i * Math.PI / 2 + .78; m.box(Math.sin(n) * .68, .35 + Math.cos(n) * .68, .4, .06, .7, 1.1, b, { rz: -n }); }
    m.box(0, -.2, 4, .9, .3, 8.4, C_.dk); m.box(0, .3, 7, 1.15, 1, .25, C_.dk); m.box(0, .3, 1.7, 1.15, 1, .25, C_.dk);
    return { hull: [h], gun: [m, [0, 2.25, -5.2]] };
  },
  radar() {
    const h = new Geo(), t = new Geo(), a = C_.green;
    wheels(h, [2.3, -1.2, -2.5], 1.05); h.box(0, 1, 0, 2.5, .4, 7.4, C_.dk); h.box(0, 1.9, 2.4, 2.3, 1.7, 1.8, a, { tw: .92, td: .86, heat: .6 }); h.box(0, 2.2, 3.28, 1.9, .6, .1, C_.glass); h.box(0, 2.35, -1.2, 2.6, 2.3, 4.6, 0x7b7650, { heat: .8 }); h.mirror(s => h.box(2.2 * s, .5, -1.4, 2, .24, .3, C_.steel)); h.box(1.31, 2.6, -1.4, .06, .9, 1.6, C_.dk, { heat: .95 });
    t.cyl(0, 1.5, 0, .22, 3.4, 'y', C_.steel, { seg: 7 }); const w = 0x8d8c74;
    for (const y of [2.5, 4.6]) { for (let i = -3; i <= 3; i++) { const z = Math.abs(i) * .1; t.box(i * 1.02, y, .25 + z * i * i * .12, .92, 1.6, .1, w, { rx: -.12, ry: -i * .07, heat: .68 }); } t.box(0, y, 0, 7, .14, .14, C_.steel); } for (const y of [2.5, 4.6]) t.box(0, y, 1.5, .5, .3, .5, C_.steel, { heat: .9 }); t.box(0, 3.5, .8, .12, .12, 1.4, C_.steel);
    return { hull: [h], turret: [t, [0, 3.5, -1.6]] };
  },
  howitzer() {
    const h = new Geo(), g = new Geo(), a = C_.green;
    h.mirror(s => { h.cyl(.95 * s, .6, 0, .6, .3, 'x', C_.tyre, { heat: .5 }); h.box(1.1 * s, .3, -2.4, .3, .3, 4.4, a, { ry: s * .32 }); h.box(.9 * s, 1.2, .35, 1, 1.3, .1, a, { rx: -.1 }); }); h.box(0, .75, 0, 1.4, .6, 1, C_.steel);
    for (const p of [[-1.6, -1.4], [1.7, -1.8], [1.2, .2 - 2.8]]) { h.box(p[0], .85, p[1], .46, 1.2, .36, 0x6d6647, { heat: .92 }); h.cyl(p[0], 1.6, p[1], .18, .34, 'y', C_.dk, { heat: .95, seg: 6 }); } h.box(3.1, .35, -2.4, 1.6, .7, 1, 0x7c6a45);
    g.cyl(0, 0, 2.3, .13, 4.6, 'z', a, { seg: 7, heat: .85 }); g.box(0, 0, 4.7, .42, .34, .6, a, { heat: .9 }); g.cyl(0, .3, .8, .13, 1.9, 'z', C_.steel, { seg: 6 }); g.box(0, 0, -.2, .55, .6, .9, C_.steel);
    return { hull: [h], gun: [g, [0, 1.25, .1]] };
  },
  bunker() {
    const h = new Geo(), t = new Geo(), c = 0x9b927f, s = 0xa8976e;
    h.box(0, 1.6, 0, 13, 4.2, 11, s, { tw: .72, td: .7, heat: .44 }); h.box(0, 2, 1.6, 8.5, 3, 8, c, { heat: .55, tw: .92 }); h.box(0, 2.55, 5.6, 6.4, .8, .2, 0x15120f, { heat: .95 }); h.box(0, 3.8, 1, 9, .7, 8.6, c, { tw: .8, td: .8, heat: .5 });
    for (let i = -3; i <= 3; i++) h.box(i * 1.7, .5, 6.7, 1.6, 1.1, .9, i % 2 ? 0xa8976e : 0x96865f, { tw: .9, td: .6 });
    t.cyl(0, 2, 0, .07, 4, 'y', C_.steel, { seg: 4 }); t.cyl(.9, 1.2, 0, .05, 3, 'y', C_.steel, { seg: 4 }); t.cyl(0, 2.2, .3, .7, .15, 'z', C_.steel, { r2: .5, seg: 9, heat: .75 });
    return { hull: [h], turret: [t, [-1.5, 4, -1]] };
  },
  ammo() {
    const h = new Geo(), rnd = seeded(3);
    for (let i = 0; i < 16; i++) h.box((i % 4 - 1.5) * 2.1, .5 + (i >> 3) * .95, ((i >> 2) % 2 - .5) * 2.6, 1.9, .9, 2.2, [.44 + rnd() * .1, .42 + rnd() * .06, .26], { ry: (rnd() - .5) * .16, heat: .5 });
    for (let i = 0; i < 5; i++) h.cyl(5.2, .4 + (i > 2 ? .7 : 0), (i % 3 - 1) * .85 + (i > 2 ? .42 : 0), .36, 2.2, 'x', 0x77704a, { seg: 7, heat: .5 }); h.box(0, 2.6, 0, 9.4, .14, 6.2, 0x85774f, { rz: .05, heat: .45 });
    return { hull: [h] };
  },
  tankfarm() {
    const h = new Geo(); for (const p of [[-3.6, 0], [3.6, 0]]) { h.cyl(p[0], 2.7, p[1], 3, 5.4, 'y', 0xc4bda8, { seg: 14, heat: .36 }); h.cyl(p[0], 5.7, p[1], 3, .7, 'y', 0xb0a994, { r2: .3, seg: 14, heat: .34 }); h.cyl(p[0], 3.4, p[1], 3.06, .5, 'y', C_.red, { seg: 14, heat: .36 }); } h.box(0, .7, 3.4, 9, .3, .3, C_.steel, { heat: .6 });
    return { hull: [h] };
  },
  soldier(kind) {
    const h = new Geo(), a = 0x6d6647, sk = 0x8d6a4a;
    h.box(-.16, .42, .06, .22, .86, .26, 0x5f5a3f, { heat: .8, rx: .16 }); h.box(.16, .42, -.06, .22, .86, .26, 0x5f5a3f, { heat: .8, rx: -.16 }); h.box(0, 1.16, 0, .56, .72, .34, a, { tw: 1.1, heat: .85 }); h.box(0, 1.66, 0, .24, .26, .26, sk, { heat: 1 }); h.cyl(0, 1.82, 0, .2, .2, 'y', 0x565238, { r2: .12, seg: 7, heat: .8 });
    h.box(.2, 1.25, .34, .14, .14, .6, a, { heat: .85 }); h.box(-.24, 1.2, .28, .14, .14, .5, a, { heat: .85, ry: .5 });
    if (kind === 'tube') { h.cyl(.32, 1.62, .1, .09, 1.7, 'z', 0x4a4d33, { seg: 6 }); h.cyl(.32, 1.62, 1.02, .14, .3, 'z', 0x4a4d33, { r2: .04, seg: 6 }); } else h.box(.1, 1.22, .55, .07, .1, .95, C_.dk);
    return { hull: [h] };
  },
  hind() {
    const h = new Geo(), r = new Geo(), tr = new Geo(), a = 0x8f8258, b = 0x5f6242, u = 0x9fb0b4;
    h.box(0, 2, 0, 1.9, 1.7, 7, a, { tw: .8 }); h.box(0, 1.25, 0, 1.8, .5, 7, u, { heat: .5 }); h.box(0, 1.9, 4.3, 1.5, 1.4, 1.8, b, { td: .5, tz: -.4, tw: .6 }); h.cyl(0, 2.6, 3.1, .72, 1.2, 'y', C_.glass, { r2: .35, heat: .55 }); h.cyl(0, 2.1, 4.7, .66, 1, 'y', C_.glass, { r2: .3, heat: .55 }); h.cyl(0, 1.3, 5.3, .22, .8, 'z', C_.dk, { heat: .7 });
    h.box(0, 3.2, -.2, 1.5, .9, 4.4, b, { td: .8, tw: .7, heat: .8 }); h.mirror(s => { h.cyl(.45 * s, 3.3, 2, .34, .5, 'z', C_.dk, { heat: .9 }); h.cyl(.85 * s, 3.1, -1.5, .3, .9, 'x', C_.dk, { heat: 1 }); h.box(2.4 * s, 1.75, -.6, 3, .16, 1.5, a, { rz: -s * .22, td: .7 }); for (const x of [1.9, 2.9]) h.cyl(x * s, 1.35 - (x - 1.9) * .2, -.4, .32, 1.8, 'z', b, { heat: .5 }); h.box(3.85 * s, 1.15, -.6, .1, .8, 1.2, b); });
    h.box(0, 2.5, -6, .8, .9, 6.4, a, { tw: .7, td: 1.02 }); h.box(0, 3.7, -9, .2, 2.6, 1.6, b, { td: .5, tz: -.6 }); h.box(0, 2.6, -8.3, 3.6, .1, .8, b);
    for (let i = 0; i < 5; i++) r.box(Math.sin(i / 5 * TAU) * 4.4, 0, Math.cos(i / 5 * TAU) * 4.4, .5, .07, 8.6, C_.dk, { ry: i / 5 * TAU, heat: .55 }); r.cyl(0, -.2, 0, .4, .5, 'y', C_.steel);
    for (let i = 0; i < 3; i++) tr.box(0, Math.cos(i / 3 * TAU) * .95, Math.sin(i / 3 * TAU) * .95, .06, 1.9, .28, C_.dk, { rx: i / 3 * TAU });
    return { hull: [h], rotor: [r, [0, 4, 0]], tail: [tr, [-.3, 4.7, -9.5]] };
  },
  apache() {
    const h = new Geo(), r = new Geo(), tr = new Geo(), a = C_.od, b = C_.od2;
    h.box(0, 1.9, .2, 1.1, 1.5, 5, a, { tw: .86 }); h.box(0, 1.75, 3.6, .95, 1.1, 2.2, a, { td: .7, tz: -.3, tw: .7 }); h.box(0, 1.45, 4.85, .75, .7, .7, b); h.cyl(0, 1.5, 5.3, .3, .5, 'y', C_.dk, { heat: .7 }); h.cyl(0, 1.95, 5, .2, .3, 'y', C_.dk, { heat: .7 });
    h.box(0, 2.45, 3, .86, .7, 1.7, C_.glass, { td: .55, tz: -.2, tw: .7, heat: .5 }); h.box(0, 2.95, 1.6, .9, .8, 1.6, C_.glass, { td: .6, tz: -.2, tw: .7, heat: .5 }); h.box(0, 2.78, 2.35, .92, .07, .9, a);
    h.box(0, 2.95, -.5, .9, .9, 2.6, a, { td: .8 }); h.mirror(s => { h.box(.85 * s, 2.6, -.9, .7, .85, 2.7, b, { td: .85, heat: .85 }); h.box(.95 * s, 2.7, -2.4, .5, .6, .5, C_.dk, { heat: 1 }); h.box(.72 * s, 1.35, 1.9, .5, .6, 3.6, a); });
    h.mirror(s => { h.box(1.75 * s, 1.85, -.1, 2.2, .14, 1.1, a); h.cyl(1.55 * s, 1.35, 0, .32, 1.7, 'z', b, { seg: 9 }); h.cyl(1.55 * s, 1.35, .86, .28, .04, 'z', C_.dk, { seg: 9 }); for (const x of [-.18, .18]) for (const y of [0, -.36]) h.cyl(2.5 * s + x, 1.5 + y, .1, .09, 1.7, 'z', C_.dk, { seg: 6 }); h.box(2.5 * s, 1.5, 0, .1, .7, 1, b); h.cyl(1 * s, .45, 1.9, .42, .26, 'x', C_.tyre); h.box(.85 * s, .95, 1.9, .14, 1, .2, b); });
    h.cyl(0, .95, 3, .08, 1.7, 'z', C_.dk, { seg: 6, heat: .9 }); h.box(0, 1.05, 2.3, .3, .3, .8, b);
    h.box(0, 2.1, -4.7, .62, .8, 5.6, a, { tw: .7 }); h.box(0, 3.1, -7.5, .18, 2.5, 1.3, a, { td: .6, tz: -.5 }); h.box(0, 2.1, -7.9, 3.2, .1, .8, a); h.cyl(0, .9, -7.3, .22, .2, 'x', C_.tyre);
    h.cyl(0, 3.8, -.3, .28, .9, 'y', C_.steel, { seg: 7 }); for (let i = 0; i < 4; i++) r.box(Math.sin(i * Math.PI / 2 + .3) * 3.8, 0, Math.cos(i * Math.PI / 2 + .3) * 3.8, .5, .07, 7.2, C_.dk, { ry: i * Math.PI / 2 + .3 }); r.cyl(0, .1, 0, .4, .3, 'y', C_.steel);
    for (let i = 0; i < 4; i++) tr.box(0, Math.cos(i * 1.57) * .7, Math.sin(i * 1.57) * .7, .05, 1.4, .24, C_.dk, { rx: i * 1.57 });
    return { hull: [h], rotor: [r, [0, 4.3, -.3]], tail: [tr, [.25, 3.7, -8]] };
  },
  hog() {
    const h = new Geo(), a = 0x4f5a49, b = 0x5d5f55;
    h.cyl(0, 0, 0, .85, 11, 'z', a, { seg: 9 }); h.cyl(0, -.05, 6.5, .85, 2, 'z', b, { r2: .3, seg: 9 }); h.cyl(0, -.3, 7.6, .14, .8, 'z', C_.dk, { heat: .9 }); h.cyl(0, .75, 3.4, .6, 1.4, 'y', C_.glass, { r2: .3 }); h.box(0, -.35, .2, 17.4, .26, 2.6, a, { td: .8 }); h.cyl(0, .1, -6.4, .8, 2, 'z', a, { r2: .3, rx: Math.PI, seg: 9 });
    h.mirror(s => { h.cyl(1.7 * s, 1.35, -3.2, .85, 2.9, 'z', b, { seg: 10, heat: .8 }); h.cyl(1.7 * s, 1.35, -1.72, .65, .06, 'z', C_.dk, { seg: 10 }); h.cyl(1.7 * s, 1.35, -4.68, .6, .06, 'z', C_.dk, { heat: 1, seg: 10 }); h.box(2.7 * s, .9, -7, .18, 2.6, 1.9, a, { td: .8 }); h.box(3 * s, -.7, .8, .6, .6, 2.6, b); for (const x of [4, 5.4, 6.8]) h.cyl(x * s, -.85, .2, .2, 2, 'z', b, { seg: 6 }); }); h.box(0, .3, -7, 5.4, .16, 1.8, a);
    return { hull: [h] };
  },
  abrams() {
    const h = new Geo(), t = new Geo(), a = C_.us, b = C_.us2;
    tracks(h, 1.5, 6.6, .5, .64, 7); h.mirror(s => h.box(1.84 * s, 1.05, .2, .08, .8, 6.6, a)); h.box(0, 1, 0, 2.4, .8, 6.8, b); h.box(0, 1.45, -.4, 3.6, .3, 6.4, a); h.box(0, 1.2, 3.4, 3.4, .75, 1.2, a, { td: .1, tz: -.5 }); h.box(0, 1.35, -3.65, 2.8, .7, .12, C_.dk, { heat: 1 });
    t.box(0, .45, .3, 3.1, .85, 3.4, a, { tw: .82, td: .9, tz: -.2 }); t.box(0, .4, -1.9, 2.9, .7, 1.4, b, { tw: .95 }); t.cyl(0, .4, 3.9, .13, 4.2, 'z', b, { seg: 7, heat: .72 }); t.cyl(0, .4, 3.6, .2, .7, 'z', b, { seg: 7 }); t.cyl(.6, 1, -.1, .4, .3, 'y', b, { seg: 8 }); t.box(.6, 1.35, .3, .12, .14, 1.3, C_.dk);
    t.mirror(s => { t.box(1.44 * s, .5, .1 + .35, .06, .16, .8, 0x1d1a17, { rx: .8 }); t.box(1.44 * s, .5, .1 - .2, .06, .16, .8, 0x1d1a17, { rx: -.8 }); }); t.box(0, .92, -1.7, 1.6, .05, .9, 0xd8683a, { heat: .4 });
    return { hull: [h], turret: [t, [0, 1.6, 0]] };
  },
  humvee() {
    const h = new Geo(), a = C_.us, b = C_.us2;
    wheels(h, [1.65, -1.65], 1, .5, .36); h.box(0, .95, 0, 2.1, .6, 4.7, a); h.box(0, 1.35, 1.6, 1.9, .3, 1.5, a, { heat: 1, td: .9 }); h.box(0, 1.65, -.5, 2.05, .85, 2.8, b, { tw: .84, td: .84 }); h.box(0, 1.7, .82, 1.6, .5, .08, C_.glass, { rx: -.35 }); h.box(0, 2.15, -.5, .5, .2, .6, C_.dk); h.box(0, 2.35, 0, .1, .1, 1.2, C_.dk);
    return { hull: [h] };
  },
  hemtt() {
    const h = new Geo(), a = C_.us, b = C_.us2;
    wheels(h, [3.6, 2.2, -1.8, -3.2], 1.1, .66, .5); h.box(0, 1.15, 0, 1.2, .4, 9.6, C_.dk); h.box(0, 2, 4, 2.5, 1.7, 1.7, a, { tw: .94, td: .9, heat: .6 }); h.box(0, 2.35, 4.82, 2, .7, .08, C_.glass); h.box(0, 1.9, 2.5, 2.3, 1.1, 1, b, { heat: 1 }); h.cyl(0, 2.45, -1.4, 1.2, 6.2, 'z', a, { seg: 12, heat: .38 }); h.box(0, 1.7, -1.4, 2.4, .4, 6.2, b);
    return { hull: [h] };
  }
};

/* Turns a model into a scene group. Geometry is cached per model and scale. */
const ModelBank = {
  cache: {},
  get(name, scale, variant) {
    const k = name + scale + (variant || '');
    if (this.cache[k]) return this.cache[k];
    const src = MODELS[name](variant), out = {};
    for (const p in src) out[p] = { geo: src[p][0].build(scale), at: (src[p][1] || [0, 0, 0]).map(v => v * scale), parent: src[p][2] };
    return this.cache[k] = out;
  },
  make(name, scale = 1, opts = {}) {
    const src = this.get(name, scale, opts.variant), g = new THREE.Group(), mat = Gfx.lit(), parts = {}, shadows = [];
    const sm = opts.shadow === false ? null : Gfx.shadow();
    for (const p in src) {
      const m = new THREE.Mesh(src[p].geo, mat); m.position.set(...src[p].at);
      (src[p].parent ? parts[src[p].parent] : g).add(m); parts[p] = m;
      if (sm && p !== 'tail') { const s = new THREE.Mesh(src[p].geo, sm); s.renderOrder = 2; s.frustumCulled = false; m.add(s); shadows.push(s); }
    }
    return { group: g, parts, mat, shadowMat: sm, shadows };
  }
};

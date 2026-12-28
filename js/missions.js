'use strict';
/* The campaign. North is -Z. Each mission has steps; each step has objectives with a kill tag and a count. */
const S_ = Units, N_ = Math.PI;               // N_: yaw that faces north
const crew = (x, z, n = 5, tubes) => S_.squad(x, z, n, { r: 13, tubes });
const dugTank = (x, z, yaw, type = 'tank', o = {}) => { World.berm(x, z, 11, yaw); return S_.spawn(type, x, z, Object.assign({ yaw, hold: true }, o)); };

const MISSIONS = [
  {
    id: 'm1', name: 'Opening night', date: '17 January 1991, 02:38', env: 'night', seed: 41, amp: 1, mesa: .6,
    brief: 'The air war opens tonight. Three early-warning radars on the border can see our strike aircraft coming. Go in low and dark, and take their eyes away before the first wave crosses.',
    threats: 'Radar trucks, ZPU-4 guns, one Shilka', tip: 'It is black out there. Use Thermal to see heat, and Zoom to reach out.',
    start: [-150, 2050, N_], farp: [150, 1900],
    pads: [[-320, 1020, 95], [560, 60, 95], [-420, -900, 110], [150, 1900, 60]],
    roads: [[[-1900, 1500], [-900, 1150], [-320, 960], [250, 420], [620, 0], [400, -500], [-360, -840], [-1200, -1500], [-2100, -1900]]],
    steps: [{
      obj: [{ tag: 'radar', n: 3, text: 'Destroy the early-warning radars' }], bonus: { tag: 'aaa', n: 6, text: 'Silence the air-defence guns' },
      start() {
        for (const [x, z, k] of [[-320, 1020, 0], [560, 60, 1], [-420, -900, 2]]) {
          S_.spawn('radar', x, z, { obj: 'radar', yaw: rand(TAU) }); World.net(x + 34, z - 22, 9); World.tent(x + 30, z + 32, .4); World.tent(x + 46, z + 26, .5);
          S_.spawn('truck', x + 34, z - 22, { yaw: 1.2, hold: true }); S_.spawn(k ? 'guntruck' : 'truck', x - 42, z + 26, { yaw: 2, hold: true });
          S_.spawn('aagun', x - 58, z - 38, { obj: 'aaa' }); if (k) S_.spawn('aagun', x + 62, z + 60, { obj: 'aaa' }); crew(x + 20, z + 8, 4 + k); World.berm(x, z, 17, rand(TAU), 4.2);
        }
        S_.spawn('zsu', -350, -830, { obj: 'aaa', hold: true, yaw: 0 }); S_.spawn('ammo', -470, -960); World.berm(-470, -960, 19, .5); crew(-300, -930, 4, ['manpad']);
        S_.convoy([[1150, -950], [620, 0], [250, 420], [-320, 960]], ['guntruck', 'truck', 'truck'], 30, { spd: 9, delay: 35 });
        S_.spawn('wing', -20, 2080, {}); Game.radio('Talon Six', 'Talon 2-1, you are cleared across. Kill those radars and the whole force goes in behind you.', 2); Game.radio('Talon 2-2', 'Two-two is on your right. Lead the way.', 9);
      }
    }],
    win: 'Radars are dark. The first strike package is crossing now. Good work, Talon.'
  },
  {
    id: 'm2', name: 'Scud hunt', date: '25 January 1991, 17:10', env: 'dusk', seed: 97, amp: 1.15, mesa: 1,
    brief: 'Mobile Scud launchers are hiding in the wadis of the western desert, waiting for dark to fire. Four have been spotted. Find each one before its missile goes vertical and leaves the rail.',
    threats: 'SA-8 battery, SA-7 teams, BMP escorts', tip: 'The countdown over each launcher is real. Two launches and the mission is lost.',
    start: [0, 2100, N_], farp: [-60, 1980],
    pads: [[-650, 1050, 80], [620, 480, 80], [-520, -420, 80], [480, -1350, 90], [-60, 1980, 60], [60, 180, 70]],
    roads: [[[-2200, 1300], [-650, 1130], [-100, 850], [560, 540], [1300, 200], [2200, 400]], [[-100, 850], [40, 180], [-460, -380], [-100, -900], [460, -1290], [700, -2200]]],
    steps: [{
      obj: [{ tag: 'scud', n: 4, text: 'Destroy the Scud launchers' }], bonus: { tag: 'sam', n: 2, text: 'Destroy both SA-8 vehicles' }, scudLimit: 2,
      start() {
        [[-650, 1050, 120, 1.9], [620, 480, 195, -2.6], [-520, -420, 275, .6], [480, -1350, 350, 2.9]].forEach(([x, z, t, y], i) => {
          S_.spawn('scud', x, z, { obj: 'scud', yaw: y, hold: true, launchIn: t * Game.diff.time }); S_.spawn('fuel', x + 38, z + 20, { yaw: y, hold: true }); S_.spawn('truck', x - 34, z + 26, { yaw: y + .4, hold: true }); World.net(x - 34, z + 26, 9);
          S_.spawn(i % 2 ? 'zsu' : 'aagun', x + 52, z - 48, { hold: true }); S_.spawn('bmp', x - 58, z - 34, { hold: true }); crew(x - 14, z + 36, 5, i > 0 ? ['manpad'] : ['rpg']);
        });
        S_.spawn('sam', 60, 180, { obj: 'sam', hold: true, yaw: 0 }); S_.spawn('sam', 380, -1180, { obj: 'sam', hold: true, yaw: 0 }); World.berm(60, 180, 14, 0);
        S_.convoy([[-1700, 1260], [-650, 1130], [-100, 850], [560, 540]], ['guntruck', 'fuel', 'truck', 'guntruck'], 30, { delay: 20, spd: 11 });
        Game.radio('Sandman', 'Talon 2-1, Sandman. Four launchers in your box, first one is north-west, about a kilometre.', 2); Game.radio('Sandman', 'Watch for SA-8. When you hear the tone, drop flares and get behind a dune.', 10);
      }
    }],
    win: 'All launchers accounted for. A lot of people are going to sleep tonight because of you.'
  },
  {
    id: 'm3', name: 'Hold the coast road', date: '30 January 1991, 05:50', env: 'dawn', seed: 23, amp: .55, mesa: 0, coast: 760,
    brief: 'An armoured brigade has come over the border and is driving down the coast road toward a thin coalition line. You are the only heavy support awake. Stop the columns before they reach it.',
    threats: 'T-72 and BMP columns, Shilkas, Hinds', tip: 'Kill the lead vehicle and the column bunches up. Then use rockets.',
    start: [-60, 1650, N_], farp: [-330, 1750],
    pads: [[60, 1250, 130], [-330, 1750, 60], [-150, -260, 200]],
    roads: [[[120, -2500], [60, -1600], [140, -800], [90, -200], [160, 500], [70, 1200], [110, 2500]]],
    town: true,
    steps: [{
      obj: [{ tag: 'col', n: 23, text: 'Stop the armoured columns' }], breachLimit: 4, bonus: { tag: 'aaa', n: 3, text: 'Destroy the Shilka escorts' },
      start() {
        for (const [x, z, t] of [[-40, 1210, 'abrams'], [30, 1240, 'abrams'], [140, 1235, 'abrams'], [205, 1205, 'abrams'], [-80, 1290, 'humvee'], [90, 1310, 'humvee'], [230, 1280, 'humvee']]) { S_.spawn(t, x, z, { yaw: N_, hold: true, line: true }); World.berm(x, z, 11, N_ + Math.PI, 2.6, 2.2); }
        const path = [[90, -800], [90, -200], [160, 500], [70, 1120]], go = (types, dx = 0) => S_.convoy([[60 + dx, -1600], [140 + dx, -800], [90 + dx, -200], [160 + dx, 500], [70 + dx, 1110]], types, 27, { obj: 'col' }), sh = S_.convoy;
        go(['bmp', 'bmp', 'truck', 'guntruck', 'bmp']); Game.radio('Talon Six', 'Talon 2-1, column on the coast road, moving south. They do not get past the line. Four get through and it folds.', 2);
        const esc = (x, z) => S_.convoy([[x, z], [140, -500], [130, 200]], ['zsu'], 20, { obj: 'aaa' });
        Game.after(38, () => { go(['tank', 'tank', 'bmp', 'tank', 'bmp', 'fuel']); esc(-20, -1700); Game.radio('Sandman', 'Second column, T-72s this time. Shilka riding with them.'); });
        Game.after(95, () => { go(['bmp', 'tank', 'tank', 'guntruck', 'guntruck', 'tank']); esc(180, -1650); crew(-150, -60, 6, ['rpg', 'manpad']); Game.radio('Sandman', 'Third column is in the town. Troops on foot in the streets.'); });
        Game.after(150, () => { go(['tank', 'tank', 'tank', 'tank', 'bmp', 'bmp']); esc(20, -1750); S_.spawn('hind', -400, -1700, { home: [0, 0] }); S_.spawn('hind', 200, -1900, { home: [0, 0] }); Game.radio('Sandman', 'Last push. Two Hinds with them, Talon. Switch to Stingers.'); });
      }
    }],
    win: 'The road is a scrapyard. The line held. Come home, Talon.'
  },
  {
    id: 'm4', name: 'Burning wells', date: '24 February 1991, 09:20', env: 'oil', seed: 61, amp: .5, mesa: 0,
    brief: 'The ground war has started and the oil fields are on fire. Artillery behind the trench line has our breach zeroed in. Silence the guns, then walk our tanks through the smoke.',
    threats: 'Howitzers, bunkers, dug-in T-72s, RPG teams', tip: 'Bunkers shrug off the gun. Use Hellfire or a full rack of rockets.',
    start: [0, 2050, N_], farp: [260, 1950],
    pads: [[-420, 420, 90], [480, 300, 90], [260, 1950, 60], [0, 1700, 90], [0, 700, 80]],
    roads: [[[0, 2500], [0, 1700], [20, 700], [-30, 0], [40, -700], [0, -1600], [0, -2400]]],
    oil: [[-900, 1150], [820, 1020], [-1050, 150], [1050, -50], [-640, -520], [700, -640], [-260, -1150], [330, -1250], [-1250, -900], [1300, -950]],
    steps: [{
      obj: [{ tag: 'arty', n: 6, text: 'Silence the howitzers' }], bonus: { tag: 'bunker', n: 3, text: 'Destroy the bunkers' },
      start() {
        World.trench([[-900, 860], [-520, 800], [-120, 850]]); World.trench([[140, 850], [500, 790], [880, 840]]); 
        for (const [x, z] of [[-420, 420], [480, 300]]) { for (let i = -1; i <= 1; i++) { World.berm(x + i * 42, z, 9, 0, 3.6, 2.4); S_.spawn('arty', x + i * 42, z, { obj: 'arty', yaw: 0 }); } S_.spawn('ammo', x + 18, z - 58); S_.spawn('truck', x - 45, z - 50, { hold: true }); S_.spawn('aagun', x + 82, z + 40); crew(x - 10, z - 30, 5, ['manpad']); }
        for (const x of [-320, 330]) S_.spawn('bunker', x, 760, { obj: 'bunker', yaw: 0 }); S_.spawn('bunker', -30, 420, { obj: 'bunker', yaw: 0 }); crew(-600, 805, 7, ['rpg']); crew(-210, 838, 6, ['rpg']); crew(260, 828, 6, ['rpg']); crew(690, 812, 7, ['rpg', 'manpad']); S_.spawn('zsu', 20, 210, { hold: true, yaw: 0 });
        for (let i = 0; i < 6; i++) S_.spawn('abrams', i % 2 ? 22 : -22, 1700 + i * 26, { yaw: N_, hold: true, col: i, path: [[i % 2 ? 30 : -8, 700], [i % 2 ? -10 : -50, 0], [i % 2 ? 60 : 20, -700], [0, -1300]] });
        Game.radio('Talon Six', 'Guns first, Talon. Our armour cannot move while those howitzers are up.', 2);
      }
    }, {
      obj: [{ tag: 'armor', n: 9, text: 'Clear the tanks ahead of the column' }], colLimit: 4,
      start() {
        for (const u of S_.all) if (u.col !== undefined) { u.hold = false; u.delay = u.col * 1.6; u.careful = true; }
        [[-190, 60, 0], [230, 20, 0], [-90, -330, 0], [170, -390, 0], [-260, -760, .3], [260, -790, -.3], [30, -960, 0]].forEach(([x, z, y]) => dugTank(x, z, y, 'tank', { obj: 'armor' })); dugTank(-330, -300, .2, 'bmp', { obj: 'armor' }); dugTank(360, -330, -.2, 'bmp', { obj: 'armor' });
        World.finishLate(); S_.spawn('sam', -40, -1080, { hold: true }); crew(120, -150, 6, ['rpg', 'rpg']); crew(-160, -560, 6, ['rpg', 'manpad']);
        Game.radio('Steel Six', 'Guns are quiet. Steel is moving up the road. Clear us a path, Talon.', 1); Game.radio('Sandman', 'T-72s dug in on both sides of the road, hull down behind berms.', 8);
      }
    }],
    win: 'Steel is through the breach. Cannot see the sun for smoke, but the road is open.'
  },
  {
    id: 'm5', name: 'Iron ridge', date: '27 February 1991, 13:05', env: 'storm', seed: 137, amp: 1.2, mesa: .5,
    brief: 'A sandstorm has pinned most of the air force to the ground. A full armoured division is dug in behind the ridge with every air-defence vehicle it has left. Break it and this is over.',
    threats: 'Everything they have', tip: 'You can barely see 600 metres. The thermal sight sees much further through the dust.',
    start: [0, 2080, N_], farp: [120, 1960],
    pads: [[-560, 760, 110], [520, 520, 110], [-60, -260, 120], [120, 1960, 60], [40, -1250, 130]],
    roads: [[[-2200, 900], [-560, 840], [0, 400], [560, 520], [2200, 700]], [[0, 400], [-60, -260], [40, -1200], [100, -2300]]],
    steps: [{
      obj: [{ tag: 'armor', n: 14, text: 'Break the dug-in armour' }], bonus: { tag: 'ad', n: 5, text: 'Destroy the air defences' },
      start() {
        [[-560, 760], [520, 520], [-60, -260]].forEach(([x, z], k) => {
          for (let i = 0; i < 4; i++) dugTank(x + (i - 1.5) * 48, z + (i % 2) * 34, rand(-.3, .3), 'tank', { obj: 'armor' }); if (k) dugTank(x + 105, z - 40, .2, 'bmp', { obj: 'armor' });
          S_.spawn('zsu', x + 20, z - 62, { obj: 'ad', hold: true, yaw: 0 }); S_.spawn('fuel', x - 60, z - 60, { hold: true }); S_.spawn('truck', x - 40, z - 74, { hold: true }); crew(x, z - 40, 6, ['rpg', 'manpad']);
        });
        S_.spawn('sam', 140, 240, { obj: 'ad', hold: true, yaw: 0 }); S_.spawn('sam', -240, -420, { obj: 'ad', hold: true, yaw: 0 }); S_.spawn('ammo', 560, 440); S_.spawn('wing', 130, 2060, {});
        Game.radio('Talon Six', 'Weather has everyone else grounded. It is you and Two-two. Break that armour.', 2);
      }
    }, {
      obj: [{ tag: 'hind', n: 3, text: 'Shoot down the Hinds' }],
      start() { for (const p of [[-700, -900], [650, -1000], [0, -1500]]) S_.spawn('hind', p[0], p[1], { obj: 'hind', home: [0, -200] }); Game.radio('Sandman', 'Pop-up contacts, three Hinds inbound from the north. Stingers, Talon!', .5); }
    }, {
      obj: [{ tag: 'cmd', n: 2, text: 'Destroy the command bunkers' }],
      start() {
        S_.spawn('bunker', 10, -1250, { obj: 'cmd', yaw: 0 }); S_.spawn('bunker', 85, -1290, { obj: 'cmd', yaw: 0 }); S_.spawn('zsu', -60, -1190, { hold: true }); S_.spawn('aagun', 140, -1200); S_.spawn('aagun', -50, -1320); crew(40, -1210, 8, ['rpg', 'manpad', 'rpg']); S_.convoy([[60, -1900], [40, -1200], [-60, -260]], ['tank', 'tank', 'guntruck', 'bmp'], 26, { delay: 4 });
        Game.radio('Talon Six', 'Hinds are down. Division command post is straight up the road. Finish it.', 1);
      }
    }],
    win: 'Command post is gone. They are abandoning vehicles all along the ridge. Cease-fire talk on every net. It is over, Talon. Come home.'
  }
];

/* Endless mode: each wave spends a growing budget. */
const HUNT = {
  id: 'hunt', name: 'Free hunt', date: 'Any day, any weather', endless: true, seed: 5, amp: .9, mesa: .7, brief: 'No plan, no relief. Each wave is bigger than the last.', start: [0, 260, N_], farp: [0, 60], pads: [[0, 60, 80]], roads: [[[-2300, 500], [-900, 300], [300, 420], [1200, 100], [2300, 300]]],
  cost: [['inf', 1, 1], ['guntruck', 2, 1], ['truck', 1, 1], ['fuel', 1, 1], ['aagun', 3, 1], ['bmp', 3, 2], ['tank', 4, 3], ['zsu', 5, 3], ['sam', 6, 5], ['hind', 7, 4]],
  steps: [{ obj: [{ tag: 'wave', n: 1, text: 'Destroy the wave' }], start() { HUNT.wave = 0; if (!Coop.guest) HUNT.next(); } }],
  /* Picks the weather and the ground. In a two-player hunt the host does this and tells the guest. */
  roll() { this.env = !this.pick || this.pick === 'any' ? pick(['day', 'dusk', 'dawn', 'night', 'storm', 'oil']) : this.pick; this.seed = randi(1, 9999); this.oil = this.env === 'oil' ? Array.from({ length: 7 }, () => { const a = rand(TAU), r = rand(500, 1500); return [Math.round(Math.sin(a) * r), Math.round(Math.cos(a) * r)]; }) : null; },
  next() {
    const w = ++this.wave, cap = Coop.on ? 32 : 26; let b = (5 + w * 3.6) * (Coop.on ? 1.5 : 1), n = 0, hinds = 0; const can = this.cost.filter(c => c[2] <= w), a0 = rand(TAU);
    while (b > 0 && n < cap) {
      const c = pick(can); if (c[0] === 'hind' && hinds >= 1 + (w >> 2)) continue; b -= c[1]; const a = a0 + rand(-1.1, 1.1) + (n % 3) * (w > 3 ? 2.1 : .7), r = rand(750, 1250), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (c[0] === 'inf') { S_.squad(x, z, 5, { r: 11, tubes: w > 2 ? [pick(['rpg', 'manpad'])] : [], u: { obj: 'wave' } }); n += 5; } else if (c[0] === 'hind') { hinds++; n++; S_.spawn('hind', x * 1.3, z * 1.3, { obj: 'wave', home: [0, 0] }); } else { n++; const t = rand(200, 480); S_.spawn(c[0], x, z, { obj: 'wave', yaw: Math.atan2(-x, -z), path: DEF[c[0]].speed ? [[Math.sin(a) * t, Math.cos(a) * t]] : null }); }
    }
    if (Coop.host) Coop.send(['wave', w, n]); this.announce(w, n);
  },
  announce(w, n) {
    this.wave = w; Game.tags.wave = 0; const o = Game.step.obj[0]; o.n = n; o.text = 'Wave ' + w; Game.radio('Sandman', w === 1 ? 'Contacts on the scope. Weapons free, Talon.' : pick(['More of them. Wave ' + w + '.', 'New contacts, wave ' + w + '.', 'They keep coming, Talon. Wave ' + w + '.'])); if (w % 3 === 0) { Weapons.ammo.hog = Math.min(2, Weapons.ammo.hog + 1); UI.ammo(); Game.radio('Hog 1-1', 'Hog flight is back on station with full guns.', 3); } UI.objectives();
  }
};
const MENU_MAP = { env: 'dusk', seed: 61, amp: .55, mesa: .4, pads: [], roads: [[[-200, 2500], [40, 0], [100, -2500]]], oil: [[-330, -620], [260, -760], [-90, -1150], [620, -1300], [-760, -1250], [120, -1900]] };

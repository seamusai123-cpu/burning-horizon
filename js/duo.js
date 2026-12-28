'use strict';
/* Two-player lobby: Host and Join screens, QR scanning, a live check of the link, and the start of a hunt. */
const Duo = {
  stream: null, scan: null, tok: 0, lock: null, step: 'pick', code: '',
  init() {
    $('dhost').addEventListener('click', () => this.host()); $('djoin').addEventListener('click', () => this.join());
    $('dnext').addEventListener('click', () => this.look('host')); $('dshow').addEventListener('click', () => this.show('code'));
    $('dsend').addEventListener('click', () => this.share()); $('dpaste').addEventListener('submit', e => { e.preventDefault(); const v = $('dtext').value; if (v.trim()) this.got(v); });
    $('dretry').addEventListener('click', () => this.reset()); $('dagain').addEventListener('click', () => this.test()); $('dping').addEventListener('click', () => { Snd.init(); Net.send(false, 'wave'); $('dwave').textContent = 'Signal sent. Did the other phone flash?'; });
    $('dend').addEventListener('click', () => { Net.close(); this.reset(); });
    $('dgo').addEventListener('click', () => { Snd.init(); Snd.ui(1); UI.fullscreen(); Coop.start(); });
    Net.onup = () => { Coop.watch(); this.linked(); }; Net.ondown = was => { if (was) Coop.lost('The connection was lost. This happens if a phone locks, leaves the game or drops off the Wi-Fi.'); else if (UI.now === 'duo') this.fail('The phones could not reach each other.'); }; Net.onmsg = (fast, d) => this.msg(fast, d);
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; this.awake(); if (UI.now !== 'duo') return; if (this.step === 'scan' && !this.live()) this.look(this.role); });
  },
  /* ---- screens ---- */
  show(s) { this.step = s; document.querySelectorAll('#duo .dstep').forEach(e => { e.hidden = e.dataset.s !== s; }); if (s !== 'scan') this.stopScan(); $('duo').scrollTop = 0; },
  note(t) { for (const e of document.querySelectorAll('#duo .dnote')) e.textContent = t || ''; },
  reset() { this.tok++; this.stop(); Net.close(); this.note(); $('dtext').value = ''; this.show('pick'); },
  leave() { this.tok++; this.stop(); Net.close(); if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } },
  fail(t) { this.tok++; this.stop(); Net.close(); $('dwhy').textContent = t; this.show('fail'); },
  async awake() { try { if (navigator.wakeLock && (UI.now === 'duo' || Net.up)) this.lock = await navigator.wakeLock.request('screen'); } catch (e) { /* screen may dim */ } },
  async libs() { const get = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(new Error('Part of the game did not load. Open it once while online and try again.')); document.head.append(s); }); if (!window.qrcode) await get('lib/qrcode.js'); if (!window.jsQR) await get('lib/jsqr.js'); },
  /* ---- camera ---- */
  live() { const t = this.stream && this.stream.getVideoTracks()[0]; return !!t && t.readyState === 'live'; },
  /* The camera is opened before the code is made: phones only share their real Wi-Fi address with a page that has it. */
  async camera() {
    if (this.live()) return true; const k = this.tok; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }); if (k !== this.tok) { s.getTracks().forEach(t => t.stop()); return false; } this.stream = s; return true; } catch (e) { return false; }
  },
  stopScan() { clearTimeout(this.scan); this.scan = null; const v = $('dvid'); if (v.srcObject) { v.pause(); v.srcObject = null; } },
  stop() { this.stopScan(); if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; },
  async look(role) {
    this.role = role; this.note(); this.last = ''; $('dtext').value = ''; $('dscanh').textContent = role === 'host' ? 'Scan the other phone' : 'Scan the host\'s code'; $('dscant').textContent = role === 'host' ? 'Point this camera at the code now showing on the other phone.' : 'The host taps Host, then you point this camera at the code on their screen.'; $('dshow').hidden = role !== 'host'; this.show('scan');
    const k = this.tok, ok = await this.camera(); if (k !== this.tok || this.step !== 'scan') return; $('dcam').hidden = !ok; if (!ok) { this.note('The camera is off or not allowed. Ask the other player to send their code as text, then paste it below.'); return; }
    const v = $('dvid'), c = this.cv = this.cv || document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); v.srcObject = this.stream; try { await v.play(); } catch (e) { /* starts by itself once visible */ }
    const tick = () => { if (k !== this.tok || this.step !== 'scan') return; const w = v.videoWidth, h = v.videoHeight; if (w && h) { const s = Math.min(w, h), n = Math.min(640, s); c.width = c.height = n; g.drawImage(v, (w - s) / 2, (h - s) / 2, s, s, 0, 0, n, n); const q = window.jsQR(g.getImageData(0, 0, n, n).data, n, n, { inversionAttempts: 'dontInvert' }); if (q && q.data && q.data !== this.last) { this.last = q.data; this.got(q.data); } } this.scan = setTimeout(tick, 110); }; clearTimeout(this.scan); tick();
  },
  /* ---- steps ---- */
  busy(t) { $('dbusy').textContent = t; this.show('busy'); },
  async host() {
    const k = ++this.tok; Snd.init(); this.awake(); this.role = 'host'; this.busy('Getting your code ready');
    try { await this.libs(); await this.camera(); const c = await Net.host(); if (k === this.tok) this.qr(c); } catch (e) { if (k === this.tok) this.fail(e.message); }
  },
  async join() { const k = ++this.tok; Snd.init(); this.awake(); this.busy('Starting the camera'); try { await this.libs(); if (k === this.tok) await this.look('guest'); } catch (e) { if (k === this.tok) this.fail(e.message); } },
  qr(code) {
    this.code = code; const host = this.role === 'host', q = window.qrcode(0, 'L'); q.addData(code, 'Byte'); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    $('dqr').innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="Connection code"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path d="${d}"/></svg>`;
    $('dcodeh').textContent = host ? 'Step 1 of 2: show this code' : 'Now show the host this code'; $('dcodet').textContent = host ? 'On the other phone, open Two players, tap Join and scan this. When it shows a code of its own, tap the button below.' : 'The host taps "Scan their code" and points their camera here. Keep this screen open until you connect.'; $('dnext').hidden = !host; this.note(); this.show('code');
  },
  async got(text) {
    const k = this.tok;
    try {
      if (this.role === 'host') { await Net.accept(text); if (k !== this.tok || Net.up) return; Snd.ui(1); this.busy('Connecting'); setTimeout(() => { if (k === this.tok && !Net.up) this.fail('The phones could not reach each other.'); }, 20000); }
      else { Net.unpack(text); Snd.ui(1); this.stopScan(); const c = await Net.join(text); if (k === this.tok) this.qr(c); }
    } catch (e) { if (k !== this.tok) return; const m = e.message || ''; this.note(/code|versions|Wi-Fi/.test(m) ? m : 'That code did not work. Try again.'); if (this.role === 'guest' && this.step === 'scan' && !this.scan) { const n = document.querySelector('#duo [data-s=scan] .dnote').textContent; await this.look('guest'); this.note(n); } }
  },
  async share() { try { if (navigator.share) { await navigator.share({ text: this.code }); return; } } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(this.code); this.note('Code copied. Paste it into a message to the other player.'); } catch (e) { this.note('This phone would not share the code. Use the camera instead.'); } },

  /* ---- link test: 8 seconds of game-sized messages both ways ---- */
  RATE: 30, SIZE: 480, SECS: 8,
  linked() { this.stop(); this.tok++; Snd.ui(1); UI.buzz(60); this.lobby(); },
  /* The connected screen, also shown between hunts. */
  lobby() { const host = Net.role === 'host', b = Store.get('huntduo', null); $('dyou').textContent = host ? 'You are Talon 2-1, the host.' : 'You are Talon 2-2. The host picks the conditions and starts the hunt.'; $('dsetup').hidden = !host; $('dwait').hidden = host; $('dbest').textContent = b ? `Best together: wave ${b.wave}, ${b.score.toLocaleString('en-US')} points` : ''; $('dwave').textContent = ''; this.show('link'); this.test(); },
  test() {
    const k = ++this.tok; this.sent = 0; this.rtt = []; this.seen = performance.now(); this.done = false; $('dagain').hidden = true; $('dgrade').textContent = 'Checking the connection'; $('dgrade').className = ''; const t0 = performance.now(), buf = new ArrayBuffer(this.SIZE), dv = new DataView(buf); this.run = (this.run || 0) + 1 & 255; let acc = 0, prev = t0;
    const tick = () => {
      if (k !== this.tok || !Net.up) return; const now = performance.now(), busy = now - t0 < this.SECS * 1000, gap = now - prev; prev = now; if (gap > 1500) this.seen = now;
      acc = Math.min(3, acc + gap / 1000 * (busy ? this.RATE : 2)); while (acc >= 1) { acc--; dv.setUint8(0, 1); dv.setUint8(1, this.run); dv.setUint8(2, busy ? 1 : 0); dv.setFloat64(8, performance.now()); if (Net.send(true, buf) && busy) this.sent++; }
      if (!busy && !this.done && now - t0 > this.SECS * 1000 + 1200) this.finish(); if (now - this.seen > 12000) { Net.close(); this.fail('The connection was lost.'); return; }
      if (now - (this.drawn || 0) > 250) { this.drawn = now; this.stats(now, t0); } setTimeout(tick, 16);
    }; tick();
  },
  msg(fast, d) {
    if (Coop.msg(fast, d)) return;
    if (d === 'wave') { $('dwave').textContent = 'The other player signalled you.'; const s = $('duo'); s.classList.remove('wave'); void s.offsetWidth; s.classList.add('wave'); Snd.play('tick', .9, .7); UI.buzz(120); return; }
    if (!fast || !d.byteLength || d.byteLength !== this.SIZE) return; const v = new DataView(d), k = v.getUint8(0); this.seen = performance.now();
    if (k === 1) { v.setUint8(0, 2); Net.send(true, d); } else if (k === 2 && v.getUint8(1) === this.run) { const ms = performance.now() - v.getFloat64(8); this.now = ms; if (v.getUint8(2)) this.rtt.push(ms); }
  },
  nums() { const a = this.rtt.slice().sort((x, y) => x - y), n = a.length; return { n, avg: n ? a.reduce((s, v) => s + v, 0) / n : 0, p95: n ? a[Math.min(n - 1, Math.floor(n * .95))] : 0, loss: this.sent ? clamp(1 - n / this.sent, 0, 1) : 0 }; },
  stats(now, t0) { const s = this.nums(), quiet = now - this.seen > 2500, left = Math.ceil(this.SECS - (now - t0) / 1000), ms = v => s.n ? Math.round(v) + ' ms' : '–'; $('davg').textContent = ms(s.avg); $('dp95').textContent = ms(s.p95); $('dloss').textContent = this.done ? (s.loss * 100).toFixed(s.loss && s.loss < .1 ? 1 : 0) + '%' : Math.max(0, left) + ' s left'; $('dlossl').textContent = this.done ? 'Messages lost' : 'Test'; $('dlive').textContent = quiet ? 'No answer from the other phone' : this.now ? `Connected, ${Math.round(this.now)} ms right now` : 'Connected'; $('dlive').classList.toggle('bad', quiet); },
  finish() { this.done = true; const s = this.nums(), g = !s.n ? 2 : s.p95 < 60 && s.loss < .03 ? 0 : s.p95 < 140 && s.loss < .1 ? 1 : 2; $('dgrade').textContent = ['Great connection for two players', 'Good enough for two players', 'Too slow for a good two-player game'][g]; $('dgrade').className = ['ok', 'ok', 'bad'][g]; $('dagain').hidden = false; }
};

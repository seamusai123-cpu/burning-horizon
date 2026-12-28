'use strict';
/* Two phones talking directly over the same Wi-Fi (WebRTC data channels, no server of any kind).
   Each side's connection details are packed into a short code that the other phone scans as a QR. */
const Net = {
  VER: 2, pc: null, fast: null, sure: null, role: '', nonce: 0, up: false, onup: null, ondown: null, onmsg: null,

  /* ---- codes ---- */
  sum(b) { let h = 0x811c; for (const v of b) h = Math.imul(h ^ v, 0x0193) + (h >>> 7) & 0xffff; return h; },
  ip6(s) { s = s.split('%')[0]; const [a, b] = s.split('::'), f = t => t ? t.split(':') : [], A = f(a), B = b === undefined ? [] : f(b); const g = b === undefined ? A : [...A, ...Array(8 - A.length - B.length).fill('0'), ...B]; return g.flatMap(v => { const n = parseInt(v, 16); return [n >> 8, n & 255]; }); },
  /* Home and hotspot addresses first: those are the ones another phone in the room can reach. */
  rank(a) { return /^(192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(a) ? 0 : /^10\./.test(a) ? 1 : /\.local$/.test(a) ? 2 : /^[\d.]+$/.test(a) ? 3 : /^fe80/i.test(a) ? 5 : 4; },
  pack(sdp, answer) {
    const get = k => { const m = sdp.match(new RegExp('^a=' + k + ':(.+?)\\r?$', 'm')); if (!m) throw new Error('No ' + k); return m[1].trim(); };
    const fp = get('fingerprint').split(/\s+/); if (fp[0].toLowerCase() !== 'sha-256') throw new Error('Unexpected fingerprint');
    const seen = {}, c = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gim)].map(m => ({ a: m[1], p: +m[2] })).filter(q => { const k = q.a + q.p; if (seen[k] || q.a === '127.0.0.1' || q.a === '::1') return false; return seen[k] = true; }).sort((x, y) => this.rank(x.a) - this.rank(y.a)).slice(0, 5);
    if (!c.length) throw new Error('No network');
    const b = [this.VER, answer ? 1 : 0, this.nonce >> 8, this.nonce & 255, ...fp[1].split(':').map(h => parseInt(h, 16))], str = s => { b.push(s.length, ...[...s].map(x => x.charCodeAt(0))); };
    str(get('ice-ufrag')); str(get('ice-pwd')); b.push(c.length);
    for (const q of c) { const m = q.a.match(/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.local$/i); if (m) b.push(1, ...m[1].replace(/-/g, '').match(/../g).map(h => parseInt(h, 16))); else if (/^\d+(\.\d+){3}$/.test(q.a)) b.push(4, ...q.a.split('.').map(Number)); else if (q.a.includes(':')) b.push(6, ...this.ip6(q.a)); else { b.push(0); str(q.a); } b.push(q.p >> 8, q.p & 255); }
    const s = this.sum(b); b.push(s >> 8, s & 255); return 'BH' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  /* Returns the details, or throws an Error whose message can be shown to the player. */
  unpack(text) {
    const t = String(text).replace(/\s+/g, ''), bad = () => new Error('That is not a Burning Horizon code.'); if (!/^BH[\w-]{80,}$/.test(t)) throw bad();
    let b; try { b = [...atob(t.slice(2).replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)); } catch (e) { throw new Error('That code is incomplete. Try again.'); }
    if (b[0] !== this.VER) throw new Error('The two phones have different versions of the game. Open it on both while online, close it fully, then open it again.');
    const s = b.pop() + b.pop() * 256; if (s !== this.sum(b)) throw new Error('That code is incomplete. Try again.');
    let i = 4; const take = n => b.slice(i, i += n), str = () => { const n = b[i++]; return String.fromCharCode(...take(n)); }, hx = v => v.toString(16).padStart(2, '0'), o = { answer: b[1] === 1, nonce: b[2] << 8 | b[3], fp: take(32).map(v => hx(v).toUpperCase()).join(':') };
    o.ufrag = str(); o.pwd = str(); o.c = []; if (!/^[\w+/-]+$/.test(o.ufrag + o.pwd)) throw bad();
    for (let n = b[i++]; n > 0; n--) { const k = b[i++]; let a; if (k === 1) a = take(16).map(hx).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') + '.local'; else if (k === 4) a = take(4).join('.'); else if (k === 6) { const v = take(16); a = Array.from({ length: 8 }, (_, j) => (v[j * 2] << 8 | v[j * 2 + 1]).toString(16)).join(':'); } else a = str(); if (!/^[\w.:{}-]+$/.test(a)) throw bad(); const p = take(2); o.c.push({ a, p: p[0] << 8 | p[1] }); }
    return o;
  },
  sdp(o) { return ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...o.c.map((q, i) => `a=candidate:${i + 1} 1 udp ${2122260223 - i * 65536} ${q.a} ${q.p} typ host`), 'a=end-of-candidates', 'a=ice-ufrag:' + o.ufrag, 'a=ice-pwd:' + o.pwd, 'a=fingerprint:sha-256 ' + o.fp, 'a=setup:' + (o.answer ? 'active' : 'actpass'), 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n'); },

  /* ---- connecting ---- */
  open(role) {
    this.close(); if (!window.RTCPeerConnection) throw new Error('This browser cannot connect to another phone.');
    this.role = role; const pc = this.pc = new RTCPeerConnection(); this.accepted = false;
    /* fast: newest state wins, losses are ignored. sure: every message arrives, in order. */
    this.fast = pc.createDataChannel('fast', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }); this.sure = pc.createDataChannel('sure', { negotiated: true, id: 1 });
    for (const ch of [this.fast, this.sure]) { ch.binaryType = 'arraybuffer'; ch.onmessage = e => { if (this.pc === pc && this.onmsg) this.onmsg(ch === this.fast, e.data); }; ch.onopen = () => { if (this.pc === pc && !this.up && this.fast.readyState === 'open' && this.sure.readyState === 'open') { this.up = true; if (this.onup) this.onup(); } }; ch.onclose = () => this.drop(pc); }
    /* The joining phone waits for a scan, so its early "failed" is normal and it recovers when the host answers. */
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'closed' || (pc.connectionState === 'failed' && (this.up || this.accepted))) this.drop(pc); };
    return pc;
  },
  drop(pc) { if (this.pc !== pc) return; const was = this.up; this.close(); if (this.ondown) this.ondown(was); },
  gather(pc) { return new Promise(ok => { const t0 = performance.now(), look = () => { const has = pc.localDescription && /typ host/.test(pc.localDescription.sdp), t = performance.now() - t0; if (pc.signalingState === 'closed' || pc.iceGatheringState === 'complete' || (has && t > 2500) || t > 6000) ok(); else setTimeout(look, 60); }; look(); }); },
  async code(pc, answer) { await this.gather(pc); if (this.pc !== pc) throw new Error('Cancelled'); try { return this.pack(pc.localDescription.sdp, answer); } catch (e) { if (e.message === 'No network') throw new Error('No Wi-Fi found. Connect both phones to the same Wi-Fi and try again.'); throw e; } },
  async host() { const pc = this.open('host'); this.nonce = crypto.getRandomValues(new Uint16Array(1))[0]; await pc.setLocalDescription(await pc.createOffer()); return this.code(pc, false); },
  async join(text) { const o = this.unpack(text); if (o.answer) throw new Error('That is a joining code. The host needs to scan this one.'); const pc = this.open('guest'); this.nonce = o.nonce; await pc.setRemoteDescription({ type: 'offer', sdp: this.sdp(o) }); await pc.setLocalDescription(await pc.createAnswer()); return this.code(pc, true); },
  async accept(text) { const o = this.unpack(text), pc = this.pc; if (!o.answer) throw new Error('That is a hosting code. Only one phone should tap Host.'); if (!pc || o.nonce !== this.nonce) throw new Error('That code is from an earlier try. Have the other phone scan your new code.'); if (this.accepted) return; this.accepted = true; await pc.setRemoteDescription({ type: 'answer', sdp: this.sdp(o) }); },
  send(fast, data) { const ch = fast ? this.fast : this.sure; if (!this.up || !ch || ch.readyState !== 'open' || (fast && ch.bufferedAmount > 60000)) return false; try { ch.send(data); return true; } catch (e) { return false; } },
  close() { const pc = this.pc; this.pc = null; this.up = false; this.fast = this.sure = null; if (pc) { try { pc.close(); } catch (e) { /* already closed */ } } }
};

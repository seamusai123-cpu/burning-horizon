'use strict';
/* Keeps the game at its true size. Some phones lay a page out far wider than the screen (page zoom,
   desktop-site mode, a stale size after rotating) and shrink it to fit, which makes every button tiny.
   This compares the page with the real screen and scales the body back up. Everything else works in
   the corrected size: View.w by View.h, with touches converted by View.x and View.y. */
const View = {
  k: 1, w: 0, h: 0, user: 1,
  /* How many times too wide the page is laid out; 1 when it is right. */
  auto(W, H) {
    const phone = /iPhone|iPod/.test(navigator.userAgent); if (!phone && !matchMedia('(pointer:coarse)').matches) return 1;
    let s = Math.min(screen.width, screen.height), l = Math.max(screen.width, screen.height); if (phone && s > 500) { s = 402; l = 874; }
    const r = Math.max(Math.min(W, H) / s, Math.max(W, H) / l); return r > 1.15 && r < 5 ? r : 1;
  },
  fit() {
    const d = document.documentElement, W = d.clientWidth || innerWidth, H = d.clientHeight || innerHeight; if (!W || !H) return;
    const a = this.auto(W, H), k = this.k = Math.max(a, Math.min(a * this.user, Math.min(W, H) / 348)), w = this.w = W / k, h = this.h = H / k, s = document.body.style;
    s.width = k === 1 ? '' : w + 'px'; s.height = k === 1 ? '' : h + 'px'; s.transformOrigin = '0 0'; s.transform = k === 1 ? '' : `scale(${k})`;
    s.setProperty('--vw', w / 100 + 'px'); s.setProperty('--vh', h / 100 + 'px'); const c = document.body.classList; c.toggle('narrow', w > h && w <= 760); c.toggle('short', h <= 440);
  },
  x(e) { return e.clientX / this.k; }, y(e) { return e.clientY / this.k; },
  get dpr() { return Math.min((window.devicePixelRatio || 1) * this.k, 2); }
};
View.fit();

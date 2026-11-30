/* ==========================================================================
   fx.js — partículas (estrellas, corazones) en una capa sobre todo lo demás,
   incluso sobre las ventanas. Coordenadas en px CSS de la pantalla.
   ========================================================================== */
(function (YA) {
  'use strict';
  const COLORS = ['#f6d27a', '#ffe9a8', '#fff7e6', '#ff9fc6', '#c9a8ff'];
  const parts = [];
  let canvas = null, ctx = null, dpr = 1, dirty = false;

  function init(c) {
    canvas = c;
    ctx = c.getContext('2d');
    resize();
  }

  function resize() {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    dirty = true;
  }

  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  /**
   * Explosión de partículas en (x, y).
   * o: { count, speed, lift, gravity, colors, hearts (0..1) }
   */
  function burst(x, y, o) {
    o = o || {};
    const n = o.count || 30;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (o.speed || 280) * (0.3 + Math.random() * 0.8);
      const r = Math.random();
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (o.lift == null ? 80 : o.lift),
        g: o.gravity == null ? 420 : o.gravity,
        drag: 1.8,
        life: 0, max: 0.9 + Math.random() * 0.8,
        size: 4 + Math.random() * 7,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8,
        color: pick(o.colors || COLORS),
        shape: r < (o.hearts == null ? 0.2 : o.hearts) ? 'heart' : r < 0.75 ? 'star' : 'dot'
      });
    }
  }

  // Fuego artificial: explosión circular de un color con chispas que caen despacio.
  const FIREWORK_COLORS = [
    ['#f6d27a', '#fff3c4'], ['#ff8fb8', '#ffd6e6'], ['#b8a4ff', '#ece6ff'], ['#8fe3ff', '#e2f8ff'], ['#ffb38a', '#ffe6d6']
  ];
  function firework(x, y) {
    const pal = pick(FIREWORK_COLORS);
    const n = 48;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.1;
      const sp = 150 + Math.random() * 110;
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        g: 110, drag: 1.3,
        life: 0, max: 1.2 + Math.random() * 0.7,
        size: 3 + Math.random() * 3,
        rot: 0, vr: 0,
        color: Math.random() < 0.7 ? pal[0] : pal[1],
        shape: Math.random() < 0.25 ? 'star' : 'dot'
      });
    }
    // Destello central
    parts.push({ x: x, y: y, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 0.35, size: 26, rot: 0, vr: 0, color: pal[1], shape: 'dot' });
  }

  function update(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  function starPath(s) {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(0, 0, s, 0);
    ctx.quadraticCurveTo(0, 0, 0, s);
    ctx.quadraticCurveTo(0, 0, -s, 0);
    ctx.quadraticCurveTo(0, 0, 0, -s);
    ctx.fill();
  }
  function heartPath(s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 1.1, -s * 0.35, -s * 0.45, -s * 1.05, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.45, -s * 1.05, s * 1.1, -s * 0.35, 0, s * 0.35);
    ctx.fill();
  }

  function draw() {
    if (!ctx) return;
    if (!parts.length) {
      if (dirty) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false; }
      return;
    }
    dirty = true;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const t = p.life / p.max;
      ctx.globalAlpha = t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9;
      ctx.fillStyle = p.color;
      ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
      ctx.rotate(p.rot);
      if (p.shape === 'star') starPath(p.size);
      else if (p.shape === 'heart') heartPath(p.size * 0.8);
      else { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.3, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  YA.FX = { init: init, resize: resize, burst: burst, firework: firework, update: update, draw: draw, count: function () { return parts.length; } };
})(window.YA = window.YA || {});

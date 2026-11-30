/* ==========================================================================
   ambient.js — luciérnagas que flotan por la isla
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util;
  const COUNT = 30;
  const flies = [];

  function init() {
    flies.length = 0;
    const W = YA.World, T = W.T;
    const rnd = U.mulberry32(99);
    // Casillas de pasto, flores o luces (no caminos ni agua)
    const spots = [];
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
      const g = W.groundAt(x, y);
      if (g === 'grass' || g === 'flowers' || g === 'glow') spots.push([x, y]);
    }
    if (!spots.length) return;
    for (let i = 0; i < COUNT; i++) {
      const s = spots[Math.floor(rnd() * spots.length)];
      const f = {
        hx: s[0] * T + 16, hy: s[1] * T + 10,
        ax: 18 + rnd() * 26, ay: 10 + rnd() * 16,
        sx: 0.15 + rnd() * 0.25, sy: 0.12 + rnd() * 0.2,
        p1: rnd() * 6.28, p2: rnd() * 6.28, p3: rnd() * 6.28, blink: 0.9 + rnd() * 1.4,
        x: 0, y: 0, a: 0
      };
      f.light = { x: 0, y: 0, r: 18, color: 'firefly', intensity: 0, glowScale: 1.1 };
      flies.push(f);
    }
  }

  function update(time) {
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      f.x = f.hx + Math.sin(time * f.sx + f.p1) * f.ax + Math.sin(time * f.sx * 2.3 + f.p2) * 6;
      f.y = f.hy + Math.cos(time * f.sy + f.p2) * f.ay;
      const b = Math.sin(time * f.blink + f.p3);
      f.a = b > 0 ? b * b : 0;
      f.light.x = f.x; f.light.y = f.y;
      f.light.intensity = f.a * 0.75;
    }
  }

  // Solo agrega las luces de las luciérnagas que están cerca de la cámara.
  function collectLights(lights) {
    const R = YA.Render, x0 = R.cam.x - 40, y0 = R.cam.y - 40, x1 = R.cam.x + R.viewW + 40, y1 = R.cam.y + R.viewH + 40;
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      if (f.a > 0.05 && f.x > x0 && f.x < x1 && f.y > y0 && f.y < y1) lights.push(f.light);
    }
  }

  function draw(ctx) {
    ctx.fillStyle = '#f2ffb8';
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i];
      if (f.a < 0.05) continue;
      ctx.globalAlpha = f.a;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  YA.Ambient = { init: init, update: update, collectLights: collectLights, draw: draw };
})(window.YA = window.YA || {});

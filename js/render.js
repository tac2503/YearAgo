/* ==========================================================================
   render.js — canvas nítido (devicePixelRatio), cámara, cielo estrellado,
   orden de dibujo por profundidad e iluminación nocturna.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util;
  const T = 32;
  const TARGET_TILES = 11.5;                 // casillas visibles en el lado corto de la pantalla
  const DARKNESS = 'rgba(8, 6, 32, 0.40)';   // oscuridad nocturna sobre el mundo

  const R = {
    canvas: null, ctx: null,
    dpr: 1, cssW: 0, cssH: 0,
    scale: 1,            // píxeles de dispositivo por píxel lógico (entero → pixel art nítido)
    viewW: 0, viewH: 0,  // tamaño de la vista en píxeles lógicos
    cam: { x: 0, y: 0, ready: false, snap: true }
  };

  let ground = null, skyGrad = null, starFar = null, starNear = null, vignette = null;
  let lightCanvas = null, lctx = null;
  const sprites = {};
  const twinkles = [];

  function radialSprite(size, stops) {
    const c = U.makeCanvas(size, size), g = c.getContext('2d');
    const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function init(canvas) {
    R.canvas = canvas;
    R.ctx = canvas.getContext('2d', { alpha: false });
    // "Agujeros" de luz que se recortan de la oscuridad
    sprites.hole = radialSprite(128, [[0, 'rgba(0,0,0,1)'], [0.45, 'rgba(0,0,0,0.65)'], [1, 'rgba(0,0,0,0)']]);
    // Brillos de color que se suman (modo "lighter")
    sprites.warm = radialSprite(128, [[0, 'rgba(255,214,140,0.55)'], [0.3, 'rgba(255,190,110,0.2)'], [1, 'rgba(255,170,90,0)']]);
    sprites.cyan = radialSprite(64, [[0, 'rgba(140,255,235,0.5)'], [0.4, 'rgba(120,240,230,0.15)'], [1, 'rgba(120,240,230,0)']]);
    sprites.gold = radialSprite(128, [[0, 'rgba(255,230,150,0.7)'], [0.3, 'rgba(255,210,120,0.25)'], [1, 'rgba(255,200,100,0)']]);
    sprites.pink = radialSprite(128, [[0, 'rgba(255,170,210,0.6)'], [0.35, 'rgba(255,150,200,0.2)'], [1, 'rgba(255,150,200,0)']]);
    sprites.firefly = radialSprite(32, [[0, 'rgba(230,255,150,0.9)'], [0.3, 'rgba(200,255,120,0.3)'], [1, 'rgba(200,255,120,0)']]);
    sprites.lilac = radialSprite(64, [[0, 'rgba(200,180,255,0.55)'], [0.4, 'rgba(184,164,255,0.18)'], [1, 'rgba(184,164,255,0)']]);
    const rnd = U.mulberry32(42);
    const colors = ['#ffffff', '#e8e0ff', '#ffe9b0', '#cfe0ff'];
    for (let i = 0; i < 70; i++) {
      twinkles.push({
        u: rnd(), v: rnd(), s: 0.8 + rnd() * 1.6, sp: 0.8 + rnd() * 2.4, ph: rnd() * 6.28,
        c: colors[Math.floor(rnd() * colors.length)]
      });
    }
    resize();
  }

  // Capa de estrellas fijas que se repite como mosaico.
  function makeStarTile(size, count, seed, nebula) {
    const c = U.makeCanvas(size, size), g = c.getContext('2d');
    const rnd = U.mulberry32(seed);
    if (nebula) {
      for (let i = 0; i < 3; i++) {
        const x = rnd() * size, y = rnd() * size, r = size * (0.2 + rnd() * 0.25);
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const col = i % 2 ? '150, 90, 220' : '80, 110, 220';
        gr.addColorStop(0, 'rgba(' + col + ', 0.10)');
        gr.addColorStop(1, 'rgba(' + col + ', 0)');
        g.fillStyle = gr;
        // Se pinta también desplazada para que el mosaico no tenga cortes
        for (let ox = -size; ox <= size; ox += size) for (let oy = -size; oy <= size; oy += size) {
          g.save(); g.translate(ox, oy); g.fillRect(-ox, -oy, size, size); g.restore();
        }
      }
    }
    const d = R.dpr;
    for (let i = 0; i < count; i++) {
      const s = Math.max(1, Math.round((rnd() < 0.85 ? 1 : 2) * d * 0.8));
      const a = 0.25 + rnd() * 0.75;
      g.fillStyle = rnd() < 0.8 ? 'rgba(255,255,255,' + a + ')' : 'rgba(255,225,160,' + a + ')';
      g.fillRect(Math.floor(rnd() * size), Math.floor(rnd() * size), s, s);
    }
    return c;
  }

  function makeVignette() {
    const c = U.makeCanvas(256, 256), g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 60, 128, 128, 182);
    gr.addColorStop(0, 'rgba(4,3,18,0)');
    gr.addColorStop(1, 'rgba(4,3,18,0.6)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    return c;
  }

  function resize() {
    const host = R.canvas.parentNode;
    const rect = host.getBoundingClientRect();
    const cssW = Math.max(1, rect.width), cssH = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const dprChanged = dpr !== R.dpr || !starFar;
    R.cssW = cssW; R.cssH = cssH; R.dpr = dpr;
    R.canvas.width = Math.round(cssW * dpr);
    R.canvas.height = Math.round(cssH * dpr);
    const shortSide = Math.min(R.canvas.width, R.canvas.height);
    R.scale = Math.max(1, Math.round(shortSide / (TARGET_TILES * T)));
    R.viewW = R.canvas.width / R.scale;
    R.viewH = R.canvas.height / R.scale;

    skyGrad = R.ctx.createLinearGradient(0, 0, 0, R.canvas.height);
    skyGrad.addColorStop(0, '#070722');
    skyGrad.addColorStop(0.6, '#110d38');
    skyGrad.addColorStop(1, '#1d1248');

    if (dprChanged) {
      starFar = makeStarTile(Math.round(700 * dpr), 260, 7, true);
      starNear = makeStarTile(Math.round(480 * dpr), 60, 11, false);
    }
    lightCanvas = U.makeCanvas(Math.ceil(R.viewW / 2) + 2, Math.ceil(R.viewH / 2) + 2);
    lctx = lightCanvas.getContext('2d');
    if (!vignette) vignette = makeVignette();
    R.cam.snap = true;
  }

  function setGround(canvas) { ground = canvas; }

  function clampCam(v, view, size) {
    return view >= size ? (size - view) / 2 : U.clamp(v, 0, size - view);
  }

  // La cámara sigue suavemente un punto del mundo (rate: velocidad del suavizado).
  function follow(x, y, dt, rate) {
    const W = YA.World;
    const tx = clampCam(x - R.viewW / 2, R.viewW, W.pxW);
    const ty = clampCam(y - R.viewH / 2, R.viewH, W.pxH);
    if (!R.cam.ready || R.cam.snap) {
      R.cam.x = tx; R.cam.y = ty; R.cam.ready = true; R.cam.snap = false;
    } else {
      R.cam.x = U.damp(R.cam.x, tx, rate || 7, dt);
      R.cam.y = U.damp(R.cam.y, ty, rate || 7, dt);
    }
  }

  // Convierte coordenadas del mundo a píxeles CSS de la pantalla.
  function worldToCss(x, y) {
    return { x: (x - R.cam.x) * R.scale / R.dpr, y: (y - R.cam.y) * R.scale / R.dpr };
  }

  function mod(a, n) { return ((a % n) + n) % n; }

  function tileLayer(c, tile, factor, cw, ch) {
    const size = tile.width;
    const ox = mod(R.cam.x * R.scale * factor, size), oy = mod(R.cam.y * R.scale * factor, size);
    for (let y = -oy; y < ch; y += size) for (let x = -ox; x < cw; x += size) c.drawImage(tile, x, y);
  }

  function drawSky(c, time, cw, ch) {
    c.fillStyle = skyGrad;
    c.fillRect(0, 0, cw, ch);
    tileLayer(c, starFar, 0.08, cw, ch);
    tileLayer(c, starNear, 0.22, cw, ch);
    // Estrellas que titilan
    const period = 1100 * R.dpr;
    const offX = mod(R.cam.x * R.scale * 0.3, period), offY = mod(R.cam.y * R.scale * 0.3, period);
    for (let i = 0; i < twinkles.length; i++) {
      const tw = twinkles[i];
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * tw.sp + tw.ph));
      const s = tw.s * R.dpr;
      c.fillStyle = tw.c;
      for (let y = mod(tw.v * period - offY, period); y < ch; y += period) {
        for (let x = mod(tw.u * period - offX, period); x < cw; x += period) {
          c.globalAlpha = a;
          c.fillRect(x - s / 2, y - s / 2, s, s);
          if (tw.s > 1.8) {
            c.globalAlpha = a * 0.45;
            c.fillRect(x - s * 2, y - s / 4, s * 4, s / 2);
            c.fillRect(x - s / 4, y - s * 2, s / 2, s * 4);
          }
        }
      }
    }
    c.globalAlpha = 1;
    drawShootingStar(c, time, cw, ch);
  }

  // Estrella fugaz de vez en cuando (en coordenadas de pantalla).
  const shoot = { next: 4, t: -1, start: 0, x: 0, y: 0, vx: 0, vy: 0, len: 0 };
  function drawShootingStar(c, time, cw, ch) {
    if (shoot.t < 0) {
      if (time < shoot.next) return;
      shoot.t = 0;
      shoot.start = time;
      shoot.x = cw * (0.15 + Math.random() * 0.7);
      shoot.y = ch * (0.05 + Math.random() * 0.35);
      const ang = Math.PI * (0.12 + Math.random() * 0.18) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? 0 : Math.PI);
      const sp = (700 + Math.random() * 400) * R.dpr;
      shoot.vx = Math.cos(ang) * sp; shoot.vy = Math.abs(Math.sin(ang)) * sp;
      shoot.len = (90 + Math.random() * 70) * R.dpr;
    }
    shoot.t = time - shoot.start;
    const life = 0.9, k = shoot.t / life;
    if (k >= 1) { shoot.t = -1; shoot.next = time + 6 + Math.random() * 9; return; }
    const hx = shoot.x + shoot.vx * shoot.t, hy = shoot.y + shoot.vy * shoot.t;
    const n = Math.hypot(shoot.vx, shoot.vy);
    const tx = hx - shoot.vx / n * shoot.len, ty = hy - shoot.vy / n * shoot.len;
    const g = c.createLinearGradient(hx, hy, tx, ty);
    const a = Math.sin(k * Math.PI);
    g.addColorStop(0, 'rgba(255,250,230,' + a + ')');
    g.addColorStop(1, 'rgba(255,250,230,0)');
    c.strokeStyle = g;
    c.lineWidth = 2 * R.dpr;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx, hy); c.lineTo(tx, ty); c.stroke();
  }

  function drawWaterTwinkles(c, time, camX, camY) {
    const tiles = YA.World.waterTiles;
    c.fillStyle = '#e4eaff';
    for (let i = 0; i < tiles.length; i++) {
      const tx = tiles[i][0], ty = tiles[i][1];
      const wx = tx * T, wy = ty * T;
      if (wx > camX + R.viewW || wx + T < camX || wy > camY + R.viewH || wy + T < camY) continue;
      const h = U.hash2(tx, ty);
      const a = Math.sin(time * (0.7 + (h % 7) * 0.15) + (h % 628) / 100);
      if (a < 0.55) continue;
      const k = (a - 0.55) / 0.45;
      const sx = wx + 5 + (h % 22), sy = wy + 7 + ((h >> 5) % 18);
      c.globalAlpha = k;
      c.fillRect(sx, sy, 1, 1);
      if (k > 0.5) { c.globalAlpha = k * 0.6; c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3); }
    }
    c.globalAlpha = 1;
  }

  function flicker(L, time) {
    if (L.color === 'warm') return 0.92 + 0.05 * Math.sin(time * 7.3 + L.phase) + 0.03 * Math.sin(time * 13.1 + L.phase * 2);
    if (L.color === 'cyan') return 0.75 + 0.25 * Math.sin(time * 1.6 + L.phase);
    return L.pulse ? 0.85 + 0.15 * Math.sin(time * 3 + (L.phase || 0)) : 1;
  }

  function drawLighting(c, time, camX, camY, dynLights) {
    const s = R.scale;
    const lw = lightCanvas.width, lh = lightCanvas.height;
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = DARKNESS;
    lctx.fillRect(0, 0, lw, lh);
    lctx.globalCompositeOperation = 'destination-out';
    const lists = [YA.World.lights, dynLights || []];
    let li, i, L;
    for (li = 0; li < 2; li++) {
      for (i = 0; i < lists[li].length; i++) {
        L = lists[li][i];
        const r = L.r * 0.5, x = (L.x - camX) * 0.5, y = (L.y - camY) * 0.5;
        if (x + r < 0 || y + r < 0 || x - r > lw || y - r > lh) continue;
        lctx.globalAlpha = Math.min(1, L.intensity * flicker(L, time));
        lctx.drawImage(sprites.hole, x - r, y - r, r * 2, r * 2);
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(lightCanvas, 0, 0, lw * 2 * s, lh * 2 * s);

    // Brillos de color sumados encima
    c.setTransform(s, 0, 0, s, -camX * s, -camY * s);
    c.globalCompositeOperation = 'lighter';
    for (li = 0; li < 2; li++) {
      for (i = 0; i < lists[li].length; i++) {
        L = lists[li][i];
        if (L.glow === false) continue;
        const spr = sprites[L.color] || sprites.warm;
        const r = L.r * (L.glowScale || 0.9);
        if (L.x + r < camX || L.y + r < camY || L.x - r > camX + R.viewW || L.y - r > camY + R.viewH) continue;
        c.globalAlpha = Math.min(1, L.intensity * flicker(L, time) * 0.85);
        c.drawImage(spr, L.x - r, L.y - r, r * 2, r * 2);
      }
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
  }

  /**
   * Dibuja un cuadro completo.
   * scene = {
   *   entities: [{ baseY, draw(ctx, time) }],   // cosas que se ordenan con los objetos
   *   lights:   [{ x, y, r, color, intensity }],
   *   groundFx(ctx, time)                       // sobre el suelo, debajo de todo lo demás
   *   worldFx(ctx, time)                        // efectos en coordenadas del mundo
   *   screenFx(ctx, time)                       // capa de pantalla, en px CSS
   * }
   */
  function draw(time, scene) {
    const c = R.ctx, cw = R.canvas.width, ch = R.canvas.height, s = R.scale;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.imageSmoothingEnabled = false;
    drawSky(c, time, cw, ch);

    // Cámara redondeada a píxeles de dispositivo (evita temblores del pixel art)
    const camX = Math.round(R.cam.x * s) / s, camY = Math.round(R.cam.y * s) / s;
    c.setTransform(s, 0, 0, s, -camX * s, -camY * s);

    if (ground) {
      const sx = Math.max(0, Math.floor(camX)), sy = Math.max(0, Math.floor(camY));
      const ex = Math.min(ground.width, Math.ceil(camX + R.viewW) + 1);
      const ey = Math.min(ground.height, Math.ceil(camY + R.viewH) + 1);
      if (ex > sx && ey > sy) c.drawImage(ground, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
    }
    drawWaterTwinkles(c, time, camX, camY);
    if (scene.groundFx) scene.groundFx(c, time); // cosas pegadas al suelo (puente de estrellas)

    // Objetos del mapa y entidades, ordenados por la altura de su base
    const ents = scene.entities || [];
    ents.sort(function (a, b) { return a.baseY - b.baseY; });
    const props = YA.World.props;
    const x0 = camX - 40, x1 = camX + R.viewW + 8, y0 = camY - 8, y1 = camY + R.viewH + 64;
    let ei = 0;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      while (ei < ents.length && ents[ei].baseY <= p.baseY) { ents[ei].draw(c, time); ei++; }
      if (p.x > x1 || p.x < x0 || p.baseY < y0 || p.y > y1) continue;
      c.drawImage(YA.Art.propSprite(p.type, p.variant), p.x, p.y);
    }
    while (ei < ents.length) { ents[ei].draw(c, time); ei++; }

    if (scene.worldFx) scene.worldFx(c, time);

    drawLighting(c, time, camX, camY, scene.lights);

    // Viñeta suave en los bordes
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(vignette, 0, 0, cw, ch);

    // Capa de pantalla (joystick, flechas, depuración) en px CSS
    c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    if (scene.screenFx) scene.screenFx(c, time);
  }

  R.init = init;
  R.resize = resize;
  R.setGround = setGround;
  R.follow = follow;
  R.worldToCss = worldToCss;
  R.draw = draw;
  R.sprites = sprites;
  YA.Render = R;
})(window.YA = window.YA || {});

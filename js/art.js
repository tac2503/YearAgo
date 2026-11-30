/* ==========================================================================
   art.js — arte generado por código (pixel art en canvas)
   No se usa ninguna imagen externa: todo se dibuja aquí una sola vez al
   iniciar y se guarda en canvases fuera de pantalla para dibujar rápido.
   Coordenadas en "píxeles lógicos" (1 casilla = 32 px lógicos).
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util;
  const T = 32;

  /* ---------- Paleta nocturna ---------- */
  const PAL = {
    grass: '#21434c', grassDark: '#1b3941', grassBlade: '#2c565e', grassLight: '#3d7173', rim: '#5a9590', grassLip: '#183139',
    path: '#3d3558', pathDark: '#312a49', pathLight: '#4e456d', pathEdge: '#28223b', pebble: '#61577f',
    water: '#10264d', waterLight: '#1f437b', foam: '#4677b0', bank: '#16132a', reflect: '#a9b8ee',
    cliff: '#3a2d5e', cliffLight: '#52407c', cliffDark: '#271e45', cliffDeep: '#191331', root: '#356a6f',
    trunk: '#3d2d35', trunkLight: '#523e47', trunkDark: '#2a1f27',
    leaf: '#21504b', leafDark: '#173b38', leafLight: '#2e665e',
    pine: '#1d4843', pineDark: '#143430', pineLight: '#2a5d53',
    rock: '#4d4869', rockLight: '#675f8a', rockDark: '#35314e', moss: '#30605a',
    iron: '#2a2440', ironLight: '#433a66', glass: '#ffd98a', glassCore: '#fff6d2',
    bush: '#22534c', bushDark: '#183d39', bushLight: '#307064',
    wood: '#6d4b40', woodLight: '#8c6455', woodDark: '#4b322a',
    flowers: ['#c9a8ff', '#ff9fc6', '#ffe08a', '#9fd8ff'],
    glow: ['#7ff3e4', '#b993ff'],
    outline: '#100d22'
  };

  /* ---------- Ayudantes de pixel art ---------- */
  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }

  // Elipse rellena "pixelada" (sin antialias).
  function ellipse(g, cx, cy, rx, ry, c) {
    g.fillStyle = c;
    const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y < y1; y++) {
      const dy = (y + 0.5 - cy) / ry;
      if (dy < -1 || dy > 1) continue;
      const hw = rx * Math.sqrt(1 - dy * dy);
      const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
      if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
    }
  }
  function disc(g, cx, cy, r, c) { ellipse(g, cx, cy, r, r, c); }

  // Convierte un color #rgb / #rrggbb / rgb(r,g,b) en [r, g, b]; devuelve null si no es válido.
  function parseHex(hex) {
    if (typeof hex !== 'string') return null;
    const m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(hex.trim());
    if (m) return [+m[1], +m[2], +m[3]];
    let h = hex.trim().replace('#', '');
    if (/^[0-9a-f]{3}$/i.test(h)) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // Mezcla dos colores #rrggbb (t = 0 → a, t = 1 → b).
  function mix(a, b, t) {
    const ca = parseHex(a) || [128, 128, 128], cb = parseHex(b) || [128, 128, 128];
    return 'rgb(' + Math.round(ca[0] + (cb[0] - ca[0]) * t) + ',' + Math.round(ca[1] + (cb[1] - ca[1]) * t) + ',' + Math.round(ca[2] + (cb[2] - ca[2]) * t) + ')';
  }
  // Aclara (amt > 0) u oscurece (amt < 0) un color.
  function shade(hex, amt) {
    const c = parseHex(hex) || [128, 128, 128];
    const f = amt < 0
      ? function (v) { return v * (1 + amt); }
      : function (v) { return v + (255 - v) * amt; };
    return 'rgb(' + (f(c[0]) | 0) + ',' + (f(c[1]) | 0) + ',' + (f(c[2]) | 0) + ')';
  }

  // Da volumen a un sprite: borde superior/izquierdo iluminado por la luna y
  // borde inferior/derecho en sombra, más una leve textura.
  function shadeEdges(c, seed, opts) {
    const g = c.getContext('2d');
    const w = c.width, h = c.height;
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3];
    const rnd = U.mulberry32(seed);
    const rim = opts.rim || [150, 200, 210];
    const rimAmt = opts.rimAmt == null ? 0.35 : opts.rimAmt;
    const darkAmt = opts.darkAmt == null ? 0.25 : opts.darkAmt;
    const noise = opts.noise == null ? 0.1 : opts.noise;
    const maxY = opts.maxY == null ? h : opts.maxY;
    const A = function (x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]; };
    for (let y = 0; y < maxY; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!alpha[i]) continue;
        const o = i * 4;
        let r = d[o], gg = d[o + 1], b = d[o + 2];
        if (!A(x - 1, y) || !A(x, y - 1)) {
          r += (rim[0] - r) * rimAmt; gg += (rim[1] - gg) * rimAmt; b += (rim[2] - b) * rimAmt;
        } else if (!A(x + 1, y) || !A(x, y + 1)) {
          r *= 1 - darkAmt; gg *= 1 - darkAmt; b *= 1 - darkAmt;
        }
        const k = 1 + (rnd() - 0.5) * noise;
        d[o] = Math.min(255, r * k); d[o + 1] = Math.min(255, gg * k); d[o + 2] = Math.min(255, b * k);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Añade un contorno oscuro de 1 px alrededor de la silueta (dentro del mismo tamaño).
  function outline(src, color) {
    const w = src.width, h = src.height;
    const sil = U.makeCanvas(w, h), sg = sil.getContext('2d');
    sg.drawImage(src, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = color;
    sg.fillRect(0, 0, w, h);
    const out = U.makeCanvas(w, h), og = out.getContext('2d');
    og.drawImage(sil, -1, 0); og.drawImage(sil, 1, 0); og.drawImage(sil, 0, -1); og.drawImage(sil, 0, 1);
    og.drawImage(src, 0, 0);
    return out;
  }

  /* ======================================================================
     OBJETOS DEL MAPA (props)
     w/h: tamaño del sprite. ay: desplazamiento vertical respecto a la casilla
     (negativo = sobresale hacia arriba). hit: caja de colisión dentro de la
     casilla. shadow: sombra que se pinta en el suelo. light: luz que emite.
     ====================================================================== */
  const PROPS = {
    tree:  { w: 32, h: 48, ay: -16, variants: 4, hit: { x: 9, y: 21, w: 14, h: 10 }, shadow: { x: 16, y: 29, rx: 12, ry: 4 } },
    pine:  { w: 32, h: 52, ay: -20, variants: 3, hit: { x: 9, y: 21, w: 14, h: 10 }, shadow: { x: 16, y: 29, rx: 12, ry: 4 } },
    rock:  { w: 32, h: 30, ay: 2,   variants: 3, hit: { x: 3, y: 10, w: 26, h: 19 }, shadow: { x: 16, y: 28, rx: 14, ry: 4 } },
    lamp:  { w: 32, h: 52, ay: -20, variants: 1, hit: { x: 11, y: 23, w: 10, h: 8 },  shadow: { x: 16, y: 30, rx: 6, ry: 2 },
             light: { x: 16, y: 13, r: 88, color: 'warm', intensity: 0.9 } },
    bush:  { w: 32, h: 30, ay: 2,   variants: 3, hit: { x: 3, y: 12, w: 26, h: 17 }, shadow: { x: 16, y: 28, rx: 14, ry: 4 } },
    bench: { w: 32, h: 28, ay: 4,   variants: 1, hit: { x: 1, y: 18, w: 30, h: 12 }, shadow: { x: 16, y: 30, rx: 15, ry: 3 } }
  };

  function makeTree(seed) {
    const c = U.makeCanvas(32, 48), g = c.getContext('2d');
    const r = U.mulberry32(seed);
    // Tronco y raíces
    px(g, 13, 31, 6, 14, PAL.trunk); px(g, 13, 31, 2, 14, PAL.trunkLight); px(g, 17, 31, 2, 14, PAL.trunkDark);
    px(g, 11, 43, 10, 2, PAL.trunk); px(g, 10, 44, 2, 1, PAL.trunkDark); px(g, 20, 44, 2, 1, PAL.trunkDark);
    // Copa formada por varios círculos
    const cy = 19 + Math.floor(r() * 3);
    const blobs = [[16, cy, 13], [8 + r() * 2, cy + 4, 6 + r() * 2], [24 - r() * 2, cy + 4, 6 + r() * 2], [16 + (r() - 0.5) * 4, cy - 7, 8]];
    blobs.forEach(function (b) { disc(g, b[0], b[1] + 1.5, b[2], PAL.leafDark); });
    blobs.forEach(function (b) { disc(g, b[0], b[1], b[2] - 1, PAL.leaf); });
    disc(g, 12, cy - 6, 6, PAL.leafLight);
    disc(g, 7.5, cy + 1, 2.5, PAL.leafLight);
    // Algunas variantes tienen florecitas brillantes
    if (r() < 0.4) {
      for (let i = 0; i < 6; i++) px(g, 6 + Math.floor(r() * 20), cy - 8 + Math.floor(r() * 16), 1, 1, r() < 0.5 ? '#ffd98a' : '#f7a8d8');
    }
    return shadeEdges(c, seed, { rim: [120, 190, 175], rimAmt: 0.45, darkAmt: 0.25, noise: 0.14, maxY: 36 });
  }

  function makePine(seed) {
    const c = U.makeCanvas(32, 52), g = c.getContext('2d');
    const r = U.mulberry32(seed);
    px(g, 14, 42, 4, 8, PAL.trunk); px(g, 14, 42, 1, 8, PAL.trunkLight);
    const tiers = [[20, 47, 14], [11, 36, 11], [2, 24, 8]]; // [arriba, abajo, medio ancho]
    tiers.forEach(function (t) {
      const top = t[0] + Math.floor(r() * 2), bottom = t[1], half = t[2];
      for (let y = top; y < bottom; y++) {
        const k = (y - top) / (bottom - top);
        const hw = Math.round(1 + k * half);
        px(g, 16 - hw, y, hw, 1, PAL.pine);
        px(g, 16, y, hw, 1, PAL.pineDark);
      }
      // Borde inferior dentado
      for (let x = 16 - half; x < 16 + half; x += 2) px(g, x, bottom - 1, 1, 1, PAL.pineDark);
    });
    return shadeEdges(c, seed, { rim: [120, 190, 175], rimAmt: 0.5, darkAmt: 0.2, noise: 0.12, maxY: 47 });
  }

  function makeRock(seed) {
    const c = U.makeCanvas(32, 30), g = c.getContext('2d');
    const r = U.mulberry32(seed);
    if (seed % 3 === 2) {
      // Dos piedras pequeñas
      ellipse(g, 11, 20, 9, 7, PAL.rockDark); ellipse(g, 10, 18.5, 8, 6, PAL.rock); ellipse(g, 8, 16.5, 4, 2.5, PAL.rockLight);
      ellipse(g, 23, 22, 7, 5.5, PAL.rockDark); ellipse(g, 22.5, 21, 6, 4.5, PAL.rock); ellipse(g, 21, 19.5, 3, 2, PAL.rockLight);
    } else {
      const rx = 12 + r() * 2, ry = 9 + r() * 2;
      ellipse(g, 16, 18, rx + 1, ry + 1, PAL.rockDark);
      ellipse(g, 15.5, 17, rx, ry, PAL.rock);
      ellipse(g, 13, 13.5, rx * 0.6, ry * 0.5, PAL.rockLight);
      px(g, 18, 14, 1, 4, PAL.rockDark); px(g, 19, 18, 1, 3, PAL.rockDark); px(g, 17, 18, 2, 1, PAL.rockDark);
      for (let i = 0; i < 6; i++) px(g, 9 + Math.floor(r() * 12), 8 + Math.floor(r() * 3), 2, 1, PAL.moss);
    }
    return shadeEdges(c, seed, { rim: [170, 160, 210], rimAmt: 0.35, darkAmt: 0.3, noise: 0.1 });
  }

  function makeLamp() {
    const c = U.makeCanvas(32, 52), g = c.getContext('2d');
    px(g, 15, 19, 2, 30, PAL.iron); px(g, 15, 19, 1, 30, PAL.ironLight);   // poste
    px(g, 12, 48, 8, 3, PAL.iron); px(g, 13, 47, 6, 1, PAL.iron);           // base
    px(g, 15, 1, 2, 3, PAL.iron); px(g, 12, 4, 8, 2, PAL.iron); px(g, 10, 6, 12, 2, PAL.ironLight); // remate y tapa
    px(g, 11, 8, 10, 10, PAL.iron);                                         // marco
    px(g, 12, 9, 8, 8, PAL.glass); px(g, 13, 10, 6, 6, PAL.glassCore);      // vidrio encendido
    px(g, 15, 9, 2, 8, 'rgba(42,36,64,0.35)');                              // barrote
    px(g, 10, 18, 12, 2, PAL.iron);
    return c;
  }

  function makeBush(seed) {
    const c = U.makeCanvas(32, 30), g = c.getContext('2d');
    const r = U.mulberry32(seed);
    ellipse(g, 16, 21, 14, 8, PAL.bushDark);
    disc(g, 9, 18, 7, PAL.bush); disc(g, 23, 18, 7, PAL.bush); disc(g, 16, 14, 8, PAL.bush);
    disc(g, 13, 11, 4, PAL.bushLight); disc(g, 7, 16, 2.5, PAL.bushLight);
    const fc = r() < 0.5 ? '#f7a8d8' : '#e9e2ff';
    for (let i = 0; i < 7; i++) px(g, 5 + Math.floor(r() * 22), 9 + Math.floor(r() * 12), 1, 1, fc);
    return shadeEdges(c, seed, { rim: [120, 190, 175], rimAmt: 0.45, darkAmt: 0.25, noise: 0.12 });
  }

  function makeBench() {
    const c = U.makeCanvas(32, 28), g = c.getContext('2d');
    px(g, 4, 4, 2, 22, PAL.iron); px(g, 26, 4, 2, 22, PAL.iron);            // patas/postes
    px(g, 2, 5, 28, 3, PAL.wood); px(g, 2, 5, 28, 1, PAL.woodLight);        // respaldo
    px(g, 2, 10, 28, 3, PAL.wood); px(g, 2, 10, 28, 1, PAL.woodLight);
    px(g, 1, 16, 30, 4, PAL.wood); px(g, 1, 16, 30, 1, PAL.woodLight); px(g, 1, 19, 30, 1, PAL.woodDark); // asiento
    return c;
  }

  /* ======================================================================
     SUELO (se pinta una sola vez en un canvas grande)
     ====================================================================== */
  function buildGround(world) {
    const W = world.w, H = world.h;
    const c = U.makeCanvas(W * T, (H + 2) * T);
    const g = c.getContext('2d');
    const kind = function (x, y) { return world.groundAt(x, y); };
    const land = function (x, y) { return kind(x, y) !== 'void'; };
    const isWater = function (x, y) { return kind(x, y) === 'water'; };
    let x, y;

    // 1) Acantilados bajo el borde de la isla
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      // joinLeft/joinRight: si el acantilado continúa a los lados (para no afinarlo)
      if (land(x, y) && !land(x, y + 1)) drawCliff(g, x, y, land(x - 1, y) && !land(x - 1, y + 1), land(x + 1, y) && !land(x + 1, y + 1));
    }
    // 2) Casillas
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      const k = kind(x, y);
      if (k === 'void') continue;
      const rnd = U.mulberry32(U.hash2(x, y));
      if (k === 'path') drawPath(g, x, y, rnd, kind);
      else if (k === 'water') drawWater(g, x, y, rnd, isWater);
      else {
        drawGrass(g, x, y, rnd);
        if (k === 'flowers') drawFlowers(g, x, y, rnd);
        if (k === 'glow') drawGlowMushrooms(g, x, y, rnd);
      }
      drawRim(g, x, y, land, k);
    }
    // 3) Sombras de los objetos
    world.props.forEach(function (p) {
      const def = PROPS[p.type], s = def.shadow;
      ellipse(g, p.tx * T + s.x, p.ty * T + s.y, s.rx, s.ry, 'rgba(5, 4, 20, 0.35)');
    });
    return c;
  }

  function drawGrass(g, x, y, rnd) {
    const ox = x * T, oy = y * T;
    px(g, ox, oy, T, T, PAL.grass);
    let i;
    for (i = 0; i < 9; i++) px(g, ox + Math.floor(rnd() * 31), oy + Math.floor(rnd() * 32), 2, 1, PAL.grassDark);
    for (i = 0; i < 12; i++) px(g, ox + Math.floor(rnd() * 32), oy + Math.floor(rnd() * 30), 1, 2, PAL.grassBlade);
    for (i = 0; i < 3; i++) px(g, ox + Math.floor(rnd() * 32), oy + Math.floor(rnd() * 32), 1, 1, PAL.grassLight);
  }

  function drawFlowers(g, x, y, rnd) {
    const ox = x * T, oy = y * T;
    const n = 4 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const fx = ox + 2 + Math.floor(rnd() * 27), fy = oy + 2 + Math.floor(rnd() * 27);
      const col = PAL.flowers[Math.floor(rnd() * PAL.flowers.length)];
      px(g, fx, fy + 2, 1, 2, PAL.grassBlade);
      px(g, fx - 1, fy, 3, 1, col); px(g, fx, fy - 1, 1, 3, col);
      px(g, fx, fy, 1, 1, '#fff4c9');
    }
  }

  function drawGlowMushrooms(g, x, y, rnd) {
    const ox = x * T, oy = y * T;
    for (let i = 0; i < 3; i++) {
      const mx = ox + 6 + Math.floor(rnd() * 20), my = oy + 8 + Math.floor(rnd() * 18);
      const col = PAL.glow[i % 2];
      px(g, mx, my, 1, 3, '#d6ccf5');
      px(g, mx - 1, my - 1, 3, 1, col); px(g, mx - 2, my, 5, 1, col); px(g, mx, my - 2, 1, 1, '#ffffff');
    }
  }

  function drawPath(g, x, y, rnd, kind) {
    const ox = x * T, oy = y * T;
    px(g, ox, oy, T, T, PAL.path);
    let i;
    for (i = 0; i < 10; i++) px(g, ox + Math.floor(rnd() * 31), oy + Math.floor(rnd() * 32), 2, 1, PAL.pathDark);
    for (i = 0; i < 4; i++) {
      const bx = ox + 1 + Math.floor(rnd() * 29), by = oy + 1 + Math.floor(rnd() * 29);
      px(g, bx, by, 2, 2, PAL.pebble); px(g, bx, by, 1, 1, PAL.pathLight);
    }
    // Bordes de pasto donde el camino termina (no contra el agua ni el vacío)
    const edge = function (nx, ny) { const k = kind(nx, ny); return k !== 'path' && k !== 'water' && k !== 'void'; };
    const band = function (horizontal, atStart) {
      for (let j = 0; j < T; j++) {
        const d = 2 + Math.floor(rnd() * 3);
        if (horizontal) {
          const yy = atStart ? oy : oy + T - d;
          px(g, ox + j, yy, 1, d, PAL.grass);
          px(g, ox + j, atStart ? oy + d : oy + T - d - 1, 1, 1, PAL.pathEdge);
        } else {
          const xx = atStart ? ox : ox + T - d;
          px(g, xx, oy + j, d, 1, PAL.grass);
          px(g, atStart ? ox + d : ox + T - d - 1, oy + j, 1, 1, PAL.pathEdge);
        }
      }
    };
    if (edge(x, y - 1)) band(true, true);
    if (edge(x, y + 1)) band(true, false);
    if (edge(x - 1, y)) band(false, true);
    if (edge(x + 1, y)) band(false, false);
  }

  function drawWater(g, x, y, rnd, isWater) {
    const ox = x * T, oy = y * T;
    px(g, ox, oy, T, T, PAL.water);
    let i;
    for (i = 0; i < 3; i++) px(g, ox + Math.floor(rnd() * 26), oy + Math.floor(rnd() * 32), 3 + Math.floor(rnd() * 4), 1, PAL.waterLight);
    if (rnd() < 0.6) px(g, ox + Math.floor(rnd() * 32), oy + Math.floor(rnd() * 32), 1, 1, PAL.reflect);
    // Orillas: talud oscuro arriba y espuma suave en los bordes
    for (let j = 0; j < T; j++) {
      const w = Math.floor(rnd() * 2);
      if (!isWater(x, y - 1)) { px(g, ox + j, oy, 1, 4 + w, PAL.bank); px(g, ox + j, oy + 4 + w, 1, 1, PAL.foam); }
      if (!isWater(x, y + 1)) px(g, ox + j, oy + T - 1 - w, 1, 1 + w, PAL.foam);
      if (!isWater(x - 1, y)) { px(g, ox, oy + j, 1 + w, 1, PAL.bank); px(g, ox + 1 + w, oy + j, 1, 1, PAL.foam); }
      if (!isWater(x + 1, y)) { px(g, ox + T - 2 - w, oy + j, 1, 1, PAL.foam); px(g, ox + T - 1 - w, oy + j, 1 + w, 1, PAL.bank); }
    }
  }

  // Borde iluminado donde la isla termina (arriba y a los lados).
  function drawRim(g, x, y, land, k) {
    if (k === 'water') return;
    const ox = x * T, oy = y * T;
    if (!land(x, y - 1)) { px(g, ox, oy, T, 2, PAL.rim); px(g, ox, oy + 2, T, 1, PAL.grassLight); }
    if (!land(x - 1, y)) px(g, ox, oy, 2, T, PAL.rim);
    if (!land(x + 1, y)) px(g, ox + T - 2, oy, 2, T, PAL.grassLip);
  }

  // Acantilado que cuelga bajo la isla (con raíces).
  function drawCliff(g, x, y, joinLeft, joinRight) {
    const top = (y + 1) * T;
    for (let i = 0; i < T; i += 2) {
      const gx = x * T + i;
      const r = U.mulberry32(U.hash2(gx, 777))();
      let depth = 24 + 6 * Math.sin(gx * 0.19) + 5 * Math.sin(gx * 0.053 + 2) + r * 8;
      // Se afina en las esquinas para que no termine en un corte recto
      if (!joinLeft && i < 12) depth *= 0.3 + i / 17;
      if (!joinRight && i > T - 14) depth *= 0.3 + (T - 2 - i) / 17;
      depth = Math.max(4, Math.round(depth));
      px(g, gx, top, 2, depth, PAL.cliff);
      px(g, gx, top, 2, 3, PAL.grassLip);
      px(g, gx, top + 3, 2, 2, PAL.cliffLight);
      // Vetas de roca
      if (depth > 12) px(g, gx, top + 9 + Math.round(Math.sin(gx * 0.3) * 1.5), 2, 1, PAL.cliffDark);
      if (depth > 20) px(g, gx, top + 16 + Math.round(Math.sin(gx * 0.17 + 1) * 2), 2, 1, PAL.cliffLight);
      px(g, gx, top + depth - 4, 2, 4, PAL.cliffDark);
      px(g, gx, top + depth - 1, 2, 1, PAL.cliffDeep);
    }
    // Raíces colgantes
    const rnd = U.mulberry32(U.hash2(x, y + 991));
    for (let k = 0; k < 2; k++) {
      if (rnd() < 0.6) {
        const rx = x * T + 4 + Math.floor(rnd() * 24);
        const len = 3 + Math.floor(rnd() * 8);
        px(g, rx, top + 2, 1, len, PAL.root);
      }
    }
  }

  /* ======================================================================
     PERSONAJE (4 direcciones × 4 cuadros, 24×32 px por cuadro)
     ====================================================================== */
  const FRAME_W = 24, FRAME_H = 32, FRAMES = 4;
  const DIRS = ['down', 'left', 'right', 'up'];

  function drawCharacter(g, dir, frame, col) {
    const hair = col.hair, hairD = shade(col.hair, -0.3), hairL = shade(col.hair, 0.15);
    const skin = col.skin, skinD = shade(col.skin, -0.15);
    const out = col.outfit, outD = shade(col.outfit, -0.28), outL = shade(col.outfit, 0.22);
    const acc = col.accent, legs = col.legs, shoe = '#1a1424', eye = '#21161f';
    // Rubor y boca se calculan a partir del tono de piel para que se vean naturales
    const blush = mix(col.skin, '#e2607e', 0.45), mouth = mix(col.skin, '#7a2c3a', 0.55);
    const step = frame === 1 ? 1 : frame === 3 ? -1 : 0; // qué pierna va adelante
    const b = step ? -1 : 0;                              // rebote del cuerpo al caminar
    const star = function (x, y) { px(g, x, y - 1, 1, 3, acc); px(g, x - 1, y, 3, 1, acc); };

    if (dir === 'down' || dir === 'up') {
      // Piernas: la que se levanta es 1 px más corta
      const lUp = step > 0 ? 1 : 0, rUp = step < 0 ? 1 : 0;
      px(g, 8, 25, 3, 4 - lUp, legs); px(g, 8, 29 - lUp, 3, 2, shoe);
      px(g, 13, 25, 3, 4 - rUp, legs); px(g, 13, 29 - rUp, 3, 2, shoe);
      // Brazos (se balancean)
      px(g, 5, 17 + b + step, 2, 6, outD); px(g, 5, 23 + b + step, 2, 2, skin);
      px(g, 17, 17 + b - step, 2, 6, outD); px(g, 17, 23 + b - step, 2, 2, skin);
      // Vestido (con brillo en hombros y borde para que se lea aunque sea oscuro)
      px(g, 7, 16 + b, 10, 7, out); px(g, 6, 22 + b, 12, 4, out); px(g, 6, 25 + b, 12, 1, outD);
      px(g, 7, 16 + b, 1, 7, outL); px(g, 6, 22 + b, 1, 3, outL); px(g, 7, 16 + b, 10, 1, outL);
      px(g, 8, 21 + b, 8, 1, outD); // cintura
      if (dir === 'down') {
        px(g, 9, 16 + b, 6, 1, '#f3eeff'); px(g, 11, 17 + b, 2, 1, '#f3eeff'); // cuello
        px(g, 11, 15 + b, 2, 1, skinD);                                         // cuello (piel)
        // Pelo largo detrás de la cabeza
        px(g, 5, 6 + b, 2, 13, hair); px(g, 17, 6 + b, 2, 13, hair);
        px(g, 5, 18 + b, 2, 1, hairD); px(g, 17, 18 + b, 2, 1, hairD);
        // Cara
        px(g, 6, 5 + b, 12, 10, skin); px(g, 7, 15 + b, 10, 1, skin);
        // Pelo de arriba y flequillo
        px(g, 8, 2 + b, 8, 1, hair); px(g, 6, 3 + b, 12, 3, hair); px(g, 5, 5 + b, 14, 2, hair);
        px(g, 7, 7 + b, 3, 1, hair); px(g, 12, 7 + b, 4, 1, hair); px(g, 6, 7 + b, 1, 3, hair); px(g, 17, 7 + b, 1, 3, hair);
        px(g, 8, 3 + b, 3, 1, hairL);
        // Ojos, mejillas, boca
        px(g, 8, 10 + b, 2, 3, eye); px(g, 14, 10 + b, 2, 3, eye);
        px(g, 8, 10 + b, 1, 1, '#ffffff'); px(g, 14, 10 + b, 1, 1, '#ffffff');
        px(g, 7, 13 + b, 2, 1, blush); px(g, 15, 13 + b, 2, 1, blush);
        px(g, 11, 14 + b, 2, 1, mouth);
        star(16, 4 + b);
      } else {
        // De espaldas: la cabeza es todo pelo, cae sobre la espalda
        px(g, 8, 2 + b, 8, 1, hair); px(g, 6, 3 + b, 12, 13, hair); px(g, 5, 5 + b, 14, 12, hair);
        px(g, 6, 17 + b, 12, 3, hair); px(g, 7, 20 + b, 10, 1, hairD);
        px(g, 9, 4 + b, 1, 14, hairD); px(g, 14, 4 + b, 1, 14, hairD);
        px(g, 8, 3 + b, 3, 1, hairL);
        star(8, 4 + b);
      }
    } else {
      // Perfil mirando a la derecha (la izquierda es el espejo)
      const fx = step === 0 ? 0 : 2 * step;
      px(g, 10 - fx, 25, 3, 4, shade(legs, -0.2)); px(g, 10 - fx, 29, 3, 2, shoe); // pierna de atrás
      px(g, 11 + fx, 25, 3, 4, legs); px(g, 11 + fx, 29, 3, 2, shoe);              // pierna de adelante
      px(g, 8, 16 + b, 8, 7, out); px(g, 7, 22 + b, 10, 4, out); px(g, 7, 25 + b, 10, 1, outD);
      px(g, 8, 16 + b, 1, 7, outL); px(g, 7, 22 + b, 1, 3, outL); px(g, 8, 16 + b, 8, 1, outL);
      px(g, 9, 21 + b, 6, 1, outD); // cintura
      px(g, 11, 15 + b, 2, 1, skinD);
      // Pelo de atrás
      px(g, 5, 4 + b, 6, 15, hair); px(g, 5, 18 + b, 5, 1, hairD); px(g, 7, 5 + b, 1, 12, hairD);
      // Cara
      px(g, 8, 5 + b, 10, 10, skin); px(g, 9, 15 + b, 7, 1, skin); px(g, 18, 10 + b, 1, 2, skin);
      // Pelo de arriba y flequillo
      px(g, 7, 2 + b, 9, 1, hair); px(g, 6, 3 + b, 12, 3, hair); px(g, 8, 5 + b, 10, 2, hair);
      px(g, 15, 7 + b, 3, 1, hair); px(g, 9, 7 + b, 3, 6, hair);
      px(g, 9, 3 + b, 3, 1, hairL);
      px(g, 14, 10 + b, 2, 3, eye); px(g, 14, 10 + b, 1, 1, '#ffffff');
      px(g, 15, 13 + b, 2, 1, blush); px(g, 16, 14 + b, 1, 1, mouth);
      // Brazo
      px(g, 11, 17 + b - step, 2, 6, outD); px(g, 11, 23 + b - step, 2, 2, skin);
      star(8, 4 + b);
    }
  }

  function buildPlayerSheet(colors) {
    const col = {
      hair: parseHex(colors.hair) ? colors.hair : '#2e1d1a',
      skin: parseHex(colors.skin) ? colors.skin : '#c08560',
      outfit: parseHex(colors.outfit) ? colors.outfit : '#24212b',
      accent: parseHex(colors.accent) ? colors.accent : '#f6d27a'
    };
    col.legs = parseHex(colors.legs) ? colors.legs : shade(col.skin, -0.08);
    const sheet = U.makeCanvas(FRAME_W * FRAMES, FRAME_H * DIRS.length);
    const sg = sheet.getContext('2d');
    DIRS.forEach(function (dir, row) {
      for (let f = 0; f < FRAMES; f++) {
        const fc = U.makeCanvas(FRAME_W, FRAME_H), fg = fc.getContext('2d');
        if (dir === 'left') {
          fg.translate(FRAME_W, 0); fg.scale(-1, 1);
          drawCharacter(fg, 'right', f, col);
        } else {
          drawCharacter(fg, dir, f, col);
        }
        sg.drawImage(outline(fc, PAL.outline), f * FRAME_W, row * FRAME_H);
      }
    });
    return sheet;
  }

  /* ======================================================================
     EL CHICO (3 direcciones × 4 cuadros: quieto, parpadeo, saludo A, saludo B)
     ====================================================================== */
  const BOY_DIRS = ['down', 'left', 'right'];

  function drawBoy(g, dir, frame, c) {
    const hair = c.hair, hairD = shade(c.hair, -0.3), hairL = shade(c.hair, 0.18);
    const skin = c.skin, skinD = shade(c.skin, -0.14);
    const hood = c.hoodie, hoodD = shade(c.hoodie, -0.35), hoodL = shade(c.hoodie, 0.2);
    const red = c.stripes, pants = c.pants, shoes = c.shoes, sole = shade(c.shoes, -0.22);
    const eye = '#1f1720', mouth = mix(c.skin, '#7a2c3a', 0.6), blush = mix(c.skin, '#e2607e', 0.3);
    const blink = frame === 1;
    const wave = frame >= 2 ? frame - 1 : 0; // 1 o 2 = posición de la mano al saludar

    if (dir === 'down') {
      // Zapatos blancos y pantalón negro
      px(g, 7, 28, 4, 2, shoes); px(g, 13, 28, 4, 2, shoes);
      px(g, 7, 30, 4, 1, sole); px(g, 13, 30, 4, 1, sole);
      px(g, 8, 22, 3, 6, pants); px(g, 13, 22, 3, 6, pants); px(g, 8, 22, 8, 2, pants);
      // Buzo negro con líneas rojas
      px(g, 7, 14, 10, 8, hood); px(g, 7, 21, 10, 2, hoodD); px(g, 7, 14, 1, 7, hoodL);
      px(g, 7, 17, 10, 1, red); px(g, 7, 19, 10, 1, red);
      px(g, 8, 13, 8, 2, hoodD);                                   // capucha en el cuello
      px(g, 10, 15, 1, 2, '#ececf2'); px(g, 13, 15, 1, 2, '#ececf2'); // cordones
      // Brazo izquierdo (de su lado derecho en pantalla queda el que saluda)
      px(g, 5, 15, 2, 7, hood); px(g, 5, 15, 1, 7, red); px(g, 5, 22, 2, 2, skin);
      if (!wave) {
        px(g, 17, 15, 2, 7, hood); px(g, 18, 15, 1, 7, red); px(g, 17, 22, 2, 2, skin);
      } else {
        // Brazo levantado hacia afuera, en diagonal (la mano se mueve entre dos posiciones)
        const hx = wave === 1 ? 20 : 21;
        px(g, 17, 14, 2, 3, hood); px(g, 18, 12, 2, 3, hood); px(g, 19, 10, 2, 3, hood);
        px(g, 19, 14, 1, 1, red); px(g, 20, 11, 1, 2, red);
        px(g, hx, 7 + (wave === 1 ? 0 : 1), 2, 3, skin);
      }
      // Cabeza
      px(g, 6, 4, 12, 9, skin); px(g, 7, 13, 10, 1, skin);
      px(g, 5, 8, 1, 2, skinD); px(g, 18, 8, 1, 2, skinD);         // orejas
      // Pelo corto
      px(g, 7, 1, 10, 1, hair); px(g, 6, 2, 12, 3, hair); px(g, 5, 3, 14, 3, hair);
      px(g, 6, 6, 4, 1, hair); px(g, 12, 6, 3, 1, hair); px(g, 5, 6, 1, 2, hair); px(g, 18, 6, 1, 2, hair);
      px(g, 8, 2, 3, 1, hairL);
      // Cara
      px(g, 8, 7, 2, 1, hairD); px(g, 14, 7, 2, 1, hairD);         // cejas
      if (blink) { px(g, 8, 10, 2, 1, eye); px(g, 14, 10, 2, 1, eye); }
      else {
        px(g, 8, 9, 2, 2, eye); px(g, 14, 9, 2, 2, eye);
        px(g, 8, 9, 1, 1, '#ffffff'); px(g, 14, 9, 1, 1, '#ffffff');
      }
      px(g, 7, 11, 1, 1, blush); px(g, 16, 11, 1, 1, blush);
      px(g, 10, 11, 1, 1, mouth); px(g, 11, 12, 2, 1, mouth); px(g, 13, 11, 1, 1, mouth); // sonrisa
    } else {
      // Perfil mirando a la derecha (la izquierda es el espejo)
      px(g, 8, 28, 4, 2, sole); px(g, 8, 30, 4, 1, sole);           // zapato de atrás
      px(g, 11, 28, 5, 2, shoes); px(g, 11, 30, 5, 1, sole);        // zapato de adelante
      px(g, 9, 22, 3, 6, shade(pants, -0.2)); px(g, 11, 22, 3, 6, pants);
      px(g, 8, 14, 8, 8, hood); px(g, 8, 21, 8, 2, hoodD); px(g, 8, 14, 1, 7, hoodL);
      px(g, 8, 17, 8, 1, red); px(g, 8, 19, 8, 1, red);
      px(g, 7, 12, 4, 4, hoodD);                                    // capucha
      px(g, 15, 15, 1, 2, '#ececf2');                               // cordón
      // Cabeza
      px(g, 8, 4, 10, 9, skin); px(g, 9, 13, 7, 1, skin); px(g, 18, 8, 1, 2, skin);
      px(g, 10, 8, 2, 2, skinD);                                    // oreja
      px(g, 8, 1, 9, 1, hair); px(g, 7, 2, 11, 3, hair); px(g, 6, 3, 5, 6, hair);
      px(g, 8, 5, 10, 1, hair); px(g, 15, 6, 3, 1, hair); px(g, 9, 2, 3, 1, hairL);
      px(g, 15, 7, 2, 1, hairD);
      if (blink) px(g, 15, 10, 2, 1, eye);
      else { px(g, 15, 9, 2, 2, eye); px(g, 15, 9, 1, 1, '#ffffff'); }
      px(g, 16, 11, 1, 1, blush); px(g, 16, 12, 2, 1, mouth);
      // Brazo
      if (!wave) { px(g, 11, 15, 2, 7, hood); px(g, 12, 15, 1, 7, red); px(g, 11, 22, 2, 2, skin); }
      else {
        // Brazo extendido hacia adelante saludando (debajo de la cara)
        const up = wave === 1 ? 0 : 1;
        px(g, 11, 15, 2, 3, hood); px(g, 13, 15 - up, 4, 2, hood); px(g, 13, 15 - up, 4, 1, red);
        px(g, 17, 13 - up * 2, 2, 3, skin);
      }
    }
  }

  function buildBoySheet(colors) {
    colors = colors || {};
    const pick = function (v, d) { return parseHex(v) ? v : d; };
    const col = {
      hair: pick(colors.hair, '#3a2820'), skin: pick(colors.skin, '#f3c4a2'),
      hoodie: pick(colors.hoodie, '#1e1c24'), stripes: pick(colors.stripes, '#d8323f'),
      pants: pick(colors.pants, '#17161c'), shoes: pick(colors.shoes, '#f4f4f6')
    };
    const sheet = U.makeCanvas(FRAME_W * FRAMES, FRAME_H * BOY_DIRS.length);
    const sg = sheet.getContext('2d');
    BOY_DIRS.forEach(function (dir, row) {
      for (let f = 0; f < FRAMES; f++) {
        const fc = U.makeCanvas(FRAME_W, FRAME_H), fg = fc.getContext('2d');
        if (dir === 'left') { fg.translate(FRAME_W, 0); fg.scale(-1, 1); drawBoy(fg, 'right', f, col); }
        else drawBoy(fg, dir, f, col);
        sg.drawImage(outline(fc, PAL.outline), f * FRAME_W, row * FRAME_H);
      }
    });
    return sheet;
  }

  /* ======================================================================
     API pública
     ====================================================================== */
  const sprites = {};
  let playerSheet = null, boySheet = null;
  let customSprite = null; // { img, frameWidth, frameHeight, frames, rows, ready }
  let customBoy = null;

  function init(content) {
    content = content || {};
    sprites.tree = []; sprites.pine = []; sprites.rock = []; sprites.bush = [];
    for (let i = 0; i < PROPS.tree.variants; i++) sprites.tree.push(makeTree(101 + i * 17));
    for (let i = 0; i < PROPS.pine.variants; i++) sprites.pine.push(makePine(301 + i * 13));
    for (let i = 0; i < PROPS.rock.variants; i++) sprites.rock.push(makeRock(500 + i));
    for (let i = 0; i < PROPS.bush.variants; i++) sprites.bush.push(makeBush(701 + i * 7));
    sprites.lamp = [makeLamp()];
    sprites.bench = [makeBench()];
    playerSheet = buildPlayerSheet(content.player || {});
    boySheet = buildBoySheet(content.boy || {});
    loadCustomSprite(content.playerSprite, { down: 0, left: 1, right: 2, up: 3 }, function (s) { customSprite = s; });
    loadCustomSprite(content.boySprite, { down: 0, left: 1, right: 2 }, function (s) { customBoy = s; });
  }

  // Sprite propio (si falla la carga, se usa el dibujado).
  function loadCustomSprite(cfg, defaultRows, done) {
    if (!cfg || !cfg.src) return;
    const img = new Image();
    const sprite = {
      img: img,
      frameWidth: cfg.frameWidth || 24,
      frameHeight: cfg.frameHeight || 32,
      frames: cfg.frames || 4,
      rows: cfg.rows || defaultRows,
      scale: cfg.scale || (32 / (cfg.frameHeight || 32)),
      ready: false
    };
    img.onload = function () { sprite.ready = true; done(sprite); };
    img.onerror = function () { console.warn('[YA] No se pudo cargar el sprite:', cfg.src, '→ se usa el dibujado.'); };
    img.src = cfg.src;
  }

  // Cuadro del chico. frame: 0 quieto, 1 parpadeo, 2-3 saludo.
  function boyFrame(dir, frame) {
    if (customBoy && customBoy.ready) {
      const s = customBoy;
      const row = s.rows[dir] != null ? s.rows[dir] : 0;
      const f = Math.min(frame, s.frames - 1);
      return { img: s.img, sx: f * s.frameWidth, sy: row * s.frameHeight, sw: s.frameWidth, sh: s.frameHeight, dw: s.frameWidth * s.scale, dh: s.frameHeight * s.scale };
    }
    const r = BOY_DIRS.indexOf(dir);
    return { img: boySheet, sx: frame * FRAME_W, sy: (r < 0 ? 0 : r) * FRAME_H, sw: FRAME_W, sh: FRAME_H, dw: FRAME_W, dh: FRAME_H };
  }

  // Corazón pixelado (marca de tesoro encontrado). Se crea una vez y se reutiliza.
  let heart = null;
  function heartSprite() {
    if (heart) return heart;
    const rows = [
      '.XX...XX.',
      'XHHX.XXXX',
      'XHXXXXXXX',
      'XXXXXXXXX',
      '.XXXXXXD.',
      '..XXXXD..',
      '...XXD...',
      '....D....'
    ];
    const c = U.makeCanvas(11, 10), g = c.getContext('2d');
    const colors = { X: '#ff8fb8', H: '#ffd6e6', D: '#d65a86' };
    rows.forEach(function (r, y) {
      for (let x = 0; x < r.length; x++) if (colors[r[x]]) px(g, x + 1, y + 1, 1, 1, colors[r[x]]);
    });
    heart = outline(c, PAL.outline);
    return heart;
  }

  function propSprite(type, variant) {
    const list = sprites[type];
    return list[variant % list.length];
  }

  // Devuelve cómo dibujar el cuadro actual del personaje.
  function playerFrame(dir, anim, moving) {
    if (customSprite && customSprite.ready) {
      const s = customSprite;
      const f = moving ? Math.floor(anim) % s.frames : 0;
      const row = s.rows[dir] != null ? s.rows[dir] : 0;
      return {
        img: s.img, sx: f * s.frameWidth, sy: row * s.frameHeight, sw: s.frameWidth, sh: s.frameHeight,
        dw: s.frameWidth * s.scale, dh: s.frameHeight * s.scale
      };
    }
    const f = moving ? Math.floor(anim) % FRAMES : 0;
    return { img: playerSheet, sx: f * FRAME_W, sy: DIRS.indexOf(dir) * FRAME_H, sw: FRAME_W, sh: FRAME_H, dw: FRAME_W, dh: FRAME_H };
  }

  YA.Art = {
    T: T, PAL: PAL, PROPS: PROPS,
    init: init, buildGround: buildGround, propSprite: propSprite, playerFrame: playerFrame,
    heartSprite: heartSprite, boyFrame: boyFrame,
    px: px, ellipse: ellipse, disc: disc, shade: shade, mix: mix, parseHex: parseHex
  };
})(window.YA = window.YA || {});

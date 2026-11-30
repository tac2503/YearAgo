/* ==========================================================================
   world.js — mapa, objetos, colisiones y luces
   Lee el mapa ASCII de content.js y construye todo lo necesario para
   moverse por él. Las coordenadas del mundo están en píxeles lógicos.
   ========================================================================== */
(function (YA) {
  'use strict';
  const T = 32;

  // Qué significa cada carácter del mapa.
  const LEGEND = {
    ' ': { ground: 'void' },
    '.': { ground: 'grass' },
    ',': { ground: 'flowers' },
    '=': { ground: 'path' },
    '~': { ground: 'water' },
    '*': { ground: 'glow' },
    'P': { ground: 'grass', start: true },
    'T': { ground: 'grass', prop: 'tree' },
    'Y': { ground: 'grass', prop: 'pine' },
    'R': { ground: 'grass', prop: 'rock' },
    'L': { ground: 'grass', prop: 'lamp' },
    '#': { ground: 'grass', prop: 'bush' },
    'B': { ground: 'grass', prop: 'bench' },
    '%': { ground: 'void', bridge: true },  // puente de estrellas (aparece al final)
    'N': { ground: 'grass', npc: true }     // el chico
  };
  const SOLID_GROUND = { void: true, water: true };

  // Mapa mínimo de respaldo por si content.js no trae uno válido.
  const FALLBACK_MAP = [
    '',
    '  ..........',
    '  ..T....L..',
    '  ....P.....',
    '  ..R....T..',
    '  ..........',
    ''
  ];

  const W = {
    T: T,
    w: 0, h: 0, pxW: 0, pxH: 0,
    ground: [],      // ground[y][x] = 'grass' | 'path' | ...
    props: [],       // objetos ordenados por profundidad (baseY)
    solids: [],      // solids[y * w + x] = lista de rectángulos sólidos en esa casilla
    lights: [],      // luces fijas { x, y, r, color, intensity, phase }
    waterTiles: [],  // casillas de agua (para los destellos animados)
    bridgeTiles: [], // casillas del puente de estrellas
    bridgeOpen: false,
    npc: null,       // posición del chico { tx, ty, x, y }
    start: { x: 0, y: 0 }
  };

  function load(rows) {
    if (!Array.isArray(rows) || !rows.some(function (r) { return /[^ ]/.test(String(r)); })) {
      console.warn('[YA] El mapa de content.js no es válido; se usa uno de respaldo.');
      rows = FALLBACK_MAP;
    }
    let maxLen = 0;
    rows.forEach(function (r) { maxLen = Math.max(maxLen, String(r).length); });
    // Se añade un margen de cielo a la derecha y abajo (para el acantilado);
    // así las coordenadas siguen coincidiendo con lo escrito en content.js.
    W.w = maxLen + 2;
    W.h = rows.length + 2;
    W.pxW = W.w * T;
    W.pxH = W.h * T;
    W.ground = [];
    W.props = [];
    W.lights = [];
    W.waterTiles = [];
    W.bridgeTiles = [];
    W.bridgeOpen = false;
    W.npc = null;
    W.solids = new Array(W.w * W.h);
    let start = null, npc = null;
    const unknown = {};

    for (let y = 0; y < W.h; y++) {
      const row = String(rows[y] || '');
      W.ground.push([]);
      for (let x = 0; x < W.w; x++) {
        const ch = x < row.length ? row[x] : ' ';
        let def = LEGEND[ch];
        if (!def) { unknown[ch] = true; def = LEGEND['.']; }
        W.ground[y].push(def.ground);
        if (def.start) start = { x: x, y: y };
        if (def.npc) npc = { x: x, y: y };
        if (def.bridge) W.bridgeTiles.push([x, y]);
        if (def.prop) addProp(def.prop, x, y);
        if (def.ground === 'water') W.waterTiles.push([x, y]);
        if (def.ground === 'glow') {
          W.lights.push({ x: x * T + 16, y: y * T + 18, r: 34, color: 'cyan', intensity: 0.7, phase: Math.random() * 6 });
        }
      }
    }
    // Las casillas "P" y "N" toman el suelo de sus vecinas (camino, pasto…)
    if (start) W.ground[start.y][start.x] = neighbourGround(start.x, start.y);
    if (npc) W.ground[npc.y][npc.x] = neighbourGround(npc.x, npc.y);

    Object.keys(unknown).forEach(function (ch) {
      console.warn('[YA] Carácter desconocido en el mapa: "' + ch + '" (se dibuja como pasto).');
    });

    // Colisiones: suelo sólido ocupa la casilla entera; los objetos, su caja.
    for (let y = 0; y < W.h; y++) {
      for (let x = 0; x < W.w; x++) {
        if (SOLID_GROUND[W.ground[y][x]]) W.solids[y * W.w + x] = [{ x: x * T, y: y * T, w: T, h: T }];
      }
    }
    W.props.forEach(function (p) {
      const hit = YA.Art.PROPS[p.type].hit;
      const idx = p.ty * W.w + p.tx;
      (W.solids[idx] = W.solids[idx] || []).push({ x: p.tx * T + hit.x, y: p.ty * T + hit.y, w: hit.w, h: hit.h });
    });

    // El chico es sólido (no se le puede atravesar)
    if (npc) {
      W.npc = { tx: npc.x, ty: npc.y, x: npc.x * T + T / 2, y: npc.y * T + T - 6 };
      const idx = npc.y * W.w + npc.x;
      (W.solids[idx] = W.solids[idx] || []).push({ x: W.npc.x - 7, y: W.npc.y - 7, w: 14, h: 7 });
    }

    W.props.sort(function (a, b) { return a.baseY - b.baseY; });

    if (!start || !isFreeTile(start.x, start.y)) {
      const guess = start || { x: Math.floor(W.w / 2), y: Math.floor(W.h / 2) };
      start = nearestFreeTile(guess.x, guess.y) || guess;
      console.warn('[YA] No hay un punto de inicio "P" válido en el mapa; se usa la casilla', start);
    }
    W.start = { x: start.x * T + T / 2, y: start.y * T + T - 6, tx: start.x, ty: start.y };
  }

  function addProp(type, tx, ty) {
    const def = YA.Art.PROPS[type];
    const variant = YA.util.hash2(tx * 7 + 3, ty * 13 + 5) % def.variants;
    const p = {
      type: type, tx: tx, ty: ty, variant: variant,
      x: tx * T, y: ty * T + def.ay,
      baseY: ty * T + def.hit.y + def.hit.h
    };
    W.props.push(p);
    if (def.light) {
      W.lights.push({
        x: p.x + def.light.x, y: p.y + def.light.y, r: def.light.r,
        color: def.light.color, intensity: def.light.intensity, phase: Math.random() * 6
      });
    }
  }

  // Abre / cierra el puente de estrellas (cambia el suelo y las colisiones).
  function setBridgeOpen(open) {
    W.bridgeOpen = !!open;
    W.bridgeTiles.forEach(function (p) {
      const x = p[0], y = p[1];
      W.ground[y][x] = open ? 'bridge' : 'void';
      W.solids[y * W.w + x] = open ? null : [{ x: x * T, y: y * T, w: T, h: T }];
    });
  }

  // Suelo pisable más común entre las 4 casillas vecinas (pasto si hay empate).
  function neighbourGround(x, y) {
    const count = { grass: 0.5 };
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      const g = groundAt(x + d[0], y + d[1]);
      if (!SOLID_GROUND[g]) count[g] = (count[g] || 0) + 1;
    });
    return Object.keys(count).reduce(function (a, b) { return count[b] > count[a] ? b : a; }, 'grass');
  }

  function groundAt(x, y) {
    if (y < 0 || y >= W.h || x < 0 || x >= W.w) return 'void';
    return W.ground[y][x];
  }

  // ¿Se puede estar en esta casilla? (suelo pisable y sin objeto sólido)
  function isFreeTile(x, y) {
    if (SOLID_GROUND[groundAt(x, y)]) return false;
    return !W.solids[y * W.w + x];
  }

  // Busca la casilla libre más cercana (en anillos crecientes).
  // avoid(x, y) opcional: devuelve true para descartar casillas (p. ej. ya ocupadas).
  function nearestFreeTile(x, y, avoid) {
    const ok = function (cx, cy) { return isFreeTile(cx, cy) && !(avoid && avoid(cx, cy)); };
    if (ok(x, y)) return { x: x, y: y };
    for (let r = 1; r < 12; r++) {
      let best = null, bestD = Infinity;
      for (let j = -r; j <= r; j++) {
        for (let i = -r; i <= r; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          if (ok(x + i, y + j)) {
            const d = i * i + j * j;
            if (d < bestD) { bestD = d; best = { x: x + i, y: y + j }; }
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  /* ---------- Colisiones ---------- */
  const OUTSIDE = [];
  function rectsAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= W.w || ty >= W.h) {
      OUTSIDE[0] = { x: tx * T, y: ty * T, w: T, h: T };
      return OUTSIDE;
    }
    return W.solids[ty * W.w + tx];
  }

  // Llama a fn(rect) por cada rectángulo sólido que se superpone con la caja.
  function forEachOverlap(x, y, w, h, fn) {
    const tx0 = Math.floor(x / T), tx1 = Math.floor((x + w) / T);
    const ty0 = Math.floor(y / T), ty1 = Math.floor((y + h) / T);
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const list = rectsAt(tx, ty);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const r = list[i];
          if (x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y) fn(r);
        }
      }
    }
  }
  function boxFree(x, y, w, h) {
    let free = true;
    forEachOverlap(x, y, w, h, function () { free = false; });
    return free;
  }

  const EPS = 0.001;
  const NUDGE = 9; // px máximos para "rodear" una esquina automáticamente

  // Mueve una entidad { x, y (pies), hw (medio ancho), hh (alto) } con colisiones.
  function move(e, dx, dy) {
    const ax = Math.abs(dx), ay = Math.abs(dy);
    // La ayuda de esquinas solo se aplica si el movimiento es casi recto.
    if (dx) moveAxis(e, dx, 0, ay < ax * 0.5);
    if (dy) moveAxis(e, 0, dy, ax < ay * 0.5);
  }

  function moveAxis(e, dx, dy, nudge) {
    const w = e.hw * 2, h = e.hh;
    const ox = e.x, oy = e.y;
    e.x += dx; e.y += dy;
    let hit = false;
    forEachOverlap(e.x - e.hw, e.y - h, w, h, function (r) {
      hit = true;
      if (dx > 0) e.x = Math.min(e.x, r.x - e.hw - EPS);
      else if (dx < 0) e.x = Math.max(e.x, r.x + r.w + e.hw + EPS);
      else if (dy > 0) e.y = Math.min(e.y, r.y - EPS);
      else if (dy < 0) e.y = Math.max(e.y, r.y + r.h + h + EPS);
    });
    if (!hit || !nudge) return;
    // Ayuda para esquinas: si chocamos de frente con el borde de un obstáculo,
    // probamos desplazarnos un poco en perpendicular para rodearlo.
    const amount = Math.abs(dx || dy);
    for (let off = 1; off <= NUDGE; off++) {
      for (let s = -1; s <= 1; s += 2) {
        const nx = dx ? ox + dx : ox + s * off;
        const ny = dy ? oy + dy : oy + s * off;
        if (boxFree(nx - e.hw, ny - h, w, h)) {
          const step = Math.min(off, amount) * s;
          if (dx) moveAxis(e, 0, step, false); else moveAxis(e, step, 0, false);
          return;
        }
      }
    }
  }

  W.load = load;
  W.setBridgeOpen = setBridgeOpen;
  W.groundAt = groundAt;
  W.isFreeTile = isFreeTile;
  W.nearestFreeTile = nearestFreeTile;
  W.boxFree = boxFree;
  W.move = move;
  YA.World = W;
})(window.YA = window.YA || {});

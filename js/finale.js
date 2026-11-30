/* ==========================================================================
   finale.js — el final especial
   - Al encontrar todos los tesoros aparece un puente de estrellas.
   - Al final del puente espera el chico (con un corazón sobre la cabeza);
     una flecha rosa indica el camino.
   - Al acercarse a él se abre la carta final con fuegos artificiales.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util, $ = U.$;
  const TALK = 30;        // distancia para que se abra la carta
  const LEAVE = 64;       // hay que alejarse esto para volver a activarla
  const WAVE_DIST = 120;  // distancia a la que él empieza a saludar
  const TILE_DELAY = 0.16, TILE_FADE = 0.35;

  const F = {
    unlocked: false,
    reveal: 0, revealing: false, revealDuration: 0,
    boyVisible: false, boyAlpha: 0,
    armed: true
  };
  let content = {};
  const boy = { x: 0, y: 0, dir: 'left', homeDir: 'left', frame: 0, blinkT: 2, blinkLeft: 0 };
  let boyEntity = null, boyLight = null;
  let tiles = [];          // [{ x, y, d, light }]
  const el = {};
  let fwTimer = null, fwStart = 0, modal = null;

  function init(c) {
    content = c || {};
    const W = YA.World, T = W.T;
    if (W.npc) { boy.x = W.npc.x; boy.y = W.npc.y; }
    boyEntity = { baseY: boy.y, draw: drawBoy };
    boyLight = { x: boy.x, y: boy.y - 16, r: 72, color: 'pink', intensity: 0, pulse: true, phase: 0, glowScale: 0.8 };

    // Orden de aparición del puente: desde el lado más cercano al inicio
    const sx = W.start.tx, sy = W.start.ty;
    let dmin = Infinity, dmax = 0;
    tiles = W.bridgeTiles.map(function (p) {
      const d = Math.hypot(p[0] - sx, p[1] - sy);
      dmin = Math.min(dmin, d); dmax = Math.max(dmax, d);
      return { x: p[0], y: p[1], d: d, light: { x: p[0] * T + 16, y: p[1] * T + 16, r: 40, color: 'lilac', intensity: 0, glowScale: 0.7 } };
    });
    tiles.forEach(function (t) { t.d -= dmin; });
    F.revealDuration = tiles.length ? (dmax - dmin) * TILE_DELAY + TILE_FADE : 0;
    // Mira hacia el puente mientras espera
    if (tiles.length) {
      const bx = tiles.reduce(function (s, t) { return s + t.x; }, 0) / tiles.length * T + 16;
      boy.homeDir = bx < boy.x ? 'left' : 'right';
      boy.dir = boy.homeDir;
    }

    el.root = $('#modal-final');
    el.card = $('.modal-card', el.root);
    el.forName = $('#final-for');
    el.title = $('#final-title');
    el.letter = $('#final-letter');
    $('#btn-final-close').addEventListener('click', closeLetter);
    document.addEventListener('keydown', function (e) {
      if (modal && (e.key === 'Escape' || e.key === 'Esc')) closeLetter();
    });
  }

  function hasFinale() { return !!YA.World.npc; }

  /* ---------- Estados del puente ---------- */
  // animated: el puente aparece de a poco (la escena la dirige main.js)
  function unlock(animated) {
    if (!hasFinale()) return;
    YA.World.setBridgeOpen(true);
    F.unlocked = true;
    F.armed = true;
    if (animated) {
      F.reveal = 0; F.revealing = false; F.boyVisible = false; F.boyAlpha = 0;
    } else {
      F.reveal = F.revealDuration + 1; F.revealing = false; F.boyVisible = true; F.boyAlpha = 1;
    }
  }
  function startReveal() { F.reveal = 0; F.revealing = true; }
  function showBoy() {
    F.boyVisible = true;
    F.boyAlpha = 0;
    const p = YA.Render.worldToCss(boy.x, boy.y - 16);
    if (YA.FX) YA.FX.burst(p.x, p.y, { count: 30, speed: 200, hearts: 0.5, lift: 60, gravity: 120 });
    if (YA.Audio) YA.Audio.play('heart');
  }
  function lock() {
    if (!hasFinale()) return;
    YA.World.setBridgeOpen(false);
    F.unlocked = false; F.boyVisible = false; F.boyAlpha = 0; F.reveal = 0; F.revealing = false;
  }
  function disarmNear(x, y) { if (Math.hypot(x - boy.x, y - boy.y) < LEAVE) F.armed = false; }

  // Punto al que mira la cámara durante la escena del puente.
  function focusPoint() {
    if (!tiles.length) return { x: boy.x, y: boy.y };
    const T = YA.World.T;
    const cx = tiles.reduce(function (s, t) { return s + t.x; }, 0) / tiles.length * T + 16;
    const cy = tiles.reduce(function (s, t) { return s + t.y; }, 0) / tiles.length * T + 16;
    return { x: (cx + boy.x) / 2, y: (cy + boy.y) / 2 - 8 };
  }

  function tileProgress(t) {
    return U.clamp((F.reveal - t.d * TILE_DELAY) / TILE_FADE, 0, 1);
  }

  /* ---------- Actualización: devuelve true cuando ella llega hasta él ---------- */
  function update(dt, time, player, state) {
    if (!F.unlocked) return false;
    if (F.revealing) {
      F.reveal += dt;
      if (F.reveal > F.revealDuration + 0.3) F.revealing = false;
    }
    for (let i = 0; i < tiles.length; i++) tiles[i].light.intensity = (i % 2 === 0 ? 0.55 : 0) * tileProgress(tiles[i]);
    if (F.boyVisible && F.boyAlpha < 1) F.boyAlpha = Math.min(1, F.boyAlpha + dt * 1.4);
    boyLight.intensity = F.boyVisible ? 0.8 * F.boyAlpha : 0;

    // Él la mira y la saluda cuando se acerca
    const dx = player.x - boy.x, dy = player.y - boy.y, d = Math.hypot(dx, dy);
    if (d < 170) boy.dir = Math.abs(dx) < 10 && dy > 0 ? 'down' : dx < 0 ? 'left' : 'right';
    else boy.dir = boy.homeDir;
    if (F.boyVisible && d < WAVE_DIST && (state === 'playing' || state === 'final')) {
      boy.frame = Math.floor(time * 4) % 2 === 0 ? 2 : 3;
    } else {
      boy.blinkT -= dt;
      if (boy.blinkLeft > 0) { boy.blinkLeft -= dt; boy.frame = 1; }
      else boy.frame = 0;
      if (boy.blinkT <= 0) { boy.blinkLeft = 0.13; boy.blinkT = 2.4 + Math.random() * 2.2; }
    }

    if (!F.boyVisible || F.boyAlpha < 1) return false;
    if (!F.armed && d > LEAVE) F.armed = true;
    if (F.armed && d < TALK && state === 'playing') { F.armed = false; return true; }
    return false;
  }

  function collect(entities, lights) {
    if (!F.unlocked) return;
    if (F.boyVisible) { entities.push(boyEntity); lights.push(boyLight); }
    for (let i = 0; i < tiles.length; i++) if (tiles[i].light.intensity > 0) lights.push(tiles[i].light);
  }

  /* ---------- Dibujo del puente (sobre el suelo) ---------- */
  function isBridge(x, y) { return YA.World.groundAt(x, y) === 'bridge'; }

  function drawBridge(ctx, time) {
    if (!F.unlocked) return;
    const T = YA.World.T;
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const p = tileProgress(t);
      if (p <= 0) continue;
      const ox = t.x * T, oy = t.y * T;
      const up = isBridge(t.x, t.y - 1), down = isBridge(t.x, t.y + 1);
      ctx.globalAlpha = p;
      // Resplandor y tablones de luz
      ctx.fillStyle = 'rgba(150, 125, 255, 0.22)';
      ctx.fillRect(ox, oy + (up ? 0 : 2), T, T - (up ? 0 : 2) - (down ? 0 : 2));
      ctx.fillStyle = 'rgba(222, 210, 255, 0.6)';
      const top = up ? 0 : 5, bot = down ? 0 : 5;
      for (let k = 0; k < T; k += 8) ctx.fillRect(ox + k + 1, oy + top, 6, T - top - bot);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      for (let k = 0; k < T; k += 8) ctx.fillRect(ox + k + 1, oy + top, 6, 1);
      // Barandas doradas con postes
      ctx.fillStyle = '#f6d27a';
      if (!up) { ctx.fillRect(ox, oy + 3, T, 1); ctx.fillRect(ox + 1, oy + 1, 2, 4); ctx.fillRect(ox + 17, oy + 1, 2, 4); }
      if (!down) { ctx.fillRect(ox, oy + T - 4, T, 1); ctx.fillRect(ox + 1, oy + T - 6, 2, 4); ctx.fillRect(ox + 17, oy + T - 6, 2, 4); }
      // Estrellitas que titilan
      const h = U.hash2(t.x * 3 + 1, t.y * 5 + 2);
      for (let k = 0; k < 3; k++) {
        const sx = ox + 3 + ((h >> (k * 6)) % 26), sy = oy + 7 + ((h >> (k * 6 + 3)) % 18);
        const a = 0.5 + 0.5 * Math.sin(time * (2 + k) + (h % 7) + k);
        ctx.globalAlpha = p * a;
        ctx.fillStyle = k === 1 ? '#ffe9a8' : '#ffffff';
        ctx.fillRect(sx, sy, 1, 1);
        if (a > 0.8) { ctx.fillRect(sx - 1, sy, 3, 1); ctx.fillRect(sx, sy - 1, 1, 3); }
      }
      // Destello al aparecer
      if (p < 1) {
        const s = Math.round((1 - p) * 10);
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = '#fff6d2';
        ctx.fillRect(ox + 16, oy + 16 - s, 1, s * 2 + 1);
        ctx.fillRect(ox + 16 - s, oy + 16, s * 2 + 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Dibujo del chico ---------- */
  function drawBoy(ctx, time) {
    if (!F.boyVisible) return;
    ctx.globalAlpha = F.boyAlpha;
    YA.Art.ellipse(ctx, boy.x, boy.y, 8, 3, 'rgba(5, 4, 20, 0.4)');
    const f = YA.Art.boyFrame(boy.dir, boy.frame);
    ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, Math.round(boy.x - f.dw / 2), Math.round(boy.y - f.dh + 1), f.dw, f.dh);
    // Corazón que flota sobre su cabeza
    const hy = boy.y - f.dh - 11 + Math.sin(time * 2.4) * 2;
    ctx.drawImage(YA.Art.heartSprite(), Math.round(boy.x - 5), Math.round(hy));
    ctx.globalAlpha = 1;
  }

  /* ---------- Flecha rosa hacia el chico (si no se ve en pantalla) ---------- */
  function drawIndicator(ctx, time, cssW, cssH) {
    if (!F.unlocked || !F.boyVisible) return;
    const p = YA.Render.worldToCss(boy.x, boy.y - 16);
    if (p.x > 8 && p.x < cssW - 8 && p.y > 8 && p.y < cssH - 8) return;
    const margin = 34, top = 96, bottom = cssH - 34;
    const cx = cssW / 2, cy = cssH / 2, dx = p.x - cx, dy = p.y - cy;
    const sx = dx ? (cssW / 2 - margin) / Math.abs(dx) : Infinity;
    const sy = dy < 0 ? (cy - top) / -dy : dy > 0 ? (bottom - cy) / dy : Infinity;
    const s = Math.min(sx, sy);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    ctx.save();
    ctx.translate(cx + dx * s, cy + dy * s);
    ctx.globalAlpha = 0.25 + 0.2 * pulse;
    ctx.fillStyle = '#ff8fb8';
    ctx.beginPath(); ctx.arc(0, 0, 21 + pulse * 3, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    // Corazón
    const hs = 8 + pulse;
    ctx.fillStyle = '#ffd6e6';
    ctx.beginPath();
    ctx.moveTo(0, hs * 0.55);
    ctx.bezierCurveTo(-hs * 1.2, -hs * 0.3, -hs * 0.5, -hs * 1.15, 0, -hs * 0.45);
    ctx.bezierCurveTo(hs * 0.5, -hs * 1.15, hs * 1.2, -hs * 0.3, 0, hs * 0.55);
    ctx.fill();
    // Flecha
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ff8fb8';
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(18, -8); ctx.lineTo(18, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  /* ---------- Carta final ---------- */
  function paragraphs(text) {
    return String(text || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
  }

  // opts: { celebrate: fuegos artificiales, onClose }
  function showLetter(opts) {
    opts = opts || {};
    const L = content.finalLetter || {};
    const title = L.title || 'Feliz primer aniversario';
    el.forName.textContent = content.herName ? 'Para ' + content.herName : '';
    // Título letra por letra (agrupadas por palabra para que no se corten al cambiar de línea)
    el.title.innerHTML = '';
    el.title.setAttribute('aria-label', title);
    let i = 0;
    title.split(' ').forEach(function (word, w) {
      if (w > 0) { el.title.appendChild(document.createTextNode(' ')); i++; }
      const ws = U.el('span', 'ft-word');
      ws.setAttribute('aria-hidden', 'true');
      Array.prototype.forEach.call(word, function (ch) {
        const s = U.el('span', 'ft-char', ch);
        s.style.animationDelay = (0.25 + i * 0.05) + 's';
        ws.appendChild(s);
        i++;
      });
      el.title.appendChild(ws);
    });
    el.letter.innerHTML = '';
    el.letter.appendChild(U.el('span', 'letter-seal', '♥'));
    paragraphs(L.body).forEach(function (p) { el.letter.appendChild(U.el('p', null, p)); });
    if (L.signature) el.letter.appendChild(U.el('p', 'letter-signature', L.signature));
    el.letter.style.animationDelay = (0.4 + title.length * 0.05) + 's';

    modal = opts;
    YA.UI.openModal(el.root);
    el.card.scrollTop = 0;
    if (YA.Audio) YA.Audio.play('final');
    if (opts.celebrate) startFireworks();
  }

  function closeLetter() {
    if (!modal) return;
    const m = modal;
    modal = null;
    stopFireworks();
    YA.UI.closeModal(el.root);
    if (m.onClose) m.onClose();
  }

  function firework() {
    const w = window.innerWidth, h = window.innerHeight;
    if (YA.FX) YA.FX.firework(w * (0.1 + Math.random() * 0.8), h * (0.08 + Math.random() * 0.45));
    if (YA.Audio && Math.random() < 0.6) YA.Audio.play('firework');
  }
  function startFireworks() {
    stopFireworks();
    fwStart = Date.now();
    firework(); setTimeout(firework, 250); setTimeout(firework, 500);
    const loop = function () {
      if (!modal) return;
      firework();
      const elapsed = (Date.now() - fwStart) / 1000;
      fwTimer = setTimeout(loop, elapsed < 8 ? 450 + Math.random() * 400 : 1400 + Math.random() * 1400);
    };
    fwTimer = setTimeout(loop, 900);
  }
  function stopFireworks() { clearTimeout(fwTimer); fwTimer = null; }

  F.init = init;
  F.hasFinale = hasFinale;
  F.unlock = unlock;
  F.startReveal = startReveal;
  F.showBoy = showBoy;
  F.lock = lock;
  F.disarmNear = disarmNear;
  F.focusPoint = focusPoint;
  F.update = update;
  F.collect = collect;
  F.drawBridge = drawBridge;
  F.drawIndicator = drawIndicator;
  F.showLetter = showLetter;
  F.isLetterOpen = function () { return !!modal; };
  F.boy = boy;
  YA.Finale = F;
})(window.YA = window.YA || {});

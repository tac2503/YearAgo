/* ==========================================================================
   treasures.js — tesoros del mapa
   Crea los tesoros a partir de content.js, los dibuja (destello si están
   escondidos, corazón si ya se encontraron) y detecta cuándo el personaje
   llega a uno.
   ========================================================================== */
(function (YA) {
  'use strict';
  const T = 32;
  const TRIGGER = 17; // distancia (px lógicos) a la que se activa la pregunta
  const LEAVE = 34;   // hay que alejarse esto para que vuelva a activarse

  const list = [];

  function load(content) {
    list.length = 0;
    const W = YA.World;
    const ids = {};
    const occupied = {};
    const data = Array.isArray(content.treasures) ? content.treasures : [];

    data.forEach(function (d, i) {
      if (!d || typeof d !== 'object') return;
      let id = d.id != null && String(d.id).trim() ? String(d.id).trim() : 'tesoro-' + (i + 1);
      if (ids[id]) {
        console.warn('[YA] Hay dos tesoros con el id "' + id + '". Cambia uno en content.js.');
        id = id + '-' + (i + 1);
      }
      ids[id] = true;

      // Posición: si cae sobre un obstáculo o repetida, se busca la casilla libre más cercana.
      const pos = d.position || {};
      let tx = Math.round(+pos.x), ty = Math.round(+pos.y);
      if (!isFinite(tx) || !isFinite(ty)) {
        console.warn('[YA] El tesoro "' + id + '" no tiene una posición válida; se coloca cerca del inicio.');
        tx = W.start.tx; ty = W.start.ty + 2;
      }
      const taken = function (x, y) { return occupied[x + ',' + y] || (x === W.start.tx && y === W.start.ty); };
      if (!W.isFreeTile(tx, ty) || taken(tx, ty)) {
        const alt = W.nearestFreeTile(tx, ty, taken);
        if (alt) {
          console.warn('[YA] El tesoro "' + id + '" estaba en (' + tx + ', ' + ty + '), que no es pisable u ocupado; se movió a (' + alt.x + ', ' + alt.y + ').');
          tx = alt.x; ty = alt.y;
        }
      }
      occupied[tx + ',' + ty] = true;

      validateQuestion(id, d.question);

      const t = {
        id: id,
        index: list.length,
        data: d,
        title: d.title || (d.reward && d.reward.title) || 'Recuerdo ' + (list.length + 1),
        tx: tx, ty: ty,
        x: tx * T + T / 2,
        y: ty * T + 20,
        found: false,
        armed: true,
        phase: Math.random() * 6.28
      };
      t.light = { x: t.x, y: t.y - 8, r: 58, color: 'gold', intensity: 0.85, pulse: true, phase: t.phase, glowScale: 0.75 };
      t.entity = { baseY: t.y + 2, draw: function (ctx, time) { drawTreasure(ctx, t, time); } };
      list.push(t);
    });
  }

  // Avisos en consola para ayudarte a detectar errores en content.js
  function validateQuestion(id, q) {
    if (!q || typeof q !== 'object') { console.warn('[YA] El tesoro "' + id + '" no tiene pregunta.'); return; }
    if (!q.text) console.warn('[YA] La pregunta del tesoro "' + id + '" no tiene texto.');
    const answers = Array.isArray(q.answer) ? q.answer : [q.answer];
    if (!answers.length || answers.some(function (a) { return a == null || String(a).trim() === ''; })) {
      console.warn('[YA] La pregunta del tesoro "' + id + '" no tiene respuesta (answer).');
      return;
    }
    if (!Array.isArray(q.options) || q.options.length < 2) {
      console.warn('[YA] La pregunta del tesoro "' + id + '" necesita una lista "options" con al menos 2 opciones.');
      return;
    }
    const N = YA.util.normalizeText;
    const plain = answers.filter(function (a) { return !YA.Question.isHash(a); });
    plain.forEach(function (a) {
      const ok = q.options.some(function (o) { return N(o) === N(a); });
      if (!ok) console.warn('[YA] La respuesta "' + a + '" del tesoro "' + id + '" no coincide con ninguna de sus opciones.');
    });
  }

  function syncFound(isFound) {
    list.forEach(function (t) {
      setFound(t.id, !!isFound(t.id));
      t.armed = true;
    });
  }

  // Al cargar la partida, no dispara un tesoro sobre el que ya estemos parados.
  function disarmNear(x, y) {
    list.forEach(function (t) { if (Math.hypot(x - t.x, y - t.y) < LEAVE) t.armed = false; });
  }

  // Devuelve el tesoro que el personaje acaba de alcanzar (o null).
  function update(player) {
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.found) continue;
      const d = Math.hypot(player.x - t.x, player.y - t.y);
      if (!t.armed && d > LEAVE) t.armed = true;
      if (t.armed && d < TRIGGER) { t.armed = false; return t; }
    }
    return null;
  }

  function setFound(id, value) {
    const t = byId(id);
    if (t) {
      t.found = value;
      t.light.color = value ? 'pink' : 'gold';
      t.light.intensity = value ? 0.5 : 0.85;
      t.light.r = value ? 40 : 58;
    }
  }

  function byId(id) {
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function collect(entities, lights) {
    for (let i = 0; i < list.length; i++) {
      entities.push(list[i].entity);
      lights.push(list[i].light);
    }
  }

  /* ---------- Dibujo ---------- */
  function drawTreasure(ctx, t, time) {
    const A = YA.Art;
    if (t.found) {
      // Corazoncito tranquilo donde estaba el recuerdo
      A.ellipse(ctx, t.x, t.y + 4, 5, 2, 'rgba(5,4,20,0.35)');
      ctx.drawImage(A.heartSprite(), Math.round(t.x - 4), Math.round(t.y - 7 + Math.sin(time * 1.5 + t.phase)));
      return;
    }
    const bob = Math.sin(time * 2.2 + t.phase) * 2;
    const cx = Math.round(t.x), cy = Math.round(t.y - 10 + bob);
    A.ellipse(ctx, t.x, t.y + 4, 6 - bob * 0.5, 2, 'rgba(5,4,20,0.35)');
    // Estrella de 4 puntas que late
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.1 + t.phase);
    const L = 4 + Math.round(pulse * 4);
    ctx.fillStyle = '#f6d27a';
    ctx.fillRect(cx - 1, cy - 3, 3, 7);
    ctx.fillRect(cx - 3, cy - 1, 7, 3);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(cx, cy - L, 1, L * 2 + 1);
    ctx.fillRect(cx - L, cy, L * 2 + 1, 1);
    ctx.fillStyle = '#fffbea';
    ctx.fillRect(cx - 1, cy - 1, 3, 3);
    // Puntitos en diagonal
    ctx.globalAlpha = 0.4 + 0.6 * (1 - pulse);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(cx - 3, cy - 3, 1, 1); ctx.fillRect(cx + 3, cy - 3, 1, 1);
    ctx.fillRect(cx - 3, cy + 3, 1, 1); ctx.fillRect(cx + 3, cy + 3, 1, 1);
    // Destellos que orbitan
    for (let k = 0; k < 3; k++) {
      const a = time * 1.6 + k * 2.094 + t.phase;
      ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 4 + k * 1.7));
      ctx.fillStyle = k === 1 ? '#ffc4dc' : '#fff4c9';
      ctx.fillRect(Math.round(cx + Math.cos(a) * 10), Math.round(cy + 2 + Math.sin(a) * 4), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Flechas en el borde hacia los tesoros fuera de pantalla ---------- */
  function drawIndicators(ctx, time, cssW, cssH) {
    const margin = 30, top = 92, bottom = cssH - 30;
    const cx = cssW / 2, cy = cssH / 2;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.found) continue;
      const p = YA.Render.worldToCss(t.x, t.y - 10);
      if (p.x > 8 && p.x < cssW - 8 && p.y > 8 && p.y < cssH - 8) continue; // ya se ve
      const dx = p.x - cx, dy = p.y - cy;
      const sx = dx ? (cssW / 2 - margin) / Math.abs(dx) : Infinity;
      const sy = dy < 0 ? (cy - top) / -dy : dy > 0 ? (bottom - cy) / dy : Infinity;
      const s = Math.min(sx, sy);
      const ax = cx + dx * s, ay = cy + dy * s;
      const pulse = 0.6 + 0.4 * Math.sin(time * 3 + t.phase);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.globalAlpha = 0.22 * pulse;
      ctx.fillStyle = '#f6d27a';
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.55 + 0.4 * pulse;
      // Estrellita central
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.quadraticCurveTo(0, 0, 7, 0); ctx.quadraticCurveTo(0, 0, 0, 7);
      ctx.quadraticCurveTo(0, 0, -7, 0); ctx.quadraticCurveTo(0, 0, 0, -7);
      ctx.fillStyle = '#ffe9a8';
      ctx.fill();
      // Flecha hacia el tesoro
      ctx.rotate(Math.atan2(dy, dx));
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(13, -6); ctx.lineTo(13, 6); ctx.closePath();
      ctx.fillStyle = '#f6d27a';
      ctx.fill();
      ctx.restore();
    }
  }

  YA.Treasures = {
    list: list,
    load: load, update: update, syncFound: syncFound, disarmNear: disarmNear,
    setFound: setFound, byId: byId, collect: collect, drawIndicators: drawIndicators,
    total: function () { return list.length; },
    remaining: function () { return list.filter(function (t) { return !t.found; }); }
  };
})(window.YA = window.YA || {});

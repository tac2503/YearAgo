/* ==========================================================================
   debug.js — modo prueba (solo con ?debug=1 en la URL)
   - Lista de tesoros con su respuesta correcta y botón para ir a cada uno.
   - Reiniciar progreso, desbloquear todo y ver las cajas de colisión.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util;
  const D = { showHitboxes: false };
  let panel = null, listEl = null, handlers = null;

  function init(h) {
    if (!YA.DEBUG) return;
    handlers = h;

    // Botón en el HUD (arriba a la izquierda)
    const btn = U.el('button', 'icon-btn debug-btn', 'DBG');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Abrir panel de prueba');
    document.querySelector('.hud-left').appendChild(btn);

    panel = U.el('aside', 'debug-panel scrollable hidden');
    panel.innerHTML =
      '<div class="debug-head"><strong>Modo prueba</strong><button type="button" class="debug-close" aria-label="Cerrar">✕</button></div>' +
      '<div class="debug-list"></div>' +
      '<div class="debug-actions">' +
      '  <button type="button" data-act="reset">Reiniciar progreso</button>' +
      '  <button type="button" data-act="unlock">Desbloquear todo</button>' +
      '  <button type="button" data-act="boy">Ir al chico</button>' +
      '  <button type="button" data-act="final">Ver carta final</button>' +
      '  <button type="button" data-act="hitbox">Ver colisiones</button>' +
      '</div>' +
      '<p class="debug-note">Tip: agrega <code>&amp;start=1</code> a la URL para saltar la pantalla de inicio.</p>';
    document.getElementById('app').appendChild(panel);
    listEl = panel.querySelector('.debug-list');

    btn.addEventListener('click', function () { toggle(); });
    panel.querySelector('.debug-close').addEventListener('click', function () { toggle(false); });
    panel.querySelector('.debug-actions').addEventListener('click', function (e) {
      const act = e.target && e.target.getAttribute('data-act');
      if (act === 'reset') {
        if (window.confirm('¿Borrar todo el progreso guardado?')) { handlers.reset(); toggle(false); }
      } else if (act === 'unlock') {
        toggle(false); handlers.unlockAll();
      } else if (act === 'boy') {
        toggle(false); handlers.goToBoy();
      } else if (act === 'final') {
        toggle(false); handlers.showFinal();
      } else if (act === 'hitbox') {
        D.showHitboxes = !D.showHitboxes;
        e.target.classList.toggle('is-on', D.showHitboxes);
      }
    });
    refresh();
  }

  function toggle(force) {
    if (!panel) return;
    const show = force == null ? panel.classList.contains('hidden') : force;
    panel.classList.toggle('hidden', !show);
    if (show) refresh();
  }

  // Redibuja la lista de tesoros (estado y respuestas).
  function refresh() {
    if (!listEl) return;
    listEl.innerHTML = '';
    YA.Treasures.list.forEach(function (t, i) {
      const q = t.data.question || {};
      const row = U.el('div', 'debug-item' + (t.found ? ' is-found' : ''));
      const info = U.el('div', 'debug-info');
      info.appendChild(U.el('div', 'debug-title', (i + 1) + '. ' + t.title + (t.found ? '  ✓' : '')));
      info.appendChild(U.el('div', 'debug-meta', t.id + ' · casilla (' + t.tx + ', ' + t.ty + ') · ' +
        'recompensa: ' + ((t.data.reward && t.data.reward.type) || '—') + ' · intentos usados: ' + YA.Progress.attemptsUsed(t.id)));
      const ans = U.el('div', 'debug-answer', 'Respuesta: …');
      info.appendChild(ans);
      YA.Question.revealAnswer(q).then(function (txt) { ans.textContent = 'Respuesta: ' + txt; });
      const go = U.el('button', 'debug-go', 'Ir');
      go.type = 'button';
      go.addEventListener('click', function () { toggle(false); handlers.teleport(t); });
      row.appendChild(info);
      row.appendChild(go);
      listEl.appendChild(row);
    });
    if (!YA.Treasures.list.length) listEl.appendChild(U.el('p', 'debug-meta', 'No hay tesoros en content.js'));
  }

  // Dibuja las cajas de colisión (coordenadas del mundo).
  function drawHitboxes(ctx, player) {
    if (!D.showHitboxes) return;
    const W = YA.World;
    ctx.fillStyle = 'rgba(255, 60, 90, 0.35)';
    for (let i = 0; i < W.solids.length; i++) {
      const list = W.solids[i];
      if (!list) continue;
      for (let k = 0; k < list.length; k++) ctx.fillRect(list[k].x, list[k].y, list[k].w, list[k].h);
    }
    ctx.fillStyle = 'rgba(80, 255, 160, 0.6)';
    ctx.fillRect(player.x - player.hw, player.y - player.hh, player.hw * 2, player.hh);
  }

  D.init = init;
  D.refresh = refresh;
  D.drawHitboxes = drawHitboxes;
  YA.Debug = D;
})(window.YA = window.YA || {});

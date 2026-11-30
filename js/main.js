/* ==========================================================================
   main.js — arranque, bucle principal (requestAnimationFrame + delta time)
   y máquina de estados del juego.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util;

  /* Estados:
     'intro'     pantalla de inicio
     'playing'   explorando
     'question'  pregunta abierta (juego en pausa)
     'reward'    mostrando una recompensa
     'journal'   diario abierto
     'cinematic' aparece el puente de estrellas (la cámara se mueve sola)
     'final'     encuentro con el chico y carta final
     'fail'      se acabaron los intentos
     'busy'      transición (fundido) */
  let state = 'intro';
  let content = null;
  let canvas = null;
  let last = 0, time = 0, fps = 60;
  let lastSave = 0, lastSavedPos = '';
  let cine = null; // escena del puente: { t, revealed, boyShown, endAt }

  const entities = [];
  const lights = [];
  const playerEntity = { baseY: 0, draw: function (ctx) { YA.Player.draw(ctx); } };
  // Luz suave alrededor del personaje para que siempre se la vea bien
  const playerLight = { x: 0, y: 0, r: 60, intensity: 0.8, color: 'warm', glow: false };

  function boot() {
    canvas = document.getElementById('game');
    preventBrowserGestures();

    if (typeof GAME_CONTENT === 'undefined') {
      YA.UI.showError('No se pudo leer js/content.js. Probablemente falta una coma o unas comillas: ' +
        'abre la consola del navegador (F12) para ver la línea exacta.');
      return;
    }
    content = GAME_CONTENT;

    try {
      YA.Art.init(content);
      YA.World.load(content.map);
      YA.Treasures.load(content);
      YA.Render.init(canvas);
      YA.Render.setGround(YA.Art.buildGround(YA.World));
      YA.FX.init(document.getElementById('fx'));
      YA.Audio.init(content);
      YA.Ambient.init();
      YA.Input.init(canvas);
      YA.UI.init(content, { onStart: start, onRestart: restartAll, onJournal: openJournal, onNewGame: newGame });
      YA.Question.init(content);
      YA.Rewards.init();
      YA.Journal.init();
      YA.Finale.init(content);
      restoreProgress();
      YA.Debug.init({
        teleport: teleport, reset: debugReset, unlockAll: debugUnlockAll,
        goToBoy: debugGoToBoy, showFinal: debugShowFinal
      });
    } catch (e) {
      console.error(e);
      YA.UI.showError('Ocurrió un error al iniciar el juego: ' + e.message);
      return;
    }

    watchResize();
    window.addEventListener('pagehide', savePosition);
    document.addEventListener('visibilitychange', function () { if (document.hidden) savePosition(); });
    requestAnimationFrame(loop);
    if (YA.AUTOSTART) start(true);
  }

  /* ---------- Progreso ---------- */
  function allFound() {
    const total = YA.Treasures.total();
    return total > 0 && YA.Progress.foundCount() >= total;
  }

  function restoreProgress() {
    const ids = YA.Treasures.list.map(function (t) { return t.id; });
    YA.Progress.load(ids);
    YA.Treasures.syncFound(YA.Progress.isFound);
    // Si ya había encontrado todo, el puente y el chico ya están ahí
    if (allFound()) YA.Finale.unlock(false);

    // Posición guardada (solo si sigue siendo un lugar válido del mapa)
    const W = YA.World, P = YA.Player, saved = YA.Progress.getPlayer();
    if (saved && W.boxFree(saved.x - P.hw, saved.y - P.hh, P.hw * 2, P.hh)) P.place(saved.x, saved.y, saved.dir);
    else P.place(W.start.x, W.start.y, 'down');
    YA.Treasures.disarmNear(P.x, P.y);
    YA.Finale.disarmNear(P.x, P.y);

    updateCounter(false);
    YA.UI.setIntroProgress(YA.Progress.foundCount(), YA.Treasures.total(), YA.Progress.hasProgress());
  }

  function savePosition() {
    if (state === 'intro') return;
    const P = YA.Player;
    YA.Progress.setPlayer(P.x, P.y, P.dir, true);
  }

  function updateCounter(animate) {
    YA.UI.setCounter(YA.Progress.foundCount(), YA.Treasures.total(), animate);
    YA.Debug.refresh();
  }

  /* ---------- Flujo del juego ---------- */
  // auto = true cuando no viene de un toque (no se puede pedir pantalla completa ni audio).
  function start(auto) {
    if (state !== 'intro') return;
    if (auto !== true) {
      YA.UI.Fullscreen.request();
      YA.Audio.unlock();
    }
    YA.UI.hideIntro();
    YA.UI.showHUD();
    setState('playing');
  }

  // "Empezar de nuevo" desde la pantalla de inicio: borra todo y arranca.
  function newGame() {
    if (state !== 'intro') return;
    resetWorld();
    YA.UI.setIntroProgress(0, YA.Treasures.total(), false);
    start();
  }

  function setState(s) {
    state = s;
    YA.Input.setEnabled(s === 'playing');
    if (s !== 'playing') YA.Player.stop();
  }

  function openQuestion(t) {
    setState('question');
    savePosition();
    YA.Question.open(t, YA.Progress.attemptsUsed(t.id), {
      onCorrect: function (tr) {
        YA.Progress.markFound(tr.id);
        YA.Treasures.setFound(tr.id, true);
        updateCounter(true);
        showReward(tr, true);
      },
      onWrong: function (tr) {
        YA.Progress.addFailure(tr.id);
        YA.Debug.refresh();
      },
      onFail: function () {
        setState('fail');
        YA.Audio.play('fail');
        YA.UI.showFail();
      },
      onLater: function () {
        setState('playing');
      }
    });
  }

  /* ---------- Recompensas y diario ---------- */
  // isNew: recién desbloqueada (se guarda en el diario) o abierta desde el diario.
  function showReward(t, isNew) {
    setState('reward');
    YA.Rewards.show(t, {
      isNew: isNew,
      onClose: function () {
        if (!isNew) { openJournal(true); return; }
        YA.UI.markJournalNew(true);
        if (allFound() && !YA.Finale.unlocked && YA.Finale.hasFinale()) {
          startBridgeScene();
          return;
        }
        YA.UI.toast(allFound() ? '¡Encontraste todos los recuerdos! ✦' : '✦ Guardado en tu diario');
        setState('playing');
      }
    });
  }

  function openJournal(force) {
    if (state !== 'playing' && force !== true) return;
    setState('journal');
    YA.UI.markJournalNew(false);
    const extras = [];
    if (YA.Finale.unlocked && YA.Progress.finaleSeen()) {
      const L = content.finalLetter || {};
      extras.push({
        label: 'Carta final',
        title: L.title || 'Feliz primer aniversario',
        preview: String(L.body || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) + '…',
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-9.3-8.8C1.2 8.2 2.6 4.6 6 4c2.2-.4 4.4.8 6 3 1.6-2.2 3.8-3.4 6-3 3.4.6 4.8 4.2 3.3 7.2C19 15.6 12 20 12 20z"/></svg>',
        onClick: function () {
          YA.Journal.hide();
          setState('final');
          YA.Finale.showLetter({ celebrate: true, onClose: function () { openJournal(true); } });
        }
      });
    }
    YA.Journal.open(YA.Treasures.list, {
      extras: extras,
      onOpenEntry: function (t) {
        YA.Journal.hide();
        showReward(t, false);
      },
      onClose: function () { setState('playing'); }
    });
  }

  /* ---------- Final: puente de estrellas y encuentro ---------- */
  function startBridgeScene() {
    YA.Finale.unlock(true);
    setState('cinematic');
    cine = { t: 0, revealed: false, boyShown: false, endAt: 0 };
  }

  function updateBridgeScene(dt) {
    cine.t += dt;
    const reveal = 1.1, boyAt = reveal + YA.Finale.revealDuration + 0.2;
    if (!cine.revealed && cine.t > reveal) {
      cine.revealed = true;
      YA.Finale.startReveal();
      YA.Audio.play('unlock');
    }
    if (!cine.boyShown && cine.t > boyAt) {
      cine.boyShown = true;
      YA.Finale.showBoy();
      cine.endAt = cine.t + 1.8;
    }
    if (cine.boyShown && cine.t > cine.endAt + 1.1) {
      cine = null;
      setState('playing');
      YA.UI.toast(content.unlockMessage || '✦ Apareció un camino de estrellas… ¡sigue la flecha rosa!', 4500);
    }
  }

  function startFinal() {
    setState('final');
    const P = YA.Player, B = YA.Finale.boy;
    const dx = B.x - P.x, dy = B.y - P.y;
    P.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    savePosition();
    // Corazones que suben entre los dos
    const mid = YA.Render.worldToCss((P.x + B.x) / 2, Math.min(P.y, B.y) - 26);
    [0, 350, 700].forEach(function (ms) {
      setTimeout(function () {
        YA.FX.burst(mid.x, mid.y, { count: 10, speed: 90, lift: 160, gravity: -60, hearts: 1, colors: ['#ff8fb8', '#ffd6e6', '#ff6f9f'] });
      }, ms);
    });
    YA.Audio.play('heart');
    setTimeout(function () {
      YA.Finale.showLetter({
        celebrate: true,
        onClose: function () {
          YA.Progress.setFinaleSeen(true);
          YA.UI.markJournalNew(true);
          setState('playing');
        }
      });
    }, 1500);
  }

  /* ---------- Reinicio total: tesoros bloqueados, progreso borrado y personaje al inicio ---------- */
  function restartAll() {
    if (state === 'busy') return;
    setState('busy');
    YA.UI.hideFail();
    YA.UI.fade(function () {
      resetWorld();
      setState('playing');
    });
  }

  function resetWorld() {
    YA.Progress.reset();
    YA.Treasures.syncFound(function () { return false; });
    YA.Finale.lock();
    YA.Player.place(YA.World.start.x, YA.World.start.y, 'down');
    YA.Treasures.disarmNear(YA.Player.x, YA.Player.y);
    YA.Render.cam.snap = true;
    lastSavedPos = '';
    cine = null;
    YA.UI.markJournalNew(false);
    updateCounter(false);
  }

  /* ---------- Modo prueba ---------- */
  function teleport(t) {
    if (state !== 'playing') return;
    YA.Player.place(t.x, t.y, 'down');
    t.armed = true;
    YA.Render.cam.snap = true;
  }
  function debugReset() {
    resetWorld();
    setState('playing');
    YA.UI.toast('Progreso reiniciado');
  }
  function debugUnlockAll() {
    YA.Treasures.list.forEach(function (t) {
      YA.Progress.markFound(t.id);
      YA.Treasures.setFound(t.id, true);
    });
    updateCounter(true);
    if (state === 'playing' && !YA.Finale.unlocked && YA.Finale.hasFinale()) startBridgeScene();
  }
  function debugGoToBoy() {
    if (state !== 'playing') return;
    if (!YA.Finale.unlocked) { YA.UI.toast('Primero desbloquea todo (el puente aún no aparece)'); return; }
    const B = YA.Finale.boy;
    YA.Player.place(B.x - 70, B.y, 'right');
    YA.Render.cam.snap = true;
  }
  function debugShowFinal() {
    if (state !== 'playing') return;
    setState('final');
    YA.Finale.showLetter({ celebrate: true, onClose: function () { setState('playing'); } });
  }

  /* ---------- Bucle principal ---------- */
  function loop(now) {
    requestAnimationFrame(loop);
    if (!last) last = now;
    // Delta time limitado: si la pestaña estuvo en segundo plano no hay saltos.
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;
    if (dt > 0) fps = U.lerp(fps, 1 / dt, 0.05);

    const P = YA.Player;
    if (state === 'playing') {
      P.update(dt, YA.Input.getVector());
      const hit = YA.Treasures.update(P);
      if (hit) openQuestion(hit);
      // Guarda la posición cada 2 s si se movió
      if (time - lastSave > 2) {
        lastSave = time;
        const key = Math.round(P.x) + ',' + Math.round(P.y);
        if (key !== lastSavedPos) { lastSavedPos = key; savePosition(); }
      }
    }
    if (YA.Finale.update(dt, time, P, state) && state === 'playing') startFinal();
    YA.Ambient.update(time);

    // Cámara: sigue a la protagonista, o al puente durante la escena final
    if (state === 'cinematic' && cine) {
      updateBridgeScene(dt);
      if (cine && (!cine.boyShown || cine.t < cine.endAt)) {
        const f = YA.Finale.focusPoint();
        YA.Render.follow(f.x, f.y, dt, 2.2);
      } else {
        YA.Render.follow(P.x, P.y - 12, dt, 3);
      }
    } else {
      YA.Render.follow(P.x, P.y - 12, dt);
    }

    playerEntity.baseY = P.y;
    playerLight.x = P.x;
    playerLight.y = P.y - 14;
    entities.length = 0;
    lights.length = 0;
    entities.push(playerEntity);
    lights.push(playerLight);
    YA.Treasures.collect(entities, lights);
    YA.Finale.collect(entities, lights);
    YA.Ambient.collectLights(lights);

    YA.Render.draw(time, {
      entities: entities, lights: lights,
      groundFx: YA.Finale.drawBridge, worldFx: drawWorldFx, screenFx: drawScreen
    });
    YA.FX.update(dt);
    YA.FX.draw();
  }

  function drawWorldFx(ctx) {
    YA.Ambient.draw(ctx);
    if (YA.DEBUG) YA.Debug.drawHitboxes(ctx, YA.Player);
  }

  // Capa de pantalla (en px CSS)
  function drawScreen(ctx, t) {
    const R = YA.Render;
    if (state === 'playing') {
      YA.Treasures.drawIndicators(ctx, t, R.cssW, R.cssH);
      YA.Finale.drawIndicator(ctx, t, R.cssW, R.cssH);
    }
    YA.Input.draw(ctx, R.cssW, R.cssH);
    if (YA.DEBUG) drawDebugInfo(ctx);
  }

  function drawDebugInfo(ctx) {
    const tx = Math.floor(YA.Player.x / YA.World.T), ty = Math.floor((YA.Player.y - 1) / YA.World.T);
    const text = 'casilla x: ' + tx + '  y: ' + ty + '   ·   ' + Math.round(fps) + ' fps';
    ctx.font = '600 13px Quicksand, sans-serif';
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10, 8, 30, 0.75)';
    ctx.fillRect(10, 76, w + 20, 24);
    ctx.fillStyle = '#f6d27a';
    ctx.fillText(text, 20, 93);
  }

  function watchResize() {
    const app = document.getElementById('app');
    const onResize = function () { YA.Render.resize(); YA.FX.resize(); };
    if (window.ResizeObserver) new ResizeObserver(onResize).observe(app);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () { setTimeout(onResize, 300); });
  }

  // Evita el zoom con dos dedos, el doble toque, el menú contextual y el
  // "pull-to-refresh". Solo se permite el scroll dentro de elementos .scrollable.
  function preventBrowserGestures() {
    const stop = function (e) { e.preventDefault(); };
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
      document.addEventListener(ev, stop, { passive: false });
    });
    document.addEventListener('touchmove', function (e) {
      const t = e.target;
      if (e.touches && e.touches.length > 1) { e.preventDefault(); return; }
      if (!(t && t.closest && t.closest('.scrollable, input[type="range"]'))) e.preventDefault();
    }, { passive: false });
    document.addEventListener('dblclick', stop, { passive: false });
    document.addEventListener('contextmenu', function (e) {
      const t = e.target;
      if (!(t && t.closest && t.closest('input, textarea'))) e.preventDefault();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.YA = window.YA || {});

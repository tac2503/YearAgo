/* ==========================================================================
   ui.js — interfaz HTML sobre el canvas: pantalla de inicio, botones fijos
   (HUD), contador, ventanas, avisos, fundidos y pantalla completa.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util, $ = U.$;

  /* ---------- Pantalla completa (con prefijo webkit para Safari/iPad) ---------- */
  const Fullscreen = {
    supported: function () {
      const d = document, el = d.documentElement;
      return !!((d.fullscreenEnabled || d.webkitFullscreenEnabled) &&
        (el.requestFullscreen || el.webkitRequestFullscreen));
    },
    active: function () {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    },
    request: function () {
      const el = document.documentElement;
      try {
        const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' })
          : el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null;
        if (p && p.catch) p.catch(function () { /* el usuario o el navegador lo rechazó */ });
      } catch (e) { /* no soportado */ }
    },
    exit: function () {
      try {
        const p = document.exitFullscreen ? document.exitFullscreen()
          : document.webkitExitFullscreen ? document.webkitExitFullscreen() : null;
        if (p && p.catch) p.catch(function () {});
      } catch (e) { /* nada */ }
    },
    toggle: function () { if (Fullscreen.active()) Fullscreen.exit(); else Fullscreen.request(); }
  };

  let content = {};
  let toastTimer = null;

  function init(c, handlers) {
    content = c || {};
    document.title = content.title || document.title;
    $('#intro-for').textContent = content.herName ? 'Para ' + content.herName : '';
    $('#intro-title').textContent = content.title || '';
    $('#intro-message').textContent = content.introMessage || '';

    $('#btn-start').addEventListener('click', function () { handlers.onStart(); });

    // "Empezar de nuevo": pide confirmación dentro de la misma tarjeta
    const showConfirm = function (v) {
      $('#btn-new-game').classList.toggle('hidden', v);
      $('#restart-confirm').classList.toggle('hidden', !v);
    };
    $('#btn-new-game').addEventListener('click', function () { showConfirm(true); });
    $('#btn-new-game-no').addEventListener('click', function () { showConfirm(false); });
    $('#btn-new-game-yes').addEventListener('click', function () {
      showConfirm(false);
      handlers.onNewGame();
    });
    $('#btn-restart').addEventListener('click', function () { handlers.onRestart(); });
    $('#btn-journal').addEventListener('click', function () { handlers.onJournal(); });

    // Botón de silenciar (la preferencia se recuerda)
    const muteBtn = $('#btn-mute');
    const syncMute = function () {
      const m = !!(YA.Audio && YA.Audio.isMuted());
      muteBtn.classList.toggle('is-active', m);
      muteBtn.setAttribute('aria-label', m ? 'Activar sonido' : 'Silenciar');
    };
    muteBtn.addEventListener('click', function () {
      if (!YA.Audio) return;
      YA.Audio.unlock();
      YA.Audio.toggleMute();
      syncMute();
    });
    syncMute();

    // Botón de pantalla completa (se oculta si el navegador no la soporta, p. ej. iPhone)
    const fsBtn = $('#btn-fullscreen');
    if (Fullscreen.supported()) {
      fsBtn.addEventListener('click', Fullscreen.toggle);
      const sync = function () { fsBtn.classList.toggle('is-active', Fullscreen.active()); };
      document.addEventListener('fullscreenchange', sync);
      document.addEventListener('webkitfullscreenchange', sync);
    } else {
      fsBtn.classList.add('hidden');
    }
  }

  /* ---------- Pantalla de inicio ---------- */
  // hasProgress: muestra la opción "Empezar de nuevo".
  function setIntroProgress(found, total, hasProgress) {
    const btn = $('#btn-start'), note = $('#intro-progress');
    $('#intro-restart').classList.toggle('hidden', !hasProgress);
    if (found > 0 && found < total) {
      btn.textContent = 'Continuar';
      note.textContent = 'Llevas ' + found + ' de ' + total + ' recuerdos ✦';
      note.classList.remove('hidden');
    } else if (total > 0 && found >= total) {
      btn.textContent = 'Continuar';
      note.textContent = 'Encontraste todos los recuerdos ✦';
      note.classList.remove('hidden');
    } else {
      btn.textContent = 'Comenzar';
      note.classList.add('hidden');
    }
  }

  function hideIntro() {
    const s = $('#screen-intro');
    s.classList.add('is-leaving');
    setTimeout(function () { s.classList.add('hidden'); s.classList.remove('is-leaving'); }, 450);
  }

  function showHUD() { $('#hud').classList.remove('hidden'); }

  /* ---------- Contador de tesoros ---------- */
  function setCounter(found, total, animate) {
    $('#counter-num').textContent = found;
    $('#counter-total').textContent = total;
    if (animate) {
      const c = $('#counter');
      c.classList.remove('pop');
      void c.offsetWidth;
      c.classList.add('pop');
    }
  }

  /* ---------- Botón del diario: puntito de "nuevo" y latido ---------- */
  function markJournalNew(v) {
    const b = $('#btn-journal');
    b.classList.toggle('has-new', !!v);
    if (v) {
      b.classList.remove('pulse');
      void b.offsetWidth;
      b.classList.add('pulse');
    }
  }

  /* ---------- Ventanas (modales) ---------- */
  function openModal(root) {
    clearTimeout(root._closeTimer);
    root.classList.remove('hidden', 'is-closing');
    void root.offsetWidth; // fuerza el reflow para que la animación arranque
    root.classList.add('is-open');
  }

  function closeModal(root) {
    if (root.classList.contains('hidden')) return;
    root.classList.remove('is-open');
    root.classList.add('is-closing');
    root._closeTimer = setTimeout(function () {
      root.classList.add('hidden');
      root.classList.remove('is-closing');
    }, 260);
  }

  // Ventana cariñosa cuando se acaban los intentos.
  function showFail() {
    $('#fail-message').textContent = content.failMessage || 'Casi… ¡vuelve a intentarlo desde el principio!';
    openModal($('#modal-fail'));
  }
  function hideFail() { closeModal($('#modal-fail')); }

  /* ---------- Aviso breve ---------- */
  function toast(text, ms) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.remove('hidden');
    void t.offsetWidth;
    t.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('is-visible');
      toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 400);
    }, ms || 2600);
  }

  /* ---------- Fundido a oscuro: llama a `mid` cuando la pantalla está negra ---------- */
  function fade(mid) {
    const f = $('#fade');
    f.classList.remove('hidden');
    void f.offsetWidth;
    f.classList.add('is-on');
    setTimeout(function () {
      if (mid) mid();
      setTimeout(function () {
        f.classList.remove('is-on');
        setTimeout(function () { f.classList.add('hidden'); }, 700);
      }, 250);
    }, 700);
  }

  // Mensaje amable si algo falla al cargar (p. ej. un error de sintaxis en content.js).
  function showError(msg) {
    $('#error-message').textContent = msg;
    $('#screen-intro').classList.add('hidden');
    $('#screen-error').classList.remove('hidden');
  }

  YA.UI = {
    init: init, setIntroProgress: setIntroProgress, hideIntro: hideIntro, showHUD: showHUD,
    setCounter: setCounter, markJournalNew: markJournalNew, openModal: openModal, closeModal: closeModal,
    showFail: showFail, hideFail: hideFail, toast: toast, fade: fade, showError: showError,
    Fullscreen: Fullscreen
  };
})(window.YA = window.YA || {});

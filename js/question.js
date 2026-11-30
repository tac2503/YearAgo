/* ==========================================================================
   question.js — preguntas de opción múltiple con 3 intentos
   - Las opciones son botones grandes (cómodos en la tablet).
   - La respuesta puede ser texto plano o "sha256:<hash>" (ver tools/hash.html).
   - La comparación ignora mayúsculas, tildes, puntuación y espacios extra,
     así que no importa si `answer` y la opción difieren en esos detalles.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util, $ = U.$;
  const MAX_ATTEMPTS = 3;
  const HEART_SVG = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21s-7.6-4.7-10.1-9.4C.2 8.3 1.7 3.9 5.7 3.1 8.2 2.6 10.6 3.9 12 6c1.4-2.1 3.8-3.4 6.3-2.9 4 .8 5.5 5.2 3.8 8.5C19.6 16.3 12 21 12 21z"/></svg>';

  let content = {};
  let cur = null;   // pregunta abierta: { t, q, used, busy, handlers }
  const el = {};

  /* ---------- Comprobación de respuestas ---------- */
  function isHash(a) { return typeof a === 'string' && /^sha256:[0-9a-f]{64}$/i.test(a.trim()); }

  function answersOf(q) {
    const a = q ? q.answer : null;
    return (Array.isArray(a) ? a : [a]).filter(function (x) { return x != null && String(x).trim() !== ''; });
  }

  function optionsOf(q) { return q && Array.isArray(q.options) ? q.options : []; }

  // Devuelve una promesa: true si la opción elegida es correcta.
  function check(q, given) {
    const norm = U.normalizeText(given);
    if (!norm) return Promise.resolve(false);
    const hashes = [];
    const answers = answersOf(q);
    for (let i = 0; i < answers.length; i++) {
      const a = answers[i];
      if (isHash(a)) hashes.push(a.trim().slice(7).toLowerCase());
      else if (U.normalizeText(a) === norm) return Promise.resolve(true);
    }
    if (!hashes.length) return Promise.resolve(false);
    return U.sha256(norm).then(function (h) { return hashes.indexOf(h) >= 0; });
  }

  // Texto de la(s) opción(es) correcta(s) (solo para el modo debug).
  function revealAnswer(q) {
    const opts = optionsOf(q);
    if (!opts.length) return Promise.resolve('(la pregunta no tiene opciones)');
    return Promise.all(opts.map(function (o) {
      return check(q, o).then(function (ok) { return ok ? String(o) : null; });
    })).then(function (found) {
      const list = found.filter(Boolean);
      const hashed = answersOf(q).some(isHash);
      if (!list.length) return '(ninguna opción coincide con la respuesta)';
      return list.join(' · ') + (hashed ? ' (hash)' : '');
    });
  }

  /* ---------- Ventana de pregunta ---------- */
  function init(c) {
    content = c || {};
    el.root = $('#modal-question');
    el.card = $('.modal-card', el.root);
    el.hearts = $('#question-hearts');
    el.text = $('#question-text');
    el.options = $('#question-options');
    el.hint = $('#question-hint');
    el.feedback = $('#question-feedback');
    el.debug = $('#question-debug');
    el.later = $('#btn-later');

    el.later.addEventListener('click', onLater);
    document.addEventListener('keydown', function (e) {
      if (cur && (e.key === 'Escape' || e.key === 'Esc')) onLater();
    });
  }

  function open(t, used, handlers) {
    const q = t.data.question || {};
    cur = { t: t, q: q, used: Math.min(used || 0, MAX_ATTEMPTS - 1), busy: false, handlers: handlers };

    el.text.textContent = q.text || '¿Recuerdas…?';
    el.card.classList.remove('shake');
    el.card.scrollTop = 0;
    setFeedback('', '');
    renderHearts(MAX_ATTEMPTS - cur.used, -1);
    showHint(cur.used > 0);
    el.later.disabled = false;
    el.options.innerHTML = '';

    const opts = optionsOf(q);
    opts.forEach(function (opt, i) {
      const b = U.el('button', 'option-btn', String(opt));
      b.type = 'button';
      b.style.animationDelay = (0.1 + i * 0.06) + 's';
      b.addEventListener('click', function () { choose(b, opt); });
      el.options.appendChild(b);
    });
    if (!opts.length) setFeedback('Esta pregunta no tiene opciones en content.js', 'is-bad');

    // Modo debug: mostrar y marcar la respuesta correcta
    if (YA.DEBUG) {
      el.debug.classList.remove('hidden');
      el.debug.textContent = 'Debug · respuesta: …';
      revealAnswer(q).then(function (txt) {
        if (cur && cur.q === q) el.debug.textContent = 'Debug · respuesta: ' + txt;
      });
      Array.prototype.forEach.call(el.options.children, function (b, i) {
        check(q, opts[i]).then(function (ok) { if (ok) b.classList.add('is-debug-answer'); });
      });
    } else {
      el.debug.classList.add('hidden');
    }

    YA.UI.openModal(el.root);
  }

  function choose(btn, opt) {
    if (!cur || cur.busy || btn.disabled) return;
    cur.busy = true;
    check(cur.q, opt).then(function (ok) { resolve(ok, btn); });
  }

  function resolve(ok, btn) {
    if (!cur) return;
    const c = cur;
    if (ok) {
      btn.classList.add('is-correct');
      setControlsDisabled(true);
      setFeedback(U.pick(content.correctMessages) || '¡Correcto!', 'is-good');
      const r = btn.getBoundingClientRect();
      if (YA.FX) YA.FX.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 36 });
      sfx('correct');
      setTimeout(function () {
        if (cur !== c) return;
        close();
        c.handlers.onCorrect(c.t);
      }, 1400);
      return;
    }

    // Respuesta incorrecta
    c.used++;
    const left = MAX_ATTEMPTS - c.used;
    c.handlers.onWrong(c.t, c.used);
    sfx('wrong');
    shake(el.card);
    btn.classList.add('is-wrong');
    btn.disabled = true; // no se puede repetir la misma opción equivocada
    renderHearts(left, left);

    if (left <= 0) {
      setControlsDisabled(true);
      setFeedback('Oh, no…', 'is-bad');
      setTimeout(function () {
        if (cur !== c) return;
        close();
        c.handlers.onFail(c.t);
      }, 1200);
      return;
    }
    let msg = U.pick(content.wrongMessages) || 'No exactamente…';
    if (!/[.!?…]$/.test(msg)) msg += '.';
    setFeedback(msg + ' ' + (left === 1 ? 'Te queda 1 intento.' : 'Te quedan ' + left + ' intentos.'), 'is-bad');
    showHint(true);
    c.busy = false;
  }

  function onLater() {
    if (!cur || cur.busy) return;
    const c = cur;
    close();
    c.handlers.onLater(c.t);
  }

  function close() {
    YA.UI.closeModal(el.root);
    cur = null;
  }

  /* ---------- Ayudantes visuales ---------- */
  function renderHearts(remaining, breaking) {
    let html = '';
    for (let i = 0; i < MAX_ATTEMPTS; i++) {
      const cls = 'heart' + (i >= remaining ? ' is-lost' : '') + (i === breaking ? ' is-breaking' : '');
      html += '<span class="' + cls + '">' + HEART_SVG + '</span>';
    }
    el.hearts.innerHTML = html;
    el.hearts.setAttribute('aria-label', remaining === 1 ? 'Te queda 1 intento' : 'Te quedan ' + remaining + ' intentos');
  }

  function showHint(show) {
    const hint = cur && cur.q.hint;
    if (show && hint) {
      el.hint.textContent = 'Pista: ' + hint;
      el.hint.classList.remove('hidden');
    } else {
      el.hint.classList.add('hidden');
    }
  }

  function setFeedback(text, cls) {
    el.feedback.textContent = text;
    el.feedback.className = 'question-feedback' + (cls ? ' ' + cls : '');
  }

  function setControlsDisabled(v) {
    Array.prototype.forEach.call(el.options.children, function (b) { b.disabled = v || b.classList.contains('is-wrong'); });
    el.later.disabled = v;
  }

  function shake(node) {
    node.classList.remove('shake');
    void node.offsetWidth; // reinicia la animación
    node.classList.add('shake');
  }

  function sfx(name) { if (YA.Audio && YA.Audio.play) YA.Audio.play(name); }

  YA.Question = {
    MAX_ATTEMPTS: MAX_ATTEMPTS,
    init: init, open: open, check: check, isHash: isHash, revealAnswer: revealAnswer,
    isOpen: function () { return !!cur; }
  };
})(window.YA = window.YA || {});

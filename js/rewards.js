/* ==========================================================================
   rewards.js — tipos de recompensa y la ventana que las muestra
   --------------------------------------------------------------------------
   Para AGREGAR UN TIPO NUEVO (por ejemplo "video"), basta con registrarlo:

     YA.Rewards.register('video', {
       label: 'Video',
       icon: '<svg viewBox="0 0 24 24">…</svg>',
       render: function (reward) { return elementoHTML; },   // contenido
       preview: function (reward) { return 'texto corto'; },  // para el Diario
       cleanup: function (elemento) { … }                     // opcional, al cerrar
     });

   y usar  reward: { type: "video", … }  en content.js.
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util, $ = U.$;

  /* ---------- Iconos (SVG propios) ---------- */
  const ICONS = {
    letter: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg>',
    thought: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 16a4 4 0 0 1-.6-7.95A5 5 0 0 1 16 6.5a4 4 0 1 1 1 7.9V16H7z"/><circle cx="7" cy="19.5" r="1.3"/><circle cx="4.2" cy="21.6" r=".7"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3.5 17 5-5 4 4 2.5-2.5 5.5 5"/><path d="M16 7.2l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z"/></svg>',
    audio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/></svg>'
  };
  const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>';

  /* ---------- Ayudantes ---------- */
  function snippet(text, n) {
    const s = String(text || '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
    n = n || 80;
    return s.length > n ? s.slice(0, n - 1).trim() + '…' : s;
  }
  // Separa en párrafos por líneas en blanco (los saltos simples se respetan con CSS).
  function paragraphs(text) {
    return String(text || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
  }
  function duck(on) { if (YA.Audio && YA.Audio.duck) YA.Audio.duck(on); }

  /* ======================================================================
     REGISTRO DE TIPOS
     ====================================================================== */
  const TYPES = {};
  function register(type, def) { TYPES[type] = def; }

  // Carta escrita a mano
  register('letter', {
    label: 'Carta',
    icon: ICONS.letter,
    render: function (r) {
      const paper = U.el('article', 'reward-letter');
      paper.appendChild(U.el('span', 'letter-seal', '♥'));
      if (r.title) paper.appendChild(U.el('h3', 'letter-title', r.title));
      paragraphs(r.body).forEach(function (p) { paper.appendChild(U.el('p', null, p)); });
      if (r.signature) paper.appendChild(U.el('p', 'letter-signature', r.signature));
      return paper;
    },
    preview: function (r) { return snippet(r.body); }
  });

  // Pensamiento en una nube
  register('thought', {
    label: 'Pensamiento',
    icon: ICONS.thought,
    render: function (r) {
      const wrap = U.el('div', 'reward-thought');
      const cloud = U.el('div', 'thought-cloud');
      cloud.appendChild(U.el('p', 'thought-text', r.text || ''));
      wrap.appendChild(cloud);
      ['d1', 'd2', 'd3'].forEach(function (d) { wrap.appendChild(U.el('span', 'thought-dot ' + d)); });
      if (r.caption) wrap.appendChild(U.el('p', 'reward-caption', r.caption));
      return wrap;
    },
    preview: function (r) { return snippet(r.text); }
  });

  // Imagen con pie de foto
  register('image', {
    label: 'Imagen',
    icon: ICONS.image,
    render: function (r) {
      const fig = U.el('figure', 'reward-image');
      const frame = U.el('div', 'photo-frame');
      const img = new Image();
      img.alt = r.alt || r.caption || '';
      img.decoding = 'async';
      // Los SVG sin width/height no tienen tamaño propio y se verían en 0×0:
      // se les da un tamaño explícito que respete su proporción.
      const isVector = /\.svg(\?|#|$)/i.test(r.src || '');
      if (isVector) img.classList.add('is-vector');
      img.onload = function () {
        if (!isVector && img.naturalWidth) return;
        img.classList.add('is-vector');
        const nw = img.naturalWidth, nh = img.naturalHeight;
        if (!nw || !nh) return; // sin proporción conocida: queda el tamaño por CSS
        const ratio = nw / nh;
        const maxW = Math.min(440, window.innerWidth * 0.72);
        const maxH = Math.min(window.innerHeight * 0.56, 520);
        const w = Math.min(maxW, maxH * ratio);
        img.style.width = Math.round(w) + 'px';
        img.style.height = Math.round(w / ratio) + 'px';
      };
      img.onerror = function () {
        frame.classList.add('is-missing');
        frame.textContent = 'No se encontró la imagen:\n' + r.src;
      };
      img.src = r.src || '';
      frame.appendChild(img);
      fig.appendChild(frame);
      if (r.caption) fig.appendChild(U.el('figcaption', null, r.caption));
      return fig;
    },
    preview: function (r) { return snippet(r.caption || r.alt); }
  });

  // Canción o nota de voz con su reproductor
  register('audio', {
    label: 'Audio',
    icon: ICONS.audio,
    render: function (r) {
      const box = U.el('div', 'reward-audio');
      const disc = U.el('div', 'vinyl');
      disc.appendChild(U.el('span', 'vinyl-label', '♥'));
      box.appendChild(disc);
      if (r.title) box.appendChild(U.el('p', 'audio-title', r.title));
      if (r.caption) box.appendChild(U.el('p', 'reward-caption', r.caption));

      const controls = U.el('div', 'audio-controls');
      const play = U.el('button', 'audio-play');
      play.type = 'button';
      play.innerHTML = PLAY_SVG;
      play.setAttribute('aria-label', 'Reproducir');
      const seek = document.createElement('input');
      seek.type = 'range'; seek.min = '0'; seek.max = '1000'; seek.value = '0';
      seek.className = 'audio-seek';
      seek.setAttribute('aria-label', 'Posición');
      const time = U.el('span', 'audio-time', '0:00 / 0:00');
      controls.appendChild(play); controls.appendChild(seek); controls.appendChild(time);
      box.appendChild(controls);
      const err = U.el('p', 'audio-error hidden', 'No se pudo cargar el audio: ' + r.src);
      box.appendChild(err);

      const audio = new Audio();
      audio.preload = 'metadata';
      audio.src = r.src || '';
      let seeking = false;
      const fmt = function (s) {
        return isFinite(s) && s >= 0 ? Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2) : '0:00';
      };
      const paint = function (v) { seek.style.setProperty('--p', (v / 10) + '%'); };
      const sync = function () {
        const d = audio.duration;
        time.textContent = fmt(audio.currentTime) + ' / ' + fmt(d);
        if (!seeking && isFinite(d) && d > 0) { seek.value = String(Math.round(audio.currentTime / d * 1000)); paint(seek.value); }
      };
      audio.addEventListener('timeupdate', sync);
      audio.addEventListener('loadedmetadata', sync);
      let playing = false;
      const setPlaying = function (v) {
        if (v === playing) return;
        playing = v;
        box.classList.toggle('is-playing', v);
        play.innerHTML = v ? PAUSE_SVG : PLAY_SVG;
        play.setAttribute('aria-label', v ? 'Pausar' : 'Reproducir');
        duck(v); // baja la música de fondo mientras suena
      };
      audio.addEventListener('play', function () { setPlaying(true); });
      audio.addEventListener('pause', function () { setPlaying(false); });
      audio.addEventListener('ended', function () { setPlaying(false); });
      audio.addEventListener('error', function () {
        if (!audio.getAttribute('src')) return; // se vació al cerrar
        err.classList.remove('hidden'); play.disabled = true;
      });
      play.addEventListener('click', function () {
        if (audio.paused) {
          const p = audio.play();
          if (p && p.catch) p.catch(function () { /* el navegador bloqueó la reproducción */ });
        } else {
          audio.pause();
        }
      });
      seek.addEventListener('input', function () {
        seeking = true;
        paint(seek.value);
        const d = audio.duration;
        if (isFinite(d)) time.textContent = fmt(seek.value / 1000 * d) + ' / ' + fmt(d);
      });
      seek.addEventListener('change', function () {
        const d = audio.duration;
        if (isFinite(d)) audio.currentTime = seek.value / 1000 * d;
        seeking = false;
      });
      paint(0);
      box._cleanup = function () {
        audio.pause();
        // load() descarta el evento "pause" pendiente, así que se actualiza a mano
        setPlaying(false);
        audio.removeAttribute('src');
        audio.load();
      };
      return box;
    },
    preview: function (r) { return snippet(r.caption || r.title); },
    cleanup: function (node) { if (node._cleanup) node._cleanup(); }
  });

  // Respaldo para tipos desconocidos: muestra el texto que encuentre.
  const FALLBACK = {
    label: 'Recuerdo',
    icon: ICONS.star,
    render: function (r) {
      const wrap = U.el('div', 'reward-thought');
      const cloud = U.el('div', 'thought-cloud');
      cloud.appendChild(U.el('p', 'thought-text', r.text || r.body || r.caption || r.title || '♥'));
      wrap.appendChild(cloud);
      return wrap;
    },
    preview: function (r) { return snippet(r.text || r.body || r.caption || r.title); }
  };

  function typeOf(reward) {
    const t = reward && reward.type;
    if (TYPES[t]) return TYPES[t];
    if (t) console.warn('[YA] Tipo de recompensa desconocido: "' + t + '". Regístralo en js/rewards.js.');
    return FALLBACK;
  }

  /* ======================================================================
     VENTANA DE RECOMPENSA
     ====================================================================== */
  const el = {};
  let current = null; // { t, def, node, opts }

  function init() {
    el.root = $('#modal-reward');
    el.card = $('.modal-card', el.root);
    el.kicker = $('#reward-kicker');
    el.title = $('#reward-title');
    el.body = $('#reward-body');
    el.btn = $('#btn-reward-close');
    el.btn.addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (current && (e.key === 'Escape' || e.key === 'Esc')) close();
    });
  }

  /**
   * Muestra la recompensa de un tesoro.
   * opts = { isNew: true si se acaba de desbloquear, onClose: fn }
   */
  function show(t, opts) {
    opts = opts || {};
    const reward = t.data.reward || {};
    const def = typeOf(reward);
    el.kicker.textContent = opts.isNew ? '✦ Recuerdo desbloqueado' : '✦ Diario de recuerdos';
    el.title.textContent = t.title;
    el.body.innerHTML = '';
    const node = def.render(reward);
    el.body.appendChild(node);
    el.btn.textContent = opts.isNew ? 'Guardar en mi diario' : 'Volver al diario';
    el.root.classList.toggle('is-new', !!opts.isNew);
    current = { t: t, def: def, node: node, opts: opts };
    YA.UI.openModal(el.root);
    el.card.scrollTop = 0;
    if (opts.isNew) {
      setTimeout(function () {
        const r = el.card.getBoundingClientRect();
        if (YA.FX) YA.FX.burst(r.left + r.width / 2, r.top + 70, { count: 50, speed: 360, hearts: 0.35 });
      }, 250);
      if (YA.Audio && YA.Audio.play) YA.Audio.play('reward');
    }
  }

  function close() {
    if (!current) return;
    const c = current;
    current = null;
    if (c.def.cleanup) c.def.cleanup(c.node);
    YA.UI.closeModal(el.root);
    if (c.opts.onClose) c.opts.onClose(c.t);
  }

  YA.Rewards = {
    register: register, typeOf: typeOf, ICONS: ICONS,
    init: init, show: show, close: close,
    isOpen: function () { return !!current; }
  };
})(window.YA = window.YA || {});

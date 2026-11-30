/* ==========================================================================
   audio.js — música y efectos generados con Web Audio (sin archivos)
   - Música: una cajita de música suave que se genera nota a nota.
     Si en content.js pones `music: "assets/audio/…"`, suena ese archivo.
   - Efectos: acierto, fallo, recompensa, puente, final…
   - El audio solo puede arrancar después de un toque (regla de iOS/Chrome):
     por eso se "desbloquea" al tocar "Comenzar" o al primer toque.
   ========================================================================== */
(function (YA) {
  'use strict';
  const storage = YA.util.storage;
  const MUTE_KEY = 'nuestro-primer-anio:silencio';
  const MUSIC_VOL = 0.3, DUCK_VOL = 0.05;
  const STEP = 0.36; // duración de una corchea de la música (s)

  let ctx = null, master = null, musicGain = null, sfxGain = null;
  let musicEl = null, customMusic = null;
  let started = false, muted = !!storage.get(MUTE_KEY, false), ducked = false;
  let timer = null, nextTime = 0, step = 0;
  let seed = 7;
  function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

  function init(content) {
    customMusic = content && content.music ? content.music : null;
    // Desbloqueo con el primer toque o tecla, por si no se usó el botón "Comenzar"
    const once = function () {
      unlock();
      ['click', 'touchend', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, once, true); });
    };
    ['click', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, once, true); });
    document.addEventListener('visibilitychange', function () {
      if (!started) return;
      if (document.hidden) {
        if (ctx && ctx.suspend) ctx.suspend();
        if (musicEl) musicEl.pause();
      } else {
        if (ctx && ctx.resume) ctx.resume();
        if (musicEl && !muted) safePlay(musicEl);
      }
    });
  }

  function safePlay(el) {
    try { const p = el.play(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* nada */ }
  }

  // Reverberación sencilla: ruido que se apaga poco a poco.
  function makeImpulse(seconds, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // Debe llamarse dentro de un toque.
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* no soportado */ }
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        try {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = muted ? 0 : 1;
          master.connect(ctx.destination);
          const reverb = ctx.createConvolver();
          reverb.buffer = makeImpulse(2.8, 2.4);
          const wet = ctx.createGain();
          wet.gain.value = 0.32;
          reverb.connect(wet); wet.connect(master);
          musicGain = ctx.createGain(); musicGain.gain.value = MUSIC_VOL;
          musicGain.connect(master); musicGain.connect(reverb);
          sfxGain = ctx.createGain(); sfxGain.gain.value = 0.55;
          sfxGain.connect(master); sfxGain.connect(reverb);
          // Buffer silencioso: desbloquea el audio en iOS
          const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
          s.buffer = b; s.connect(ctx.destination); s.start(0);
        } catch (e) { ctx = null; }
      }
    }
    if (ctx && ctx.state === 'suspended' && ctx.resume) {
      const p = ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
    startMusic();
  }

  /* ---------- Instrumento: cajita de música ---------- */
  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function tone(freq, t, vol, decay, dest, type) {
    if (!ctx) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    g.connect(dest);
    const o1 = ctx.createOscillator();
    o1.type = type || 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o1.connect(g);
    // Parcial agudo que se apaga rápido: le da el brillo de "cajita"
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(vol * 0.3, t + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + decay * 0.35);
    g2.connect(dest);
    const o2 = ctx.createOscillator();
    o2.frequency.setValueAtTime(freq * 3.01, t);
    o2.connect(g2);
    o1.start(t); o2.start(t);
    o1.stop(t + decay + 0.05); o2.stop(t + decay + 0.05);
  }

  /* ---------- Música generada ---------- */
  // Acordes (notas MIDI): [bajo, notas del acorde…]
  const CHORDS = {
    C: [48, 60, 64, 67, 72], Am: [45, 57, 60, 64, 69], F: [41, 53, 57, 60, 65],
    G: [43, 55, 59, 62, 67], Em: [40, 55, 59, 64, 67], Dm: [38, 53, 57, 62, 65]
  };
  const PROG = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G', 'C', 'G'];
  // Patrones de arpegio (índice de nota del acorde por corchea; null = silencio)
  const PATTERNS = [
    [0, 1, 2, 3, 2, 1, null, 2],
    [0, 2, 1, 3, null, 2, 1, null],
    [3, 2, 1, 0, 1, null, 2, 3],
    [0, null, 2, 1, 3, null, 1, 2]
  ];

  function startMusic() {
    if (started) return;
    if (customMusic) {
      started = true;
      musicEl = new Audio(customMusic);
      musicEl.loop = true;
      musicEl.volume = ducked ? 0.15 : 0.6;
      musicEl.muted = muted;
      musicEl.addEventListener('error', function () { console.warn('[YA] No se pudo cargar la música:', customMusic); });
      safePlay(musicEl);
      return;
    }
    if (!ctx) return;
    started = true;
    nextTime = ctx.currentTime + 0.3;
    step = 0;
    timer = setInterval(schedule, 100);
  }

  function schedule() {
    if (!ctx || ctx.state !== 'running') return;
    // Si la pestaña estuvo dormida, no recuperar notas atrasadas (sonarían todas juntas)
    if (nextTime < ctx.currentTime - 0.1) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.5) {
      playStep(step, nextTime);
      nextTime += STEP;
      step++;
    }
  }

  function playStep(s, t) {
    const bar = Math.floor(s / 8), beat = s % 8;
    const ch = CHORDS[PROG[bar % PROG.length]];
    const pat = PATTERNS[Math.floor(bar / 4) % PATTERNS.length];
    if (beat === 0) {
      tone(midi(ch[0]), t, 0.2, 2.6, musicGain);
      tone(midi(ch[0] + 12), t, 0.08, 2.0, musicGain);
    }
    const idx = pat[beat];
    if (idx != null) tone(midi(ch[1 + idx] + 12), t, 0.13 + rand() * 0.04, 1.5, musicGain);
    // De vez en cuando, una notita brillante extra
    if (beat === 5 && rand() < 0.35) tone(midi(ch[1 + Math.floor(rand() * 4)] + 24), t + STEP * 0.5, 0.05, 1.2, musicGain);
  }

  /* ---------- Efectos de sonido ---------- */
  function seq(notes, gap, vol, decay, type) {
    if (!ctx || !started) return;
    const t0 = ctx.currentTime + 0.01;
    notes.forEach(function (n, i) { if (n != null) tone(midi(n), t0 + i * gap, vol, decay, sfxGain, type); });
  }

  const SFX = {
    correct: function () { seq([72, 76, 79, 84], 0.075, 0.28, 0.9); },
    wrong: function () { seq([57, 53], 0.13, 0.22, 0.5, 'triangle'); },
    fail: function () { seq([67, 64, 60, 55], 0.22, 0.2, 1.1, 'triangle'); },
    reward: function () { seq([72, 74, 76, 79, 81, 84, 88, 91], 0.055, 0.17, 1.2); },
    unlock: function () {
      seq([60, 64, 67, 71, 72, 76, 79, 83, 84, 88, 91, 96], 0.12, 0.16, 1.6);
      seq([48, null, null, null, 55, null, null, null, 60], 0.18, 0.18, 2.4);
    },
    heart: function () { seq([79, 84], 0.09, 0.15, 0.8); },
    final: function () {
      seq([60, 64, 67, 72, 76, 79, 84, 88], 0.09, 0.2, 2.2);
      seq([48, null, null, null, 53, null, null, null, 55, null, null, null, 60], 0.11, 0.2, 2.6);
    },
    firework: function () { seq([84 + Math.floor(Math.random() * 8)], 0, 0.06, 0.6); }
  };

  function play(name) { if (SFX[name]) SFX[name](); }

  /* ---------- Volumen ---------- */
  function setMuted(v) {
    muted = !!v;
    storage.set(MUTE_KEY, muted);
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    if (musicEl) {
      musicEl.muted = muted;
      if (!muted && started) safePlay(musicEl);
    }
  }

  // Baja la música mientras suena otro audio (p. ej. la canción de una recompensa).
  function duck(on) {
    ducked = !!on;
    if (musicGain && ctx) musicGain.gain.setTargetAtTime(ducked ? DUCK_VOL : MUSIC_VOL, ctx.currentTime, 0.15);
    if (musicEl) musicEl.volume = ducked ? 0.1 : 0.6;
  }

  YA.Audio = {
    init: init, unlock: unlock, play: play, duck: duck,
    setMuted: setMuted, isMuted: function () { return muted; }, toggleMute: function () { setMuted(!muted); return muted; }
  };
})(window.YA = window.YA || {});

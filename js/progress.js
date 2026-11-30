/* ==========================================================================
   progress.js — progreso guardado en localStorage
   Guarda: tesoros encontrados, intentos fallidos por pregunta y la posición
   del personaje. Si localStorage no está disponible el juego sigue
   funcionando (solo que no recuerda nada al cerrar).
   ========================================================================== */
(function (YA) {
  'use strict';
  const storage = YA.util.storage;
  const KEY = 'nuestro-primer-anio:progreso:v1';

  const S = { found: [], attempts: {}, player: null, finaleSeen: false };
  let valid = [];

  // Carga el progreso guardado y descarta lo que ya no existe en content.js
  // (por ejemplo, si cambiaste o borraste el id de un tesoro).
  function load(validIds) {
    valid = validIds.slice();
    S.found = []; S.attempts = {}; S.player = null; S.finaleSeen = false;
    const raw = storage.get(KEY, null);
    if (!raw || typeof raw !== 'object') return S;
    S.finaleSeen = raw.finaleSeen === true;
    if (Array.isArray(raw.found)) {
      raw.found.forEach(function (id) {
        if (valid.indexOf(id) >= 0 && S.found.indexOf(id) < 0) S.found.push(id);
      });
    }
    if (raw.attempts && typeof raw.attempts === 'object') {
      Object.keys(raw.attempts).forEach(function (id) {
        const n = Math.floor(+raw.attempts[id]);
        if (valid.indexOf(id) >= 0 && S.found.indexOf(id) < 0 && n > 0) S.attempts[id] = n;
      });
    }
    const p = raw.player;
    if (p && isFinite(p.x) && isFinite(p.y)) S.player = { x: +p.x, y: +p.y, dir: p.dir || 'down' };
    return S;
  }

  function save() { storage.set(KEY, S); }

  function isFound(id) { return S.found.indexOf(id) >= 0; }
  function foundCount() { return S.found.length; }
  function foundIds() { return S.found.slice(); }

  function markFound(id) {
    if (!isFound(id)) S.found.push(id);
    delete S.attempts[id];
    save();
  }

  function attemptsUsed(id) { return S.attempts[id] || 0; }

  // Suma un fallo y devuelve cuántos lleva en esa pregunta.
  function addFailure(id) {
    S.attempts[id] = attemptsUsed(id) + 1;
    save();
    return S.attempts[id];
  }

  function setPlayer(x, y, dir, persist) {
    S.player = { x: Math.round(x), y: Math.round(y), dir: dir };
    if (persist) save();
  }
  function getPlayer() { return S.player; }

  function hasProgress() { return S.found.length > 0 || Object.keys(S.attempts).length > 0; }

  function setFinaleSeen(v) { S.finaleSeen = !!v; save(); }
  function finaleSeen() { return S.finaleSeen; }

  // Reinicio total: borra lo guardado.
  function reset() {
    S.found = []; S.attempts = {}; S.player = null; S.finaleSeen = false;
    storage.remove(KEY);
  }

  YA.Progress = {
    load: load, save: save, reset: reset,
    isFound: isFound, foundCount: foundCount, foundIds: foundIds, markFound: markFound,
    attemptsUsed: attemptsUsed, addFailure: addFailure,
    setPlayer: setPlayer, getPlayer: getPlayer, hasProgress: hasProgress,
    setFinaleSeen: setFinaleSeen, finaleSeen: finaleSeen
  };
})(window.YA = window.YA || {});

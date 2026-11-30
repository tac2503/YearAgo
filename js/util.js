/* ==========================================================================
   util.js — utilidades compartidas
   Todos los módulos cuelgan del objeto global `YA` ("Year Ago") para no
   ensuciar el espacio global. Se usan scripts clásicos (no módulos ES) para
   que el juego funcione también abriendo index.html con doble clic (file://).
   ========================================================================== */
(function (YA) {
  'use strict';

  /* ---------- Parámetros de la URL ---------- */
  let params;
  try { params = new URLSearchParams(window.location.search); } catch (e) { params = null; }
  YA.DEBUG = !!(params && params.get('debug') === '1');
  // En modo debug, &start=1 salta la pantalla de inicio (útil para probar rápido).
  YA.AUTOSTART = YA.DEBUG && !!(params && params.get('start') === '1');

  /* ---------- Matemática ---------- */
  function clamp(v, min, max) { return v < min ? min : v > max ? max : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // Suavizado independiente de los fps: acerca `a` hacia `b` con velocidad `rate`.
  function damp(a, b, rate, dt) { return lerp(a, b, 1 - Math.exp(-rate * dt)); }

  /* ---------- Aleatoriedad determinista (para que el arte no cambie entre recargas) ---------- */
  function mulberry32(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Hash simple de dos enteros → semilla.
  function hash2(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  /* ---------- localStorage seguro ---------- */
  // Si el navegador bloquea localStorage (modo privado, permisos...), el juego
  // sigue funcionando: simplemente no se guarda el progreso.
  const storage = {
    get: function (key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
    },
    remove: function (key) {
      try { window.localStorage.removeItem(key); } catch (e) { /* sin acceso: no pasa nada */ }
    }
  };

  /* ---------- Normalización de respuestas escritas ---------- */
  // Ignora mayúsculas, tildes, signos de puntuación y espacios repetidos.
  // Se aplica igual a la respuesta escrita y a la correcta (y antes de hashear).
  function normalizeText(s) {
    let t = String(s == null ? '' : s);
    if (t.normalize) t = t.normalize('NFD');
    return t
      .replace(/[̀-ͯ]/g, '')           // tildes y diéresis
      .toLowerCase()
      .replace(/[¿?¡!.,;:"'`´()\[\]{}\-_]/g, ' ') // puntuación común
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------- SHA-256 ---------- */
  // crypto.subtle solo existe en contextos seguros (https, localhost, file:// en
  // algunos navegadores). Si no está disponible (p. ej. al probar desde la
  // tablet por http://192.168.x.x) se usa esta implementación en JS puro.
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  function ror(x, n) { return (x >>> n) | (x << (32 - n)); }
  function utf8(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str);
    const s = unescape(encodeURIComponent(str)); // respaldo para navegadores muy viejos
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function sha256Fallback(str) {
    const bytes = utf8(str);
    const len = bytes.length;
    const total = Math.ceil((len + 9) / 64) * 64;
    const m = new Uint8Array(total);
    m.set(bytes);
    m[len] = 0x80;
    const dv = new DataView(m.buffer);
    dv.setUint32(total - 8, Math.floor(len / 0x20000000));
    dv.setUint32(total - 4, (len << 3) >>> 0);
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = ror(x, 7) ^ ror(x, 18) ^ (x >>> 3);
        const s1 = ror(y, 17) ^ ror(y, 19) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map(function (v) { return ('00000000' + v.toString(16)).slice(-8); }).join('');
  }
  // Devuelve una promesa con el hash hexadecimal.
  function sha256(str) {
    try {
      if (window.crypto && window.crypto.subtle && window.isSecureContext !== false) {
        return window.crypto.subtle.digest('SHA-256', utf8(str)).then(function (buf) {
          return Array.prototype.map.call(new Uint8Array(buf), function (b) {
            return ('0' + b.toString(16)).slice(-2);
          }).join('');
        }).catch(function () { return sha256Fallback(str); });
      }
    } catch (e) { /* cae al respaldo */ }
    return Promise.resolve(sha256Fallback(str));
  }

  /* ---------- DOM ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, className, text) {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text != null) n.textContent = text;
    return n;
  }
  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function pick(list) { return list && list.length ? list[Math.floor(Math.random() * list.length)] : ''; }

  YA.util = {
    clamp: clamp, lerp: lerp, damp: damp,
    mulberry32: mulberry32, hash2: hash2,
    storage: storage,
    normalizeText: normalizeText,
    sha256: sha256, sha256Fallback: sha256Fallback,
    $: $, el: el, makeCanvas: makeCanvas, pick: pick
  };
})(window.YA = window.YA || {});

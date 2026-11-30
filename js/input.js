/* ==========================================================================
   input.js — controles
   - Joystick virtual flotante: aparece donde se toca la pantalla y es
     analógico (8 direcciones y todo lo intermedio). Funciona también con el
     ratón (arrastrando) para probarlo en el PC.
   - Teclado: flechas o WASD.
   ========================================================================== */
(function (YA) {
  'use strict';

  const RADIUS = 58;   // radio de la base del joystick (px CSS)
  const KNOB = 26;     // radio de la perilla
  const DEAD = 0.14;   // zona muerta (0..1) para evitar movimientos involuntarios

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };

  const keys = { up: false, down: false, left: false, right: false };
  const joy = { active: false, id: null, bx: 0, by: 0, kx: 0, ky: 0, x: 0, y: 0 };
  let target = null;
  let enabled = false;
  let touchDevice = false;
  const vec = { x: 0, y: 0 };

  function init(element) {
    target = element;
    touchDevice = ('ontouchstart' in window) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    target.addEventListener('pointerdown', onDown);
    target.addEventListener('pointermove', onMove);
    target.addEventListener('pointerup', onUp);
    target.addEventListener('pointercancel', onUp);
    target.addEventListener('lostpointercapture', onUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', reset);
  }

  function localPos(e) {
    const r = target.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (!enabled || joy.active) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType !== 'mouse') touchDevice = true;
    e.preventDefault();
    const p = localPos(e);
    joy.active = true;
    joy.id = e.pointerId;
    joy.bx = joy.kx = p.x;
    joy.by = joy.ky = p.y;
    joy.x = joy.y = 0;
    try { target.setPointerCapture(e.pointerId); } catch (err) { /* algunos navegadores no lo permiten */ }
  }

  function onMove(e) {
    if (!joy.active || e.pointerId !== joy.id) return;
    e.preventDefault();
    const p = localPos(e);
    let dx = p.x - joy.bx, dy = p.y - joy.by;
    const d = Math.hypot(dx, dy);
    // Si el dedo se aleja más que el radio, la base lo sigue (joystick dinámico).
    if (d > RADIUS) {
      const k = (d - RADIUS) / d;
      joy.bx += dx * k; joy.by += dy * k;
      dx = p.x - joy.bx; dy = p.y - joy.by;
    }
    joy.kx = p.x; joy.ky = p.y;
    const nx = dx / RADIUS, ny = dy / RADIUS;
    const mag = Math.min(1, Math.hypot(nx, ny));
    if (mag < DEAD) { joy.x = joy.y = 0; return; }
    const s = ((mag - DEAD) / (1 - DEAD)) / mag;
    joy.x = nx * s; joy.y = ny * s;
  }

  function onUp(e) {
    if (!joy.active || e.pointerId !== joy.id) return;
    joy.active = false; joy.id = null; joy.x = joy.y = 0;
  }

  function onKey(e) {
    const k = KEYMAP[e.code] || KEYMAP[e.key];
    if (!k) return;
    // Evita que las flechas hagan scroll, salvo si se está escribiendo en un campo.
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    keys[k] = e.type === 'keydown';
  }

  function reset() {
    keys.up = keys.down = keys.left = keys.right = false;
    joy.active = false; joy.id = null; joy.x = joy.y = 0;
  }

  // Vector de movimiento con magnitud entre 0 y 1.
  function getVector() {
    if (!enabled) { vec.x = vec.y = 0; return vec; }
    if (joy.active) { vec.x = joy.x; vec.y = joy.y; return vec; }
    let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    vec.x = x; vec.y = y;
    return vec;
  }

  function setEnabled(v) {
    enabled = !!v;
    if (!enabled) reset();
  }

  // Dibuja el joystick en coordenadas CSS (el contexto ya viene escalado por dpr).
  function draw(ctx, cssW, cssH) {
    if (!enabled) return;
    let bx, by, kx, ky, alpha;
    if (joy.active) {
      bx = joy.bx; by = joy.by;
      const dx = joy.kx - bx, dy = joy.ky - by, d = Math.hypot(dx, dy);
      const lim = d > RADIUS ? RADIUS / d : 1;
      kx = bx + dx * lim; ky = by + dy * lim;
      alpha = 1;
    } else if (touchDevice) {
      // En reposo: pista tenue en la esquina inferior izquierda.
      bx = kx = 30 + RADIUS;
      by = ky = cssH - 30 - RADIUS;
      alpha = 0.35;
    } else {
      return;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    // Base
    ctx.beginPath();
    ctx.arc(bx, by, RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 16, 60, 0.35)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(246, 210, 122, 0.55)';
    ctx.stroke();
    // Perilla
    ctx.beginPath();
    ctx.arc(kx, ky, KNOB, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(246, 210, 122, 0.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(kx - 7, ky - 8, KNOB * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 248, 225, 0.7)';
    ctx.fill();
    ctx.restore();
  }

  YA.Input = { init: init, getVector: getVector, setEnabled: setEnabled, reset: reset, draw: draw };
})(window.YA = window.YA || {});

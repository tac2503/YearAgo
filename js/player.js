/* ==========================================================================
   player.js — el personaje: movimiento suave basado en delta time,
   dirección, animación de caminata y dibujo.
   ========================================================================== */
(function (YA) {
  'use strict';

  const SPEED = 108;  // px lógicos por segundo (~3,4 casillas/s)
  const ACCEL = 14;   // qué tan rápido alcanza la velocidad objetivo
  const ANIM_FPS = 8; // cuadros de caminata por segundo a velocidad máxima

  const P = {
    x: 0, y: 0,          // posición de los pies
    vx: 0, vy: 0,
    hw: 7, hh: 7,        // caja de colisión en los pies (medio ancho, alto)
    dir: 'down',
    anim: 0,
    moving: false
  };

  function place(x, y, dir) {
    P.x = x; P.y = y; P.vx = 0; P.vy = 0; P.anim = 0; P.moving = false;
    P.dir = dir || 'down';
  }

  // Detiene al personaje (al abrir una ventana, por ejemplo).
  function stop() {
    P.vx = 0; P.vy = 0; P.anim = 0; P.moving = false;
  }

  function update(dt, input) {
    const k = 1 - Math.exp(-ACCEL * dt);
    P.vx += (input.x * SPEED - P.vx) * k;
    P.vy += (input.y * SPEED - P.vy) * k;
    if (!input.x && Math.abs(P.vx) < 2) P.vx = 0;
    if (!input.y && Math.abs(P.vy) < 2) P.vy = 0;

    YA.World.move(P, P.vx * dt, P.vy * dt);

    const speed = Math.hypot(P.vx, P.vy);
    P.moving = speed > 10;

    // Dirección según el control (con un poco de "histéresis" en diagonal
    // para que el sprite no parpadee entre dos direcciones).
    const ax = Math.abs(input.x), ay = Math.abs(input.y);
    if (ax > 0.15 || ay > 0.15) {
      const horizontal = P.dir === 'left' || P.dir === 'right';
      if (horizontal ? ay > ax * 1.3 : ax > ay * 1.3) {
        P.dir = ax > ay ? (input.x > 0 ? 'right' : 'left') : (input.y > 0 ? 'down' : 'up');
      } else if (horizontal) {
        P.dir = input.x > 0 ? 'right' : input.x < 0 ? 'left' : P.dir;
      } else {
        P.dir = input.y > 0 ? 'down' : input.y < 0 ? 'up' : P.dir;
      }
    }

    if (P.moving) P.anim += dt * ANIM_FPS * Math.min(1.2, speed / SPEED);
    else P.anim = 0;
  }

  // Dibuja en coordenadas del mundo (el contexto ya tiene la cámara aplicada).
  function draw(ctx) {
    const x = Math.round(P.x), y = Math.round(P.y);
    // Sombra
    YA.Art.ellipse(ctx, x, y, 8, 3, 'rgba(5, 4, 20, 0.4)');
    const f = YA.Art.playerFrame(P.dir, P.anim, P.moving);
    ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, Math.round(x - f.dw / 2), Math.round(y - f.dh + 1), f.dw, f.dh);
  }

  P.place = place;
  P.stop = stop;
  P.update = update;
  P.draw = draw;
  P.SPEED = SPEED;
  YA.Player = P;
})(window.YA = window.YA || {});

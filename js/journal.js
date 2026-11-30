/* ==========================================================================
   journal.js — Diario de recuerdos
   Muestra todos los tesoros: los encontrados se pueden volver a abrir y los
   que faltan aparecen como "por descubrir".
   ========================================================================== */
(function (YA) {
  'use strict';
  const U = YA.util, $ = U.$;
  const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>';

  const el = {};
  let handlers = null;
  let open_ = false;

  function init() {
    el.root = $('#modal-journal');
    el.card = $('.modal-card', el.root);
    el.count = $('#journal-count');
    el.list = $('#journal-list');
    $('#btn-journal-close').addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (open_ && (e.key === 'Escape' || e.key === 'Esc')) close();
    });
  }

  /**
   * Abre el diario.
   * h = { onOpenEntry(t), onClose(), extras: [{ title, preview, icon, onClick }] }
   */
  function open(list, h) {
    handlers = h || {};
    render(list);
    open_ = true;
    YA.UI.openModal(el.root);
  }

  function render(list) {
    const found = list.filter(function (t) { return t.found; }).length;
    el.count.textContent = list.length === 0 ? 'No hay recuerdos en content.js'
      : found === 0 ? 'Todavía no encontraste ningún recuerdo… ¡sal a buscarlos!'
        : found === list.length ? '¡Encontraste todos los recuerdos! ✦'
          : found + ' de ' + list.length + ' recuerdos encontrados';
    el.list.innerHTML = '';

    list.forEach(function (t, i) {
      let item;
      if (t.found) {
        const reward = t.data.reward || {};
        const def = YA.Rewards.typeOf(reward);
        item = U.el('button', 'journal-entry');
        item.type = 'button';
        item.appendChild(icon(def.icon));
        const txt = U.el('span', 'je-text');
        txt.appendChild(U.el('span', 'je-type', def.label));
        txt.appendChild(U.el('span', 'je-title', t.title));
        const pv = def.preview ? def.preview(reward) : '';
        if (pv) txt.appendChild(U.el('span', 'je-preview', pv));
        item.appendChild(txt);
        item.addEventListener('click', function () { if (handlers.onOpenEntry) handlers.onOpenEntry(t); });
      } else {
        item = U.el('div', 'journal-entry is-locked');
        item.appendChild(icon(LOCK_SVG));
        const txt = U.el('span', 'je-text');
        txt.appendChild(U.el('span', 'je-type', 'Recuerdo ' + (i + 1)));
        txt.appendChild(U.el('span', 'je-title', 'Por descubrir…'));
        item.appendChild(txt);
      }
      item.style.animationDelay = (0.05 + i * 0.04) + 's';
      el.list.appendChild(item);
    });

    // Entradas especiales (p. ej. la carta final)
    (handlers.extras || []).forEach(function (x) {
      const item = U.el('button', 'journal-entry is-special');
      item.type = 'button';
      item.appendChild(icon(x.icon || YA.Rewards.ICONS.star));
      const txt = U.el('span', 'je-text');
      txt.appendChild(U.el('span', 'je-type', x.label || 'Especial'));
      txt.appendChild(U.el('span', 'je-title', x.title));
      if (x.preview) txt.appendChild(U.el('span', 'je-preview', x.preview));
      item.appendChild(txt);
      item.addEventListener('click', x.onClick);
      el.list.appendChild(item);
    });
    el.list.scrollTop = 0;
  }

  function icon(svg) {
    const s = U.el('span', 'je-icon');
    s.innerHTML = svg;
    return s;
  }

  // Cierra el diario y vuelve al juego.
  function close() {
    if (!open_) return;
    open_ = false;
    YA.UI.closeModal(el.root);
    if (handlers && handlers.onClose) handlers.onClose();
  }

  // Oculta el diario sin volver al juego (para abrir una entrada).
  function hide() {
    if (!open_) return;
    open_ = false;
    YA.UI.closeModal(el.root);
  }

  YA.Journal = { init: init, open: open, close: close, hide: hide, isOpen: function () { return open_; } };
})(window.YA = window.YA || {});

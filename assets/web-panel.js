/**
 * MMK panel: a small side panel over the DSH web transcript.
 *
 * Served by the plugin at /mmk/panel.js and injected into the index by `tapIndex`. It is plain DOM:
 * the package has no build step for browser code, so the panel is written in the shape the browser
 * receives it. Everything it shows comes from the four /mmk/api routes; nothing is computed here that
 * the host could answer better, and nothing is written here that the host has not validated.
 */
(function () {
  'use strict';

  if (window.__mmkPanelMounted === true) return;
  window.__mmkPanelMounted = true;

  var API = '/mmk/api';
  var root = null;
  var state = null;
  var flashTimer = null;

  var CSS = `
  #mmk-root { position: fixed; left: 18px; bottom: 18px; z-index: 2147483000;
    font: 13px/1.55 "Segoe UI", "Hiragino Sans", "Noto Sans SC", system-ui, sans-serif;
    color: var(--mmk-text, #ece9ff); touch-action: none; }
  #mmk-fab { width: 46px; height: 46px; border-radius: 50%; border: 0; cursor: grab;
    background: linear-gradient(140deg, #6a5acd, #3b2f8f); color: #fff;
    box-shadow: 0 8px 22px rgba(38, 22, 104, .48);
    display: flex; align-items: center; justify-content: center;
    font: 600 16px/1 inherit; transition: transform .15s ease, box-shadow .15s ease; }
  #mmk-fab:active { cursor: grabbing; }
  #mmk-fab:hover { transform: translateY(-1px) scale(1.04); box-shadow: 0 10px 26px rgba(38, 22, 104, .58); }
  #mmk-fab[aria-expanded="true"] { background: linear-gradient(140deg, #8f7dff, #4b3fbf); }
  .mmk-panel { position: fixed; left: 0; top: 0; width: 372px; max-height: min(72vh, 660px);
    display: none; flex-direction: column; overflow: hidden; border-radius: 14px;
    background: color-mix(in srgb, var(--mmk-bg, #14111f) 92%, transparent);
    border: 1px solid rgba(122, 104, 232, .34);
    box-shadow: 0 20px 50px rgba(6, 3, 24, .55);
    backdrop-filter: blur(14px); }
  .mmk-panel[data-open="true"] { display: flex; }
  .mmk-head { display: flex; align-items: center; gap: 8px; padding: 11px 14px;
    border-bottom: 1px solid rgba(122, 104, 232, .22); }
  .mmk-title { font-weight: 600; letter-spacing: .02em; }
  .mmk-ver { color: #9a8fd8; font-size: 11px; }
  .mmk-close { margin-left: auto; background: none; border: 0; color: #9a8fd8; cursor: pointer;
    font-size: 16px; line-height: 1; padding: 2px 4px; }
  .mmk-close:hover { color: #cfc6ff; }
  .mmk-body { overflow-y: auto; padding: 12px 14px 16px; }
  .mmk-body::-webkit-scrollbar { width: 8px; }
  .mmk-body::-webkit-scrollbar-thumb { background: rgba(122, 104, 232, .35); border-radius: 4px; }
  .mmk-section { margin-bottom: 16px; }
  .mmk-section > h3 { margin: 0 0 8px; font-size: 11px; font-weight: 600; letter-spacing: .1em;
    text-transform: uppercase; color: #8f82d0; }
  .mmk-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .mmk-chip { padding: 2px 9px; border-radius: 999px; font-size: 11px;
    background: rgba(122, 104, 232, .16); border: 1px solid rgba(122, 104, 232, .26); color: #c9c0ff; }
  .mmk-row { display: flex; align-items: center; gap: 10px; padding: 5px 0; }
  .mmk-row > label { flex: 0 0 116px; color: #b8afe8; font-size: 12px; }
  .mmk-row select, .mmk-row input[type="number"], .mmk-row input[type="text"] {
    flex: 1; min-width: 0; padding: 5px 8px; border-radius: 7px; font: inherit; font-size: 12px;
    background: rgba(10, 7, 26, .72); color: #ece9ff;
    border: 1px solid rgba(122, 104, 232, .3); }
  .mmk-row select:focus, .mmk-row input:focus { outline: 1px solid #7a68e8; border-color: #7a68e8; }
  .mmk-row input[type="checkbox"] { accent-color: #7a68e8; width: 15px; height: 15px; }
  .mmk-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .mmk-btn { padding: 6px 13px; border-radius: 8px; cursor: pointer; font: inherit; font-size: 12px;
    background: rgba(122, 104, 232, .18); color: #d8d1ff;
    border: 1px solid rgba(122, 104, 232, .34);
    transition: background .12s ease, transform .06s ease, filter .12s ease; }
  .mmk-btn:hover { background: rgba(122, 104, 232, .3); }
  .mmk-btn:active { background: rgba(122, 104, 232, .48); transform: translateY(1px); }
  .mmk-btn[data-kind="primary"] { background: linear-gradient(140deg, #6a5acd, #4b3fbf); color: #fff; border-color: transparent; }
  .mmk-btn[data-kind="primary"]:hover { filter: brightness(1.1); }
  .mmk-btn[data-kind="primary"]:active { filter: brightness(.88); transform: translateY(1px); }
  .mmk-btn:disabled { opacity: .5; cursor: default; transform: none; }
  .mmk-close:active { color: #fff; transform: scale(.9); }
  #mmk-fab:active { transform: scale(.94); box-shadow: 0 4px 14px rgba(38, 22, 104, .5); }
  .mmk-select:active, .mmk-row select:active, .mmk-row input:active { border-color: #7a68e8; }
  .mmk-toast { flex: 0 0 auto; max-height: 0; overflow: hidden; padding: 0 14px;
    font-size: 11px; color: #b8afe8; opacity: 0;
    transition: max-height .18s ease, padding .18s ease, opacity .18s ease; }
  .mmk-toast[data-show="true"] { max-height: 44px; padding: 6px 14px 10px; opacity: 1; }
  .mmk-pre { margin: 8px 0 0; padding: 10px; border-radius: 9px; max-height: 220px; overflow: auto;
    white-space: pre-wrap; word-break: break-word; font: 11.5px/1.6 ui-monospace, Consolas, monospace;
    background: rgba(8, 5, 22, .8); border: 1px solid rgba(122, 104, 232, .2); color: #cdc6f5; }
  .mmk-area { width: 100%; box-sizing: border-box; min-height: 74px; resize: vertical;
    padding: 8px 10px; border-radius: 9px; font: 12px/1.6 inherit;
    background: rgba(10, 7, 26, .72); color: #ece9ff;
    border: 1px solid rgba(122, 104, 232, .3); }
  .mmk-area:focus { outline: 1px solid #7a68e8; border-color: #7a68e8; }
  .mmk-verdict { margin-top: 8px; font-size: 12px; }
  .mmk-verdict[data-ok="true"] { color: #7ddba8; }
  .mmk-verdict[data-ok="false"] { color: #ff9d9d; }
  .mmk-note { color: #8f82d0; font-size: 11px; }
  .mmk-empty { color: #8f82d0; font-size: 12px; }
  `;

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      for (var key in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
        var value = attrs[key];
        if (value === null || value === undefined) continue;
        if (key === 'text') node.textContent = value;
        else if (key === 'class') node.className = value;
        else if (key === 'html') node.innerHTML = value;
        else node.setAttribute(key, String(value));
      }
    }
    if (children) {
      for (var index = 0; index < children.length; index += 1) {
        var child = children[index];
        if (child) node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      }
    }
    return node;
  }

  function request(path, options) {
    return fetch(API + path, Object.assign({ credentials: 'same-origin' }, options || {}))
      .then(function (response) {
        return response.json().catch(function () { return { ok: false, error: 'unreadable response' }; })
          .then(function (body) {
            if (!response.ok) {
              var message = body && body.error ? body.error : 'request failed with ' + response.status;
              throw new Error(message);
            }
            return body;
          });
      });
  }

  function section(title, children) {
    return el('div', { class: 'mmk-section' }, [el('h3', { text: title })].concat(children));
  }

  function chip(text) {
    return el('span', { class: 'mmk-chip', text: text });
  }

  function renderState() {
    var body = root.querySelector('.mmk-body');
    body.textContent = '';
    if (state === null) {
      body.appendChild(el('div', { class: 'mmk-empty', text: '\u8FD8\u6CA1\u6709\u8FDE\u4E0A\u5BBF\u4E3B' }));
      return;
    }

    var chips = el('div', { class: 'mmk-chips' }, [
      chip('\u8BED\u8A00 ' + state.locale),
      chip('\u58F0\u97F3 ' + state.moe),
      chip(state.moeVoice),
      chip(state.chars + ' \u5B57\u7B26'),
      chip(state.faces + ' \u4E2A\u8138'),
    ]);
    body.appendChild(section('\u5F53\u524D\u72B6\u6001', [chips]));

    var rows = [];
    for (var index = 0; index < state.fields.length; index += 1) {
      rows.push(fieldRow(state.fields[index]));
    }
    body.appendChild(section('\u914D\u7F6E', rows.concat([el('div', { class: 'mmk-actions', style: 'margin-top:10px' }, [
      el('button', { class: 'mmk-btn', 'data-kind': 'primary', text: '\u4FDD\u5B58\u914D\u7F6E', onclick: saveConfig }),
      el('span', { class: 'mmk-note', text: '\u5199\u56DE agent-house-rules.json\uFF0C\u4E0B\u4E00\u6B65\u751F\u6548', style: 'align-self:center' }),
    ])])));

    body.appendChild(section('\u63D0\u793A\u9884\u89C8', [
      el('div', { class: 'mmk-actions' }, [
        el('button', { class: 'mmk-btn', text: '\u770B\u5F53\u524D\u6BB5\u843D', onclick: showPreview }),
        el('button', { class: 'mmk-btn', text: '\u590D\u5236', onclick: copyPreview }),
      ]),
      el('pre', { class: 'mmk-pre', id: 'mmk-preview', text: state.preview }),
    ]));

    body.appendChild(section('\u68C0\u67E5\u4E00\u6BB5\u6587\u5B57', [
      el('textarea', { class: 'mmk-area', id: 'mmk-check-input', placeholder: '\u7C98\u8D34\u4E00\u6BB5\u8BDD\uFF0C\u770B\u5B83\u4F1A\u4E0D\u4F1A\u88AB\u62D2' }),
      el('div', { class: 'mmk-actions', style: 'margin-top:8px' }, [
        el('button', { class: 'mmk-btn', 'data-kind': 'primary', text: '\u68C0\u67E5', onclick: runCheck }),
      ]),
      el('div', { class: 'mmk-verdict', id: 'mmk-check-verdict' }),
    ]));

    body.appendChild(el('div', { class: 'mmk-note', text: '\u9762\u677F\u53EA\u6539\u8FD9\u56DB\u4E2A\u952E\u4E4B\u5916\u7684\u4EFB\u4F55\u8BBE\u7F6E\u90FD\u4E0D\u78B0\u3002' }));
  }

  function fieldRow(field) {
    var id = 'mmk-field-' + field.key;
    var control;
    if (field.type === 'choice') {
      control = el('select', { id: id, 'data-key': field.key });
      for (var index = 0; index < field.options.length; index += 1) {
        var option = el('option', { value: field.options[index], text: field.options[index] });
        if (field.value === field.options[index]) option.selected = true;
        control.appendChild(option);
      }
    } else if (field.type === 'boolean') {
      control = el('input', { type: 'checkbox', id: id, 'data-key': field.key });
      control.checked = field.value === true;
    } else {
      control = el('input', { type: 'number', id: id, 'data-key': field.key, min: '1', max: '20', value: field.value });
    }
    return el('div', { class: 'mmk-row' }, [el('label', { for: id, text: field.label }), control]);
  }

  function collectConfig() {
    var patch = {};
    var nodes = root.querySelectorAll('[data-key]');
    for (var index = 0; index < nodes.length; index += 1) {
      var node = nodes[index];
      var key = node.getAttribute('data-key');
      if (node.type === 'checkbox') patch[key] = node.checked;
      else if (node.type === 'number') patch[key] = Number(node.value);
      else patch[key] = node.value;
    }
    return patch;
  }

  function saveConfig() {
    request('/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(collectConfig()),
    }).then(function (body) {
      state = body.state;
      renderState();
      flash('\u5DF2\u4FDD\u5B58');
    }).catch(function (error) {
      flash('\u4FDD\u5B58\u5931\u8D25\uFF1A' + error.message);
    });
  }

  function flash(text) {
    // One line at the foot of the panel rather than a note beside whichever control hosted it: the
    // first version wrote into the first `.mmk-note` on the page, so a copy from the preview section
    // reported its result in the settings section - visible only if you happened to be looking there.
    var toast = root.querySelector('.mmk-toast');
    if (!toast) return;
    toast.textContent = text;
    toast.setAttribute('data-show', 'true');
    if (flashTimer !== null) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () {
      toast.setAttribute('data-show', 'false');
    }, 2400);
  }

  function showPreview() {
    var pre = root.querySelector('#mmk-preview');
    if (!pre) return;
    pre.textContent = '\u8BFB\u53D6\u4E2D\u2026';
    request('/preview').then(function (body) {
      state.preview = body.text;
      pre.textContent = body.text;
    }).catch(function (error) {
      pre.textContent = '\u8BFB\u53D6\u5931\u8D25\uFF1A' + error.message;
    });
  }

  function copyPreview() {
    var pre = root.querySelector('#mmk-preview');
    if (!pre) return;
    var text = pre.textContent || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash('\u6BB5\u843D\u5DF2\u590D\u5236'); }).catch(function () { flash('\u590D\u5236\u88AB\u6D4F\u89C8\u5668\u62D2\u7EDD'); });
    }
  }

  function runCheck() {
    var input = root.querySelector('#mmk-check-input');
    var verdict = root.querySelector('#mmk-check-verdict');
    if (!input || !verdict) return;
    verdict.textContent = '\u68C0\u67E5\u4E2D\u2026';
    verdict.removeAttribute('data-ok');
    request('/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: input.value }),
    }).then(function (body) {
      verdict.setAttribute('data-ok', body.clean ? 'true' : 'false');
      if (body.clean) {
        verdict.textContent = '\u901A\u8FC7\uFF0C\u8FD9\u4E00\u6BB5\u4E0D\u4F1A\u88AB\u62D2';
        return;
      }
      var lines = [];
      if (body.glyphs.length > 0) lines.push('\u5224\u65AD\u7B26\u53F7\uFF1A' + body.glyphs.join('\u3001'));
      if (body.emoji.length > 0) lines.push('emoji\uFF1A' + body.emoji.join('\u3001'));
      if (body.kaomojiBare) lines.push('\u7F3A\u989C\u6587\u5B57\uFF1A' + body.kaomoji);
      verdict.textContent = '\u4F1A\u88AB\u62D2\u3002' + (lines.length > 0 ? lines.join('\uFF1B') : '');
    }).catch(function (error) {
      verdict.removeAttribute('data-ok');
      verdict.textContent = '\u68C0\u67E5\u5931\u8D25\uFF1A' + error.message;
    });
  }

  function open(open) {
    var panel = root.querySelector('.mmk-panel');
    var fab = root.querySelector('#mmk-fab');
    panel.setAttribute('data-open', open ? 'true' : 'false');
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // The host may already own a corner. The whale widget sits at `right: 0; bottom: 0` and grows to
  // 625px on a large window, so any fixed spot is a collision waiting for the next screen size. The
  // button is draggable instead and the position is remembered; the panel opens on whichever side of
  // the button has room - above it when the button sits in the lower half, below it otherwise.
  var POSITION_KEY = 'mmk.panel.position';

  function restorePosition() {
    var saved = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(POSITION_KEY) || 'null');
    } catch (error) {
      saved = null;
    }
    if (!saved || typeof saved.x !== 'number' || typeof saved.y !== 'number') return;
    var x = Math.max(4, Math.min(window.innerWidth - 54, saved.x));
    var y = Math.max(4, Math.min(window.innerHeight - 54, saved.y));
    root.style.left = x + 'px';
    root.style.top = y + 'px';
    root.style.right = 'auto';
    root.style.bottom = 'auto';
  }

  function savePosition() {
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify({
        x: Math.round(parseFloat(root.style.left) || 0),
        y: Math.round(parseFloat(root.style.top) || 0),
      }));
    } catch (error) {
      /* storage off: the button still moves, it just forgets where it was */
    }
  }

  function placePanel() {
    var panel = root.querySelector('.mmk-panel');
    if (!panel || panel.getAttribute('data-open') !== 'true') return;
    // Positioned from the button's own rectangle rather than from a parent box: the panel is fixed to
    // the viewport so no ancestor's overflow, transform or sizing can crop or displace it, and a host
    // that wraps the body in something scrollable cannot move the button without moving the panel.
    var rect = root.getBoundingClientRect();
    var width = panel.offsetWidth || 372;
    var height = panel.offsetHeight || 320;
    var margin = 8;
    var left = rect.left;
    if (left + width > window.innerWidth - margin) left = window.innerWidth - width - margin;
    if (left < margin) left = margin;
    var top = rect.top > window.innerHeight / 2 ? rect.top - height - 10 : rect.bottom + 10;
    if (top < margin) top = margin;
    if (top + height > window.innerHeight - margin) top = Math.max(margin, window.innerHeight - height - margin);
    panel.style.left = Math.round(left) + 'px';
    panel.style.top = Math.round(top) + 'px';
  }

  function makeDraggable() {
    var fab = root.querySelector('#mmk-fab');
    var panel = root.querySelector('.mmk-panel');
    var drag = null;
    var suppressClick = false;

    function toggle() {
      var next = panel.getAttribute('data-open') !== 'true';
      open(next);
      placePanel();
      // Refreshed on every open, not only the first: a request that failed while the page was still
      // settling would otherwise leave the panel saying so forever, with no way to ask again.
      if (next) refresh();
    }

    fab.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      var rect = root.getBoundingClientRect();
      drag = { dx: event.clientX - rect.left, dy: event.clientY - rect.top, x0: event.clientX, y0: event.clientY, moved: false };
      try { fab.setPointerCapture(event.pointerId); } catch (error) { /* the move events still arrive */ }
    });

    fab.addEventListener('pointermove', function (event) {
      if (drag === null) return;
      // Six pixels, not three: a hand resting on a button moves more than three pixels between press
      // and release on a high-DPI pointer, and every one of those presses was being read as a drag.
      if (!drag.moved && (Math.abs(event.clientX - drag.x0) > 6 || Math.abs(event.clientY - drag.y0) > 6)) {
        drag.moved = true;
      }
      var left = Math.max(4, Math.min(window.innerWidth - 54, event.clientX - drag.dx));
      var top = Math.max(4, Math.min(window.innerHeight - 54, event.clientY - drag.dy));
      root.style.left = left + 'px';
      root.style.top = top + 'px';
      root.style.right = 'auto';
      root.style.bottom = 'auto';
      placePanel();
    });

    fab.addEventListener('pointerup', function (event) {
      if (drag === null) return;
      var moved = drag.moved;
      drag = null;
      try { fab.releasePointerCapture(event.pointerId); } catch (error) { /* already released */ }
      if (moved) {
        // A drag is not a press, but the browser still delivers a click after it. The flag is read
        // and cleared by the click handler below, which is where the panel is actually toggled.
        suppressClick = true;
        savePosition();
      }
    });

    fab.addEventListener('pointercancel', function () {
      drag = null;
      suppressClick = true;
    });

    // The toggle runs on `click`, which the browser guarantees after a press on the button even when
    // a pointerup went somewhere else. `pointerup` keeps only the drag half of the gesture.
    fab.addEventListener('click', function () {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      toggle();
    });

    window.addEventListener('resize', placePanel);
  }

  function mount() {
    if (document.getElementById('mmk-root')) return;
    var style = el('style', { text: CSS });
    document.head.appendChild(style);

    root = el('div', { id: 'mmk-root' }, [
      el('div', { class: 'mmk-panel', 'data-open': 'false' }, [
        el('div', { class: 'mmk-head' }, [
          el('span', { class: 'mmk-title', text: 'MMK' }),
          el('span', { class: 'mmk-ver', text: 'web panel' }),
          el('button', { class: 'mmk-close', text: 'x', 'aria-label': '\u6536\u8D77', onclick: function () { open(false); } }),
        ]),
        el('div', { class: 'mmk-body' }, [el('div', { class: 'mmk-empty', text: '\u8BFB\u53D6\u4E2D\u2026' })]),
        el('div', { class: 'mmk-toast', 'data-show': 'false' }),
      ]),
      el('button', {
        id: 'mmk-fab',
        'aria-expanded': 'false',
        title: 'MMK',
        text: '\u840C',
        // Inline, not only a class rule. The host ships its own button styles, and on this machine they
        // win: the button came out as a rounded square instead of a circle, which is the visible sign
        // that a rule of mine lost. What the button *is* cannot depend on that race.
        style: 'width:46px;height:46px;padding:0;margin:0;border:0;border-radius:50%;cursor:grab;'
          + 'background:linear-gradient(140deg,#6a5acd,#3b2f8f);color:#fff;'
          + 'box-shadow:0 8px 22px rgba(38,22,104,.48);'
          + 'display:flex;align-items:center;justify-content:center;'
          + 'font:600 16px/1 system-ui,sans-serif;',
      }),
    ]);
    document.body.appendChild(root);
    restorePosition();
    makeDraggable();
    refresh();
  }

  function refresh() {
    request('/state').then(function (body) {
      state = body;
      renderState();
    }).catch(function (error) {
      var body = root.querySelector('.mmk-body');
      body.textContent = '';
      body.appendChild(el('div', { class: 'mmk-empty', text: '\u8FDE\u4E0D\u4E0A\u5BBF\u4E3B\uFF1A' + error.message }));
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();

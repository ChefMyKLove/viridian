/* Arcade shell: registry, modal, storage, sound, hub. No dependencies, no network. */
(function () {
  'use strict';
  var games = {};
  var order = [];
  var current = null; // {def, inst, ctx}
  var lastFocus = null;
  var PREF = 'bakery-arcade:prefs';

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  // ---- sound (off by default; starts only after a click) ----
  var actx = null;
  function audio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = false; } }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function tone(freq, dur, type, vol, when) {
    var a = audio(); if (!a) return;
    var t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  var SFX = {
    tap: function () { tone(520, .07, 'triangle', .05); },
    place: function () { tone(330, .08, 'triangle', .06); },
    flip: function () { tone(660, .05, 'triangle', .04); },
    pop: function (n) { var b = 480 + Math.min(n || 2, 12) * 40; tone(b, .16, 'sine', .08); tone(b * 1.5, .2, 'sine', .04, .03); },
    chime: function (lvl) { var f = 392 * Math.pow(1.122, lvl || 0); tone(f, .35, 'sine', .08); tone(f * 2, .4, 'sine', .035, .02); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, .5, 'sine', .08, i * .12); }); },
    bad: function () { tone(180, .15, 'sawtooth', .04); },
    pour: function () { tone(300, .12, 'triangle', .05); tone(380, .1, 'triangle', .04, .06); }
  };

  // ---- shared SVG sprite (card suits) ----
  function ensureSprite() {
    if (document.getElementById('bg-sprite')) return;
    var d = document.createElement('div');
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg id="bg-sprite" xmlns="http://www.w3.org/2000/svg" width="0" height="0"><defs>' +
      '<symbol id="s-heart" viewBox="0 0 24 24"><path d="M12 21C5 15.5 2 12 2 8.3 2 5.5 4.2 3.5 6.8 3.5c1.9 0 3.7 1 5.2 3 1.5-2 3.3-3 5.2-3C19.800 3.500 22 5.500 22 8.300 22 12 19 15.500 12 21z"/></symbol>' +
      '<symbol id="s-diamond" viewBox="0 0 24 24"><path d="M12 1.500c2.500 3.500 6.500 7.500 9.500 10.500-3 3-7 7-9.500 10.500C9.500 19 5.500 15 2.500 12 5.500 9 9.500 5 12 1.500z"/></symbol>' +
      '<symbol id="s-spade" viewBox="0 0 24 24"><path d="M12 1.500c5.500 4.500 9.500 8 9.500 12 0 2.700-2 4.500-4.300 4.500-1.300 0-2.500-.6-3.300-1.600.2 1.900.9 3.500 2.300 5.100H7.800c1.400-1.600 2.100-3.200 2.300-5.100-.8 1-2 1.600-3.300 1.600C4.500 18 2.500 16.200 2.500 13.500c0-4 4-7.500 9.500-12z"/></symbol>' +
      '<symbol id="s-club" viewBox="0 0 24 24"><path d="M12 1.800a4.700 4.700 0 0 0-4.200 6.900A4.700 4.700 0 1 0 10 16.200c.2 1.900-.5 3.500-2.300 5.500h8.600c-1.800-2-2.500-3.600-2.300-5.500a4.700 4.700 0 1 0 2.200-7.500A4.700 4.700 0 0 0 12 1.800z"/></symbol>' +
      '</defs></svg>';
    document.body.appendChild(d);
  }

  // ---- modal ----
  var modal, dlg, headTitle, bar, body, live, helpEl, btnSound, btnHelp, btnNew, btnClose, btnSol, btnFull;
  function buildModal() {
    if (modal) return;
    modal = document.createElement('div');
    modal.className = 'bg-modal'; modal.hidden = true;
    modal.innerHTML =
      '<div class="bg-dialog" role="dialog" aria-modal="true" aria-labelledby="bg-title">' +
      '<div class="bg-head"><h2 id="bg-title"></h2>' +
      '<button class="bg-btn" data-a="solitaire">Solitaire</button>' +
      '<button class="bg-btn" data-a="new" aria-label="New game">New</button>' +
      '<button class="bg-btn" data-a="help" aria-expanded="false">Help</button>' +
      '<button class="bg-btn" data-a="sound" aria-pressed="false" title="Sound is off by default">Sound off</button>' +
      '<button class="bg-btn" data-a="full" hidden>Full screen</button>' +
      '<button class="bg-btn" data-a="close" aria-label="Close game">Close</button></div>' +
      '<div class="bg-bar"></div>' +
      '<div class="bg-body"></div>' +
      '<div class="bg-live" aria-live="polite" role="status"></div></div>';
    document.body.appendChild(modal);
    dlg = modal.firstChild;
    headTitle = modal.querySelector('#bg-title');
    bar = modal.querySelector('.bg-bar');
    body = modal.querySelector('.bg-body');
    live = modal.querySelector('.bg-live');
    btnSound = modal.querySelector('[data-a=sound]');
    btnHelp = modal.querySelector('[data-a=help]');
    btnNew = modal.querySelector('[data-a=new]');
    btnSol = modal.querySelector('[data-a=solitaire]');
    btnClose = modal.querySelector('[data-a=close]');
    btnFull = modal.querySelector('[data-a=full]');
    document.addEventListener('fullscreenchange', syncFull);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) { return; } // no accidental close on backdrop
      var a = e.target.closest && e.target.closest('[data-a]'); if (!a || !modal.contains(a)) return;
      var act = a.getAttribute('data-a');
      if (act === 'close') close();
      else if (act === 'solitaire') open('solitaire');
      else if (act === 'new') { if (current && current.inst.newGame) current.inst.newGame(); }
      else if (act === 'help') toggleHelp();
      else if (act === 'full') toggleFull();
      else if (act === 'sound') toggleSound();
    });
    modal.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (helpEl) { toggleHelp(); e.stopPropagation(); return; }
        close(); e.stopPropagation(); return;
      }
      if (e.key === 'Tab') trapTab(e);
    });
  }
  function focusables() {
    return Array.prototype.filter.call(dlg.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'),
      function (el) { return !el.disabled && el.offsetParent !== null; });
  }
  function trapTab(e) {
    var f = focusables(); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    else if (!dlg.contains(document.activeElement)) { first.focus(); e.preventDefault(); }
  }
  function toggleHelp() {
    if (helpEl) { helpEl.remove(); helpEl = null; btnHelp.setAttribute('aria-expanded', 'false'); btnHelp.focus(); return; }
    helpEl = document.createElement('div'); helpEl.className = 'bg-help'; helpEl.tabIndex = -1;
    helpEl.innerHTML = '<h3>' + current.def.title + '</h3>' + current.def.help +
      '<button class="bg-btn primary" data-a="help">Got it</button>';
    body.appendChild(helpEl); btnHelp.setAttribute('aria-expanded', 'true'); helpEl.focus();
  }
  // Full screen: every game gets it (owner, 2026-12-13), on mouse and keyboard screens only. Esc leaves full screen first (the browser's own rule).
  function toggleFull() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else modal.requestFullscreen();
    } catch (e) {}
  }
  function syncFull() {
    if (!btnFull) return;
    var on = document.fullscreenElement === modal;
    btnFull.textContent = on ? 'Exit full screen' : 'Full screen';
    btnFull.setAttribute('aria-pressed', String(on));
    if (current && current.def.onResize) { try { current.def.onResize(); } catch (e) {} }
  }
  var soundOn = false;
  function toggleSound() {
    soundOn = !soundOn; btnSound.setAttribute('aria-pressed', String(soundOn));
    btnSound.textContent = soundOn ? 'Sound on' : 'Sound off';
    var p = lsGet(PREF, {}); p.sound = soundOn; lsSet(PREF, p);
    if (soundOn) { audio(); SFX.tap(); }
  }
  function toast(msg, ms) {
    var t = document.createElement('div'); t.className = 'bg-toast'; t.textContent = msg; body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 2200);
  }
  function endCard(opts) { // {title, text, buttons:[{label,fn,primary}]}
    var e = document.createElement('div'); e.className = 'bg-end';
    var box = document.createElement('div'); box.className = 'box';
    box.innerHTML = '<h3></h3><p></p><div class="row"></div>';
    box.querySelector('h3').textContent = opts.title; box.querySelector('p').textContent = opts.text;
    var row = box.querySelector('.row');
    opts.buttons.forEach(function (b) {
      var bt = document.createElement('button'); bt.className = 'bg-btn' + (b.primary ? ' primary' : ''); bt.textContent = b.label;
      bt.addEventListener('click', function () { e.remove(); b.fn && b.fn(); }); row.appendChild(bt);
    });
    e.appendChild(box); body.appendChild(e);
    var first = row.querySelector('button'); if (first) first.focus();
    return e;
  }

  function open(id, opts) {
    var def = games[id]; if (!def) return;
    ensureSprite(); buildModal();
    if (current) closeInner();
    if (modal.hidden) lastFocus = document.activeElement; // switching games keeps the first caller
    btnSol.hidden = id === 'solitaire' || !games.solitaire;
    var canFull = false; try { canFull = !!(document.fullscreenEnabled && modal.requestFullscreen && window.matchMedia('(pointer: fine)').matches); } catch (e) {}
    btnFull.hidden = !canFull; syncFull();
    var prefs = lsGet(PREF, {});
    soundOn = !!prefs.sound; btnSound.setAttribute('aria-pressed', String(soundOn)); btnSound.textContent = soundOn ? 'Sound on' : 'Sound off';
    headTitle.textContent = def.title;
    body.innerHTML = ''; bar.innerHTML = ''; helpEl = null; btnHelp.setAttribute('aria-expanded', 'false');
    modal.hidden = false; document.documentElement.style.overflow = 'hidden';
    var ctx = {
      reduced: reduced,
      body: body, bar: bar,
      inner: function () { var cs = getComputedStyle(body); return { w: body.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h: body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) }; },
      sfx: function (n, a) { if (soundOn && SFX[n]) { try { SFX[n](a); } catch (e) {} } },
      get: function (k, d) { return lsGet('bakery-arcade:' + id + ':' + k, d); },
      set: function (k, v) { lsSet('bakery-arcade:' + id + ':' + k, v); },
      say: function (t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); },
      toast: toast, endCard: endCard,
      sleep: function (ms) { return new Promise(function (r) { setTimeout(r, reduced ? Math.min(ms, 30) : ms); }); },
      seg: function (label, options, value, onChange) { // segmented control in the bar
        var wrap = document.createElement('span'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', label);
        var seg = document.createElement('span'); seg.className = 'bg-seg';
        options.forEach(function (o) {
          var b = document.createElement('button'); b.type = 'button'; b.textContent = o.label;
          b.setAttribute('aria-pressed', String(o.value === value));
          b.addEventListener('click', function () {
            Array.prototype.forEach.call(seg.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
            b.setAttribute('aria-pressed', 'true'); onChange(o.value);
          });
          seg.appendChild(b);
        });
        wrap.appendChild(seg); bar.appendChild(wrap); return wrap;
      },
      stat: function () { var s = document.createElement('span'); s.className = 'bg-stat'; bar.appendChild(s); return s; },
      grow: function () { var g = document.createElement('span'); g.className = 'grow'; bar.appendChild(g); },
      button: function (label, fn, cls) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'bg-btn ' + (cls || ''); b.textContent = label;
        b.addEventListener('click', fn); bar.appendChild(b); return b;
      }
    };
    current = { def: def, ctx: ctx, inst: def.mount(body, ctx, opts || {}) };
    btnNew.hidden = !(current.inst && current.inst.newGame);
    setTimeout(function () { btnClose.focus(); }, 0);
  }
  function closeInner() {
    if (current && current.inst && current.inst.destroy) { try { current.inst.destroy(); } catch (e) {} }
    current = null; body.innerHTML = ''; bar.innerHTML = '';
  }
  function close() {
    if (!modal || modal.hidden) return;
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    closeInner(); modal.hidden = true; document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }

  // ---- hub ----
  function renderHub(el) {
    el.innerHTML = '';
    var hub = document.createElement('div'); hub.className = 'bg-hub';
    hub.innerHTML = '<h1>Viridian&#39;s Arcade</h1><p class="lede">Twelve games: dragons, ore, spirits and more. Nothing starts on its own, nothing is timed unless you choose it, and everything you do stays on this device.</p><div class="bg-grid"></div>' +
      '<p class="bg-foot">Most games have a cozy mode with unlimited undo and no way to lose. Sound is off until you turn it on. Keyboard works everywhere.</p>';
    var grid = hub.querySelector('.bg-grid');
    order.forEach(function (id) {
      var d = games[id], b = document.createElement('button'); b.className = 'bg-card'; b.type = 'button';
      b.innerHTML = '<div class="ic">' + d.icon + '</div><span class="tag">' + d.tag + '</span><h2>' + d.title + '</h2><p>' + d.blurb + '</p>';
      b.addEventListener('click', function () { open(id); });
      grid.appendChild(b);
    });
    el.appendChild(hub);
  }

  window.BakeryGames = {
    register: function (def) { games[def.id] = def; order.push(def.id); }, defs: games,
    open: open, close: close, renderHub: renderHub, SFX: SFX, lsGet: lsGet, lsSet: lsSet, reduced: reduced
  };
})();

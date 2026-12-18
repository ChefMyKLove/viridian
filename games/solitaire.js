/* Klondike Solitaire for the bakery. Original code. Pointer drag, tap-to-move, double-tap to foundation, full keyboard. */
(function () {
  'use strict';
  var SUITS = ['spade', 'heart', 'diamond', 'club'];
  var RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var RN = ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];
  var PILES = ['stock', 'waste', 'f0', 'f1', 'f2', 'f3', 't0', 't1', 't2', 't3', 't4', 't5', 't6'];
  function red(s) { return s === 1 || s === 2; }

  var CSS = '\
.sol-board{position:relative;width:100%;outline:none;user-select:none;-webkit-user-select:none;touch-action:pan-y;\
 background:radial-gradient(ellipse at 50% 0,#3c5a3a 0,#243a26 60%,#182819 100%);border-radius:14px;border:1px solid rgba(232,176,74,.25);box-shadow:inset 0 0 60px rgba(0,0,0,.5)}\
.sol-board .slot{position:absolute;left:0;top:0;width:var(--cw);height:var(--ch);border-radius:calc(var(--cw)*.09);border:2px dashed rgba(246,231,200,.22);display:grid;place-items:center;color:rgba(246,231,200,.35);font-size:calc(var(--cw)*.5)}\
.sol-board .slot svg{width:42%;height:42%;fill:rgba(246,231,200,.22)}\
.sol-board .card{position:absolute;left:0;top:0;width:var(--cw);height:var(--ch);border-radius:calc(var(--cw)*.09);transition:transform .2s ease;touch-action:none;cursor:pointer;will-change:transform;box-shadow:0 1px 3px rgba(0,0,0,.5)}\
.sol-board.noanim .card{transition:none}\
.sol-board .card.dragging{transition:none;cursor:grabbing;box-shadow:0 8px 18px rgba(0,0,0,.55)}\
.sol-board .card .face,.sol-board .card .back{position:absolute;inset:0;border-radius:inherit;overflow:hidden}\
.sol-board .card .face{background:linear-gradient(160deg,#fbf0d6,#efdcb4);border:1px solid #c9ad78;color:#2a1a10;font-family:var(--serif);font-size:calc(var(--cw)*.3)}\
.sol-board .card.red .face{color:#b3452a}\
.sol-board .card .back{background:\
 repeating-linear-gradient(45deg,transparent 0 5px,rgba(255,220,150,.28) 5px 6px),repeating-linear-gradient(-45deg,transparent 0 5px,rgba(255,220,150,.28) 5px 6px),\
 radial-gradient(circle at 50% 50%,#c4703f,#8d4122);border:calc(var(--cw)*.06) solid #f1dfb7;box-shadow:inset 0 0 0 2px #7a3a1c}\
.sol-board .card.up .back{display:none}\
.sol-board .card:not(.up) .face{display:none}\
.sol-board .cn{position:absolute;display:flex;flex-direction:row;align-items:center;gap:.08em;line-height:1;font-weight:700}\
.sol-board .cn svg{width:.78em;height:.78em;fill:currentColor}\
.sol-board .cn.tl{left:calc(var(--cw)*.07);top:calc(var(--cw)*.05)}\
.sol-board .cn.br{right:calc(var(--cw)*.07);bottom:calc(var(--cw)*.05);transform:rotate(180deg);flex-direction:row-reverse}\
.sol-board .big{position:absolute;left:50%;top:54%;width:46%;height:46%;transform:translate(-50%,-50%);fill:currentColor;opacity:.92}\
.sol-board .card.court .face{background:linear-gradient(160deg,#fbf0d6,#f0d9a6);box-shadow:inset 0 0 0 calc(var(--cw)*.05) rgba(196,98,58,.18)}\
.sol-board .card.court .big{width:52%;height:52%}\
.sol-board .card.court .L{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font-size:calc(var(--cw)*.5);font-weight:700;opacity:.9}\
.sol-board .card.court .big{top:70%;width:30%;height:30%}\
.sol-board .card.sel{box-shadow:0 0 0 3px #ffd37a,0 6px 14px rgba(0,0,0,.5)}\
.sol-board .card.hint,.sol-board .slot.hint{animation:solhint .5s ease-in-out 3;box-shadow:0 0 0 3px #7fd0ff}\
@keyframes solhint{50%{filter:brightness(1.35)}}\
.sol-board .card.fly{z-index:900!important}\
.sol-board .kf{position:absolute;left:0;top:0;border:3px solid #ffd37a;border-radius:calc(var(--cw)*.1);pointer-events:none;z-index:1500;display:none;box-shadow:0 0 12px rgba(255,211,122,.7)}\
.sol-board.kb .kf{display:block}\
@media (prefers-reduced-motion:reduce){.sol-board .card{transition:none}}';

  function injectCss() {
    if (document.getElementById('sol-css')) return;
    var s = document.createElement('style'); s.id = 'sol-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  function mk(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function svgUse(id, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); if (cls) s.setAttribute('class', cls);
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#s-' + id); s.appendChild(u); return s;
  }
  function cardName(c) { return RN[c.r] + ' of ' + SUITS[c.s] + 's'; }

  function mount(root, ctx) {
    injectCss();
    var drawN = ctx.get('draw', 1) === 3 ? 3 : 1;
    var S, history, moves, wins = ctx.get('wins', 0);
    var els = {}, slots = {}, sel = null, kbPile = 6, kbIdx = 0, hintTimer = null, over = false, busy = false;
    var board = mk('div', 'sol-board'); board.tabIndex = 0; board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Solitaire board. Left and right arrows move between piles, up and down choose a card, Enter picks up or drops, D draws, F sends to foundation, H hint, U undo.');
    root.appendChild(board);
    var kf = mk('div', 'kf'); board.appendChild(kf);
    var L = { cw: 50, ch: 70, pad: 6, gap: 6, y0: 90, dyD: 10, dyU: 20 };

    // ---- bar ----
    ctx.seg('Cards drawn at a time', [{ label: 'Draw 1', value: 1 }, { label: 'Draw 3', value: 3 }], drawN, function (v) { drawN = v; ctx.set('draw', v); newGame(); });
    var stat = ctx.stat(); ctx.grow();
    var bHint = ctx.button('Hint', hint), bUndo = ctx.button('Undo', undo), bFin = ctx.button('Finish', autoFinish, 'primary');

    function pile(n) { return n === 'stock' ? S.stock : n === 'waste' ? S.waste : n[0] === 'f' ? S.found[+n[1]] : S.tab[+n[1]]; }
    function updStat() {
      stat.innerHTML = 'Moves <b>' + moves + '</b> · Wins <b>' + wins + '</b>';
      bUndo.disabled = !history.length;
      bFin.disabled = !canFinish();
    }
    function canFinish() {
      if (over || busy || S.stock.length || S.waste.length) return false;
      return S.tab.every(function (c) { return c.every(function (k) { return k.up; }); }) && S.found.reduce(function (a, f) { return a + f.length; }, 0) < 52;
    }

    // ---- rules ----
    function pickable(n, i) {
      var p = pile(n); if (i < 0 || i >= p.length) return false;
      if (n === 'stock') return false;
      if (n[0] === 't') return p[i].up;
      return i === p.length - 1;
    }
    function canDrop(src, i, dst) {
      if (src === dst || dst === 'stock' || dst === 'waste') return false;
      var sp = pile(src); if (!pickable(src, i)) return false;
      var cards = sp.slice(i), first = cards[0], dp = pile(dst), top = dp[dp.length - 1];
      if (dst[0] === 'f') {
        if (cards.length !== 1) return false;
        return top ? (top.s === first.s && top.r === first.r - 1) : first.r === 1;
      }
      if (!top) return first.r === 13;
      return top.up && red(top.s) !== red(first.s) && top.r === first.r + 1;
    }
    function snap() { history.push(JSON.stringify({ S: S, moves: moves })); if (history.length > 400) history.shift(); }
    function doMove(src, i, dst, silent) {
      snap();
      var sp = pile(src), cards = sp.splice(i);
      cards.forEach(function (c) { pile(dst).push(c); });
      if (src[0] === 't' && sp.length && !sp[sp.length - 1].up) { sp[sp.length - 1].up = true; ctx.sfx('flip'); }
      moves++; sel = null;
      ctx.sfx(dst[0] === 'f' ? 'chime' : 'place', cards[0].r);
      after(cards.map(function (c) { return c.id; }));
      if (!silent) ctx.say('Moved ' + cardName(cards[0]) + (cards.length > 1 ? ' and ' + (cards.length - 1) + ' more' : '') + ' to ' + nameOf(dst));
    }
    function nameOf(n) { return n === 'stock' ? 'stock' : n === 'waste' ? 'waste' : n[0] === 'f' ? 'foundation ' + (+n[1] + 1) : 'column ' + (+n[1] + 1); }
    function draw() {
      if (over || busy) return;
      if (S.stock.length) {
        snap();
        for (var k = 0; k < drawN && S.stock.length; k++) { var c = S.stock.pop(); c.up = true; S.waste.push(c); }
        moves++; ctx.sfx('flip'); sel = null; after([S.waste[S.waste.length - 1].id]);
        ctx.say('Drew ' + cardName(S.waste[S.waste.length - 1]));
      } else if (S.waste.length) {
        snap();
        S.stock = S.waste.reverse(); S.waste = []; S.stock.forEach(function (c) { c.up = false; });
        moves++; sel = null; after([]); ctx.say('Stock refilled');
      }
    }
    function autoFound(n) {
      var p = pile(n); if (!p.length) return false;
      for (var f = 0; f < 4; f++) if (canDrop(n, p.length - 1, 'f' + f)) { doMove(n, p.length - 1, 'f' + f); return true; }
      return false;
    }
    function after(flying) {
      render(flying);
      var total = S.found.reduce(function (a, f) { return a + f.length; }, 0);
      updStat();
      if (total === 52 && !over) win();
    }

    // ---- hint / undo / finish ----
    function clearHint() { clearTimeout(hintTimer); Array.prototype.forEach.call(board.querySelectorAll('.hint'), function (e) { e.classList.remove('hint'); }); }
    function findMove() {
      var names = ['waste', 't0', 't1', 't2', 't3', 't4', 't5', 't6'], i, j, f;
      for (i = 0; i < names.length; i++) { var p = pile(names[i]); if (p.length) for (f = 0; f < 4; f++) if (canDrop(names[i], p.length - 1, 'f' + f)) return { src: names[i], idx: p.length - 1, dst: 'f' + f };
      }
      for (i = 1; i < names.length; i++) { // reveal moves first
        var tp = pile(names[i]);
        for (var k = 0; k < tp.length; k++) if (tp[k].up && (k > 0 && !tp[k - 1].up)) {
          for (j = 1; j < names.length; j++) if (j !== i && pile(names[j]).length && canDrop(names[i], k, names[j])) return { src: names[i], idx: k, dst: names[j] };
          if (tp[k].r !== 13) continue;
        }
      }
      if (S.waste.length) for (j = 1; j < names.length; j++) if (canDrop('waste', S.waste.length - 1, names[j]) && (pile(names[j]).length || S.waste[S.waste.length - 1].r === 13)) return { src: 'waste', idx: S.waste.length - 1, dst: names[j] };
      for (i = 1; i < names.length; i++) { var q = pile(names[i]); for (var m = 0; m < q.length; m++) if (q[m].up) {
        for (j = 1; j < names.length; j++) if (j !== i && pile(names[j]).length && canDrop(names[i], m, names[j]) && m > 0) return { src: names[i], idx: m, dst: names[j] }; } }
      return null;
    }
    function hint() {
      if (over || busy) return; clearHint();
      var m = findMove();
      if (m) {
        var p = pile(m.src), c = p[m.idx]; els[c.id].classList.add('hint'); var dp = pile(m.dst);
        (dp.length ? els[dp[dp.length - 1].id] : slots[m.dst]).classList.add('hint');
        ctx.say('Try moving ' + cardName(c) + ' to ' + nameOf(m.dst));
      } else if (S.stock.length || S.waste.length) {
        (S.stock.length ? els[S.stock[S.stock.length - 1].id] : slots.stock).classList.add('hint'); ctx.say('Try drawing from the stock');
      } else { ctx.toast('No moves left. Undo a few, or start a new game.'); ctx.say('No moves left'); }
      hintTimer = setTimeout(clearHint, 2200);
    }
    function undo() {
      if (!history.length || busy || over) return;
      var o = JSON.parse(history.pop()); S = o.S; moves = o.moves; sel = null; clearHint(); after([]); ctx.say('Undid last move');
    }
    function autoFinish() {
      if (!canFinish()) return; busy = true; updStat();
      (function step() {
        var moved = false;
        for (var n = 0; n < 7 && !moved; n++) moved = autoFoundSilent('t' + n);
        if (moved && S.found.reduce(function (a, f) { return a + f.length; }, 0) < 52) setTimeout(step, ctx.reduced ? 10 : 90);
        else { busy = false; updStat(); }
      })();
    }
    function autoFoundSilent(n) {
      var p = pile(n); if (!p.length) return false;
      for (var f = 0; f < 4; f++) if (canDrop(n, p.length - 1, 'f' + f)) { doMove(n, p.length - 1, 'f' + f, true); return true; }
      return false;
    }

    // ---- layout & render ----
    function layout() {
      var W = board.clientWidth || 360;
      var pad = Math.max(4, W * 0.012), gap = Math.max(4, W * 0.014);
      var cw = Math.floor((W - 2 * pad - 6 * gap) / 7), ch = Math.round(cw * 1.4);
      var y0 = pad + ch + Math.round(gap * 2.2);
      var dyD = ch * 0.14, dyU = ch * 0.31;
      var availH = Math.max(320, ctx.inner().h);
      function colH(c, dd, du) { var h = 0; c.forEach(function (k, i) { if (i < c.length - 1) h += k.up ? du : dd; }); return h + ch; }
      var need = Math.max.apply(null, S.tab.map(function (c) { return colH(c, dyD, dyU); }));
      var room = availH - y0 - pad;
      if (need > room && need > ch) { var f = Math.max(0.42, (room - ch) / (need - ch)); dyD *= f; dyU *= f; need = Math.max.apply(null, S.tab.map(function (c) { return colH(c, dyD, dyU); })); }
      L = { cw: cw, ch: ch, pad: pad, gap: gap, y0: y0, dyD: dyD, dyU: dyU, W: W };
      board.style.setProperty('--cw', cw + 'px'); board.style.setProperty('--ch', ch + 'px');
      board.style.height = Math.max(availH, y0 + need + pad + ch * 0.4) + 'px';
    }
    function px(col) { return L.pad + col * (L.cw + L.gap); }
    function slotXY(n) {
      if (n === 'stock') return [px(0), L.pad]; if (n === 'waste') return [px(1), L.pad];
      if (n[0] === 'f') return [px(3 + +n[1]), L.pad];
      return [px(+n[1]), L.y0];
    }
    function cardXY(n, i) {
      var p = pile(n), b = slotXY(n);
      if (n === 'waste') { var vis = Math.min(drawN === 3 ? 3 : 1, p.length), k = i - (p.length - vis); return [b[0] + (k > 0 ? k * L.cw * 0.22 : 0), b[1]]; }
      if (n[0] === 't') { var y = b[1]; for (var j = 0; j < i; j++) y += p[j].up ? L.dyU : L.dyD; return [b[0], y]; }
      return b;
    }
    function render(flying) {
      layout();
      PILES.forEach(function (n) { var xy = slotXY(n); slots[n].style.transform = 'translate(' + xy[0] + 'px,' + xy[1] + 'px)'; });
      PILES.forEach(function (n) {
        pile(n).forEach(function (c, i) {
          var e = els[c.id], xy = cardXY(n, i);
          e.style.transform = 'translate(' + xy[0] + 'px,' + xy[1] + 'px)'; e.style.zIndex = 10 + i;
          e.classList.toggle('up', c.up); e._pile = n; e._idx = i;
          e.classList.toggle('sel', !!sel && sel.pile === n && i >= sel.idx);
          e.classList.remove('dragging');
          if (flying && flying.indexOf(c.id) >= 0) { e.classList.add('fly'); (function (el) { setTimeout(function () { el.classList.remove('fly'); }, 260); })(e); }
          e.setAttribute('aria-hidden', 'true');
        });
        slots[n]._pile = n;
      });
      placeKF();
    }
    function placeKF() {
      var n = PILES[kbPile], p = pile(n), idx = (n === 'stock' || n[0] === 'f' || n === 'waste') ? Math.max(0, p.length - 1) : Math.min(kbIdx, Math.max(0, p.length - 1));
      var xy = p.length ? cardXY(n, idx) : slotXY(n); kbIdx = idx;
      var h = L.ch; if (n[0] === 't' && p.length) h = L.ch + (p.length - 1 - idx) * L.dyU;
      kf.style.width = L.cw + 'px'; kf.style.height = h + 'px'; kf.style.transform = 'translate(' + xy[0] + 'px,' + xy[1] + 'px)';
    }

    function buildCard(c) {
      var e = mk('div', 'card' + (red(c.s) ? ' red' : '') + (c.r > 10 ? ' court' : '')); e.dataset.id = c.id;
      var f = mk('div', 'face'), b = mk('div', 'back');
      ['tl', 'br'].forEach(function (pos) {
        var cn = mk('span', 'cn ' + pos); var t = mk('span'); t.textContent = RANKS[c.r]; cn.appendChild(t); cn.appendChild(svgUse(SUITS[c.s])); f.appendChild(cn);
      });
      if (c.r > 10) { var Lt = mk('span', 'L'); Lt.textContent = RANKS[c.r]; f.appendChild(Lt); }
      f.appendChild(svgUse(SUITS[c.s], 'big')); e.appendChild(f); e.appendChild(b); return e;
    }

    // ---- new game ----
    function newGame() {
      clearHint(); over = false; busy = false; sel = null; history = []; moves = 0; cancelAnimationFrame(cascadeRaf);
      var old = board.querySelectorAll('.card,.slot'); Array.prototype.forEach.call(old, function (e) { e.remove(); });
      Array.prototype.forEach.call(board.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      els = {}; slots = {};
      var deck = []; for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) deck.push({ id: s * 13 + r - 1, s: s, r: r, up: false });
      for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
      S = { stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []] };
      for (var c = 0; c < 7; c++) for (var k = 0; k <= c; k++) { var cd = deck.pop(); cd.up = k === c; S.tab[c].push(cd); }
      S.stock = deck;
      PILES.forEach(function (n) {
        var sl = mk('div', 'slot'); if (n === 'stock') sl.innerHTML = '<span aria-hidden="true">↻</span>'; if (n[0] === 'f') sl.appendChild(svgUse('spade'));
        board.insertBefore(sl, kf); slots[n] = sl; sl._pile = n;
      });
      for (var id = 0; id < 52; id++) { var card = null; PILES.forEach(function (n) { pile(n).forEach(function (x) { if (x.id === id) card = x; }); }); var el = buildCard(card); board.insertBefore(el, kf); els[id] = el; }
      board.classList.add('noanim'); render(); void board.offsetWidth; board.classList.remove('noanim');
      updStat(); ctx.say('New game dealt');
    }

    // ---- pointer ----
    var down = null, lastTap = { id: -1, t: 0 };
    function boardXY(e) { var r = board.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    board.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || over || busy) return;
      var ce = e.target.closest('.card'), sl = e.target.closest('.slot'); if (!ce && !sl) return;
      board.classList.remove('kb'); clearHint();
      var n = ce ? ce._pile : sl._pile, i = ce ? ce._idx : -1;
      down = { pile: n, idx: i, x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId, drag: null };
      if (ce && pickable(n, i)) {
        var p = pile(n), group = p.slice(i);
        down.drag = group.map(function (c) { var xy = cardXY(n, p.indexOf(c)); return { el: els[c.id], x: xy[0], y: xy[1], c: c }; });
      }
      window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onCancel);
    });
    function onMove(e) {
      if (!down) return; var dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.moved) { if (!down.drag || Math.hypot(dx, dy) < 7) return; down.moved = true; down.drag.forEach(function (d, k) { d.el.classList.add('dragging'); d.el.style.zIndex = 2000 + k; }); }
      down.drag.forEach(function (d) { d.el.style.transform = 'translate(' + (d.x + dx) + 'px,' + (d.y + dy) + 'px)'; });
      e.preventDefault();
    }
    function cleanup() { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onCancel); }
    function onCancel() { cleanup(); if (down && down.moved) render(); down = null; }
    function onUp(e) {
      cleanup(); var d = down; down = null; if (!d) return;
      if (d.moved) {
        var dx = e.clientX - d.x, dy = e.clientY - d.y, first = d.drag[0], rx = first.x + dx, ry = first.y + dy, best = null, bestA = 0;
        ['f0', 'f1', 'f2', 'f3', 't0', 't1', 't2', 't3', 't4', 't5', 't6'].forEach(function (n) {
          if (!canDrop(d.pile, d.idx, n)) return;
          var p = pile(n), xy = p.length ? cardXY(n, p.length - 1) : slotXY(n);
          var ox = Math.max(0, Math.min(rx + L.cw, xy[0] + L.cw) - Math.max(rx, xy[0])), oy = Math.max(0, Math.min(ry + L.ch, xy[1] + L.ch) - Math.max(ry, xy[1]));
          var a = ox * oy; if (a > bestA) { bestA = a; best = n; }
        });
        if (best && bestA > L.cw * L.ch * 0.12) doMove(d.pile, d.idx, best); else { ctx.sfx('bad'); render(); }
        return;
      }
      tap(d.pile, d.idx);
    }
    function tap(n, i) {
      if (n === 'stock') { draw(); return; }
      var now = Date.now(), p = pile(n), id = i >= 0 && p[i] ? p[i].id : -2;
      if (i >= 0 && i === p.length - 1 && id === lastTap.id && now - lastTap.t < 420) { lastTap = { id: -1, t: 0 }; if (autoFound(n)) return; }
      lastTap = { id: id, t: now };
      if (sel && sel.pile !== n && canDrop(sel.pile, sel.idx, n)) { doMove(sel.pile, sel.idx, n); return; }
      if (i >= 0 && pickable(n, i)) { sel = (sel && sel.pile === n && sel.idx === i) ? null : { pile: n, idx: i }; ctx.sfx('tap'); } else sel = null;
      render();
    }

    // ---- keyboard ----
    board.addEventListener('focus', function () { if (board.matches(':focus-visible')) { board.classList.add('kb'); announceKb(); } });
    board.addEventListener('blur', function () { board.classList.remove('kb'); });
    function announceKb() {
      var n = PILES[kbPile], p = pile(n), t = p[Math.min(kbIdx, p.length - 1)];
      var label = n === 'stock' ? 'Stock, ' + p.length + ' cards' : n === 'waste' ? 'Waste' : n[0] === 'f' ? 'Foundation ' + (+n[1] + 1) : 'Column ' + (+n[1] + 1);
      ctx.say(label + (p.length ? ', ' + (t.up ? cardName(t) : 'face down card') + (n[0] === 't' ? ', ' + p.length + ' cards' : '') : ', empty') + (sel ? '. Holding ' + cardName(pile(sel.pile)[sel.idx]) : ''));
    }
    board.addEventListener('keydown', function (e) {
      if (over || busy) return; var k = e.key, n = PILES[kbPile], p = pile(n);
      board.classList.add('kb');
      if (k === 'ArrowRight') { kbPile = (kbPile + 1) % PILES.length; kbIdx = 9999; }
      else if (k === 'ArrowLeft') { kbPile = (kbPile + PILES.length - 1) % PILES.length; kbIdx = 9999; }
      else if (k === 'ArrowUp' && n[0] === 't') { var lo = 0; while (lo < p.length && !p[lo].up) lo++; kbIdx = Math.max(lo, Math.min(kbIdx, p.length - 1) - 1); }
      else if (k === 'ArrowDown' && n[0] === 't') { kbIdx = Math.min(p.length - 1, kbIdx + 1); }
      else if (k === 'Enter' || k === ' ') {
        if (n === 'stock') draw();
        else if (sel && sel.pile !== n && canDrop(sel.pile, sel.idx, n)) doMove(sel.pile, sel.idx, n);
        else if (sel && sel.pile === n) { sel = null; render(); ctx.say('Put down'); }
        else if (pickable(n, Math.min(kbIdx, p.length - 1))) { sel = { pile: n, idx: Math.min(kbIdx, p.length - 1) }; render(); ctx.say('Holding ' + cardName(p[sel.idx])); }
        else ctx.say('Nothing to pick up here');
        e.preventDefault(); return;
      }
      else if (k === 'd' || k === 'D') { draw(); e.preventDefault(); return; }
      else if (k === 'f' || k === 'F') { if (n !== 'stock' && !autoFound(n)) ctx.say('That card can’t go to a foundation'); e.preventDefault(); return; }
      else if (k === 'h' || k === 'H') { hint(); e.preventDefault(); return; }
      else if (k === 'u' || k === 'U') { undo(); e.preventDefault(); return; }
      else if (k === 'Escape' && sel) { sel = null; render(); e.stopPropagation(); e.preventDefault(); return; }
      else return;
      e.preventDefault(); placeKF(); announceKb();
    });

    // ---- win ----
    var cascadeRaf = 0;
    function win() {
      over = true; wins++; ctx.set('wins', wins); updStat(); ctx.sfx('win'); ctx.say('You won. Everyone is fed.');
      var again = function () { newGame(); };
      var finish = function () { ctx.endCard({ title: 'Everyone’s fed.', text: 'Cleared in ' + moves + ' moves. Wins on this device: ' + wins + '.', buttons: [{ label: 'Deal again', primary: true, fn: again }] }); };
      if (ctx.reduced) { finish(); return; }
      var flyers = [], r = board.getBoundingClientRect(), W = L.W, H = parseFloat(board.style.height);
      for (var r2 = 13; r2 >= 1; r2--) for (var f = 0; f < 4; f++) { var c = S.found[f][r2 - 1]; if (c) flyers.push({ el: els[c.id], x: px(3 + f), y: L.pad, vx: (Math.random() < .5 ? -1 : 1) * (1.6 + Math.random() * 2.6), vy: -Math.random() * 6, start: flyers.length * 5 }); }
      flyers.forEach(function (o) { o.el.style.transition = 'none'; o.el.style.zIndex = 3000 - o.start; });
      var tick = 0, t0 = Date.now();
      (function loop() {
        tick++; var alive = 0;
        flyers.forEach(function (o) {
          if (tick < o.start) return;
          o.vy += 0.55; o.x += o.vx; o.y += o.vy;
          if (o.y + L.ch > H) { o.y = H - L.ch; o.vy *= -0.72; }
          if (o.x > -L.cw * 1.2 && o.x < W + L.cw * 0.2) alive++;
          o.el.style.transform = 'translate(' + o.x + 'px,' + o.y + 'px)';
        });
        if ((alive || tick < flyers.length * 5) && Date.now() - t0 < 6500) cascadeRaf = requestAnimationFrame(loop); else finish();
      })();
    }

    if (window.__BG_TEST) window.__sol = { get S() { return S; }, set S(v) { S = v; }, after: after, render: render, pile: pile, els: function () { return els; }, findMove: findMove, moves: function () { return moves; }, setOver: function (v) { over = v; } };
    // ---- boot ----
    newGame();
    var ro = null;
    try { ro = new ResizeObserver(function () { if (S && !over) render(); }); ro.observe(root); } catch (e) {}
    return { newGame: newGame, destroy: function () { cancelAnimationFrame(cascadeRaf); clearHint(); cleanup(); if (ro) ro.disconnect(); } };
  }

  BakeryGames.register({
    id: 'solitaire', title: 'Table Solitaire', tag: 'Cards · untimed', blurb: 'Classic Klondike on green baize. Draw one or three, unlimited undo, a hint when you want one.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><g transform="rotate(-10 40 40)"><rect x="18" y="12" width="46" height="62" rx="6" fill="#f6e7c8" stroke="#c9ad78"/><text x="26" y="34" font-family="Georgia" font-size="20" font-weight="700" fill="#2a1a10">A</text><use href="#s-spade" x="24" y="38" width="22" height="22" style="fill:#2a1a10"/></g><g transform="rotate(8 80 40)"><rect x="56" y="10" width="46" height="62" rx="6" fill="#f6e7c8" stroke="#c9ad78"/><text x="64" y="32" font-family="Georgia" font-size="20" font-weight="700" fill="#b3452a">Q</text><use href="#s-heart" x="62" y="36" width="22" height="22" style="fill:#b3452a"/></g></svg>',
    help: '<p>Build four foundation piles from Ace up to King, one suit each. Tableau columns build down in alternating colours.</p><ul><li><b>Drag</b> a card or run of cards, or <b>tap</b> a card then tap where it goes.</li><li><b>Double-tap</b> a card to send it to a foundation.</li><li>Tap the stock to draw. Tap the empty stock to turn the waste over again.</li><li>Only a King can fill an empty column.</li><li><b>Keyboard:</b> arrows move, Enter picks up or drops, D draws, F foundation, H hint, U undo.</li></ul><p>There is no clock. Undo is unlimited. Draw 1 is gentler; Draw 3 is the classic.</p>',
    mount: mount
  });
})();

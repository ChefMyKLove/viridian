/* Bauble Blocks: place four pieces on a 10x10 board, clear full rows and columns. Original code and art.
   Drag a piece, or tap it and then tap the board. Keyboard: 1-4 pick a piece, R or right-click turns it, arrows move, Enter places, U undo. */
(function () {
  'use strict';
  var N = 10, TRAY = 4;
  var COLORS = ['#e8a33a', '#b8522c', '#5b7fa6', '#7d9a52', '#d9c391'];
  // rows of cells separated by "|"; '#' is filled
  var SHAPES = ['#', '##', '#|#', '###', '#|#|#', '####', '#|#|#|#', '#####', '#|#|#|#|#',
    '##|##', '###|###|###', '#.|##', '.#|##', '##|#.', '##|.#', '#..|###', '..#|###', '###|#..', '###|..#',
    '###|.#.', '.#.|###', '#.|##|#.', '.#|##|.#', '##.|.##', '.##|##.', '###|#.#|###',
    '.#.|###|.#.', '#.#|###', '#..|##.|###', '####|#..#|#..#|####', '###|.#.|.#.'].map(function (s) {
    var rows = s.split('|'), cells = [];
    rows.forEach(function (row, r) { row.split('').forEach(function (ch, c) { if (ch === '#') cells.push([r, c]); }); });
    return { cells: cells, h: rows.length, w: rows[0].length };
  });

  var CSS = '\
.bb-wrap{display:flex;flex-direction:column;align-items:center;gap:14px;user-select:none;-webkit-user-select:none}\
.bb-board{position:relative;display:grid;grid-template-columns:repeat(10,var(--cs));grid-auto-rows:var(--cs);padding:6px;border-radius:14px;\
 background:linear-gradient(180deg,#3a2415,#22130a);border:2px solid #6b4423;box-shadow:inset 0 0 40px rgba(0,0,0,.55),0 6px 20px rgba(0,0,0,.5);outline:none;touch-action:manipulation}\
.bb-board:focus-visible{outline:3px solid #ffd37a;outline-offset:2px}\
.bb-cell{box-sizing:border-box;margin:1px;border-radius:6px;background:rgba(246,231,200,.06);cursor:pointer}\
.bb-cell.f,.bb-cell.ghost,.bb-sq{background:radial-gradient(circle at 35% 28%,rgba(255,255,255,.65),transparent 45%),var(--c);box-shadow:inset 0 -3px 6px rgba(0,0,0,.35)}\
.bb-cell.ghost{opacity:.45}\
.bb-cell.bad{background:rgba(255,90,70,.35)}\
.bb-cell.cur{outline:3px solid #ffd37a;outline-offset:-3px}\
.bb-cell.gone{animation:bbgone .3s ease-in forwards}\
@keyframes bbgone{40%{transform:scale(1.18);filter:brightness(1.8)}100%{transform:scale(.1);opacity:0}}\
.bb-tray{display:flex;gap:10px;justify-content:center;width:100%}\
.bb-slot{flex:1;max-width:130px;height:112px;display:grid;place-items:center;border-radius:12px;background:rgba(246,231,200,.06);border:2px solid rgba(232,176,74,.25);cursor:grab;touch-action:none;padding:0}\
.bb-slot[aria-pressed=true]{border-color:#f2a93b;background:rgba(242,169,59,.18)}\
.bb-slot:focus-visible{outline:3px solid #ffd37a;outline-offset:2px}\
.bb-slot:disabled{opacity:.25;cursor:default}\
.bb-slot.nofit{opacity:.45}\
.bb-piece{display:grid;gap:2px;pointer-events:none}\
.bb-sq{border-radius:4px}\
.bb-drag{position:fixed;left:0;top:0;pointer-events:none;z-index:10001;opacity:.9}\
@media (prefers-reduced-motion:reduce){.bb-cell.gone{animation:none;opacity:0}}';
  function injectCss() { if (document.getElementById('bb-css')) return; var s = document.createElement('style'); s.id = 'bb-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- pure rules (also exercised by the test) ----
  function fits(grid, shape, r, c) {
    return shape.cells.every(function (p) { var y = r + p[0], x = c + p[1]; return y >= 0 && y < N && x >= 0 && x < N && grid[y][x] === null; });
  }
  function anyFit(grid, shape) {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (fits(grid, shape, r, c)) return true;
    return false;
  }
  function fullLines(grid) {
    var rows = [], cols = [];
    for (var i = 0; i < N; i++) {
      if (grid[i].every(function (v) { return v !== null; })) rows.push(i);
      if (grid.every(function (row) { return row[i] !== null; })) cols.push(i);
    }
    return { rows: rows, cols: cols };
  }

  // a quarter turn clockwise
  function rotate(s) {
    return { cells: s.cells.map(function (q) { return [q[1], s.h - 1 - q[0]]; }), w: s.h, h: s.w };
  }
  // a piece is only stuck if it fits nowhere in any of its four turns
  function anyTurnFits(grid, shape) {
    for (var i = 0; i < 4; i++, shape = rotate(shape)) if (anyFit(grid, shape)) return true;
    return false;
  }

  function pieceEl(p, size) {
    var el = mk('span', 'bb-piece');
    el.style.gridTemplateColumns = 'repeat(' + p.shape.w + ',' + size + 'px)';
    el.style.gridAutoRows = size + 'px';
    p.shape.cells.forEach(function (cell) {
      var sq = mk('span', 'bb-sq'); sq.style.setProperty('--c', COLORS[p.color]);
      sq.style.gridRow = cell[0] + 1; sq.style.gridColumn = cell[1] + 1; el.appendChild(sq);
    });
    return el;
  }

  function mount(root, ctx) {
    injectCss();
    var grid, tray, score, best = ctx.get('best', 0), sel, cur, history, cs = 40, drag = null, over, timer = 0;
    var stat = ctx.stat(); ctx.grow(); var turnBtn = ctx.button('Rotate', turn); var undoBtn = ctx.button('Undo', undo);
    var wrap = mk('div', 'bb-wrap'), board = mk('div', 'bb-board'), trayEl = mk('div', 'bb-tray');
    board.tabIndex = 0; board.setAttribute('role', 'application'); board.setAttribute('aria-label', 'Board, 10 by 10. Pick a piece with 1, 2, 3 or 4, move with the arrows, Enter places it.');
    var cells = [];
    for (var i = 0; i < N * N; i++) { var d = mk('div', 'bb-cell'); d.dataset.i = i; board.appendChild(d); cells.push(d); }
    wrap.appendChild(board); wrap.appendChild(trayEl); root.appendChild(wrap);

    function layout() {
      var box = ctx.inner();
      cs = Math.max(30, Math.min(document.fullscreenElement ? 90 : 56, Math.floor(Math.min(box.w - 20, box.h - 150) / N)));
      board.style.setProperty('--cs', cs + 'px');
    }
    function deal() { var t = []; for (var k = 0; k < TRAY; k++) t.push(random()); return t; }
    function random() { return { shape: SHAPES[Math.floor(Math.random() * SHAPES.length)], color: Math.floor(Math.random() * COLORS.length) }; }
    function pickFirst() { for (var k = 0; k < TRAY; k++) if (tray[k]) { sel = k; return; } }
    function paint() {
      cells.forEach(function (el, i) {
        var v = grid[Math.floor(i / N)][i % N];
        el.className = 'bb-cell' + (v === null ? '' : ' f');
        if (v === null) el.style.removeProperty('--c'); else el.style.setProperty('--c', COLORS[v]);
      });
    }
    function renderTray() {
      trayEl.innerHTML = '';
      tray.forEach(function (p, k) {
        var b = mk('button', 'bb-slot'); b.type = 'button'; b.dataset.k = k;
        b.setAttribute('aria-pressed', String(!!p && sel === k));
        if (!p) { b.disabled = true; b.setAttribute('aria-label', 'Piece ' + (k + 1) + ', used'); }
        else {
          var fit = anyTurnFits(grid, p.shape); if (!fit) b.classList.add('nofit');
          b.setAttribute('aria-label', 'Piece ' + (k + 1) + ': ' + p.shape.cells.length + ' squares, ' + p.shape.w + ' wide, ' + p.shape.h + ' tall' + (fit ? '' : ', does not fit'));
          b.appendChild(pieceEl(p, Math.min(20, Math.floor(64 / Math.max(p.shape.w, p.shape.h)))));
        }
        trayEl.appendChild(b);
      });
    }
    function render() { paint(); renderTray(); stat.innerHTML = 'Score <b>' + score + '</b> · Best <b>' + best + '</b>'; undoBtn.disabled = !history.length; }
    function clearEnd() { var end = root.querySelector('.bg-end'); if (end) end.remove(); }
    function newGame() {
      clearTimeout(timer); clearEnd();
      grid = []; for (var r = 0; r < N; r++) grid.push(new Array(N).fill(null));
      tray = deal(); score = 0; sel = 0; cur = { r: 3, c: 3 }; history = []; over = false;
      layout(); render();
    }
    function preview(r, c) {
      paint(); var p = tray[sel]; if (!p || over) return;
      var ok = fits(grid, p.shape, r, c);
      p.shape.cells.forEach(function (q) {
        var y = r + q[0], x = c + q[1]; if (y < 0 || y >= N || x < 0 || x >= N) return;
        var el = cells[y * N + x];
        if (ok) { el.classList.add('ghost'); el.style.setProperty('--c', COLORS[p.color]); } else el.classList.add('bad');
      });
    }
    // top-left so that the piece sits around the tapped square and stays on the board
    function anchor(r, c, shape) {
      return { r: Math.max(0, Math.min(N - shape.h, r - Math.floor((shape.h - 1) / 2))), c: Math.max(0, Math.min(N - shape.w, c - Math.floor((shape.w - 1) / 2))) };
    }
    function place(r, c) {
      var p = tray[sel]; if (!p || over) return;
      if (!fits(grid, p.shape, r, c)) { ctx.sfx('bad'); ctx.say('That piece does not fit there'); paint(); return; }
      history.push(JSON.stringify({ grid: grid, tray: tray, score: score }));
      if (history.length > 60) history.shift();
      p.shape.cells.forEach(function (q) { grid[r + q[0]][c + q[1]] = p.color; });
      score += p.shape.cells.length; tray[sel] = null; ctx.sfx('place');
      var lines = fullLines(grid), n = lines.rows.length + lines.cols.length, gone = {};
      lines.rows.forEach(function (y) { for (var x = 0; x < N; x++) gone[y * N + x] = 1; });
      lines.cols.forEach(function (x) { for (var y = 0; y < N; y++) gone[y * N + x] = 1; });
      paint();
      if (n) {
        Object.keys(gone).forEach(function (k) { cells[k].classList.add('gone'); grid[Math.floor(k / N)][k % N] = null; });
        score += n * n * 10; ctx.sfx('pop', n * 4);
        ctx.say(n === 1 ? 'Cleared a line' : 'Cleared ' + n + ' lines');
      }
      if (score > best) { best = score; ctx.set('best', best); }
      if (tray.every(function (t) { return !t; })) tray = deal();
      pickFirst();
      clearTimeout(timer);
      if (n && !ctx.reduced) timer = setTimeout(finishTurn, 320); else finishTurn();
    }
    function finishTurn() {
      render();
      var stuck = tray.every(function (t) { return !t || !anyTurnFits(grid, t.shape); });
      if (!stuck) return;
      over = true; ctx.sfx('bad'); ctx.say('No piece fits');
      ctx.endCard({ title: 'No room left', text: 'Score ' + score + '. None of these pieces fit.', buttons: [
        { label: 'New game', primary: true, fn: newGame }, { label: 'Undo one', fn: undo }] });
    }
    function undo() {
      if (!history.length) return;
      clearTimeout(timer); clearEnd();
      var s = JSON.parse(history.pop());
      grid = s.grid; score = s.score; tray = s.tray;
      over = false; pickFirst(); render(); ctx.say('Undid last piece');
    }

    // turn the chosen piece (Rotate button, R key, or right-click)
    function turn() {
      var p = tray[sel]; if (!p || over) return;
      p.shape = rotate(p.shape); ctx.sfx('tap'); paint(); renderTray();
      ctx.say('Turned. Now ' + p.shape.w + ' wide, ' + p.shape.h + ' tall');
    }
    board.addEventListener('contextmenu', function (e) {
      e.preventDefault(); if (drag) return; turn();
      var at = cellAt(e); if (at && tray[sel]) { var a = anchor(at.r, at.c, tray[sel].shape); preview(a.r, a.c); }
    });
    trayEl.addEventListener('contextmenu', function (e) {
      e.preventDefault(); // also stops the long-press menu on phones
      var b = e.target.closest('.bb-slot'); if (!b || b.disabled || e.button !== 2) return;
      sel = +b.dataset.k; turn();
    });

    // ---- tap the board ----
    function cellAt(e) { var el = e.target.closest('.bb-cell'); if (!el) return null; var i = +el.dataset.i; return { r: Math.floor(i / N), c: i % N }; }
    board.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse' || drag || !tray[sel]) return; var at = cellAt(e); if (at) { var a = anchor(at.r, at.c, tray[sel].shape); preview(a.r, a.c); } });
    board.addEventListener('pointerleave', function () { if (!drag && !over) paint(); });
    board.addEventListener('click', function (e) { var at = cellAt(e); if (!at || !tray[sel]) return; var a = anchor(at.r, at.c, tray[sel].shape); place(a.r, a.c); });
    board.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === '1' || k === '2' || k === '3' || k === '4') { if (tray[+k - 1]) { sel = +k - 1; renderTray(); } }
      else if (k === 'ArrowUp') cur.r = Math.max(0, cur.r - 1);
      else if (k === 'ArrowDown') cur.r = Math.min(N - 1, cur.r + 1);
      else if (k === 'ArrowLeft') cur.c = Math.max(0, cur.c - 1);
      else if (k === 'ArrowRight') cur.c = Math.min(N - 1, cur.c + 1);
      else if (k === 'u' || k === 'U') { undo(); e.preventDefault(); return; }
      else if (k === 'r' || k === 'R') { turn(); e.preventDefault(); return; }
      else if (k !== 'Enter' && k !== ' ') return;
      e.preventDefault();
      if (!tray[sel]) return;
      var s = tray[sel].shape; cur.r = Math.min(cur.r, N - s.h); cur.c = Math.min(cur.c, N - s.w);
      if (k === 'Enter' || k === ' ') place(cur.r, cur.c);
      else { preview(cur.r, cur.c); cells[cur.r * N + cur.c].classList.add('cur'); ctx.say('Row ' + (cur.r + 1) + ', column ' + (cur.c + 1) + (fits(grid, s, cur.r, cur.c) ? ', fits' : ', does not fit')); }
    });

    // ---- drag a piece from the tray ----
    function dropCell(e) {
      var r = board.getBoundingClientRect(), s = tray[drag.k].shape, lift = e.pointerType === 'mouse' ? 0 : 70;
      var left = e.clientX - s.w * cs / 2, top = e.clientY - s.h * cs / 2 - lift;
      drag.el.style.transform = 'translate(' + left + 'px,' + top + 'px)';
      return { c: Math.round((left - r.left - 8) / cs), r: Math.round((top - r.top - 8) / cs) };
    }
    function endDrag() { if (drag && drag.el) drag.el.remove(); drag = null; }
    trayEl.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('.bb-slot'); if (!b || b.disabled || over || e.button !== 0) return;
      drag = { k: +b.dataset.k, x: e.clientX, y: e.clientY, el: null };
      try { trayEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    trayEl.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.el) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 8) return;
        sel = drag.k; drag.el = pieceEl(tray[sel], cs - 2); drag.el.classList.add('bb-drag'); document.body.appendChild(drag.el);
      }
      var at = dropCell(e); preview(at.r, at.c);
    });
    trayEl.addEventListener('pointerup', function (e) {
      if (!drag) return;
      if (!drag.el) { sel = drag.k; endDrag(); renderTray(); return; }
      var at = dropCell(e); endDrag(); renderTray();
      if (fits(grid, tray[sel].shape, at.r, at.c)) place(at.r, at.c); else paint();
    });
    trayEl.addEventListener('pointercancel', function () { endDrag(); paint(); });
    // keyboard activation of a tray button (pointer taps are handled above)
    trayEl.addEventListener('click', function (e) { var b = e.target.closest('.bb-slot'); if (b && !b.disabled && e.detail === 0) { sel = +b.dataset.k; renderTray(); board.focus(); } });

    newGame();
    var ro = null; try { ro = new ResizeObserver(function () { layout(); }); ro.observe(root); } catch (e) {}
    return { newGame: newGame, destroy: function () { clearTimeout(timer); endDrag(); if (ro) ro.disconnect(); } };
  }

  BakeryGames.register({
    id: 'bauble-blocks', title: 'Bauble Blocks', tag: 'Puzzle · untimed', blurb: 'Fit four pieces at a time and fill rows and columns to clear them.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><g stroke="#2b1a0b" stroke-width="1"><path fill="#e8a33a" d="M20 20h18v18H20zM20 38h18v18H20zM38 38h18v18H38z"/><path fill="#5b7fa6" d="M62 20h18v18H62zM80 20h18v18H80z"/><path fill="#7d9a52" d="M62 38h18v18H62zM80 38h18v18H80z"/></g></svg>',
    help: '<p>Place the four pieces anywhere they fit. Fill a whole row or column to clear it. When all four are placed, you get four more.</p><ul><li><b>Drag</b> a piece onto the board, or <b>tap</b> a piece and then tap a square.</li><li>Clearing two or more lines at once scores much more.</li><li><b>Turn a piece:</b> pick it, then press <b>Rotate</b>, or right-click it.</li><li><b>Keyboard:</b> 1, 2, 3, 4 pick a piece, R rotates, arrows move, Enter places, U undo.</li></ul><p>There is no clock, and undo is there whenever you want it.</p>',
    rules: { fits: fits, anyFit: anyFit, rotate: rotate, anyTurnFits: anyTurnFits, fullLines: fullLines, shapes: SHAPES },
    mount: mount
  });
})();

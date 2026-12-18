/* Four in a Row: drop discs, line up four. Against the computer (relaxed or sharp) or two people on one device. Original code and art.
   Keyboard: left and right move between columns, Enter or Space drops, 1-7 drop in that column, U undo. */
(function () {
  'use strict';
  var COLS = 7, ROWS = 6;
  var CSS = '\
.c4-wrap{display:flex;flex-direction:column;align-items:center;gap:10px;user-select:none;-webkit-user-select:none}\
.c4-board{display:grid;grid-template-columns:repeat(7,var(--cs));gap:0;padding:8px;border-radius:16px;background:linear-gradient(180deg,#5a3a20,#3a2413);\
 border:2px solid #7a5230;box-shadow:inset 0 0 30px rgba(0,0,0,.5),0 8px 22px rgba(0,0,0,.5)}\
.c4-col{all:unset;box-sizing:border-box;display:flex;flex-direction:column;cursor:pointer;border-radius:10px;touch-action:manipulation}\
.c4-col:hover:not(:disabled) .c4-cell.e{background:rgba(246,231,200,.14)}\
.c4-col:focus-visible{outline:3px solid #ffd37a;outline-offset:1px}\
.c4-col[aria-disabled=true]{cursor:default}\
.c4-cell{box-sizing:border-box;width:var(--cs);height:var(--cs);padding:calc(var(--cs)*.07);display:grid;place-items:center}\
.c4-cell>i{display:block;width:100%;height:100%;border-radius:50%;background:rgba(10,5,2,.55);box-shadow:inset 0 3px 6px rgba(0,0,0,.6)}\
.c4-cell.a>i{background:radial-gradient(circle at 35% 30%,#ffd37a,#e8a33a 55%,#b9741a);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 1px 2px rgba(0,0,0,.5)}\
.c4-cell.s>i{background:radial-gradient(circle at 35% 30%,#a7c0dc,#5f84a8 55%,#3d5c7e);box-shadow:inset 0 -3px 6px rgba(0,0,0,.3),0 1px 2px rgba(0,0,0,.5);position:relative}\
.c4-cell.s>i:after{content:"";position:absolute;inset:26%;border-radius:50%;border:3px solid rgba(20,30,45,.55)}\
.c4-cell.a>i:after{content:"";position:absolute;inset:38%;border-radius:50%;background:rgba(120,70,10,.35)}\
.c4-cell.a>i{position:relative}\
.c4-cell.win>i{outline:4px solid #fff6d8;outline-offset:-2px;animation:c4pulse .9s ease-in-out infinite alternate}\
.c4-cell.drop>i{animation:c4fall calc(.12s + var(--fall)*.05s) cubic-bezier(.5,0,.9,.6)}\
@keyframes c4fall{from{transform:translateY(calc(var(--fall)*-1*var(--cs)));opacity:.4}to{transform:none;opacity:1}}\
@keyframes c4pulse{to{filter:brightness(1.35)}}\
.c4-key{display:flex;gap:14px;align-items:center;color:var(--cream2);font-size:.9rem}\
.c4-key span{display:inline-flex;align-items:center;gap:6px}\
.c4-key i{display:inline-block;width:18px;height:18px;border-radius:50%}\
@media (prefers-reduced-motion:reduce){.c4-cell.drop>i,.c4-cell.win>i{animation:none}}';
  function injectCss() { if (document.getElementById('c4-css')) return; var s = document.createElement('style'); s.id = 'c4-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- pure rules (also exercised by the test). grid[r][c]: 0 empty, 1 amber, 2 blue; r = 0 is the top row ----
  function newGrid() { var g = []; for (var r = 0; r < ROWS; r++) g.push(new Array(COLS).fill(0)); return g; }
  function dropRow(g, c) { for (var r = ROWS - 1; r >= 0; r--) if (g[r][c] === 0) return r; return -1; }
  function drop(g, c, p) { var r = dropRow(g, c); if (r >= 0) g[r][c] = p; return r; }
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  function winner(g) {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var p = g[r][c]; if (!p) continue;
      for (var d = 0; d < 4; d++) {
        var dr = DIRS[d][0], dc = DIRS[d][1], cells = [[r, c]], k;
        for (k = 1; k < 4; k++) {
          var y = r + dr * k, x = c + dc * k;
          if (y < 0 || y >= ROWS || x < 0 || x >= COLS || g[y][x] !== p) break;
          cells.push([y, x]);
        }
        if (cells.length === 4) return { p: p, cells: cells };
      }
    }
    return null;
  }
  function isFull(g) { return g[0].every(function (v) { return v !== 0; }); }

  // ---- the computer ----
  var ORDER = [3, 2, 4, 1, 5, 0, 6];
  function score(g, me) {
    var s = 0, opp = 3 - me, r, c, d, k;
    for (r = 0; r < ROWS; r++) if (g[r][3] === me) s += 3; else if (g[r][3] === opp) s -= 3;
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) for (d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], ye = r + dr * 3, xe = c + dc * 3;
      if (ye < 0 || ye >= ROWS || xe < 0 || xe >= COLS) continue;
      var mine = 0, theirs = 0;
      for (k = 0; k < 4; k++) { var v = g[r + dr * k][c + dc * k]; if (v === me) mine++; else if (v === opp) theirs++; }
      if (mine && theirs) continue;
      if (mine === 3) s += 5; else if (mine === 2) s += 2;
      if (theirs === 3) s -= 4; else if (theirs === 2) s -= 1;
    }
    return s;
  }
  function search(g, depth, alpha, beta, turn, me) {
    var w = winner(g);
    if (w) return (w.p === me ? 1 : -1) * (100000 + depth);
    if (isFull(g)) return 0;
    if (depth === 0) return score(g, me);
    var best = turn === me ? -Infinity : Infinity;
    for (var i = 0; i < COLS; i++) {
      var c = ORDER[i], r = drop(g, c, turn); if (r < 0) continue;
      var v = search(g, depth - 1, alpha, beta, 3 - turn, me);
      g[r][c] = 0;
      if (turn === me) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }
  // relaxed: looks two moves ahead and sometimes just plays; sharp: looks six ahead. Both always take a win when it is there.
  function pickMove(g, me, level) {
    var open = ORDER.filter(function (c) { return g[0][c] === 0; });
    if (!open.length) return -1;
    var i, r;
    for (i = 0; i < open.length; i++) { r = drop(g, open[i], me); var win = winner(g); g[r][open[i]] = 0; if (win) return open[i]; }
    if (level === 'relaxed' && Math.random() < 0.3) return open[Math.floor(Math.random() * open.length)];
    var depth = level === 'sharp' ? 6 : 2, best = -Infinity, pick = open[0];
    for (i = 0; i < open.length; i++) {
      var c = open[i]; r = drop(g, c, me);
      var v = search(g, depth - 1, -Infinity, Infinity, 3 - me, me) + (level === 'relaxed' ? Math.random() * 4 : 0);
      g[r][c] = 0;
      if (v > best) { best = v; pick = c; }
    }
    return pick;
  }

  function mount(root, ctx) {
    injectCss();
    var opp = ctx.get('opp', 'cpu'), level = ctx.get('level', 'relaxed');
    var grid, turn, moves, over, busy, token = 0, alive = true, focusCol = 3;
    var wrap = mk('div', 'c4-wrap'), board = mk('div', 'c4-board'), key = mk('div', 'c4-key');
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Four in a Row board, 7 columns by 6 rows. Left and right move between columns, Enter drops a disc, 1 to 7 drop in that column, U undo.');
    key.innerHTML = '<span><i style="background:#e8a33a"></i>Amber</span><span><i style="background:#5f84a8;box-shadow:inset 0 0 0 4px #5f84a8,inset 0 0 0 7px #1c2a3b"></i>Blue, with a ring</span>';
    wrap.appendChild(board); wrap.appendChild(key); root.appendChild(wrap);

    var colEls = [], cellEls = [];
    for (var c = 0; c < COLS; c++) {
      var col = mk('button', 'c4-col'); col.type = 'button'; col.dataset.c = c;
      var cs = [];
      for (var r = 0; r < ROWS; r++) { var cell = mk('span', 'c4-cell e'); cell.appendChild(document.createElement('i')); col.appendChild(cell); cs.push(cell); }
      board.appendChild(col); colEls.push(col); cellEls.push(cs);
    }

    ctx.seg('Opponent', [{ label: 'Computer', value: 'cpu' }, { label: 'Two players', value: 'two' }], opp, function (v) { opp = v; ctx.set('opp', v); newGame(); });
    var lvlSeg = ctx.seg('Level', [{ label: 'Relaxed', value: 'relaxed' }, { label: 'Sharp', value: 'sharp' }], level, function (v) { level = v; ctx.set('level', v); newGame(); });
    var status = ctx.stat();
    ctx.grow();
    var bUndo = ctx.button('Undo', undo);

    function who(p) { return opp === 'two' ? (p === 1 ? 'Amber' : 'Blue') : (p === 1 ? 'You' : 'The computer'); }
    function names() { return opp === 'two' ? ['Amber', 'Blue'] : ['You (amber)', 'The computer (blue)']; }
    function layout() {
      var sz = ctx.inner(), w = Math.max(sz.w, 280), h = Math.max(sz.h, 300);
      var cs = Math.floor(Math.min((w - 24) / COLS, (h - 150) / ROWS, 88));
      wrap.style.setProperty('--cs', Math.max(cs, 28) + 'px');
    }
    function setStatus() {
      var t = over ? status.textContent : (opp === 'two' ? who(turn) + "'s turn" : (turn === 1 ? 'Your turn' : 'The computer is thinking'));
      status.textContent = t; ctx.say(t);
    }
    function paint(dropped, win) {
      var winKeys = {}; if (win) win.cells.forEach(function (q) { winKeys[q[0] + ',' + q[1]] = 1; });
      for (var c = 0; c < COLS; c++) {
        var free = grid[0][c] === 0;
        colEls[c].setAttribute('aria-label', 'Column ' + (c + 1) + (free ? ', ' + (grid.filter(function (row) { return row[c] === 0; }).length) + ' free' : ', full'));
        colEls[c].setAttribute('aria-disabled', String(over || !free || (opp === 'cpu' && turn === 2)));
        for (var r = 0; r < ROWS; r++) {
          var v = grid[r][c], el = cellEls[c][r];
          el.className = 'c4-cell ' + (v === 1 ? 'a' : v === 2 ? 's' : 'e') + (winKeys[r + ',' + c] ? ' win' : '');
          if (dropped && dropped.r === r && dropped.c === c && !ctx.reduced) { el.style.setProperty('--fall', r + 1); el.classList.add('drop'); }
        }
      }
      bUndo.disabled = !moves.length || busy;
      lvlSeg.style.display = opp === 'cpu' ? '' : 'none';
    }
    function finish(w) {
      over = true;
      var msg = w ? who(w.p) + (who(w.p) === 'You' ? ' win.' : (opp === 'two' ? ' wins.' : ' wins.')) : 'A full board, and nobody lined up four. A draw.';
      status.textContent = w ? (who(w.p) === 'You' ? 'You win' : who(w.p) + ' wins') : 'A draw';
      ctx.say(msg); ctx.sfx(w && (opp === 'two' || w.p === 1) ? 'win' : 'chime', 1);
      paint(null, w);
      ctx.endCard({ title: w ? (who(w.p) === 'You' ? 'You got four.' : who(w.p) + ' got four.') : 'A draw.', text: w ? 'Four in a row, and the board holds it. Undo is there if you want to try another move.' : 'Every column is full. Nobody loses.',
        buttons: [{ label: 'Play again', primary: true, fn: newGame }, { label: 'Look at the board' }] });
    }
    function play(c) {
      if (over || busy || (opp === 'cpu' && turn === 2)) return;
      var r = drop(grid, c, turn);
      if (r < 0) { ctx.sfx('bad'); ctx.say('That column is full'); return; }
      moves.push({ r: r, c: c, p: turn }); ctx.sfx('place');
      afterMove({ r: r, c: c });
    }
    function afterMove(dropped) {
      var w = winner(grid);
      if (w || isFull(grid)) { busy = false; paint(dropped, w); finish(w); return; }
      turn = 3 - turn; busy = false; setStatus(); paint(dropped);
      if (opp === 'cpu' && turn === 2) cpuMove();
    }
    function cpuMove() {
      var my = ++token; busy = true; paint();
      ctx.sleep(550).then(function () {
        if (!alive || my !== token || over) return;
        var c = pickMove(grid, 2, level), r = drop(grid, c, 2);
        moves.push({ r: r, c: c, p: 2 }); ctx.sfx('place'); busy = false;
        afterMove({ r: r, c: c });
      });
    }
    function undo() {
      if (!moves.length) return;
      token++; busy = false;
      var m = moves.pop(); grid[m.r][m.c] = 0;
      if (opp === 'cpu' && m.p === 2 && moves.length) { var m2 = moves.pop(); grid[m2.r][m2.c] = 0; }
      turn = opp === 'cpu' ? 1 : m.p; over = false;
      var endEl = root.querySelector('.bg-end'); if (endEl) endEl.remove();
      setStatus(); paint(); ctx.say('Took back a move');
    }
    function newGame() {
      token++; grid = newGrid(); turn = 1; moves = []; over = false; busy = false;
      var endEl = root.querySelector('.bg-end'); if (endEl) endEl.remove();
      setStatus(); paint(); layout();
    }

    board.addEventListener('click', function (e) { var b = e.target.closest('.c4-col'); if (b) { focusCol = +b.dataset.c; play(focusCol); } });
    board.addEventListener('keydown', function (e) {
      var k = e.key, b = e.target.closest && e.target.closest('.c4-col'); if (b) focusCol = +b.dataset.c;
      if (k === 'ArrowLeft') focusCol = Math.max(0, focusCol - 1);
      else if (k === 'ArrowRight') focusCol = Math.min(COLS - 1, focusCol + 1);
      else if (k >= '1' && k <= '7') { focusCol = +k - 1; play(focusCol); e.preventDefault(); return; }
      else if (k === 'u' || k === 'U') { undo(); return; }
      else return;
      colEls[focusCol].focus(); e.preventDefault();
    });

    newGame();
    var ro = null; try { ro = new ResizeObserver(layout); ro.observe(root); } catch (e) {}
    setTimeout(function () { try { colEls[3].focus(); } catch (e) {} }, 60);
    return { newGame: newGame, destroy: function () { alive = false; token++; if (ro) ro.disconnect(); } };
  }

  BakeryGames.register({
    id: 'four-in-a-row', title: 'Four in a Row', tag: 'Two players · or the computer', blurb: 'Drop discs and line up four before the other side does.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect x="14" y="8" width="92" height="64" rx="8" fill="#5a3a20" stroke="#2b1a0b"/><g stroke="#2b1a0b" stroke-width="1"><circle cx="34" cy="26" r="9" fill="#1a0f08"/><circle cx="60" cy="26" r="9" fill="#1a0f08"/><circle cx="86" cy="26" r="9" fill="#1a0f08"/><circle cx="34" cy="54" r="9" fill="#e8a33a"/><circle cx="60" cy="54" r="9" fill="#5f84a8"/><circle cx="86" cy="54" r="9" fill="#e8a33a"/></g></svg>',
    help: '<p>Take turns dropping a disc into a column. It falls to the lowest free spot. The first side to get four in a row, across, down or on a diagonal, wins.</p><ul><li><b>Play:</b> tap or click a column, or press 1 to 7. Left and right move between columns and Enter drops.</li><li><b>Computer:</b> Relaxed makes the odd mistake. Sharp looks several moves ahead.</li><li><b>Two players:</b> pass the device back and forth.</li><li>Amber discs are plain and blue ones have a ring, so you never need the colours to tell them apart.</li></ul><p>There is no clock. Undo takes back a move whenever you want it, and a draw is a draw, not a loss.</p>',
    rules: { newGrid: newGrid, dropRow: dropRow, drop: drop, winner: winner, isFull: isFull, pickMove: pickMove, COLS: COLS, ROWS: ROWS },
    mount: mount
  });
})();

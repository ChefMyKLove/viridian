/* Bauble Pop: a tap-to-pop ornament blast game. Original code and art. Five baubles, each with its own mark so colour is never the only cue. */
(function () {
  'use strict';
  var COLS = 8, ROWS = 9;
  var COLORS = [
    { n: 'amber', a: '#ffd27a', b: '#e08e1f', mark: 'stripe', dark: false },
    { n: 'terracotta', a: '#ec9068', b: '#a8421f', mark: 'dots', dark: false },
    { n: 'slate blue', a: '#9dbcd9', b: '#3f6283', mark: 'star', dark: false },
    { n: 'sage', a: '#bcd592', b: '#5f7f3c', mark: 'diamond', dark: false },
    { n: 'pearl', a: '#fff7e2', b: '#cbb68a', mark: 'ring', dark: true }
  ];
  var CSS = '\
.bp-hud{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 auto 8px;max-width:520px;min-height:44px}\
.bp-goals{display:flex;gap:8px;flex-wrap:wrap}\
.bp-goal{display:flex;align-items:center;gap:4px;background:rgba(246,231,200,.08);border:1px solid rgba(232,176,74,.3);border-radius:10px;padding:2px 8px 2px 4px;font-weight:700;font-variant-numeric:tabular-nums}\
.bp-goal svg{width:28px;height:28px}.bp-goal.done{opacity:.55;border-color:#86a35f}\
.bp-nums{display:flex;gap:12px;font-size:.9rem;color:var(--cream2)}.bp-nums b{color:var(--amber);font-size:1.15rem;font-variant-numeric:tabular-nums}\
.bp-wrap{display:flex;justify-content:center}\
.bp-board{flex:none;position:relative;outline:none;touch-action:manipulation;user-select:none;-webkit-user-select:none;border-radius:16px;overflow:hidden;\
 background:radial-gradient(ellipse at 50% 0,rgba(242,169,59,.3),transparent 65%),linear-gradient(180deg,#3a2415,#22130a);border:2px solid #6b4423;box-shadow:inset 0 0 40px rgba(0,0,0,.55),0 6px 20px rgba(0,0,0,.5)}\
.bp-board:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(var(--cs) - 1px),rgba(255,230,180,.04) calc(var(--cs) - 1px) var(--cs));pointer-events:none}\
.bp-tile{position:absolute;left:0;top:0;width:var(--cs);height:var(--cs);padding:calc(var(--cs)*.04);transition:transform .3s cubic-bezier(.34,1.25,.64,1);cursor:pointer;will-change:transform}\
.bp-board.noanim .bp-tile{transition:none}\
.bp-tile svg{width:100%;height:100%;display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45));transition:transform .12s}\
.bp-tile:hover svg{transform:scale(1.07)}\
.bp-tile.pop{pointer-events:none;animation:bppop .22s ease-in forwards}\
@keyframes bppop{0%{transform:translate(var(--tx),var(--ty)) scale(1)}35%{transform:translate(var(--tx),var(--ty)) scale(1.25)}100%{transform:translate(var(--tx),var(--ty)) scale(0);opacity:0}}\
.bp-tile.nope svg{animation:bpnope .28s}\
@keyframes bpnope{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}\
.bp-tile.hint svg{animation:bphint .5s ease-in-out 4}\
@keyframes bphint{50%{transform:scale(1.18) translateY(-3px)}}\
.bp-tile.born svg{animation:bpborn .35s cubic-bezier(.3,1.6,.5,1)}\
@keyframes bpborn{from{transform:scale(.2)}to{transform:scale(1)}}\
.bp-tile.sp svg{animation:bpglow 1.8s ease-in-out infinite}\
@keyframes bpglow{50%{filter:drop-shadow(0 0 7px #ffd37a) drop-shadow(0 2px 2px rgba(0,0,0,.45))}}\
.bp-shard{position:absolute;width:7px;height:7px;border-radius:50%;pointer-events:none;animation:bpshard .5s ease-out forwards;z-index:5}\
@keyframes bpshard{to{transform:translate(var(--dx),var(--dy)) scale(.2);opacity:0}}\
.bp-cur{position:absolute;left:0;top:0;width:var(--cs);height:var(--cs);border:3px solid #ffd37a;border-radius:12px;pointer-events:none;display:none;z-index:6;transition:transform .08s}\
.bp-board.kb .bp-cur{display:block}\
@media (prefers-reduced-motion:reduce){.bp-tile{transition:none}.bp-tile.sp svg,.bp-tile.hint svg{animation:none}.bp-tile.pop{animation:none;opacity:0}}';
  function injectCss() { if (document.getElementById('bp-css')) return; var s = document.createElement('style'); s.id = 'bp-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + COLORS.map(function (c, i) {
    return '<radialGradient id="bp-g' + i + '" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="' + c.a + '"/><stop offset="1" stop-color="' + c.b + '"/></radialGradient>';
  }).join('') +
    '<radialGradient id="bp-gold" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fff4b0"/><stop offset=".6" stop-color="#f0b72f"/><stop offset="1" stop-color="#b9790f"/></radialGradient>' +
    '<radialGradient id="bp-wood" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#f0c996"/><stop offset="1" stop-color="#b98650"/></radialGradient></defs></svg>';

  var MARKS = {
    stripe: function (col) { return '<path d="M12 27l21-11M11 34l26-13" stroke="' + col + '" stroke-width="3.2" stroke-linecap="round" fill="none"/>'; },
    dots: function (col) { return '<g fill="' + col + '"><circle cx="24" cy="24" r="3"/><circle cx="17" cy="33" r="3"/><circle cx="31" cy="33" r="3"/></g>'; },
    star: function (col) { return '<polygon points="24,19 26.4,26 33.5,26 27.8,30.3 30,37 24,33 18,37 20.2,30.3 14.5,26 21.600,26" fill="' + col + '"/>'; },
    diamond: function (col) { return '<path d="M24 19l8 10-8 10-8-10z" fill="' + col + '"/>'; },
    ring: function (col) { return '<circle cx="24" cy="29" r="8" fill="none" stroke="' + col + '" stroke-width="3.2"/>'; }
  };
  function baubleSVG(ci) {
    var c = COLORS[ci], mcol = c.dark ? 'rgba(80,50,20,.6)' : 'rgba(255,255,255,.72)';
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="20" y="4" width="8" height="8" rx="1.6" fill="#d9a441" stroke="#8a6420" stroke-width=".8"/>' +
      '<path d="M22 4c0-3 4-3 4 0" fill="none" stroke="#8a6420" stroke-width="1.4"/>' +
      '<circle cx="24" cy="29" r="17" fill="url(#bp-g' + ci + ')" stroke="rgba(0,0,0,.25)" stroke-width="1"/>' + MARKS[c.mark](mcol) +
      '<ellipse cx="17.500" cy="20.500" rx="6" ry="3.600" fill="#fff" opacity=".4" transform="rotate(-32 17.500 20.500)"/></svg>';
  }
  function pinSVG(dir) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="rgba(255,226,160,.18)"/><g transform="rotate(' + (dir === 'v' ? 90 : 0) + ' 24 24)">' +
      '<rect x="3" y="21" width="7" height="6" rx="2.500" fill="#a8703a"/><rect x="38" y="21" width="7" height="6" rx="2.500" fill="#a8703a"/>' +
      '<rect x="9" y="15" width="30" height="18" rx="9" fill="url(#bp-wood)" stroke="#7a4b22" stroke-width="1.200"/>' +
      '<path d="M16 22h16M16 26h16" stroke="rgba(122,75,34,.45)" stroke-width="1.400"/>' +
      '<path d="M2 11l-0 0M6 8l-4 3 4 3zM42 8l4 3-4 3z" fill="#ffd37a"/></g></svg>';
  }
  function bombSVG() {
    var pts = []; for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? 11 : 21; pts.push((24 + r * Math.cos(a)).toFixed(1) + ',' + (24 + r * Math.sin(a)).toFixed(1)); }
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="' + pts.join(' ') + '" fill="#c4623a" stroke="#7c3318" stroke-width="1.200" stroke-linejoin="round"/><circle cx="24" cy="24" r="7.500" fill="#f6e7c8" stroke="#7c3318" stroke-width="1"/><circle cx="24" cy="24" r="3" fill="#e8b04a"/></svg>';
  }
  function goldSVG() {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="20" y="4" width="8" height="8" rx="1.600" fill="#e8c060" stroke="#8a6420" stroke-width=".8"/><path d="M22 4c0-3 4-3 4 0" fill="none" stroke="#8a6420" stroke-width="1.400"/>' +
      '<circle cx="24" cy="29" r="17" fill="url(#bp-gold)" stroke="#8a5a0c" stroke-width="1.200"/>' +
      '<path d="M24 19l2.200 6.800 6.800 2.200-6.800 2.200L24 37l-2.200-6.800L15 28l6.800-2.200z" fill="#fffbe6" opacity=".92"/><ellipse cx="17.500" cy="20.500" rx="5" ry="3" fill="#fff" opacity=".45" transform="rotate(-32 17.500 20.500)"/></svg>';
  }

  function mount(root, ctx) {
    injectCss();
    var mode = ctx.get('mode', 'levels'), level = ctx.get('level', 1), best = ctx.get('best', 0);
    var grid, tiles = {}, nextId = 1, score, movesLeft, goals, busy = false, ended = false, history = [], cs = 44, cur = { r: 4, c: 3 };
    var defsHost = mk('div'); defsHost.innerHTML = DEFS; root.appendChild(defsHost);
    var hud = mk('div', 'bp-hud'); root.appendChild(hud);
    var wrap = mk('div', 'bp-wrap'); root.appendChild(wrap);
    var board = mk('div', 'bp-board'); board.tabIndex = 0; board.setAttribute('role', 'group');
    board.setAttribute('aria-label', 'Bauble board, 8 by 9. Arrow keys move, Enter pops the group, H hint, U undo in cozy mode.');
    wrap.appendChild(board);
    var curEl = mk('div', 'bp-cur'); board.appendChild(curEl);

    ctx.seg('Mode', [{ label: 'Levels', value: 'levels' }, { label: 'Cozy', value: 'cozy' }], mode, function (v) { mode = v; ctx.set('mode', v); newGame(); });
    ctx.grow();
    var bHint = ctx.button('Hint', hint), bUndo = ctx.button('Undo', undo);

    function rndColor() { return Math.floor(Math.random() * ncolors()); }
    function ncolors() { return mode === 'cozy' ? 5 : (level < 3 ? 4 : 5); }
    function key(r, c) { return r * COLS + c; }
    function mkTile(color, sp, dir) { var t = { id: nextId++, color: color, sp: sp || null, dir: dir || 'h', r: 0, c: 0 }; t.el = tileEl(t); tiles[t.id] = t; return t; }
    function tileEl(t) {
      var e = mk('div', 'bp-tile' + (t.sp ? ' sp' : ''));
      e.innerHTML = t.sp === 'pin' ? pinSVG(t.dir) : t.sp === 'bomb' ? bombSVG() : t.sp === 'gold' ? goldSVG() : baubleSVG(t.color);
      e._t = t; board.insertBefore(e, curEl); return e;
    }
    function put(t, r, c, instant) { t.r = r; t.c = c; var tr = 'translate(' + (c * cs) + 'px,' + (r * cs) + 'px)'; t.el.style.transform = tr; t.el.style.setProperty('--tx', c * cs + 'px'); t.el.style.setProperty('--ty', r * cs + 'px'); }
    function layout() {
      var inn = ctx.inner(), W = Math.min(document.fullscreenElement ? 760 : 520, inn.w), H = inn.h - hud.offsetHeight - 14;
      cs = Math.max(30, Math.floor(Math.min(W / COLS, H / ROWS)));
      board.style.setProperty('--cs', cs + 'px'); board.style.width = cs * COLS + 'px'; board.style.height = cs * ROWS + 'px';
      board.classList.add('noanim');
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (grid[r][c]) put(grid[r][c], r, c);
      void board.offsetWidth; board.classList.remove('noanim'); moveCur(0, 0);
    }

    // ---- level config ----
    function levelCfg(L) {
      var ng = L < 2 ? 1 : L < 5 ? 2 : 3, amt = 12 + 2 * Math.min(L, 12), moves = 13 + Math.min(L, 10) + (ng - 1) * 2, nc = L < 3 ? 4 : 5, gs = [], pool = [0, 1, 2, 3, 4].slice(0, nc);
      for (var i = 0; i < ng; i++) { var k = Math.floor(Math.random() * pool.length); gs.push({ color: pool.splice(k, 1)[0], need: amt, have: 0 }); }
      return { moves: moves, goals: gs };
    }

    // ---- hud ----
    function renderHud() {
      var h = '';
      if (mode === 'levels') {
        h += '<div class="bp-goals" role="list" aria-label="Goals">' + goals.map(function (g) {
          var left = Math.max(0, g.need - g.have);
          return '<div class="bp-goal' + (left ? '' : ' done') + '" role="listitem" aria-label="' + COLORS[g.color].n + ': ' + left + ' to go">' + baubleSVG(g.color) + '<span>' + (left ? left : '✓') + '</span></div>';
        }).join('') + '</div><div class="bp-nums"><span>Level <b>' + level + '</b></span><span>Moves <b>' + movesLeft + '</b></span><span>Score <b>' + score + '</b></span></div>';
      } else {
        h += '<div class="bp-nums"><span>Cozy · no limits</span></div><div class="bp-nums"><span>Score <b>' + score + '</b></span><span>Best <b>' + best + '</b></span></div>';
      }
      hud.innerHTML = h; bUndo.disabled = mode !== 'cozy' || !history.length || busy; bHint.disabled = busy;
    }

    // ---- game flow ----
    function newGame() {
      Array.prototype.forEach.call(board.querySelectorAll('.bp-tile,.bp-shard'), function (e) { e.remove(); });
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      tiles = {}; grid = []; score = 0; busy = false; ended = false; history = [];
      if (mode === 'levels') { var cfg = levelCfg(level); goals = cfg.goals; movesLeft = cfg.moves; } else { goals = []; movesLeft = 0; }
      for (var r = 0; r < ROWS; r++) { grid[r] = []; for (var c = 0; c < COLS; c++) { var t = mkTile(rndColor()); grid[r][c] = t; } }
      ensureMoves(true); renderHud(); layout(); renderHud();
      ctx.say(mode === 'levels' ? 'Level ' + level + '. ' + goals.map(function (g) { return 'Collect ' + g.need + ' ' + COLORS[g.color].n; }).join(', ') + '. ' + movesLeft + ' moves.' : 'Cozy mode. No limits.');
    }
    function flood(r, c) {
      var t = grid[r][c]; if (!t || t.sp) return [];
      var seen = {}, out = [], st = [[r, c]]; seen[key(r, c)] = 1;
      while (st.length) {
        var p = st.pop(); out.push(p);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var rr = p[0] + d[0], cc = p[1] + d[1]; if (rr < 0 || cc < 0 || rr >= ROWS || cc >= COLS) return;
          var u = grid[rr][cc]; if (u && !u.sp && u.color === t.color && !seen[key(rr, cc)]) { seen[key(rr, cc)] = 1; st.push([rr, cc]); }
        });
      }
      return out;
    }
    function area(t) {
      var out = [], r, c, dr, dc;
      if (t.sp === 'pin') { if (t.dir === 'h') for (c = 0; c < COLS; c++) out.push(key(t.r, c)); else for (r = 0; r < ROWS; r++) out.push(key(r, t.c)); }
      else if (t.sp === 'bomb') { for (dr = -2; dr <= 2; dr++) for (dc = -2; dc <= 2; dc++) { if (Math.abs(dr) + Math.abs(dc) >= 4) continue; r = t.r + dr; c = t.c + dc; if (r >= 0 && c >= 0 && r < ROWS && c < COLS) out.push(key(r, c)); } }
      else if (t.sp === 'gold') {
        var cnt = [0, 0, 0, 0, 0]; for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) { var u = grid[r][c]; if (u && !u.sp) cnt[u.color]++; }
        var bc = 0; cnt.forEach(function (n, i) { if (n > cnt[bc]) bc = i; });
        for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) { var v = grid[r][c]; if (v && !v.sp && v.color === bc) out.push(key(r, c)); }
      }
      return out;
    }
    function cellT(k) { return grid[Math.floor(k / COLS)][k % COLS]; }
    function expand(set, seeds) {
      var q = seeds.slice(), done = {};
      while (q.length) {
        var k = q.pop(); if (done[k]) continue; done[k] = 1; set[k] = 1; var t = cellT(k); if (!t || !t.sp) continue;
        area(t).forEach(function (kk) { if (!set[kk]) { set[kk] = 1; var tt = cellT(kk); if (tt && tt.sp) q.push(kk); } });
      }
    }
    function shards(t) {
      if (ctx.reduced) return; var col = t.sp ? '#ffd37a' : COLORS[t.color].b;
      for (var i = 0; i < 5; i++) {
        var s = mk('div', 'bp-shard'), a = Math.random() * 6.28, d = cs * (0.5 + Math.random() * 0.6);
        s.style.cssText = 'background:' + col + ';left:' + (t.c * cs + cs / 2 - 3) + 'px;top:' + (t.r * cs + cs / 2 - 3) + 'px;--dx:' + Math.cos(a) * d + 'px;--dy:' + (Math.sin(a) * d + cs * 0.3) + 'px';
        board.insertBefore(s, curEl); setTimeout(function (e) { e.remove(); }.bind(null, s), 520);
      }
    }
    function snapshot() { return { g: grid.map(function (row) { return row.map(function (t) { return t ? { c: t.color, s: t.sp, d: t.dir } : null; }); }), score: score }; }
    function restore(o) {
      Array.prototype.forEach.call(board.querySelectorAll('.bp-tile'), function (e) { e.remove(); }); tiles = {};
      grid = o.g.map(function (row) { return row.map(function (x) { return x ? mkTile(x.c, x.s, x.d) : null; }); }); score = o.score; layout(); renderHud();
    }

    async function play(r, c) {
      if (busy || ended) return; var t = grid[r][c]; if (!t) return;
      var set = {}, made = null, n = 0;
      if (t.sp) { expand(set, [key(r, c)]); n = 0; }
      else {
        var grp = flood(r, c);
        if (grp.length < 2) { t.el.classList.remove('nope'); void t.el.offsetWidth; t.el.classList.add('nope'); ctx.sfx('bad'); return; }
        n = grp.length; var seeds = grp.map(function (p) { return key(p[0], p[1]); }); expand(set, seeds);
        if (n >= 10) made = { sp: 'gold' }; else if (n >= 7) made = { sp: 'bomb' }; else if (n >= 5) made = { sp: 'pin', dir: Math.random() < 0.5 ? 'h' : 'v' };
      }
      busy = true; if (mode === 'cozy') { history.push(snapshot()); if (history.length > 60) history.shift(); }
      var keys = Object.keys(set).map(Number), got = [0, 0, 0, 0, 0];
      ctx.sfx('pop', keys.length);
      keys.forEach(function (k) { var u = cellT(k); if (!u) return; if (!u.sp) got[u.color]++; shards(u); u.el.classList.add('pop'); grid[Math.floor(k / COLS)][k % COLS] = null; delete tiles[u.id]; (function (el) { setTimeout(function () { el.remove(); }, 230); })(u.el); });
      score += t.sp ? keys.length * 20 : n * n * 10 + (keys.length - n) * 20;
      goals.forEach(function (g) { g.have += got[g.color]; });
      if (mode === 'levels') movesLeft--;
      if (made) { var nt = mkTile(0, made.sp, made.dir); nt.el.classList.add('born'); grid[r][c] = nt; put(nt, r, c); ctx.say('Made a ' + (made.sp === 'pin' ? 'rolling pin' : made.sp === 'bomb' ? 'spice star' : 'gilded bauble')); }
      await ctx.sleep(230);
      // gravity + refill
      for (var cc = 0; cc < COLS; cc++) {
        var col = []; for (var rr = ROWS - 1; rr >= 0; rr--) if (grid[rr][cc]) col.push(grid[rr][cc]);
        var missing = ROWS - col.length;
        for (var m = 0; m < missing; m++) { var nt2 = mkTile(rndColor()); nt2.el.style.transition = 'none'; put(nt2, -1 - m, cc); col.push(nt2); }
        for (var i = 0; i < ROWS; i++) { grid[ROWS - 1 - i] = grid[ROWS - 1 - i] || []; grid[ROWS - 1 - i][cc] = col[i]; }
      }
      void board.offsetWidth;
      for (var r3 = 0; r3 < ROWS; r3++) for (var c3 = 0; c3 < COLS; c3++) { var tt = grid[r3][c3]; tt.el.style.transition = ''; put(tt, r3, c3); }
      await ctx.sleep(340);
      renderHud();
      if (score > best) { best = score; ctx.set('best', best); }
      if (mode === 'levels') {
        if (goals.every(function (g) { return g.have >= g.need; })) { ended = true; ctx.sfx('win'); ctx.say('Level cleared'); return finish(true); }
        if (movesLeft <= 0) { ended = true; ctx.sfx('bad'); ctx.say('Out of moves'); return finish(false); }
      }
      busy = false; ensureMoves(false); renderHud();
    }
    function hasMove() {
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = grid[r][c]; if (!t) continue; if (t.sp) return true;
        if (c + 1 < COLS && grid[r][c + 1] && !grid[r][c + 1].sp && grid[r][c + 1].color === t.color) return true;
        if (r + 1 < ROWS && grid[r + 1][c] && !grid[r + 1][c].sp && grid[r + 1][c].color === t.color) return true; }
      return false;
    }
    function ensureMoves(silent) {
      var tries = 0;
      while (!hasMove() && tries++ < 30) {
        var all = []; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (grid[r][c] && !grid[r][c].sp) all.push(grid[r][c]);
        all.forEach(function (t) { t.color = rndColor(); t.el.innerHTML = baubleSVG(t.color); });
        if (!silent) ctx.toast('Shaken up: no matches were left');
      }
    }
    function finish(won) {
      busy = true;
      if (won) {
        var next = level + 1; ctx.set('level', next);
        ctx.endCard({ title: 'Level ' + level + ' cleared', text: 'Score ' + score + '. ' + movesLeft + ' moves to spare.', buttons: [
          { label: 'Next level', primary: true, fn: function () { level = next; newGame(); } }, { label: 'Cozy mode', fn: function () { mode = 'cozy'; ctx.set('mode', 'cozy'); newGame(); } }] });
        ctx.set('level', next);
      } else {
        ctx.endCard({ title: 'Out of moves', text: 'So close. The board will be different next time.', buttons: [
          { label: 'Try again', primary: true, fn: newGame }, { label: 'Cozy mode', fn: function () { mode = 'cozy'; ctx.set('mode', 'cozy'); newGame(); } }] });
      }
    }
    function undo() { if (mode !== 'cozy' || busy || !history.length) return; restore(history.pop()); ctx.say('Undid last pop'); }
    function hint() {
      if (busy || ended) return; var bestG = null, bs = 0;
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = grid[r][c]; if (!t) continue;
        var g = t.sp ? [[r, c]] : flood(r, c); if (!t.sp && g.length < 2) continue;
        var w = t.sp ? 6 : g.length; if (mode === 'levels' && !t.sp) goals.forEach(function (x) { if (x.color === t.color && x.have < x.need) w += 4; });
        if (w > bs) { bs = w; bestG = g; } }
      if (!bestG) return; bestG.forEach(function (p) { var e = grid[p[0]][p[1]].el; e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); setTimeout(function () { e.classList.remove('hint'); }, 2200); });
      ctx.say('Try the group at row ' + (bestG[0][0] + 1) + ', column ' + (bestG[0][1] + 1) + ', ' + bestG.length + ' baubles');
    }

    // ---- input ----
    board.addEventListener('click', function (e) {
      var te = e.target.closest('.bp-tile'); if (!te) return; board.classList.remove('kb');
      var t = te._t; if (!t || !tiles[t.id]) return; cur = { r: t.r, c: t.c }; play(t.r, t.c);
    });
    function moveCur(dr, dc) { cur.r = Math.max(0, Math.min(ROWS - 1, cur.r + dr)); cur.c = Math.max(0, Math.min(COLS - 1, cur.c + dc)); curEl.style.transform = 'translate(' + cur.c * cs + 'px,' + cur.r * cs + 'px)'; }
    board.addEventListener('focus', function () { if (board.matches(':focus-visible')) board.classList.add('kb'); });
    board.addEventListener('blur', function () { board.classList.remove('kb'); });
    board.addEventListener('keydown', function (e) {
      var k = e.key; board.classList.add('kb');
      if (k === 'ArrowUp') moveCur(-1, 0); else if (k === 'ArrowDown') moveCur(1, 0); else if (k === 'ArrowLeft') moveCur(0, -1); else if (k === 'ArrowRight') moveCur(0, 1);
      else if (k === 'Enter' || k === ' ') { play(cur.r, cur.c); }
      else if (k === 'h' || k === 'H') hint(); else if (k === 'u' || k === 'U') undo(); else return;
      e.preventDefault();
      var t = grid[cur.r] && grid[cur.r][cur.c]; if (t && k.indexOf('Arrow') === 0) { var g = t.sp ? null : flood(cur.r, cur.c); ctx.say((t.sp ? t.sp === 'pin' ? 'Rolling pin' : t.sp === 'bomb' ? 'Spice star' : 'Gilded bauble' : COLORS[t.color].n + ' bauble, group of ' + g.length) + ', row ' + (cur.r + 1) + ', column ' + (cur.c + 1)); }
    });

    if (window.__BG_TEST) window.__bp = { grid: function () { return grid; }, score: function () { return score; }, fill: function (c) { grid.forEach(function (row) { row.forEach(function (t) { t.color = c; t.el.innerHTML = baubleSVG(c); }); }); }, busy: function () { return busy; } };
    newGame();
    var ro = null; try { ro = new ResizeObserver(function () { if (grid && !busy) layout(); }); ro.observe(root); } catch (e) {}
    return { newGame: newGame, destroy: function () { if (ro) ro.disconnect(); } };
  }

  BakeryGames.register({
    id: 'bauble-pop', title: 'Bauble Pop', tag: 'Match · levels or cozy', blurb: 'Pop groups of glass baubles. Big pops make rolling pins, spice stars and a gilded bauble. Levels, or cozy with unlimited undo.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><defs><radialGradient id="ib1" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#e08e1f"/></radialGradient><radialGradient id="ib2" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ec9068"/><stop offset="1" stop-color="#a8421f"/></radialGradient><radialGradient id="ib3" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#9dbcd9"/><stop offset="1" stop-color="#3f6283"/></radialGradient></defs><g><rect x="23" y="8" width="8" height="7" rx="1.5" fill="#d9a441"/><circle cx="27" cy="30" r="17" fill="url(#ib1)"/><rect x="55" y="16" width="8" height="7" rx="1.5" fill="#d9a441"/><circle cx="59" cy="38" r="17" fill="url(#ib2)"/><rect x="85" y="6" width="8" height="7" rx="1.5" fill="#d9a441"/><circle cx="89" cy="28" r="17" fill="url(#ib3)"/><circle cx="44" cy="62" r="12" fill="url(#ib3)"/><circle cx="74" cy="64" r="12" fill="url(#ib1)"/></g></svg>',
    help: '<p>Tap a group of two or more matching baubles to pop them. New ones drop in from the top.</p><ul><li><b>5 or 6</b> in a pop makes a <b>rolling pin</b>: tap it to clear a whole row or column.</li><li><b>7 to 9</b> makes a <b>spice star</b>: clears a wide blast around it.</li><li><b>10 or more</b> makes a <b>gilded bauble</b>: clears every bauble of the most common colour.</li><li>Specials set each other off in a chain.</li></ul><p><b>Levels:</b> collect the goal baubles before your moves run out. <b>Cozy:</b> no goals, no limit, unlimited undo.</p><p>Each colour has its own mark: stripes, dots, star, diamond, ring. <b>Keyboard:</b> arrows move, Enter pops, H hint, U undo (cozy).</p>',
    mount: mount
  });
})();

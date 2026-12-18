/* Dough Snake: the classic snake game, with a rope of dough that eats bakes. Walls or wrap-around, three speeds. Original code.
   Keyboard: arrows or WASD steer, Space pauses. Touch: swipe on the board, or use the arrow buttons. */
(function () {
  'use strict';
  var N = 20;
  var FOODS = ['🍞', '🥐', '🥨', '🍩', '🍪', '🧁', '🥖', '🍰'];
  var TICK = { slow: 170, medium: 120, fast: 80 };
  var DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  var CSS = '\
.sn-top{display:flex;justify-content:center;gap:16px;margin:2px 0 8px;color:var(--cream2);font-size:.9rem;flex-wrap:wrap}.sn-top b{color:var(--amber);font-size:1.05rem}\
.sn-wrap{display:flex;flex-direction:column;align-items:center;gap:10px}\
.sn-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #6b4423}\
.sn-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.sn-pad{display:grid;grid-template-columns:repeat(3,56px);grid-template-rows:repeat(2,56px);gap:6px}\
.sn-pad button{font:inherit;font-size:1.3rem;color:var(--cream);background:rgba(246,231,200,.1);border:1px solid rgba(232,176,74,.4);border-radius:12px;cursor:pointer;touch-action:manipulation}\
.sn-pad button:focus-visible{outline:3px solid var(--focus);outline-offset:2px}.sn-pad button:active{background:var(--amber);color:#2b1a0b}\
.sn-pad .u{grid-column:2;grid-row:1}.sn-pad .l{grid-column:1;grid-row:2}.sn-pad .d{grid-column:2;grid-row:2}.sn-pad .r{grid-column:3;grid-row:2}\
@media (pointer:fine){.sn-pad{display:none}}';
  function injectCss() { if (document.getElementById('sn-css')) return; var s = document.createElement('style'); s.id = 'sn-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- logic (pure) ----
  /** Where the head goes next. Returns null if it would leave the board in walls mode. */
  function nextHead(head, dir, wrap) {
    var x = head[0] + dir[0], y = head[1] + dir[1];
    if (wrap) return [(x + N) % N, (y + N) % N];
    return x < 0 || y < 0 || x >= N || y >= N ? null : [x, y];
  }
  function hits(body, p) { return body.some(function (s) { return s[0] === p[0] && s[1] === p[1]; }); }
  function placeFood(body, rnd) {
    var free = []; for (var x = 0; x < N; x++) for (var y = 0; y < N; y++) if (!hits(body, [x, y])) free.push([x, y]);
    return free.length ? free[Math.floor((rnd || Math.random)() * free.length)] : null;
  }
  /** One tick. state: {body:[head..tail], dir, food}. Returns {body, food, ate, dead}. */
  function tick(st, dir, wrap) {
    var h = nextHead(st.body[0], dir, wrap);
    if (!h) return { dead: true };
    var ate = h[0] === st.food[0] && h[1] === st.food[1];
    var body = st.body.slice(0, ate ? undefined : -1);
    if (hits(body, h)) return { dead: true };
    body.unshift(h);
    return { body: body, food: ate ? placeFood(body) : st.food, ate: ate, dead: false };
  }

  function mount(root, ctx) {
    injectCss();
    var wrapMode = ctx.get('wrap', 'walls') === 'wrap', spd = ctx.get('speed', 'medium'); if (!TICK[spd]) spd = 'medium';
    var body, dir, queue, food, foodSym, score, over, paused, started, timer = null, cell = 20;
    var top = mk('div', 'sn-top'); root.appendChild(top);
    var wrap = mk('div', 'sn-wrap'); root.appendChild(wrap);
    var cv = mk('canvas', 'sn-cv'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Snake board. Arrow keys steer, Space pauses.'); wrap.appendChild(cv);
    var g = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
    var pad = mk('div', 'sn-pad'); wrap.appendChild(pad);
    [['u', 'up', '▲'], ['l', 'left', '◀'], ['d', 'down', '▼'], ['r', 'right', '▶']].forEach(function (b) {
      var bt = mk('button', b[0]); bt.type = 'button'; bt.textContent = b[2]; bt.setAttribute('aria-label', 'Steer ' + b[1]);
      bt.addEventListener('click', function () { steer(b[1]); }); pad.appendChild(bt);
    });
    ctx.seg('Edges', [{ label: 'Walls', value: 'walls' }, { label: 'Wrap', value: 'wrap' }], wrapMode ? 'wrap' : 'walls', function (v) { wrapMode = v === 'wrap'; ctx.set('wrap', v); newGame(); });
    ctx.seg('Speed', [{ label: 'Slow', value: 'slow' }, { label: 'Medium', value: 'medium' }, { label: 'Fast', value: 'fast' }], spd, function (v) { spd = v; ctx.set('speed', v); newGame(); });
    ctx.grow();
    var bPause = ctx.button('Pause', function () { togglePause(); });

    function key() { return 'best:' + (wrapMode ? 'wrap' : 'walls') + ':' + spd; }
    function head() { top.innerHTML = '<span>Score <b>' + score + '</b></span><span>Best <b>' + (ctx.get(key(), 0) || '–') + '</b></span>'; }
    function fit() {
      var a = ctx.inner(), padH = matchMedia('(pointer:fine)').matches ? 0 : 126, s = Math.min(a.w, a.h - top.offsetHeight - padH - 32, 640);
      cell = Math.max(10, Math.floor(s / N)); var px = cell * N;
      cv.style.width = px + 'px'; cv.style.height = px + 'px'; cv.width = px * dpr; cv.height = px * dpr; draw();
    }
    function newGame() {
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      clearInterval(timer); timer = null;
      body = [[10, 10], [9, 10], [8, 10]]; dir = DIRS.right; queue = []; score = 0; over = false; paused = false; started = false;
      food = placeFood(body); foodSym = FOODS[0]; bPause.textContent = 'Pause'; head(); draw();
      ctx.say('Press an arrow key or swipe to start.');
    }
    function start() { if (started) return; started = true; timer = setInterval(loop, TICK[spd]); }
    function togglePause() {
      if (over || !started) return; paused = !paused; bPause.textContent = paused ? 'Resume' : 'Pause'; ctx.say(paused ? 'Paused' : 'Go'); draw();
    }
    function steer(name) {
      if (over) return; var d = DIRS[name]; if (!d) return;
      if (paused) togglePause();
      var ref = queue.length ? queue[queue.length - 1] : dir;
      if (d[0] === -ref[0] && d[1] === -ref[1]) return; // no U-turns
      if (d[0] === ref[0] && d[1] === ref[1]) { start(); return; }
      if (queue.length < 2) queue.push(d); start();
    }
    function loop() {
      if (paused || over) return;
      if (queue.length) dir = queue.shift();
      var r = tick({ body: body, food: food }, dir, wrapMode);
      if (r.dead) { die(); return; }
      body = r.body;
      if (r.ate) {
        score++; ctx.sfx('pop', 3); food = r.food; foodSym = FOODS[score % FOODS.length]; head();
        if (!food) { die(true); return; }
      }
      draw();
    }
    function die(full) {
      over = true; clearInterval(timer); timer = null; ctx.sfx(full ? 'win' : 'bad');
      var b = ctx.get(key(), 0), rec = score > b; if (rec) ctx.set(key(), score); head(); draw();
      ctx.say((full ? 'Board full. ' : 'Game over. ') + 'Score ' + score + '.');
      ctx.endCard({ title: full ? 'The whole board' : (rec && score > 0 ? 'A new best' : 'Game over'), text: 'Score ' + score + (rec ? '.' : '. Best ' + b + '.'), buttons: [{ label: 'Play again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
    }

    function draw() {
      var px = cell * N; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#3a2a1a'; g.fillRect(0, 0, px, px);
      for (var x = 0; x < N; x++) for (var y = 0; y < N; y++) { g.fillStyle = (x + y) % 2 ? '#43301d' : '#3a2a1a'; g.fillRect(x * cell, y * cell, cell, cell); }
      if (!wrapMode) { g.strokeStyle = '#c4623a'; g.lineWidth = 4; g.strokeRect(2, 2, px - 4, px - 4); }
      if (food) { g.font = Math.floor(cell * .85) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(foodSym, food[0] * cell + cell / 2, food[1] * cell + cell / 2 + 1); }
      if (!body) return;
      for (var i = body.length - 1; i >= 0; i--) {
        var s = body[i], k = i === 0 ? '#f2c76b' : i % 2 ? '#e0a950' : '#d79a4f';
        g.fillStyle = k; g.beginPath(); g.roundRect ? g.roundRect(s[0] * cell + 1, s[1] * cell + 1, cell - 2, cell - 2, cell * .3) : g.rect(s[0] * cell + 1, s[1] * cell + 1, cell - 2, cell - 2); g.fill();
      }
      var hd = body[0]; g.fillStyle = '#2a1a0f';
      var ex = dir[0] === 0 ? [-.2, .2] : [0, 0], ey = dir[1] === 0 ? [-.2, .2] : [0, 0];
      for (var e = 0; e < 2; e++) { g.beginPath(); g.arc((hd[0] + .5 + dir[0] * .15 + ex[e]) * cell, (hd[1] + .5 + dir[1] * .15 + ey[e]) * cell, cell * .08 + 1, 0, 6.2832); g.fill(); }
      if (paused || (!started && !over)) { g.fillStyle = 'rgba(15,8,3,.55)'; g.fillRect(0, px / 2 - 24, px, 48); g.fillStyle = '#ffd37a'; g.font = 'bold 18px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(paused ? 'Paused' : 'Press an arrow or swipe', px / 2, px / 2); }
    }

    cv.addEventListener('keydown', function (e) {
      var m = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' }[e.key];
      if (m) { steer(m); e.preventDefault(); } else if (e.key === ' ') { togglePause(); e.preventDefault(); }
    });
    var sx = 0, sy = 0, sw = false;
    cv.addEventListener('pointerdown', function (e) { cv.focus(); sx = e.clientX; sy = e.clientY; sw = true; });
    cv.addEventListener('pointermove', function (e) {
      if (!sw) return; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 24 || Math.abs(dy) > 24) { steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); sx = e.clientX; sy = e.clientY; }
    });
    cv.addEventListener('pointerup', function () { sw = false; }); cv.addEventListener('pointercancel', function () { sw = false; });

    var onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    BakeryGames.defs['dough-snake'].onResize = onResize;
    if (window.__BG_TEST) window.__sn = { tick: tick, steer: steer, loop: loop, body: function () { return body; }, food: function () { return food; }, setFood: function (f) { food = f; }, over: function () { return over; }, score: function () { return score; } };
    newGame(); fit(); cv.focus({ preventScroll: true });
    return { newGame: newGame, destroy: function () { clearInterval(timer); window.removeEventListener('resize', onResize); } };
  }

  BakeryGames.register({
    id: 'dough-snake', title: 'Dough Snake', tag: 'Arcade · classic', blurb: 'A rope of dough eats bakes and grows. Walls or wrap-around, slow to fast.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><g stroke="#7a4b22" stroke-width="2"><rect x="14" y="48" width="18" height="18" rx="6" fill="#d79a4f"/><rect x="32" y="48" width="18" height="18" rx="6" fill="#e0a950"/><rect x="50" y="48" width="18" height="18" rx="6" fill="#d79a4f"/><rect x="50" y="30" width="18" height="18" rx="6" fill="#e0a950"/><rect x="50" y="12" width="18" height="18" rx="6" fill="#d79a4f"/><rect x="68" y="12" width="18" height="18" rx="6" fill="#f2c76b"/></g><circle cx="80" cy="18" r="2" fill="#2a1a0f"/><circle cx="102" cy="58" r="9" fill="#c4623a" stroke="#6b2f14" stroke-width="2"/></svg>',
    help: '<p>Steer the dough to the bakes. Each one makes you longer. Do not run into yourself.</p><ul><li><b>Keyboard:</b> arrows or W A S D steer, Space pauses.</li><li><b>Touch:</b> swipe on the board, or use the arrow buttons.</li><li><b>Walls:</b> the red border ends the game. <b>Wrap:</b> go off one edge and come back on the other, a gentler way to play.</li><li><b>Speed:</b> Slow, Medium or Fast. Best scores are kept for each combination.</li></ul><p>You can queue two turns at once, so quick corners are fine. The game waits for your first move.</p>',
    rules: { tick: tick, nextHead: nextHead, placeFood: placeFood, N: N },
    mount: mount
  });
})();

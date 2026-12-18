/* Mini Golf: nine holes with walls, sand, water, pegs and a spinning blade. Original code and physics.
   Drag back from the ball and let go to putt. Keyboard: left and right aim, up and down set power, Space or Enter putts. */
(function () {
  'use strict';
  var W = 400, H = 600, BR = 7, CUP = 11, WALL = 3, MAXV = 720, STEP = 1 / 240;
  function R(x, y, w, h) { return [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]]; }
  var BORDER = R(20, 20, 360, 560);
  // tee and cup are [x, y]; walls are segments; sand and water are rectangles [x, y, w, h]; pegs are [x, y, r]; blade spins about [cx, cy]
  var HOLES = [
    { par: 2, tee: [200, 540], cup: [200, 80] },
    { par: 3, tee: [90, 540], cup: [90, 80], walls: [[20, 300, 280, 300]] },
    { par: 3, tee: [80, 540], cup: [320, 80], walls: [[20, 420, 280, 420], [120, 260, 380, 260]] },
    { par: 3, tee: [200, 540], cup: [200, 80], sand: [[70, 240, 260, 110]] },
    { par: 3, tee: [80, 540], cup: [80, 80], water: [[20, 280, 230, 70]] },
    { par: 3, tee: [200, 540], cup: [200, 80], pegs: [[120, 300, 18], [280, 300, 18], [200, 200, 18], [200, 400, 18]] },
    { par: 3, tee: [200, 540], cup: [200, 80], blade: { cx: 200, cy: 310, len: 120, w: 1.5 } },
    { par: 4, tee: [60, 540], cup: [200, 80], walls: [[20, 400, 240, 400], [320, 400, 380, 400], [20, 250, 90, 250], [170, 250, 380, 250]] },
    { par: 4, tee: [200, 545], cup: [200, 85], water: [[135, 265, 130, 90]], pegs: [[80, 430, 16], [320, 430, 16]], sand: [[20, 140, 100, 80], [280, 140, 100, 80]] }
  ];

  var CSS = '\
.mg-top{display:flex;justify-content:center;gap:16px;margin:2px 0 8px;color:var(--cream2);font-size:.9rem;flex-wrap:wrap}.mg-top b{color:var(--amber);font-size:1.05rem}\
.mg-wrap{display:flex;justify-content:center}\
.mg-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #6b4423;cursor:crosshair}\
.mg-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.mg-card{margin:8px auto 0;max-width:420px;border-collapse:collapse;font-size:.8rem;color:var(--cream2);text-align:center}.mg-card td,.mg-card th{padding:2px 6px;border-bottom:1px solid rgba(232,176,74,.2)}';
  function injectCss() { if (document.getElementById('mg-css')) return; var s = document.createElement('style'); s.id = 'mg-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- physics (pure) ----
  /** Closest point on segment ab to p. */
  function closest(ax, ay, bx, by, px, py) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    return [ax + dx * t, ay + dy * t];
  }
  /** Bounce a ball off a segment (a wall is a segment with a little thickness). Returns true if it hit. */
  function bounceSeg(b, ax, ay, bx, by, thick, rest) {
    var c = closest(ax, ay, bx, by, b.x, b.y), dx = b.x - c[0], dy = b.y - c[1], d = Math.sqrt(dx * dx + dy * dy), min = BR + thick;
    if (d >= min) return false;
    var nx, ny; if (d < 1e-6) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
    b.x = c[0] + nx * min; b.y = c[1] + ny * min;
    var vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + rest) * vn * nx; b.vy -= (1 + rest) * vn * ny; }
    return true;
  }
  function inRect(r, x, y) { return x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]; }
  function clampV(b) { var s = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (s > MAXV) { b.vx *= MAXV / s; b.vy *= MAXV / s; } }

  /** One physics step for a ball on a hole. Returns 'sunk', 'water' or ''. */
  function step(h, b, t) {
    var sandy = (h.sand || []).some(function (r) { return inRect(r, b.x, b.y); });
    var k = sandy ? 5 : 1.15, f = Math.exp(-k * STEP);
    b.vx *= f; b.vy *= f; b.x += b.vx * STEP; b.y += b.vy * STEP;
    var i;
    for (i = 0; i < BORDER.length; i++) bounceSeg(b, BORDER[i][0], BORDER[i][1], BORDER[i][2], BORDER[i][3], WALL, .86);
    (h.walls || []).forEach(function (w) { bounceSeg(b, w[0], w[1], w[2], w[3], WALL, .86); });
    (h.pegs || []).forEach(function (p) { var dx = b.x - p[0], dy = b.y - p[1], d = Math.sqrt(dx * dx + dy * dy), m = BR + p[2]; if (d < m && d > 0) { var nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = p[0] + nx * m; b.y = p[1] + ny * m; if (vn < 0) { b.vx -= 1.9 * vn * nx; b.vy -= 1.9 * vn * ny; } } });
    if (h.blade) { var a = t * h.blade.w, ca = Math.cos(a) * h.blade.len, sa = Math.sin(a) * h.blade.len; bounceSeg(b, h.blade.cx - ca, h.blade.cy - sa, h.blade.cx + ca, h.blade.cy + sa, 4, .9); }
    clampV(b);
    if ((h.water || []).some(function (r) { return inRect(r, b.x, b.y); })) return 'water';
    var dx = b.x - h.cup[0], dy = b.y - h.cup[1];
    if (dx * dx + dy * dy < CUP * CUP && b.vx * b.vx + b.vy * b.vy < 420 * 420) return 'sunk';
    return '';
  }
  function speed(b) { return Math.sqrt(b.vx * b.vx + b.vy * b.vy); }
  /** Strokes relative to par, as words. */
  function scoreWord(strokes, par) {
    if (strokes === 1) return 'Hole in one';
    var d = strokes - par; return d <= -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : '+' + d;
  }

  function mount(root, ctx) {
    injectCss();
    var hole = 0, strokes, card = [], ball = { x: 0, y: 0, vx: 0, vy: 0 }, rest = [0, 0], moving = false, t = 0, aim = -Math.PI / 2, power = .5, drag = null, done = false, raf = 0, last = 0, acc = 0, msg = '', msgT = 0, sinking = 0;
    var top = mk('div', 'mg-top'); root.appendChild(top);
    var wrap = mk('div', 'mg-wrap'); root.appendChild(wrap);
    var cv = mk('canvas', 'mg-cv'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Mini golf course. Arrow keys aim and set power, Space putts.'); wrap.appendChild(cv);
    var g = cv.getContext('2d'), scale = 1, dpr = window.devicePixelRatio || 1;
    var best = ctx.get('best', 0);
    ctx.grow();
    var bPutt = ctx.button('Putt', function () { putt(); });

    function fit() {
      var a = ctx.inner(), s = Math.min(a.w / W, (a.h - top.offsetHeight - 56) / H); scale = Math.max(.35, Math.min(s, 1.6));
      cv.style.width = Math.floor(W * scale) + 'px'; cv.style.height = Math.floor(H * scale) + 'px';
      cv.width = Math.floor(W * scale * dpr); cv.height = Math.floor(H * scale * dpr);
    }
    function total() { return card.reduce(function (s, v) { return s + v; }, 0); }
    function parSoFar() { var p = 0; for (var i = 0; i < card.length; i++) p += HOLES[i].par; return p; }
    function head() {
      var h = HOLES[hole], tot = total() + strokes, par = parSoFar() + h.par, d = tot - par;
      top.innerHTML = '<span>Hole <b>' + (hole + 1) + '</b> of 9</span><span>Par <b>' + h.par + '</b></span><span>Strokes <b>' + strokes + '</b></span><span>Total <b>' + tot + '</b> (' + (d > 0 ? '+' : '') + d + ')</span><span>Best <b>' + (best || '–') + '</b></span>';
    }
    function newHole() {
      var h = HOLES[hole]; ball = { x: h.tee[0], y: h.tee[1], vx: 0, vy: 0 }; rest = [ball.x, ball.y]; strokes = 0; moving = false; sinking = 0;
      aim = Math.atan2(h.cup[1] - ball.y, h.cup[0] - ball.x); power = .5; drag = null; head();
      ctx.say('Hole ' + (hole + 1) + '. Par ' + h.par + '.');
    }
    function newGame() {
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      hole = 0; card = []; done = false; t = 0; newHole();
    }
    function putt() {
      if (moving || done) return;
      var v = Math.max(.08, power) * MAXV; ball.vx = Math.cos(aim) * v; ball.vy = Math.sin(aim) * v;
      strokes++; moving = true; ctx.sfx('place'); head();
    }
    function say(m) { msg = m; msgT = 1.6; ctx.say(m); }
    function finishHole() {
      var h = HOLES[hole], word = scoreWord(strokes, h.par); card.push(strokes); ctx.sfx('chime', 3); say(word + ' on hole ' + (hole + 1) + '.'); moving = false; sinking = .5;
      setTimeout(function () {
        if (done === 'gone') return;
        if (hole < 8) { hole++; newHole(); return; }
        done = true; var tot = total(), par = parSoFar(); if (!best || tot < best) { best = tot; ctx.set('best', tot); }
        head(); ctx.sfx('win');
        ctx.endCard({ title: 'Round done', text: tot + ' strokes, par ' + par + (tot === best ? '. A new best.' : '. Best ' + best + '.'), buttons: [{ label: 'Play again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
      }, reduced() ? 300 : 1100);
    }
    function reduced() { return ctx.reduced; }
    function advance(dt) {
      acc += Math.min(dt, .05);
      while (acc >= STEP) {
        acc -= STEP; t += STEP;
        if (!moving) continue;
        var r = step(HOLES[hole], ball, t);
        if (r === 'sunk') { ball.x = HOLES[hole].cup[0]; ball.y = HOLES[hole].cup[1]; ball.vx = ball.vy = 0; finishHole(); return; }
        if (r === 'water') { ctx.sfx('bad'); say('Splash. One stroke added.'); strokes++; ball.x = rest[0]; ball.y = rest[1]; ball.vx = ball.vy = 0; moving = false; head(); aimAtCup(); return; }
        if (speed(ball) < 9) { ball.vx = ball.vy = 0; moving = false; rest = [ball.x, ball.y]; aimAtCup(); if (strokes >= 9) { say('Picked up after nine strokes.'); strokes = 9; finishHole(); } }
      }
    }
    function aimAtCup() { var h = HOLES[hole]; aim = Math.atan2(h.cup[1] - ball.y, h.cup[0] - ball.x); }

    // ---- drawing ----
    function rrect(x, y, w, h, fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
    function draw() {
      var h = HOLES[hole]; g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      rrect(0, 0, W, H, '#1c5230');
      rrect(20, 20, 360, 560, '#2f7d45');
      for (var y = 20; y < 580; y += 40) rrect(20, y, 360, 20, 'rgba(255,255,255,.035)');
      (h.sand || []).forEach(function (r) { rrect(r[0], r[1], r[2], r[3], '#d9c391'); g.fillStyle = 'rgba(120,90,40,.25)'; for (var i = 0; i < r[2] * r[3] / 260; i++) g.fillRect(r[0] + ((i * 37) % r[2]), r[1] + ((i * 53) % r[3]), 2, 2); });
      (h.water || []).forEach(function (r) { rrect(r[0], r[1], r[2], r[3], '#3f6f9e'); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (var yy = r[1] + 10; yy < r[1] + r[3]; yy += 16) { g.beginPath(); g.moveTo(r[0] + 6, yy); g.bezierCurveTo(r[0] + r[2] / 3, yy - 6, r[0] + r[2] * .66, yy + 6, r[0] + r[2] - 6, yy); g.stroke(); } });
      // cup and flag
      g.fillStyle = '#111'; g.beginPath(); g.arc(h.cup[0], h.cup[1], CUP - 2, 0, 6.2832); g.fill();
      g.strokeStyle = '#eee'; g.lineWidth = 2; g.beginPath(); g.moveTo(h.cup[0], h.cup[1]); g.lineTo(h.cup[0], h.cup[1] - 38); g.stroke();
      g.fillStyle = '#c4623a'; g.beginPath(); g.moveTo(h.cup[0], h.cup[1] - 38); g.lineTo(h.cup[0] + 20, h.cup[1] - 31); g.lineTo(h.cup[0], h.cup[1] - 24); g.fill();
      // tee mark
      g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(h.tee[0], h.tee[1], 11, 0, 6.2832); g.fill();
      // walls
      g.lineCap = 'round'; g.strokeStyle = '#8a5a2b'; g.lineWidth = WALL * 2;
      BORDER.concat(h.walls || []).forEach(function (w) { g.beginPath(); g.moveTo(w[0], w[1]); g.lineTo(w[2], w[3]); g.stroke(); });
      (h.pegs || []).forEach(function (p) { g.fillStyle = '#b8522c'; g.strokeStyle = '#6b2f14'; g.lineWidth = 3; g.beginPath(); g.arc(p[0], p[1], p[2], 0, 6.2832); g.fill(); g.stroke(); });
      if (h.blade) { var a = t * h.blade.w, ca = Math.cos(a) * h.blade.len, sa = Math.sin(a) * h.blade.len; g.strokeStyle = '#e8a33a'; g.lineWidth = 8; g.beginPath(); g.moveTo(h.blade.cx - ca, h.blade.cy - sa); g.lineTo(h.blade.cx + ca, h.blade.cy + sa); g.stroke(); g.fillStyle = '#6b4423'; g.beginPath(); g.arc(h.blade.cx, h.blade.cy, 9, 0, 6.2832); g.fill(); }
      // aim
      if (!moving && !done && !sinking) {
        var len = 30 + power * 120, ex = ball.x + Math.cos(aim) * len, ey = ball.y + Math.sin(aim) * len;
        g.strokeStyle = 'rgba(255,211,122,.9)'; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(ball.x, ball.y); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(255,211,122,.9)'; g.beginPath(); g.arc(ex, ey, 4, 0, 6.2832); g.fill();
        g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(ball.x - 22, ball.y + 14, 44, 5); g.fillStyle = '#ffd37a'; g.fillRect(ball.x - 22, ball.y + 14, 44 * power, 5);
      }
      // ball
      if (!sinking) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(ball.x + 2, ball.y + 3, BR, BR * .8, 0, 0, 6.2832); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ball.x, ball.y, BR, 0, 6.2832); g.fill(); g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.arc(ball.x + 2, ball.y + 2, BR * .6, 0, 6.2832); g.fill(); }
      if (msgT > 0) { g.globalAlpha = Math.min(1, msgT); g.fillStyle = 'rgba(15,8,3,.8)'; g.fillRect(70, 270, 260, 44); g.fillStyle = '#ffd37a'; g.font = 'bold 20px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(msg, 200, 299); g.globalAlpha = 1; }
    }
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      var dt = last ? (ts - last) / 1000 : 0; last = ts;
      if (msgT > 0) msgT -= dt;
      advance(dt); draw();
    }

    // ---- input: drag back from the ball ----
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; }
    cv.addEventListener('pointerdown', function (e) {
      if (moving || done) return; cv.focus(); var p = pt(e); drag = { x: p[0], y: p[1] }; cv.setPointerCapture(e.pointerId); e.preventDefault(); dragAim(p);
    });
    function dragAim(p) { var dx = ball.x - p[0], dy = ball.y - p[1], d = Math.sqrt(dx * dx + dy * dy); if (d > 6) { aim = Math.atan2(dy, dx); power = Math.min(1, d / 140); } }
    cv.addEventListener('pointermove', function (e) { if (drag) dragAim(pt(e)); });
    cv.addEventListener('pointerup', function (e) { if (!drag) return; var p = pt(e); dragAim(p); drag = null; var dx = ball.x - p[0], dy = ball.y - p[1]; if (dx * dx + dy * dy > 14 * 14) putt(); });
    cv.addEventListener('pointercancel', function () { drag = null; });
    cv.addEventListener('keydown', function (e) {
      var k = e.key, used = true;
      if (k === 'ArrowLeft') aim -= e.shiftKey ? .15 : .03; else if (k === 'ArrowRight') aim += e.shiftKey ? .15 : .03;
      else if (k === 'ArrowUp') power = Math.min(1, power + .05); else if (k === 'ArrowDown') power = Math.max(.08, power - .05);
      else if (k === ' ' || k === 'Enter') putt(); else used = false;
      if (used) { e.preventDefault(); }
    });

    var onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    BakeryGames.defs['mini-golf'].onResize = onResize;
    if (window.__BG_TEST) window.__mg = { ball: function () { return ball; }, holes: HOLES, step: step, putt: putt, setAim: function (a, p) { aim = a; power = p; }, strokes: function () { return strokes; }, hole: function () { return hole; }, card: function () { return card; }, advance: advance };
    newGame(); fit(); raf = requestAnimationFrame(frame);
    return { newGame: newGame, destroy: function () { done = 'gone'; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); } };
  }

  BakeryGames.register({
    id: 'mini-golf', title: 'Mini Golf', tag: 'Skill · nine holes', blurb: 'Nine holes of walls, sand, water, bumpers and a spinning blade. Drag back, let go, sink it.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect x="6" y="6" width="108" height="68" rx="10" fill="#2f7d45" stroke="#8a5a2b" stroke-width="4"/><rect x="40" y="30" width="34" height="18" rx="3" fill="#d9c391"/><circle cx="96" cy="22" r="6" fill="#111"/><path d="M96 22v-14l10 4-10 4" fill="#c4623a" stroke="#eee" stroke-width="1.5"/><circle cx="24" cy="58" r="5" fill="#fff"/><path d="M28 55 Q50 40 90 24" fill="none" stroke="#ffd37a" stroke-width="2" stroke-dasharray="4 4"/></svg>',
    help: '<p>Get the ball in the cup in as few strokes as you can. Nine holes, each with a par.</p><ul><li><b>Touch or mouse:</b> press near the ball, drag back like a slingshot, and let go. A longer drag is a harder putt.</li><li><b>Keyboard:</b> left and right aim (hold Shift for big steps), up and down set power, Space or Enter putts. The Putt button works too.</li><li><b>Sand</b> slows the ball a lot. <b>Water</b> costs a stroke and puts you back where you last stopped. <b>Walls and bumpers</b> bounce. The <b>blade</b> spins, so time it.</li><li>A ball moving too fast rolls over the cup. Take a little off.</li></ul><p>After nine strokes on one hole the ball is picked up. Your best round is kept on this device.</p>',
    rules: { step: step, scoreWord: scoreWord, HOLES: HOLES },
    mount: mount
  });
})();

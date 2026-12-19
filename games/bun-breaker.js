/* Bun Breaker: a brick-breaker. Bounce the ball off the paddle and clear the buns. Six levels, power-ups, classic or cozy. Original code.
   Mouse or touch drag moves the paddle. Keyboard: left and right move, Space launches. */
(function () {
  'use strict';
  var W = 400, H = 600, COLS = 10, BW = 36, BH = 18, BX = 20, BY = 70, PH = 12, BALL = 7, PY = 560;
  var ROWC = ['#e0523a', '#ff8a3d', '#b7dcd5', '#7bd96b', '#5aa9d6', '#9b6bd6'];
  // '.' empty, digits are the colour row, 'T' needs two hits
  var LEVELS = [
    ['1111111111', '2222222222', '3333333333', '4444444444'],
    ['.1.1.1.1.1', '2.2.2.2.2.', '.3.3.3.3.3', '4.4.4.4.4.', '.5.5.5.5.5'],
    ['1........1', '22......22', '333....333', '4444..4444', '55555555..', '1TTTTTTTT1'],
    ['TTTTTTTTTT', '2222222222', '3.3.3.3.3.', '.4.4.4.4.4', '5555555555'],
    ['....11....', '...2222...', '..333333..', '.44TTTT44.', '555555555.', '.6666666..'],
    ['T1T1T1T1T1', '1T1T1T1T1T', '2222222222', 'T3T3T3T3T3', '4444444444', '5T5T5T5T5T']
  ];

  var CSS = '\
.bb-top{display:flex;justify-content:center;gap:16px;margin:2px 0 8px;color:var(--cream2);font-size:.9rem;flex-wrap:wrap}.bb-top b{color:var(--amber);font-size:1.05rem}\
.bb-wrap{display:flex;justify-content:center}\
.bb-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #12403f;cursor:none}\
.bb-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}';
  function injectCss() { if (document.getElementById('bb-css')) return; var s = document.createElement('style'); s.id = 'bb-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- logic (pure) ----
  function buildBricks(level) {
    var rows = LEVELS[level % LEVELS.length], out = [];
    rows.forEach(function (row, r) { row.split('').forEach(function (ch, c) { if (ch === '.') return; out.push({ x: BX + c * BW, y: BY + r * BH, hp: ch === 'T' ? 2 : 1, col: ch === 'T' ? '#8a8a8a' : ROWC[(+ch - 1) % ROWC.length] }); }); });
    return out;
  }
  /** Ball vs rectangle. Returns 'x', 'y' (the axis to flip) or '' for no hit. */
  function hitRect(b, r) {
    var cx = Math.max(r.x, Math.min(b.x, r.x + BW)), cy = Math.max(r.y, Math.min(b.y, r.y + BH)), dx = b.x - cx, dy = b.y - cy;
    if (dx * dx + dy * dy > BALL * BALL) return '';
    if (Math.abs(dx) > Math.abs(dy) * 1.05) return 'x';
    return 'y';
  }

  function mount(root, ctx) {
    injectCss();
    var cozy = ctx.get('mode', 'classic') === 'cozy';
    var level = 0, lives, score, bricks, balls, drops, px = W / 2, pw = 70, wideT = 0, slowT = 0, stuck, over, raf = 0, last = 0, msg = '', msgT = 0, keys = { l: false, r: false }, passes = 0;
    var top = mk('div', 'bb-top'); root.appendChild(top);
    var wrap = mk('div', 'bb-wrap'); root.appendChild(wrap);
    var cv = mk('canvas', 'bb-cv'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Brick breaker. Left and right arrows move the paddle, Space launches the ball.'); wrap.appendChild(cv);
    var g = cv.getContext('2d'), scale = 1, dpr = window.devicePixelRatio || 1;
    ctx.seg('Mode', [{ label: 'Classic', value: 'classic' }, { label: 'Cozy', value: 'cozy' }], cozy ? 'cozy' : 'classic', function (v) { cozy = v === 'cozy'; ctx.set('mode', v); newGame(); });
    ctx.grow();
    var bLaunch = ctx.button('Launch', function () { launch(); });

    function fit() {
      var a = ctx.inner(), s = Math.min(a.w / W, (a.h - top.offsetHeight - 56) / H); scale = Math.max(.35, Math.min(s, 1.6));
      cv.style.width = Math.floor(W * scale) + 'px'; cv.style.height = Math.floor(H * scale) + 'px'; cv.width = Math.floor(W * scale * dpr); cv.height = Math.floor(H * scale * dpr);
    }
    function head() { top.innerHTML = '<span>Level <b>' + (level + 1) + '</b></span><span>Score <b>' + score + '</b></span><span>' + (cozy ? 'Cozy' : 'Lives <b>' + lives + '</b>') + '</span><span>Best <b>' + (ctx.get('best:' + (cozy ? 'cozy' : 'classic'), 0) || '–') + '</b></span>'; }
    function speed() { return 330 + Math.min(level, 8) * 22 + Math.min(passes, 5) * 30; }
    function newBall(stick) { return { x: px, y: PY - PH / 2 - BALL, vx: 0, vy: 0, stuck: stick }; }
    function newLevel() {
      bricks = buildBricks(level); balls = [newBall(true)]; drops = []; wideT = 0; slowT = 0; pw = 70; head();
      ctx.say('Level ' + (level + 1) + '. Press Space or tap to launch.');
    }
    function newGame() {
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      level = 0; passes = 0; lives = 3; score = 0; over = false; px = W / 2; newLevel();
    }
    function launch() {
      if (over) return;
      balls.forEach(function (b) { if (b.stuck) { var a = -Math.PI / 2 + (Math.random() - .5) * .7; b.stuck = false; b.vx = Math.cos(a) * speed(); b.vy = Math.sin(a) * speed(); } });
    }
    function say(m) { msg = m; msgT = 1.4; ctx.say(m); }
    function loseBall() {
      if (cozy) { balls = [newBall(true)]; say('Back on the paddle.'); return; }
      lives--; head();
      if (lives <= 0) return end(false);
      balls = [newBall(true)]; wideT = 0; pw = 70; say(lives + (lives === 1 ? ' life left.' : ' lives left.'));
    }
    function end(won) {
      over = true; var k = 'best:' + (cozy ? 'cozy' : 'classic'), b = ctx.get(k, 0), rec = score > b; if (rec) ctx.set(k, score); head(); ctx.sfx(won ? 'win' : 'bad');
      ctx.endCard({ title: won ? 'Every bun cleared' : 'Out of lives', text: 'Score ' + score + (rec ? '. A new best.' : '. Best ' + b + '.'), buttons: [{ label: 'Play again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
    }
    function spawnDrop(x, y) {
      if (Math.random() > .16) return;
      var kinds = ['W', 'M', 'S']; if (!cozy && lives < 5) kinds.push('+');
      drops.push({ x: x, y: y, k: kinds[Math.floor(Math.random() * kinds.length)] });
    }
    function take(k) {
      ctx.sfx('chime', 4);
      if (k === 'W') { wideT = 12; say('Wide paddle'); }
      else if (k === 'S') { slowT = 8; say('Slow balls'); }
      else if (k === 'M') { var src = balls.filter(function (b) { return !b.stuck; })[0]; if (src) { for (var i = 0; i < 2; i++) { var a = Math.atan2(src.vy, src.vx) + (i ? .45 : -.45), s = Math.sqrt(src.vx * src.vx + src.vy * src.vy); balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, stuck: false }); } say('Three balls'); } }
      else if (k === '+') { lives++; say('Extra life'); head(); }
    }

    function update(dt) {
      if (over) return;
      if (keys.l) px -= 380 * dt; if (keys.r) px += 380 * dt;
      if (wideT > 0) { wideT -= dt; pw = wideT > 0 ? 110 : 70; }
      if (slowT > 0) slowT -= dt;
      px = Math.max(pw / 2 + 4, Math.min(W - pw / 2 - 4, px));
      var sub = Math.ceil(dt / .004), d = dt / sub, k = slowT > 0 ? .7 : 1;
      balls.forEach(function (b) { if (b.stuck) { b.x = px; b.y = PY - PH / 2 - BALL; } });
      for (var s = 0; s < sub; s++) balls.forEach(function (b) { if (!b.stuck) moveBall(b, d * k); });
      balls = balls.filter(function (b) { return !b.dead; });
      if (!balls.length) loseBall();
      drops.forEach(function (p) { p.y += 130 * dt; if (p.y > PY - PH && p.y < PY + PH && Math.abs(p.x - px) < pw / 2 + 8) { p.dead = true; take(p.k); } else if (p.y > H) p.dead = true; });
      drops = drops.filter(function (p) { return !p.dead; });
      if (!bricks.length && !over) {
        score += 100; level++; if (level % LEVELS.length === 0) passes++; ctx.sfx('win');
        if (level >= LEVELS.length * 2 && !cozy) return end(true);
        say('Level cleared'); newLevel();
      }
      if (msgT > 0) msgT -= dt;
    }
    function moveBall(b, d) {
      b.x += b.vx * d; b.y += b.vy * d;
      if (b.x < BALL + 3) { b.x = BALL + 3; b.vx = Math.abs(b.vx); } else if (b.x > W - BALL - 3) { b.x = W - BALL - 3; b.vx = -Math.abs(b.vx); }
      if (b.y < BALL + 3) { b.y = BALL + 3; b.vy = Math.abs(b.vy); }
      if (b.y > H + BALL) { b.dead = true; return; }
      // paddle
      if (b.vy > 0 && b.y + BALL >= PY - PH / 2 && b.y - BALL <= PY + PH / 2 && b.x >= px - pw / 2 - BALL && b.x <= px + pw / 2 + BALL) {
        var off = Math.max(-1, Math.min(1, (b.x - px) / (pw / 2))), a = -Math.PI / 2 + off * 1.0, sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = PY - PH / 2 - BALL; ctx.sfx('tap');
      }
      for (var i = 0; i < bricks.length; i++) {
        var r = bricks[i], h = hitRect(b, r); if (!h) continue;
        if (h === 'x') { b.vx = -b.vx; b.x += b.vx > 0 ? 2 : -2; } else { b.vy = -b.vy; b.y += b.vy > 0 ? 2 : -2; }
        r.hp--; ctx.sfx('place');
        if (r.hp <= 0) { bricks.splice(i, 1); score += 10; head(); spawnDrop(r.x + BW / 2, r.y + BH / 2); } else r.col = '#b8b8b8';
        break;
      }
    }

    function draw() {
      g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#06121a'); bg.addColorStop(1, '#170d06'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.fillStyle = '#12403f'; g.fillRect(0, 0, W, 3); g.fillRect(0, 0, 3, H); g.fillRect(W - 3, 0, 3, H);
      bricks.forEach(function (r) { g.fillStyle = r.col; g.fillRect(r.x + 1, r.y + 1, BW - 2, BH - 2); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(r.x + 1, r.y + 1, BW - 2, 4); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(r.x + 1, r.y + BH - 5, BW - 2, 4); });
      drops.forEach(function (p) { g.fillStyle = p.k === '+' ? '#e0523a' : p.k === 'W' ? '#5aa9d6' : p.k === 'M' ? '#7bd96b' : '#9b6bd6'; g.beginPath(); g.arc(p.x, p.y, 11, 0, 6.2832); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 13px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.k, p.x, p.y + 1); });
      g.fillStyle = '#9ff3ff'; g.beginPath(); g.roundRect ? g.roundRect(px - pw / 2, PY - PH / 2, pw, PH, 6) : g.rect(px - pw / 2, PY - PH / 2, pw, PH); g.fill();
      g.fillStyle = '#fff'; balls.forEach(function (b) { g.beginPath(); g.arc(b.x, b.y, BALL, 0, 6.2832); g.fill(); });
      if (balls.some(function (b) { return b.stuck; }) && !over) { g.fillStyle = 'rgba(255,211,122,.9)'; g.font = '16px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('Tap or press Space to launch', W / 2, 400); }
      if (wideT > 0 || slowT > 0) { g.fillStyle = 'rgba(246,231,200,.7)'; g.font = '12px system-ui,sans-serif'; g.textAlign = 'left'; g.fillText((wideT > 0 ? 'Wide ' + Math.ceil(wideT) + 's  ' : '') + (slowT > 0 ? 'Slow ' + Math.ceil(slowT) + 's' : ''), 10, H - 8); }
      if (msgT > 0) { g.globalAlpha = Math.min(1, msgT); g.fillStyle = 'rgba(15,8,3,.8)'; g.fillRect(80, 300, 240, 40); g.fillStyle = '#ffd37a'; g.font = 'bold 18px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(msg, 200, 326); g.globalAlpha = 1; }
    }
    function frame(ts) { raf = requestAnimationFrame(frame); var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts; update(dt); draw(); }

    function ptx(e) { var r = cv.getBoundingClientRect(); return (e.clientX - r.left) / scale; }
    cv.addEventListener('pointerdown', function (e) { cv.focus(); px = ptx(e); cv.setPointerCapture(e.pointerId); launch(); });
    cv.addEventListener('pointermove', function (e) { px = ptx(e); });
    cv.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') { keys.l = true; e.preventDefault(); } else if (e.key === 'ArrowRight' || e.key === 'd') { keys.r = true; e.preventDefault(); } else if (e.key === ' ' || e.key === 'Enter') { launch(); e.preventDefault(); }
    });
    cv.addEventListener('keyup', function (e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.l = false; else if (e.key === 'ArrowRight' || e.key === 'd') keys.r = false; });
    cv.addEventListener('blur', function () { keys.l = keys.r = false; });

    var onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    BakeryGames.defs['bun-breaker'].onResize = onResize;
    if (window.__BG_TEST) window.__bb = { bricks: function () { return bricks; }, balls: function () { return balls; }, launch: launch, update: update, lives: function () { return lives; }, level: function () { return level; }, score: function () { return score; }, buildBricks: buildBricks, hitRect: hitRect, setPx: function (x) { px = x; } };
    newGame(); fit(); cv.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
    return { newGame: newGame, destroy: function () { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); } };
  }

  BakeryGames.register({
    id: 'bun-breaker', title: 'Block Breaker', tag: 'Arcade · levels or cozy', blurb: 'Bounce the ball off the paddle and clear every block. Power-ups fall from broken blocks. Six levels, classic or cozy.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><g stroke="#06121a" stroke-width="1"><rect x="14" y="10" width="20" height="10" fill="#e0523a"/><rect x="36" y="10" width="20" height="10" fill="#ff8a3d"/><rect x="58" y="10" width="20" height="10" fill="#b7dcd5"/><rect x="80" y="10" width="20" height="10" fill="#7bd96b"/><rect x="14" y="22" width="20" height="10" fill="#5aa9d6"/><rect x="58" y="22" width="20" height="10" fill="#9b6bd6"/><rect x="80" y="22" width="20" height="10" fill="#e0523a"/></g><circle cx="52" cy="52" r="5" fill="#fff"/><rect x="38" y="68" width="40" height="7" rx="3.500" fill="#9ff3ff"/></svg>',
    help: '<p>Keep the ball in play and break every block. Grey blocks take two hits.</p><ul><li><b>Move:</b> drag or move the mouse across the board, or use the left and right arrows. Where the ball lands on the paddle sets its angle.</li><li><b>Launch:</b> tap, click or press Space.</li><li><b>Power-ups</b> drop from some blocks, so catch them: <b>W</b> wide paddle, <b>M</b> three balls, <b>S</b> slow balls, <b>+</b> an extra life.</li><li><b>Classic</b> gives you three lives. <b>Cozy</b> never takes a life: a dropped ball just goes back on the paddle.</li></ul><p>Your best score for each mode is kept on this device.</p>',
    rules: { buildBricks: buildBricks, hitRect: hitRect, LEVELS: LEVELS },
    mount: mount
  });
})();

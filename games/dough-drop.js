/* Dough Drop: a drop-and-merge physics game. Drop bakes into the crate; two of a kind merge into the next. Original code, own circle physics, hand-drawn canvas art. */
(function () {
  'use strict';
  var W = 400, H = 600, X0 = 20, X1 = 380, FLOOR = 574, LINE = 122, SPAWN_Y = 72;
  var R = [13, 18, 24, 30, 37, 45, 54, 64, 75, 87];
  var NAMES = ['sesame seed', 'raisin', 'shortbread', 'thumbprint cookie', 'cinnamon swirl', 'donut', 'fruit pie', 'round loaf', 'layer cake', 'honey cake'];
  var TWO_PI = Math.PI * 2;

  var CSS = '\
.dd-wrap{display:flex;flex-direction:column;align-items:center;gap:6px}\
.dd-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #6b4423;cursor:crosshair}\
.dd-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.dd-ladder{display:flex;gap:3px;align-items:flex-end;justify-content:center;flex-wrap:nowrap;opacity:.95}\
.dd-ladder canvas{display:block}\
.dd-ladder span{color:var(--muted);font-size:.7rem;align-self:center}';
  function injectCss() { if (document.getElementById('dd-css')) return; var s = document.createElement('style'); s.id = 'dd-css'; s.textContent = CSS; document.head.appendChild(s); }

  // ---------- pastry art (drawn once into sprites) ----------
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function disc(g, r, c1, c2) { var gr = g.createRadialGradient(-r * .3, -r * .35, r * .08, 0, 0, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TWO_PI); g.fill(); }
  function outline(g, r, col) { g.lineWidth = Math.max(1.4, r * .055); g.strokeStyle = col || 'rgba(40,20,8,.65)'; g.beginPath(); g.arc(0, 0, r - g.lineWidth / 2, 0, TWO_PI); g.stroke(); }
  function gloss(g, r, a) { g.save(); g.globalAlpha = a || .26; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-r * .36, -r * .44, r * .4, r * .18, -.6, 0, TWO_PI); g.fill(); g.restore(); }
  function bumps(g, r, n, b, fill) { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r - b, 0, TWO_PI); g.fill(); for (var i = 0; i < n; i++) { var a = (i + .5) / n * TWO_PI; g.beginPath(); g.arc(Math.cos(a) * (r - b), Math.sin(a) * (r - b), b, 0, TWO_PI); g.fill(); } }
  function spiral(g, r, turns, lw, col, ph) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); for (var t = 0; t <= turns * TWO_PI; t += .1) { var rad = t / (turns * TWO_PI) * r, a = t + (ph || 0); var x = Math.cos(a) * rad, y = Math.sin(a) * rad; if (t === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }

  var DRAW = [
    function (g, r) { disc(g, r, '#f7e8c0', '#cfae6a'); outline(g, r); g.fillStyle = 'rgba(120,80,30,.5)'; g.beginPath(); g.ellipse(r * .2, r * .25, r * .22, r * .1, .6, 0, TWO_PI); g.fill(); gloss(g, r, .4); },
    function (g, r) { disc(g, r, '#8a5368', '#2e1622'); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = r * .08; g.lineCap = 'round'; for (var i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-r * .55, i * r * .3); g.quadraticCurveTo(0, i * r * .3 + r * .18, r * .55, i * r * .3 - r * .06); g.stroke(); } outline(g, r); gloss(g, r, .3); },
    function (g, r) { bumps(g, r, 12, r * .12, '#e6c47c'); disc(g, r * .84, '#f6dd9d', '#d1a95c'); g.fillStyle = 'rgba(120,80,30,.45)'; for (var k = 0; k < 3; k++) for (var j = -1; j <= 1; j++) { g.beginPath(); g.arc(j * r * .26, (k - 1) * r * .22, r * .045, 0, TWO_PI); g.fill(); } outline(g, r, 'rgba(110,70,25,.7)'); gloss(g, r, .22); },
    function (g, r) { disc(g, r, '#ebc07e', '#b27a35'); var rg = rng(5); g.fillStyle = 'rgba(255,240,200,.55)'; for (var i = 0; i < 14; i++) { var a = rg() * TWO_PI, d = (.55 + rg() * .38) * r; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * .035, 0, TWO_PI); g.fill(); } var j = g.createRadialGradient(-r * .06, -r * .08, 1, 0, 0, r * .42); j.addColorStop(0, '#e58a62'); j.addColorStop(1, '#8e3a1e'); g.fillStyle = j; g.beginPath(); g.arc(0, 0, r * .4, 0, TWO_PI); g.fill(); g.strokeStyle = 'rgba(80,30,10,.5)'; g.lineWidth = r * .04; g.stroke(); outline(g, r); gloss(g, r, .22); },
    function (g, r) { disc(g, r, '#f1d19a', '#c99655'); spiral(g, r * .86, 2.6, r * .15, '#8a4824'); spiral(g, r * .86, 2.6, r * .06, 'rgba(255,240,205,.5)', .25); outline(g, r); gloss(g, r, .24); },
    function (g, r) { disc(g, r, '#e0a95e', '#a76e2c'); var gl = g.createRadialGradient(-r * .25, -r * .3, 1, 0, 0, r * .9); gl.addColorStop(0, '#fff8e4'); gl.addColorStop(1, '#ecd5a0'); g.fillStyle = gl; g.beginPath(); g.arc(0, 0, r * .86, 0, TWO_PI); g.fill(); var rg = rng(11), cols = ['#e08e1f', '#5f84a8', '#c4623a', '#86a35f', '#ffffff']; g.lineCap = 'round'; g.lineWidth = r * .06; for (var i = 0; i < 26; i++) { var a = rg() * TWO_PI, d = (.4 + rg() * .42) * r, ang = rg() * 3.14; g.strokeStyle = cols[i % 5]; g.beginPath(); g.moveTo(Math.cos(a) * d, Math.sin(a) * d); g.lineTo(Math.cos(a) * d + Math.cos(ang) * r * .09, Math.sin(a) * d + Math.sin(ang) * r * .09); g.stroke(); } g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, r * .27, 0, TWO_PI); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(70,35,10,.6)'; g.lineWidth = r * .05; g.beginPath(); g.arc(0, 0, r * .27, 0, TWO_PI); g.stroke(); outline(g, r); },
    function (g, r) { bumps(g, r, 18, r * .08, '#e0aa62'); disc(g, r * .9, '#efc784', '#c48a45'); g.save(); g.beginPath(); g.arc(0, 0, r * .74, 0, TWO_PI); g.clip(); var f = g.createRadialGradient(0, 0, 1, 0, 0, r * .74); f.addColorStop(0, '#a8444e'); f.addColorStop(1, '#5c1e2e'); g.fillStyle = f; g.fillRect(-r, -r, r * 2, r * 2); g.strokeStyle = '#e8b574'; g.lineWidth = r * .11; for (var i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(-r, i * r * .27 - r); g.lineTo(r, i * r * .27 + r); g.stroke(); g.beginPath(); g.moveTo(-r, i * r * .27 + r); g.lineTo(r, i * r * .27 - r); g.stroke(); } g.restore(); g.strokeStyle = '#c48a45'; g.lineWidth = r * .09; g.beginPath(); g.arc(0, 0, r * .76, 0, TWO_PI); g.stroke(); outline(g, r); gloss(g, r, .2); },
    function (g, r) { disc(g, r, '#d79a4f', '#8a561f'); var rg = rng(23); g.fillStyle = 'rgba(255,245,215,.55)'; for (var i = 0; i < 40; i++) { var a = rg() * TWO_PI, d = Math.sqrt(rg()) * r * .92; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * (.012 + rg() * .02), 0, TWO_PI); g.fill(); } g.lineCap = 'round'; for (var k = -1; k <= 1; k++) { g.strokeStyle = 'rgba(90,50,15,.5)'; g.lineWidth = r * .14; g.beginPath(); g.moveTo(-r * .55, k * r * .3 + r * .04); g.quadraticCurveTo(0, k * r * .3 - r * .2, r * .55, k * r * .3 + r * .04); g.stroke(); g.strokeStyle = '#f6dfaa'; g.lineWidth = r * .09; g.beginPath(); g.moveTo(-r * .55, k * r * .3); g.quadraticCurveTo(0, k * r * .3 - r * .22, r * .55, k * r * .3); g.stroke(); } outline(g, r); gloss(g, r, .2); },
    function (g, r) { disc(g, r, '#e9c38a', '#b98543'); bumps(g, r * .98, 16, r * .08, '#fff3d6'); disc(g, r * .86, '#fffaf0', '#f0dcb0'); for (var i = 0; i < 14; i++) { var a = i / 14 * TWO_PI; g.fillStyle = i % 2 ? '#e8b04a' : '#5f84a8'; g.beginPath(); g.arc(Math.cos(a) * r * .66, Math.sin(a) * r * .66, r * .065, 0, TWO_PI); g.fill(); } for (var p = 0; p < 8; p++) { var b = p / 8 * TWO_PI; g.fillStyle = '#f2a93b'; g.beginPath(); g.ellipse(Math.cos(b) * r * .22, Math.sin(b) * r * .22, r * .15, r * .07, b, 0, TWO_PI); g.fill(); } g.fillStyle = '#c4623a'; g.beginPath(); g.arc(0, 0, r * .1, 0, TWO_PI); g.fill(); outline(g, r); gloss(g, r, .2); },
    function (g, r) {
      var halo = g.createRadialGradient(0, 0, r * .7, 0, 0, r * 1.06); halo.addColorStop(0, 'rgba(255,211,107,.55)'); halo.addColorStop(1, 'rgba(255,211,107,0)'); g.fillStyle = halo; g.beginPath(); g.arc(0, 0, r * 1.06, 0, TWO_PI); g.fill();
      disc(g, r * .96, '#ffe08a', '#b8760e'); g.save(); g.beginPath(); g.arc(0, 0, r * .82, 0, TWO_PI); g.clip(); g.strokeStyle = 'rgba(122,66,6,.55)'; g.lineWidth = r * .035; var s = r * .2;
      for (var row = -6; row <= 6; row++) for (var col = -6; col <= 6; col++) { var cx = col * s * 1.732 + (row % 2 ? s * .866 : 0), cy = row * s * 1.5; g.beginPath(); for (var k = 0; k < 6; k++) { var a = k / 6 * TWO_PI + Math.PI / 6; var x = cx + Math.cos(a) * s * .98, y = cy + Math.sin(a) * s * .98; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.stroke(); }
      g.restore();
      for (var i = 0; i < 20; i++) { var an = i / 20 * TWO_PI; g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(Math.cos(an) * r * .88, Math.sin(an) * r * .88, r * .045, 0, TWO_PI); g.fill(); }
      g.fillStyle = '#fff6dc'; g.strokeStyle = '#8a5a0c'; g.lineWidth = r * .03; g.beginPath(); for (var q = 0; q < 8; q++) { var rr = q % 2 ? r * .1 : r * .24, aa = q * Math.PI / 4 - Math.PI / 2; var xx = Math.cos(aa) * rr, yy = Math.sin(aa) * rr; if (q) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.closePath(); g.fill(); g.stroke();
      outline(g, r * .96, 'rgba(100,55,5,.7)'); gloss(g, r, .3);
    }
  ];

  function mount(root, ctx) {
    injectCss();
    var mode = ctx.get('mode', 'cozy'), best = ctx.get('best', 0);
    var dpr = Math.min(2, window.devicePixelRatio || 1), k = 1;
    var wrap = document.createElement('div'); wrap.className = 'dd-wrap'; root.appendChild(wrap);
    var cv = document.createElement('canvas'); cv.className = 'dd-cv'; cv.tabIndex = 0; cv.setAttribute('role', 'application');
    cv.setAttribute('aria-label', 'Dough Drop. Left and right arrows move the next bake, space or enter drops it. Two of a kind merge into the next bake.');
    wrap.appendChild(cv);
    var ladder = document.createElement('div'); ladder.className = 'dd-ladder'; ladder.setAttribute('aria-hidden', 'true'); wrap.appendChild(ladder);
    var g = cv.getContext('2d');
    var sprites = [], bodies, parts, score, held, next, holdX, over, canDrop, raf = 0, last = 0, acc = 0, frame = 0, nid = 1, rings, ptrDown = false, highest;

    ctx.seg('Mode', [{ label: 'Cozy', value: 'cozy' }, { label: 'Challenge', value: 'challenge' }], mode, function (v) { mode = v; ctx.set('mode', v); newGame(); });
    var stat = ctx.stat(); ctx.grow();
    var bNudge = ctx.button('Nudge', nudge);

    function size() {
      var inn = ctx.inner(), availH = inn.h - 56, availW = inn.w;
      var w = Math.floor(Math.max(220, Math.min(document.fullscreenElement ? 640 : 440, availW, availH * W / H)));
      cv.style.width = w + 'px'; cv.style.height = Math.round(w * H / W) + 'px';
      var nk = (w / W) * dpr; cv.width = Math.round(W * nk); cv.height = Math.round(H * nk);
      if (Math.abs(nk - k) > 0.01 || !sprites.length) { k = nk; makeSprites(); }
      k = nk;
    }
    function makeSprites() {
      sprites = R.map(function (r, lv) {
        var pad = 8, s = Math.ceil((r + pad) * 2 * k), c = document.createElement('canvas'); c.width = c.height = s;
        var x = c.getContext('2d'); x.scale(k, k); x.translate(r + pad, r + pad); DRAW[lv](x, r); c._pad = pad; return c;
      });
      ladder.innerHTML = '';
      R.forEach(function (r, lv) {
        var c = document.createElement('canvas'), d = Math.min(26, 10 + lv * 1.9), sc = d / (2 * r + 16); c.width = c.height = Math.ceil(d * 2); c.style.width = c.style.height = Math.ceil(d) + 'px';
        var x = c.getContext('2d'); x.scale(2, 2); x.translate(d / 2, d / 2); x.scale(sc * 1.0, sc * 1.0); DRAW[lv](x, r); ladder.appendChild(c);
        if (lv < R.length - 1) { var sp = document.createElement('span'); sp.textContent = '›'; ladder.appendChild(sp); }
      });
    }
    function pick() { var w = [5, 4, 3, 2, 1], t = Math.random() * 15, a = 0; for (var i = 0; i < 5; i++) { a += w[i]; if (t < a) return i; } return 0; }
    function newGame() {
      bodies = []; parts = []; rings = []; score = 0; over = false; canDrop = true; held = pick(); next = pick(); holdX = (X0 + X1) / 2; frame = 0;
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      updStat(); ctx.say('New game. Drop a bake.');
    }
    function updStat() { stat.innerHTML = 'Score <b>' + score + '</b> · Best <b>' + best + '</b>'; bNudge.disabled = mode !== 'cozy' || over; }
    function clampX(x, lv) { return Math.max(X0 + R[lv] + 1, Math.min(X1 - R[lv] - 1, x)); }

    function drop() {
      if (over || !canDrop) return; ctx.sfx('place');
      var x = clampX(holdX, held), b = { id: nid++, x: x, y: SPAWN_Y, px: x, py: SPAWN_Y, r: R[held], lv: held, m: R[held] * R[held], ang: Math.random() * 6, born: frame, pop: 0, over: 0, dead: false };
      bodies.push(b); held = next; next = pick(); canDrop = false; setTimeout(function () { canDrop = true; }, ctx.reduced ? 250 : 480);
    }
    function nudge() { bodies.forEach(function (b) { b.px -= (Math.random() - .5) * 5; b.py += 3 + Math.random() * 3; }); ctx.sfx('tap'); }

    function physics() {
      var SUB = 4, ITER = 3, gr = .55 / (SUB * SUB), i, j, n = bodies.length;
      for (var s = 0; s < SUB; s++) {
        for (i = 0; i < n; i++) { var b = bodies[i]; var vx = (b.x - b.px) * .998, vy = (b.y - b.py) * .998; b.px = b.x; b.py = b.y; b.x += vx; b.y += vy + gr * 1; b.ang += vx / b.r * .6; }
        for (var it = 0; it < ITER; it++) {
          for (i = 0; i < n; i++) {
            var a = bodies[i];
            for (j = i + 1; j < n; j++) {
              var c = bodies[j], dx = c.x - a.x, dy = c.y - a.y, md = a.r + c.r;
              if (dx * dx + dy * dy >= md * md) continue; var d = Math.sqrt(dx * dx + dy * dy) || .001, ov = md - d, nx = dx / d, ny = dy / d, tm = a.m + c.m;
              if (a.lv === c.lv && !a.dead && !c.dead && a.lv < 10 && ov > -1) { a.merge = c; c.dead = false; }
              var wa = c.m / tm, wc = a.m / tm; a.x -= nx * ov * wa * .9; a.y -= ny * ov * wa * .9; c.x += nx * ov * wc * .9; c.y += ny * ov * wc * .9;
              if (it === ITER - 1) { var rvx = (a.x - a.px) - (c.x - c.px), rvy = (a.y - a.py) - (c.y - c.py), rt = rvx * -ny + rvy * nx, f = rt * .06; a.px += -ny * f * wa; a.py += nx * f * wa; c.px -= -ny * f * wc; c.py -= nx * f * wc; }
            }
          }
          for (i = 0; i < n; i++) {
            var q = bodies[i];
            if (q.x < X0 + q.r) q.x = X0 + q.r; if (q.x > X1 - q.r) q.x = X1 - q.r;
            if (q.y > FLOOR - q.r) { q.y = FLOOR - q.r; q.px += (q.x - q.px) * .06; }
          }
        }
      }
    }
    function merges() {
      var out = [], used = {};
      bodies.forEach(function (a) { var c = a.merge; a.merge = null; if (!c || used[a.id] || used[c.id] || a.lv !== c.lv) return; used[a.id] = used[c.id] = 1; out.push([a, c]); });
      if (!out.length) return;
      out.forEach(function (pr) {
        var a = pr[0], c = pr[1], lv = a.lv, x = (a.x * c.m + c.x * a.m) / (a.m + c.m), y = (a.y * c.m + c.y * a.m) / (a.m + c.m);
        a.dead = c.dead = true; crumbs(x, y, lv);
        rings.push({ x: x, y: y, r: R[lv], t: 0 });
        if (lv === 9) { score += 500; ctx.toast('Two honey cakes. The whole shelf says thank you.'); ctx.sfx('win'); ctx.say('Two honey cakes vanish. Bonus 500.'); return; }
        var nl = lv + 1, nb = { id: nid++, x: x, y: y, px: x, py: y, r: R[nl], m: R[nl] * R[nl], lv: nl, ang: a.ang, born: frame, pop: 12, over: 0, dead: false };
        bodies.push(nb); score += (nl + 1) * (nl + 2) / 2; ctx.sfx('chime', nl); ctx.say('Merged into a ' + NAMES[nl]);
      });
      bodies = bodies.filter(function (b) { return !b.dead; }); updStat();
      if (score > best) { best = score; ctx.set('best', best); }
    }
    function crumbs(x, y, lv) {
      if (ctx.reduced) return; var cols = ['#f2c36b', '#e0a95e', '#c4623a', '#fff0c8'];
      for (var i = 0; i < 8 + lv; i++) { var a = Math.random() * TWO_PI, sp = 1 + Math.random() * 2.6; parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 28 + Math.random() * 14, c: cols[i % 4], s: 1.5 + Math.random() * 2 }); }
    }
    function checkOver(dt) {
      var warn = false, trip = false;
      bodies.forEach(function (b) {
        if (frame - b.born < 70) { b.over = 0; return; }
        if (b.y - b.r < LINE) { b.over += dt; warn = true; if (b.over > 2) trip = true; } else b.over = 0;
      });
      highest = warn;
      if (!trip) return;
      if (mode === 'challenge') { over = true; ctx.sfx('bad'); updStat(); ctx.say('Game over. Score ' + score);
        ctx.endCard({ title: 'The shelf is full', text: 'Score ' + score + (score >= best && score > 0 ? ' — a new best.' : '. Best ' + best + '.'), buttons: [{ label: 'Bake again', primary: true, fn: newGame }, { label: 'Cozy mode', fn: function () { mode = 'cozy'; ctx.set('mode', 'cozy'); newGame(); } }] }); }
      else {
        var lows = {}; bodies.forEach(function (b) { lows[b.lv] = 1; }); var keep = Object.keys(lows).map(Number).sort(function (a, b) { return a - b; }).slice(0, 2);
        bodies.forEach(function (b) { if (keep.indexOf(b.lv) >= 0) { crumbs(b.x, b.y, b.lv); b.dead = true; } }); bodies = bodies.filter(function (b) { return !b.dead; });
        bodies.forEach(function (b) { b.over = 0; }); ctx.toast('The shelf was full, so the little ones were swept up.'); ctx.say('Shelf full. Smallest bakes swept away.');
      }
    }

    function draw() {
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
      // crate and backdrop
      var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2a180d'); bg.addColorStop(1, '#4a2e18'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var lamp = g.createRadialGradient(W / 2, 20, 10, W / 2, 20, 360); lamp.addColorStop(0, 'rgba(255,200,110,.38)'); lamp.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = lamp; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (var y = 150; y < FLOOR; y += 46) { g.beginPath(); g.moveTo(X0, y); g.lineTo(X1, y); g.stroke(); }
      // walls
      var wall = g.createLinearGradient(0, 0, X0, 0); wall.addColorStop(0, '#5a3719'); wall.addColorStop(1, '#7d4f27');
      g.fillStyle = wall; g.fillRect(0, LINE - 40, X0, H - LINE + 40); g.fillStyle = '#7d4f27'; g.fillRect(X1, LINE - 40, W - X1, H - LINE + 40);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X0 - 2, LINE - 40, 2, H); g.fillRect(X1, LINE - 40, 2, H);
      var fl = g.createLinearGradient(0, FLOOR, 0, H); fl.addColorStop(0, '#8a5a2b'); fl.addColorStop(1, '#4a2c12'); g.fillStyle = fl; g.fillRect(0, FLOOR, W, H - FLOOR);
      g.fillStyle = 'rgba(255,230,180,.12)'; g.fillRect(0, FLOOR, W, 3);
      // danger line
      g.save(); g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = highest ? (frame % 30 < 15 ? '#f2a93b' : '#c4623a') : 'rgba(246,231,200,.28)'; g.beginPath(); g.moveTo(X0, LINE); g.lineTo(X1, LINE); g.stroke(); g.restore();
      // bodies
      bodies.forEach(function (b) {
        var sp = sprites[b.lv], pad = sp._pad, sc = 1 + (b.pop > 0 ? .22 * b.pop / 12 : 0);
        g.save(); g.translate(b.x, b.y); g.rotate(b.ang); g.scale(sc, sc); g.drawImage(sp, -(b.r + pad), -(b.r + pad), (b.r + pad) * 2, (b.r + pad) * 2); g.restore();
        if (b.pop > 0) b.pop--;
      });
      rings.forEach(function (rg) { g.strokeStyle = 'rgba(255,224,150,' + (1 - rg.t / 14) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(rg.x, rg.y, rg.r * (.8 + rg.t / 14 * .7), 0, TWO_PI); g.stroke(); rg.t++; });
      rings = rings.filter(function (r) { return r.t < 14; });
      parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += .12; p.life--; g.globalAlpha = Math.max(0, p.life / 30); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s); }); g.globalAlpha = 1;
      parts = parts.filter(function (p) { return p.life > 0; });
      // held piece and guide
      if (!over) {
        var hx = clampX(holdX, held), sp2 = sprites[held], pd = sp2._pad;
        g.save(); g.globalAlpha = canDrop ? .95 : .35; g.drawImage(sp2, hx - R[held] - pd, SPAWN_Y - R[held] - pd, (R[held] + pd) * 2, (R[held] + pd) * 2); g.restore();
        if (canDrop) { g.save(); g.strokeStyle = 'rgba(246,231,200,.18)'; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(hx, SPAWN_Y + R[held]); g.lineTo(hx, FLOOR); g.stroke(); g.restore(); }
        // next preview
        g.fillStyle = 'rgba(246,231,200,.7)'; g.font = '12px system-ui,sans-serif'; g.textAlign = 'right'; g.fillText('next', W - 14, 24);
        var np = sprites[next], nsc = Math.min(1, 24 / R[next]), npd = np._pad; g.save(); g.translate(W - 34, 52); g.scale(nsc, nsc); g.drawImage(np, -(R[next] + npd), -(R[next] + npd), (R[next] + npd) * 2, (R[next] + npd) * 2); g.restore();
      }
    }
    function loop(t) {
      raf = requestAnimationFrame(loop); if (!last) last = t; var dt = Math.min(50, t - last); last = t; acc += dt;
      var steps = 0; while (acc >= 16.667 && steps < 3) { acc -= 16.667; steps++; frame++; if (!over) { physics(); merges(); checkOver(1 / 60); } }
      if (steps === 3) acc = 0; draw();
    }
    // input
    function lx(e) { var r = cv.getBoundingClientRect(); return (e.clientX - r.left) * (W / r.width); }
    cv.addEventListener('pointerdown', function (e) { ptrDown = true; holdX = lx(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener('pointermove', function (e) { holdX = lx(e); });
    cv.addEventListener('pointerup', function (e) { if (ptrDown) { holdX = lx(e); ptrDown = false; drop(); } });
    cv.addEventListener('pointercancel', function () { ptrDown = false; });
    cv.addEventListener('keydown', function (e) {
      var kx = e.key;
      if (kx === 'ArrowLeft') holdX = clampX(holdX, held) - 14; else if (kx === 'ArrowRight') holdX = clampX(holdX, held) + 14;
      else if (kx === ' ' || kx === 'Enter' || kx === 'ArrowDown') drop(); else return; e.preventDefault();
    });
    document.addEventListener('visibilitychange', onVis); function onVis() { last = 0; acc = 0; }

    if (window.__BG_TEST) window.__dd = { bodies: function () { return bodies; }, score: function () { return score; }, over: function () { return over; } };
    newGame(); size(); last = 0; raf = requestAnimationFrame(loop);
    var ro = null; try { ro = new ResizeObserver(function () { size(); }); ro.observe(root); } catch (e) {}
    return { newGame: newGame, destroy: function () { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); if (ro) ro.disconnect(); } };
  }

  BakeryGames.register({
    id: 'dough-drop', title: 'Dough Drop', tag: 'Physics · merge', blurb: 'Drop bakes into the crate. Two of a kind merge into the next: seed, raisin, cookie, bun, donut, pie, loaf, cake, honey cake.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><defs><radialGradient id="id1" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#fff8e4"/><stop offset="1" stop-color="#ecd5a0"/></radialGradient></defs><circle cx="38" cy="46" r="26" fill="#d79a4f" stroke="#7a4b22" stroke-width="2"/><circle cx="38" cy="46" r="21" fill="url(#id1)"/><circle cx="38" cy="46" r="7" fill="#2a1a0f"/><circle cx="82" cy="58" r="17" fill="#e6c47c" stroke="#8a5a2b" stroke-width="2"/><circle cx="82" cy="58" r="7" fill="#c4623a"/><circle cx="92" cy="26" r="11" fill="#cfae6a" stroke="#8a5a2b" stroke-width="2"/><circle cx="62" cy="22" r="7" fill="#5c2f45"/></svg>',
    help: '<p>Move the next bake left and right, then drop it. When two of the same kind touch, they merge into the next one up the ladder shown under the crate.</p><ul><li><b>Touch or mouse:</b> slide to aim, release to drop. <b>Keyboard:</b> arrows aim, Space or Enter drops.</li><li>Two honey cakes make each other vanish for a bonus.</li><li><b>Cozy:</b> if the shelf fills past the dashed line, the smallest bakes are swept away. There is no way to lose, and Nudge gives the pile a shake.</li><li><b>Challenge:</b> if a bake stays above the dashed line for two seconds, the game ends.</li></ul>',
    mount: mount
  });
})();

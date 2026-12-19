/* Ore Drop: a drop-and-merge physics game. Drop ore into the cave; two of a kind merge into the next. Original code, own circle physics, hand-drawn canvas art. */
(function () {
  'use strict';
  var W = 400, H = 600, X0 = 20, X1 = 380, FLOOR = 574, LINE = 122, SPAWN_Y = 72;
  var R = [13, 18, 24, 30, 37, 45, 54, 64, 75, 87];
  var NAMES = ['coal', 'copper', 'iron', 'gold', 'redstone', 'lapis', 'emerald', 'diamond', 'amethyst', 'dragon egg'];
  var TWO_PI = Math.PI * 2;

  var CSS = '\
.dd-wrap{display:flex;flex-direction:column;align-items:center;gap:6px}\
.dd-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #12403f;cursor:crosshair}\
.dd-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.dd-ladder{display:flex;gap:3px;align-items:flex-end;justify-content:center;flex-wrap:nowrap;opacity:.95}\
.dd-ladder canvas{display:block}\
.dd-queue{display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;font-size:.8rem;color:var(--cream2);min-height:34px}\
.dd-queue .q{display:flex;align-items:center;gap:4px}\
.dd-queue .q.now{color:var(--focus);font-weight:700}\
.dd-queue small{color:var(--muted);text-transform:uppercase;letter-spacing:.06em;font-size:.65rem}\
.dd-cv.pick{cursor:pointer;box-shadow:0 0 0 3px #ff8a3d,0 6px 20px rgba(0,0,0,.5)}\
.dd-ladder span{color:var(--muted);font-size:.7rem;align-self:center}';
  function injectCss() { if (document.getElementById('dd-css')) return; var s = document.createElement('style'); s.id = 'dd-css'; s.textContent = CSS; document.head.appendChild(s); }

  // ---------- helpers ----------
  function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function disc(g, r, c1, c2) { var gr = g.createRadialGradient(-r * .3, -r * .35, r * .08, 0, 0, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TWO_PI); g.fill(); }
  function outline(g, r, col) { g.lineWidth = Math.max(1.4, r * .055); g.strokeStyle = col || 'rgba(40,20,8,.65)'; g.beginPath(); g.arc(0, 0, r - g.lineWidth / 2, 0, TWO_PI); g.stroke(); }
  function gloss(g, r, a) { g.save(); g.globalAlpha = a || .26; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-r * .36, -r * .44, r * .4, r * .18, -.6, 0, TWO_PI); g.fill(); g.restore(); }
  function bumps(g, r, n, b, fill) { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r - b, 0, TWO_PI); g.fill(); for (var i = 0; i < n; i++) { var a = (i + .5) / n * TWO_PI; g.beginPath(); g.arc(Math.cos(a) * (r - b), Math.sin(a) * (r - b), b, 0, TWO_PI); g.fill(); } }
  function spiral(g, r, turns, lw, col, ph) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); for (var t = 0; t <= turns * TWO_PI; t += .1) { var rad = t / (turns * TWO_PI) * r, a = t + (ph || 0); var x = Math.cos(a) * rad, y = Math.sin(a) * rad; if (t === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }

  // ---------- ore art (drawn once into sprites) ----------
  function stone(g, r, c1, c2) { disc(g, r, c1, c2); }
  function chunks(g, r, seed, n, col, lo, hi, edge) {
    var rg = rng(seed); g.save(); g.beginPath(); g.arc(0, 0, r * .9, 0, TWO_PI); g.clip();
    for (var i = 0; i < n; i++) {
      var a = rg() * TWO_PI, d = Math.sqrt(rg()) * r * .82, cx = Math.cos(a) * d, cy = Math.sin(a) * d, s = r * (lo + rg() * (hi - lo)), k = 5 + Math.floor(rg() * 3), ph = rg() * TWO_PI;
      g.beginPath(); for (var j = 0; j < k; j++) { var aa = ph + j / k * TWO_PI, rr = s * (.65 + rg() * .45); var x = cx + Math.cos(aa) * rr, y = cy + Math.sin(aa) * rr; if (j) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath();
      g.fillStyle = Array.isArray(col) ? col[i % col.length] : col; g.fill();
      if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(.8, r * .02); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(cx - s * .25, cy - s * .3, s * .22, 0, TWO_PI); g.fill();
    }
    g.restore();
  }
  function glow(g, x, y, rad, col) { var gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TWO_PI); g.fill(); }
  function rim(g, r) { outline(g, r, 'rgba(0,0,0,.7)'); }
  function facet(g, cx, cy, s, cols) { // a faceted gem (hexagon with inner facets)
    var pts = []; for (var i = 0; i < 6; i++) { var a = i / 6 * TWO_PI - Math.PI / 2; pts.push([cx + Math.cos(a) * s, cy + Math.sin(a) * s * .95]); }
    g.fillStyle = cols[1]; g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fill();
    g.fillStyle = cols[0]; g.beginPath(); g.moveTo(pts[5][0], pts[5][1]); g.lineTo(pts[0][0], pts[0][1]); g.lineTo(cx, cy); g.closePath(); g.fill();
    g.fillStyle = cols[2]; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.lineTo(cx, cy); g.closePath(); g.fill();
    g.fillStyle = cols[3]; g.beginPath(); g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]); g.lineTo(cx, cy); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = Math.max(.8, s * .06); g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.stroke();
  }

  var DRAW = [
    // coal: black lumps
    function (g, r) { stone(g, r, '#4a5057', '#15181b'); chunks(g, r, 3, 7, ['#262b30', '#0d0f11', '#33393f'], .14, .3, 'rgba(0,0,0,.5)'); rim(g, r); gloss(g, r, .3); },
    // copper: orange stone with green patina
    function (g, r) { stone(g, r, '#e8955a', '#8a4a22'); chunks(g, r, 7, 6, ['#3fb59a', '#2f8f7c'], .1, .2); chunks(g, r, 9, 6, ['#c8693a', '#f2a56c'], .1, .22, 'rgba(90,40,10,.5)'); rim(g, r); gloss(g, r, .35); },
    // iron: grey stone with tan flecks
    function (g, r) { stone(g, r, '#aab0b6', '#5c6268'); chunks(g, r, 13, 9, ['#e6c3a6', '#d2a07f', '#c9a58a'], .08, .18, 'rgba(70,50,40,.5)'); rim(g, r); gloss(g, r, .34); },
    // gold: stone with gold nuggets
    function (g, r) { stone(g, r, '#9a9fa4', '#4f5459'); chunks(g, r, 17, 7, ['#ffd23f', '#ffb81c', '#ffe680'], .12, .24, 'rgba(120,70,0,.6)'); rim(g, r); gloss(g, r, .34); },
    // redstone: dark stone with glowing red dust
    function (g, r) { stone(g, r, '#6a6e73', '#2c2f33'); var rg = rng(21), i; for (i = 0; i < 9; i++) { var a = rg() * TWO_PI, d = Math.sqrt(rg()) * r * .72; glow(g, Math.cos(a) * d, Math.sin(a) * d, r * .3, 'rgba(255,60,40,.55)'); }
      chunks(g, r, 23, 9, ['#ff2a1c', '#d10f0f', '#ff5a36'], .06, .15); rim(g, r); gloss(g, r, .28); },
    // lapis: deep blue with gold and white specks
    function (g, r) { stone(g, r, '#3d63d0', '#14246e'); chunks(g, r, 29, 8, ['#2749b8', '#4f7cf0', '#1b2f86'], .1, .22, 'rgba(10,20,70,.6)'); chunks(g, r, 31, 8, ['#f6d64a', '#ffffff'], .025, .05); rim(g, r); gloss(g, r, .36); },
    // emerald: stone holding green gems
    function (g, r) { stone(g, r, '#8f979c', '#464c51'); var cols = ['#7bf0a3', '#17b25a', '#3fd77f', '#0c7a3a'];
      facet(g, -r * .3, r * .1, r * .36, cols); facet(g, r * .3, -r * .12, r * .3, cols); facet(g, r * .12, r * .42, r * .24, cols); rim(g, r); gloss(g, r, .26); },
    // diamond: big pale crystal
    function (g, r) { disc(g, r, '#c9f6ff', '#4fbfd6'); var cols = ['#ffffff', '#9ee8f5', '#d6fbff', '#5fd0e6']; facet(g, 0, 0, r * .82, cols);
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = r * .04; g.beginPath(); g.moveTo(-r * .4, -r * .5); g.lineTo(-r * .1, -r * .15); g.stroke(); rim(g, r);
      g.fillStyle = '#fff'; [[.45, -.55, .1], [-.5, .45, .07]].forEach(function (s) { g.beginPath(); g.moveTo(s[0] * r, (s[1] - s[2] * 2) * r); g.lineTo((s[0] + s[2] * .5) * r, s[1] * r); g.lineTo(s[0] * r, (s[1] + s[2] * 2) * r); g.lineTo((s[0] - s[2] * .5) * r, s[1] * r); g.closePath(); g.fill(); }); },
    // amethyst: geode with purple crystal spikes
    function (g, r) { disc(g, r, '#6c6f75', '#2f3236'); g.save(); g.beginPath(); g.arc(0, 0, r * .8, 0, TWO_PI); g.clip(); var bgc = g.createRadialGradient(0, 0, 1, 0, 0, r * .8); bgc.addColorStop(0, '#e9c6ff'); bgc.addColorStop(1, '#6a2fb0'); g.fillStyle = bgc; g.fillRect(-r, -r, 2 * r, 2 * r);
      var rg = rng(41); for (var i = 0; i < 16; i++) { var a = i / 16 * TWO_PI + rg() * .2, L = r * (.35 + rg() * .3), w = r * .09; g.fillStyle = i % 2 ? '#b565f0' : '#8a3fd8'; g.beginPath(); g.moveTo(Math.cos(a) * r * .8 + Math.cos(a + 1.57) * w, Math.sin(a) * r * .8 + Math.sin(a + 1.57) * w); g.lineTo(Math.cos(a) * (r * .8 - L), Math.sin(a) * (r * .8 - L)); g.lineTo(Math.cos(a) * r * .8 - Math.cos(a + 1.57) * w, Math.sin(a) * r * .8 - Math.sin(a + 1.57) * w); g.closePath(); g.fill(); }
      g.restore(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = r * .03; g.beginPath(); g.arc(0, 0, r * .8, 0, TWO_PI); g.stroke(); rim(g, r); gloss(g, r, .3); },
    // dragon egg: obsidian with purple glow and scales
    function (g, r) {
      var halo = g.createRadialGradient(0, 0, r * .7, 0, 0, r * 1.08); halo.addColorStop(0, 'rgba(190,90,255,.6)'); halo.addColorStop(1, 'rgba(190,90,255,0)'); g.fillStyle = halo; g.beginPath(); g.arc(0, 0, r * 1.08, 0, TWO_PI); g.fill();
      disc(g, r * .96, '#2b1d45', '#07030f'); g.save(); g.beginPath(); g.arc(0, 0, r * .92, 0, TWO_PI); g.clip();
      var s = r * .2; g.strokeStyle = 'rgba(190,110,255,.5)'; g.lineWidth = r * .03; for (var row = -6; row <= 6; row++) for (var col = -6; col <= 6; col++) { var cx = col * s * 1.7 + (row % 2 ? s * .85 : 0), cy = row * s * .85; g.beginPath(); g.arc(cx, cy, s * .85, 0, Math.PI); g.stroke(); }
      var rg = rng(47); for (var i = 0; i < 7; i++) { var a = rg() * TWO_PI, d = Math.sqrt(rg()) * r * .7; glow(g, Math.cos(a) * d, Math.sin(a) * d, r * .22, 'rgba(255,120,255,.5)'); }
      g.restore(); g.strokeStyle = '#ff9bff'; g.lineWidth = r * .04; g.lineCap = 'round'; g.beginPath(); g.moveTo(-r * .1, -r * .6); g.lineTo(r * .1, -r * .25); g.lineTo(-r * .08, r * .05); g.lineTo(r * .12, r * .4); g.stroke();
      outline(g, r * .96, 'rgba(230,170,255,.8)'); gloss(g, r, .28);
    }
  ];

  function mount(root, ctx) {
    injectCss();
    var mode = ctx.get('mode', 'cozy'), best = ctx.get('best', 0);
    var dpr = Math.min(2, window.devicePixelRatio || 1), k = 1;
    var wrap = document.createElement('div'); wrap.className = 'dd-wrap'; root.appendChild(wrap);
    var cv = document.createElement('canvas'); cv.className = 'dd-cv'; cv.tabIndex = 0; cv.setAttribute('role', 'application');
    cv.setAttribute('aria-label', 'Ore Drop. Left and right arrows move the next ore, space or enter drops it. Two of a kind merge into the next ore.');
    wrap.appendChild(cv);
    var queueEl = document.createElement('div'); queueEl.className = 'dd-queue'; queueEl.setAttribute('aria-live', 'polite'); wrap.insertBefore(queueEl, cv);
    var ladder = document.createElement('div'); ladder.className = 'dd-ladder'; ladder.setAttribute('aria-hidden', 'true'); wrap.appendChild(ladder);
    var g = cv.getContext('2d');
    var sprites = [], bodies, parts, score, held, next, later = [], swaps = 3, takeouts = 1, picking = false, pickIdx = -1, holdX, over, canDrop, raf = 0, last = 0, acc = 0, frame = 0, nid = 1, rings, ptrDown = false, highest;

    ctx.seg('Mode', [{ label: 'Cozy', value: 'cozy' }, { label: 'Challenge', value: 'challenge' }], mode, function (v) { mode = v; ctx.set('mode', v); newGame(); });
    var stat = ctx.stat(); ctx.grow();
    var bNudge = ctx.button('Nudge', nudge);
    var bSwap = ctx.button('Swap', swap), bTake = ctx.button('Take one out', toggleTake);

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
        var c = document.createElement('canvas'), d = Math.min(26, 10 + lv * 1.9), sc = d / (2 * r + 16); c.width = c.height = Math.ceil(d * 2); c.style.width = c.style.height = Math.ceil(d) + 'px'; c.title = NAMES[lv];
        var x = c.getContext('2d'); x.scale(2, 2); x.translate(d / 2, d / 2); x.scale(sc * 1.0, sc * 1.0); DRAW[lv](x, r); ladder.appendChild(c);
        if (lv < R.length - 1) { var sp = document.createElement('span'); sp.textContent = '›'; ladder.appendChild(sp); }
      });
    }
    function mini(lv, d) {
      var c = document.createElement('canvas'), sc = d / (2 * R[lv] + 16); c.width = c.height = Math.ceil(d * 2); c.style.width = c.style.height = Math.ceil(d) + 'px';
      var x = c.getContext('2d'); x.scale(2, 2); x.translate(d / 2, d / 2); x.scale(sc, sc); DRAW[lv](x, R[lv]); return c;
    }
    function renderQueue() {
      queueEl.innerHTML = '';
      [held, next, later[0], later[1]].forEach(function (lv, i) {
        var q = document.createElement('span'); q.className = 'q' + (i ? '' : ' now');
        var tag = document.createElement('small'); tag.textContent = i ? (i === 1 ? 'next' : 'then') : 'now'; q.appendChild(tag);
        q.appendChild(mini(lv, i ? 24 : 30)); q.appendChild(document.createTextNode(NAMES[lv])); queueEl.appendChild(q);
      });
      bSwap.textContent = 'Swap (' + swaps + ')'; bSwap.disabled = swaps < 1 || over;
      bTake.textContent = picking ? 'Cancel' : 'Take one out (' + takeouts + ')'; bTake.disabled = (takeouts < 1 && !picking) || over;
    }
    function swap() { if (swaps < 1 || over) return; var t = held; held = next; next = t; swaps--; ctx.sfx('tap'); renderQueue(); ctx.say('Swapped. Now ' + NAMES[held] + ', next ' + NAMES[next]); }
    function toggleTake() {
      if (over) return; if (picking) { picking = false; cv.classList.remove('pick'); renderQueue(); return; }
      if (takeouts < 1 || !bodies.length) return; picking = true; pickIdx = -1; cv.classList.add('pick'); renderQueue();
      ctx.toast('Tap the ore you want to take out.'); ctx.say('Pick an ore to remove. Left and right arrows choose, Enter removes, Escape cancels.');
    }
    function takeOut(b) { crumbs(b.x, b.y, b.lv); b.dead = true; bodies = bodies.filter(function (x) { return !x.dead; }); takeouts--; picking = false; pickIdx = -1; cv.classList.remove('pick'); ctx.sfx('pop', 2); renderQueue(); ctx.say('Removed a ' + NAMES[b.lv]); }
    function pick() { var w = [5, 4, 3, 2, 1], t = Math.random() * 15, a = 0; for (var i = 0; i < 5; i++) { a += w[i]; if (t < a) return i; } return 0; }
    function newGame() {
      bodies = []; parts = []; rings = []; score = 0; over = false; canDrop = true; held = pick(); next = pick(); later = [pick(), pick()]; swaps = 3; takeouts = 1; picking = false; pickIdx = -1; cv.classList.remove('pick'); holdX = (X0 + X1) / 2; frame = 0;
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      updStat(); renderQueue(); ctx.say('New game. Drop a ' + NAMES[held] + '.');
    }
    function updStat() { if (typeof renderQueue === 'function' && queueEl.firstChild) { bSwap.disabled = swaps < 1 || over; bTake.disabled = (takeouts < 1 && !picking) || over; } stat.innerHTML = 'Score <b>' + score + '</b> · Best <b>' + best + '</b>'; bNudge.disabled = mode !== 'cozy' || over; }
    function clampX(x, lv) { return Math.max(X0 + R[lv] + 1, Math.min(X1 - R[lv] - 1, x)); }

    function drop() {
      if (over || !canDrop || picking) return; ctx.sfx('place');
      var x = clampX(holdX, held), b = { id: nid++, x: x, y: SPAWN_Y, px: x, py: SPAWN_Y, r: R[held], lv: held, m: R[held] * R[held], ang: Math.random() * 6, born: frame, pop: 0, over: 0, dead: false };
      bodies.push(b); held = next; next = later.shift(); later.push(pick()); canDrop = false; renderQueue(); setTimeout(function () { canDrop = true; }, ctx.reduced ? 250 : 480);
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
        if (lv === 9) { score += 500; ctx.toast('Two dragon eggs. The whole cave glows.'); ctx.sfx('win'); ctx.say('Two dragon eggs vanish. Bonus 500.'); return; }
        var nl = lv + 1, nb = { id: nid++, x: x, y: y, px: x, py: y, r: R[nl], m: R[nl] * R[nl], lv: nl, ang: a.ang, born: frame, pop: 12, over: 0, dead: false };
        bodies.push(nb); score += (nl + 1) * (nl + 2) / 2; ctx.sfx('chime', nl); ctx.say('Merged into a ' + NAMES[nl]);
      });
      bodies = bodies.filter(function (b) { return !b.dead; }); updStat();
      if (score > best) { best = score; ctx.set('best', best); }
    }
    function crumbs(x, y, lv) {
      if (ctx.reduced) return; var cols = ['#9aa3a8', '#6d767b', '#c9d3d8', '#e8f1f4'];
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
        ctx.endCard({ title: 'The cave is full', text: 'Score ' + score + (score >= best && score > 0 ? ' — a new best.' : '. Best ' + best + '.'), buttons: [{ label: 'Mine again', primary: true, fn: newGame }, { label: 'Cozy mode', fn: function () { mode = 'cozy'; ctx.set('mode', 'cozy'); newGame(); } }] }); }
      else {
        var lows = {}; bodies.forEach(function (b) { lows[b.lv] = 1; }); var keep = Object.keys(lows).map(Number).sort(function (a, b) { return a - b; }).slice(0, 2);
        bodies.forEach(function (b) { if (keep.indexOf(b.lv) >= 0) { crumbs(b.x, b.y, b.lv); b.dead = true; } }); bodies = bodies.filter(function (b) { return !b.dead; });
        bodies.forEach(function (b) { b.over = 0; }); ctx.toast('The cave was full, so the small ones crumbled away.'); ctx.say('Cave full. Smallest ore crumbled away.');
      }
    }

    function label(x, y, text, r) {
      var fs = Math.max(7.5, Math.min(14, r * .46)); g.font = '700 ' + fs + 'px system-ui,sans-serif';
      var w = g.measureText(text).width; if (w > r * 1.7) { fs = fs * r * 1.7 / w; g.font = '700 ' + fs + 'px system-ui,sans-serif'; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, x, y); g.fillStyle = '#fff'; g.fillText(text, x, y); g.textBaseline = 'alphabetic';
    }
    function draw() {
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
      // crate and backdrop
      var bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1a20'); bg.addColorStop(1, '#1d313a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      var lamp = g.createRadialGradient(W / 2, 20, 10, W / 2, 20, 360); lamp.addColorStop(0, 'rgba(120,230,255,.22)'); lamp.addColorStop(1, 'rgba(120,230,255,0)'); g.fillStyle = lamp; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (var y = 150; y < FLOOR; y += 46) { g.beginPath(); g.moveTo(X0, y); g.lineTo(X1, y); g.stroke(); }
      // walls
      var wall = g.createLinearGradient(0, 0, X0, 0); wall.addColorStop(0, '#26343a'); wall.addColorStop(1, '#46585f');
      g.fillStyle = wall; g.fillRect(0, LINE - 40, X0, H - LINE + 40); g.fillStyle = '#46585f'; g.fillRect(X1, LINE - 40, W - X1, H - LINE + 40);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X0 - 2, LINE - 40, 2, H); g.fillRect(X1, LINE - 40, 2, H);
      var fl = g.createLinearGradient(0, FLOOR, 0, H); fl.addColorStop(0, '#0f5c55'); fl.addColorStop(1, '#23272b'); g.fillStyle = fl; g.fillRect(0, FLOOR, W, H - FLOOR);
      g.fillStyle = 'rgba(255,230,180,.12)'; g.fillRect(0, FLOOR, W, 3);
      // danger line
      g.save(); g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = highest ? (frame % 30 < 15 ? '#f2a93b' : '#e0523a') : 'rgba(200,240,255,.3)'; g.beginPath(); g.moveTo(X0, LINE); g.lineTo(X1, LINE); g.stroke(); g.restore();
      // bodies
      bodies.forEach(function (b) {
        var sp = sprites[b.lv], pad = sp._pad, sc = 1 + (b.pop > 0 ? .22 * b.pop / 12 : 0);
        g.save(); g.translate(b.x, b.y); g.rotate(b.ang); g.scale(sc, sc); g.drawImage(sp, -(b.r + pad), -(b.r + pad), (b.r + pad) * 2, (b.r + pad) * 2); g.restore();
        label(b.x, b.y, NAMES[b.lv], b.r);
        if (b.pop > 0) b.pop--;
      });
      if (picking && pickIdx >= 0 && bodies[pickIdx]) { var pb = bodies[pickIdx]; g.strokeStyle = '#ff8a3d'; g.lineWidth = 4; g.beginPath(); g.arc(pb.x, pb.y, pb.r + 3, 0, TWO_PI); g.stroke(); }
      rings.forEach(function (rg) { g.strokeStyle = 'rgba(255,224,150,' + (1 - rg.t / 14) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(rg.x, rg.y, rg.r * (.8 + rg.t / 14 * .7), 0, TWO_PI); g.stroke(); rg.t++; });
      rings = rings.filter(function (r) { return r.t < 14; });
      parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += .12; p.life--; g.globalAlpha = Math.max(0, p.life / 30); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.s, p.s); }); g.globalAlpha = 1;
      parts = parts.filter(function (p) { return p.life > 0; });
      // held piece and guide
      if (!over) {
        var hx = clampX(holdX, held), sp2 = sprites[held], pd = sp2._pad;
        g.save(); g.globalAlpha = canDrop ? .95 : .35; g.drawImage(sp2, hx - R[held] - pd, SPAWN_Y - R[held] - pd, (R[held] + pd) * 2, (R[held] + pd) * 2); g.restore();
        if (canDrop) { g.save(); g.strokeStyle = 'rgba(246,231,200,.18)'; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(hx, SPAWN_Y + R[held]); g.lineTo(hx, FLOOR); g.stroke(); g.restore(); }
        g.fillStyle = '#fff'; g.font = '700 13px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(NAMES[held], hx, 18); g.fillText(NAMES[held], hx, 18);
      }
    }
    function loop(t) {
      raf = requestAnimationFrame(loop); if (!last) last = t; var dt = Math.min(50, t - last); last = t; acc += dt;
      var steps = 0; while (acc >= 16.667 && steps < 3) { acc -= 16.667; steps++; frame++; if (!over) { physics(); merges(); checkOver(1 / 60); } }
      if (steps === 3) acc = 0; draw();
    }
    // input
    function lx(e) { var r = cv.getBoundingClientRect(); return (e.clientX - r.left) * (W / r.width); }
    cv.addEventListener('pointerdown', function (e) {
      if (picking) { var r0 = cv.getBoundingClientRect(), px = (e.clientX - r0.left) * (W / r0.width), py = (e.clientY - r0.top) * (H / r0.height), hit = null; bodies.forEach(function (b) { var dx = b.x - px, dy = b.y - py; if (dx * dx + dy * dy <= b.r * b.r && (!hit || b.lv < hit.lv)) hit = b; }); if (hit) takeOut(hit); return; }
      ptrDown = true; holdX = lx(e); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener('pointermove', function (e) { holdX = lx(e); });
    cv.addEventListener('pointerup', function (e) { if (ptrDown) { holdX = lx(e); ptrDown = false; drop(); } });
    cv.addEventListener('pointercancel', function () { ptrDown = false; });
    cv.addEventListener('keydown', function (e) {
      var kx = e.key;
      if (picking) { var ord = bodies.map(function (b, i) { return i; }).sort(function (a, b) { return bodies[a].x - bodies[b].x; }), p = ord.indexOf(pickIdx);
        if (kx === 'ArrowRight') pickIdx = ord[(p + 1) % ord.length]; else if (kx === 'ArrowLeft') pickIdx = ord[(p - 1 + ord.length) % ord.length]; else if (kx === 'Enter' || kx === ' ') { if (bodies[pickIdx]) takeOut(bodies[pickIdx]); } else if (kx === 'Escape') toggleTake(); else return;
        if (pickIdx >= 0 && bodies[pickIdx] && picking) ctx.say(NAMES[bodies[pickIdx].lv]); e.preventDefault(); e.stopPropagation(); return; }
      if (kx === 's' || kx === 'S') { swap(); e.preventDefault(); return; }
      if (kx === 't' || kx === 'T') { toggleTake(); e.preventDefault(); return; }
      if (kx === 'ArrowLeft') holdX = clampX(holdX, held) - 14; else if (kx === 'ArrowRight') holdX = clampX(holdX, held) + 14;
      else if (kx === ' ' || kx === 'Enter' || kx === 'ArrowDown') drop(); else return; e.preventDefault();
    });
    document.addEventListener('visibilitychange', onVis); function onVis() { last = 0; acc = 0; }

    if (window.__BG_TEST) window.__dd = { bodies: function () { return bodies; }, score: function () { return score; }, over: function () { return over; }, swap: swap, take: toggleTake, takeOut: takeOut, q: function () { return [held, next].concat(later); }, left: function () { return [swaps, takeouts]; } };
    newGame(); size(); last = 0; raf = requestAnimationFrame(loop);
    var ro = null; try { ro = new ResizeObserver(function () { size(); }); ro.observe(root); } catch (e) {}
    return { newGame: newGame, destroy: function () { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); if (ro) ro.disconnect(); } };
  }

  BakeryGames.register({
    id: 'dough-drop', title: 'Ore Drop', tag: 'Physics · merge', blurb: 'Drop ore into the cave. Two of a kind merge into the next: coal, copper, iron, gold, redstone, lapis, emerald, diamond, amethyst, dragon egg.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><circle cx="30" cy="48" r="20" fill="#2a2f34" stroke="#000" stroke-opacity=".6" stroke-width="2"/><circle cx="24" cy="42" r="5" fill="#fff" opacity=".25"/><circle cx="72" cy="52" r="24" fill="#8f979c" stroke="#000" stroke-opacity=".6" stroke-width="2"/><path d="M60 46l8-6 8 4-2 9-9 3zM74 58l7-3 5 6-6 5z" fill="#ffd23f" stroke="#7a4600" stroke-width="1"/><circle cx="100" cy="26" r="14" fill="#c9f6ff" stroke="#000" stroke-opacity=".6" stroke-width="2"/><path d="M100 15l9 7v10l-9 7-9-7V22z" fill="#6fe0f2" stroke="#06121a" stroke-width="1.2"/><path d="M92 22l8-7 9 7z" fill="#fff"/></svg>',
    help: '<p>Move the next ore left and right, then drop it. When two of the same kind touch, they merge into the next one up the ladder shown under the cave.</p><ul><li><b>Touch or mouse:</b> slide to aim, release to drop. <b>Keyboard:</b> arrows aim, Space or Enter drops.</li><li>Two dragon eggs make each other vanish for a bonus.</li><li><b>Names:</b> every ore shows its name. The strip above the cave shows what is dropping now and the next three.</li><li><b>Swap</b> (3 per game, or press S) trades the ore you hold with the next one.</li><li><b>Take one out</b> (once per game, or press T) lets you pick any one ore in the pile and remove it. Tap it, or use the arrows and Enter.</li><li><b>Cozy:</b> if the cave fills past the dashed line, the smallest ore crumbles away. There is no way to lose, and Nudge gives the pile a shake.</li><li><b>Challenge:</b> if an ore stays above the dashed line for two seconds, the game ends.</li></ul>',
    mount: mount
  });
})();

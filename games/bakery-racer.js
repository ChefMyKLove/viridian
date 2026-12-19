/* Bakery Racer: a behind-the-car pseudo-3D time trial in the spirit of Pole Position. Three laps, traffic to pass, best times kept. Original code.
   Keyboard: up or W gas, down or S brake, left and right or A and D steer. Touch: hold the on-screen buttons. */
(function () {
  'use strict';
  var CW = 640, CH = 400;                       // logical canvas
  var SEG = 200, ROAD = 2000, LANES = 3, FOV = 100, CAMH = 1000, DRAW = 220;
  var CAMD = 1 / Math.tan((FOV / 2) * Math.PI / 180), PLAYERZ = CAMH * CAMD;
  var STEPT = 1 / 60, MAXV = SEG / STEPT, ACCEL = MAXV / 5, BRAKE = -MAXV, DECEL = -MAXV / 5, OFFDECEL = -MAXV / 2, OFFLIMIT = MAXV / 4, CENTRI = .3;
  var LAPS = 3;
  var CSS = '\
.rc-top{display:flex;justify-content:center;gap:16px;margin:2px 0 8px;color:var(--cream2);font-size:.9rem;flex-wrap:wrap}.rc-top b{color:var(--amber);font-size:1.05rem;font-variant-numeric:tabular-nums}\
.rc-wrap{display:flex;flex-direction:column;align-items:center;gap:10px}\
.rc-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #12403f}\
.rc-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.rc-pad{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}\
.rc-pad button{font:inherit;font-size:1rem;color:var(--cream);background:rgba(246,231,200,.1);border:1px solid rgba(232,176,74,.4);border-radius:12px;min-width:76px;min-height:56px;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}\
.rc-pad button:focus-visible{outline:3px solid var(--focus);outline-offset:2px}.rc-pad button.on{background:var(--amber);color:#06121a}\
@media (pointer:fine){.rc-pad{display:none}}';
  function injectCss() { if (document.getElementById('rc-css')) return; var s = document.createElement('style'); s.id = 'rc-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- track (pure) ----
  function ease(a, b, p) { return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + .5); }
  /** Build the loop. Each segment has a curve and an index. Sections: [enter, hold, leave, curve]. */
  function buildTrack() {
    var segs = [], plan = [[30, 80, 30, 0], [40, 90, 40, 3], [30, 60, 30, 0], [40, 100, 40, -4], [20, 60, 20, 2], [30, 50, 30, -2], [40, 110, 40, 5], [30, 70, 30, 0], [40, 80, 40, -6], [30, 90, 30, 0], [30, 70, 30, 4], [40, 70, 40, -3], [50, 120, 50, 0]];
    plan.forEach(function (s) {
      var n = s[0] + s[1] + s[2], i, c;
      for (i = 0; i < n; i++) { c = i < s[0] ? ease(0, s[3], i / s[0]) : i < s[0] + s[1] ? s[3] : ease(s[3], 0, (i - s[0] - s[1]) / s[2]); segs.push({ index: segs.length, curve: c, p1: { w: { z: segs.length * SEG }, c: {}, s: {} }, p2: { w: { z: (segs.length + 1) * SEG }, c: {}, s: {} }, cars: [], props: [] }); }
    });
    // roadside trees and lamp posts
    segs.forEach(function (s) { if (s.index % 9 === 0) s.props.push({ off: -1.4 - (s.index % 3) * .3, k: 'tree' }); if (s.index % 11 === 0) s.props.push({ off: 1.4 + (s.index % 4) * .25, k: 'tree' }); if (s.index % 40 === 0) s.props.push({ off: -1.15, k: 'lamp' }); });
    return segs;
  }
  function findSeg(segs, z) { return segs[Math.floor(z / SEG) % segs.length]; }
  function project(p, camX, camY, camZ) {
    p.c.x = 0 - camX; p.c.y = 0 - camY; p.c.z = p.w.z - camZ;
    var sc = CAMD / p.c.z; p.s.sc = sc;
    p.s.x = Math.round(CW / 2 + sc * p.c.x * CW / 2); p.s.y = Math.round(CH / 2 - sc * p.c.y * CH / 2); p.s.w = Math.round(sc * ROAD * CW / 2);
  }
  function overlap(x1, w1, x2, w2) { var h = w1 / 2, h2 = w2 / 2; return !(x1 + h < x2 - h2 || x1 - h > x2 + h2); }
  function fmt(s) { var m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2); }

  function mount(root, ctx) {
    injectCss();
    var traffic = ctx.get('traffic', 'some');
    var lastHead = 0, segs = buildTrack(), N = segs.length, TL = N * SEG, pos, speed, px, cars, lap, lapT, totalT, lapsBest, state, cd, raf = 0, last = 0, shake = 0, key = { u: false, d: false, l: false, r: false }, hit = 0, passed = 0, health = 5, lives = 3, inv = 0, parts = [], pks = [], banner = null, boomT = 0, map = null;
    var top = mk('div', 'rc-top'); root.appendChild(top);
    var wrap = mk('div', 'rc-wrap'); root.appendChild(wrap);
    var cv = mk('canvas', 'rc-cv'); cv.width = CW; cv.height = CH; cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Racing track. Up gas, down brake, left and right steer.'); wrap.appendChild(cv);
    var g = cv.getContext('2d');
    var pad = mk('div', 'rc-pad'); wrap.appendChild(pad);
    [['l', '◀ Left'], ['r', 'Right ▶'], ['u', 'Gas'], ['d', 'Brake']].forEach(function (b) {
      var bt = mk('button'); bt.type = 'button'; bt.textContent = b[1];
      var set = function (v) { key[b[0]] = v; bt.classList.toggle('on', v); if (v && state === 'ready') begin(); };
      bt.addEventListener('pointerdown', function (e) { bt.setPointerCapture(e.pointerId); set(true); e.preventDefault(); }); bt.addEventListener('pointerup', function () { set(false); }); bt.addEventListener('pointercancel', function () { set(false); }); bt.addEventListener('lostpointercapture', function () { set(false); });
      pad.appendChild(bt);
    });
    ctx.seg('Traffic', [{ label: 'Empty', value: 'none' }, { label: 'Some', value: 'some' }, { label: 'Busy', value: 'busy' }], traffic, function (v) { traffic = v; ctx.set('traffic', v); newGame(); });
    ctx.grow();

    function buildMap() { // a rough bird's-eye outline of the loop, closed up so it reads as a circuit
      var cum = 0, mx = 1, i, cs = [], h, x = 0, y = 0, pts = [], X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9;
      for (i = 0; i < N; i++) { cum += segs[i].curve; cs.push(cum); mx = Math.max(mx, Math.abs(cum)); }
      for (i = 0; i < N; i++) { h = 6.2832 * i / N + 1.3 * cs[i] / mx; pts.push([x, y]); x += Math.cos(h); y += Math.sin(h); }
      pts = pts.map(function (q, k) { return [q[0] - x * k / N, q[1] - y * k / N]; });
      pts.forEach(function (q) { X0 = Math.min(X0, q[0]); X1 = Math.max(X1, q[0]); Y0 = Math.min(Y0, q[1]); Y1 = Math.max(Y1, q[1]); });
      var W = 104, H = 70, sc = Math.min(W / (X1 - X0), H / (Y1 - Y0)), ox = (W - (X1 - X0) * sc) / 2, oy = (H - (Y1 - Y0) * sc) / 2;
      return pts.map(function (q) { return [ox + (q[0] - X0) * sc, oy + (q[1] - Y0) * sc]; });
    }
    function fit() {
      var a = ctx.inner(), padH = matchMedia('(pointer:fine)').matches ? 0 : 76, s = Math.min(a.w / CW, (a.h - top.offsetHeight - padH - 32) / CH, 1.6); s = Math.max(.4, s);
      cv.style.width = Math.floor(CW * s) + 'px'; cv.style.height = Math.floor(CH * s) + 'px';
    }
    function bestKey() { return 'best:' + traffic; }
    function head() {
      var b = ctx.get(bestKey(), 0);
      top.innerHTML = '<span>Lap <b>' + Math.min(lap + 1, LAPS) + '</b> of ' + LAPS + '</span><span>Lap time <b>' + fmt(lapT) + '</b></span><span>Speed <b>' + Math.round(speed / MAXV * 200) + '</b> km/h</span><span>Health <b>' + health + '</b>/5</span><span>Carts <b>' + lives + '</b></span><span>Passed <b>' + passed + '</b></span><span>Best race <b>' + (b ? fmt(b) : '–') + '</b></span>';
    }
    map = buildMap();
    function newGame() {
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      segs.forEach(function (s) { s.cars = []; });
      pos = 0; speed = 0; px = 0; lap = 0; lapT = 0; totalT = 0; lapsBest = []; state = 'ready'; cd = 0; hit = 0; passed = 0; health = 5; lives = 3; inv = 0; parts = []; banner = null; boomT = 0;
      var n = traffic === 'none' ? 0 : traffic === 'some' ? 10 : 22; cars = [];
      for (var i = 0; i < n; i++) cars.push({ z: (300 + i * (TL - 600) / Math.max(1, n)) % TL, off: (Math.random() * 1.6) - .8, sp: MAXV * (.28 + Math.random() * .3), col: ['#5aa9d6', '#7bd96b', '#9b6bd6', '#e0e0e0', '#e0523a'][i % 5] });
      cars.forEach(function (c) { findSeg(segs, c.z).cars.push(c); });
      pks = []; var hz = [.12, .3, .52, .74], cz = [.62];
      hz.forEach(function (f, j) { pks.push({ z: f * TL, off: ((j * 53) % 15 - 7) / 10, k: 'heart', got: false }); });
      cz.forEach(function (f, j) { pks.push({ z: f * TL, off: ((j * 31 + 5) % 13 - 6) / 10, k: 'cart', got: false }); });
      head(); ctx.say('Ready. Press the gas to start. You have five health and three carts.');
    }
    function begin() { if (state !== 'ready') return; state = 'count'; cd = 3.2; ctx.say('Three, two, one.'); }

    function update(dt) {
      if (state === 'count') { cd -= dt; if (cd <= 0) { state = 'race'; ctx.say('Go.'); } }
      var racing = state === 'race', seg = findSeg(segs, pos + PLAYERZ), sp = speed / MAXV, dx = dt * 2 * sp;
      if (racing) {
        pos += speed * dt; if (pos >= TL) { pos -= TL; lapDone(); }
        var steer = (key.r ? 1 : 0) - (key.l ? 1 : 0); px += steer * dx;
        px -= dx * sp * seg.curve * CENTRI;
        if (key.u) speed += ACCEL * dt; else if (key.d) speed += BRAKE * dt; else speed += DECEL * dt;
        if ((px < -1 || px > 1) && speed > OFFLIMIT) { speed += OFFDECEL * dt; shake = .2; }
        px = Math.max(-2.2, Math.min(2.2, px)); speed = Math.max(0, Math.min(MAXV, speed));
        lapT += dt; totalT += dt;
      } else if (state !== 'over') { speed = Math.max(0, speed + DECEL * dt); }
      if (state === 'race' || state === 'over') {
        cars.forEach(function (c) {
          var old = findSeg(segs, c.z); c.z += c.sp * dt * (state === 'over' ? .3 : 1); if (c.z >= TL) c.z -= TL;
          var s2 = findSeg(segs, c.z); if (old !== s2) { var i = old.cars.indexOf(c); if (i >= 0) old.cars.splice(i, 1); s2.cars.push(c); }
          if (state === 'race') {
            var dz = c.z - (pos + PLAYERZ); if (dz > TL / 2) dz -= TL; if (dz < -TL / 2) dz += TL;
            if (Math.abs(dz) < 140 && overlap(px, .34, c.off, .34)) { // bump
              speed = Math.min(speed, c.sp * .8); pos = c.z - PLAYERZ + (dz > 0 ? -150 : 150); if (pos < 0) pos += TL;
              if (inv <= 0) { hit = .4; shake = .35; ctx.sfx('bad'); hurt(); }
            }
          }
        });
      }
      // count cars we have just gone past
      if (state === 'race') cars.forEach(function (c) { var dz = c.z - (pos + PLAYERZ); if (dz > TL / 2) dz -= TL; if (dz < -TL / 2) dz += TL; if (c.was !== undefined && c.was > 0 && dz <= 0 && dz > -800) { passed++; head(); } c.was = dz; });
      if (state === 'race') pks.forEach(function (k) {
        if (k.got) return; var dz = k.z - (pos + PLAYERZ); if (dz > TL / 2) dz -= TL; if (dz < -TL / 2) dz += TL;
        if (Math.abs(dz) > 150 || !overlap(px, .34, k.off, .3)) return;
        if (k.k === 'heart' && health >= 5) return; if (k.k === 'cart' && lives >= 5) return;
        k.got = true; if (k.k === 'heart') health++; else lives++; ctx.sfx('chime', 3); head(); ctx.say(k.k === 'heart' ? 'Health ' + health : 'Extra cart. ' + lives + ' carts.');
      });
      if (hit > 0) hit -= dt; if (shake > 0) shake -= dt; if (inv > 0) inv -= dt; if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
      parts.forEach(function (q) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 260 * dt; q.t -= dt; }); parts = parts.filter(function (q) { return q.t > 0; });
      if (state === 'boom') { boomT -= dt; if (boomT <= 0) { if (lives > 0) { state = 'race'; health = 5; inv = 3; px = 0; speed = 0; head(); ctx.say('New cart. ' + lives + ' left.'); } else wrecked(); } }
    }
    function hurt() {
      health--; head();
      if (health > 0) { inv = 1.2; ctx.say('Hit. Health ' + health + '.'); return; }
      lives--; state = 'boom'; boomT = ctx.reduced ? .6 : 1.5; speed = 0; shake = .6; ctx.sfx('bad'); ctx.say('Boom. ' + (lives > 0 ? lives + ' carts left.' : 'No carts left.'));
      for (var i = 0; i < 46; i++) { var a = Math.random() * 6.2832, v = 60 + Math.random() * 240; parts.push({ x: CW / 2, y: CH - 60, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, t: .6 + Math.random() * .9, r: 2 + Math.random() * 5, c: ['#ff8a3d', '#ffd27a', '#e0523a', '#444', '#ffe9b0'][i % 5] }); }
      head();
    }
    function wrecked() {
      state = 'over'; var msg = 'Out of carts on lap ' + Math.min(lap + 1, LAPS) + ' of ' + LAPS + '.'; ctx.say('Wrecked. ' + msg);
      ctx.endCard({ title: 'Wrecked', text: msg + ' Mind the traffic and grab the hearts.', buttons: [{ label: 'Race again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
    }
    function lapDone() {
      lapsBest.push(lapT); lapT = 0; lap++; ctx.sfx('chime', 5); pks.forEach(function (k) { k.got = false; });
      if (lap < LAPS) banner = { t: 2.2, a: lap + 1 === LAPS ? 'FINAL LAP' : 'LAP ' + (lap + 1), b: 'Last lap ' + fmt(lapsBest[lapsBest.length - 1]) };
      if (lap >= LAPS) {
        state = 'over'; var best = ctx.get(bestKey(), 0), rec = !best || totalT < best; if (rec) ctx.set(bestKey(), totalT); head(); ctx.sfx('win');
        var fast = Math.min.apply(null, lapsBest), msg = fmt(totalT) + ' for ' + LAPS + ' laps. Fastest lap ' + fmt(fast) + (rec ? '. A new best.' : '. Best ' + fmt(best) + '.');
        ctx.say('Finished. ' + msg);
        setTimeout(function () { if (state === 'over') ctx.endCard({ title: 'Chequered flag', text: msg, buttons: [{ label: 'Race again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] }); }, ctx.reduced ? 100 : 900);
      } else ctx.say('Lap ' + (lap + 1) + '. Last lap ' + fmt(lapsBest[lapsBest.length - 1]));
    }

    // ---- drawing ----
    function poly(x1, y1, x2, y2, x3, y3, x4, y4, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4); g.closePath(); g.fill(); }
    function drawSegment(p1, p2, idx, fog) {
      var x1 = p1.s.x, y1 = p1.s.y, w1 = p1.s.w, x2 = p2.s.x, y2 = p2.s.y, w2 = p2.s.w, alt = Math.floor(idx / 4) % 2;
      g.fillStyle = alt ? '#7d9a52' : '#6f8d47'; g.fillRect(0, y2, CW, y1 - y2);
      var r1 = w1 / 6, r2 = w2 / 6, rum = alt ? '#e0523a' : '#e8f7f3';
      poly(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rum); poly(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rum);
      poly(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? '#58504a' : '#625a53');
      if (!alt) { var lw1 = w1 / 40, lw2 = w2 / 40, ls1 = w1 * 2 / LANES, ls2 = w2 * 2 / LANES, lx1 = x1 - w1 + ls1, lx2 = x2 - w2 + ls2; for (var l = 1; l < LANES; l++, lx1 += ls1, lx2 += ls2) poly(lx1 - lw1 / 2, y1, lx1 + lw1 / 2, y1, lx2 + lw2 / 2, y2, lx2 - lw2 / 2, y2, '#e8f7f3'); }
      if (idx === 3 || idx === 4) { var n = 12, d1 = 2 * w1 / n, d2 = 2 * w2 / n; for (var k = 0; k < n; k++) if ((k + idx) % 2) poly(x1 - w1 + k * d1, y1, x1 - w1 + (k + 1) * d1, y1, x2 - w2 + (k + 1) * d2, y2, x2 - w2 + k * d2, y2, '#f4f4f4'); else poly(x1 - w1 + k * d1, y1, x1 - w1 + (k + 1) * d1, y1, x2 - w2 + (k + 1) * d2, y2, x2 - w2 + k * d2, y2, '#15181a'); }
      if (fog < 1) { g.fillStyle = 'rgba(244,215,170,' + (1 - fog) + ')'; g.fillRect(0, y2, CW, y1 - y2); }
    }
    function carSprite(x, y, w, col, back) { // a little van from behind, w is its on-screen width
      var h = w * .62; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x - w * .5, y - h * .06, w, h * .1);
      g.fillStyle = '#222'; g.fillRect(x - w * .46, y - h * .22, w * .16, h * .22); g.fillRect(x + w * .3, y - h * .22, w * .16, h * .22);
      g.fillStyle = col; g.fillRect(x - w * .5, y - h * .78, w, h * .6);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x - w * .5, y - h * .78, w, h * .1);
      g.fillStyle = '#1a2a38'; g.fillRect(x - w * .38, y - h * .72, w * .76, h * .24);
      g.fillStyle = '#ffd37a'; g.fillRect(x - w * .46, y - h * .38, w * .14, h * .1); g.fillRect(x + w * .32, y - h * .38, w * .14, h * .1);
      if (back) { g.fillStyle = '#d33'; g.fillRect(x - w * .46, y - h * .26, w * .14, h * .06); g.fillRect(x + w * .32, y - h * .26, w * .14, h * .06); }
    }
    function badge(x, y, r, k) {
      var by = y - r * 1.5 - Math.sin(totalT * 4 + x) * r * .15; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x, y, r * .9, r * .25, 0, 0, 6.2832); g.fill();
      g.fillStyle = k === 'heart' ? '#e0523a' : '#ffb454'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * .12); g.beginPath(); g.arc(x, by, r, 0, 6.2832); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold ' + Math.max(6, r * 1.2) + 'px system-ui,sans-serif'; g.fillText(k === 'heart' ? '♥' : '+1', x, by + r * .05); g.textBaseline = 'alphabetic';
    }
    function prop(p, s, off) {
      var sc = s.p1.s.sc, x = s.p1.s.x + sc * off * ROAD * CW / 2, y = s.p1.s.y, w = sc * 1100 * CW / 2 * .5; if (s.p1.c.z < CAMD * 30) return;
      if (p.k === 'tree') { g.fillStyle = '#14504f'; g.fillRect(x - w * .06, y - w * .9, w * .12, w * .9); g.fillStyle = '#3f6b34'; g.beginPath(); g.arc(x, y - w * 1.15, w * .5, 0, 6.2832); g.fill(); g.fillStyle = '#4f8140'; g.beginPath(); g.arc(x - w * .12, y - w * 1.25, w * .32, 0, 6.2832); g.fill(); }
      else { g.fillStyle = '#444'; g.fillRect(x - w * .03, y - w * 1.4, w * .06, w * 1.4); g.fillStyle = '#ffd37a'; g.beginPath(); g.arc(x, y - w * 1.45, w * .12, 0, 6.2832); g.fill(); }
    }
    function draw() {
      g.setTransform(1, 0, 0, 1, 0, 0);
      var sky = g.createLinearGradient(0, 0, 0, CH * .55); sky.addColorStop(0, '#6f9bc4'); sky.addColorStop(1, '#f4d7aa'); g.fillStyle = sky; g.fillRect(0, 0, CW, CH);
      // far hills scroll with the curve
      var base = findSeg(segs, pos), off = ((pos / TL) * 3 + base.curve * .02) % 1; g.fillStyle = '#8aa27a';
      for (var i = -1; i < 4; i++) { var hx = ((i + 1 - off) * (CW / 2)) % (CW * 2); g.beginPath(); g.moveTo(hx - 140, CH / 2); g.quadraticCurveTo(hx, CH / 2 - 60 - ((i * 37) % 30), hx + 140, CH / 2); g.fill(); }
      if (shake > 0) g.translate((Math.random() - .5) * 6, (Math.random() - .5) * 4);
      var basePct = (pos % SEG) / SEG, x = 0, dx = -(base.curve * basePct), maxy = CH, n, s;
      var list = [];
      for (n = 0; n < DRAW; n++) {
        s = segs[(base.index + n) % N]; var looped = s.index < base.index, cz = pos - (looped ? TL : 0);
        project(s.p1, px * ROAD - x, CAMH, cz); project(s.p2, px * ROAD - x - dx, CAMH, cz);
        x += dx; dx += s.curve; s.clip = maxy;
        if (s.p1.c.z <= CAMD || s.p2.s.y >= s.p1.s.y || s.p2.s.y >= maxy) continue;
        drawSegment(s.p1, s.p2, s.index, 1 - Math.min(1, Math.pow(n / DRAW, 3)) * .85);
        maxy = s.p1.s.y; list.push(s);
      }
      for (n = list.length - 1; n >= 0; n--) {
        s = list[n];
        s.props.forEach(function (p) { prop(p, s, p.off); });
        pks.forEach(function (k) { if (k.got || Math.floor(k.z / SEG) % N !== s.index) return; var pct = (k.z % SEG) / SEG, sc = s.p1.s.sc + (s.p2.s.sc - s.p1.s.sc) * pct, cx = (s.p1.s.x + (s.p2.s.x - s.p1.s.x) * pct) + sc * k.off * ROAD * CW / 2, cy = s.p1.s.y + (s.p2.s.y - s.p1.s.y) * pct; if (s.p1.c.z < CAMD * 20) return; badge(cx, cy, sc * 600 * CW / 2 * .3, k.k); });
        s.cars.forEach(function (c) { var pct = (c.z % SEG) / SEG, sc = s.p1.s.sc + (s.p2.s.sc - s.p1.s.sc) * pct, cxs = (s.p1.s.x + (s.p2.s.x - s.p1.s.x) * pct) + sc * c.off * ROAD * CW / 2, cys = s.p1.s.y + (s.p2.s.y - s.p1.s.y) * pct; if (s.p1.c.z < CAMD * 20) return; carSprite(cxs, cys, sc * 600 * CW / 2, c.col, true); });
      }
      // the player's van
      var bounce = speed > 0 ? Math.sin(totalT * 40) * (speed / MAXV) * 1.2 : 0;
      if (state !== 'boom' && !(inv > 0 && Math.floor(inv * 10) % 2)) carSprite(CW / 2 + (key.r ? 3 : key.l ? -3 : 0), CH - 30 + bounce, 190, hit > 0 ? '#e5e5e5' : '#ff8a3d', true);
      parts.forEach(function (q) { g.globalAlpha = Math.min(1, q.t * 2); g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.2832); g.fill(); }); g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      hud();
      if (state === 'ready' || state === 'count') {
        g.fillStyle = 'rgba(15,8,3,.55)'; g.fillRect(0, CH / 2 - 54, CW, 90); g.fillStyle = '#ffd37a'; g.textAlign = 'center'; g.font = 'bold 34px system-ui,sans-serif';
        g.fillText(state === 'ready' ? 'Press Gas to start' : cd > 2.2 ? '3' : cd > 1.2 ? '2' : cd > .2 ? '1' : 'GO', CW / 2, CH / 2 + 4);
        if (state === 'ready') { g.font = '16px system-ui,sans-serif'; g.fillStyle = '#e8f7f3'; g.fillText(LAPS + ' laps. Keep to the road and pass the traffic.', CW / 2, CH / 2 + 28); }
      }
    }
    function hud() {
      var i; g.textAlign = 'left'; g.font = 'bold 20px system-ui,sans-serif'; g.fillStyle = 'rgba(6,18,26,.55)'; g.fillRect(6, 6, 134, 56);
      for (i = 0; i < 5; i++) { g.fillStyle = i < health ? '#e0523a' : 'rgba(255,255,255,.25)'; g.fillText('♥', 12 + i * 24, 30); }
      carSprite(30, 58, 30, '#ff8a3d', true); g.fillStyle = '#e8f7f3'; g.font = 'bold 16px system-ui,sans-serif'; g.fillText('× ' + lives, 52, 54);
      // map inlay
      var mx = CW - 114, my = 6; g.fillStyle = 'rgba(6,18,26,.55)'; g.fillRect(mx, my, 108, 74);
      g.save(); g.translate(mx + 2, my + 2); g.lineJoin = 'round'; g.lineCap = 'round';
      function trace() { g.beginPath(); map.forEach(function (q, k) { if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); }
      g.strokeStyle = '#12403f'; g.lineWidth = 7; trace(); g.stroke(); g.strokeStyle = '#8fb0a8'; g.lineWidth = 4; trace(); g.stroke();
      var f = map[3]; g.fillStyle = '#fff'; g.fillRect(f[0] - 3, f[1] - 3, 6, 6); g.fillStyle = '#15181a'; g.fillRect(f[0] - 3, f[1] - 3, 3, 3); g.fillRect(f[0], f[1], 3, 3);
      cars.forEach(function (c) { var q = map[Math.floor(c.z / SEG) % N]; g.fillStyle = c.col; g.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3); });
      pks.forEach(function (k) { if (k.got) return; var q = map[Math.floor(k.z / SEG) % N]; g.fillStyle = k.k === 'heart' ? '#ff6b6b' : '#ffd27a'; g.beginPath(); g.arc(q[0], q[1], 2, 0, 6.2832); g.fill(); });
      var me = map[Math.floor(((pos + PLAYERZ) % TL) / SEG) % N]; g.fillStyle = '#ff8a3d'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(me[0], me[1], 4, 0, 6.2832); g.fill(); g.stroke();
      g.restore();
      g.textAlign = 'center'; g.fillStyle = '#e8f7f3'; g.font = 'bold 12px system-ui,sans-serif'; g.fillText('LAP ' + Math.min(lap + 1, LAPS) + '/' + LAPS, mx + 54, my + 88);
      if (banner) { g.globalAlpha = Math.min(1, banner.t); g.fillStyle = 'rgba(6,18,26,.6)'; g.fillRect(0, CH / 2 - 64, CW, 84); g.fillStyle = '#ffd37a'; g.font = 'bold 44px system-ui,sans-serif'; g.fillText(banner.a, CW / 2, CH / 2 - 16); g.fillStyle = '#e8f7f3'; g.font = '16px system-ui,sans-serif'; g.fillText(banner.b, CW / 2, CH / 2 + 8); g.globalAlpha = 1; }
      if (state === 'boom') { g.fillStyle = '#ffd37a'; g.font = 'bold 40px system-ui,sans-serif'; g.fillText(lives > 0 ? 'BOOM!' : 'WRECKED', CW / 2, CH / 2); }
    }
    function frame(ts) { raf = requestAnimationFrame(frame); var dt = last ? Math.min(.05, (ts - last) / 1000) : 0; last = ts; update(dt); draw(); if (state === 'race' && ts - lastHead > 150) { head(); lastHead = ts; } }

    cv.addEventListener('keydown', function (e) {
      var k = e.key, m = { ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' }[k];
      if (m) { key[m] = true; if (state === 'ready' && m === 'u') begin(); e.preventDefault(); } else if (k === ' ' || k === 'Enter') { if (state === 'ready') begin(); e.preventDefault(); }
    });
    cv.addEventListener('keyup', function (e) { var m = { ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd', ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r' }[e.key]; if (m) key[m] = false; });
    cv.addEventListener('blur', function () { key.u = key.d = key.l = key.r = false; });
    cv.addEventListener('pointerdown', function () { cv.focus(); });

    var onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    BakeryGames.defs['bakery-racer'].onResize = onResize;
    if (window.__BG_TEST) window.__rc = { segs: segs, state: function () { return state; }, pos: function () { return pos; }, speed: function () { return speed; }, lap: function () { return lap; }, key: key, begin: begin, update: update, px: function () { return px; }, setPos: function (p) { pos = p; } };
    newGame(); fit(); raf = requestAnimationFrame(frame);
    return { newGame: newGame, destroy: function () { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); } };
  }

  BakeryGames.register({
    id: 'bakery-racer', title: 'Cart Racer', tag: 'Racing · time trial', blurb: 'Three laps in a minecart. Five health, three carts. Dodge the traffic, grab hearts, beat your best time.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect width="120" height="38" fill="#f4d7aa"/><rect y="38" width="120" height="42" fill="#7d9a52"/><polygon points="60,38 66,38 100,80 20,80 54,38" fill="#625a53"/><polygon points="58,38 62,38 62,80 58,80" fill="#e8f7f3" opacity=".6"/><rect x="48" y="58" width="24" height="14" rx="2" fill="#ff8a3d" stroke="#06121a"/><rect x="52" y="60" width="16" height="5" fill="#1a2a38"/><rect x="58" y="42" width="6" height="4" fill="#5aa9d6"/></svg>',
    help: '<p>Race three laps and set the fastest total time you can. The road bends and there is traffic to pass.</p><ul><li><b>Keyboard:</b> Up or W is gas, Down or S is brake, Left and Right or A and D steer.</li><li><b>Touch:</b> hold the Left, Right, Gas and Brake buttons.</li><li>Staying off the road slows you right down. Bends push you outward, so ease off or steer into them.</li><li>Each car you hit costs one of your five health. At zero your cart blows up and you lose one of your three carts, then restart on the spot with full health and a few seconds of protection. Out of carts and the race is over.</li><li>Red heart pickups give health back. Gold +1 pickups give an extra cart (up to five). They come back every lap.</li><li>The map in the corner shows the track, the start line, the traffic and you. A banner flashes as you cross the line each lap.</li><li><b>Traffic:</b> Empty for pure laps, Some, or Busy.</li></ul><p>Best race time is kept for each traffic setting.</p>',
    rules: { buildTrack: buildTrack, project: project, overlap: overlap, fmt: fmt },
    mount: mount
  });
})();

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
.rc-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #6b4423}\
.rc-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.rc-pad{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}\
.rc-pad button{font:inherit;font-size:1rem;color:var(--cream);background:rgba(246,231,200,.1);border:1px solid rgba(232,176,74,.4);border-radius:12px;min-width:76px;min-height:56px;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}\
.rc-pad button:focus-visible{outline:3px solid var(--focus);outline-offset:2px}.rc-pad button.on{background:var(--amber);color:#2b1a0b}\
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
    var lastHead = 0, segs = buildTrack(), N = segs.length, TL = N * SEG, pos, speed, px, cars, lap, lapT, totalT, lapsBest, state, cd, raf = 0, last = 0, shake = 0, key = { u: false, d: false, l: false, r: false }, hit = 0, passed = 0;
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

    function fit() {
      var a = ctx.inner(), padH = matchMedia('(pointer:fine)').matches ? 0 : 76, s = Math.min(a.w / CW, (a.h - top.offsetHeight - padH - 32) / CH, 1.6); s = Math.max(.4, s);
      cv.style.width = Math.floor(CW * s) + 'px'; cv.style.height = Math.floor(CH * s) + 'px';
    }
    function bestKey() { return 'best:' + traffic; }
    function head() {
      var b = ctx.get(bestKey(), 0);
      top.innerHTML = '<span>Lap <b>' + Math.min(lap + 1, LAPS) + '</b> of ' + LAPS + '</span><span>Lap time <b>' + fmt(lapT) + '</b></span><span>Speed <b>' + Math.round(speed / MAXV * 200) + '</b> km/h</span><span>Cars passed <b>' + passed + '</b></span><span>Best race <b>' + (b ? fmt(b) : '–') + '</b></span>';
    }
    function newGame() {
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      segs.forEach(function (s) { s.cars = []; });
      pos = 0; speed = 0; px = 0; lap = 0; lapT = 0; totalT = 0; lapsBest = []; state = 'ready'; cd = 0; hit = 0; passed = 0;
      var n = traffic === 'none' ? 0 : traffic === 'some' ? 10 : 22; cars = [];
      for (var i = 0; i < n; i++) cars.push({ z: (300 + i * (TL - 600) / Math.max(1, n)) % TL, off: (Math.random() * 1.6) - .8, sp: MAXV * (.28 + Math.random() * .3), col: ['#5f84a8', '#86a35f', '#8a4f7d', '#e0e0e0', '#c4623a'][i % 5] });
      cars.forEach(function (c) { findSeg(segs, c.z).cars.push(c); });
      head(); ctx.say('Ready. Press the gas to start.');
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
              speed = Math.min(speed, c.sp * .8); pos = c.z - PLAYERZ + (dz > 0 ? -150 : 150); if (pos < 0) pos += TL; hit = .4; shake = .35; ctx.sfx('bad');
            }
          }
        });
      }
      // count cars we have just gone past
      if (state === 'race') cars.forEach(function (c) { var dz = c.z - (pos + PLAYERZ); if (dz > TL / 2) dz -= TL; if (dz < -TL / 2) dz += TL; if (c.was !== undefined && c.was > 0 && dz <= 0 && dz > -800) { passed++; head(); } c.was = dz; });
      if (hit > 0) hit -= dt; if (shake > 0) shake -= dt;
    }
    function lapDone() {
      lapsBest.push(lapT); lapT = 0; lap++; ctx.sfx('chime', 5);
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
      var r1 = w1 / 6, r2 = w2 / 6, rum = alt ? '#c4623a' : '#f6e7c8';
      poly(x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rum); poly(x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rum);
      poly(x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? '#58504a' : '#625a53');
      if (!alt) { var lw1 = w1 / 40, lw2 = w2 / 40, ls1 = w1 * 2 / LANES, ls2 = w2 * 2 / LANES, lx1 = x1 - w1 + ls1, lx2 = x2 - w2 + ls2; for (var l = 1; l < LANES; l++, lx1 += ls1, lx2 += ls2) poly(lx1 - lw1 / 2, y1, lx1 + lw1 / 2, y1, lx2 + lw2 / 2, y2, lx2 - lw2 / 2, y2, '#f6e7c8'); }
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
    function prop(p, s, off) {
      var sc = s.p1.s.sc, x = s.p1.s.x + sc * off * ROAD * CW / 2, y = s.p1.s.y, w = sc * 1100 * CW / 2 * .5; if (s.p1.c.z < CAMD * 30) return;
      if (p.k === 'tree') { g.fillStyle = '#5a3a20'; g.fillRect(x - w * .06, y - w * .9, w * .12, w * .9); g.fillStyle = '#3f6b34'; g.beginPath(); g.arc(x, y - w * 1.15, w * .5, 0, 6.2832); g.fill(); g.fillStyle = '#4f8140'; g.beginPath(); g.arc(x - w * .12, y - w * 1.25, w * .32, 0, 6.2832); g.fill(); }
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
        s.cars.forEach(function (c) { var pct = (c.z % SEG) / SEG, sc = s.p1.s.sc + (s.p2.s.sc - s.p1.s.sc) * pct, cxs = (s.p1.s.x + (s.p2.s.x - s.p1.s.x) * pct) + sc * c.off * ROAD * CW / 2, cys = s.p1.s.y + (s.p2.s.y - s.p1.s.y) * pct; if (s.p1.c.z < CAMD * 20) return; carSprite(cxs, cys, sc * 600 * CW / 2, c.col, true); });
      }
      // the player's van
      var bounce = speed > 0 ? Math.sin(totalT * 40) * (speed / MAXV) * 1.2 : 0;
      carSprite(CW / 2 + (key.r ? 3 : key.l ? -3 : 0), CH - 30 + bounce, 190, hit > 0 ? '#e5e5e5' : '#e8a33a', true);
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (state === 'ready' || state === 'count') {
        g.fillStyle = 'rgba(15,8,3,.55)'; g.fillRect(0, CH / 2 - 54, CW, 90); g.fillStyle = '#ffd37a'; g.textAlign = 'center'; g.font = 'bold 34px system-ui,sans-serif';
        g.fillText(state === 'ready' ? 'Press Gas to start' : cd > 2.2 ? '3' : cd > 1.2 ? '2' : cd > .2 ? '1' : 'GO', CW / 2, CH / 2 + 4);
        if (state === 'ready') { g.font = '16px system-ui,sans-serif'; g.fillStyle = '#f6e7c8'; g.fillText(LAPS + ' laps. Keep to the road and pass the traffic.', CW / 2, CH / 2 + 28); }
      }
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
    id: 'bakery-racer', title: 'Bakery Racer', tag: 'Racing · time trial', blurb: 'Three laps in a delivery van. Take the bends, pass the traffic, beat your best time.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect width="120" height="38" fill="#f4d7aa"/><rect y="38" width="120" height="42" fill="#7d9a52"/><polygon points="60,38 66,38 100,80 20,80 54,38" fill="#625a53"/><polygon points="58,38 62,38 62,80 58,80" fill="#f6e7c8" opacity=".6"/><rect x="48" y="58" width="24" height="14" rx="2" fill="#e8a33a" stroke="#2b1a0b"/><rect x="52" y="60" width="16" height="5" fill="#1a2a38"/><rect x="58" y="42" width="6" height="4" fill="#5f84a8"/></svg>',
    help: '<p>Race three laps and set the fastest total time you can. The road bends and there is traffic to pass.</p><ul><li><b>Keyboard:</b> Up or W is gas, Down or S is brake, Left and Right or A and D steer.</li><li><b>Touch:</b> hold the Left, Right, Gas and Brake buttons.</li><li>Staying off the road slows you right down. Bends push you outward, so ease off or steer into them.</li><li>Hitting a car slows you, so pass wide.</li><li><b>Traffic:</b> Empty for pure laps, Some, or Busy.</li></ul><p>Best race time is kept for each traffic setting.</p>',
    rules: { buildTrack: buildTrack, project: project, overlap: overlap, fmt: fmt },
    mount: mount
  });
})();

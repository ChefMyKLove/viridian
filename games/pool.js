/* Pool: 8-ball against the computer or a friend, plus a practice table. Own circle physics, no spin. Original code.
   Aim by moving the pointer over the table (or arrow keys), set Power, press Shoot. After a foul the other side places the cue ball anywhere. */
(function () {
  'use strict';
  var W = 400, H = 760, L = 22, T = 22, RT = 378, B = 738, MY = (T + B) / 2, R = 9, VMAX = 1150, REST = .78, STEP = 1 / 240;
  var PCK = [[L - 6, T - 6, 24], [RT + 6, T - 6, 24], [L - 6, B + 6, 24], [RT + 6, B + 6, 24], [L - 7, MY, 22], [RT + 7, MY, 22]];
  var COL = ['#fff', '#f2c230', '#1e4fa8', '#d03a2a', '#5b2a86', '#e8782a', '#1f7a3a', '#7a1f2a', '#111'];
  function colOf(n) { return COL[n > 8 ? n - 8 : n]; }
  function grp(n) { return n === 8 ? '8' : n < 8 ? 'solids' : 'stripes'; }

  var CSS = '\
.pl-top{display:flex;justify-content:center;gap:14px;margin:2px 0 8px;color:var(--cream2);font-size:.9rem;flex-wrap:wrap}.pl-top b{color:var(--amber)}.pl-top .on{outline:2px solid var(--amber);border-radius:8px;padding:0 8px}\
.pl-wrap{display:flex;justify-content:center}\
.pl-cv{display:block;border-radius:14px;touch-action:none;outline:none;box-shadow:0 6px 20px rgba(0,0,0,.5);border:2px solid #12403f;cursor:crosshair}\
.pl-cv:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.pl-pw{display:inline-flex;align-items:center;gap:6px}.pl-pw input{width:110px;accent-color:#f2a93b;min-height:44px}';
  function injectCss() { if (document.getElementById('pl-css')) return; var s = document.createElement('style'); s.id = 'pl-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- physics (pure) ----
  function inPocket(b) { for (var i = 0; i < PCK.length; i++) { var dx = b.x - PCK[i][0], dy = b.y - PCK[i][1]; if (dx * dx + dy * dy < PCK[i][2] * PCK[i][2]) return true; } return false; }
  /** One physics step over a list of balls ({n,x,y,vx,vy,in}). rec gets pocketed(b) and hit(cue, other) callbacks. Returns true while anything moves. */
  function step(balls, rec) {
    var moving = false, i, j, b;
    for (i = 0; i < balls.length; i++) {
      b = balls[i]; if (b.in) continue;
      var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (sp > 0) {
        var ns = sp - (45 + .35 * sp) * STEP; if (ns < 6) { b.vx = b.vy = 0; continue; }
        b.vx *= ns / sp; b.vy *= ns / sp; moving = true;
      }
      b.x += b.vx * STEP; b.y += b.vy * STEP;
      if (inPocket(b)) { b.in = true; b.vx = b.vy = 0; rec.pocketed(b); continue; }
      if (b.x < L + R) { b.x = L + R; b.vx = Math.abs(b.vx) * REST; } else if (b.x > RT - R) { b.x = RT - R; b.vx = -Math.abs(b.vx) * REST; }
      if (b.y < T + R) { b.y = T + R; b.vy = Math.abs(b.vy) * REST; } else if (b.y > B - R) { b.y = B - R; b.vy = -Math.abs(b.vy) * REST; }
    }
    for (i = 0; i < balls.length; i++) for (j = i + 1; j < balls.length; j++) {
      var a = balls[i], c = balls[j]; if (a.in || c.in) continue;
      var dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = 2 * R - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2; c.x += nx * ov / 2; c.y += ny * ov / 2;
      var vn = (a.vx - c.vx) * nx + (a.vy - c.vy) * ny;
      if (vn > 0) { var k = vn * .97; a.vx -= k * nx; a.vy -= k * ny; c.vx += k * nx; c.vy += k * ny; rec.hit(a, c); moving = true; }
    }
    return moving;
  }
  /** Distance from point p to segment ab. */
  function distSeg(ax, ay, bx, by, px, py) { var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
  function blocked(balls, ax, ay, bx, by, skip) { return balls.some(function (o) { return !o.in && skip.indexOf(o.n) < 0 && distSeg(ax, ay, bx, by, o.x, o.y) < 2 * R - .5; }); }
  /** First ball a ray from (x,y) at angle a would hit: {t, ball} or null (distance to the cue centre at contact). */
  function rayHit(balls, x, y, a, skipN) {
    var dx = Math.cos(a), dy = Math.sin(a), best = null;
    balls.forEach(function (o) {
      if (o.in || o.n === skipN) return; var ox = o.x - x, oy = o.y - y, pr = ox * dx + oy * dy; if (pr <= 0) return;
      var perp2 = ox * ox + oy * oy - pr * pr; if (perp2 >= 4 * R * R) return;
      var t = pr - Math.sqrt(4 * R * R - perp2); if (!best || t < best.t) best = { t: t, ball: o };
    });
    return best;
  }
  function rack() {
    var rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15], i, j, t;
    for (i = rest.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = rest[i]; rest[i] = rest[j]; rest[j] = t; }
    // back corners get one solid and one stripe
    var si = rest.findIndex(function (n) { return n < 8; }), sj = rest.findIndex(function (n) { return n > 8; });
    var order = new Array(15), dx = 2 * R + .5, dy = dx * .866, idx = 0, r, c, pool = rest.slice();
    function take(n) { pool.splice(pool.indexOf(n), 1); return n; }
    var c10 = take(rest[si]), c14 = take(rest[sj]);
    for (r = 0; r < 5; r++) for (c = 0; c <= r; c++) { var n = idx === 4 ? 8 : idx === 10 ? c10 : idx === 14 ? c14 : pool.shift(); order[idx] = { n: n, x: 200 + (c - r / 2) * dx, y: 250 - r * dy, vx: 0, vy: 0, in: false }; idx++; }
    return order;
  }

  function mount(root, ctx) {
    injectCss();
    var mode = ctx.get('mode', 'cpu'), level = ctx.get('level', 'relaxed');
    var balls, cue, cur, groups, st, shot, aim = -Math.PI / 2, power = .55, shots = 0, shotNo = 0, gen = 0, raf = 0, last = 0, acc = 0, msg = '', msgT = 0, ptr = null, winner = -1;
    var top = mk('div', 'pl-top'); root.appendChild(top);
    var wrap = mk('div', 'pl-wrap'); root.appendChild(wrap);
    var cv = mk('canvas', 'pl-cv'); cv.tabIndex = 0; cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', 'Pool table. Arrow keys aim, up and down set power, Space shoots.'); wrap.appendChild(cv);
    var g = cv.getContext('2d'), scale = 1, dpr = window.devicePixelRatio || 1;
    ctx.seg('Mode', [{ label: 'Practice', value: 'practice' }, { label: 'vs Computer', value: 'cpu' }, { label: 'Two players', value: 'two' }], mode, function (v) { mode = v; ctx.set('mode', v); newGame(); });
    var lv = ctx.seg('Computer', [{ label: 'Relaxed', value: 'relaxed' }, { label: 'Sharp', value: 'sharp' }], level, function (v) { level = v; ctx.set('level', v); });
    var pw = mk('label', 'pl-pw'); pw.innerHTML = 'Power '; var rng = mk('input'); rng.type = 'range'; rng.min = 8; rng.max = 100; rng.value = Math.round(power * 100); rng.setAttribute('aria-label', 'Shot power');
    rng.addEventListener('input', function () { power = rng.value / 100; }); pw.appendChild(rng); ctx.bar.appendChild(pw);
    ctx.grow();
    var bShoot = ctx.button('Shoot', function () { shoot(); }, 'primary');

    function names() { return mode === 'cpu' ? ['You', 'Computer'] : ['Player 1', 'Player 2']; }
    function isCpu(p) { return mode === 'cpu' && p === 1; }
    function fit() {
      var a = ctx.inner(), s = Math.min(a.w / W, (a.h - top.offsetHeight - 32) / H); scale = Math.max(.3, Math.min(s, 1.4));
      cv.style.width = Math.floor(W * scale) + 'px'; cv.style.height = Math.floor(H * scale) + 'px'; cv.width = Math.floor(W * scale * dpr); cv.height = Math.floor(H * scale * dpr);
    }
    function left(grpName) { return balls.filter(function (b) { return !b.in && b.n !== 0 && grp(b.n) === grpName; }).length; }
    function head() {
      lv.hidden = mode !== 'cpu';
      if (mode === 'practice') { top.innerHTML = '<span>Shots <b>' + shots + '</b></span><span>Balls left <b>' + (balls.filter(function (b) { return !b.in && b.n; }).length) + '</b></span><span>Best <b>' + (ctx.get('best', 0) || '–') + '</b></span>'; return; }
      var nm = names();
      top.innerHTML = [0, 1].map(function (p) { return '<span class="' + (p === cur && st !== 'over' ? 'on' : '') + '">' + nm[p] + ' <b>' + (groups[p] ? groups[p] + ' · ' + left(groups[p]) + ' left' : 'open table') + '</b></span>'; }).join('');
    }
    function say(m) { msg = m; msgT = 2; ctx.say(m); }
    function newGame() {
      gen++; Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      cue = { n: 0, x: 200, y: 570, vx: 0, vy: 0, in: false }; balls = [cue].concat(rack());
      cur = 0; groups = [null, null]; st = 'aim'; shots = 0; shotNo = 0; winner = -1; shot = null; aimDefault(); head();
      ctx.say(mode === 'practice' ? 'Practice table. Pocket every ball.' : 'Break. ' + names()[0] + ' to shoot.'); BakeryGames.defs.pool && (rng.value = Math.round(power * 100));
      bShoot.disabled = false;
    }
    function aimDefault() { aim = -Math.PI / 2; }
    function shoot(fromCpu) {
      if (st !== 'aim' || (isCpu(cur) && !fromCpu)) return;
      var v = Math.max(.08, power) * VMAX; cue.vx = Math.cos(aim) * v; cue.vy = Math.sin(aim) * v;
      var own = groups[cur] ? left(groups[cur]) : 99;
      shot = { first: null, pocketed: [], scratch: false, ownBefore: own }; shots++; shotNo++; st = 'roll'; ctx.sfx('place'); head();
    }
    var rec = {
      pocketed: function (b) { if (b.n === 0) shot.scratch = true; else shot.pocketed.push(b.n); ctx.sfx('pop', 3); },
      hit: function (a, c) { if (shot && shot.first === null && (a.n === 0 || c.n === 0)) shot.first = a.n === 0 ? c.n : a.n; if (a.n === 0 || c.n === 0 || true) ctx.sfx('tap'); }
    };
    function respot8() { var e = balls.find(function (b) { return b.n === 8; }); e.in = false; e.x = 200; e.y = 250 - 2 * 2 * R * .866 - 2; e.vx = e.vy = 0; }
    function resolve() {
      var p = shot.pocketed, sc = shot.scratch, me = cur, foul = sc, why = sc ? 'Scratch.' : '';
      if (mode === 'practice') {
        if (sc) { shots++; cue.in = false; st = 'place'; say('Scratch. Place the cue ball.'); } else st = 'aim';
        head(); if (!balls.some(function (b) { return !b.in && b.n; })) return finish(me); return;
      }
      // what must be hit first
      var myG = groups[me], cleared = myG && shot.ownBefore === 0, legalFirst;
      if (shot.first === null) { foul = true; why = why || 'No ball hit.'; }
      else if (myG) { legalFirst = cleared ? shot.first === 8 : grp(shot.first) === myG; if (!legalFirst) { foul = true; why = why || 'Wrong ball first.'; } }
      else if (shot.first === 8) { foul = true; why = why || 'Hit the eight first.'; }
      if (p.indexOf(8) >= 0) {
        if (shotNo === 1) { respot8(); p = p.filter(function (n) { return n !== 8; }); say('The eight goes back on the table.'); }
        else return finish(cleared && !foul ? me : 1 - me, cleared && !foul ? '' : (cleared ? 'The eight went in on a foul.' : 'The eight went in too soon.'));
      }
      if (!groups[me] && !foul && p.length) { groups[me] = grp(p[0]); groups[1 - me] = groups[me] === 'solids' ? 'stripes' : 'solids'; say(names()[me] + ' has ' + groups[me] + '.'); }
      var own = groups[me] ? p.filter(function (n) { return grp(n) === groups[me]; }).length : 0;
      if (foul) { cur = 1 - me; cue.in = false; st = 'place'; say(why + ' ' + names()[cur] + ' places the cue ball.'); }
      else if (own > 0) { st = 'aim'; if (!msgT) say('Shoot again.'); }
      else { cur = 1 - me; st = 'aim'; ctx.say(names()[cur] + "'s turn."); }
      afterTurn();
    }
    function afterTurn() {
      head(); if (st === 'aim' || st === 'place') { aimAtNearest(); }
      if (isCpu(cur) && st !== 'over') { var my = gen; st = st === 'place' ? 'cpuPlace' : 'cpu'; setTimeout(function () { if (my === gen) cpu(); }, ctx.reduced ? 100 : 900); }
    }
    function aimAtNearest() { var best = null; balls.forEach(function (b) { if (b.in || b.n === 0) return; var d = Math.hypot(b.x - cue.x, b.y - cue.y); if (!best || d < best.d) best = { d: d, b: b }; }); if (best && !cue.in) aim = Math.atan2(best.b.y - cue.y, best.b.x - cue.x); }
    function finish(w, why) {
      st = 'over'; winner = w; head(); ctx.sfx(w === 0 || mode === 'two' ? 'win' : 'bad');
      if (mode === 'practice') {
        var b = ctx.get('best', 0), rec2 = !b || shots < b; if (rec2) ctx.set('best', shots); head();
        return ctx.endCard({ title: 'Table cleared', text: shots + ' shots' + (rec2 ? '. A new best.' : '. Best ' + b + '.'), buttons: [{ label: 'Rack again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
      }
      var nm = names()[w]; ctx.say(nm + ' wins.');
      ctx.endCard({ title: nm + (nm === 'You' ? ' win' : ' wins'), text: why || 'The eight is down.', buttons: [{ label: 'Rack again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
    }

    // ---- computer opponent ----
    function legalTargets() {
      var gp = groups[cur], on = balls.filter(function (b) { return !b.in && b.n; });
      if (gp) { var mine = on.filter(function (b) { return grp(b.n) === gp; }); return mine.length ? mine : on.filter(function (b) { return b.n === 8; }); }
      return on.filter(function (b) { return b.n !== 8; });
    }
    function freeSpot() {
      for (var k = 0; k < 80; k++) { var x = k ? L + R + Math.random() * (RT - L - 2 * R) : 200, y = k ? 430 + Math.random() * (B - R - 430) : 570; if (validSpot(x, y)) return [x, y]; }
      return [200, 570];
    }
    function validSpot(x, y) { return x > L + R && x < RT - R && y > T + R && y < B - R && !balls.some(function (b) { return !b.in && b !== cue && Math.hypot(b.x - x, b.y - y) < 2 * R + 1; }); }
    function cpu() {
      if (st === 'cpuPlace') { var s = freeSpot(); cue.x = s[0]; cue.y = s[1]; cue.in = false; cue.vx = cue.vy = 0; st = 'cpu'; }
      var targets = legalTargets(), best = null, cx = cue.x, cy = cue.y;
      targets.forEach(function (t) {
        PCK.forEach(function (pk) {
          var px = pk[0] + (pk[0] < 200 ? 8 : -8) * (pk[1] === MY ? 1 : 1), py = pk[1] + (pk[1] < MY ? 6 : pk[1] > MY ? -6 : 0);
          var tp = Math.hypot(px - t.x, py - t.y), ux = (px - t.x) / tp, uy = (py - t.y) / tp, gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R;
          if (gx < L + R || gx > RT - R || gy < T + R || gy > B - R) return;
          var cg = Math.hypot(gx - cx, gy - cy), cs = ((gx - cx) * ux + (gy - cy) * uy) / cg; if (cs < .2) return;
          if (blocked(balls, cx, cy, gx, gy, [0, t.n]) || blocked(balls, t.x, t.y, px, py, [0, t.n])) return;
          var sc = cs * 100 - (cg + tp) * .06; if (!best || sc > best.sc) best = { sc: sc, a: Math.atan2(gy - cy, gx - cx), need: cg + tp };
        });
      });
      if (!best) { // no clean pot: just hit the nearest legal ball
        var near = null; targets.forEach(function (t) { var d = Math.hypot(t.x - cx, t.y - cy); if (!near || d < near.d) near = { d: d, t: t }; });
        best = { a: near ? Math.atan2(near.t.y - cy, near.t.x - cx) : -Math.PI / 2, need: near ? near.d + 120 : 400 };
      }
      var noise = level === 'sharp' ? .012 : .06; aim = best.a + (Math.random() - .5) * 2 * noise; power = Math.max(.3, Math.min(.95, .28 + best.need / 1500)); rng.value = Math.round(power * 100);
      st = 'aim'; var my = gen; setTimeout(function () { if (my === gen && st === 'aim') shoot(true); }, ctx.reduced ? 100 : 700);
    }

    // ---- loop and drawing ----
    function advance(dt) {
      if (st !== 'roll') return; acc += Math.min(dt, .05); var any = true;
      while (acc >= STEP) { acc -= STEP; any = step(balls, rec); if (!any) break; }
      if (!any) { acc = 0; resolve(); }
    }
    function ball(b, a) {
      var c = colOf(b.n); g.globalAlpha = a || 1;
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.arc(b.x + 2, b.y + 3, R, 0, 6.2832); g.fill();
      g.fillStyle = b.n > 8 || b.n === 0 ? '#f5f1e4' : c; g.beginPath(); g.arc(b.x, b.y, R, 0, 6.2832); g.fill();
      if (b.n > 8) { g.save(); g.beginPath(); g.arc(b.x, b.y, R, 0, 6.2832); g.clip(); g.fillStyle = c; g.fillRect(b.x - R, b.y - R * .55, 2 * R, R * 1.1); g.restore(); }
      if (b.n) { g.fillStyle = '#f5f1e4'; g.beginPath(); g.arc(b.x, b.y, R * .48, 0, 6.2832); g.fill(); g.fillStyle = '#111'; g.font = 'bold ' + (b.n > 9 ? 7 : 8) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.n, b.x, b.y + .5); }
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(b.x - 3, b.y - 3.5, 1.8, 0, 6.2832); g.fill(); g.globalAlpha = 1;
    }
    function draw() {
      g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      g.fillStyle = '#14504f'; g.fillRect(0, 0, W, H); g.fillStyle = '#7a5230'; g.fillRect(6, 6, W - 12, H - 12);
      g.fillStyle = '#1f6b3a'; g.fillRect(L, T, RT - L, B - T); g.fillStyle = 'rgba(255,255,255,.04)'; for (var y = T; y < B; y += 36) g.fillRect(L, y, RT - L, 18);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(200, 250, 2.5, 0, 6.2832); g.fill(); g.fillRect(L, 570 - .5, RT - L, 0);
      PCK.forEach(function (p) { g.fillStyle = '#0a0705'; g.beginPath(); g.arc(p[0], p[1], p[2] - 4, 0, 6.2832); g.fill(); });
      // aim guide
      if ((st === 'aim' && !isCpu(cur)) && !cue.in) {
        var h = rayHit(balls, cue.x, cue.y, aim, 0), wallT = 3000, dx = Math.cos(aim), dy = Math.sin(aim);
        if (dx > 0) wallT = Math.min(wallT, (RT - R - cue.x) / dx); else if (dx < 0) wallT = Math.min(wallT, (L + R - cue.x) / dx);
        if (dy > 0) wallT = Math.min(wallT, (B - R - cue.y) / dy); else if (dy < 0) wallT = Math.min(wallT, (T + R - cue.y) / dy);
        var t = h ? Math.min(h.t, wallT) : wallT, ex = cue.x + dx * t, ey = cue.y + dy * t;
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(cue.x, cue.y); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]);
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(ex, ey, R, 0, 6.2832); g.stroke();
        if (h && h.t <= wallT) { var ux = h.ball.x - ex, uy = h.ball.y - ey, ul = Math.hypot(ux, uy) || 1; g.strokeStyle = 'rgba(255,211,122,.9)'; g.beginPath(); g.moveTo(h.ball.x, h.ball.y); g.lineTo(h.ball.x + ux / ul * 46, h.ball.y + uy / ul * 46); g.stroke(); }
        // cue stick
        var pull = 14 + power * 60, sx = cue.x - dx * (R + pull), sy = cue.y - dy * (R + pull); g.strokeStyle = '#e0b57a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - dx * 260, sy - dy * 260); g.stroke(); g.strokeStyle = '#3c6fa8'; g.lineWidth = 5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - dx * 6, sy - dy * 6); g.stroke();
      }
      var placing = st === 'place' || st === 'cpuPlace';
      balls.forEach(function (b) { if (!b.in && !(placing && b === cue)) ball(b); });
      if (st === 'place' && ptr) { var ok = validSpot(ptr[0], ptr[1]); ball({ n: 0, x: Math.max(L + R, Math.min(RT - R, ptr[0])), y: Math.max(T + R, Math.min(B - R, ptr[1])) }, ok ? .75 : .3); }
      if (st === 'place' && !isCpu(cur)) { g.fillStyle = 'rgba(15,8,3,.8)'; g.fillRect(60, 340, 280, 40); g.fillStyle = '#ffd37a'; g.font = 'bold 16px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Tap the table to place the cue ball', 200, 360); }
      if (msgT > 0 && st !== 'place') { g.globalAlpha = Math.min(1, msgT); g.fillStyle = 'rgba(15,8,3,.8)'; g.fillRect(40, 340, 320, 40); g.fillStyle = '#ffd37a'; g.font = 'bold 16px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(msg, 200, 360); g.globalAlpha = 1; }
    }
    function frame(ts) { raf = requestAnimationFrame(frame); var dt = last ? (ts - last) / 1000 : 0; last = ts; if (msgT > 0) msgT -= dt; advance(dt); bShoot.disabled = !(st === 'aim' && !isCpu(cur)); draw(); }

    // ---- input ----
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; }
    function setAim(p) { var dx = p[0] - cue.x, dy = p[1] - cue.y; if (dx * dx + dy * dy > 100) aim = Math.atan2(dy, dx); }
    cv.addEventListener('pointerdown', function (e) {
      cv.focus(); var p = pt(e); ptr = p;
      if (st === 'place' && !isCpu(cur)) { if (validSpot(p[0], p[1])) { cue.x = p[0]; cue.y = p[1]; cue.in = false; st = 'aim'; ctx.sfx('place'); aimAtNearest(); head(); } else ctx.sfx('bad'); return; }
      if (st === 'aim' && !isCpu(cur)) { cv.setPointerCapture(e.pointerId); setAim(p); }
    });
    cv.addEventListener('pointermove', function (e) { var p = pt(e); ptr = p; if (st === 'aim' && !isCpu(cur) && (e.buttons || e.pointerType === 'mouse')) setAim(p); });
    cv.addEventListener('keydown', function (e) {
      var k = e.key, used = true;
      if (st === 'place' && !isCpu(cur)) { if (k === ' ' || k === 'Enter') { var s = freeSpot(); cue.x = s[0]; cue.y = s[1]; cue.in = false; st = 'aim'; aimAtNearest(); head(); } else used = false; }
      else if (k === 'ArrowLeft') aim -= e.shiftKey ? .05 : .008; else if (k === 'ArrowRight') aim += e.shiftKey ? .05 : .008;
      else if (k === 'ArrowUp') { power = Math.min(1, power + .05); rng.value = Math.round(power * 100); } else if (k === 'ArrowDown') { power = Math.max(.08, power - .05); rng.value = Math.round(power * 100); }
      else if (k === ' ' || k === 'Enter') shoot(); else used = false;
      if (used) e.preventDefault();
    });
    var onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    BakeryGames.defs.pool.onResize = onResize;
    if (window.__BG_TEST) window.__pl = { balls: function () { return balls; }, step: step, rack: rack, shoot: shoot, setAim: function (a, p) { aim = a; power = p; }, state: function () { return st; }, cur: function () { return cur; }, groups: function () { return groups; }, advance: advance, shot: function () { return shot; } };
    newGame(); fit(); raf = requestAnimationFrame(frame);
    return { newGame: newGame, destroy: function () { gen++; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); } };
  }

  BakeryGames.register({
    id: 'pool', title: 'Pool', tag: 'Skill · 8-ball or practice', blurb: 'Eight-ball against the computer or a friend, or a practice table with nobody watching.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><rect x="6" y="8" width="108" height="64" rx="10" fill="#7a5230"/><rect x="14" y="16" width="92" height="48" rx="5" fill="#1f6b3a"/><circle cx="14" cy="16" r="6" fill="#0a0705"/><circle cx="106" cy="16" r="6" fill="#0a0705"/><circle cx="14" cy="64" r="6" fill="#0a0705"/><circle cx="106" cy="64" r="6" fill="#0a0705"/><circle cx="76" cy="40" r="6" fill="#f2c230"/><circle cx="87" cy="34" r="6" fill="#d03a2a"/><circle cx="87" cy="46" r="6" fill="#111"/><circle cx="34" cy="40" r="6" fill="#f5f1e4"/><path d="M26 40 L6 40" stroke="#e0b57a" stroke-width="3"/></svg>',
    help: '<p>Pocket your group of balls (solids 1 to 7 or stripes 9 to 15), then the black 8 to win.</p><ul><li><b>Aim:</b> move the pointer over the table, or drag. The dashed line shows where the cue ball goes and the yellow line shows where the ball it hits will go. Arrow keys aim too (Shift for bigger steps).</li><li><b>Power:</b> use the slider or up and down. Then press <b>Shoot</b> or Space.</li><li>The first ball you pocket picks your group. Pocket one of yours and you shoot again.</li><li><b>Fouls:</b> a scratch, hitting nothing, or hitting the wrong group first gives the other side the cue ball anywhere. Pocketing the 8 too early loses.</li><li><b>Practice:</b> pocket all the balls in any order and try to use few shots.</li></ul><p>There is no spin, and the computer comes in Relaxed or Sharp.</p>',
    rules: { step: step, rack: rack, rayHit: rayHit, blocked: blocked, grp: grp },
    mount: mount
  });
})();

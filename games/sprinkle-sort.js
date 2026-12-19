/* Potion Sort: a bottle-sorting puzzle. Pour matching layers until every bottle holds one potion. Original code. Every level is checked solvable. */
(function () {
  'use strict';
  var CAP = 4;
  var ING = [
    { n: 'fire', c: '#e0523a', g: 'circle' }, { n: 'lightning', c: '#ffc23d', g: 'tri' }, { n: 'water', c: '#5aa9d6', g: 'diamond' },
    { n: 'poison', c: '#7bd96b', g: 'plus' }, { n: 'moonlight', c: '#d6efe8', g: 'ring', dark: true }, { n: 'earth', c: '#5b4636', g: 'star' },
    { n: 'void', c: '#9b6bd6', g: 'wave' }, { n: 'shadow', c: '#2f3b52', g: 'square' }, { n: 'healing', c: '#d98ba0', g: 'dots' }, { n: 'spirit', c: '#3d8a85', g: 'chev' }
  ];
  var CSS = '\
.ss-top{display:flex;justify-content:center;gap:12px;margin:2px 0 12px;color:var(--cream2);font-size:.9rem}.ss-top b{color:var(--amber);font-size:1.1rem}\
.ss-shelf{display:grid;gap:26px 10px;justify-content:center;max-width:560px;margin:6px auto 0;padding:20px 8px 14px;\
 background:linear-gradient(180deg,transparent 0,transparent calc(100% - 12px),rgba(0,0,0,.0) 100%)}\
.ss-jar{all:unset;box-sizing:border-box;cursor:pointer;position:relative;display:flex;flex-direction:column-reverse;gap:3px;padding:7px 5px 6px;width:100%;height:calc(var(--u)*4 + 9px + 22px);\
 border-radius:10px 10px 22px 22px;border:3px solid rgba(255,248,230,.38);background:linear-gradient(90deg,rgba(255,255,255,.12),rgba(255,255,255,.03) 40%,rgba(255,255,255,.1));\
 box-shadow:inset 0 -6px 12px rgba(0,0,0,.25),0 8px 0 -2px rgba(0,0,0,.35);transition:transform .16s ease}\
.ss-jar:before{content:"";position:absolute;left:10%;right:10%;top:-13px;height:12px;border-radius:5px 5px 2px 2px;background:linear-gradient(180deg,#c28b4e,#0f5c55);border:1px solid #5a3818}\
.ss-jar:focus-visible{outline:3px solid var(--focus);outline-offset:4px}\
.ss-jar.sel{transform:translateY(-16px)}\
.ss-jar.solved{border-color:rgba(134,163,95,.9);box-shadow:inset 0 -6px 12px rgba(0,0,0,.25),0 0 14px rgba(134,163,95,.6),0 8px 0 -2px rgba(0,0,0,.35)}\
.ss-jar.nope{animation:ssnope .28s}@keyframes ssnope{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}\
.ss-jar.hint{animation:sshint .5s ease-in-out 4}@keyframes sshint{50%{transform:translateY(-10px)}}\
.ss-u{height:var(--u);border-radius:7px;display:grid;place-items:center;box-shadow:inset 0 -3px 0 rgba(0,0,0,.22),inset 0 2px 0 rgba(255,255,255,.28)}\
.ss-u svg{width:60%;height:60%;display:block}\
.ss-u.new{animation:ssdrop .28s ease-out}@keyframes ssdrop{from{transform:translateY(-26px);opacity:.2}to{transform:none;opacity:1}}\
@media (prefers-reduced-motion:reduce){.ss-jar,.ss-u.new,.ss-jar.hint{transition:none;animation:none}}';
  function injectCss() { if (document.getElementById('ss-css')) return; var s = document.createElement('style'); s.id = 'ss-css'; s.textContent = CSS; document.head.appendChild(s); }
  function glyph(g, col) {
    var s = 'fill="' + col + '" stroke="' + col + '"', p;
    switch (g) {
      case 'circle': p = '<circle cx="12" cy="12" r="6" ' + s + '/>'; break;
      case 'tri': p = '<polygon points="12,5 19,18 5,18" ' + s + '/>'; break;
      case 'diamond': p = '<polygon points="12,4 20,12 12,20 4,12" ' + s + '/>'; break;
      case 'plus': p = '<path d="M12 5v14M5 12h14" stroke="' + col + '" stroke-width="4.5" stroke-linecap="round" fill="none"/>'; break;
      case 'ring': p = '<circle cx="12" cy="12" r="6" fill="none" stroke="' + col + '" stroke-width="3.5"/>'; break;
      case 'star': p = '<polygon points="12,3 14.800,9.300 21.500,9.800 16.400,14.200 18,21 12,17.400 6,21 7.600,14.200 2.500,9.800 9.200,9.300" ' + s + '/>'; break;
      case 'wave': p = '<path d="M3 13q3-7 6 0t6 0 6 0" fill="none" stroke="' + col + '" stroke-width="3.500" stroke-linecap="round"/>'; break;
      case 'square': p = '<rect x="6" y="6" width="12" height="12" rx="2" ' + s + '/>'; break;
      case 'dots': p = '<g ' + s + '><circle cx="7" cy="8" r="2.600"/><circle cx="17" cy="8" r="2.600"/><circle cx="12" cy="17" r="2.600"/></g>'; break;
      default: p = '<path d="M5 8l7 6 7-6M5 14l7 6 7-6" fill="none" stroke="' + col + '" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
  }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- logic (pure) ----
  function solved(j) { return j.every(function (x) { return !x.length || (x.length === CAP && x.every(function (u) { return u === x[0]; })); }); }
  function topRun(x) { var n = 0, c = x[x.length - 1]; for (var i = x.length - 1; i >= 0 && x[i] === c; i--) n++; return n; }
  function canPour(j, a, b) {
    if (a === b) return 0; var A = j[a], B = j[b]; if (!A.length || B.length >= CAP) return 0;
    if (B.length && B[B.length - 1] !== A[A.length - 1]) return 0;
    var mono = A.every(function (u) { return u === A[0]; }); if (!B.length && mono) return 0; // pointless
    return Math.min(topRun(A), CAP - B.length);
  }
  function applyPour(j, a, b) { var n = canPour(j, a, b), A = j[a], B = j[b]; for (var i = 0; i < n; i++) B.push(A.pop()); return n; }
  function keyOf(j) { return j.map(function (x) { return x.join(''); }).sort().join('|'); }
  function solve(start, cap) {
    var seen = {}, nodes = 0, path = [];
    function dfs(j) {
      if (solved(j)) return true; if (++nodes > (cap || 40000)) return false;
      var k = keyOf(j); if (seen[k]) return false; seen[k] = 1;
      var moves = [];
      for (var a = 0; a < j.length; a++) for (var b = 0; b < j.length; b++) { var n = canPour(j, a, b); if (n) { var B = j[b], score = n + (B.length ? 3 : 0) + (B.length + n === CAP ? 5 : 0); moves.push([a, b, score]); } }
      moves.sort(function (x, y) { return y[2] - x[2]; });
      for (var m = 0; m < moves.length; m++) {
        var c = j.map(function (x) { return x.slice(); }); applyPour(c, moves[m][0], moves[m][1]); path.push([moves[m][0], moves[m][1]]);
        if (dfs(c)) return true; path.pop();
      }
      return false;
    }
    var ok = dfs(start.map(function (x) { return x.slice(); })); return ok ? path.slice() : null;
  }
  function gen(nc) {
    for (var tries = 0; tries < 60; tries++) {
      var units = []; for (var c = 0; c < nc; c++) for (var i = 0; i < CAP; i++) units.push(c);
      for (var s = units.length - 1; s > 0; s--) { var r = Math.floor(Math.random() * (s + 1)), t = units[s]; units[s] = units[r]; units[r] = t; }
      var jars = []; for (var j = 0; j < nc; j++) jars.push(units.slice(j * CAP, (j + 1) * CAP)); jars.push([], []);
      if (jars.some(function (x) { return x.length && x.every(function (u) { return u === x[0]; }); })) continue;
      if (solve(jars, 20000)) return jars;
    }
    return null;
  }

  function mount(root, ctx) {
    injectCss();
    var level = ctx.get('level', 1), jars, orig, history, sel = -1, busy = false, extra = 0, moves = 0, done = false;
    var top = mk('div', 'ss-top'); root.appendChild(top);
    var shelf = mk('div', 'ss-shelf'); shelf.setAttribute('role', 'group'); shelf.setAttribute('aria-label', 'Potion bottles'); root.appendChild(shelf);
    ctx.grow();
    var bHint = ctx.button('Hint', hint), bUndo = ctx.button('Undo', undo), bRe = ctx.button('Restart', restart), bJar = ctx.button('+ Bottle', addJar);

    function nColors() { return Math.min(10, 3 + Math.floor((level - 1) / 2)); }
    function newGame(keep) {
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      if (!keep) { orig = gen(nColors()) || gen(3); } jars = orig.map(function (x) { return x.slice(); });
      history = []; sel = -1; busy = false; extra = 0; moves = 0; done = false; render(null);
      ctx.say('Level ' + level + '. ' + nColors() + ' potions, ' + jars.length + ' bottles.');
    }
    function restart() { if (!busy) newGame(true); }
    function describe(j, i) { return 'Bottle ' + (i + 1) + ': ' + (j.length ? j.slice().reverse().map(function (u) { return ING[u].n; }).join(', ') + ' from the top' : 'empty') + (solved([j]) && j.length ? ', complete' : ''); }
    function render(newIn) {
      var uh = 30, avail = ctx.inner().w - 16, per = Math.max(2, Math.floor((avail + 10) / 70)), rows = Math.ceil(jars.length / per), cols = Math.ceil(jars.length / rows);
      shelf.style.gridTemplateColumns = 'repeat(' + cols + ',' + Math.min(72, Math.floor((avail - (cols - 1) * 10) / cols)) + 'px)';
      shelf.style.setProperty('--u', uh + 'px'); shelf.innerHTML = '';
      jars.forEach(function (j, i) {
        var b = mk('button', 'ss-jar' + (i === sel ? ' sel' : '') + (j.length === CAP && solved([j]) ? ' solved' : '')); b.type = 'button'; b.setAttribute('aria-label', describe(j, i) + (i === sel ? ', selected' : '')); b.dataset.i = i;
        j.forEach(function (u, k) { var d = mk('div', 'ss-u' + (newIn && newIn.jar === i && k >= j.length - newIn.n ? ' new' : '')); d.style.background = ING[u].c; d.innerHTML = glyph(ING[u].g, ING[u].dark ? 'rgba(80,50,20,.7)' : 'rgba(255,255,255,.85)'); b.appendChild(d); });
        b.addEventListener('click', function () { tap(i); }); shelf.appendChild(b);
      });
      top.innerHTML = '<span>Level <b>' + level + '</b></span><span>Moves <b>' + moves + '</b></span>';
      bUndo.disabled = !history.length || busy; bRe.disabled = busy; bHint.disabled = busy || done; bJar.disabled = busy || done || extra >= 2 || jars.length >= 14;
    }
    function tap(i) {
      if (busy || done) return;
      if (sel < 0) { if (!jars[i].length) { nope(i); return; } sel = i; ctx.sfx('tap'); render(null); focusJar(i); ctx.say(describe(jars[i], i) + ', selected. Choose a bottle to pour into.'); return; }
      if (sel === i) { sel = -1; render(null); focusJar(i); ctx.say('Put back'); return; }
      var n = canPour(jars, sel, i);
      if (!n) { var f = sel; sel = -1; render(null); nope(i); ctx.sfx('bad'); ctx.say('Can’t pour there'); focusJar(i); return; }
      history.push(JSON.stringify(jars)); var from = sel; applyPour(jars, from, i); sel = -1; moves++; ctx.sfx('pour');
      render({ jar: i, n: n }); focusJar(i); ctx.say('Poured ' + n + ' into bottle ' + (i + 1) + '. ' + describe(jars[i], i));
      if (solved(jars)) win();
    }
    function focusJar(i) { var b = shelf.children[i]; if (b && document.activeElement && root.contains(document.activeElement)) b.focus({ preventScroll: true }); }
    function nope(i) { var b = shelf.children[i]; if (b) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); } }
    function undo() { if (!history.length || busy) return; jars = JSON.parse(history.pop()); sel = -1; moves = Math.max(0, moves - 1); done = false; render(null); ctx.say('Undid last pour'); }
    function addJar() { if (extra >= 2 || done) return; jars.push([]); extra++; render(null); ctx.say('Added an empty bottle'); }
    var hc = null;
    function nextHint() {
      var cur = JSON.stringify(jars);
      if (hc) { var i = hc.states.indexOf(cur); if (i >= 0 && i < hc.path.length) return hc.path[i]; }
      var p = solve(jars, 30000); if (!p || !p.length) return null;
      var st = [cur], c = jars.map(function (x) { return x.slice(); });
      p.forEach(function (m) { applyPour(c, m[0], m[1]); st.push(JSON.stringify(c)); });
      hc = { states: st, path: p }; return p[0];
    }
    function hint() {
      if (done) return; var mv = nextHint();
      if (!mv) { ctx.toast('No hint found from here. Try Undo or + Bottle.'); ctx.say('No hint found'); return; }
      var a = mv[0], b = mv[1]; [a, b].forEach(function (i) { var e = shelf.children[i]; e.classList.remove('hint'); void e.offsetWidth; e.classList.add('hint'); setTimeout(function () { e.classList.remove('hint'); }, 2300); });
      ctx.say('Try pouring bottle ' + (a + 1) + ' into bottle ' + (b + 1));
    }
    function win() {
      done = true; ctx.sfx('win'); var best = ctx.get('bestMoves:' + level, 0); if (!best || moves < best) ctx.set('bestMoves:' + level, moves);
      level++; ctx.set('level', level); render(null); ctx.say('Level cleared in ' + moves + ' moves');
      ctx.endCard({ title: 'Every bottle sorted', text: moves + ' pours. Next up: ' + nColors() + ' potions.', buttons: [{ label: 'Next level', primary: true, fn: function () { newGame(false); } }, { label: 'Replay this one', fn: function () { level--; ctx.set('level', level); newGame(true); } }] });
    }
    // arrow-key movement between jars
    shelf.addEventListener('keydown', function (e) {
      var i = Array.prototype.indexOf.call(shelf.children, document.activeElement); if (i < 0) return; var n = shelf.children.length, t = -1;
      if (e.key === 'ArrowRight') t = (i + 1) % n; else if (e.key === 'ArrowLeft') t = (i + n - 1) % n; else if (e.key === 'h' || e.key === 'H') { hint(); e.preventDefault(); return; } else if (e.key === 'u' || e.key === 'U') { undo(); e.preventDefault(); return; } else if (e.key === 'Escape' && sel >= 0) { sel = -1; render(null); focusJar(i); e.stopPropagation(); e.preventDefault(); return; }
      if (t >= 0) { shelf.children[t].focus(); e.preventDefault(); }
    });
    if (window.__BG_TEST) window.__ss = { nextHint: function () { return done ? null : nextHint(); }, jars: function () { return jars; }, solve: solve, gen: gen, level: function () { return level; }, setLevel: function (n) { level = n; }, done: function () { return done; } };
    newGame(false);
    return { newGame: function () { newGame(false); }, destroy: function () {} };
  }

  BakeryGames.register({
    id: 'sprinkle-sort', title: 'Potion Sort', tag: 'Puzzle · untimed', blurb: 'Pour potion layers between bottles until each bottle holds just one. No clock, unlimited undo, every level solvable.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><g stroke="rgba(255,248,230,.5)" stroke-width="2.500" fill="rgba(255,255,255,.06)"><rect x="12" y="14" width="26" height="58" rx="6"/><rect x="47" y="14" width="26" height="58" rx="6"/><rect x="82" y="14" width="26" height="58" rx="6"/></g><g><rect x="15" y="60" width="20" height="9" rx="3" fill="#ffc23d"/><rect x="15" y="50" width="20" height="9" rx="3" fill="#ffc23d"/><rect x="15" y="40" width="20" height="9" rx="3" fill="#5aa9d6"/><rect x="50" y="60" width="20" height="9" rx="3" fill="#5aa9d6"/><rect x="50" y="50" width="20" height="9" rx="3" fill="#7bd96b"/><rect x="85" y="60" width="20" height="9" rx="3" fill="#e0523a"/><rect x="85" y="50" width="20" height="9" rx="3" fill="#e0523a"/><rect x="85" y="40" width="20" height="9" rx="3" fill="#e0523a"/></g></svg>',
    help: '<p>Tap a bottle to lift it, then tap another bottle to pour its top layer in. You can pour onto the same potion, or into an empty bottle, and only as far as there is room.</p><ul><li>Goal: every bottle holds one potion, filled to the top.</li><li>Each potion has its own mark as well as its colour.</li><li><b>Hint</b> shows a pour that leads to a solution. <b>Undo</b> is unlimited. <b>+ Bottle</b> adds an empty bottle, up to two per level.</li><li><b>Keyboard:</b> Tab or arrows between bottles, Enter or Space to lift and pour, H hint, U undo.</li></ul><p>No clock. Every level is checked to be solvable before you see it.</p>',
    mount: mount
  });
})();

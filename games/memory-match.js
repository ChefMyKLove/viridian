/* Memory Match: flip two cards, find the pairs. Grids from 4x4 to 8x8, six picture sets, solo or two players. Original code. */
(function () {
  'use strict';
  var SETS = {
    dragons: { label: 'Dragons', e: '🐉 🐲 🔥 🌋 💎 ⚔️ 🛡️ 🏹 ⛏️ 🪓 🧱 🌲 🍄 🦇 🐺 🕷️ 🧟 💀 👑 🏰 🗝️ 📜 🧪 🔮 ⭐ 🌙 ⚡ 🪨 🌿 🦉 🐗 🦎' },
    animals: { label: 'Animals', e: '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐢' },
    space: { label: 'Sky', e: '🚀 🛸 🌍 🌙 ⭐ 🌟 ☄️ 🪐 🌞 🌈 🌊 🔭 🛰️ 👽 🤖 👾 🌋 🏔️ 🌵 🌴 🌲 🍄 🔥 💧 ⚡ ❄️ ☁️ 🌪️ 🌑 🌕 🌠 🧭' },
    sports: { label: 'Sports', e: '⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 ⛳ 🎯 🎳 🏹 🛹 🛼 🏂 🎿 ⛸️ 🏆 🥇 🎮 🕹️ 🎲 🧩 🎸 🥁 🎺 🎻 🎧' },
    wheels: { label: 'Wheels', e: '🚗 🚕 🚙 🚌 🏎️ 🚓 🚑 🚒 🚜 🏍️ 🚲 🛵 🚂 🚁 ✈️ 🚢 ⛵ 🚤 🛶 🚀 🛻 🚚 🚛 🚎 🚐 🛴 🛺 🚃 🚄 🚇 🛥️ 🚡' }
  };
  SETS.mixed = { label: 'Mixed', e: ['dragons', 'animals', 'space', 'sports', 'wheels'].map(function (k) { return SETS[k].e; }).join(' ') };
  var SIZES = { '4x4': [4, 4], '6x4': [6, 4], '6x6': [6, 6], '8x8': [8, 8] };

  var CSS = '\
.mm-top{display:flex;justify-content:center;gap:16px;margin:2px 0 10px;color:var(--cream2);font-size:.9rem;flex-wrap:wrap}.mm-top b{color:var(--amber);font-size:1.05rem}.mm-top .on{outline:2px solid var(--amber);border-radius:8px;padding:0 8px}\
.mm-grid{display:grid;gap:8px;justify-content:center;align-content:start}\
.mm-card{all:unset;box-sizing:border-box;cursor:pointer;position:relative;width:var(--cs);height:var(--cs);border-radius:12px;display:grid;place-items:center;font-size:calc(var(--cs)*.55);line-height:1;\
 background:linear-gradient(160deg,#12403f,#3d2616);border:2px solid rgba(232,176,74,.45);box-shadow:0 4px 0 rgba(0,0,0,.35);transition:transform .18s}\
.mm-card .mm-f{display:none}.mm-card:before{content:"";position:absolute;inset:18%;border-radius:50%;border:3px solid rgba(232,176,74,.35)}\
.mm-card:hover:not(.up):not(.done){transform:translateY(-2px)}\
.mm-card:focus-visible{outline:3px solid var(--focus);outline-offset:2px}\
.mm-card.up,.mm-card.done{background:linear-gradient(160deg,#fff4d8,#e9d3a8);animation:mmflip .22s ease-out}.mm-card.up:before,.mm-card.done:before{display:none}.mm-card.up .mm-f,.mm-card.done .mm-f{display:block}\
.mm-card.done{background:linear-gradient(160deg,#cfe0b4,#9bb773);border-color:rgba(134,163,95,.9);cursor:default}\
@keyframes mmflip{from{transform:scale(.82)}to{transform:none}}\
@media (prefers-reduced-motion:reduce){.mm-card,.mm-card.up,.mm-card.done{transition:none;animation:none}}';
  function injectCss() { if (document.getElementById('mm-css')) return; var s = document.createElement('style'); s.id = 'mm-css'; s.textContent = CSS; document.head.appendChild(s); }
  function mk(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  // ---- logic (pure) ----
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /** n pairs from the picture set, doubled and shuffled. */
  function deal(setKey, n) {
    var pics = shuffle(SETS[setKey].e.split(' ')).slice(0, n);
    return shuffle(pics.concat(pics));
  }

  function mount(root, ctx) {
    injectCss();
    var size = ctx.get('size', '6x4'), setK = ctx.get('set', 'dragons'), mode = ctx.get('mode', 'solo');
    if (!SIZES[size]) size = '6x4'; if (!SETS[setK]) setK = 'dragons';
    var cards, first, busy, moves, matched, turn, scores, t0, secs, gen = 0, timer = null, cols = 4;
    var top = mk('div', 'mm-top'); root.appendChild(top);
    var grid = mk('div', 'mm-grid'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'Cards'); root.appendChild(grid);

    ctx.seg('Grid size', Object.keys(SIZES).map(function (k) { return { label: k.replace('x', '×'), value: k }; }), size, function (v) { size = v; ctx.set('size', v); newGame(); });
    ctx.seg('Pictures', Object.keys(SETS).map(function (k) { return { label: SETS[k].label, value: k }; }), setK, function (v) { setK = v; ctx.set('set', v); newGame(); });
    ctx.seg('Players', [{ label: 'Solo', value: 'solo' }, { label: 'Two', value: 'two' }], mode, function (v) { mode = v; ctx.set('mode', v); newGame(); });

    function dims() { var s = SIZES[size], a = ctx.inner(); return a.w < a.h ? [Math.min(s[0], s[1]), Math.max(s[0], s[1])] : [Math.max(s[0], s[1]), Math.min(s[0], s[1])]; }
    function layout() {
      var d = dims(), a = ctx.inner(), gap = 8, topH = top.offsetHeight + 10;
      cols = d[0];
      var cs = Math.floor(Math.min((a.w - gap * (d[0] - 1)) / d[0], (a.h - topH - gap * (d[1] - 1)) / d[1]));
      cs = Math.max(34, Math.min(cs, 120));
      grid.style.gridTemplateColumns = 'repeat(' + d[0] + ',' + cs + 'px)'; grid.style.setProperty('--cs', cs + 'px');
    }
    function best() { return ctx.get('best:' + size, 0); }
    function head() {
      if (mode === 'two') top.innerHTML = '<span class="' + (turn === 0 ? 'on' : '') + '">Player 1 <b>' + scores[0] + '</b></span><span class="' + (turn === 1 ? 'on' : '') + '">Player 2 <b>' + scores[1] + '</b></span>';
      else top.innerHTML = '<span>Moves <b>' + moves + '</b></span><span>Time <b>' + secs + 's</b></span><span>Best <b>' + (best() || '–') + '</b></span>';
    }
    function label(i) { var c = cards[i]; return 'Card ' + (i + 1) + ' of ' + cards.length + (c.up || c.done ? ', ' + c.sym + (c.done ? ', matched' : '') : ', face down'); }
    function paint(i) { var b = grid.children[i], c = cards[i]; b.className = 'mm-card' + (c.done ? ' done' : c.up ? ' up' : ''); b.setAttribute('aria-label', label(i)); }
    function newGame() {
      gen++; clearInterval(timer); timer = null;
      Array.prototype.forEach.call(root.querySelectorAll('.bg-end'), function (e) { e.remove(); });
      var d = SIZES[size], syms = deal(setK, d[0] * d[1] / 2);
      cards = syms.map(function (s) { return { sym: s, up: false, done: false }; });
      first = -1; busy = false; moves = 0; matched = 0; turn = 0; scores = [0, 0]; t0 = 0; secs = 0;
      grid.innerHTML = '';
      cards.forEach(function (c, i) {
        var b = mk('button'); b.type = 'button'; b.innerHTML = '<span class="mm-f" aria-hidden="true">' + c.sym + '</span>';
        b.addEventListener('click', function () { flip(i); }); grid.appendChild(b); paint(i);
      });
      head(); layout();
      ctx.say(cards.length + ' cards, ' + cards.length / 2 + ' pairs.');
    }
    function tick() { secs = Math.floor((Date.now() - t0) / 1000); if (mode !== 'two') head(); }
    function flip(i) {
      var c = cards[i]; if (busy || c.up || c.done) return;
      if (!t0 && mode !== 'two') { t0 = Date.now(); timer = setInterval(tick, 1000); }
      c.up = true; ctx.sfx('flip'); paint(i); ctx.say(c.sym);
      if (first < 0) { first = i; return; }
      var a = first, my = gen; first = -1; moves++;
      if (cards[a].sym === c.sym) {
        cards[a].done = c.done = true; cards[a].up = c.up = false; matched++; scores[turn]++; ctx.sfx('chime', 2); paint(a); paint(i); head(); ctx.say('A match.');
        if (matched === cards.length / 2) win();
      } else {
        busy = true; ctx.sfx('bad');
        ctx.sleep(900).then(function () {
          if (my !== gen) return;
          cards[a].up = c.up = false; paint(a); paint(i); busy = false;
          if (mode === 'two') { turn = 1 - turn; ctx.say('Player ' + (turn + 1) + "'s turn."); }
          head();
        });
      }
    }
    function win() {
      clearInterval(timer); timer = null; ctx.sfx('win'); head();
      var text, title = 'All the pairs';
      if (mode === 'two') {
        title = scores[0] === scores[1] ? 'A draw' : 'Player ' + (scores[0] > scores[1] ? 1 : 2) + ' wins';
        text = scores[0] + ' to ' + scores[1] + ' pairs.';
      } else {
        var b = best(); if (!b || moves < b) { ctx.set('best:' + size, moves); title = b ? 'A new best' : title; }
        text = moves + ' moves in ' + secs + ' seconds.';
      }
      ctx.say(title + '. ' + text);
      ctx.endCard({ title: title, text: text, buttons: [{ label: 'Play again', primary: true, fn: newGame }, { label: 'Close', fn: function () { BakeryGames.close(); } }] });
    }
    // arrow keys move between cards
    grid.addEventListener('keydown', function (e) {
      var i = Array.prototype.indexOf.call(grid.children, document.activeElement); if (i < 0) return;
      var n = grid.children.length, t = -1;
      if (e.key === 'ArrowRight') t = Math.min(n - 1, i + 1); else if (e.key === 'ArrowLeft') t = Math.max(0, i - 1);
      else if (e.key === 'ArrowDown') t = Math.min(n - 1, i + cols); else if (e.key === 'ArrowUp') t = Math.max(0, i - cols);
      if (t >= 0) { grid.children[t].focus(); e.preventDefault(); }
    });
    var onResize = function () { layout(); };
    window.addEventListener('resize', onResize);
    var inst = { newGame: newGame, destroy: function () { gen++; clearInterval(timer); window.removeEventListener('resize', onResize); } };
    if (window.__BG_TEST) window.__mm = { deal: deal, cards: function () { return cards; }, flip: flip, SETS: SETS };
    BakeryGames.defs['memory-match'].onResize = onResize;
    newGame();
    return inst;
  }

  BakeryGames.register({
    id: 'memory-match', title: 'Memory Match', tag: 'Memory · untimed', blurb: 'Flip two cards and find every pair. Grids from 4×4 to 8×8, six picture sets, solo or two players.',
    icon: '<svg viewBox="0 0 120 80" width="120" height="80" aria-hidden="true"><g stroke="#06121a" stroke-width="1.5"><rect x="12" y="12" width="24" height="24" rx="5" fill="#12403f"/><rect x="42" y="12" width="24" height="24" rx="5" fill="#e8f7f3"/><rect x="72" y="12" width="24" height="24" rx="5" fill="#12403f"/><rect x="12" y="42" width="24" height="24" rx="5" fill="#e8f7f3"/><rect x="42" y="42" width="24" height="24" rx="5" fill="#12403f"/><rect x="72" y="42" width="24" height="24" rx="5" fill="#e8f7f3"/></g><circle cx="54" cy="24" r="6" fill="#ff8a3d"/><circle cx="24" cy="54" r="6" fill="#ff8a3d"/><circle cx="84" cy="54" r="6" fill="#5aa9d6"/></svg>',
    help: '<p>Turn over two cards. If the pictures match, they stay face up. If not, they flip back, so remember where they were.</p><ul><li><b>Grid size:</b> 4×4 is quick, 8×8 is a real test. Phones turn the grid to fit.</li><li><b>Pictures:</b> Dragons, Animals, Sky, Sports, Wheels, or Mixed.</li><li><b>Two players:</b> pass the device. A match earns another turn.</li><li><b>Keyboard:</b> Tab or arrows to a card, Enter or Space to flip.</li></ul><p>Solo keeps your best move count for each grid size. There is no clock pressure, only a timer for fun.</p>',
    rules: { deal: deal, SIZES: SIZES },
    mount: mount
  });
})();

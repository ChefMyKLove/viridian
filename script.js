(() => {
const $ = s => document.querySelector(s);
const wait = ms => new Promise(r => setTimeout(r, ms));
const [present, body, lid, tag, rig, glow, warp, flash] =
  ['#present', '#body', '#lid', '#tag', '#rig', '#glow', '#warp', '#flash'].map($);

// ---- build the box out of six CSS-3D faces ----
const walls = [];
function box(parent, w, h, d, skipTop, foldable) {
  const defs = {
    front:  [w, h, `translateZ(${d / 2}px)`, 'v'],
    back:   [w, h, `rotateY(180deg) translateZ(${d / 2}px)`, 'v'],
    right:  [d, h, `rotateY(90deg) translateZ(${w / 2}px)`, 'v'],
    left:   [d, h, `rotateY(-90deg) translateZ(${w / 2}px)`, 'v'],
    top:    [w, d, `rotateX(90deg) translateZ(${h / 2}px)`, 'x'],
    bottom: [w, d, `rotateX(-90deg) translateZ(${h / 2}px)`, ''],
  };
  for (const [n, [fw, fh, t, ribbon]] of Object.entries(defs)) {
    if (n === 'top' && skipTop) continue;
    const e = document.createElement('div');
    e.className = `face ${n} ${ribbon}`;
    Object.assign(e.style, { width: fw + 'px', height: fh + 'px', margin: `${-fh / 2}px 0 0 ${-fw / 2}px`, transform: t });
    if (foldable && ribbon === 'v') { e.classList.add('wall'); walls.push({ e, t }); }
    parent.append(e);
  }
}
box(body, 200, 150, 200, true, true);   // open-topped box; walls fold down when opened
box(lid, 220, 40, 220, false, false);

// bow: crossed loops + knot, sitting on the lid (lid top is y = -20 in its own space)
for (const a of [0, 90]) {
  for (const s of [-1, 1]) {
    const l = document.createElement('div');
    l.className = 'loop';
    l.style.transform = `translate3d(0,-52px,0) rotateY(${a}deg) translateX(${s * 20}px) rotateZ(${s * -35}deg)`;
    lid.append(l);
  }
  const k = document.createElement('div');
  k.className = 'knot';
  k.style.transform = `translate3d(0,-24px,0) rotateY(${a}deg)`;
  lid.append(k);
}

// scale the whole scene to the viewport
let S = 1;
const fit = () => { S = Math.min(innerWidth / 480, innerHeight / 640, 1.5); $('#scaler').style.setProperty('--s', S); };
fit(); addEventListener('resize', fit);

// idle: gentle sway + swinging tag
const sway = present.animate(
  [{ transform: 'rotateX(-24deg) rotateY(-28deg)' }, { transform: 'rotateX(-24deg) rotateY(28deg)' }],
  { duration: 5000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
const TAG = 'translate3d(34px,30px,104px)';
const swing = tag.animate(
  [{ transform: `${TAG} rotateZ(-7deg)` }, { transform: `${TAG} rotateZ(7deg)` }],
  { duration: 2200, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });

// ---- sound: synthesized rustle, pings, and the whoosh ----
function sfx() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(), t = ac.currentTime;
    const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f0, f1, t0, t1, peak) => {
      const src = ac.createBufferSource(); src.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = type; f.Q.value = 1.2;
      f.frequency.setValueAtTime(f0, t + t0); f.frequency.exponentialRampToValueAtTime(f1, t + t1);
      const g = ac.createGain();
      g.gain.setValueAtTime(.0001, t + t0);
      g.gain.exponentialRampToValueAtTime(peak, t + (t0 + t1) / 2 + .15);
      g.gain.exponentialRampToValueAtTime(.0001, t + t1 + .6);
      src.connect(f).connect(g).connect(ac.destination); src.start(t + t0); src.stop(t + t1 + .7);
    };
    noise('highpass', 3000, 6000, 0.05, 0.7, .25);   // paper rustle
    noise('bandpass', 250, 5000, 1.2, 2.4, .9);      // whoosh
    [1568, 1976, 2349, 2637].forEach((hz, i) => {    // sparkle pings
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = hz; g.gain.setValueAtTime(.0001, t + .35 + i * .12);
      g.gain.exponentialRampToValueAtTime(.12, t + .37 + i * .12);
      g.gain.exponentialRampToValueAtTime(.0001, t + .9 + i * .12);
      o.connect(g).connect(ac.destination); o.start(t + .35 + i * .12); o.stop(t + 1.1 + i * .12);
    });
  } catch (_) { /* no audio, no problem */ }
}

const reveal = () => { $('#stage').hidden = true; $('#next').hidden = false; document.body.style.overflow = 'auto'; document.documentElement.style.overflow = 'auto'; BakeryGames.renderHub($('#hub')); };

// ---- the unwrap ----
let opened = false;
async function open() {
  if (opened) return;
  opened = true;
  $('#hint').style.opacity = 0;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return reveal();
  sfx();

  const pose = getComputedStyle(present).transform, tagPose = getComputedStyle(tag).transform;
  sway.cancel(); swing.cancel();
  const A = (el, kf, o) => el.animate(kf, { fill: 'forwards', ...o });

  // 1. straighten up
  await A(present, [{ transform: pose }, { transform: 'rotateX(-30deg) rotateY(0deg)' }], { duration: 600, easing: 'ease-out' }).finished;

  // 2. lid flies off, tag drops, walls fold flat, light pours out
  A(lid, [{ transform: 'translateY(-95px)', opacity: 1 }, { transform: 'translateY(-560px) rotateX(-50deg) rotateZ(28deg)', opacity: 0 }], { duration: 1100, easing: 'ease-in' });
  A(tag, [{ transform: tagPose, opacity: 1 }, { transform: 'translate3d(34px,520px,104px) rotateZ(50deg)', opacity: 0 }], { duration: 900, easing: 'ease-in' });
  walls.forEach(({ e, t }) => A(e, [{ transform: t }, { transform: `${t} rotateX(-88deg)` }], { duration: 900, delay: 250, easing: 'ease-out' }));
  A(glow, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 900, delay: 400, easing: 'ease-out' });
  await wait(1300);

  // 3. dive down into the box, whoosh through it
  A(present, [{ transform: 'rotateX(-30deg) rotateY(0deg)' }, { transform: 'rotateX(-88deg) rotateY(0deg)' }], { duration: 1300, easing: 'ease-in-out' });
  A(rig, [{ transform: 'translateZ(0px)' }, { transform: `translateZ(${960 / S}px)` }], { duration: 1300, easing: 'cubic-bezier(.6,0,.9,.4)' });
  A(warp, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(2.2)' }], { duration: 1300, easing: 'ease-in' });
  A(glow, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(4)' }], { duration: 1300, easing: 'ease-in' });
  await wait(1050);

  // 4. flash cut to the next screen
  await A(flash, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 }).finished;
  reveal();
  A(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 900 });
}
present.addEventListener('click', open);
$('#hint').addEventListener('click', open);
})();

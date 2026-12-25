const $ = (s, root = document) => root.querySelector(s);

const toggle = $('#toggle'), menu = $('#menu');
function setMenu(open) {
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.firstChild.data = open ? 'Close' : 'Menu';
}
toggle.onclick = () => setMenu(menu.hidden);
document.addEventListener('click', e => { if (!toggle.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || menu.hidden) return;
  setMenu(false);
  toggle.focus();
});

// Same entrance as the salon page: draw the lines, lift the words. (The client wants it for everyone.)
const observer = new IntersectionObserver(entries => {
  for (const {isIntersecting, target} of entries) {
    if (!isIntersecting) continue;
    target.classList.remove('waiting');
    target.classList.add('seen');
    observer.unobserve(target);
  }
}, {rootMargin:'0px 0px -5%'});
document.querySelectorAll('.draw, .dial, h2, .headline, .copy, .rise, dl>div, .kinds li, .asks>div, .photo img').forEach(el => {
  if (el.matches('.draw')) el.querySelectorAll('path, circle').forEach((path, i) => {
    path.setAttribute('pathLength', 1);
    path.style.setProperty('--delay', i*.16 + 's');
  });
  else if (!el.matches('.dial')) el.classList.add('waiting');
  observer.observe(el);
});

function playState(button, paused) {
  button.setAttribute('aria-label', paused ? '動きを再生' : '動きを停止');
  $('path', button).setAttribute('d', paused ? 'M4 2L13 8L4 14Z' : 'M5 2V14M11 2V14');
}
// Run `step` only while `area` is on screen.
function loop(area, step) {
  let id = 0, last;
  const tick = now => {
    step(Math.min(now - last, 50)/1000, now/1000);
    last = now;
    id = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(id);
    if (!entry.isIntersecting) return;
    last = performance.now();
    id = requestAnimationFrame(tick);
  }).observe(area);
}

// Hair: every column remembers when the comb last passed, lies flat, then curls back.
const hair = $('.hair');
if (hair) {
  const canvas = $('canvas', hair), pen = canvas.getContext('2d'), comb = $('svg', hair), pause = $('.stage-pause');
  const COLS = 90, HOLD = 3.4;
  const curl = new Float32Array(COLS + 1).fill(1), combed = new Float32Array(COLS + 1).fill(-99), soft = new Float32Array(COLS + 1);
  let w, h, teeth, strands = [], x = 0, rest = 0, finger = null, stopped = false, clock = 0;
  const wild = n => { const s = Math.sin(n*127.1)*43758.5453; return s - Math.floor(s); };
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = hair.clientWidth; h = hair.clientHeight;
    canvas.width = w*dpr; canvas.height = h*dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    teeth = comb.getBoundingClientRect().width;
    const count = Math.round(h/9.5);
    strands = Array.from({length:count}, (_, i) => ({
      y: h*.09 + h*.82*(i + .5)/count, amp: 6 + wild(i + 1)*9, k: 6.283/(74 + wild(i + 50)*64),
      p: wild(i + 90)*1.7 + i*.13, q: wild(i + 140)*6.28, wide: 1.1 + wild(i + 200)*1.7,
      tone: ['#242119', '#3a2f25', '#5a4433', '#242119'][i % 4]
    }));
  }
  function pass(from, to) {
    const a = Math.min(from, to)/w*COLS, b = Math.max(from, to)/w*COLS;
    for (let c = Math.max(0, Math.ceil(a - 1)); c <= Math.min(COLS, b); c++) combed[c] = clock;
  }
  function step(dt) {
    if (stopped && finger == null) dt = 0;
    clock += dt;
    const before = x;
    if (finger != null) x += (finger - x)*Math.min(1, dt*16);
    else if (rest > 0) { rest -= dt; if (rest <= 0) x = -teeth; }
    else { x += dt*Math.max(95, w*.24); if (x > w + teeth*.4) rest = 2.6; }
    if (Math.abs(x - before) < w*.6) pass(before + teeth*.3, x + teeth*.3);
    for (let c = 0; c <= COLS; c++) {
      const flat = clock - combed[c] < HOLD;
      curl[c] += ((flat ? .03 : 1) - curl[c])*Math.min(1, dt*(flat ? 11 : 1.1));
    }
    // Blend neighbours so combed hair eases into curls without a step.
    for (let c = 0; c <= COLS; c++) {
      let sum = 0;
      for (let n = -5; n <= 5; n++) sum += curl[Math.min(COLS, Math.max(0, c + n))];
      soft[c] = sum/11;
    }
    pen.clearRect(0, 0, w, h);
    pen.lineCap = 'round';
    for (const s of strands) {
      pen.beginPath();
      for (let px = -6; px <= w + 6; px += 5) {
        const c = Math.min(COLS - .01, Math.max(0, px/w*COLS)), i = c | 0;
        const bend = soft[i] + (soft[i + 1] - soft[i])*(c - i);
        const wave = Math.sin(px*s.k + s.p + clock*.8) + .42*Math.sin(px*s.k*2.3 + s.q - clock*.55);
        const y = s.y + s.amp*bend*wave + 2.4*Math.sin(px/230 + clock*.7 + s.y/60);
        px < 0 ? pen.moveTo(px, y) : pen.lineTo(px, y);
      }
      pen.lineWidth = s.wide;
      pen.strokeStyle = s.tone;
      pen.stroke();
    }
    comb.style.transform = `translate3d(${x}px,${Math.sin(clock*2.1)*3}px,0)`;
  }
  const point = e => e.clientX - hair.getBoundingClientRect().left - teeth/2;
  hair.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    finger = point(e);
    if (rest > 0) x = finger;
    rest = 0;
    hair.setPointerCapture(e.pointerId);
  });
  hair.addEventListener('pointermove', e => { if (finger != null && e.isPrimary) finger = point(e); });
  for (const end of ['pointerup', 'pointercancel']) hair.addEventListener(end, () => finger = null);
  pause.onclick = () => playState(pause, stopped = !stopped);
  new ResizeObserver(size).observe(hair);
  size();
  x = w*.08;
  loop(hair, step);
}

// Hand the visitor a picture of what they made: share sheet on phones, download elsewhere.
async function keep(name, line, dark, paint) {
  const card = document.createElement('canvas'), pen = card.getContext('2d');
  const serif = getComputedStyle(document.documentElement).getPropertyValue('--serif') || 'serif';
  card.width = 1080; card.height = 1350;
  pen.fillStyle = dark ? '#34353c' : '#faf7ef';
  pen.fillRect(0, 0, 1080, 1350);
  paint(pen, serif);
  pen.fillStyle = dark ? '#fbf8ef' : '#242119';
  pen.textAlign = 'center';
  pen.font = `500 52px ${serif}`;
  pen.fillText(line, 540, 1224);
  pen.font = '28px Arial, sans-serif';
  pen.fillText('大和駅 徒歩3分のヘアサロン BOOLE（ブール）', 540, 1284);
  const blob = await new Promise(done => card.toBlob(done, 'image/png'));
  const file = new File([blob], `boole-${name}.png`, {type:'image/png'});
  window.gtag?.('event', 'share', {method:'image', content_type:name});
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files:[file]})) {
    const text = `${line} BOOLE（大和駅のヘアサロン） https://higetuno-crypto.github.io/boole-site/${name}.html?utm_source=share&utm_medium=social`;
    try { return await navigator.share({files:[file], text}); }
    catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = Object.assign(document.createElement('a'), {href:URL.createObjectURL(blob), download:file.name});
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

// Morning groom: one stroke lays bed hair into a finished cut, and the title shows how long it took.
// Everything is measured in head sizes (R = 1). The man looks left.
const groom = $('.groom');
if (groom) {
  const canvas = $('canvas', groom), pen = canvas.getContext('2d'), comb = $('.comb', groom), title = $('.mens-top .giant'), hint = $('.hint span'), pause = $('.stage-pause');
  const picks = [...document.querySelectorAll('.looks button')], save = $('.keep');
  const INK = '#242119', PAPER = '#faf7ef', SUN = '#f5eaca', RED = '#ed512c', NAME = title.textContent;
  const mix = (a, b, t) => a + (b - a)*t, clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const wild = n => { const s = Math.sin(n*91.7)*43758.5453; return s - Math.floor(s); };
  const scalp = (u, out = 1) => { const t = Math.PI*mix(1.13, 1.97, u); return [.05 + .8*out*Math.cos(t), -.1 + .82*out*Math.sin(t)]; };
  const along = u => { const t = Math.PI*mix(1.13, 1.97, u); return Math.atan2(.82*Math.cos(t), -.8*Math.sin(t)); };
  // Each look: direction, length and bend of a lock at u (forehead to back) and v (top to side).
  const LOOKS = [
    (u, v) => [mix(mix(-1.95, -.75, u), mix(-.75, .55, u), v), mix(mix(.46, .27, u), .4, v), mix(.35, .55, v)],
    (u, v) => [mix(along(u) - .42*(1 - u), mix(-.25, .75, u), v), mix(mix(.7, .4, u), mix(.62, .34, u), v), mix(1.25, .35, v)],
    (u, v) => u < .62 ? [mix(mix(-3.5, -2.85, u/.62), mix(-3.95, -3.6, u/.62), v), mix(mix(.34, .66, u/.62), mix(.26, .4, u/.62), v), mix(-1.25, -.75, v)] : [mix(mix(-.35, 1.25, (u - .62)/.38), mix(.9, 1.2, u), v), mix(.46, .32, v), .75]
  ];
  const locks = [];
  for (const [row, v] of [1, .76, .52, .27, 0].entries()) for (let i = 0; i < 25; i++) {
    const n = row*40 + i, u = clamp((i + .5 + (wild(n + 7) - .5)*.8)/25), [x, y] = scalp(u, .97), low = [mix(-.5, .74, u), -.17 - .1*Math.sin(u*3.14)];
    locks.push({u, v, x:mix(x, low[0], v*.92), y:mix(y, low[1], v*.92), wide:.05 + wild(n + 300)*.028, odd:wild(n + 600) - .5, long:.88 + wild(n + 900)*.24,
      bed:Math.sin(u*9 + v*2.3 + 1)*1.25 + (wild(n + 1200) - .5)*.6, messy:1, turn:0, spin:0, look:null, line:[]});
  }
  let w, h, R, cx, cy, clock = 0, look = 0, chosen = false, phase = 'bed', left = 1.3, stroke = 0, day = 0, calm = 0, finger = null, stopped = false, began = 0, took = null, best = Infinity;
  const hand = {x:-1.3, y:-.6, a:0};
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = groom.clientWidth; h = groom.clientHeight;
    canvas.width = w*dpr; canvas.height = h*dpr;
    R = Math.min(w*.36, h*.31); cx = w/2 + R*.06; cy = h - R*1.72;
  }
  const say = html => { if (hint.innerHTML !== html) hint.innerHTML = html; };
  function wake() {
    phase = 'bed'; left = 2.2; stroke = 0; took = null; began = 0;
    title.textContent = NAME;
    say('<em lang="en">Good morning!</em>髪をなでてみてください');
    for (const s of locks) { s.messy = 1; s.spin += s.bed*6; }
  }
  function done() {
    phase = 'done'; left = took ? 6 : 3.2;
    for (const s of locks) s.messy = 0;
    if (took) title.innerHTML = `${took}<small>秒</small>`;
    const record = took && best < Infinity && +took < best;
    if (took) best = Math.min(best, took);
    say(`<em lang="en">All set!</em>${!took ? 'これで、朝のセット完了' : record ? '自己ベスト更新！' : took + '秒で、朝のセット完了'}`);
  }
  function pick(n) {
    look = n;
    picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  }
  // Where the hand is along the scalp (0 forehead, 1 back), or null when it is off the head.
  const column = p => {
    const x = (p.x - .05)/.8, y = (p.y + .1)/.82, far = Math.hypot(x, y);
    if (far < .15 || far > 2) return null;
    const t = Math.atan2(y, x)/Math.PI;
    return ((t < .5 ? t + 2 : t) - 1.13)/.84;
  };
  // A passing hand pushes the hair it touches and settles the whole column under it.
  function brush(from, to, reach) {
    const dx = to.x - from.x, dy = to.y - from.y, long = dx*dx + dy*dy;
    if (long < 1e-6) return;
    const a = column(from), b = column(to);
    if (a != null && b != null && Math.abs(a - b) < .8) for (const s of locks) if (s.u > Math.min(a, b) - .1 && s.u < Math.max(a, b) + .1) s.messy = 0;
    for (const s of locks) {
      const [mx, my] = s.line[3] || [s.x, s.y], q = clamp(((mx - from.x)*dx + (my - from.y)*dy)/long);
      const near = 1 - Math.hypot(mx - from.x - q*dx, my - from.y - q*dy)/reach;
      if (near <= 0) continue;
      const a = s.now + s.turn;
      s.spin = clamp(s.spin + (Math.cos(a)*dy - Math.sin(a)*dx)*near*34, -16, 16);
    }
    if (phase === 'bed' && locks.filter(s => s.messy).length < locks.length*.14) {
      if (finger && began) { const t = Math.max(.1, clock - began); took = t < 10 ? t.toFixed(1) : String(Math.min(99, Math.round(t))); }
      done();
    }
  }
  function lock(s) {
    let x = s.x, y = s.y, a = s.now + s.turn + s.odd*.16 + Math.sin(clock*1.3 + s.u*5)*.018;
    const N = 7, seg = s.size/N, one = [], two = [];
    s.line = [];
    for (let k = 0; k <= N; k++) {
      const t = k/N, half = s.wide*Math.pow(Math.sin(Math.PI*(.2 + .8*t)), .8), nx = -Math.sin(a)*half, ny = Math.cos(a)*half;
      s.line.push([x, y]); one.push([x + nx, y + ny]); two.unshift([x - nx, y - ny]);
      a += s.curl/N; x += Math.cos(a)*seg; y += Math.sin(a)*seg;
    }
    const edge = [...one, ...two.slice(1)], path = s.path = new Path2D();
    path.moveTo(...edge[0]);
    for (let i = 1; i < edge.length - 1; i++) path.quadraticCurveTo(...edge[i], (edge[i][0] + edge[i + 1][0])/2, (edge[i][1] + edge[i + 1][1])/2);
    path.lineTo(...edge.at(-1));
  }
  const FACE = new Path2D('M-.69 -.42C-.76 -.3 -.785 -.17 -.785 -.04C-.785 .04 -.75 .08 -.76 .14C-.79 .25 -.9 .37 -.93 .45C-.94 .5 -.87 .52 -.81 .53C-.8 .56 -.83 .59 -.845 .63C-.85 .67 -.81 .685 -.79 .69C-.82 .71 -.83 .74 -.82 .77C-.81 .81 -.76 .81 -.76 .85C-.76 .89 -.8 .93 -.79 1C-.78 1.09 -.68 1.13 -.58 1.12C-.42 1.1 -.3 1.04 -.2 .98L-.2 1.62H.6V.75C.76 .5 .86 .2 .85 -.1C.8 -.7 .3 -.9 0 -.9S-.6 -.7 -.69 -.42Z');
  const LINE = new Path2D('M-.69 -.42C-.76 -.3 -.785 -.17 -.785 -.04C-.785 .04 -.75 .08 -.76 .14C-.79 .25 -.9 .37 -.93 .45C-.94 .5 -.87 .52 -.81 .53C-.8 .56 -.83 .59 -.845 .63C-.85 .67 -.81 .685 -.79 .69C-.82 .71 -.83 .74 -.82 .77C-.81 .81 -.76 .81 -.76 .85C-.76 .89 -.8 .93 -.79 1C-.78 1.09 -.68 1.13 -.58 1.12C-.36 1.1 -.06 .98 .1 .7M-.24 1.01C-.2 1.14 -.2 1.24 -.23 1.36M.85 -.05C.86 .25 .76 .5 .62 .72C.57 .86 .57 1 .6 1.18');
  const EAR = new Path2D('M.1 .22C.08 .06 .3 .02 .33 .18C.35 .32 .25 .36 .24 .45C.23 .56 .12 .56 .11 .44M.17 .2C.2 .13 .28 .17 .25 .25C.23 .3 .19 .3 .19 .36');
  const FADE = new Path2D('M-.56 -.2C-.5 -.06 -.38 -.02 -.3 .06C-.24 .14 -.25 .34 -.22 .46L-.04 .44C-.05 .3 0 .14 .1 .06C.2 0 .36 .02 .4 .16C.42 .3 .36 .44 .36 .56C.4 .7 .52 .78 .6 .75C.76 .5 .86 .2 .85 -.1L.8 -.4Z');
  const CAP = new Path2D('M-.67 -.42C-.6 -.72 -.3 -.91 .05 -.91S.82 -.6 .85 -.1C.6 -.02 .3 -.1 .05 -.1S-.4 -.1 -.56 -.18C-.6 -.26 -.63 -.34 -.67 -.42Z');
  const SHIRT = new Path2D('M-1.7 2.4C-1.66 1.9 -1.5 1.66 -1.1 1.55C-.8 1.47 -.5 1.44 -.33 1.3L.62 1.1C.8 1.36 1 1.44 1.24 1.52C1.6 1.64 1.72 1.9 1.76 2.4Z');
  const COLLAR = new Path2D('M-.3 1.3C-.1 1.42 .3 1.36 .62 1.08C.7 1.16 .76 1.26 .78 1.38C.5 1.6 .16 1.7 -.12 1.72L-.3 1.3ZM-.3 1.3L-.42 1.64L-.12 1.72M-.28 1.7C-.3 1.9 -.3 2.1 -.28 2.4');
  function render(pen, scale, x, y) {
    pen.setTransform(scale, 0, 0, scale, x, y);
    pen.lineCap = pen.lineJoin = 'round';
    pen.fillStyle = SUN;
    pen.beginPath(); pen.arc(.02, mix(1.7, .1, day), 1.25, 0, 7); pen.fill();
    if (calm > .02) {
      pen.strokeStyle = RED; pen.lineWidth = .024;
      pen.beginPath();
      for (let i = 0; i < 13; i++) {
        const a = -Math.PI*mix(.14, .86, i/12), reach = 1.33 + .13*calm*(1 + .25*Math.sin(clock*4 + i*2));
        pen.moveTo(.02 + Math.cos(a)*1.33, .1 + Math.sin(a)*1.33); pen.lineTo(.02 + Math.cos(a)*reach, .1 + Math.sin(a)*reach);
      }
      pen.stroke();
    }
    // A pale rim keeps the hair clear of the title behind it.
    pen.strokeStyle = PAPER; pen.lineWidth = .055;
    for (const s of locks) { lock(s); pen.stroke(s.path); }
    pen.strokeStyle = INK; pen.lineWidth = .026;
    pen.fillStyle = PAPER; pen.fill(FACE);
    const shade = pen.createLinearGradient(0, -.14, 0, .5);
    shade.addColorStop(0, INK); shade.addColorStop(.35, '#242119b0'); shade.addColorStop(1, '#24211900');
    pen.fillStyle = shade; pen.fill(FADE);
    pen.stroke(LINE);
    pen.fillStyle = PAPER; pen.fill(EAR); pen.stroke(EAR);
    pen.fillStyle = '#fffefa'; pen.fill(SHIRT); pen.stroke(SHIRT); pen.fill(COLLAR); pen.stroke(COLLAR);
    // Eye, brow and mouth: half asleep before, awake after.
    const open = clock % 4.6 < .12 ? 0 : mix(.35, 1, calm);
    pen.beginPath(); pen.moveTo(-.7, .17); pen.quadraticCurveTo(-.62, .17 - .1*open, -.49, .17); pen.stroke();
    pen.beginPath(); pen.ellipse(-.635, .175, .028, .055*open, 0, 0, 7); pen.fillStyle = INK; pen.fill();
    pen.lineWidth = .05;
    pen.beginPath(); pen.moveTo(-.735, .015 - calm*.02); pen.quadraticCurveTo(-.62, -.05 - calm*.03, -.42, .01); pen.stroke();
    pen.lineWidth = .026;
    pen.beginPath(); pen.moveTo(-.79, .69); pen.quadraticCurveTo(-.7, .7, -.64, .69 - calm*.05); pen.stroke();
    pen.globalAlpha = calm*.28; pen.fillStyle = RED; pen.beginPath(); pen.arc(-.42, .5, .085, 0, 7); pen.fill(); pen.globalAlpha = 1;
    pen.fillStyle = INK; pen.fill(CAP);
    for (const s of locks) pen.fill(s.path);
    // Thin gleams along every other lock show which way the hair flows.
    pen.strokeStyle = PAPER; pen.lineWidth = .0105;
    pen.beginPath();
    for (let n = 0; n < locks.length; n += 2) if (locks[n].u < .84) locks[n].line.slice(1, 7).forEach((p, i) => i ? pen.lineTo(...p) : pen.moveTo(...p));
    pen.stroke();
  }
  function step(dt) {
    if (stopped && !finger) dt = 0;
    clock += dt;
    const from = {...hand}, back = look === 2;
    let goal = {x:-1.12, y:-.5 + Math.sin(clock*2)*.05}, speed = 5;
    if (finger) { goal = finger; speed = 30; }
    else if (phase === 'bed' && (left -= dt) <= 0) {
      stroke = Math.min(1, stroke + dt/1.15);
      const e = stroke*stroke*(3 - 2*stroke), [x, y] = scalp(back ? mix(.75, -.12, e) : mix(-.1, 1.02, e), .98);
      goal = {x, y}; speed = 22;
    } else if (phase === 'done' && (left -= dt) <= 0) {
      if (!chosen) pick((look + 1) % LOOKS.length);
      wake();
    }
    hand.x += (goal.x - hand.x)*Math.min(1, dt*speed);
    hand.y += (goal.y - hand.y)*Math.min(1, dt*speed);
    if (!finger && phase === 'bed' && stroke > 0) {
      brush(from, hand, .72);
      if (stroke === 1 && phase === 'bed') done();
    }
    for (const s of locks) {
      const [a, l, c] = LOOKS[look](s.u, s.v), ease = s.now == null ? 1 : Math.min(1, dt*7);
      s.now = mix(s.now ?? a, a, ease); s.size = mix(s.size ?? l, l*s.long, ease); s.curl = mix(s.curl ?? c, c, ease);
      s.spin += ((s.messy*s.bed - s.turn)*120 - s.spin*11)*dt;
      s.turn += s.spin*dt;
    }
    const tidy = phase === 'done' ? 1 : 0;
    calm += (tidy - calm)*Math.min(1, dt*5);
    day += ((tidy ? 1 : .3) - day)*Math.min(1, dt*2.6);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const dpr = canvas.width/w;
    render(pen, R*dpr, cx*dpr, cy*dpr);
    const wide = comb.clientWidth, tilt = Math.atan2(hand.y + .1, hand.x - .05) + Math.PI/2;
    comb.style.transform = `translate3d(${cx + hand.x*R - wide/2}px,${cy + hand.y*R - wide*.25}px,0) rotate(${tilt}rad)`;
  }
  const point = e => { const r = groom.getBoundingClientRect(); return {x:(e.clientX - r.left - cx)/R, y:(e.clientY - r.top - cy)/R}; };
  groom.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    if (phase === 'bed') {
      if (stroke > 0) for (const s of locks) s.messy = 1; // the visitor takes over a stroke in progress
      stroke = 0;
      if (!locks.some(s => !s.messy)) began = clock;
    }
    finger = point(e);
    Object.assign(hand, finger);
    groom.setPointerCapture(e.pointerId);
  });
  groom.addEventListener('pointermove', e => {
    if (!finger || !e.isPrimary) return;
    const next = point(e);
    brush(finger, next, .46);
    finger = next;
    if (phase === 'done') left = Math.max(left, 3);
  });
  for (const end of ['pointerup', 'pointercancel']) groom.addEventListener(end, () => { finger = null; if (phase === 'bed') left = 3; });
  picks.forEach((button, n) => button.onclick = () => { chosen = true; pick(n); if (phase === 'done') left = 5; });
  pause.onclick = () => playState(pause, stopped = !stopped);
  save.onclick = () => keep('mens', took ? `朝のセット、${took}秒。` : '朝、ひとなで。', false, (to, serif) => {
    to.fillStyle = INK; to.textAlign = 'center';
    to.font = `330px ${serif}`;
    to.letterSpacing = '-22px';
    to.fillText('BOOLE', 530, 330);
    to.letterSpacing = '0px';
    to.save(); to.beginPath(); to.rect(0, 0, 1080, 1140); to.clip();
    render(to, 288, 556, 645);
    to.restore();
  });
  new ResizeObserver(size).observe(groom);
  size();
  loop(groom, step);
}

const rails = $('.rails');
if (rails) {
  const pause = $('.stage-pause');
  pause.onclick = () => playState(pause, rails.classList.toggle('still'));
}

// Photos drift on their own, follow the finger, then drift again.
const film = $('.film');
if (film) {
  const row = $('.gallery', film), pause = $('.filmbar .pause'), copy = row.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  film.append(copy);
  let stopped = false, coastUntil = 0, distance = 0;
  loop(film, (dt, now) => {
    if (stopped || now < coastUntil) return;
    distance += dt*32;
    film.scrollLeft = (film.scrollLeft + Math.floor(distance)) % row.offsetWidth;
    distance %= 1;
  });
  film.addEventListener('touchstart', () => coastUntil = Infinity, {passive:true});
  for (const end of ['touchend', 'touchcancel', 'wheel'])
    film.addEventListener(end, () => coastUntil = performance.now()/1000 + 2.4, {passive:true});
  pause.onclick = () => playState(pause, stopped = !stopped);
}

// Blackboard: touch scrolls the page until the visitor chooses to draw.
const board = $('.board');
if (board) {
  const canvas = $('canvas', board), pen = canvas.getContext('2d'), start = $('.start', board);
  let color = '#fbf8ef', last = null, width = 0;
  function size() {
    if (board.clientWidth === width) return;
    width = board.clientWidth;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width*dpr; canvas.height = board.clientHeight*dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    board.classList.remove('used');
  }
  // Chalk: many small specks around the line instead of a clean stroke.
  function chalk(from, to) {
    const steps = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)/1.6);
    pen.fillStyle = color;
    for (let i = 0; i <= steps; i++) {
      const x = from.x + (to.x - from.x)*i/steps, y = from.y + (to.y - from.y)*i/steps;
      for (let n = 0; n < 7; n++) {
        const a = Math.random()*6.283, r = Math.sqrt(Math.random())*3.6, dot = .5 + Math.random()*1.1;
        pen.globalAlpha = .25 + Math.random()*.5;
        pen.fillRect(x + Math.cos(a)*r, y + Math.sin(a)*r, dot, dot);
      }
    }
  }
  function setOn(on) {
    board.classList.toggle('on', on);
    start.textContent = on ? 'おわる' : 'らくがきする';
    start.setAttribute('aria-pressed', String(on));
  }
  const point = e => { const r = canvas.getBoundingClientRect(); return {x:e.clientX - r.left, y:e.clientY - r.top}; };
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || (e.pointerType === 'touch' && !board.classList.contains('on'))) return;
    setOn(true);
    board.classList.add('used');
    last = point(e);
    chalk(last, last);
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!last || !e.isPrimary) return;
    const next = point(e);
    chalk(last, next);
    last = next;
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => last = null);
  start.onclick = () => setOn(!board.classList.contains('on'));
  board.querySelectorAll('[data-color]').forEach(button => button.onclick = () => {
    color = button.dataset.color;
    board.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    setOn(true);
  });
  $('.wipe', board).onclick = () => {
    pen.clearRect(0, 0, width, board.clientHeight);
    board.classList.remove('used');
  };
  $('.keep', board).onclick = () => keep('kids', '黒板に、らくがき。', true, to => {
    const photo = $('img', board), box = photo.getBoundingClientRect(), high = board.clientHeight - 60, zoom = Math.min(1080/width, 1130/high);
    to.save(); to.beginPath(); to.rect(0, 0, 1080, high*zoom); to.clip();
    to.translate(540 - width*zoom/2, 0); to.scale(zoom, zoom);
    to.drawImage(photo, 0, 0, width, width*photo.naturalHeight/photo.naturalWidth);
    const fade = to.createLinearGradient(0, box.height*.72, 0, box.height);
    fade.addColorStop(0, '#34353c00'); fade.addColorStop(1, '#34353c');
    to.fillStyle = fade; to.fillRect(0, box.height*.72, width, high);
    to.drawImage(canvas, 0, 0, width, board.clientHeight);
    to.restore();
  });
  new ResizeObserver(size).observe(board);
  size();
}

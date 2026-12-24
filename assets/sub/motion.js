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
  new ResizeObserver(size).observe(board);
  size();
}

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

// Haircut: scissors tidy the wild hair, the next morning brings bed hair, and one pass of the dryer fixes it.
// The visitor can take over the scissors or the dryer at any point.
// Everything is measured in head sizes (R = 1), centred on the face.
const cut = $('.cut');
if (cut) {
  const canvas = $('canvas', cut), pen = canvas.getContext('2d'), shear = $('.shear', cut), dryer = $('.dryer', cut), hint = $('.hint span'), pause = $('.stage-pause');
  const STEPS = 9, INK = '#242119', SKIN = '#faf7ef', RED = '#ed512c';
  const PATH = [[-1.12,.3],[-1.08,-.35],[-.92,-.86],[-.42,-1.24],[.25,-1.36],[.8,-1.08],[1.06,-.4],[1.1,.3]];
  const wild = n => { const s = Math.sin(n*91.7)*43758.5453; return s - Math.floor(s); };
  const hairs = Array.from({length:330}, (_, i) => {
    const a = Math.PI*(.98 + 1.04*wild(i + 1)), t = wild(i + 400), max = .62 + wild(i + 800)*.62;
    return {x:Math.cos(a)*(.68 + .17*t), y:-.12 + Math.sin(a)*(.44 + .46*t), t, max, len:max,
      a:a + (wild(i + 1200) - .5)*.8 + .22, droop:1.1 + wild(i + 1600)*1.3, p:wild(i + 2000)*6.28, mess:0, bed:0,
      tone:['#242119', '#3a2f25', '#5a4433', '#242119'][i % 4], points:[]};
  }).sort((a, b) => b.t - a.t);
  let w, h, R, cx, cy, clock = 0, phase = 'wait', left = 1, along = 0, leg = 0, bits = [], finger = null, stopped = false, calm = 0;
  const blade = {x:1.3, y:.4};
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = cut.clientWidth; h = cut.clientHeight;
    canvas.width = w*dpr; canvas.height = h*dpr;
    R = Math.min(w*.25, h*.235); cx = w/2; cy = h*.6;
  }
  function bend(s) {
    let x = s.x, y = s.y, a = s.a + s.mess;
    const seg = s.len*(1 + Math.abs(s.mess)*.35)/STEPS;
    s.points = [[x, y]];
    for (let k = 1; k <= STEPS; k++) {
      a += Math.sin(Math.PI/2 - a)*seg*s.droop + Math.sin(clock*1.6 + s.p + k*.7)*.035;
      x += Math.cos(a)*seg; y += Math.sin(a)*seg;
      s.points.push([x, y]);
    }
  }
  function snip(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, long = dx*dx + dy*dy || 1e-6;
    for (const s of hairs) for (let k = 1; k <= STEPS; k++) {
      const [x, y] = s.points[k], q = Math.max(0, Math.min(1, ((x - from.x)*dx + (y - from.y)*dy)/long));
      if (Math.hypot(x - from.x - q*dx, y - from.y - q*dy) > .1 || s.len < .14) continue;
      if (bits.length < 160) bits.push({points:s.points.slice(k - 1).map(([a, b]) => [a - x, b - y]), x, y, vx:(Math.random() - .5)*.7, vy:-.3*Math.random(), r:0, spin:(Math.random() - .5)*4, tone:s.tone});
      s.len = Math.max(.12, s.len*(k - .5)/STEPS);
      bend(s);
      break;
    }
  }
  const AFTER = {wait:['cut'], cut:['rest', 1.5], rest:['wake', 1.7], wake:['dry'], dry:['done', 3.5], done:['grow', 4.5], grow:['cut']};
  function enter(next, time = 0) {
    phase = next; left = time; along = leg = 0;
    const morning = next === 'wake' || next === 'dry' || next === 'done';
    cut.classList.toggle('morning', morning);
    hint.innerHTML = morning ? '<em lang="en">Good morning!</em>なでると、寝ぐせが直ります' : '<em lang="en">Cut it!</em>はさみを動かせます';
    if (next === 'wake') for (const s of hairs) s.bed = Math.sin(s.x*6 + s.y*4 + 1)*1.45 + (s.p/6.28 - .5)*.7;
    if (next === 'done') for (const s of hairs) s.bed = 0;
  }
  // Warm air: strands near the dryer fall back into the shape they were cut in.
  function blow(from, to) {
    const x = (from.x + to.x)/2, y = (from.y + to.y)/2;
    for (const s of hairs) if (Math.hypot(s.x*1.15 - x, s.y*1.15 - y) < .5) s.bed = 0;
  }
  const use = (from, to) => cut.classList.contains('morning') ? blow(from, to) : snip(from, to);
  function tour(dt) {
    along += dt*1.15;
    for (;;) {
      const [ax, ay] = PATH[leg], [bx, by] = PATH[leg + 1], d = Math.hypot(bx - ax, by - ay);
      if (along < d) return {x:ax + (bx - ax)*along/d, y:ay + (by - ay)*along/d};
      along -= d;
      if (++leg < PATH.length - 1) continue;
      enter(...AFTER[phase]);
      return {x:bx, y:by};
    }
  }
  const trace = (points, close) => {
    pen.beginPath();
    points.forEach(([x, y], i) => i ? pen.lineTo(x, y) : pen.moveTo(x, y));
    if (close) pen.closePath();
    pen.stroke();
  };
  const shape = (path, fill, stroke = INK) => {
    if (fill) { pen.fillStyle = fill; pen.fill(path); }
    if (stroke) { pen.strokeStyle = stroke; pen.stroke(path); }
  };
  const CAPE = new Path2D('M-.3 .98C-.42 1.1 -.9 1.14 -1.22 1.42C-1.4 1.6 -1.46 1.9 -1.5 2.6H1.5C1.46 1.9 1.4 1.6 1.22 1.42C.9 1.14 .42 1.1 .3 .98Q0 1.22 -.3 .98Z');
  const NECK = new Path2D('M-.32 .7V1.02Q0 1.24 .32 1.02V.7Z');
  const FACE = new Path2D('M-.8 -.2C-.82 .3 -.72 .62 -.42 .86C-.2 1.03 .2 1.03 .42 .86C.72 .62 .82 .3 .8 -.2C.76 -.9 -.76 -.9 -.8 -.2Z');
  const EARS = new Path2D('M-.79 .02C-.98 -.1 -1.02 .32 -.76 .34M.79 .02C.98 -.1 1.02 .32 .76 .34');
  const CAP = new Path2D('M-.85 -.02C-.92 -.75 -.5 -1.03 0 -1.03S.92 -.75 .85 -.02C.8 -.1 .74 -.2 .7 -.3C.5 -.5 .3 -.55 0 -.53S-.5 -.5 -.7 -.3C-.74 -.2 -.8 -.1 -.85 -.02Z');
  function portrait() {
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = .032;
    shape(CAPE, '#f5eaca'); shape(NECK, SKIN); shape(EARS, SKIN); shape(FACE, SKIN);
    const look = Math.hypot(blade.x, blade.y - .1) || 1, ex = blade.x/look*.045, ey = (blade.y - .1)/look*.045;
    const blink = clock % 4.3 < .13 || (phase === 'wake' && left > .6);
    for (const side of [-1, 1]) {
      pen.strokeStyle = INK;
      if (blink) trace([[side*.3 - .07, .16], [side*.3 + .07, .16]]);
      else { pen.beginPath(); pen.arc(side*.3 + ex, .14 + ey, .052, 0, 7); pen.fillStyle = INK; pen.fill(); }
      pen.lineWidth = .06;
      trace([[side*.44, -.05 - calm*.03], [side*.3, -.1 - calm*.05], [side*.17, -.06 - calm*.04 + (1 - calm)*.03]]);
      pen.lineWidth = .032;
      pen.beginPath(); pen.arc(side*.5, .42, .1, 0, 7); pen.globalAlpha = calm*.5; pen.fillStyle = RED; pen.fill(); pen.globalAlpha = 1;
    }
    trace([[.02, .2], [.08, .4], [-.02, .42]]);
    pen.beginPath(); pen.moveTo(-.19, .62); pen.quadraticCurveTo(0, .58 + calm*.24, .19, .62 - calm*.02); pen.stroke();
    shape(CAP, INK, null);
    for (const s of hairs) { pen.strokeStyle = s.tone; pen.lineWidth = .026; trace(s.points); }
  }
  function render() {
    const dpr = canvas.width/w;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(R*dpr, 0, 0, R*dpr, cx*dpr, cy*dpr);
    portrait();
    for (const b of bits) {
      pen.save(); pen.translate(b.x, b.y); pen.rotate(b.r);
      pen.strokeStyle = b.tone; pen.lineWidth = .026; trace(b.points);
      pen.restore();
    }
  }
  function step(dt) {
    if (stopped && finger == null) dt = 0;
    clock += dt;
    const from = {...blade};
    const morning = cut.classList.contains('morning');
    let goal = morning ? {x:.95, y:.8 + Math.sin(clock*2)*.04} : {x:Math.min(1.42, w/2/R - .35), y:.2 + Math.sin(clock*2)*.04}, speed = 5;
    if (finger) { goal = finger; speed = 24; }
    else if (phase === 'cut' || phase === 'dry') { goal = tour(dt*(phase === 'dry' ? 1.35 : 1)); speed = 14; }
    else if ((left -= dt) <= 0) enter(...AFTER[phase]);
    blade.x += (goal.x - blade.x)*Math.min(1, dt*speed);
    blade.y += (goal.y - blade.y)*Math.min(1, dt*speed);
    let total = 0, mess = 0;
    for (const s of hairs) {
      if (phase === 'grow') s.len = Math.min(s.max, s.len + dt*.27*s.max/.8);
      s.mess += (s.bed - s.mess)*Math.min(1, dt*7);
      mess += Math.abs(s.mess);
      total += s.len/s.max;
      bend(s);
    }
    calm += ((total/hairs.length < .62 && mess/hairs.length < .25 ? 1 : 0) - calm)*Math.min(1, dt*3);
    if (finger || phase === 'cut' || phase === 'dry') use(from, blade);
    for (const b of bits) { b.vy += dt*3.2; b.x += b.vx*dt; b.y += b.vy*dt; b.r += b.spin*dt; }
    bits = bits.filter(b => b.y < 2.4);
    render();
    const size = shear.clientWidth, right = blade.x > 0;
    shear.style.transform = `translate3d(${cx + blade.x*R - size*.8}px,${cy + blade.y*R - size*.38}px,0)`;
    dryer.style.transform = `translate3d(${cx + blade.x*R*1.25 - size*(right ? .1 : 1)}px,${cy + blade.y*R - size*.45}px,0) scaleX(${right ? -1 : 1})`;
  }
  const point = e => { const r = cut.getBoundingClientRect(); return {x:(e.clientX - r.left - cx)/R, y:(e.clientY - r.top - cy)/R}; };
  cut.addEventListener('pointerdown', e => { if (!e.isPrimary) return;
    if (phase === 'rest') enter('grow'); // still holding the scissors
    finger = point(e);
    cut.setPointerCapture(e.pointerId);
  });
  cut.addEventListener('pointermove', e => {
    if (!finger || !e.isPrimary) return;
    const next = point(e);
    use(finger, next); // cover the whole stroke, even when the finger outruns the scissors
    finger = next;
  });
  for (const end of ['pointerup', 'pointercancel']) cut.addEventListener(end, () => {
    if (!finger) return;
    finger = null;
    cut.classList.contains('morning') ? enter('done', 6) : enter('rest', 4);
  });
  pause.onclick = () => playState(pause, stopped = !stopped);
  $('.keep').onclick = () => keep('mens', 'わたしが切りました。', false, (to, serif) => {
    to.fillStyle = INK; to.textAlign = 'center';
    to.font = `330px ${serif}`;
    to.letterSpacing = '-22px';
    to.fillText('BOOLE', 530, 330);
    to.letterSpacing = '0px';
    const zoom = 1080/Math.min(w, R*4.3)*w/canvas.width, high = canvas.height*zoom;
    to.save(); to.beginPath(); to.rect(0, 0, 1080, 1140); to.clip();
    to.drawImage(canvas, 540 - canvas.width*zoom/2, 1140 - high, canvas.width*zoom, high);
    to.restore();
  });
  new ResizeObserver(size).observe(cut);
  size();
  loop(cut, step);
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

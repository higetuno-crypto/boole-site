const $ = s => document.querySelector(s);
const toggle = $('#toggle'), menu = $('#menu');
function setMenu(open) {
  menu.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.firstChild.data = open ? 'Close' : 'Menu';
}
toggle.onclick = () => setMenu(menu.hidden);
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    toggle.focus();
  }
});
matchMedia('(min-width:760px)').onchange = () => setMenu(false);

// Draw strokes in order as the actual illustration enters the viewport.
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.remove('waiting');
    entry.target.classList.add('seen');
    observer.unobserve(entry.target);
  }
}, {rootMargin:'0px 0px -5%'});
document.querySelectorAll('.draw, h2, .headline, .listening, .intro>p, dl>div, .route, article>p, .profile img, .profile>div, .entrance img').forEach(el => {
  el.querySelectorAll(':scope.draw path, :scope.draw circle').forEach((path,i) => {
    path.setAttribute('pathLength', 1);
    path.style.setProperty('--delay', (el.matches('.autograph') ? .3 + i*.27 : i*.19) + 's');
  });
  if (!el.matches('.draw')) el.classList.add('waiting');
  observer.observe(el);
});

function playState(button, paused) {
  button.toggleAttribute('data-paused', paused);
  button.setAttribute('aria-label', paused ? '自動再生を開始' : '自動再生を停止');
  button.querySelector('path').setAttribute('d', paused ? 'M4 2L13 8L4 14Z' : 'M5 2V14M11 2V14');
}

function swipe(area, move) {
  let x, y;
  area.addEventListener('touchstart', e => {
    x = e.touches.length === 1 ? e.touches[0].clientX : null;
    y = e.touches[0].clientY;
  }, {passive:true});
  area.addEventListener('touchend', e => {
    if (x == null) return;
    const dx = x - e.changedTouches[0].clientX;
    const dy = y - e.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.max(32, Math.abs(dy)*1.3)) move(Math.sign(dx));
    x = null;
  });
}

const strip = $('.strip'), slides = [...strip.children], pause = $('.controls .pause'), reel = $('.reel');
let stopped = false, timer, transition, visible = false;
// strip.children[2] is the photo in the middle; shift is how far it sits from the center, in px.
let shift = 0, finger = null, coasting = 0;
const middle = frame => frame.offsetLeft + frame.offsetWidth/2;
const at = (frame, x = 0) => 'translate3d(' + (x - middle(frame)) + 'px,0,0)';
function schedule() {
  clearTimeout(timer);
  if (visible && !stopped && !document.hidden && !finger && !coasting) timer = setTimeout(() => advance(1), 4900);
}
function align() {
  const current = strip.children[2];
  strip.style.transform = at(current, shift);
  const index = (slides.indexOf(current) + slides.length - 2) % slides.length + 1;
  $('.count').textContent = String(index).padStart(2,'0');
  $('.meter').style.setProperty('--fraction', index/slides.length);
}
function activate(frame) {
  slides.forEach(slide => slide.classList.toggle('active', slide === frame));
}
// Complete a running slide at once.
function land() {
  const running = transition;
  if (!running) return;
  transition = null;
  running.motion.cancel();
  if (running.direction > 0) strip.append(strip.firstElementChild);
  activate(strip.children[2]);
  align();
}
function advance(direction) {
  land();
  cancelAnimationFrame(coasting);
  coasting = 0;
  const current = strip.children[2];
  if (direction < 0) strip.prepend(strip.lastElementChild);
  const next = strip.children[direction > 0 ? 3 : 2];
  next.classList.add('active');
  const motion = strip.animate([{transform:at(current, shift)}, {transform:at(next)}], {
    duration:1250, easing:'cubic-bezier(.65,0,.23,1)', fill:'forwards'
  });
  shift = 0;
  const running = transition = {motion, direction};
  motion.finished.then(() => { if (transition === running) land(); }, () => {});
  schedule();
}

// Keep the photos under the finger, then coast to the one the flick is heading for.
function drag(dx) {
  shift += dx;
  let gap;
  while (shift < -(gap = middle(strip.children[3]) - middle(strip.children[2]))/2) {
    strip.append(strip.firstElementChild);
    shift += gap;
  }
  while (shift > (gap = middle(strip.children[2]) - middle(strip.children[1]))/2) {
    strip.prepend(strip.lastElementChild);
    shift -= gap;
  }
  align();
}
function grab() {
  cancelAnimationFrame(coasting);
  coasting = 0;
  if (!transition) return;
  const {motion} = transition;
  const x = new DOMMatrix(getComputedStyle(strip).transform).m41;
  transition = null;
  motion.cancel();
  shift = x + middle(strip.children[2]);
  drag(0);
}
function coast(speed) {
  const home = middle(strip.children[2]), reach = shift + speed*280;
  let rest = [...strip.children].map(frame => home - middle(frame))
    .reduce((a, b) => Math.abs(b - reach) < Math.abs(a - reach) ? b : a) - shift;
  let last = performance.now();
  function step(now) {
    const move = rest * (1 - Math.exp(-Math.max(0, now - last)/280));
    last = now;
    rest -= move;
    if (Math.abs(rest) > .5) {
      drag(move);
      coasting = requestAnimationFrame(step);
      return;
    }
    coasting = 0;
    drag(move + rest);
    shift = 0;
    align();
    // A photo moved by hand keeps its size; the slow zoom belongs to the automatic slides.
    const current = strip.children[2];
    slides.forEach(slide => slide !== current && slide.classList.remove('active'));
    schedule();
  }
  coasting = requestAnimationFrame(step);
}
reel.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.pointerType === 'mouse') return;
  finger = {id:e.pointerId, x:e.clientX, y:e.clientY, caught:!!coasting, trail:[]};
  if (coasting) grab();
  clearTimeout(timer);
});
reel.addEventListener('pointermove', e => {
  if (finger?.id !== e.pointerId) return;
  if (!finger.moving) {
    if (Math.abs(e.clientX - finger.x) < 6) return;
    finger.moving = true;
    finger.x = e.clientX;
    reel.setPointerCapture(e.pointerId);
    grab();
  }
  drag(e.clientX - finger.x);
  finger.x = e.clientX;
  finger.trail.push([e.timeStamp, e.clientX]);
});
function release(e) {
  if (finger?.id !== e.pointerId) return;
  const {moving, caught, trail} = finger;
  finger = null;
  if (!moving && !caught) return schedule();
  const recent = trail.filter(([time]) => e.timeStamp - time < 100);
  const [time, x] = recent[0] || [];
  const span = e.timeStamp - time;
  coast(recent.length > 1 && span > 0 ? (recent.at(-1)[1] - x)/span : 0);
}
reel.addEventListener('pointerup', release);
reel.addEventListener('pointercancel', release);
$('.prev').onclick = () => advance(-1);
$('.next').onclick = () => advance(1);
pause.onclick = () => {
  stopped = !stopped;
  playState(pause, stopped);
  schedule();
};
new ResizeObserver(() => { land(); align(); }).observe(reel);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe(reel);
document.addEventListener('visibilitychange', schedule);
activate(strip.children[2]);
align();
playState(pause, stopped);

const viewer = $('dialog'), preview = viewer.querySelector('img');
const film = $('.film'), gallery = $('.gallery'), filmPause = $('.filmbar .pause');
const photos = [...gallery.querySelectorAll('img')];
let active = 0;
function showPhoto(index) {
  active = (index + photos.length) % photos.length;
  preview.src = photos[active].src;
  preview.alt = photos[active].alt;
  viewer.querySelector('span').textContent = (active+1) + ' / ' + photos.length;
}
const copy = gallery.cloneNode(true);
copy.setAttribute('aria-hidden','true');
copy.querySelectorAll('a').forEach(a => a.tabIndex = -1);
film.append(copy);
// Keep native touch scrolling. Wrap at the identical second row of photos.
let filmStopped = false, frameId, lastTime, coastUntil = 0, distance = 0;
const hover = matchMedia('(hover:hover)');
function glide(time) {
  const dt = Math.min(time - lastTime, 64);
  lastTime = time;
  if (time > coastUntil && !viewer.open && !(hover.matches && film.matches(':hover')) &&
      !film.querySelector(':focus-visible')) {
    distance += dt * .032;
    if (distance >= 1) {
      film.scrollLeft = (film.scrollLeft + Math.floor(distance)) % gallery.offsetWidth;
      distance %= 1;
    }
  }
  frameId = requestAnimationFrame(glide);
}
function setFilm(paused) {
  filmStopped = paused;
  playState(filmPause, paused);
  cancelAnimationFrame(frameId);
  if (!paused && inView) {
    lastTime = performance.now();
    frameId = requestAnimationFrame(glide);
  }
}
let inView = false;
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  setFilm(filmStopped);
}).observe(film);
film.addEventListener('touchstart', () => coastUntil = Infinity, {passive:true});
for (const event of ['touchend','touchcancel','wheel']) {
  film.addEventListener(event, () => coastUntil = performance.now()+2400, {passive:true});
}
filmPause.onclick = () => setFilm(!filmStopped);
setFilm(filmStopped);

const video = $('.window video');
let videoVisible = false;
function updateVideo() {
  if (videoVisible && !video.ended) {
    // Low Power Mode blocks autoplay: start on the next touch instead.
    video.play().catch(() => addEventListener('touchend', updateVideo, {once:true, passive:true}));
  } else video.pause();
}
new IntersectionObserver(([entry]) => {
  videoVisible = entry.isIntersecting;
  updateVideo();
}, {threshold:.3}).observe(video);
film.addEventListener('click', e => {
  const link = e.target.closest('a');
  if (!link || !viewer.showModal || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  showPhoto(photos.findIndex(photo => photo.src === link.href));
  viewer.append($('.actions').cloneNode(true));
  viewer.showModal();
});
viewer.onclose = () => viewer.querySelector('.actions')?.remove();
const [prev,next] = viewer.querySelectorAll('button');
prev.onclick = () => showPhoto(active-1);
next.onclick = () => showPhoto(active+1);
viewer.onkeydown = e => {
  if (e.key === 'ArrowLeft') prev.click();
  if (e.key === 'ArrowRight') next.click();
};
viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
swipe(preview, direction => showPhoto(active+direction));

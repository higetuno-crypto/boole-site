const $ = s => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
}, {rootMargin:reduced.matches ? '0px 0px -110px' : '0px 0px -5%'});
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

const strip = $('.strip'), slides = [...strip.children], pause = $('.controls .pause');
let stopped = false, timer, transition, visible = false;
function center(frame) {
  const x = -frame.offsetLeft - frame.offsetWidth/2;
  return 'translate3d(' + x + 'px,0,0)';
}
function schedule() {
  clearTimeout(timer);
  if (visible && !stopped && !document.hidden) timer = setTimeout(() => advance(1), 4900);
}
function align() {
  const current = strip.children[2];
  strip.style.transform = center(current);
  current.classList.add('active');
  const index = (slides.indexOf(current) + slides.length - 2) % slides.length + 1;
  $('.count').textContent = String(index).padStart(2,'0');
  $('.meter').style.setProperty('--fraction', index/slides.length);
}
function advance(direction) {
  if (transition) {
    transition.finish();
    return transition.finished.then(() => advance(direction));
  }
  const current = strip.children[2];
  // Fade the old view over the new one with only a short horizontal shift.
  if (reduced.matches) {
    const outgoing = strip.cloneNode(true);
    outgoing.classList.add('outgoing');
    outgoing.setAttribute('aria-hidden', 'true');
    strip.after(outgoing);
    current.classList.remove('active');
    if (direction > 0) strip.append(strip.firstElementChild);
    else strip.prepend(strip.lastElementChild);
    align();
    transition = outgoing.animate([
      {opacity:1, transform:outgoing.style.transform},
      {opacity:0, transform:`${outgoing.style.transform} translateX(${-20 * direction}px)`}
    ], {duration:900, easing:'ease-in-out', fill:'forwards'});
    transition.finished.then(() => {
      outgoing.remove();
      transition = null;
    });
    schedule();
    return;
  }
  if (direction < 0) strip.prepend(strip.lastElementChild);
  const next = strip.children[direction > 0 ? 3 : 2];
  next.classList.add('active');
  transition = strip.animate([{transform:center(current)}, {transform:center(next)}], {
    duration:1250, easing:'cubic-bezier(.65,0,.23,1)'
  });
  transition.finished.then(() => {
    current.classList.remove('active');
    if (direction > 0) strip.append(strip.firstElementChild);
    align();
    transition = null;
  });
  schedule();
}
$('.prev').onclick = () => advance(-1);
$('.next').onclick = () => advance(1);
swipe($('.reel'), advance);
pause.onclick = () => {
  stopped = !stopped;
  playState(pause, stopped);
  schedule();
};
new ResizeObserver(() => { transition?.finish(); align(); }).observe($('.reel'));
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedule();
}).observe($('.reel'));
document.addEventListener('visibilitychange', schedule);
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
    distance += dt * (reduced.matches ? .016 : .032);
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
  if (videoVisible && !reduced.matches && !video.ended) {
    video.play().catch(() => { /* The poster stays visible when autoplay is unavailable. */ });
  } else video.pause();
}
new IntersectionObserver(([entry]) => {
  videoVisible = entry.isIntersecting;
  updateVideo();
}, {threshold:.3}).observe(video);
reduced.onchange = () => {
  transition?.finish();
  updateVideo();
};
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

import './ask.js';
import { share } from './share.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

/* ---------- Scroll: intro, then the close-up after About ---------- */
const stage = document.querySelector('.stage');
const intro = document.querySelector('.intro');
const closeup = document.querySelector('.closeup');
const viewerBox = document.querySelector('.viewer');
const video = document.querySelector('.footage');
const journeyCanvas = document.querySelector('.journey');
const SCENE_START = 0.24; // point in the intro where the footage gives way to 3D
const clamp01 = (value) => Math.min(1, Math.max(0, value));
let journey = null;
let viewer = null;
let progress = 0; // through the intro
let reveal = 0; // 0 = 3D scene, 1 = interactive viewer
let sceneCovered = false;
let shown = scrollY; // the scroll position being drawn; eases after the real one

// Where the sections sit on the page. Reading this on every scroll is slow, so
// it is only measured when the layout changes.
let place;
function measure() {
  const box = (element) => {
    const { top, height } = element.getBoundingClientRect();
    return { top: top + scrollY, height };
  };
  place = { screen: stage.clientHeight, intro: box(intro), closeup: box(closeup) };
}

// Only touches the page when a value has changed.
const styled = new Map();
function setStyle(element, name, value) {
  if (styled.get(name) === value) return;
  styled.set(name, value);
  element.style.setProperty(name, value);
}

function updateHeader() {
  const past = reducedMotion.matches ? scrollY > 80 : place.intro.top + place.intro.height - scrollY < 80;
  root.classList.toggle('past-intro', past);
}

function updateScene() {
  if (reducedMotion.matches) return;
  const { screen, intro: a, closeup: b } = place;
  progress = clamp01((shown - a.top) / (a.height - screen));
  setStyle(stage, '--progress', progress.toFixed(4));
  const title = progress < 0.16 ? '1' : '0';
  if (intro.dataset.frameOn !== title) intro.dataset.frameOn = title;

  const close = clamp01((shown - b.top) / (b.height - screen));
  const revealed = viewer ? clamp01((close - 0.62) / 0.16) : 0;
  if (reveal === 0 && revealed > 0) viewer.home();
  if (reveal < 1 && revealed === 1) viewer.settle();
  if (reveal !== revealed) {
    reveal = revealed;
    viewerBox.style.setProperty('--reveal', reveal.toFixed(3));
    viewerBox.classList.toggle('is-shown', reveal > 0);
  }

  sceneCovered = reveal === 1 || (a.top + a.height - scrollY < -screen * 0.3 && b.top - scrollY > screen * 1.3);
  journey?.setProgress(clamp01((progress - SCENE_START) / (0.94 - SCENE_START)), clamp01(close / 0.6));

  // Behind the opaque 3D scene the footage is only extra work.
  const hidden = progress > 0.32 && (root.classList.contains('scene-ready') || root.classList.contains('no-3d'));
  setStyle(video, 'visibility', hidden ? 'hidden' : 'visible');
  playVideo();
}

function playVideo() {
  const wanted = !reducedMotion.matches && progress <= 0.4;
  if (wanted && video.paused) video.play().catch(() => {}); // autoplay refused: the poster stays up
  else if (!wanted && !video.paused) video.pause();
}

/* ---------- Draw loop: only runs for canvases that are on screen ---------- */
const views = new Map(); // canvas -> { view, visible, shouldDraw }
let frame = 0;
let last = 0;

function draw(time) {
  frame = 0;
  const gap = time - last;
  last = time;
  // Ease toward the real position, so uneven swipes and wheel steps look even.
  const behind = scrollY - shown;
  const jump = reducedMotion.matches || Math.abs(behind) < 0.4 || Math.abs(behind) > innerHeight * 2;
  shown = jump ? scrollY : shown + behind * (1 - Math.exp(-Math.min(gap, 100) / 70));
  updateScene();

  let again = shown !== scrollY, drew = false;
  for (const entry of views.values()) {
    if (!entry.visible) continue;
    if (entry.shouldDraw(time)) { entry.view.render(time); drew = true; }
    again = true;
  }
  keepPace(gap, drew);
  if (again) frame = requestAnimationFrame(draw);
}
const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

// If a device can't keep up, draw fewer pixels. If that doesn't help, the
// pixels weren't the problem, so go back to full sharpness and stop checking.
const SLOW = 24; // milliseconds a frame, about 42 frames a second
let gaps = [], before = 0, sharpness = 1, checking = true, drewLast = false;
function keepPace(gap, drew) {
  const counts = checking && drew && drewLast && gap < 400;
  drewLast = drew;
  if (!counts) return;
  gaps.push(gap);
  if (gaps.length < 30) return;
  const typical = gaps.sort((a, b) => a - b)[15];
  gaps = [];
  if (sharpness === 1 && typical > SLOW) {
    before = typical;
    setSharpness(0.65);
  } else if (sharpness < 1) {
    checking = false;
    if (typical > before * 0.9) setSharpness(1);
  }
}
function setSharpness(value) {
  sharpness = value;
  for (const { view, visible } of views.values()) {
    view.setSharpness(value);
    if (visible) view.render(last); // resizing clears the canvas
  }
}

const visibility = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) views.get(target).visible = isIntersecting;
  wake();
});
const sizes = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const { view } = views.get(target);
    view.resize();
    view.render(performance.now());
  }
});

function addView(canvas, view, shouldDraw) {
  if (sharpness < 1) view.setSharpness(sharpness);
  views.set(canvas, { view, visible: false, shouldDraw });
  visibility.observe(canvas);
  sizes.observe(canvas);
}

/* ---------- 3D ---------- */
async function startJourney() {
  const { createJourney } = await import('./journey.js');
  journey = await createJourney(journeyCanvas);
  await journey.warmUp();
  const applyMotion = () => {
    if (reducedMotion.matches) journey.setProgress(1); // a still of the rover charging
    else updateScene();
    wake();
  };
  applyMotion();
  reducedMotion.addEventListener('change', applyMotion);
  addView(journeyCanvas, journey, (time) => journey.needsDraw(time)
    && (reducedMotion.matches || (progress > SCENE_START - 0.08 && !sceneCovered)));
  root.classList.add('scene-ready');
}

async function startViewer() {
  const canvas = viewerBox.querySelector('canvas');
  const { createViewer } = await import('./viewer.js');
  const created = await createViewer(canvas, { still: reducedMotion.matches });
  await created.warmUp();
  addView(canvas, created, () => reducedMotion.matches || reveal > 0);
  viewer = created;
  viewerBox.classList.add('is-ready');
  wake();

  const [connect, outline] = viewerBox.querySelectorAll('[data-viewer]');
  // Each button says what pressing it will do next.
  const toggle = (button, labels, on, action) => button.addEventListener('click', () => {
    on = !on;
    button.textContent = labels[Number(on)];
    action(on);
  });
  toggle(connect, ['Connect', 'Disconnect'], true, viewer.connect);
  toggle(outline, ['Show outline', 'Show solid'], false, viewer.outline);
}

function failed(error) {
  console.warn('3D view unavailable:', error);
  root.classList.add('no-3d'); // CSS swaps in still pictures
}

function relayout() {
  measure();
  updateHeader();
  wake();
}
addEventListener('scroll', () => { updateHeader(); wake(); }, { passive: true });
addEventListener('resize', relayout);
new ResizeObserver(relayout).observe(document.body);
reducedMotion.addEventListener('change', () => { relayout(); playVideo(); });
measure();
updateHeader();
updateScene();

// The viewer is prepared while the page is idle, not in the middle of a scroll.
const whenIdle = window.requestIdleCallback ?? ((task) => setTimeout(task, 1000));
startJourney()
  .then(() => new Promise((resolve) => { whenIdle(resolve, { timeout: 4000 }); }))
  .then(startViewer)
  .catch(failed);

/* ---------- Share, then on to the supporter card ---------- */
document.querySelectorAll('[data-share]').forEach((button) => button.addEventListener('click', async () => {
  if (!await share()) return;
  sessionStorage.setItem('vespera-shared', '1');
  location.href = 'supporter/';
}));

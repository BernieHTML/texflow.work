import './ask.js';
import { share } from './share.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

/* ---------- Scroll: intro, then the close-up after About ---------- */
const voyage = document.querySelector('.voyage');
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

function updateScroll() {
  const introBox = intro.getBoundingClientRect();
  root.classList.toggle('past-intro', reducedMotion.matches ? scrollY > 80 : introBox.bottom < 80);
  if (reducedMotion.matches) return;

  progress = clamp01(-introBox.top / (introBox.height - innerHeight));
  voyage.style.setProperty('--progress', progress.toFixed(4));
  intro.dataset.frameOn = progress < 0.16 ? 1 : 0;

  const closeBox = closeup.getBoundingClientRect();
  const close = clamp01(-closeBox.top / (closeBox.height - innerHeight));
  const revealed = viewer ? clamp01((close - 0.62) / 0.16) : 0;
  if (reveal === 0 && revealed > 0) viewer.home();
  if (reveal < 1 && revealed === 1) viewer.settle();
  reveal = revealed;
  viewerBox.style.setProperty('--reveal', reveal.toFixed(3));
  viewerBox.classList.toggle('is-shown', reveal > 0);

  sceneCovered = reveal === 1 || (introBox.bottom < -innerHeight * 0.3 && closeBox.top > innerHeight * 1.3);
  journey?.setProgress(clamp01((progress - SCENE_START) / (0.94 - SCENE_START)), clamp01(close / 0.6));
}

function playVideo() {
  if (reducedMotion.matches || progress > 0.4) video.pause();
  else video.play().catch(() => {}); // autoplay refused: the poster stays up
}

/* ---------- Draw loop: only runs for canvases that are on screen ---------- */
const views = new Map(); // canvas -> { view, visible, shouldDraw }
let frame = 0;

function draw(time) {
  frame = 0;
  let again = false;
  for (const entry of views.values()) {
    if (!entry.visible) continue;
    if (entry.shouldDraw()) entry.view.render(time);
    again = true;
  }
  if (again) frame = requestAnimationFrame(draw);
}
const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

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
  views.set(canvas, { view, visible: false, shouldDraw });
  visibility.observe(canvas);
  sizes.observe(canvas);
}

/* ---------- 3D ---------- */
async function startJourney() {
  const { createJourney } = await import('./journey.js');
  journey = await createJourney(journeyCanvas);
  // Draw a few moments now, while hidden, so the first scroll doesn't stutter.
  for (const p of [0.3, 0.5, 1]) { journey.setProgress(p); journey.render(0); }
  const applyMotion = () => {
    if (reducedMotion.matches) journey.setProgress(1); // a still of the rover charging
    else updateScroll();
  };
  applyMotion();
  reducedMotion.addEventListener('change', applyMotion);
  addView(journeyCanvas, journey, () => journey.needsDraw
    && (reducedMotion.matches || (progress > SCENE_START - 0.08 && !sceneCovered)));
  root.classList.add('scene-ready');
}

async function startViewer() {
  const canvas = viewerBox.querySelector('canvas');
  const { createViewer } = await import('./viewer.js');
  const created = await createViewer(canvas, { still: reducedMotion.matches });
  addView(canvas, created, () => reducedMotion.matches || reveal > 0);
  viewer = created;
  viewerBox.classList.add('is-ready');
  updateScroll();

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

addEventListener('scroll', () => { updateScroll(); playVideo(); }, { passive: true });
addEventListener('resize', updateScroll);
reducedMotion.addEventListener('change', playVideo);
updateScroll();
playVideo();
startJourney().catch(failed);
new IntersectionObserver((entries, observer) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  observer.disconnect();
  startViewer().catch(failed);
}, { rootMargin: '150% 0px' }).observe(closeup);

/* ---------- Share, then on to the supporter card ---------- */
document.querySelectorAll('[data-share]').forEach((button) => button.addEventListener('click', async () => {
  if (!await share()) return;
  sessionStorage.setItem('vespera-shared', '1');
  location.href = 'supporter/';
}));

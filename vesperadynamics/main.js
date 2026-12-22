// Intro: turns scroll position into --progress (0 to 1) and a stage (1 to 3).
// The future 3D scene can read the same progress value to drive its camera.
const intro = document.querySelector('.intro');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let queued = false;

function updateIntro() {
  queued = false;
  if (reducedMotion.matches) return; // CSS shows the frames as a plain list
  const distance = intro.offsetHeight - innerHeight;
  const travelled = -intro.getBoundingClientRect().top;
  const progress = Math.min(1, Math.max(0, travelled / distance));
  intro.style.setProperty('--progress', progress.toFixed(4));
  intro.dataset.stage = Math.min(3, Math.floor(progress * 3) + 1);
}

function queueUpdate() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(updateIntro);
}

addEventListener('scroll', queueUpdate, { passive: true });
addEventListener('resize', queueUpdate);
reducedMotion.addEventListener('change', queueUpdate);
updateIntro();

// Share: the device's share sheet where there is one, otherwise copy the link.
const SHARE_URL = document.querySelector('link[rel="canonical"]').href;
const toast = document.querySelector('[data-toast]');
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 4000);
}

async function share() {
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url: SHARE_URL });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(SHARE_URL);
    showToast('Link copied');
  } catch {
    showToast(SHARE_URL);
  }
}

document.querySelectorAll('[data-share]').forEach((button) => {
  button.addEventListener('click', share);
});

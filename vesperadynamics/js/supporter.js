// The supporter page: gives each browser one supporter number and draws a card
// to save. The name is only ever kept in this browser.
import { SERVICE } from './config.js';
import { share, showToast } from './share.js';

const KEY = 'vespera-supporter';
const canvas = document.querySelector('.supporter-card');
const ctx = canvas.getContext('2d');
const nameInput = document.querySelector('#name');
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = (value) => { try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* private browsing */ } };

let supporter = read(); // { number, date, name }

const ordinal = (n) => {
  const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)];
  return n.toLocaleString('en') + suffix;
};

/* ---------- Card ---------- */
const picture = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});
const art = Promise.all([
  picture('../assets/renders/scirv-docked.webp'), picture('../assets/logo-mark-light.svg'), picture('../assets/qr.svg'),
  ...[500, 600, 700].map((weight) => document.fonts.load(`${weight} 40px Montserrat`).catch(() => {})),
]);

async function draw() {
  const [scene, logo, qr] = await art;
  const W = canvas.width, H = canvas.height, M = 76;
  const write = (text, x, y, size, weight, colour, spacing = 0) => {
    ctx.font = `${weight} ${size}px Montserrat, sans-serif`;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
    return ctx.measureText(text).width;
  };
  ctx.fillStyle = '#050706';
  ctx.fillRect(0, 0, W, H);
  // The unit, the astronaut and the back of the rover, fading into the card.
  ctx.drawImage(scene, 330, 60, 864, 720, 0, 190, W, 900);
  for (const [from, to, y0, y1] of [[1, 0, 190, 420], [0, 1, 800, 1090]]) {
    const fade = ctx.createLinearGradient(0, y0, 0, y1);
    fade.addColorStop(0, `rgba(5,7,6,${from})`);
    fade.addColorStop(1, `rgba(5,7,6,${to})`);
    ctx.fillStyle = fade;
    ctx.fillRect(0, y0 - 1, W, y1 - y0 + 2);
  }
  ctx.drawImage(logo, M, 64, 180, 140);
  ctx.textAlign = 'right';
  write('Vespera Dynamics', W - M, 130, 44, 700, '#edf2ed');
  write('Moon Base supporter', W - M, 182, 32, 500, '#a8f0c0');
  ctx.textAlign = 'left';

  const room = W - 2 * M - 300; // leave space for the QR code
  const main = supporter?.number ? `No. ${supporter.number.toLocaleString('en')}` : 'Supporter';
  let size = 124;
  do { size -= 4; ctx.font = `700 ${size}px Montserrat, sans-serif`; ctx.letterSpacing = '0px'; } while (ctx.measureText(main).width > room);
  write(main, M, 1230, size, 700, '#edf2ed');
  const name = supporter?.name || (supporter ? 'Friend of the Moon Base' : 'Your name here');
  size = 54;
  do { size -= 2; ctx.font = `600 ${size}px Montserrat, sans-serif`; } while (ctx.measureText(name).width > room);
  write(name, M, 1330, size, 600, '#edf2ed');
  if (supporter) write(`Since ${new Date(supporter.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}`, M, 1390, 32, 500, '#a9b8ae');
  write('texflow.work/vesperadynamics', M, H - 70, 30, 500, '#a9b8ae');

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, W - M - 270, 1130, 270, 270);
  ctx.imageSmoothingEnabled = true;
}

/* ---------- Page ---------- */
function show() {
  document.querySelector('[data-before]').hidden = Boolean(supporter);
  document.querySelector('[data-after]').hidden = !supporter;
  if (supporter) {
    document.querySelector('[data-message]').textContent = supporter.number
      ? `You are the ${ordinal(supporter.number)} person to support Vespera Dynamics and the Moon Base.`
      : 'You are now a supporter of Vespera Dynamics and the Moon Base.';
    nameInput.value = supporter.name;
  }
  draw().catch((error) => console.warn('Card not drawn:', error));
}

async function claimNumber() {
  if (!SERVICE) return null;
  try {
    const response = await fetch(`${SERVICE}/support`, { method: 'POST', signal: AbortSignal.timeout(8000) });
    return response.ok ? (await response.json()).number : null;
  } catch {
    return null; // the card still works, and the next visit tries again
  }
}

async function becomeSupporter() {
  supporter ??= { number: null, date: new Date().toISOString(), name: '' };
  supporter.number ??= await claimNumber();
  write(supporter);
  show();
}

async function saveCard() {
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  const file = new File([blob], 'vespera-dynamics-supporter.png', { type: 'image/png' });
  // Phones: the share sheet has "Save Image". Computers: a normal download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  showToast('Card saved');
}

document.querySelector('[data-share]').addEventListener('click', async () => { if (await share()) becomeSupporter(); });
document.querySelector('[data-save]').addEventListener('click', saveCard);
document.querySelector('[data-name-form]').addEventListener('submit', (event) => { event.preventDefault(); nameInput.blur(); });
nameInput.addEventListener('input', () => {
  supporter.name = nameInput.value.trim();
  write(supporter);
  draw();
});

if (supporter || sessionStorage.getItem('vespera-shared')) becomeSupporter();
else show();

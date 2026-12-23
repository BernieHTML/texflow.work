// "Share this idea": the phone's share sheet, or copy the link. Resolves to true
// once the visitor has shared, false if they closed the share sheet.
const SHARE = { title: 'Vespera Dynamics', url: 'https://texflow.work/vesperadynamics/' };
const toast = document.querySelector('[data-toast]');
let timer;

export function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.remove('is-visible'), 4000);
}

export async function share() {
  if (navigator.share) {
    try {
      await navigator.share(SHARE);
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
    }
  }
  try {
    await navigator.clipboard.writeText(SHARE.url);
    showToast('Link copied. Send it to someone!');
  } catch {
    showToast(SHARE.url);
  }
  await new Promise((resolve) => { setTimeout(resolve, 1600); });
  return true;
}

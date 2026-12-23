// The question box under "Contact us". A model answers if the service in
// _src/vespera-chat is deployed. Otherwise the prepared answers do.
import { SERVICE } from './config.js';
import { preparedAnswer } from './answers.js';

const EMAIL = 'bernie.dyke@gmail.com';
const EXAMPLES = [
  'What does the project timeline look like?',
  'What rovers is SCIRV designed for?',
  'How do companies use Vespera Dynamics charging network?',
  'How does the charging handle connect?',
  'Which lunar power grids can SCIRV plug into?',
];

const form = document.querySelector('[data-ask]');
const input = form.querySelector('input');
const button = form.querySelector('button');
const example = form.querySelector('[data-ask-example]');
const answers = form.querySelector('[data-ask-answers]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/* ---------- Example questions typing themselves ---------- */
let onScreen = false, typing = false;
const idle = () => onScreen && !reducedMotion.matches && !input.value && document.activeElement !== input;

async function typeExamples() {
  if (typing) return;
  typing = true;
  for (let i = 0; idle(); i = (i + 1) % EXAMPLES.length) {
    const text = EXAMPLES[i];
    for (let n = 1; n <= text.length && idle(); n += 1) {
      example.textContent = text.slice(0, n);
      await wait(38 + Math.random() * 45);
    }
    for (let t = 0; t < 24 && idle(); t += 1) await wait(100);
    for (let n = text.length; n >= 0 && idle(); n -= 1) {
      example.textContent = text.slice(0, n);
      await wait(14);
    }
    await wait(350);
  }
  example.textContent = EXAMPLES[0];
  typing = false;
}
new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (idle()) typeExamples(); }).observe(form);
input.addEventListener('blur', () => { if (idle()) typeExamples(); });

/* ---------- Asking ---------- */
const history = []; // what the service needs to follow a conversation

const element = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

function emailLink(question) {
  const link = element('a', '', 'email this question to the team');
  link.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Vespera Dynamics question')}&body=${encodeURIComponent(question)}`;
  return link;
}

async function fetchAnswer(question) {
  const response = await fetch(`${SERVICE}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [...history, { role: 'user', content: question }] }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`Answer service returned ${response.status}`);
  const { answer } = await response.json();
  if (!answer) throw new Error('Empty answer');
  return answer;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question || button.disabled) return;
  input.value = '';
  button.disabled = true;

  const entry = element('div', 'ask-entry');
  const reply = element('p', 'ask-reply', SERVICE ? 'One moment.' : '');
  entry.append(element('p', 'ask-question', question), reply);
  answers.append(entry);

  let answer = null;
  if (SERVICE) {
    try {
      answer = await fetchAnswer(question);
      history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
      if (history.length > 8) history.splice(0, history.length - 8);
    } catch (error) {
      console.warn(error);
    }
  }
  answer ??= preparedAnswer(question);
  if (answer) {
    reply.textContent = answer;
    entry.append(element('p', 'ask-note', 'Automated answer. Email us to confirm anything important.'));
  } else {
    reply.replaceChildren('That one needs a person. You can ', emailLink(question), '.');
  }
  button.disabled = false;
});

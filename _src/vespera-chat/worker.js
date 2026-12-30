// The two things texflow.work/vesperadynamics needs a server for:
//   POST /ask      answers a question, using only facts.js
//   POST /support  counts a supporter and returns their number
// Answers come from Claude if ANTHROPIC_API_KEY is set, otherwise from Gemma on
// Cloudflare's free daily allowance.
import Anthropic from '@anthropic-ai/sdk';
import { FACTS } from './facts.js';

const ORIGINS = ['https://texflow.work', 'http://localhost:5056'];
const MAX_QUESTION = 400, MAX_ANSWER = 4000, MAX_TURNS = 9;
const EMAIL = 'bernie.dyke@gmail.com';

const SYSTEM = `You answer visitors' questions on the Vespera Dynamics website. Visitors include competition judges, rover makers and space companies.

Answer only from the facts below. If they do not cover the question, say the team hasn't published that on this site yet and suggest emailing ${EMAIL}. For prices and detailed connector specifications, point people to the technical document at texflow.work/vesperadynamics/technical-doc/ instead of giving figures. Never guess dates, prices, partners, rover models or performance figures.
Write one to three short, plain sentences with no headings, lists or markdown. Speak about the team as "the team", not "I".
You are an automated assistant: if asked, say so. Politely decline anything unrelated to Vespera Dynamics or lunar charging.

<facts>${FACTS}</facts>`;

async function askClaude(messages, env) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 40000, maxRetries: 1 });
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-6',
    max_tokens: 3000,
    output_config: { effort: 'low' },
    system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
    messages,
    // If a safety filter declines, let the API retry on its recommended model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  if (response.stop_reason === 'refusal') return '';
  return response.content.filter((block) => block.type === 'text').map((block) => block.text).join('');
}

async function askGemma(messages, env) {
  const response = await env.AI.run('@cf/google/gemma-4-26b-a4b-it', {
    messages: [{ role: 'system', content: SYSTEM }, ...messages],
    max_tokens: 400,
    chat_template_kwargs: { enable_thinking: false },
  });
  return response.choices?.[0]?.message?.content ?? '';
}

// One object holds the count, so two people never get the same number.
export class Counter {
  constructor(state) { this.storage = state.storage; }

  async fetch() {
    const number = ((await this.storage.get('supporters')) ?? 0) + 1;
    await this.storage.put('supporters', number);
    return Response.json({ number });
  }
}

// Accepts alternating user and assistant turns that start and end with the user.
function validMessages(messages) {
  return Array.isArray(messages) && messages.length % 2 === 1 && messages.length <= MAX_TURNS
    && messages.every((turn, i) => turn?.role === (i % 2 ? 'assistant' : 'user')
      && typeof turn.content === 'string' && turn.content.trim() && turn.content.length <= (i % 2 ? MAX_ANSWER : MAX_QUESTION));
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const headers = { Vary: 'Origin' };
    if (ORIGINS.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (status, body) => Response.json(body, { status, headers });

    if (!ORIGINS.includes(origin)) return reply(403, { error: 'Not allowed' });
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' } });
    }
    if (request.method !== 'POST') return reply(405, { error: 'POST only' });
    const { pathname } = new URL(request.url);
    const { success } = await env.LIMITER.limit({ key: `${pathname} ${request.headers.get('CF-Connecting-IP')}` });
    if (!success) return reply(429, { error: 'Too many requests' });

    if (pathname === '/support') {
      const counter = env.COUNTER.get(env.COUNTER.idFromName('supporters-live'));
      return reply(200, await (await counter.fetch('https://counter/')).json());
    }
    if (pathname !== '/ask') return reply(404, { error: 'Not found' });

    let messages;
    try {
      ({ messages } = await request.json());
    } catch {
      return reply(400, { error: 'Invalid JSON' });
    }
    if (!validMessages(messages)) return reply(400, { error: 'Invalid messages' });

    try {
      const turns = messages.map(({ role, content }) => ({ role, content }));
      const text = (await (env.ANTHROPIC_API_KEY ? askClaude : askGemma)(turns, env)).trim();
      if (!text) return reply(200, { answer: `That one is best answered by the team. Please email ${EMAIL}.` });
      return reply(200, { answer: text.slice(0, MAX_ANSWER) });
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) return reply(429, { error: 'Busy, try again shortly' });
      if (error instanceof Anthropic.APIError) console.error('Claude API error', error.status, error.message);
      else console.error(error);
      return reply(502, { error: 'No answer available' });
    }
  },
};

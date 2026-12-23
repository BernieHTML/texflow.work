# Question box and supporter numbers for Vespera Dynamics

The site works without this: the question box gives prepared answers from
`vesperadynamics/js/answers.js`, and supporter cards have no number. Deploying it
adds a real model and "You are the Nth person".

You need a free Cloudflare account. In this folder:

    npm install
    npx wrangler login
    npx wrangler deploy

Put the address it prints into `vesperadynamics/js/config.js`, then push.

Answers come from Gemma on Cloudflare's free daily allowance. To use Claude
instead, make a key in the Claude Console, set a low monthly spend limit, and run
`npx wrangler secret put ANTHROPIC_API_KEY`. Paste the key only when it asks.
Never put it in a file here.

What the model knows is in `facts.js`. This folder is public.

# Question box and supporter numbers for Vespera Dynamics

Deployed at https://vespera-chat.vespera-chat.workers.dev. If it is ever down or
over its daily limit, the question box gives the prepared answers from
`vesperadynamics/js/answers.js`, and supporter cards have no number.

To publish a change, in this folder:

    npm install
    npx wrangler login
    npx wrangler deploy

The site finds the service through `vesperadynamics/js/config.js`.

Answers come from Gemma on Cloudflare's free daily allowance. To use Claude
instead, make a key in the Claude Console, set a low monthly spend limit, and run
`npx wrangler secret put ANTHROPIC_API_KEY`. Paste the key only when it asks.
Never put it in a file here.

What the model knows is in `facts.js`. This folder is public.

# Allowance

**A personal agent with an allowance.** It lives on a [Fly.io Sprite](https://sprites.dev). You
ask it for things in plain words. The model proposes actions. Two checks outside the model decide
each one: a rulebook in plain code (your limits), and Jev, a decision model that scores whether the
action is what you actually asked for. Anything that fails either one does nothing until you
approve it, and every action leaves a receipt.

> The agent proposes. Your rules decide. Jev checks it's what you meant.

| Part | Job | Through |
| --- | --- | --- |
| **Ollama Cloud** (`gpt-oss:120b`) | Thinks and proposes actions | Sprites connector |
| **Rulebook** (`decide()` in `server.mjs`) | Caps, daily budgets, approved merchants, reading list, repos | Code the model can't see |
| **Jev** by TypeSafeAI | "Is this what the owner asked for?" as a probability; under 60% waits for you | Sprites connector |
| **Apify** (RAG Web Browser) | Researches real prices and pages before buying | Sprites connector |
| **Pinecone** (integrated embeddings) | Remembers every receipt and note, searchable by meaning | Sprites connector |
| **Box** | Keeps a dated statement of everything the agent did | Sprites connector |
| **Fly.io Sprite** | Its home: rules, receipts and notes persist; it sleeps when idle | |

Built for [Hacksgiving 2026](https://fly.io/hacksgiving/). Pages: `/` is the landing page, `/app` is
the agent. The demo film in `film/` is made in code (Remotion + three.js) from a real recording of
the agent on its Sprite (`film/record.mjs` drives the page; nothing in it is staged).

## Why

Personal agents are useful the moment they can act: buy the book, read the page, open the issue.
They are trusted the moment you know they can't go further than you said. Most agents put the
limits in the prompt, which is a suggestion. Allowance puts them in code the model can't see,
argue with or rewrite.

Sprites already keep **credentials** out of the computer: connectors hold the tokens. Allowance
keeps **authority** out of the model: the rulebook holds the decisions.

## What it does

| Action | Allowed when | Otherwise |
| --- | --- | --- |
| Buy something | Approved merchant, under your cap per purchase, inside today's budget, and Jev agrees it's what you asked for | Waits for you, with every reason listed |
| Read a web page | The site is on your reading list (https only, no look-alike domains) | Waits for you |
| Open a GitHub issue | The repo is on your list | Waits for you |
| Save a note | Always (notes stay on the Sprite) | |
| Research the web | Under today's research runs | Waits for you |
| Think (model calls) | Under today's token budget | It stops and tells you |

- **Two independent checks.** Your limits catch "too much". Jev catches "not what I asked for":
  a model that swaps a $12 notebook for $12 headphones stays inside every limit, and Jev scores
  that at 2%, so it waits for you. Measured live on jev-1.14.0: 98% for the book you asked for,
  2% for the swapped headphones, 1% for $399 headphones when you asked for an $18 book.
- **Prices come from research,** not from the model's memory: it runs Apify before it buys.
- **An approval waives your limits, never safety.** No approval can lift the $500 hard limit, and
  an approved request is checked again before it runs. A request can be approved only once.
- **Purchases are in test mode.** They are recorded and counted against your budget, and no card
  is charged. The Link Agent Payments connector (US and Canada) is the next step for real cards.
- **It persists.** Rules, receipts, approvals and notes live on the Sprite's disk. The Sprite
  sleeps when idle and wakes, remembering everything, on the next request.

## Connectors

Ollama Cloud, TypeSafeAI (Jev), Apify, Pinecone and Box, plus OpenRouter (a backup model) and
GitHub (optional). No API key exists anywhere in this code or on the Sprite. Each one is found at
startup through `https://api.sprites.dev/v1/gateway/list`, so the code holds no
connection IDs either.

## Run it on a Sprite

```sh
# once: install the Sprites CLI and sign in
curl https://sprites.dev/install.sh | bash
sprite login

# in the Fly.io dashboard: Sprites → Connectors → add Ollama Cloud, TypeSafeAI, Apify,
# Pinecone and Box; on each, Access → Name Prefix: nuntio

./setup-sprite.sh                 # creates the Sprite, clones this repo, starts the service
sprite proxy 8080                 # open http://localhost:8080
```

The Sprite's URL stays private (Sprites token only). To make it public, set `OWNER_KEY` in the
service first and open the page as `https://<sprite-url>/#key=<OWNER_KEY>`.

## Run it on your laptop (mock model)

```sh
npm run dev      # http://localhost:8080, a scripted model so you can try the rules
npm test         # the rulebook's tests
```

No dependencies. Node 20 or newer.

## Files

- `server.mjs`: the rulebook (`decide`), the agent loop, the actions, receipts, the HTTP API.
- `public/index.html`: the page: ask, today's spend, waiting for you, your rules, receipts.
- `test.mjs`: what the rulebook allows, asks about and refuses.

## Where it comes from

The idea comes from [Nuntio](https://nuntio.finance), my Monad Metropolis project: shared
spending accounts where every spender, human or AI, is held to the same onchain rules. This repo
is new code, written during Hacksgiving week, that takes that idea off the blockchain and into a
personal agent on a Sprite.

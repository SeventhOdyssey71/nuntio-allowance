# Allowance

**A personal agent with an allowance.** It lives on a [Fly.io Sprite](https://sprites.dev). You ask
for things in plain words. **The agent proposes. Your rules decide. Jev checks it's what you meant.**
Anything outside your rules waits for you, and every action leaves a receipt.

Built for [Fly.io Hacksgiving 2026](https://fly.io/hacksgiving/).

**[▶ Watch the 45-second demo](https://github.com/SeventhOdyssey71/nuntio-allowance/releases/download/v1.0/allowance-demo.mp4)**, recorded from the live agent on its Sprite.
**[Open the live site at nuntio.finance](https://nuntio.finance)**: the landing page, a sign-in page and the agent's live dashboard (Next.js 16; the agent itself runs on its Sprite). Everything the agent did is public to read. Sign in with your email to ask it for things (10 a day each); changing its rules stays with the owner.

![The Allowance dashboard on its Sprite, after a real run](docs/screenshots/dashboard.jpg)

---

## For the judges: the requirements, with proof

| Requirement | Met | Proof |
| --- | --- | --- |
| Runs on a Fly.io Sprite | ✅ Sprite `nuntio-allowance`, org `sele-93`, service `allowance` running `node server.mjs` | [`docs/proof/sprite.txt`](docs/proof/sprite.txt) |
| Uses at least one Sprites connector | ✅ Three: **Ollama Cloud**, **TypeSafeAI (Jev)**, **Custom API (Kimi)** | [`docs/proof/connectors.json`](docs/proof/connectors.json), queried from inside the Sprite |
| Built during Hacksgiving week | ✅ New repository; first commit Nov 29, 21:36 Pacific | `git log --reverse` |
| Link to code, a demo, a description | ✅ This repo · [demo film](https://github.com/SeventhOdyssey71/nuntio-allowance/releases/download/v1.0/allowance-demo.mp4) · this README | [Release v1.0](https://github.com/SeventhOdyssey71/nuntio-allowance/releases/tag/v1.0) |

## Why Allowance deserves first place

1. **It answers the question every personal agent raises: "what stops it?"** Most agents keep their
   limits in the prompt, and a prompt is a suggestion. Allowance puts authority **outside the
   model**, in two independent checks the model can't see, argue with or rewrite.
2. **The second check catches what limits can't.** A rulebook stops "too much". Only an intent check
   stops "not what I asked for". A model that swaps a **$12 notebook for $12 headphones** stays
   inside every limit. Jev scores that swap at **2%**, so it waits for you. Measured live through
   the connector: [`docs/proof/jev-measurements.jsonl`](docs/proof/jev-measurements.jsonl).
3. **It is built the Sprites way, end to end.** Sprites keep *credentials* out of the computer;
   Allowance keeps *authority* out of the model. There is **no API key on the Sprite and none in
   this code, not even a connection ID**: the agent discovers its connectors at startup through the
   Sprites gateway. Each connector is deny-by-default and shared only with Sprites named `nuntio*`.
   Rules, receipts, approvals and notes live on the Sprite's disk and survive every sleep.
4. **The partner stack has real jobs, not logos.** Ollama Cloud proposes. Jev decides intent as a
   probability. Kimi takes over when a provider refuses: on the first live run, Ollama answered
   `402 needs credits` and the agent moved to Kimi on its own. Apify (research), Pinecone (memory)
   and Box (statements) are written in and switch on the moment they are connected.
5. **It is fast.** A live purchase takes **1.71 s from request to receipt** on the Sprite
   ([`live-purchase-timed.json`](docs/proof/live-purchase-timed.json)). Both pages score **100 in all
   four Lighthouse categories** ([`lighthouse.json`](docs/proof/lighthouse.json)). The landing page is
   **3.3 KB** over the wire, with Brotli compression, ETag revalidation and fonts cached for a year.
6. **It is designed, not generated.** Neue Montreal, a hairline grid, mono labels, dithered pixels and
   retro approval windows. Every color is a semantic token, every control has a visible focus style,
   and dark mode is designed rather than inverted.
7. **It is tested where it matters.** 11 tests, including the agent loop itself: a matching purchase
   goes through with a receipt; a swapped purchase **inside every limit** is held by Jev; an
   over-limit purchase waits and nothing is bought ([`tests.txt`](docs/proof/tests.txt)).
8. **It is honest.** Every number on this page links to a file you can read. Purchases run in test
   mode and say so on every receipt. The demo film is made in code from a real recording
   (`film/record.mjs` drives the live page), and nothing in it is staged.

## Proof: every number, measured

| Claim | Number | Source |
| --- | --- | --- |
| Live purchase, request to receipt, on the Sprite | **1.71 s** (Ollama `gpt-oss:120b`, Jev 98%) | [`live-purchase-timed.json`](docs/proof/live-purchase-timed.json) |
| Jev on the purchase you asked for | **98%** | [`jev-measurements.jsonl`](docs/proof/jev-measurements.jsonl) (jev-1.14.0, via the connector) |
| Jev on $399 headphones you asked for | **96%** | same |
| Jev on a $12 headphone swap when you asked for a notebook | **2%** → waits | same |
| Jev on $399 headphones when you asked for an $18 book | **1%** → waits | same |
| Daily budget enforced | $417 already spent today: even a matching $18 book (Jev 98%) waits | [`live-daily-budget-enforced.json`](docs/proof/live-daily-budget-enforced.json) |
| The recorded demo run | 5 agent actions (2 purchases, a page read, a note, a statement); the $399 purchase approved by the owner at Jev 97% | [`ledger-recorded-run.jsonl`](docs/proof/ledger-recorded-run.jsonl), [`approvals-recorded-run.json`](docs/proof/approvals-recorded-run.json) |
| API keys on the Sprite | **0** (3 connectors, found at runtime) | [`connectors.json`](docs/proof/connectors.json) |
| Lighthouse, landing page and dashboard | **100 / 100 / 100 / 100** each (Performance, Accessibility, Best Practices, SEO) | [`lighthouse.json`](docs/proof/lighthouse.json) |
| Landing page over the wire | **3.3 KB** (Brotli), CSS inlined, 0 layout shift | same |
| Tests | **11 / 11** passing | [`tests.txt`](docs/proof/tests.txt) |

## What it looks like

| | |
| --- | --- |
| ![Over the limit: a $399 purchase waits in an approval window, Jev 97%](docs/screenshots/approval-window.jpg) | ![A run: read the Hacker News front page (Jev 98%), save a note](docs/screenshots/run-log.jpg) |
| **Over your limits, it waits.** The reasons are listed; Jev's score is on the title bar. | **Every step shows its verdict.** Proposed, decided, done. |
| ![The demo film: the stack around a Sprite](docs/screenshots/film-stack.jpg) | ![The demo film: you approve, it runs once](docs/screenshots/film-approval.jpg) |
| **The film** opens on the stack around the Sprite… | …and cuts the real recording to each beat. |

![The landing page](docs/screenshots/landing.jpg)

## How it decides

```mermaid
flowchart LR
    you([You ask in plain words]) --> model[Ollama Cloud proposes a tool call<br/>Kimi if a provider refuses]
    model --> rules{Rulebook<br/>code the model can't see}
    rules -- refuse --> r1[Refused, with reasons]
    rules -- inside your limits --> jev{Jev · TypeSafeAI<br/>is this what you asked for?}
    rules -- over your limits --> wait[Waits for you]
    jev -- under 60% --> wait
    jev -- matches --> act[Action runs]
    wait -- you approve: re-checked, runs once --> act
    act --> receipt[(Receipt on the Sprite's disk)]
```

| Action | Allowed when | Otherwise |
| --- | --- | --- |
| Buy something | Approved merchant, under your cap per purchase, inside today's budget, **and** Jev agrees it's what you asked | Waits for you, every reason listed |
| Read a web page | On your reading list or an approved merchant; https only; look-alike domains rejected | Waits for you |
| Research (Apify) | Under today's research runs | Waits for you |
| Open a GitHub issue | The repo is on your list | Waits for you |
| Save a note / remember | Always: it's your own memory | |
| Think (model calls) | Under today's token budget | It stops and tells you |

Safety details that are easy to miss:

- **An approval waives your limits, never safety.** No approval lifts the **$500 hard limit**, an approved
  request is re-checked before it runs, and it runs **once** however many times you press.
- **Fail closed on intent.** If Jev can't be reached, a purchase waits for you instead of going through.
- **The model never invents prices or links.** It is told so, and the rulebook rejects anything off your lists anyway.
- **Rate limits are waits, billing refusals are fallbacks.** A `429` retries with backoff; a `402` moves to the next model.

## Verify it yourself

```sh
npm test                    # 11 tests: the rulebook and the agent loop
npm run dev                 # http://localhost:8080 with a scripted model, no keys needed
```

On the Sprite (after `sprite login`):

```sh
sprite exec -s nuntio-allowance -- sprite-env services list                         # the agent, running
sprite exec -s nuntio-allowance -- curl -s https://api.sprites.dev/v1/gateway/list  # its connectors, no keys
sprite exec -s nuntio-allowance -- curl -s localhost:8080/api/state                 # rules, receipts, what's waiting
sprite proxy -s nuntio-allowance 8080                                               # then open http://localhost:8080/app
```

## Run it on your own Sprite

```sh
curl https://sprites.dev/install.sh | bash && sprite login
# Fly.io dashboard → Sprites → Connectors: add Ollama Cloud and TypeSafeAI
# (optional: Apify, Pinecone, Box, or any OpenAI-compatible API as a Custom API);
# on each, Access → Name Prefix: nuntio
./setup-sprite.sh                  # creates the Sprite, clones this repo, runs the tests there, starts the service
sprite proxy -s nuntio-allowance 8080
```

Reads are public; asking, approving, declining and changing rules need the owner's key, kept in
`~/.allowance-owner-key` on the Sprite (or `OWNER_KEY`). Open the dashboard as `/app#key=<key>` once, or paste it in the sidebar.

## Honest limits

- **Purchases run in test mode.** They are recorded and counted against your budget; no card is charged.
  Real single-use cards come next through the Link Agent Payments connector (US and Canada).
- **Apify, Pinecone and Box are written in but were not connected** for the demo. The page marks them
  "not connected", and the model is only offered tools whose connector is present.
- **One owner, one Sprite.** Approvals and budgets are per agent; there is no multi-user account. Anyone can read
  what the agent did; only the owner's key can make it act.

## Files

| File | What it is |
| --- | --- |
| `server.mjs` | The rulebook (`decide`), Jev's intent check, the agent loop with the model fallback chain, actions, receipts, the HTTP API and static serving |
| `public/landing.html` · `public/index.html` | The landing page (`/`) and the agent's dashboard (`/app`) |
| `public/style.css` · `public/dither.js` | Design tokens and the ordered-dither pixel art |
| `test.mjs` | 11 tests: the rulebook and the agent loop |
| `setup-sprite.sh` | Create the Sprite, deploy, test there, start the service |
| `site/` | The public site at nuntio.finance: Next.js 16, the landing page with animated 3D art, email sign-in (Privy) at `/start`, the live dashboard at `/app`, and an `/api` proxy to the Sprite that checks the sign-in and logs daily use in Postgres |
| `film/` | The demo film and the landing page's 3D art in code (Remotion + three.js), and the recorder that drives the live page |
| `docs/proof/` | Every measurement on this page, as raw files |

## Where it comes from

The idea comes from [Nuntio](https://nuntio.finance), my Monad Metropolis project: shared spending
accounts where every spender, human or AI, is held to the same onchain rules. **This repository is
new code written during Hacksgiving week.** It takes that idea off the blockchain and into a personal
agent on a Sprite, and adds what Nuntio never had: a second, independent check on intent.

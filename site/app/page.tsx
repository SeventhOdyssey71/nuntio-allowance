import Image from "next/image";
import Link from "next/link";
import {Dither} from "./components/Dither";
import {AnimatedArt} from "./components/AnimatedArt";
import {Clock} from "./components/Clock";
import {Logo} from "./components/Logo";
import hero from "../public/art/hero.png";
import gates from "../public/art/gates.png";
import receipts from "../public/art/receipts.png";
import dashboard from "../public/art/dashboard.jpg";
import "./landing.css";

const REPO = "https://github.com/SeventhOdyssey71/nuntio-allowance";
const DEMO = "https://github.com/SeventhOdyssey71/nuntio-allowance/releases/download/v1.0/allowance-demo.mp4";
const PROOF = `${REPO}/tree/main/docs/proof`;

const DECISIONS = [
  {what: "$18 book, asked for", jev: 98, verdict: "allowed"},
  {what: "$399 headphones", jev: 96, verdict: "waits"},
  {what: "$12 swap for a notebook", jev: 2, verdict: "waits"},
  {what: "$399 when $18 was asked", jev: 1, verdict: "waits"},
];

const STRIP = [
  ["Fly.io Sprites", "its home"],
  ["Ollama Cloud", "proposes"],
  ["Jev · TypeSafeAI", "checks intent"],
  ["Kimi", "backup model"],
  ["Your rules", "decide"],
];

const STACK = [
  {name: "Fly.io Sprite", text: "Rules, receipts and notes persist; it sleeps when idle.", on: true},
  {name: "Ollama Cloud", text: "gpt-oss:120b proposes every action.", on: true},
  {name: "Jev · TypeSafeAI", text: "Scores each action against your words.", on: true},
  {name: "Kimi", text: "Takes over when a provider refuses.", on: true},
  {name: "Apify", text: "Researches real prices, once connected.", on: false},
  {name: "Pinecone · Box", text: "Memory and statements, once connected.", on: false},
];

const NUMBERS = [
  {big: <>1.71<em>s</em></>, text: "from request to receipt for a live purchase on the Sprite", href: `${PROOF}/live-purchase-timed.json`},
  {big: <>98<em>%</em></>, text: "Jev on the purchase you asked for", href: `${PROOF}/jev-measurements.jsonl`},
  {big: <>2<em>%</em></>, text: "Jev on a $12 swap that sits inside every limit, so it waits", href: `${PROOF}/jev-measurements.jsonl`},
  {big: <>0</>, text: "API keys on the Sprite: every service goes through a connector", href: `${PROOF}/connectors.json`},
  {big: <>$500</>, text: "hard limit that no approval can lift", href: `${REPO}#how-it-decides`},
  {big: <>11<em>/11</em></>, text: "tests passing, including the agent loop itself", href: `${PROOF}/tests.txt`},
];

const FAQ = [
  ["Does it spend real money?", "Not yet. Purchases run in test mode: they are recorded and counted against your budget, and no card is charged. Real single-use cards come next through the Link Agent Payments connector."],
  ["What is Jev?", "A decision model by TypeSafeAI. Instead of chatting, it answers a typed question with a probability. Allowance asks it one thing about every purchase, page and issue: is this what the owner asked for? Under 60%, the action waits for you."],
  ["Where does the agent run?", "On a Fly.io Sprite, a persistent Linux computer that sleeps when idle. This site is a Next.js app that shows what the agent does and forwards the owner’s requests to it."],
  ["Can the model change its own rules?", "No. The rules live in code the model never sees, and the model is not offered a tool that edits them. Only the owner’s key can change them, and every change leaves a receipt."],
  ["Who can use the live agent?", "Anyone can read everything it did. Sign in with your email and you can ask it for things, 10 a day. Approving what waits and changing the rules stay with its owner."],
  ["Can I run my own?", "Yes. Clone the repository, connect Ollama Cloud and TypeSafeAI in your Fly.io organization, and run the setup script. It creates the Sprite, runs the tests there and starts the agent."],
];

export default function Landing() {
  return (
    <div className="landing">
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <div className="wrap">
          <Link className="home" href="/"><Logo sub="Allowance" /></Link>
          <nav aria-label="Main">
            <a className="hide-sm" href="#how">How it works</a>
            <a className="hide-sm" href="#numbers">Proof</a>
            <a className="hide-sm" href="#faq">FAQ</a>
            <a className="hide-sm" href={REPO}>GitHub</a>
            <Link className="btn" href="/start">Open the agent</Link>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="wrap">
            <div>
              <span className="eyebrow"><i />A personal agent with an allowance</span>
              <h1>Your agent can spend. <em>Your rules decide.</em></h1>
              <p className="sub">Ask for things in plain words. A rulebook the model can’t see decides every action, and Jev checks it’s what you actually asked for. Anything else waits for you, and every action leaves a receipt.</p>
              <div className="ctas">
                <Link className="btn blue" href="/start">Open the live agent</Link>
                <a className="btn ghost" href={DEMO}>Watch the 45 s demo</a>
              </div>
              <div className="meta"><span>Runs on a Fly.io Sprite</span><span>0 keys on the Sprite</span><span>Hacksgiving 2026</span></div>
            </div>
            <AnimatedArt video="/art/loops/hero-loop.mp4" className="hero-art"><Image className="art" src={hero} alt="The Nuntio mark standing on a Sprite, with connectors orbiting and rule cards floating around it" loading="eager" sizes="(max-width: 900px) 58vw, 600px" /></AnimatedArt>
          </div>
        </section>

        <section className="strip" aria-label="What it runs on">
          <div className="wrap">
            <div className="lead-cell">Built on</div>
            {STRIP.map(([b, s]) => <div className="cell" key={b}><b>{b}</b><span>{s}</span></div>)}
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sec-head"><span className="eyebrow"><i />The problem</span><h2>Agents can act now. Something has to say no.</h2>
              <p className="sub">The moment a personal agent can buy, read and post for you, its limits matter more than its intelligence. Most agents keep those limits in the prompt.</p></div>
            <div className="cards3">
              <div><span className="num">01</span><span className="tag pink">Suggestion</span><h3>A prompt is not a rule.</h3><p>“Never spend more than $25” in a system prompt is advice the model can misread, forget or be talked out of.</p></div>
              <div><span className="num">02</span><span className="tag sun">Drift</span><h3>Inside the limits isn’t enough.</h3><p>A model that swaps your $12 notebook for $12 headphones breaks no budget. It just does something you didn’t ask for.</p></div>
              <div><span className="num">03</span><span className="tag blue">After the fact</span><h3>You find out later.</h3><p>Without a receipt for every action, you learn what your agent did when the bill arrives.</p></div>
            </div>
          </div>
        </section>

        <section className="sec mist" id="how">
          <div className="wrap split">
            <AnimatedArt video="/art/loops/gates-loop.mp4"><Image className="art" src={gates} alt="A track with two gates: a black gate for the rulebook and a pink gate for Jev. A blue coin has passed both; a yellow coin is held at the second gate." sizes="(max-width: 900px) 92vw, 600px" /></AnimatedArt>
            <div>
              <span className="eyebrow"><i />How it works</span>
              <h2>Two gates the model can’t talk past.</h2>
              <ol className="steps">
                <li><span className="n">01</span><div><b>The agent proposes</b><p>Ollama Cloud reads your request and picks a tool: buy, read a page, research, remember, save a statement.</p></div></li>
                <li><span className="n">02</span><div><b><span className="dot" style={{background: "#141414"}} />Your rules decide</b><p>Caps, daily budgets, approved merchants and a reading list, checked in plain code. Over a limit, it waits.</p></div></li>
                <li><span className="n">03</span><div><b><span className="dot" style={{background: "var(--color-pink)"}} />Jev checks intent</b><p>A decision model scores whether the action matches your words. Under 60%, it waits, even inside every limit.</p></div></li>
                <li><span className="n">04</span><div><b><span className="dot" style={{background: "var(--color-brand)"}} />It runs, with a receipt</b><p>Allowed actions run once and leave a receipt on the Sprite’s disk. Everything else lands in front of you.</p></div></li>
              </ol>
            </div>
          </div>
        </section>

        <section className="os" aria-labelledby="os-title">
          <div className="wrap">
            <span className="eyebrow"><i />Measured live</span>
            <h2 id="os-title">Real decisions, real scores.</h2>
            <p className="sub">Each score was measured through the TypeSafeAI connector from inside the Sprite, on jev-1.14.0.</p>
            <div className="os-frame">
              <Dither cell={5} blobs={[[0.12, 0.92, 0.42], [0.92, 0.62, 0.5], [0.55, 1.1, 0.3]]} />
              <div className="os-tag">ALLOWANCE.OS1</div>
              <div className="win w-rules"><div className="bar"><span>RULEBOOK</span><span>■</span></div><div className="body"><span className="big">RULES</span><br />cap a purchase $25<br />purchases $50 a day<br />hard limit $500<br /><span className="chip-tag">+press.stripe.com</span> <span className="chip-tag">+bookshop.org</span></div></div>
              <div className="win w-jev"><div className="bar"><span>JEV</span><span>TYPESAFEAI</span></div><div className="body"><span className="big">INTENT</span><br />“is this what the owner asked for?”<br />under 60% → waits for you</div></div>
              <div className="win w-clock"><div className="bar"><span>Clock Tool 1.1</span><span>■</span></div><div className="body"><Clock /></div></div>
              <div className="win w-table"><div className="bar"><span>DECISIONS · MEASURED LIVE</span><span>jev-1.14.0</span></div><div className="body">
                {DECISIONS.map((d) => (
                  <div className="trow" key={d.what}>
                    <span><span className="chip-tag">{d.what}</span></span>
                    <span>Jev {d.jev}%</span>
                    <span className="slider" aria-hidden="true"><i style={{insetInlineStart: `${Math.max(1, d.jev - 2)}%`}} /></span>
                    <span className="v">{d.verdict}</span>
                  </div>
                ))}
              </div></div>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sec-head"><span className="eyebrow"><i />Two checks</span><h2>Your rules catch “too much”. Jev catches “not what I asked for”.</h2></div>
            <div className="compare">
              <div>
                <div className="head"><span className="sw" style={{background: "#141414"}} /><h3>The rulebook</h3></div>
                <p className="note">Plain code. The model never sees it as a choice.</p>
                <ul>
                  <li><span>$18 book at an approved merchant</span><span className="ok">allowed</span></li>
                  <li><span>$399 headphones, over the $25 cap</span><span className="wait">waits</span></li>
                  <li><span>A site off your reading list</span><span className="wait">waits</span></li>
                  <li><span>$501 with your approval</span><span className="wait">refused</span></li>
                </ul>
              </div>
              <div>
                <div className="head"><span className="sw" style={{background: "var(--color-pink)"}} /><h3>Jev, the intent check</h3></div>
                <p className="note">A probability that the action is what you asked for.</p>
                <ul>
                  <li><span>The book you asked for · 98%</span><span className="ok">allowed</span></li>
                  <li><span>$12 headphones for a $12 notebook · 2%</span><span className="wait">waits</span></li>
                  <li><span>$399 headphones for an $18 book · 1%</span><span className="wait">waits</span></li>
                  <li><span>Jev unreachable on a purchase</span><span className="wait">waits</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="sec mist">
          <div className="wrap split rev">
            <AnimatedArt video="/art/loops/receipts-loop.mp4"><Image className="art" src={receipts} alt="A fanned stack of receipts with an approval card floating above it" sizes="(max-width: 900px) 92vw, 600px" /></AnimatedArt>
            <div>
              <span className="eyebrow"><i />Approvals and receipts</span>
              <h2>Nothing happens behind your back.</h2>
              <ol className="steps">
                <li><span className="n">→</span><div><b>Everything held lands in front of you</b><p>With every reason listed: the cap it passed, the merchant you haven’t approved, Jev’s score.</p></div></li>
                <li><span className="n">→</span><div><b>An approval runs once</b><p>It is checked again before it runs, waives your limits but never the $500 hard limit, and can’t be pressed twice.</p></div></li>
                <li><span className="n">→</span><div><b>Every action leaves a receipt</b><p>What it was, what it cost, who decided it. Rules, receipts and notes persist on the Sprite through every sleep.</p></div></li>
              </ol>
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap">
            <div className="sec-head"><span className="eyebrow"><i />Built the Sprites way</span><h2>Credentials out of the computer. Authority out of the model.</h2>
              <p className="sub">The agent finds its connectors at startup through the Sprites gateway. No API key exists on the Sprite or in the code, not even a connection ID.</p></div>
            <div className="keys">
              <div><span className="eyebrow"><i />1 · Discover</span><code>GET api.sprites.dev/v1/gateway/list</code><p>The Sprite asks which connectors it may use. The gateway knows it by its Fly.io identity.</p></div>
              <div><span className="eyebrow"><i />2 · Call</span><code>POST …/gateway/typesafe/&lt;id&gt;/v1/systemone</code><p>Calls go through the gateway, which attaches the key held in your organization.</p></div>
              <div><span className="eyebrow"><i />3 · Scope</span><code>access_policy: {"{"} name_prefix: "nuntio" {"}"}</code><p>Each connector is deny-by-default and shared only with Sprites named nuntio.</p></div>
            </div>
            <div className="stackgrid">
              {STACK.map((s) => <div key={s.name}><b className={s.on ? "on" : "off"}>{s.name}</b><span>{s.text}</span></div>)}
            </div>
          </div>
        </section>

        <section className="numbers" id="numbers">
          <div className="wrap">
            <span className="eyebrow"><i />Proof</span>
            <h2>Every number, measured. Every claim, a file.</h2>
            <div className="ngrid">
              {NUMBERS.map((n, i) => <div key={i}><b>{n.big}</b><span>{n.text}</span><a href={n.href}>See the proof</a></div>)}
            </div>
          </div>
        </section>

        <section className="sec">
          <div className="wrap split">
            <div>
              <span className="eyebrow"><i />The live agent</span>
              <h2>Watch it work, in the open.</h2>
              <p className="sub">The dashboard shows the agent’s rules, what’s waiting for its owner, the connectors it can reach and the receipt for everything it did. Anyone can read it; only the owner can make it act.</p>
              <div className="ctas" style={{display: "flex", gap: 10, marginTop: 28, flexWrap: "wrap"}}>
                <Link className="btn" href="/app">Open the dashboard</Link>
                <a className="btn ghost" href={REPO}>Read the code</a>
              </div>
            </div>
            <div className="shot"><Image src={dashboard} alt="The Allowance dashboard: ask your agent, the run log, receipts, what’s waiting, connectors and rules" sizes="(max-width: 900px) 92vw, 600px" /></div>
          </div>
        </section>

        <section className="sec" id="faq">
          <div className="wrap split" style={{alignItems: "start"}}>
            <div><span className="eyebrow"><i />Questions</span><h2>Good questions, straight answers.</h2></div>
            <div className="faq">
              {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>

        <section className="cta" aria-labelledby="cta-title">
          <Dither cell={6} blobs={[[0.8, 0.5, 0.5], [0.4, 1.1, 0.35]]} />
          <div className="wrap">
            <h2 id="cta-title">Give your agent an allowance.</h2>
            <p>Open the live agent, read every decision it made, or run your own on a Sprite in minutes.</p>
            <div className="ctas">
              <Link className="btn" href="/start">Open the live agent</Link>
              <a className="btn ghost" href={REPO}>Run your own</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <div className="cols">
            <div className="about"><Logo sub="Allowance" /><p>A personal agent with an allowance. The agent proposes, your rules decide, and Jev checks it’s what you meant.</p></div>
            <div><h3>Product</h3><ul><li><Link href="/app">Live agent</Link></li><li><a href={DEMO}>Demo film</a></li><li><a href="#how">How it works</a></li><li><a href="#faq">FAQ</a></li></ul></div>
            <div><h3>Build</h3><ul><li><a href={REPO}>GitHub</a></li><li><a href={PROOF}>Proof files</a></li><li><a href={`${REPO}#run-it-on-your-own-sprite`}>Run your own</a></li><li><a href={`${REPO}/releases/tag/v1.0`}>Release v1.0</a></li></ul></div>
            <div><h3>Built on</h3><ul><li><a href="https://sprites.dev">Fly.io Sprites</a></li><li><a href="https://ollama.com">Ollama Cloud</a></li><li><a href="https://typesafe.ai">TypeSafeAI</a></li><li><a href="https://fly.io/hacksgiving/">Hacksgiving 2026</a></li></ul></div>
          </div>
          <svg className="word" viewBox="0 0 1000 230" aria-hidden="true" focusable="false"><text x="-12" y="205" fontSize="300" letterSpacing="-18">nuntio</text></svg>
          <div className="base"><span>Built for Fly.io Hacksgiving 2026. Purchases run in test mode: no card is charged.</span><a href={REPO}>github.com/SeventhOdyssey71/nuntio-allowance</a></div>
        </div>
      </footer>
    </div>
  );
}

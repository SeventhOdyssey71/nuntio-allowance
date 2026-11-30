import Link from "next/link";
import {Dither} from "./components/Dither";
import {Clock} from "./components/Clock";
import {Mark} from "./components/Mark";
import "./landing.css";

const REPO = "https://github.com/SeventhOdyssey71/nuntio-allowance";
const DEMO = "https://github.com/SeventhOdyssey71/nuntio-allowance/releases/download/v1.0/allowance-demo.mp4";

const DECISIONS = [
  {what: "$18 book, asked for", jev: 98, verdict: "allowed"},
  {what: "$399 headphones", jev: 96, verdict: "waits"},
  {what: "$12 swap for a notebook", jev: 2, verdict: "waits"},
  {what: "$399 when $18 was asked", jev: 1, verdict: "waits"},
];

const STACK = [
  {label: "Home", name: "Fly.io Sprite", text: "Rules, receipts and notes persist. It sleeps when idle."},
  {label: "Proposes", name: "Ollama Cloud", text: "gpt-oss:120b. Kimi takes over if a provider refuses."},
  {label: "Checks intent", name: "Jev · TypeSafeAI", text: "Every purchase, page and issue, scored against your words."},
  {label: "Researches", name: "Apify", text: "Real prices and pages before buying, once connected."},
  {label: "Remembers", name: "Pinecone", text: "Receipts and notes, searchable by meaning, once connected."},
  {label: "Keeps statements", name: "Box", text: "A dated statement of everything it did, once connected."},
];

export default function Landing() {
  return (
    <div className="landing">
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <Link className="brand" href="/"><Mark />ALLOWANCE</Link>
        <nav aria-label="Main">
          <a className="hide-sm" href="#how">How it decides</a>
          <a className="hide-sm" href="#stack">Stack</a>
          <a href={REPO}>GitHub</a>
          <Link className="btn" href="/app">Open the agent</Link>
        </nav>
      </header>

      <main id="main">
        <section className="hero">
          <div className="rail" aria-hidden="true"><span>ALLOWANCE · FLY.IO SPRITE · HACKSGIVING 2026</span></div>
          <div className="hero-inner">
            <span className="label">A personal agent with an allowance</span>
            <h1>The agent proposes. Your rules decide.</h1>
            <p className="lead">Ask for things in plain words. A rulebook the model can’t see decides each action, and Jev checks it’s what you actually asked for. Anything else waits for you. Every action leaves a receipt.</p>
            <div className="bigl"><Link href="/app">Open the agent</Link><a href={DEMO}>Watch the demo</a></div>
          </div>
        </section>

        <section className="os" aria-label="How a request is decided">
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
                  <span className="slider"><i style={{insetInlineStart: `${Math.max(1, d.jev - 2)}%`}} /></span>
                  <span className="v">{d.verdict}</span>
                </div>
              ))}
            </div></div>
          </div>
        </section>

        <section className="grid" id="how" aria-labelledby="how-title">
          <h2 id="how-title" className="sr">How it decides</h2>
          <div><span className="label">01 · Ollama Cloud</span><h3>The agent proposes</h3><p>It thinks and picks a tool: buy, read a page, research, remember, save a statement. It never decides.</p></div>
          <div><span className="label">02 · Code</span><h3>Your rules decide</h3><p>Caps, daily budgets, approved merchants, a reading list. A $500 hard limit no approval can lift.</p></div>
          <div><span className="label">03 · Jev</span><h3>Jev checks intent</h3><p>A decision model scores whether the action matches your words. Under 60% waits, even inside every limit.</p></div>
        </section>

        <section id="stack">
          <div className="sec-head"><h2>Every key stays in a connector.</h2><p>The Sprite never sees a credential. It calls each service through the Sprites gateway, which holds the key in your Fly.io organization.</p></div>
          <div className="stack">
            {STACK.map((s) => <div key={s.name}><span className="label">{s.label}</span><div><b>{s.name}</b><br /><span>{s.text}</span></div></div>)}
          </div>
        </section>

        <section className="closing">
          <div><h2>Sprites keep credentials out of the computer. Allowance keeps authority out of the model.</h2></div>
          <div aria-hidden="true"><Dither cell={6} blobs={[[0.75, 0.55, 0.55], [0.2, 1.0, 0.35]]} style={{position: "absolute", inset: 0}} /></div>
        </section>
      </main>

      <footer>
        <span>Built for Hacksgiving 2026 on Fly.io Sprites. Purchases run in test mode: no card is charged.</span>
        <a href={REPO}>github.com/SeventhOdyssey71/nuntio-allowance</a>
      </footer>
    </div>
  );
}

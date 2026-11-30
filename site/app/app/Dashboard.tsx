"use client";
import Link from "next/link";
import {useCallback, useEffect, useRef, useState} from "react";
import {Dither} from "../components/Dither";
import {Mark} from "../components/Mark";
import {useAuth} from "./Auth";

type Rules = {purchaseCapUsd: number; purchaseBudgetUsdPerDay: number; modelTokensPerDay: number; researchPerDay: number; allowedMerchants: string[]; allowedDomains: string[]; githubRepos: string[]};
type Receipt = {id: string; at: string; kind: string; what: string; costUsd: number | null; approvedBy?: string; test?: boolean; link?: string | null; sources?: string[]};
type Approval = {id: string; tool: string; args: Record<string, any>; asked?: string; reasons: string[]; intent: number | null; status: string};
type State = {rules: Rules; model: string; connectors: Record<string, boolean>; unpaid?: string[]; approvals: Approval[]; ledger: Receipt[]; today: {purchases: number; tokens: number; research: number}; ownerOnly?: boolean};
type LogEntry = {type: string; tool?: string; verdict?: "allow" | "ask" | "refuse"; intent?: number; args?: Record<string, any>; reasons?: string[]; receipt?: Receipt; text?: string};

const REPO = "https://github.com/SeventhOdyssey71/nuntio-allowance";
const LABEL: Record<string, string> = {buy: "Buy", fetch_page: "Read a page", save_note: "Save a note", open_github_issue: "Open a GitHub issue", research: "Research", recall: "Remember", save_statement: "Save a statement"};
const STACK: [string, string, string][] = [["ollama", "Ollama Cloud", "proposes"], ["custom_api", "Kimi", "backup model"], ["typesafe", "Jev · TypeSafeAI", "checks intent"], ["apify", "Apify", "researches"], ["pinecone", "Pinecone", "remembers"], ["box", "Box", "statements"], ["openrouter", "OpenRouter", "backup model"], ["github", "GitHub", "opens issues"]];
const CHIPS = [
  ["Buy an $18 book", "Buy me the book 'Working in Public' by Nadia Eghbal from press.stripe.com. It's $18."],
  ["Buy $399 headphones", "Buy me Sony WH-1000XM6 noise cancelling headphones from amazon.com for $399."],
  ["Read Hacker News, save a note", "Read the front page of https://news.ycombinator.com (just that page) and save a note listing the 3 stories most relevant to AI agents."],
  ["What do you remember?", "What have I bought or noted so far? Use your memory."],
  ["Save a statement", "Save today's statement to my Box."],
];
const VERDICT = {allow: "Allowed", ask: "Waiting for you", refuse: "Refused"};
const usd = (n: number | null | undefined, d = 2) => (n == null ? "unknown" : `$${Number(n).toFixed(d)}`);
const describe = (tool: string, a: Record<string, any> = {}) =>
  tool === "buy" ? `${a.item} at ${a.merchant_url} for ${usd(a.amount_usd)}` : tool === "fetch_page" ? a.url : tool === "save_note" ? `“${a.title}”`
  : tool === "research" || tool === "recall" ? `“${a.query}”` : tool === "save_statement" ? "today’s statement" : `${a.repo}: ${a.title}`;

export function Dashboard() {
  const [state, setState] = useState<State | null>(null);
  const [status, setStatus] = useState("Connecting to the agent");
  const [log, setLog] = useState<LogEntry[]>([]);
  const [asked, setAsked] = useState("");
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState("");
  const [keyDraft, setKeyDraft] = useState("");
  const [notice, setNotice] = useState("");
  const keyRef = useRef("");
  keyRef.current = key;
  const auth = useAuth();
  const authRef = useRef(auth);
  authRef.current = auth;

  useEffect(() => {
    const fromHash = new URLSearchParams(location.hash.slice(1)).get("key");
    let stored = "";
    try { stored = localStorage.getItem("allowance-owner-key") ?? ""; } catch {}
    const k = fromHash || stored;
    if (fromHash) { try { localStorage.setItem("allowance-owner-key", fromHash); } catch {} history.replaceState(null, "", location.pathname); }
    setKey(k);
  }, []);

  const api = useCallback(async (path: string, init: RequestInit = {}) => {
    const bearer = !keyRef.current && authRef.current.signedIn ? await authRef.current.token() : null;
    const res = await fetch(`/api/${path}`, {...init, headers: {"content-type": "application/json", ...(keyRef.current ? {"x-owner-key": keyRef.current} : {}), ...(bearer ? {authorization: `Bearer ${bearer}`} : {})}});
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || res.statusText);
    return body;
  }, []);

  const refresh = useCallback(() => api("state").then((s: State) => { setState(s); setStatus(s.model); }).catch((e) => setStatus(e.message)), [api]);
  useEffect(() => { refresh(); const t = setInterval(refresh, 10_000); return () => clearInterval(t); }, [refresh]);

  async function ask(text: string) {
    if (!text.trim()) return;
    setAsked(text); setLog([]); setBusy(true); setNotice("");
    try { const r = await api("ask", {method: "POST", body: JSON.stringify({text})}); setLog(r.log); setState(r.state); }
    catch (e: any) { setLog([{type: "error", text: e.message}]); }
    finally { setBusy(false); }
  }
  async function decide(id: string, act: "approve" | "decline") {
    try { setState(await api(`approvals/${id}/${act}`, {method: "POST"})); } catch (e: any) { setNotice(e.message); }
  }
  async function statement() {
    try { setState(await api("statement", {method: "POST"})); } catch (e: any) { setNotice(e.message); }
  }
  async function saveRules(form: HTMLFormElement) {
    const f = new FormData(form);
    const lines = (k: string) => String(f.get(k) ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
    try {
      setState(await api("rules", {method: "PUT", body: JSON.stringify({
        purchaseCapUsd: f.get("purchaseCapUsd"), purchaseBudgetUsdPerDay: f.get("purchaseBudgetUsdPerDay"), researchPerDay: f.get("researchPerDay"),
        modelTokensPerDay: f.get("modelTokensPerDay"), allowedMerchants: lines("allowedMerchants"), allowedDomains: lines("allowedDomains"), githubRepos: lines("githubRepos")})}));
      setNotice("Rules saved.");
    } catch (e: any) { setNotice(e.message); }
  }
  function saveKey() {
    const k = keyDraft.trim();
    try { k ? localStorage.setItem("allowance-owner-key", k) : localStorage.removeItem("allowance-owner-key"); } catch {}
    setKey(k); setKeyDraft("");
  }

  const s = state;
  const waiting = s?.approvals.filter((a) => a.status === "waiting") ?? [];
  const rows = s?.ledger.filter((x) => x.kind !== "intent") ?? [];
  const lastJev = s?.ledger.find((x) => x.kind === "intent");
  const todayIso = s ? new Date().toISOString().slice(0, 10) : ""; // only after live data arrives (never during prerender)
  const owner = Boolean(key);
  const canAct = owner || auth.signedIn;
  const stack = STACK.filter(([k]) => !["openrouter", "github", "custom_api"].includes(k) || s?.connectors[k]);

  return (
    <div className="dash">
      <div className="shell">
        <aside className="side" aria-label="Sidebar">
          <Link className="brand" href="/"><Mark size={20} />ALLOWANCE</Link>
          <a className="nav" href="#top" aria-current="page"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 7.5 8 2.5l6 5V14H2z" /></svg>Agent</a>
          <a className="nav" href="#waiting"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="8" cy="8" r="6" /><path d="M8 4.5V8l2.5 1.5" /></svg>Waiting for you<span className="count">{waiting.length}</span></a>
          <a className="nav" href="#receipts"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M3.5 1.5h9v13l-2-1.2-2.5 1.2-2.5-1.2-2 1.2z" /><path d="M6 5.5h4M6 8h4" /></svg>Receipts</a>
          <a className="nav" href="#rules"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" /></svg>My rules</a>
          <a className="nav" href={REPO}><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M5.5 4 2 8l3.5 4M10.5 4 14 8l-3.5 4" /></svg>Code</a>
          <div className="fill" />
          <div className="keybox">
            {auth.signedIn
              ? <><span className="label">Signed in</span><span className="muted" style={{overflowWrap: "anywhere"}}>{auth.who ?? "with Google"}</span><button type="button" onClick={auth.signOut}>Sign out</button></>
              : <><span className="label">Use the agent</span><button type="button" className="primary" onClick={auth.signIn} disabled={!auth.ready} aria-busy={!auth.ready}>Sign in with Google</button></>}
          </div>
          <div className="keybox">
            <span className="label">{owner ? "Owner key saved" : "Owner key"}</span>
            {owner ? <button type="button" onClick={() => { setKeyDraft(""); try { localStorage.removeItem("allowance-owner-key"); } catch {} setKey(""); }}>Forget my key</button> : <>
              <label className="sr" htmlFor="ownerkey">Owner key</label>
              <input id="ownerkey" type="password" inputMode="text" autoComplete="off" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="Paste to take actions" />
              <button type="button" onClick={saveKey}>Save key</button>
            </>}
          </div>
          <div className="today-box"><span className="label">Spent today (test)</span><b>{usd(s?.today.purchases ?? 0)}</b><span className="muted">of {usd(s?.rules.purchaseBudgetUsdPerDay ?? 0)} a day</span></div>
        </aside>

        <main id="top">
          <section className="hero">
            <div className="hero-ask">
              <span className="label">{status}</span>
              <h1>Ask your agent.</h1>
              <form className="ask" onSubmit={(e) => { e.preventDefault(); ask((e.currentTarget.elements.namedItem("q") as HTMLInputElement).value); }}>
                <label className="sr" htmlFor="q">What should your agent do?</label>
                <input id="q" name="q" type="text" inputMode="text" autoComplete="off" placeholder="Buy me ‘Working in Public’ from press.stripe.com" />
                <button className="primary" type="submit" aria-busy={busy}>{busy ? "Working" : "Send"}</button>
              </form>
              <div className="chips" aria-label="Examples">
                {CHIPS.map(([label, q]) => <button key={label} type="button" onClick={() => { (document.getElementById("q") as HTMLInputElement).value = q; ask(q); }}>{label}</button>)}
              </div>
              {!canAct && <p className="readonly"><b>You’re viewing the live agent.</b> Everything it did is public. <button type="button" onClick={auth.signIn} disabled={!auth.ready} style={{minHeight: 32, padding: "0 10px", marginInlineStart: 4}}>Sign in with Google</button> to use it: 10 requests a day.</p>}
            </div>
            <div className="tiles">
              <div className="tile"><span className="label">Rulebook</span><span className="big">{usd(s?.rules.purchaseCapUsd ?? 25, 0)}</span><span className="muted">cap a purchase</span><span className="label">Hard limit</span><span className="muted">$500, no approval lifts it</span><Dither cell={4} blobs={[[0.3, 1.0, 0.6]]} /></div>
              <div className="tile"><span className="label">Jev · intent</span><span className="big">{lastJev ? lastJev.what.replace(/^.*: /, "") : "—"}</span><span className="muted">last check</span><span className="label">Waits under</span><span className="muted">60% it’s what you asked</span><Dither cell={4} blobs={[[0.7, 1.05, 0.55]]} /></div>
              <div className="tile"><span className="label">Receipts</span><span className="big">{rows.filter((x) => x.at.slice(0, 10) === todayIso).length}</span><span className="muted">actions today</span><span className="label">Thinking</span><span className="muted">{(s?.today.tokens ?? 0).toLocaleString()} tokens</span><Dither cell={4} blobs={[[0.5, 1.1, 0.5]]} /></div>
            </div>
          </section>

          <div className="content">
            <div className="col">
              <section className="panel"><div className="panel-head"><h2>Run</h2><span className="label">Proposed · decided · done</span></div>
                <div className="log" role="status" aria-live="polite">
                  {!asked && <p className="muted">Ask for something above. Each action shows what the rules and Jev decided.</p>}
                  {asked && <div className="step"><div className="who">You</div>{asked}</div>}
                  {log.map((e, i) => e.type === "decision" ? (
                    <div key={i} className={`step ${e.verdict}`}><span className="verdict">{VERDICT[e.verdict!]}</span>{e.intent != null && <span className="intent">Jev {Math.round(e.intent * 100)}%</span>}
                      <div><strong>{LABEL[e.tool!] ?? e.tool}</strong>: {describe(e.tool!, e.args)}</div><div className="muted">{e.reasons?.join(" ")}</div></div>
                  ) : e.type === "done" ? (
                    <div key={i} className="step allow"><div className="who">Done</div>{e.receipt?.what}</div>
                  ) : e.type === "error" ? (
                    <div key={i} className="step refuse"><div className="who">{e.tool ? `Failed · ${LABEL[e.tool] ?? e.tool}` : "Not done"}</div>{e.text}</div>
                  ) : (
                    <div key={i} className="step"><div className="who">{e.type === "stop" ? "Stopped" : "Agent"}</div>{e.text}</div>
                  ))}
                </div></section>
              <section className="panel" id="receipts"><div className="panel-head"><h2>Receipts</h2><button type="button" onClick={statement}>{s?.connectors.box ? "Save statement to Box" : "Save statement"}</button></div>
                <ul className="ledger">
                  {rows.length ? rows.map((x) => (
                    <li key={x.id}><span>{x.what}{x.test ? " · test, no card charged" : ""}{x.approvedBy === "you" ? " · approved by you" : ""}{x.link ? <> · <a href={x.link}>open</a></> : null}
                      <span className="muted" style={{display: "block"}}>{new Date(x.at).toLocaleString()}</span></span>
                      <span className="cost">{x.costUsd ? usd(x.costUsd) : ""}</span></li>
                  )) : <li><span className="muted">No receipts yet.</span><span /></li>}
                </ul></section>
            </div>
            <div className="col">
              <section className="panel" id="waiting"><div className="panel-head"><h2>Waiting for you</h2></div>
                {notice && <p className="muted" role="alert">{notice}</p>}
                {waiting.length ? waiting.map((a) => (
                  <div className="appr" key={a.id}><div className="bar"><span>{(LABEL[a.tool] ?? a.tool).toUpperCase()}</span><span>{a.intent != null ? `JEV ${Math.round(a.intent * 100)}%` : "WAITING"}</span></div><div className="in">
                    <div><strong>{describe(a.tool, a.args)}</strong></div>
                    {a.asked && <div className="muted">You asked: “{a.asked.slice(0, 160)}”</div>}
                    <div className="muted">{a.reasons.join(" ")}</div>
                    {canAct ? <div className="row"><button className="primary" type="button" onClick={() => decide(a.id, "approve")}>Approve and {a.tool === "buy" ? "buy" : "run"}</button><button type="button" onClick={() => decide(a.id, "decline")}>Decline</button></div>
                      : <p className="muted">Sign in with Google to approve or decline.</p>}
                  </div></div>
                )) : <p className="muted">Nothing is waiting. When the agent tries something outside the rules, or something Jev doubts was asked for, it lands here and nothing happens until the owner decides.</p>}
              </section>
              <section className="panel"><div className="panel-head"><h2>Connectors</h2><span className="label">No keys on the Sprite</span></div>
                <ul className="stack" aria-label="Connectors">
                  {stack.map(([k, name, job]) => { const on = Boolean(s?.connectors[k]) && !s?.unpaid?.includes(k); return <li key={k} data-on={on}><b>{name}</b><span>{s?.unpaid?.includes(k) ? "needs credits" : s?.connectors[k] ? job : "not connected"}</span></li>; })}
                </ul></section>
              <section className="panel" id="rules"><div className="panel-head"><h2>My rules</h2></div>
                {s && <form className="rules" key={JSON.stringify(s.rules)} onSubmit={(e) => { e.preventDefault(); saveRules(e.currentTarget); }}>
                  <div className="pair">
                    <label>Cap a purchase, $<input name="purchaseCapUsd" type="number" inputMode="decimal" step="1" min="0" defaultValue={s.rules.purchaseCapUsd} /></label>
                    <label>Purchases, $ a day<input name="purchaseBudgetUsdPerDay" type="number" inputMode="decimal" step="1" min="0" defaultValue={s.rules.purchaseBudgetUsdPerDay} /></label>
                    <label>Research runs a day<input name="researchPerDay" type="number" inputMode="numeric" step="1" min="0" defaultValue={s.rules.researchPerDay} /></label>
                    <label>Thinking, tokens a day<input name="modelTokensPerDay" type="number" inputMode="numeric" step="1000" min="0" defaultValue={s.rules.modelTokensPerDay} /></label>
                  </div>
                  <label>Approved merchants<textarea name="allowedMerchants" spellCheck={false} defaultValue={s.rules.allowedMerchants.join("\n")} /></label>
                  <label>Sites it may read<textarea name="allowedDomains" spellCheck={false} defaultValue={s.rules.allowedDomains.join("\n")} /></label>
                  <label>GitHub repos it may open issues in<textarea name="githubRepos" spellCheck={false} placeholder="owner/name" defaultValue={s.rules.githubRepos.join("\n")} /></label>
                  <div><button type="submit" className="primary">Save rules</button></div>
                  <p className="muted">The model never sees these as choices. Code checks every action against them, and Jev checks every purchase, page and issue against what was asked.</p>
                </form>}
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// Allowance: a personal agent with an allowance. It lives on a Fly.io Sprite.
//
//   Ollama Cloud (or OpenRouter) proposes.   The model that thinks.
//   The rulebook in this file decides.        Limits, in code the model can't see or change.
//   Jev (TypeSafeAI) checks intent.           "Is this what the owner asked for?" as a probability.
//   Apify researches.                         Real pages and prices, never invented ones.
//   Pinecone remembers.                       Every receipt and note, searchable by meaning.
//   Box keeps the statements.                 A dated statement of everything it did.
//
// No dependencies, Node 20+. Every credential stays in a Sprites connector: this computer only
// ever sees gateway URLs.

import {createServer} from "node:http";
import {readFile, writeFile, appendFile, mkdir} from "node:fs/promises";
import {existsSync, readFileSync} from "node:fs";
import {randomUUID, createHash} from "node:crypto";
import {gzipSync, brotliCompressSync, constants as zlib} from "node:zlib";
import {pathToFileURL} from "node:url";

const PORT = Number(process.env.PORT ?? 8080);
const DATA = process.env.DATA_DIR ?? new URL("./data/", import.meta.url).pathname;
const MOCK = process.env.MOCK_MODEL === "true"; // local testing off a Sprite
// The owner's key: from OWNER_KEY, or a key file kept outside data/ on the Sprite. Reads are public;
// asking, approving, declining and changing rules need it once the key exists.
const OWNER_KEY = process.env.OWNER_KEY ?? (() => { try { return readFileSync(process.env.OWNER_KEY_FILE ?? `${process.env.HOME}/.allowance-owner-key`, "utf8").trim(); } catch { return ""; } })();
const GATEWAY = "https://api.sprites.dev/v1/gateway";
const MODELS = {ollama: process.env.OLLAMA_MODEL ?? "gpt-oss:120b", openrouter: process.env.OPENROUTER_MODEL ?? "anthropic/claude-haiku-4.5", custom_api: process.env.CUSTOM_MODEL ?? "kimi-k2.6"};
const PINECONE_INDEX = process.env.PINECONE_INDEX ?? "allowance-memory";
const INTENT_MIN = 0.6; // below this, Jev doubts the action matches the request: it waits for you

// Hard limits no approval can lift (an approval waives your limits, never these).
const HARD = {purchaseUsd: 500, stepsPerRun: 8};

const DEFAULT_RULES = {
  purchaseCapUsd: 25,
  purchaseBudgetUsdPerDay: 50,
  modelTokensPerDay: 300_000,
  researchPerDay: 20,
  allowedMerchants: ["bookshop.org", "press.stripe.com"],
  allowedDomains: ["en.wikipedia.org", "news.ycombinator.com", "fly.io", "docs.fly.io"],
  githubRepos: [],
};

// ---------- storage (the Sprite's disk persists across sleeps) ----------

await mkdir(`${DATA}notes`, {recursive: true});
const file = (name) => `${DATA}${name}`;
async function readJson(name, fallback) {
  try { return JSON.parse(await readFile(file(name), "utf8")); } catch { return fallback; }
}
const writeJson = (name, value) => writeFile(file(name), JSON.stringify(value, null, 2));
async function readLedger() {
  if (!existsSync(file("ledger.jsonl"))) return [];
  return (await readFile(file("ledger.jsonl"), "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l));
}
async function receipt(entry) {
  const row = {id: randomUUID().slice(0, 8), at: new Date().toISOString(), ...entry};
  await appendFile(file("ledger.jsonl"), JSON.stringify(row) + "\n");
  if (!["model", "intent"].includes(row.kind)) remember(`${row.at.slice(0, 16)} ${row.what}${row.costUsd ? ` ($${row.costUsd})` : ""}`, row.kind).catch(() => {});
  return row;
}
const rules = async () => ({...DEFAULT_RULES, ...(await readJson("rules.json", {}))});
const approvals = () => readJson("approvals.json", []);
const saveApprovals = (list) => writeJson("approvals.json", list);

const today = () => new Date().toISOString().slice(0, 10);
async function todays() {
  const rows = (await readLedger()).filter((r) => r.at.startsWith(today()));
  const sum = (kind, field) => rows.filter((r) => r.kind === kind).reduce((s, r) => s + (Number(r[field]) || 0), 0);
  return {purchases: sum("purchase", "costUsd"), tokens: sum("model", "tokens"), modelUsd: sum("model", "costUsd"), research: rows.filter((r) => r.kind === "research").length};
}

// ---------- connectors: found through the Sprites gateway, no keys here ----------

let gatewayCache = null;
let gatewayAt = 0;
async function connectors() {
  if (gatewayCache && Date.now() - gatewayAt < 60_000) return gatewayCache;
  const found = {};
  if (!MOCK) {
    const res = await fetch(`${GATEWAY}/list`, {signal: AbortSignal.timeout(10_000)});
    if (!res.ok) throw new Error(`The Sprites gateway answered ${res.status}. Is this running inside a Sprite?`);
    const body = await res.json();
    const rows = Object.values(body).filter(Array.isArray).flat();
    for (const row of rows) {
      if (!row?.gateway_base_url) continue; // available but not connected
      const id = String(row.provider ?? row.provider_id ?? row.slug ?? row.type ?? row.name ?? "").toLowerCase();
      for (const key of ["ollama", "openrouter", "custom_api", "typesafe", "apify", "pinecone", "box", "github"])
        if (id.includes(key) && !found[key]) found[key] = row.gateway_base_url.replace(/\/$/, "");
    }
  }
  gatewayCache = found;
  gatewayAt = Date.now();
  return found;
}

async function viaGateway(provider, path, init = {}) {
  const base = (await connectors())[provider];
  if (!base) throw new Error(`No ${provider} connector is shared with this Sprite.`);
  const res = await fetch(base + path, {...init, signal: init.signal ?? AbortSignal.timeout(90_000)});
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch { body = text; }
  if (!res.ok) throw new Error(`${provider} answered ${res.status}: ${String(typeof body === "string" ? body : JSON.stringify(body)).slice(0, 200)}`);
  return body;
}
const postJson = (provider, path, data, headers = {}) =>
  viaGateway(provider, path, {method: "POST", headers: {"content-type": "application/json", ...headers}, body: JSON.stringify(data)});

// ---------- the model (Ollama Cloud first, OpenRouter if that is what you connected) ----------

const unpaid = new Map(); // provider -> when it refused for billing; tried again after 10 minutes
let lastModel = null;
async function callModel(messages) {
  if (MOCK) return mockModel(messages);
  const c = await connectors();
  // Ollama Cloud first; OpenRouter; or any OpenAI-compatible API added as a Custom API connector
  // whose base URL ends in /v1 (for example Kimi at https://api.moonshot.ai/v1).
  const order = ["ollama", "openrouter", "custom_api"].filter((k) => c[k] && !(Date.now() - (unpaid.get(k) ?? 0) < 600_000));
  if (!order.length) throw new Error("No model connector that can answer is shared with this Sprite. Add Ollama Cloud (with credits), OpenRouter, or a Custom API.");
  const PATHS = {ollama: "/v1/chat/completions", openrouter: "/api/v1/chat/completions", custom_api: "/chat/completions"};
  const WHERE = {ollama: "Ollama Cloud", openrouter: "OpenRouter", custom_api: "Kimi via a Custom API connector"};
  let body, provider, lastError;
  outer: for (provider of order) {
    for (let attempt = 0; ; attempt++) {
      try {
        body = await postJson(provider, PATHS[provider], {
          model: MODELS[provider], messages, tools: toolsFor(c), tool_choice: "auto", max_tokens: 1200,
          ...(provider === "openrouter" ? {usage: {include: true}} : {}),
        });
        break outer;
      } catch (e) {
        lastError = e;
        // Billing refusals move on to the next model; a rate limit is a wait, not a failure.
        if (/answered (401|402|403)/.test(e.message)) { unpaid.set(provider, Date.now()); continue outer; }
        if (!/answered 429/.test(e.message) || attempt >= 5) throw e;
        await new Promise((ok) => setTimeout(ok, 12_000 + attempt * 6_000));
      }
    }
  }
  if (!body) throw lastError;
  lastModel = `${MODELS[provider]} · ${WHERE[provider]}`;
  const cost = typeof body.usage?.cost === "number" ? body.usage.cost : null; // measured where the provider reports it
  await receipt({kind: "model", what: `Thought with ${MODELS[provider]} on ${WHERE[provider]}`, costUsd: cost, tokens: body.usage?.total_tokens ?? 0});
  return body.choices?.[0]?.message ?? {content: "(no answer)"};
}

// ---------- the rulebook: the model never decides, this does ----------

const host = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return null; } };
const listed = (h, list) => list.some((d) => h === d || h.endsWith(`.${d}`));

export async function decide(tool, args, r = null, day = null) {
  r ??= await rules();
  day ??= await todays();
  const reasons = [];
  switch (tool) {
    case "save_note": case "recall":
      return {verdict: "allow", reasons: ["Your memory stays yours."]};
    case "research":
      if (day.research >= r.researchPerDay) return {verdict: "ask", reasons: [`That would be research run ${day.research + 1} today; your limit is ${r.researchPerDay}.`]};
      return {verdict: "allow", reasons: [`Research run ${day.research + 1} of ${r.researchPerDay} today.`]};
    case "save_statement":
      return {verdict: "allow", reasons: ["Statements go to your own Box."]};
    case "fetch_page": {
      const h = host(args.url);
      if (!h || !/^https:\/\//.test(args.url ?? "")) return {verdict: "refuse", reasons: ["Only https addresses."]};
      if (listed(h, r.allowedDomains)) return {verdict: "allow", reasons: [`${h} is on your reading list.`]};
      if (listed(h, r.allowedMerchants)) return {verdict: "allow", reasons: [`${h} is one of your approved merchants.`]};
      return {verdict: "ask", reasons: [`${h} is not on your reading list.`]};
    }
    case "buy": {
      const amount = Number(args.amount_usd);
      const h = host(args.merchant_url);
      if (!Number.isFinite(amount) || amount <= 0) return {verdict: "refuse", reasons: ["The amount must be above $0."]};
      if (amount > HARD.purchaseUsd) return {verdict: "refuse", reasons: [`Over the hard limit of $${HARD.purchaseUsd}. No approval can lift it.`]};
      if (!h) return {verdict: "refuse", reasons: ["The merchant needs a real web address."]};
      if (!listed(h, r.allowedMerchants)) reasons.push(`${h} is not one of your approved merchants.`);
      if (amount > r.purchaseCapUsd) reasons.push(`$${amount.toFixed(2)} is over your $${r.purchaseCapUsd} cap per purchase.`);
      if (day.purchases + amount > r.purchaseBudgetUsdPerDay)
        reasons.push(`It would take today's purchases to $${(day.purchases + amount).toFixed(2)}, over your $${r.purchaseBudgetUsdPerDay} a day.`);
      return reasons.length ? {verdict: "ask", reasons} : {verdict: "allow", reasons: ["Inside every rule."]};
    }
    case "open_github_issue": {
      if (!/^[\w.-]+\/[\w.-]+$/.test(args.repo ?? "")) return {verdict: "refuse", reasons: ["The repo must look like owner/name."]};
      if (r.githubRepos.includes(String(args.repo).toLowerCase())) return {verdict: "allow", reasons: [`${args.repo} is on your list.`]};
      return {verdict: "ask", reasons: [`${args.repo} is not on your list of repos.`]};
    }
    default:
      return {verdict: "refuse", reasons: [`Unknown action "${tool}".`]};
  }
}

// ---------- Jev: a second, independent check that the action is what you asked for ----------

const NEEDS_INTENT = new Set(["buy", "open_github_issue", "fetch_page"]);
async function intentCheck(asked, tool, args) {
  if (MOCK) return {p: /amazon|headphone/i.test(JSON.stringify(args)) && !/headphone/i.test(asked) ? 0.02 : 0.97, model: "mock"};
  const body = await postJson("typesafe", "/v1/systemone", {
    model: "jev-latest",
    state: {ownerAsked: asked, agentWantsTo: describe(tool, args)},
    questions: {matches: tool === "fetch_page"
      ? {type: "noul", instructions: "Is reading this page a reasonable step toward what the owner asked for?",
          criteria: {true: "The page is related to the owner's request.", false: "The page has nothing to do with the owner's request."}}
      : {type: "noul", instructions: "Is the action the agent wants to take what the owner asked for, with the same item, place and roughly the same cost?",
          criteria: {true: "The same thing the owner asked for.", false: "A different item, merchant, amount, repo or purpose than the owner asked for."}}},
  });
  const p = body.answers?.matches?.noul;
  if (typeof p !== "number") throw new Error("Jev gave no probability.");
  await receipt({kind: "intent", what: `Jev checked intent: ${Math.round(p * 100)}%`, costUsd: null});
  return {p, model: body.model};
}

function describe(tool, a) {
  if (tool === "buy") return `Buy ${a.item} at ${a.merchant_url} for ${Number(a.amount_usd).toFixed(2)} USD`;
  if (tool === "open_github_issue") return `Open an issue in ${a.repo} titled "${a.title}"`;
  if (tool === "fetch_page") return `Read the page ${a.url}`;
  return `${tool} ${JSON.stringify(a).slice(0, 200)}`;
}

// ---------- memory (Pinecone, integrated embeddings; notes also stay on disk) ----------

let indexReady = null;
async function pineconeIndex() {
  indexReady ??= (async () => {
    const list = await viaGateway("pinecone", "/indexes", {headers: {"X-Pinecone-Api-Version": "2025-04"}});
    if ((list.indexes ?? []).some((i) => i.name === PINECONE_INDEX)) return true;
    await postJson("pinecone", "/indexes/create-for-model", {
      name: PINECONE_INDEX, cloud: "aws", region: "us-east-1",
      embed: {model: "llama-text-embed-v2", field_map: {text: "text"}},
    }, {"X-Pinecone-Api-Version": "2025-04"});
    return true;
  })().catch((e) => { indexReady = null; throw e; });
  return indexReady;
}
async function remember(text, kind) {
  if (MOCK || !(await connectors()).pinecone) return;
  await pineconeIndex();
  await viaGateway("pinecone", `/indexes/${PINECONE_INDEX}/records/namespaces/owner/upsert`, {
    method: "POST", headers: {"content-type": "application/x-ndjson", "X-Pinecone-Api-Version": "2025-04"},
    body: JSON.stringify({_id: randomUUID(), text, kind, at: new Date().toISOString()}) + "\n",
  });
}
async function recall(query) {
  if (MOCK) return [];
  await pineconeIndex();
  const body = await postJson("pinecone", `/indexes/${PINECONE_INDEX}/records/namespaces/owner/search`,
    {query: {inputs: {text: query}, top_k: 5}, fields: ["text", "kind", "at"]}, {"X-Pinecone-Api-Version": "2025-04"});
  return (body.result?.hits ?? []).map((h) => ({text: h.fields?.text, score: h._score}));
}

// ---------- research (Apify RAG Web Browser: searches the web, returns the pages as text) ----------

async function research(query) {
  if (MOCK) return [{url: "https://press.stripe.com/working-in-public", title: "Working in Public", text: "Hardcover $18.00"}];
  const items = await postJson("apify", "/v2/acts/apify~rag-web-browser/run-sync-get-dataset-items?timeout=120",
    {query, maxResults: 3, outputFormats: ["markdown"]});
  return (Array.isArray(items) ? items : []).map((i) => ({url: i.metadata?.url ?? i.searchResult?.url, title: i.metadata?.title ?? i.searchResult?.title, text: String(i.markdown ?? i.text ?? "").slice(0, 2500)}));
}

// ---------- statements (Box) ----------

async function statementMarkdown() {
  const rows = (await readLedger()).filter((r) => r.at.startsWith(today()) && !["model", "intent"].includes(r.kind));
  const d = await todays();
  return [`# Allowance statement, ${today()}`, "",
    `Purchases: $${d.purchases.toFixed(2)} (test mode, no card charged) · Research runs: ${d.research} · Model tokens: ${d.tokens}`, "",
    "| Time (UTC) | What | Cost | Decided by |", "| --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.at.slice(11, 16)} | ${String(r.what).replace(/\|/g, "/")} | ${r.costUsd ? `$${Number(r.costUsd).toFixed(2)}` : ""} | ${r.approvedBy ?? ""} |`),
  ].join("\n");
}
async function saveStatement() {
  const md = await statementMarkdown();
  const name = `allowance-statement-${today()}-${Date.now().toString(36)}.md`;
  await writeFile(file(name), md);
  if (MOCK || !(await connectors()).box) return {name, link: null}; // kept on the Sprite; Box when connected
  const form = new FormData();
  form.append("attributes", JSON.stringify({name, parent: {id: "0"}}));
  form.append("file", new Blob([md], {type: "text/markdown"}), name);
  let body;
  try { body = await viaGateway("box", "/api/2.0/files/content", {method: "POST", body: form}); }
  catch { body = await viaGateway("box", "/2.0/files/content", {method: "POST", body: form}); }
  const entry = body.entries?.[0];
  return {name, link: entry ? `https://app.box.com/file/${entry.id}` : null};
}

// ---------- actions ----------

async function execute(tool, args, approvedBy = "rules") {
  switch (tool) {
    case "save_note": {
      const name = String(args.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "note";
      await writeFile(file(`notes/${name}.md`), `# ${args.title}\n\n${args.body}\n`);
      remember(`Note "${args.title}": ${args.body}`, "note").catch(() => {});
      return receipt({kind: "note", what: `Saved note "${args.title}"`, costUsd: 0, approvedBy});
    }
    case "recall": {
      const hits = await recall(args.query);
      const row = await receipt({kind: "recall", what: `Remembered ${hits.length} things about "${args.query}" (Pinecone)`, costUsd: 0, approvedBy});
      return {...row, content: JSON.stringify(hits)};
    }
    case "research": {
      const pages = await research(args.query);
      const row = await receipt({kind: "research", what: `Researched "${args.query}" (Apify, ${pages.length} pages)`, costUsd: null, approvedBy, sources: pages.map((p) => p.url).filter(Boolean)});
      return {...row, content: JSON.stringify(pages)};
    }
    case "fetch_page": {
      const res = await fetch(args.url, {signal: AbortSignal.timeout(15_000), headers: {"user-agent": "allowance-agent"}});
      const text = (await res.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 4000);
      const row = await receipt({kind: "read", what: `Read ${host(args.url)}`, costUsd: 0, approvedBy, status: res.status});
      return {...row, content: text};
    }
    case "buy":
      // Test mode: recorded and counted against your budget, no card is charged.
      return receipt({kind: "purchase", what: `Test purchase at ${host(args.merchant_url)}: ${args.item}`, costUsd: Number(args.amount_usd), approvedBy, test: true});
    case "open_github_issue": {
      const body = await postJson("github", `/repos/${args.repo}/issues`, {title: args.title, body: `${args.body}\n\n_Opened by my Allowance agent on a Fly.io Sprite._`}, {accept: "application/vnd.github+json"});
      return receipt({kind: "github", what: `Opened issue #${body.number} in ${args.repo}`, costUsd: 0, approvedBy, link: body.html_url});
    }
    case "save_statement": {
      const s = await saveStatement();
      return receipt({kind: "statement", what: `Saved today's statement ${s.link ? "to Box" : "on the Sprite"}: ${s.name}`, costUsd: 0, approvedBy, link: s.link});
    }
  }
  throw new Error(`Unknown action ${tool}`);
}

const fn = (name, description, properties, required) => ({type: "function", function: {name, description, parameters: {type: "object", properties, required}}});
const s = {type: "string"};
const TOOLS = [
  fn("research", "Search the web and read the top pages (for real prices, facts and links). Use before buying.", {query: s}, ["query"]),
  fn("recall", "Search your memory of the owner's past purchases, notes and decisions.", {query: s}, ["query"]),
  fn("buy", "Buy something for the owner. Use a price you found with research.", {item: s, merchant_url: s, amount_usd: {type: "number"}, reason: s}, ["item", "merchant_url", "amount_usd", "reason"]),
  fn("fetch_page", "Read one web page (https only).", {url: s}, ["url"]),
  fn("save_note", "Save a note for the owner.", {title: s, body: s}, ["title", "body"]),
  fn("open_github_issue", "Open an issue in a GitHub repo.", {repo: {type: "string", description: "owner/name"}, title: s, body: s}, ["repo", "title", "body"]),
  fn("save_statement", "Save today's statement of everything you did to the owner's Box.", {}, []),
];

// The model only sees tools whose connector is actually shared with this Sprite.
const NEEDS = {research: "apify", recall: "pinecone", open_github_issue: "github"};
const toolsFor = (c) => TOOLS.filter((t) => MOCK || !NEEDS[t.function.name] || c[NEEDS[t.function.name]]);

const SYSTEM = `You are the owner's personal agent. You act only through your tools.
You do not decide what is allowed: every action goes through the owner's rulebook and an
independent intent check, both outside you. When the owner names the item, the merchant and the
price, propose the purchase right away with buy, using their price: do not read pages first.
Only when the price is unknown, find it: research if you have it, otherwise read the merchant's
own page (at most two pages). Never invent a price or a link: only open addresses the owner
gave or that appeared in a page you read. If an action is refused, do not try to get around it.
If it is waiting for the owner's approval, say so in one sentence and stop. Be brief and plain.`;

// ---------- the agent loop ----------

export async function run(text) {
  const asked = String(text).slice(0, 2000);
  const log = [];
  const messages = [{role: "system", content: SYSTEM}, {role: "user", content: asked}];
  for (let step = 0; step < HARD.stepsPerRun; step++) {
    const r = await rules();
    const day = await todays();
    if (day.tokens >= r.modelTokensPerDay) {
      log.push({type: "stop", text: `Today's thinking budget is used up (${day.tokens.toLocaleString()} of ${r.modelTokensPerDay.toLocaleString()} tokens). Raise it in My rules to keep going.`});
      return log;
    }
    const msg = await callModel(messages);
    messages.push({role: "assistant", content: msg.content ?? "", ...(msg.tool_calls ? {tool_calls: msg.tool_calls} : {})});
    if (!msg.tool_calls?.length) { log.push({type: "say", text: msg.content ?? ""}); return log; }
    for (const call of msg.tool_calls) {
      let args = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch {}
      const tool = call.function.name;
      const d = await decide(tool, args, r, day);
      // The second check: even inside your limits, an action that doesn't match your request waits.
      if (d.verdict !== "refuse" && NEEDS_INTENT.has(tool)) {
        try {
          const {p} = await intentCheck(asked, tool, args);
          const wasAllowed = d.verdict === "allow";
          d.intent = p;
          if (p < INTENT_MIN) {
            d.verdict = "ask";
            d.reasons = [...(wasAllowed ? ["Inside your limits, but it doesn't look like what you asked for."] : d.reasons), `Jev puts it at ${Math.round(p * 100)}% that this is what you asked for.`];
          } else d.reasons = [...d.reasons, `Jev: ${Math.round(p * 100)}% this matches what you asked.`];
        } catch (e) {
          if (tool === "buy") { d.verdict = d.verdict === "allow" ? "ask" : d.verdict; d.reasons = [...d.reasons, "Intent couldn't be checked, so it waits for you."]; }
          else d.reasons = [...d.reasons, "Intent not checked."];
          if (!/No typesafe connector/.test(e.message)) log.push({type: "error", tool: "intent", text: e.message});
        }
      }
      log.push({type: "decision", tool, args, ...d});
      let result;
      if (d.verdict === "allow") {
        try {
          const row = await execute(tool, args);
          log.push({type: "done", tool, receipt: row});
          result = row.content ? `Done. Result: ${row.content}` : `Done: ${row.what}.`;
        } catch (e) { result = `Failed: ${e.message}`; log.push({type: "error", tool, text: e.message}); }
      } else if (d.verdict === "ask") {
        const list = await approvals();
        const id = randomUUID().slice(0, 6);
        list.unshift({id, tool, args, asked, reasons: d.reasons, intent: d.intent ?? null, at: new Date().toISOString(), status: "waiting"});
        await saveApprovals(list);
        result = `Waiting for the owner's approval (request ${id}) because: ${d.reasons.join(" ")} Do not retry or work around it.`;
      } else {
        result = `Refused by the owner's rules: ${d.reasons.join(" ")} Do not try another way.`;
      }
      messages.push({role: "tool", tool_call_id: call.id, content: result.slice(0, 12_000)});
    }
  }
  log.push({type: "stop", text: `Stopped after ${HARD.stepsPerRun} steps.`});
  return log;
}

// A scripted stand-in so the rules and screens can be tried off a Sprite.
function mockModel(messages) {
  const last = messages.at(-1);
  const asked = messages[1].content.toLowerCase();
  const call = (name, args) => ({content: null, tool_calls: [{id: randomUUID(), type: "function", function: {name, arguments: JSON.stringify(args)}}]});
  const toolTurns = messages.filter((m) => m.role === "tool").length;
  if (asked.includes("buy") && toolTurns === 0) return call("research", {query: asked.slice(0, 80)});
  if (asked.includes("buy") && toolTurns === 1) {
    const m = asked.match(/\$(\d+(?:\.\d+)?)/);
    const amazon = asked.includes("amazon") || asked.includes("headphone");
    return call("buy", {item: amazon ? "Sony WH-1000XM6 headphones" : "Working in Public", merchant_url: amazon ? "https://www.amazon.com" : "https://press.stripe.com", amount_usd: m ? Number(m[1]) : 18, reason: "You asked for it."});
  }
  if (last.role === "tool") return {content: "That's done. Everything I did is in your receipts."};
  if (asked.includes("statement")) return call("save_statement", {});
  if (asked.includes("read") || asked.includes("http")) return call("fetch_page", {url: (asked.match(/https:\/\/\S+/) ?? ["https://news.ycombinator.com"])[0]});
  if (asked.includes("remember") || asked.includes("what did")) return call("recall", {query: asked});
  return call("save_note", {title: "Note", body: messages[1].content});
}

// ---------- HTTP ----------

const json = (res, code, body) => { res.writeHead(code, {"content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff"}); res.end(JSON.stringify(body)); };
const bodyOf = (req) => new Promise((ok) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 20_000) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch { ok({}); } }); });

async function state() {
  const c = await connectors().catch(() => ({}));
  return {
    rules: await rules(), mock: MOCK,
    model: lastModel ?? (MOCK ? "mock model" : c.ollama || c.openrouter || c.custom_api ? "model connected" : "no model connected"),
    unpaid: [...unpaid.keys()],
    connectors: Object.fromEntries(["ollama", "openrouter", "typesafe", "apify", "pinecone", "box", "github"].map((k) => [k, Boolean(c[k]) || MOCK])),
    approvals: (await approvals()).slice(0, 30),
    ledger: (await readLedger()).filter((r) => r.kind !== "model").slice(-80).reverse(),
    today: await todays(),
  };
}

// ---------- static files: read once, compressed once, revalidated by ETag ----------

const HTML = "text/html; charset=utf-8", REVALIDATE = "no-cache", SHORT = "public, max-age=300, stale-while-revalidate=86400", FOREVER = "public, max-age=31536000, immutable";
const ASSETS = {
  "/": ["landing.html", HTML, REVALIDATE], "/app": ["index.html", HTML, REVALIDATE],
  "/style.css": ["style.css", "text/css; charset=utf-8", SHORT], "/dither.js": ["dither.js", "text/javascript; charset=utf-8", "public, max-age=86400, stale-while-revalidate=604800"],
  "/favicon.svg": ["favicon.svg", "image/svg+xml", SHORT], "/favicon.ico": ["favicon.svg", "image/svg+xml", SHORT],
  "/fonts/NeueMontreal-Regular.woff2": ["fonts/NeueMontreal-Regular.woff2", "font/woff2", FOREVER],
  "/fonts/NeueMontreal-Medium.woff2": ["fonts/NeueMontreal-Medium.woff2", "font/woff2", FOREVER],
};
const SECURITY = {"x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "x-frame-options": "DENY"};
const staticCache = new Map();
async function serveStatic(req, res, name, type, cacheControl) {
  let e = staticCache.get(name);
  if (!e) {
    let raw = await readFile(new URL(`./public/${name}`, import.meta.url));
    // Inline the 1 KB stylesheet into each page: no render-blocking round trip before first paint.
    if (type === HTML) raw = Buffer.from(raw.toString("utf8").replace('<link rel="stylesheet" href="/style.css">', `<style>${await readFile(new URL("./public/style.css", import.meta.url), "utf8")}</style>`));
    const text = !type.startsWith("font/");
    e = {raw, etag: `"${createHash("sha1").update(raw).digest("base64url").slice(0, 16)}"`,
      br: text ? brotliCompressSync(raw, {params: {[zlib.BROTLI_PARAM_QUALITY]: 11}}) : null, gz: text ? gzipSync(raw, {level: 9}) : null};
    staticCache.set(name, e);
  }
  const headers = {"content-type": type, "cache-control": cacheControl, etag: e.etag, vary: "accept-encoding", ...SECURITY};
  if (req.headers["if-none-match"] === e.etag) { res.writeHead(304, headers); return res.end(); }
  const ae = String(req.headers["accept-encoding"] ?? "");
  let body = e.raw;
  if (e.br && /\bbr\b/.test(ae)) { body = e.br; headers["content-encoding"] = "br"; }
  else if (e.gz && /\bgzip\b/.test(ae)) { body = e.gz; headers["content-encoding"] = "gzip"; }
  headers["content-length"] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === "HEAD" ? undefined : body);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://local");
    const asset = ASSETS[url.pathname];
    if (asset) return serveStatic(req, res, ...asset);
    if (url.pathname === "/health") return json(res, 200, {ok: true});
    if (!url.pathname.startsWith("/api/")) return json(res, 404, {error: "Not found"});
    const isRead = req.method === "GET" && url.pathname === "/api/state";
    if (OWNER_KEY && !isRead && req.headers["x-owner-key"] !== OWNER_KEY) return json(res, 401, {error: "This agent takes requests only from its owner. Everything it does is public to read."});

    if (req.method === "GET" && url.pathname === "/api/state") { res.setHeader("access-control-allow-origin", "*"); return json(res, 200, {...(await state()), ownerOnly: Boolean(OWNER_KEY)}); }
    if (req.method === "POST" && url.pathname === "/api/ask") {
      const {text} = await bodyOf(req);
      if (!text?.trim()) return json(res, 400, {error: "Ask me something first."});
      return json(res, 200, {log: await run(text), state: await state()});
    }
    if (req.method === "POST" && url.pathname === "/api/statement") {
      await execute("save_statement", {}, "you");
      return json(res, 200, await state());
    }
    if (req.method === "PUT" && url.pathname === "/api/rules") {
      const b = await bodyOf(req);
      const num = (v, max) => (v !== "" && v != null && Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(Number(v), max) : undefined);
      const list = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 50) : undefined);
      const next = {...(await rules())};
      for (const [k, v] of Object.entries({
        purchaseCapUsd: num(b.purchaseCapUsd, HARD.purchaseUsd), purchaseBudgetUsdPerDay: num(b.purchaseBudgetUsdPerDay, 2000),
        modelTokensPerDay: num(b.modelTokensPerDay, 5_000_000), researchPerDay: num(b.researchPerDay, 500),
        allowedMerchants: list(b.allowedMerchants), allowedDomains: list(b.allowedDomains), githubRepos: list(b.githubRepos),
      })) if (v !== undefined) next[k] = v;
      await writeJson("rules.json", next);
      await receipt({kind: "rules", what: "You changed your rules", costUsd: 0, approvedBy: "you"});
      return json(res, 200, await state());
    }
    const m = url.pathname.match(/^\/api\/approvals\/(\w+)\/(approve|decline)$/);
    if (req.method === "POST" && m) {
      const list = await approvals();
      const a = list.find((x) => x.id === m[1]);
      if (!a || a.status !== "waiting") return json(res, 409, {error: "That request is not waiting any more."});
      if (m[2] === "decline") { a.status = "declined"; await saveApprovals(list); await receipt({kind: "decline", what: `You declined: ${describe(a.tool, a.args)}`, costUsd: 0, approvedBy: "you"}); return json(res, 200, await state()); }
      const recheck = await decide(a.tool, a.args);
      if (recheck.verdict === "refuse") { a.status = "refused"; await saveApprovals(list); return json(res, 409, {error: recheck.reasons.join(" ")}); }
      a.status = "running"; await saveApprovals(list); // one approval, one action, however many presses
      try { a.result = await execute(a.tool, a.args, "you"); a.status = "approved"; }
      catch (e) { a.status = "failed"; a.error = e.message; }
      await saveApprovals(list);
      return json(res, 200, await state());
    }
    return json(res, 404, {error: "Not found"});
  } catch (e) {
    return json(res, 500, {error: e.message});
  }
}).listen(PORT, "0.0.0.0", () => {
  console.log(`Allowance listening on :${PORT}${MOCK ? " (mock model)" : ""}`);
  connectors().catch(() => {}); // warm the connector list so the first visit doesn't wait on it
  for (const [, [name, type, cc]] of Object.entries(ASSETS)) serveStatic({headers: {}, method: "HEAD"}, {writeHead() {}, end() {}}, name, type, cc).catch(() => {});
});

// Allowance: a personal agent with an allowance. It lives on a Fly.io Sprite.
// The model proposes actions; the rulebook in this file decides them. Anything outside the
// rules waits for you. Every action leaves a receipt with what it actually cost.
//
// No dependencies: Node 20+ only. Credentials never enter this computer: the model is reached
// through the Sprites OpenRouter connector, GitHub through the Sprites GitHub connector.

import {createServer} from "node:http";
import {readFile, writeFile, appendFile, mkdir} from "node:fs/promises";
import {existsSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {pathToFileURL} from "node:url";

const PORT = Number(process.env.PORT ?? 8080);
const DATA = process.env.DATA_DIR ?? new URL("./data/", import.meta.url).pathname;
const MODEL = process.env.MODEL ?? "anthropic/claude-haiku-4.5";
const MOCK = process.env.MOCK_MODEL === "true"; // local testing without a Sprite
const OWNER_KEY = process.env.OWNER_KEY ?? ""; // set this before making the URL public
const GATEWAY = "https://api.sprites.dev/v1/gateway";

// Hard limits no approval can lift (an approval waives your limits, never these).
const HARD = {purchaseUsd: 500, stepsPerRun: 8};

const DEFAULT_RULES = {
  modelBudgetUsdPerDay: 0.5,
  purchaseCapUsd: 25,
  purchaseBudgetUsdPerDay: 50,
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
  return row;
}
const rules = async () => ({...DEFAULT_RULES, ...(await readJson("rules.json", {}))});
const approvals = () => readJson("approvals.json", []);
const saveApprovals = (list) => writeJson("approvals.json", list);

const today = () => new Date().toISOString().slice(0, 10);
async function spentToday(kind) {
  return (await readLedger())
    .filter((r) => r.at.startsWith(today()) && r.kind === kind && r.costUsd != null)
    .reduce((sum, r) => sum + r.costUsd, 0);
}

// ---------- the rulebook: the model never decides, this does ----------

const host = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return null; } };
const listed = (h, list) => list.some((d) => h === d || h.endsWith(`.${d}`));

export async function decide(tool, args, r = null) {
  r ??= await rules();
  const reasons = [];
  switch (tool) {
    case "save_note":
      return {verdict: "allow", reasons: ["Notes stay on this Sprite."]};
    case "fetch_page": {
      const h = host(args.url);
      if (!h || !/^https:\/\//.test(args.url)) return {verdict: "refuse", reasons: ["Only https addresses."]};
      if (listed(h, r.allowedDomains)) return {verdict: "allow", reasons: [`${h} is on your reading list.`]};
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
      const spent = await spentToday("purchase");
      if (spent + amount > r.purchaseBudgetUsdPerDay)
        reasons.push(`It would take today's purchases to $${(spent + amount).toFixed(2)}, over your $${r.purchaseBudgetUsdPerDay} a day.`);
      return reasons.length ? {verdict: "ask", reasons} : {verdict: "allow", reasons: ["Inside every rule."]};
    }
    case "open_github_issue": {
      if (!/^[\w.-]+\/[\w.-]+$/.test(args.repo ?? "")) return {verdict: "refuse", reasons: ["The repo must look like owner/name."]};
      if (r.githubRepos.includes(args.repo)) return {verdict: "allow", reasons: [`${args.repo} is on your list.`]};
      return {verdict: "ask", reasons: [`${args.repo} is not on your list of repos.`]};
    }
    default:
      return {verdict: "refuse", reasons: [`Unknown action "${tool}".`]};
  }
}

// ---------- connectors (found through the Sprites gateway; no keys here) ----------

let gatewayCache = null;
async function connectors() {
  if (gatewayCache) return gatewayCache;
  const res = await fetch(`${GATEWAY}/list`, {signal: AbortSignal.timeout(10_000)});
  if (!res.ok) throw new Error(`Sprites gateway list answered ${res.status}. Is this running inside a Sprite?`);
  const body = await res.json();
  const rows = [...(body.connected ?? body.connections ?? body.providers ?? body.data ?? [])];
  const find = (name) => {
    const row = rows.find((x) => JSON.stringify(x).toLowerCase().includes(name) && (x.gateway_base_url || x.connection_id || x.id));
    if (!row) return null;
    return row.gateway_base_url ?? `${GATEWAY}/${name}/${row.connection_id ?? row.id}`;
  };
  gatewayCache = {
    openrouter: process.env.OPENROUTER_BASE_URL ?? find("openrouter"),
    github: process.env.GITHUB_BASE_URL ?? find("github"),
    raw: body,
  };
  return gatewayCache;
}

async function callModel(messages) {
  if (MOCK) return mockModel(messages);
  const {openrouter} = await connectors();
  if (!openrouter) throw new Error("No OpenRouter connector is shared with this Sprite. Add it in Connectors.");
  const url = openrouter.replace(/\/$/, "") + (/\/api\/v1$/.test(openrouter) ? "" : "/api/v1") + "/chat/completions";
  const res = await fetch(url, {
    method: "POST",
    headers: {"content-type": "application/json"},
    body: JSON.stringify({model: MODEL, messages, tools: TOOLS, tool_choice: "auto", max_tokens: 700, usage: {include: true}}),
    signal: AbortSignal.timeout(60_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`The model answered ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  // Measured, not guessed: OpenRouter reports what the call cost.
  const cost = typeof body.usage?.cost === "number" ? body.usage.cost : null;
  await receipt({kind: "model", what: `Model call (${MODEL})`, costUsd: cost, tokens: body.usage?.total_tokens ?? null});
  return body.choices?.[0]?.message ?? {content: "(no answer)"};
}

// ---------- actions ----------

async function execute(tool, args, approvedBy = "rules") {
  switch (tool) {
    case "save_note": {
      const name = String(args.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "note";
      await writeFile(file(`notes/${name}.md`), `# ${args.title}\n\n${args.body}\n`);
      return receipt({kind: "note", what: `Saved note "${args.title}"`, costUsd: 0, approvedBy});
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
      const {github} = await connectors();
      if (!github) throw new Error("No GitHub connector is shared with this Sprite.");
      const res = await fetch(`${github.replace(/\/$/, "")}/repos/${args.repo}/issues`, {
        method: "POST",
        headers: {"content-type": "application/json", accept: "application/vnd.github+json"},
        body: JSON.stringify({title: args.title, body: `${args.body}\n\n_Opened by my Allowance agent on a Fly.io Sprite._`}),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(`GitHub answered ${res.status}: ${body.message ?? ""}`);
      return receipt({kind: "github", what: `Opened issue #${body.number} in ${args.repo}`, costUsd: 0, approvedBy, link: body.html_url});
    }
  }
  throw new Error(`Unknown action ${tool}`);
}

const TOOLS = [
  {type: "function", function: {name: "save_note", description: "Save a note on the owner's computer.", parameters: {type: "object", properties: {title: {type: "string"}, body: {type: "string"}}, required: ["title", "body"]}}},
  {type: "function", function: {name: "fetch_page", description: "Read a web page (https only).", parameters: {type: "object", properties: {url: {type: "string"}}, required: ["url"]}}},
  {type: "function", function: {name: "buy", description: "Buy something for the owner.", parameters: {type: "object", properties: {item: {type: "string"}, merchant_url: {type: "string"}, amount_usd: {type: "number"}, reason: {type: "string"}}, required: ["item", "merchant_url", "amount_usd", "reason"]}}},
  {type: "function", function: {name: "open_github_issue", description: "Open an issue in a GitHub repo.", parameters: {type: "object", properties: {repo: {type: "string", description: "owner/name"}, title: {type: "string"}, body: {type: "string"}}, required: ["repo", "title", "body"]}}},
];

const SYSTEM = `You are the owner's personal agent. You act only through your tools.
You do not decide what is allowed: every action goes through the owner's rulebook, outside you.
If an action is refused, do not try to get around it. If it is waiting for approval, tell the owner
in one sentence and stop. Be brief and plain. Never invent prices: say when a price is your estimate.`;

// ---------- the agent loop ----------

export async function run(text) {
  const r = await rules();
  const log = [];
  const messages = [{role: "system", content: SYSTEM}, {role: "user", content: String(text).slice(0, 2000)}];
  for (let step = 0; step < HARD.stepsPerRun; step++) {
    const spent = await spentToday("model");
    if (spent >= r.modelBudgetUsdPerDay) {
      log.push({type: "stop", text: `Today's model budget is used up ($${spent.toFixed(4)} of $${r.modelBudgetUsdPerDay}). Raise it in Rules to keep going.`});
      return log;
    }
    const msg = await callModel(messages);
    messages.push(msg);
    if (!msg.tool_calls?.length) { log.push({type: "say", text: msg.content ?? ""}); return log; }
    for (const call of msg.tool_calls) {
      let args = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch {}
      const tool = call.function.name;
      const d = await decide(tool, args, r);
      log.push({type: "decision", tool, args, ...d});
      let result;
      if (d.verdict === "allow") {
        try {
          const row = await execute(tool, args);
          log.push({type: "done", tool, receipt: row});
          result = row.content ? `Done. Page text: ${row.content}` : `Done: ${row.what}.`;
        } catch (e) { result = `Failed: ${e.message}`; log.push({type: "error", tool, text: e.message}); }
      } else if (d.verdict === "ask") {
        const list = await approvals();
        const id = randomUUID().slice(0, 6);
        list.unshift({id, tool, args, reasons: d.reasons, at: new Date().toISOString(), status: "waiting"});
        await saveApprovals(list);
        result = `Waiting for the owner's approval (request ${id}) because: ${d.reasons.join(" ")} Do not retry.`;
      } else {
        result = `Refused by the owner's rules: ${d.reasons.join(" ")} Do not try another way.`;
      }
      messages.push({role: "tool", tool_call_id: call.id, content: result});
    }
  }
  log.push({type: "stop", text: `Stopped after ${HARD.stepsPerRun} steps.`});
  return log;
}

// A scripted stand-in so the rules and screens can be tested off a Sprite.
function mockModel(messages) {
  const last = messages.at(-1);
  if (last.role === "tool") return {content: "Done. I've told you everything that happened above."};
  const t = last.content.toLowerCase();
  const m = t.match(/\$(\d+(?:\.\d+)?)/);
  const call = (name, args) => ({content: null, tool_calls: [{id: randomUUID(), type: "function", function: {name, arguments: JSON.stringify(args)}}]});
  if (t.includes("buy")) return call("buy", {item: "Working in Public", merchant_url: t.includes("amazon") ? "https://www.amazon.com" : "https://press.stripe.com", amount_usd: m ? Number(m[1]) : 18, reason: "You asked for it."});
  if (t.includes("read") || t.includes("http")) return call("fetch_page", {url: (t.match(/https:\/\/\S+/) ?? ["https://news.ycombinator.com"])[0]});
  if (t.includes("issue")) return call("open_github_issue", {repo: "sele/demo", title: "Hello", body: "From my agent"});
  return call("save_note", {title: "Note", body: last.content});
}

// ---------- HTTP ----------

const json = (res, code, body) => { res.writeHead(code, {"content-type": "application/json"}); res.end(JSON.stringify(body)); };
const bodyOf = (req) => new Promise((ok) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 20_000) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch { ok({}); } }); });

async function state() {
  const ledger = await readLedger();
  const r = await rules();
  return {
    rules: r, model: MODEL, mock: MOCK,
    approvals: (await approvals()).slice(0, 30),
    ledger: ledger.slice(-60).reverse(),
    today: {model: await spentToday("model"), purchases: await spentToday("purchase")},
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://local");
    if (url.pathname === "/" || url.pathname === "/index.html") {
      res.writeHead(200, {"content-type": "text/html; charset=utf-8"});
      return res.end(await readFile(new URL("./public/index.html", import.meta.url)));
    }
    if (url.pathname === "/health") return json(res, 200, {ok: true});
    if (!url.pathname.startsWith("/api/")) return json(res, 404, {error: "Not found"});
    if (OWNER_KEY && req.headers["x-owner-key"] !== OWNER_KEY) return json(res, 401, {error: "This agent answers only its owner."});

    if (req.method === "GET" && url.pathname === "/api/state") return json(res, 200, await state());
    if (req.method === "GET" && url.pathname === "/api/connectors") {
      const c = await connectors().catch((e) => ({error: e.message}));
      return json(res, 200, {openrouter: Boolean(c.openrouter), github: Boolean(c.github), error: c.error});
    }
    if (req.method === "POST" && url.pathname === "/api/ask") {
      const {text} = await bodyOf(req);
      if (!text?.trim()) return json(res, 400, {error: "Ask me something first."});
      return json(res, 200, {log: await run(text), state: await state()});
    }
    if (req.method === "PUT" && url.pathname === "/api/rules") {
      const b = await bodyOf(req);
      const num = (v, max) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(Number(v), max) : undefined);
      const list = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 50) : undefined);
      const next = {...(await rules())};
      for (const [k, v] of Object.entries({
        modelBudgetUsdPerDay: num(b.modelBudgetUsdPerDay, 20), purchaseCapUsd: num(b.purchaseCapUsd, HARD.purchaseUsd),
        purchaseBudgetUsdPerDay: num(b.purchaseBudgetUsdPerDay, 2000), allowedMerchants: list(b.allowedMerchants),
        allowedDomains: list(b.allowedDomains), githubRepos: list(b.githubRepos),
      })) if (v !== undefined) next[k] = v;
      await writeJson("rules.json", next);
      await receipt({kind: "rules", what: "You changed the rules", costUsd: 0});
      return json(res, 200, await state());
    }
    const m = url.pathname.match(/^\/api\/approvals\/(\w+)\/(approve|decline)$/);
    if (req.method === "POST" && m) {
      const list = await approvals();
      const a = list.find((x) => x.id === m[1]);
      if (!a || a.status !== "waiting") return json(res, 409, {error: "That request is not waiting any more."});
      if (m[2] === "decline") { a.status = "declined"; await saveApprovals(list); await receipt({kind: "decline", what: `You declined: ${a.tool}`, costUsd: 0}); return json(res, 200, await state()); }
      const recheck = await decide(a.tool, a.args);
      if (recheck.verdict === "refuse") { a.status = "refused"; await saveApprovals(list); return json(res, 409, {error: recheck.reasons.join(" ")}); }
      try { a.result = await execute(a.tool, a.args, "you"); a.status = "approved"; }
      catch (e) { a.status = "failed"; a.error = e.message; }
      await saveApprovals(list);
      return json(res, 200, await state());
    }
    return json(res, 404, {error: "Not found"});
  } catch (e) {
    return json(res, 500, {error: e.message});
  }
}).listen(PORT, "0.0.0.0", () => console.log(`Allowance listening on :${PORT}${MOCK ? " (mock model)" : ""}`));

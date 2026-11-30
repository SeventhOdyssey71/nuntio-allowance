// Proxies the dashboard's calls to the agent on its Fly.io Sprite.
// Reads are public. Asking needs a sign-in (email or Google, through Nuntio's Privy app): the token
// is verified here, the request is recorded in Postgres (Neon) with a daily limit per person, and only
// then forwarded with the agent's owner key, which never leaves this server. Approving, declining and
// changing the rules stay with the owner (their own key): a visitor's request waits for them like any other.
import {createRemoteJWKSet, jwtVerify} from "jose";
import {neon} from "@neondatabase/serverless";

const AGENT = process.env.AGENT_URL ?? "https://nuntio-allowance-b66vx.sprites.app";
const ROUTES = /^(state|ask|statement|rules|approvals\/[a-z0-9]{1,16}\/(approve|decline))$/;
const APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "";
const ASKS_PER_DAY = 10, ACTIONS_PER_DAY = 20;
const jwks = APP_ID ? createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${APP_ID}/jwks.json`)) : null;
const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;

async function signedInUser(req: Request): Promise<string | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !jwks) return null;
  try {
    const {payload} = await jwtVerify(token, jwks, {issuer: "privy.io", audience: APP_ID});
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch { return null; }
}

const json = (status: number, body: unknown) => Response.json(body, {status, headers: {"cache-control": "no-store"}});

async function proxy(req: Request, ctx: {params: Promise<{path: string[]}>}) {
  const path = (await ctx.params).path.join("/");
  if (!ROUTES.test(path)) return json(404, {error: "Not found"});
  const headers: Record<string, string> = {"content-type": "application/json"};
  const ownerKey = req.headers.get("x-owner-key");

  if (req.method !== "GET") {
    if (ownerKey) headers["x-owner-key"] = ownerKey; // the owner, with their own key
    else {
      const user = await signedInUser(req);
      if (!user) return json(401, {error: "Sign in to use the agent. Everything it does is public to read."});
      if (path === "rules") return json(403, {error: "Only the agent's owner can change its rules."});
      if (path.startsWith("approvals")) return json(403, {error: "Only the agent's owner can approve or decline. Your request waits for them."});
      if (!sql || !process.env.AGENT_OWNER_KEY) return json(503, {error: "Public use isn't switched on yet."});
      const action = path === "ask" ? "ask" : "statement";
      const [{asks, actions}] = await sql`select count(*) filter (where action = 'ask')::int as asks, count(*)::int as actions
        from allowance.usage where privy_id = ${user} and at > now() - interval '1 day'`;
      if (action === "ask" && asks >= ASKS_PER_DAY) return json(429, {error: `You've used today's ${ASKS_PER_DAY} requests. They reset 24 hours after each one.`});
      if (actions >= ACTIONS_PER_DAY) return json(429, {error: "You've reached today's limit. Try again tomorrow."});
      const body = (await req.clone().text()).slice(0, 500);
      await sql`insert into allowance.usage (privy_id, action, detail) values (${user}, ${action}, ${body})`;
      headers["x-owner-key"] = process.env.AGENT_OWNER_KEY;
    }
  }
  try {
    const res = await fetch(`${AGENT}/api/${path}`, {
      method: req.method, headers, cache: "no-store",
      body: req.method === "GET" ? undefined : (await req.text()).slice(0, 20_000),
      signal: AbortSignal.timeout(req.method === "GET" ? 15_000 : 280_000),
    });
    return new Response(await res.text(), {status: res.status, headers: {"content-type": "application/json", "cache-control": "no-store"}});
  } catch {
    return json(502, {error: "The agent's Sprite didn't answer. It may be waking up: try again in a moment."});
  }
}

export {proxy as GET, proxy as POST, proxy as PUT};

// Proxies the dashboard's calls to the agent on its Fly.io Sprite. Only the agent's own routes are
// forwarded; reads are public, and the agent itself refuses every write without the owner's key.
const AGENT = process.env.AGENT_URL ?? "https://nuntio-allowance-b66vx.sprites.app";
const ROUTES = /^(state|ask|statement|rules|approvals\/[a-z0-9]{1,16}\/(approve|decline))$/;

async function proxy(req: Request, ctx: {params: Promise<{path: string[]}>}) {
  const path = (await ctx.params).path.join("/");
  if (!ROUTES.test(path)) return Response.json({error: "Not found"}, {status: 404});
  const headers: Record<string, string> = {"content-type": "application/json"};
  const key = req.headers.get("x-owner-key");
  if (key) headers["x-owner-key"] = key;
  try {
    const res = await fetch(`${AGENT}/api/${path}`, {
      method: req.method,
      headers,
      body: req.method === "GET" ? undefined : (await req.text()).slice(0, 20_000),
      cache: "no-store",
      signal: AbortSignal.timeout(req.method === "GET" ? 15_000 : 280_000),
    });
    return new Response(await res.text(), {status: res.status, headers: {"content-type": "application/json", "cache-control": "no-store"}});
  } catch {
    return Response.json({error: "The agent's Sprite didn't answer. It may be waking up: try again in a moment."}, {status: 502});
  }
}

export {proxy as GET, proxy as POST, proxy as PUT};

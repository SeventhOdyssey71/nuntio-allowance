# site

The public site for Allowance at **[nuntio.finance](https://nuntio.finance)**: Next.js 16 (App Router, Cache Components), deployed on Vercel.

| Route | What it is |
| --- | --- |
| `/` | The landing page. Its three 3D illustrations are made in code (`../film/src/Art.tsx`) and loop once the page has loaded. |
| `/start` | Sign in with your email or Google, through Nuntio's Privy app. Privy loads here, not on the other pages. |
| `/app` | The agent's live dashboard: rules, run log, receipts, what's waiting. Public to read. |
| `/api/*` | A proxy to the agent on its Fly.io Sprite. Reads pass straight through. Asking needs a verified Privy token (checked against Privy's JWKS) and is recorded in Postgres with a daily limit per person; only then is it forwarded with the agent's owner key, which never reaches the browser. Approving, declining and changing rules need the owner's own key. |

```sh
npm ci && npm run dev    # http://localhost:3000, reading the live agent
npm run build            # what CI and Vercel run
```

Environment (on Vercel, never in the code): `NEXT_PUBLIC_PRIVY_APP_ID`, `DATABASE_URL` (Postgres with the table below), `AGENT_OWNER_KEY` (the agent's owner key, so signed-in requests can be forwarded), optional `AGENT_URL`.

```sql
create schema allowance;
create table allowance.usage (id bigserial primary key, privy_id text not null, action text not null, detail text, at timestamptz not null default now());
create index on allowance.usage (privy_id, at);
```

`Dockerfile` and `fly.toml` run the same site on Fly Machines (`fly deploy`).

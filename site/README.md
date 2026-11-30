# site

The public site for Allowance (Next.js 16, App Router), deployed on Fly Machines: the landing page at `/` and the live dashboard at `/app`. `app/api/[...path]` forwards the agent's own routes to its Sprite; reads are public and the agent refuses every action without the owner's key.

```sh
npm install && npm run dev   # http://localhost:3000
fly deploy                   # app nuntio-allowance, region iad
```

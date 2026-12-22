# Hire Matt

My professional network has one member. You can send me a job, ask for an interview, request a reference or ask me for a referral to Booz Allen.

## Run it locally

From this directory, with the Node version in [../hire-matt/.nvmrc](../hire-matt/.nvmrc).

```sh
npm ci --ignore-scripts
npm run dev
```

Open [localhost:8787](http://localhost:8787/). Use localhost consistently for passkeys. Angular and Hono share the same origin. Wrangler serves the Angular build and watches the Worker. Restart `npm run dev` after frontend edits so Wrangler indexes the new hashed assets. The local databases live in `.wrangler/`. The seed replaces only the public work history.

For the original résumé, run `npm start` in [../hire-matt](../hire-matt/) and open [localhost:4200](http://localhost:4200/). **Do more** passes just the intent in the URL. The original console and simulator work even if this app is offline.

| Guest entry | Destination |
| --- | --- |
| [Interview](http://localhost:8787/?intent=interview) | Interview type and job link |
| [Referral](http://localhost:8787/?intent=referral) | Booz Allen opening |
| [Reference](http://localhost:8787/?intent=reference) | Public profile and optional job link |
| [Opportunity](http://localhost:8787/?intent=opportunity) | Job lead |
| [Experience](http://localhost:8787/?intent=explore) | Job matching, shortlist, comparison and exports |
| [Developers](http://localhost:8787/?intent=developers) | REST, GraphQL and MCP playground |

Copying a message and opening LinkedIn leaves sending up to you. I don’t collect the draft. A passkey is required to submit a request here. You can register with a device passkey and add another in My requests. There’s no password reset. To exercise the reviewer dashboard locally, put your own account UUID from My requests in `.dev.vars` as `ADMIN_ID="your-uuid"`, then restart Wrangler. Use a second browser profile to try the requester side.

## Learn Hono by following a request

Start in [worker/index.ts](worker/index.ts). Hono matches the method and path, then runs registered middleware and the handler. The handler gets a context called `c`.

1. Open [the résumé API](http://localhost:8787/v1/matt) and follow the link to employment. Compare the response with the query below.
2. In the `/v1/matt/:resource/:id?` handler, `c.req.param()` reads the path and `c.req.query()` reads the filters. [jobs.ts](worker/jobs.ts) runs the SQL through `c.env.PUBLIC`. [model.ts](shared/model.ts) contains the selection logic shared with the browser.
3. `c.json()` returns structured data. `c.body()` returns Markdown. The ETag middleware handles a conditional GET. Inspect the headers with curl.
4. Follow `app.route("/v1", account)` into [private.ts](worker/private.ts). The middleware looks up a session, sets the owner and calls `next()`. All ordinary request lookups include that owner. Admin handlers require the configured account ID.
5. [auth.ts](worker/auth.ts) handles single-use challenges, passkeys and session cookies. [protocols.ts](worker/protocols.ts) adapts the same data to GraphQL and read-only MCP. [web.ts](worker/web.ts) serves discovery resources.

```sh
curl -i "http://localhost:8787/v1/matt/employment?technology=Python&year=2019"
curl -H "Accept: text/markdown" http://localhost:8787/v1/matt/resumes/generic-techie
curl http://localhost:8787/openapi.json
```

GraphQL accepts short queries without aliases, fragments or introspection. Use the playground for examples. The MCP endpoint is `http://localhost:8787/mcp` over stateless Streamable HTTP. The signed-in simulation API records hire, promote, fire and exit interview events for a day. See [the browser tests](tests/app.spec.ts) for an entire session.

## Refresh the data

`npm run sync` reads the published complete Word document in the adjacent matthewdeanmartin checkout. The existing Generic Techie snapshot supplies role checks, tools and projects. No contact block is imported into D1. Review [the snapshot](data/complete.json) before publication. All its contents are public in this repository. IDs follow unchanged bullet text. For a wording edit, restore the previous ID during review if it still represents the same bullet.

`node scripts/seed.mjs` reports the expected checksum if the snapshot changed. After review, put that value in `data/approved.sha256` and run `npm run seed`. Only the PUBLIC database receives the generated SQL. Dates have year precision. Calendar coverage includes each year once and does not establish full-time experience with a skill.

## Quality gates

```sh
npm run check
npm run migrate
npm run seed
npm exec -- playwright install chromium --only-shell
npm test
```

The check includes formatting, Worker type checking, the Angular production build and a deployment dry run. Run it with the dev server stopped, or restart the server after the build. Tests use local D1 and Chromium virtual authenticators. The [app workflow](../.github/workflows/hirematt.yml) runs independently of Pages.

## First Cloudflare release

The checked-in configuration is for local development. No deployment happens on push.

1. Enable the default workers.dev subdomain in your Cloudflare account. Create two D1 databases with `npx wrangler d1 create hirematt-public` and `npx wrangler d1 create hirematt-private`. Keep their IDs in that order.
2. Create a Turnstile widget for the Worker hostname. The site key is public. Keep its secret out of source control. Run the following with your values.

```sh
npm run configure -- https://hirematt.SUBDOMAIN.workers.dev PUBLIC_ID PRIVATE_ID SITE_KEY
npm run check
node scripts/seed.mjs
npx wrangler d1 migrations apply PUBLIC --remote --config wrangler.production.json
npx wrangler d1 migrations apply PRIVATE --remote --config wrangler.production.json
npx wrangler d1 execute PUBLIC --remote --file seed.sql --config wrangler.production.json
npx wrangler deploy --config wrangler.production.json
npx wrangler secret put TURNSTILE_SECRET --config wrangler.production.json
```

3. Register your passkey on the live origin and add a backup. Set your production account UUID using `npx wrangler secret put ADMIN_ID --config wrangler.production.json`. The first registrant gets no special privileges. The API checks Turnstile in production, including the hostname and action.
4. Verify sign-in, owner isolation, review status, the scheduled cleanup, CPU time and rate limits on the live Worker. Then set the GitHub Actions **repository variable** `HIREMATT_ORIGIN` to the HTTPS origin with no trailing slash. Run **Quality gates and Pages** manually once. Until then, the public menu offers LinkedIn. Subsequent app releases don't need a Pages rebuild.

The public résumé, app and data releases are separate. Deploy code with the production config. Apply new migrations before code that uses them. Re-run the PUBLIC seed only when publishing a reviewed snapshot. Never point it at PRIVATE.

## Limits

The Worker caps API traffic at 60 requests per minute per client IP using a Cloudflare rate limit binding in production. Requests expire after 90 days of inactivity. Sessions and simulations expire after a day. Daily cleanup removes expired rows. The Webmention inbox stores up to 100 unverified public URLs for manual review and never fetches them. Sign-in uses passkeys. There’s no IndieAuth provider, automatic LinkedIn posting, email service or connection to a corporate hiring system.

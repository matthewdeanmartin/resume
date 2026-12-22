// Create a local production configuration. This never contacts Cloudflare.
import config from "../wrangler.json" with { type: "json" };
import { writeFileSync } from "node:fs";
const [origin, publicId, privateId, site] = process.argv.slice(2);
if (
  !/^https:\/\/hirematt\.[a-z0-9-]+\.workers\.dev$/.test(origin) ||
  !site ||
  publicId === privateId ||
  ![publicId, privateId].every((id) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))
)
  throw Error(
    "Expected https://hirematt.<subdomain>.workers.dev, two distinct D1 IDs and a Turnstile site key",
  );
config.vars = { APP_ORIGIN: origin, TURNSTILE_SITE: site };
config.d1_databases[0].database_id = publicId;
config.d1_databases[1].database_id = privateId;
config.workers_dev = true;
config.preview_urls = false;
writeFileSync("wrangler.production.json", JSON.stringify(config, null, 2) + "\n");

import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { etag } from "hono/etag";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { type App, type Env, day, fail } from "./env";
import auth from "./auth";
import web from "./web";
import account from "./private";
import { jobs } from "./jobs";
import { graphql, mcp, view } from "./protocols";
import { availability, markdown, keywords, contains } from "../shared/model";
import resume from "../../hire-matt/src/data/resume.json";
const app = new Hono<App>();
app.onError((error, c) => {
  const status =
    error instanceof HTTPException
      ? error.status
      : error instanceof z.ZodError || error instanceof SyntaxError
        ? 400
        : 500;
  if (status === 500 && c.env.APP_ORIGIN.startsWith("http:")) console.error(error);
  return c.json(
    {
      title:
        error instanceof HTTPException
          ? error.message
          : status === 400
            ? c.req.path.startsWith("/v1/requests")
              ? "Check the public profile and job links."
              : "Check your query or request body."
            : "Service unavailable",
      status,
    },
    status,
    { "Content-Type": "application/problem+json", "Cache-Control": "no-store" },
  );
});
app.notFound((c) => c.json({ title: "Not found", status: 404 }, 404));
app.use("*", bodyLimit({ maxSize: 32768 }));
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
  if (
    c.env.APP_ORIGIN === "http://localhost:8787" &&
    !["localhost", "127.0.0.1"].includes(new URL(c.req.url).hostname)
  )
    fail(503, "Set the application origin before deployment");
  if (
    !c.env.APP_ORIGIN.startsWith("http://localhost:") &&
    !(
      await c.env.LIMIT.limit({
        key: c.req.header("cf-connecting-ip") ?? "unknown",
      })
    ).success
  )
    fail(429, "Please try again in a minute");
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method) && c.req.path !== "/webmention") {
    const origin = c.req.header("origin");
    if ((origin && origin !== c.env.APP_ORIGIN) || (!origin && c.req.header("cookie")))
      fail(403, "Invalid origin");
    if (
      c.req.method !== "DELETE" &&
      !/^application\/json(?:;|$)/i.test(c.req.header("content-type") ?? "")
    )
      fail(400, "Send JSON");
  }
  await next();
});
app.options("*", (c) => c.body(null, 204, { Allow: "GET, HEAD, POST, PATCH, DELETE, OPTIONS" }));
app.route("/auth", auth);
app.route("/", web);
app.post("/graphql", graphql);
app.post("/mcp", mcp);
const resources = [
  "employment",
  "skills",
  "projects",
  "availability",
  "bullets",
  "evidence",
  "resumes",
];
const links = Object.fromEntries(resources.map((name) => [name, { href: "/v1/matt/" + name }]));
app.get("/v1", (c) =>
  c.json({
    _links: { matt: { href: "/v1/matt" }, docs: { href: "/openapi.json" } },
  }),
);
app.use("/v1/matt*", etag());
app.get("/v1/matt", (c) =>
  c.json({
    name: resume.name,
    summary: resume.summary,
    education: resume.education,
    availability,
    _links: { self: { href: "/v1/matt" }, ...links },
  }),
);
app.get("/v1/matt/:resource/:id?", async (c) => {
  const { resource, id } = c.req.param();
  if (!resources.includes(resource)) fail(404, "Unknown resource");
  const q = c.req.query();
  const year = q.asOf
    ? Number(z.iso.date().parse(q.asOf).slice(0, 4))
    : q.year
      ? Number(q.year)
      : undefined;
  const all = await jobs(c);
  if (id === "generic-techie" && resource === "resumes")
    for (const j of all) {
      const original = resume.jobs.find((r) => r.company === j.company)!;
      j.bullets = original.bullets
        .filter((b) => b.roles.includes(resume.defaultRole))
        .map(
          ({ text }, index) =>
            j.bullets.find((b) => b.text === text) ?? {
              id: j.id + ".generic." + index,
              text,
            },
        );
    }
  const selected = view(all, { technology: q.technology, year });
  if (q.sort === "startDate") selected.reverse();
  const bullets = selected.flatMap((j) => j.bullets.map((b) => ({ ...b, job: j.id })));
  const skills =
    resource !== "skills"
      ? []
      : keywords.filter((k) =>
          selected.some(
            (j) => contains(j.tools.join(" "), k) || j.bullets.some((b) => contains(b.text, k)),
          ),
        );
  c.header("Cache-Control", "public, max-age=300");
  c.header("Vary", "Accept");
  c.header("Link", '</v1/matt>; rel="up"');
  const accept = c.req.header("accept") ?? "*/*";
  if (resource === "resumes" && id && !["generic-techie", "complete"].includes(id))
    fail(404, "Unknown version");
  if (resource === "employment" && id && !selected.some((job) => job.id === id))
    fail(404, "Unknown role");
  if (accept.includes("text/markdown") && ["resumes", "employment"].includes(resource))
    return c.body(
      markdown(
        resource === "employment" && id ? selected.filter((job) => job.id === id) : selected,
      ),
      200,
      {
        "Content-Type": "text/markdown; charset=utf-8",
      },
    );
  if (!/\*\/\*|application\/(hal\+)?json/.test(accept)) fail(406, "Request JSON or Markdown");
  if (resource === "availability" && !id) return c.json({ availability });
  if (resource === "resumes" && (!id || ["generic-techie", "complete"].includes(id)))
    return c.json({
      name: resume.name,
      summary: resume.summary,
      education: resume.education,
      employment: selected,
    });
  const rows =
    resource === "employment"
      ? selected
      : resource === "skills"
        ? skills.map((name) => ({ id: name.toLowerCase(), name }))
        : resource === "projects"
          ? resume.projects
              .filter((p) => p.year <= (year ?? Infinity))
              .map((p) => ({ ...p, id: p.name }))
          : resource === "resumes"
            ? []
            : bullets;
  if (id) return c.json(rows.find((row) => row.id === id) ?? fail(404, "Unknown item"));
  const limit = z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .parse(q.limit ?? 100);
  const offset = z.coerce
    .number()
    .int()
    .min(0)
    .max(10000)
    .parse(q.offset ?? 0);
  return c.json({
    items: rows.slice(offset, offset + limit),
    total: rows.length,
    _links: {
      self: { href: c.req.path + new URL(c.req.url).search },
      up: { href: "/v1/matt" },
    },
  });
});
app.get("/openapi.json", (c) => {
  const paths: Record<string, unknown> = {};
  for (const [path, methods] of Object.entries({
    "/v1": "get",
    "/v1/matt": "get",
    ...Object.fromEntries(resources.map((r) => ["/v1/matt/" + r, "get"])),
    "/v1/me": "get delete",
    "/v1/requests": "get post",
    "/v1/requests/{id}": "get patch delete",
    "/v1/simulations": "post",
    "/v1/simulations/{id}": "get delete",
    "/v1/simulations/{id}/jobs/{job}": "post patch delete",
    "/v1/simulations/{id}/exit-interviews": "post",
    "/v1/admin/requests": "get",
    "/v1/admin/requests/{id}": "patch",
    "/v1/admin/mentions": "get",
  })) {
    paths[path] = Object.fromEntries(
      String(methods)
        .split(" ")
        .map((method) => [
          method,
          {
            parameters: Array.from(path.matchAll(/\{(\w+)\}/g), ([, name]) => ({
              name,
              in: "path",
              required: true,
              schema: { type: "string" },
            })),
            responses: {
              "2XX": { description: "Success" },
              default: { description: "Problem details" },
            },
          },
        ]),
    );
  }
  return c.json({
    openapi: "3.1.0",
    info: { title: "Hire Matt", version: "1.0.0" },
    paths,
  });
});
app.route("/v1", account);
export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env) {
    const now = Date.now();
    await env.PRIVATE.batch([
      ...["sessions", "challenges", "simulations"].map((t) =>
        env.PRIVATE.prepare("DELETE FROM " + t + " WHERE expires<?").bind(now),
      ),
      ...["requests", "mentions"].map((t) =>
        env.PRIVATE.prepare("DELETE FROM " + t + " WHERE updated<?").bind(now - 90 * day),
      ),
    ]);
  },
};

import { Hono } from "hono";
import { z } from "zod";
import { owner } from "./auth";
import { jobs } from "./jobs";
import { fail, day, uuid, verifyHuman, type App, type C } from "./env";
import {
  intents,
  relationships,
  interviews,
  statuses,
  type Intent,
  type Details,
} from "../shared/model";
const profile = z
  .string()
  .max(160)
  .regex(
    /^https:\/\/(?:github\.com\/[a-z0-9-]+|(?:www\.)?linkedin\.com\/in\/[a-z0-9_-]+|bsky\.app\/profile\/[a-z0-9.-]+|mastodon\.social\/@[a-z0-9_]+)\/?$/i,
  );
const schema = z
  .object({
    kind: z.enum(Object.keys(intents) as Intent[]),
    profile,
    posting: z.string().max(400),
    relationship: z.enum(relationships),
    interview: z.enum([...interviews, ""]),
  })
  .strict();
export function validate(data: unknown) {
  const d = schema.parse(data);
  if (d.kind === "interview" && !d.interview) fail(400, "Pick an interview type");
  if (d.kind !== "reference" || d.posting) {
    if (!URL.canParse(d.posting)) fail(400, "A public posting URL is required");
    const url = new URL(d.posting);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.hash ||
      url.search ||
      url.pathname === "/"
    )
      fail(400, "Use a public HTTPS job link without tracking parameters");
    if (
      (d.kind === "referral" ||
        (d.kind !== "reference" && Date.now() >= Date.UTC(2027, 0, 1, 5))) &&
      !/(^|\.)boozallen\.com$/.test(url.hostname)
    )
      fail(400, "Please use a public Booz Allen posting");
  }
  return d;
}
const api = new Hono<App>();
api.use("*", async (c, next) => {
  const key = await owner(c);
  if (!key) fail(401, "Sign in to continue");
  c.set("owner", key);
  await next();
});
api.get("/me", (c) => c.json({ id: c.get("owner"), admin: c.env.ADMIN_ID === c.get("owner") }));
api.delete("/me", async (c) => {
  await c.env.PRIVATE.prepare("DELETE FROM accounts WHERE id=?").bind(c.get("owner")).run();
  return c.body(null, 204);
});
function ticket(row: { id: string; status: string; details: string }) {
  return {
    id: row.id,
    status: row.status,
    ...(JSON.parse(row.details) as Details),
  };
}
export async function list(c: C, admin = false, id?: string) {
  const results = await c.env.PRIVATE.prepare(
    "SELECT id,status,details FROM requests WHERE " +
      (admin ? "1=1" : "owner=?") +
      (id ? " AND id=?" : "") +
      " ORDER BY updated DESC LIMIT 100",
  )
    .bind(...(admin ? [] : [c.get("owner")]), ...(id ? [id] : []))
    .all<Parameters<typeof ticket>[0]>();
  return results.results.map(ticket);
}
api.get("/requests", async (c) => c.json(await list(c)));
api.get("/requests/:id", async (c) =>
  c.json((await list(c, false, c.req.param("id")))[0] ?? fail(404, "Unknown request")),
);
export async function create(c: C, details: Details, token: string) {
  await verifyHuman(c, token, "submit");
  const id = uuid(),
    user = c.get("owner");
  const r = await c.env.PRIVATE.prepare(
    "INSERT INTO requests SELECT ?,?,?,'Submitted',? WHERE (SELECT count(*) FROM requests WHERE owner=?)<25",
  )
    .bind(id, user, JSON.stringify(details), Date.now(), user)
    .run();
  if (!r.meta.changes) fail(409, "Account request limit reached");
  return { id, status: "Submitted", ...details };
}
api.post("/requests", async (c) => {
  const { token, ...body } = await c.req.json<{ token: string } & Details>();
  const result = await create(c, validate(body), token);
  c.header("Location", "/v1/requests/" + result.id);
  return c.json(result, 201);
});
api.patch("/requests/:id", async (c) => {
  const body = await c.req.json<Record<string, unknown>>();
  const previous = (await list(c, false, c.req.param("id")))[0] ?? fail(404, "Unknown request");
  const { id, status, ...details } = previous;
  if (status === "Withdrawn") fail(409, "Already withdrawn");
  const withdraw = body.status === "Withdrawn";
  const result = await c.env.PRIVATE.prepare(
    "UPDATE requests SET details=?,status=?,updated=? WHERE id=? AND owner=? AND status=?",
  )
    .bind(
      JSON.stringify(withdraw ? details : validate({ ...details, ...body })),
      withdraw ? "Withdrawn" : "Submitted",
      Date.now(),
      id,
      c.get("owner"),
      status,
    )
    .run();
  if (!result.meta.changes) fail(409, "Refresh your requests");
  return c.body(null, 204);
});
api.delete("/requests/:id", async (c) => {
  const r = await c.env.PRIVATE.prepare("DELETE FROM requests WHERE id=? AND owner=?")
    .bind(c.req.param("id"), c.get("owner"))
    .run();
  if (!r.meta.changes) fail(404, "Unknown request");
  return c.body(null, 204);
});
api.use("/admin/*", async (c, next) => {
  if (c.get("owner") !== c.env.ADMIN_ID) fail(403, "Private dashboard");
  await next();
});
api.get("/admin/mentions", async (c) =>
  c.json(
    (
      await c.env.PRIVATE.prepare(
        "SELECT source,updated FROM mentions ORDER BY updated DESC LIMIT 100",
      ).all()
    ).results,
  ),
);
api.get("/admin/requests", async (c) => c.json(await list(c, true)));
api.patch("/admin/requests/:id", async (c) => {
  const status = z
    .enum(statuses.slice(1, -1))
    .parse((await c.req.json<Record<string, unknown>>()).status);
  const r = await c.env.PRIVATE.prepare(
    "UPDATE requests SET status=?,updated=? WHERE id=? AND status!='Withdrawn'",
  )
    .bind(status, Date.now(), c.req.param("id"))
    .run();
  if (!r.meta.changes) fail(404, "No active request");
  return c.body(null, 204);
});
api.post("/simulations", async (c) => {
  const id = uuid(),
    user = c.get("owner");
  const result = await c.env.PRIVATE.prepare(
    "INSERT INTO simulations SELECT ?,?,'[]',? WHERE (SELECT count(*) FROM simulations WHERE owner=?)<10",
  )
    .bind(id, user, Date.now() + day, user)
    .run();
  if (!result.meta.changes) fail(409, "Simulation limit reached");
  c.header("Location", "/v1/simulations/" + id);
  return c.json({ id }, 201);
});
api.post("/simulations/:id/exit-interviews", async (c) => {
  const reason = z
    .enum(["Project complete", "Contract ended", "Reorganization"])
    .parse((await c.req.json<{ reason: string }>()).reason);
  const updated = await c.env.PRIVATE.prepare(
    "UPDATE simulations SET history=json_insert(history,'$[#]',json(?)) WHERE id=? AND owner=? AND expires>? AND json_array_length(history)<50 AND json_extract(history,'$[#-1].action')='fire'",
  )
    .bind(
      JSON.stringify({ action: "exit-interview", reason }),
      c.req.param("id"),
      c.get("owner"),
      Date.now(),
    )
    .run();
  if (!updated.meta.changes) fail(409, "Fire me first.");
  return c.json({ reason }, 201);
});
api.get("/simulations/:id", async (c) => {
  const h = await c.env.PRIVATE.prepare(
    "SELECT history FROM simulations WHERE id=? AND owner=? AND expires>?",
  )
    .bind(c.req.param("id"), c.get("owner"), Date.now())
    .first<string>("history");
  if (!h) fail(404, "Unknown simulation");
  const history = JSON.parse(h) as { action: string; job: string; title: string }[];
  const roles = (await jobs(c)).map(({ id, title, company }) => ({ id, title, company }));
  for (const event of history) {
    if (event.action === "exit-interview") continue;
    const index = roles.findIndex((role) => role.id === event.job);
    if (event.action === "fire") {
      if (index >= 0) roles.splice(index, 1);
    } else if (index >= 0) roles[index].title = event.title;
    else if (event.action === "hire")
      roles.unshift({ id: event.job, title: event.title, company: "Simulation" });
  }
  return c.json({ history, roles });
});
api.delete("/simulations/:id", async (c) => {
  await c.env.PRIVATE.prepare("DELETE FROM simulations WHERE id=? AND owner=?")
    .bind(c.req.param("id"), c.get("owner"))
    .run();
  return c.body(null, 204);
});
api.on(["POST", "PATCH", "DELETE"], "/simulations/:id/jobs/:job", async (c) => {
  const action = { POST: "hire", PATCH: "promote", DELETE: "fire" }[c.req.method];
  const event = {
    action,
    job: z.string().max(64).parse(c.req.param("job")),
    title:
      action === "fire"
        ? null
        : z
            .string()
            .min(2)
            .max(80)
            .parse((await c.req.json<Record<string, unknown>>()).title),
  };
  const r = await c.env.PRIVATE.prepare(
    "UPDATE simulations SET history=json_insert(history,'$[#]',json(?)) WHERE id=? AND owner=? AND expires>? AND json_array_length(history)<50",
  )
    .bind(JSON.stringify(event), c.req.param("id"), c.get("owner"), Date.now())
    .run();
  if (!r.meta.changes) fail(404, "Missing, expired or full simulation");
  return c.json(event);
});
export default api;

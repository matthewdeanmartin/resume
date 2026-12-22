import { Hono } from "hono";
import { type App, fail } from "./env";
import { jobs } from "./jobs";
import resume from "../../hire-matt/src/data/resume.json";
import { keywords, contains } from "../shared/model";
const app = new Hono<App>();
const home = "https://matthewdeanmartin.github.io/resume/";
app.get("/.well-known/webfinger", (c) => {
  const id = "acct:matt@" + new URL(c.env.APP_ORIGIN).host;
  if (![id, c.env.APP_ORIGIN + "/", home].includes(c.req.query("resource") ?? ""))
    fail(404, "Unknown profile");
  return c.json(
    {
      subject: id,
      aliases: [home],
      links: [
        {
          rel: "http://webfinger.net/rel/profile-page",
          type: "text/html",
          href: home,
        },
        {
          rel: "alternate",
          type: "application/json",
          href: c.env.APP_ORIGIN + "/resume.json",
        },
      ],
    },
    200,
    {
      "Content-Type": "application/jrd+json",
      "Access-Control-Allow-Origin": "*",
    },
  );
});
app.get("/feed.json", async (c) =>
  c.json(
    {
      version: "https://jsonfeed.org/version/1.1",
      title: "Matthew Martin · Work history",
      home_page_url: home,
      feed_url: c.env.APP_ORIGIN + "/feed.json",
      items: (await jobs(c)).map((j) => ({
        id: j.id,
        title: j.title + " at " + j.company,
        url: c.env.APP_ORIGIN + "/v1/matt/employment/" + j.id,
        content_text: j.bullets.map((b) => b.text).join("\n"),
      })),
    },
    200,
    { "Content-Type": "application/feed+json" },
  ),
);
app.get("/resume.json", async (c) =>
  c.json({
    basics: {
      name: resume.name,
      summary: resume.summary,
      url: home,
      profiles: Object.entries(resume.profiles).map(([network, url]) => ({
        network,
        url,
      })),
    },
    work: (await jobs(c)).map((j) => ({
      name: j.company,
      position: j.title,
      startDate: String(j.start),
      endDate: j.end?.toString(),
      highlights: j.bullets.map((b) => b.text),
    })),
    projects: resume.projects,
  }),
);
app.get("/badges/experience.svg", async (c) => {
  const count = (await jobs(c)).length;
  return c.body(
    '<svg xmlns="http://www.w3.org/2000/svg" width="175" height="28" role="img" aria-label="Matt · ' +
      count +
      ' roles"><rect width="175" height="28" fill="#202020"/><text x="87" y="19" font-family="sans-serif" font-size="14" fill="white" text-anchor="middle">Matthew Martin · ' +
      count +
      " roles</text></svg>",
    200,
    { "Content-Type": "image/svg+xml", "Cache-Control": "public,max-age=3600" },
  );
});
app.get("/skills.json", async (c) => {
  const all = await jobs(c);
  return c.json(
    keywords.filter((k) => all.some((j) => j.bullets.some((b) => contains(b.text, k)))),
  );
});
// The source has year precision only. Use January 1 as an annual retrospective.
app.get("/career.ics", async (c) => {
  const rows = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hire Matt//Career retrospective//EN"];
  for (const j of await jobs(c)) {
    rows.push(
      "BEGIN:VEVENT",
      "UID:" + j.id + "@" + new URL(c.env.APP_ORIGIN).hostname,
      "DTSTAMP:20261221T000000Z",
      "DTSTART;VALUE=DATE:" + j.start + "0101",
      "RRULE:FREQ=YEARLY",
      "SUMMARY:Year in review - " + j.company + " (" + j.start + ")",
      "END:VEVENT",
    );
  }
  return c.body([...rows, "END:VCALENDAR", ""].join("\r\n"), 200, {
    "Content-Type": "text/calendar; charset=utf-8",
  });
});
// Inbox only. Never fetch an arbitrary URL, and never publish a backlink automatically.
app.post("/webmention", async (c) => {
  const body = await c.req.parseBody();
  const { source, target } = body;
  if (
    typeof source !== "string" ||
    typeof target !== "string" ||
    source.length > 300 ||
    !URL.canParse(source) ||
    target !== c.env.APP_ORIGIN + "/"
  )
    fail(400, "Invalid mention");
  const link = new URL(source);
  if (
    link.protocol !== "https:" ||
    link.username ||
    link.password ||
    link.search ||
    link.hash ||
    link.origin === c.env.APP_ORIGIN
  )
    fail(400, "Public HTTPS links only");
  await c.env.PRIVATE.prepare(
    "INSERT OR IGNORE INTO mentions SELECT ?,?,? WHERE (SELECT count(*) FROM mentions)<100",
  )
    .bind(link.href, target, Date.now())
    .run();
  return c.body(null, 202);
});
export default app;

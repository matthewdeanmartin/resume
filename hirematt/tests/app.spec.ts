import { expect, test, type Page } from "@playwright/test";
const origin = "http://localhost:8787";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
async function authenticator(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}
test("guest links, copy intent and mobile layout", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/auth/") || r.url().includes("/v1/")) requests.push(r.url());
  });
  await page.setViewportSize({ width: 360, height: 800 });
  for (const kind of ["referral", "reference", "interview", "opportunity"]) {
    await page.goto("/?intent=" + kind);
    await expect(button(page, "Copy message")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await button(page, "Copy message").click();
    await expect(page.getByRole("status")).toContainText("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Hi Matt");
  }
  expect(requests).toEqual([]);
});
test("passkey registration, explicit submit, personal CRUD, second user isolation and sign in", async ({
  page,
  browser,
}) => {
  await authenticator(page);
  await page.goto("/?intent=referral");
  await page.getByLabel("Your public profile").fill("https://github.com/example");
  await page.getByLabel(/Public job posting/).fill("https://careers.boozallen.com/jobs/123");
  await page.locator("select").first().selectOption("Former colleague");
  await button(page, "Continue to sign in →").click();
  await button(page, "Create a passkey").click();
  await expect(page.getByRole("status")).toContainText("Signed in");
  const api = page.request;
  expect(await (await api.get("/v1/requests")).json()).toEqual([]);
  await button(page, "Submit request →").click();
  await expect(button(page, "Edit")).toBeVisible();
  const [entry] = await (await api.get("/v1/requests")).json();
  const url = "/v1/requests/" + entry.id;
  const headers = { Origin: origin };
  const sim = await api.post("/v1/simulations", { headers, data: {} });
  expect(sim.status()).toBe(201);
  const simPath = sim.headers().location;
  expect(
    (
      await api.post(simPath + "/jobs/dev", {
        headers,
        data: { title: "Developer" },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await api.patch(simPath + "/jobs/dev", {
        headers,
        data: { title: "Senior Developer" },
      })
    ).status(),
  ).toBe(200);
  expect((await api.delete(simPath + "/jobs/dev", { headers })).status()).toBe(200);
  expect(
    (
      await api.post(simPath + "/exit-interviews", {
        headers,
        data: { reason: "Contract ended" },
      })
    ).status(),
  ).toBe(201);
  expect((await (await api.get(simPath)).json()).history).toHaveLength(4);
  const other = await browser.newPage({ baseURL: origin });
  await authenticator(other);
  await other.goto("/?intent=requests");
  await button(other, "Create a passkey").click();
  await expect(button(other, "Sign out")).toBeVisible();
  expect((await other.request.get(simPath)).status()).toBe(404);
  expect((await other.request.get(url)).status()).toBe(404);
  expect((await other.request.delete(url, { headers: { Origin: origin } })).status()).toBe(404);
  expect((await other.request.get("/v1/admin/requests")).status()).toBe(403);
  expect((await api.delete(url, { headers: { Origin: "https://example.org" } })).status()).toBe(
    403,
  );
  await other.request.delete("/v1/me", { headers: { Origin: origin } });
  await other.close();
  await button(page, "Edit").click();
  await page.getByLabel(/Public job posting/).fill("https://careers.boozallen.com/jobs/456");
  await button(page, "Save changes →").click();
  await expect(page.getByText(/jobs\/456/)).toBeVisible();
  await button(page, "Sign out").click();
  await button(page, "Sign in").click();
  await button(page, "Use a passkey").click();
  await button(page, "Withdraw").click();
  await expect(page.getByText(/Withdrawn/)).toBeVisible();
  page.on("dialog", (d) => d.accept());
  await button(page, "Delete").click();
  await expect(page.getByText("No requests yet.")).toBeVisible();
  await button(page, "Delete account").click();
  await expect(button(page, "Sign in")).toBeVisible();
  expect((await api.get("/v1/me")).status()).toBe(401);
});
test("public work history, evidence and API explorer", async ({ page }) => {
  await page.goto("/?intent=explore");
  await expect(page.locator("article")).toHaveCount(9);
  await page.getByRole("combobox", { name: "Technology" }).fill("Python");
  await page.locator("summary").first().click();
  await page.getByLabel("Job description").fill("Python and Ruby");
  await expect(page.getByText(/No documented match/)).toContainText("Ruby");
  await button(page, "Save").first().click();
  await button(page, "Shortlist (1)").click();
  await expect(page.locator("li")).toHaveCount(1);
  await page.locator("summary").last().click();
  await page.getByText("Compare the complete résumé", { exact: false }).click();
  await expect(page.getByText(/bullets in the long version/)).toBeVisible();
  await button(page, "Developers").click();
  for (const [name, text] of [
    ["REST", "Python"],
    ["GraphQL", "employer"],
    ["MCP", "get_resume"],
  ]) {
    await button(page, name).click();
    await button(page, "Run " + name + " →").click();
    await expect(page.locator("pre")).toContainText(text);
  }
});
test("REST caching, historical filters, MCP invocation and bounded queries", async ({
  request,
}) => {
  const path = "/v1/matt/employment?year=2005";
  const r = await request.get(path);
  expect((await r.json()).total).toBe(2);
  expect(
    (
      await request.get(path, {
        headers: { "If-None-Match": r.headers().etag },
      })
    ).status(),
  ).toBe(304);
  expect(
    (
      await request.get("/v1/matt/resumes", {
        headers: { Accept: "text/markdown" },
      })
    ).headers()["content-type"],
  ).toContain("text/markdown");
  expect((await request.post("/graphql", { data: { query: "{ x:matt{name} }" } })).status()).toBe(
    400,
  );
  const mcp = await request.post("/mcp", {
    headers: { Accept: "application/json, text/event-stream" },
    data: {
      method: "tools/call",
      jsonrpc: "2.0",
      id: 1,
      params: { name: "get_availability", arguments: {} },
    },
  });
  expect((await mcp.json()).result.content[0].text).toContain("Booz Allen");
  expect((await request.get("/v1/requests")).status()).toBe(401);
});

test("discovery links and minimal Webmention inbox", async ({ request }) => {
  for (const path of [
    "/feed.json",
    "/resume.json",
    "/badges/experience.svg",
    "/career.ics",
    "/.well-known/webfinger?resource=acct:matt@localhost:8787",
    "/openapi.json",
  ]) {
    expect((await request.get(path)).ok(), path).toBeTruthy();
  }
  expect(
    (
      await request.post("/webmention", {
        form: { source: "https://example.com/post", target: origin + "/" },
      })
    ).status(),
  ).toBe(202);
  expect((await request.get("/v1/admin/mentions")).status()).toBe(401);
});

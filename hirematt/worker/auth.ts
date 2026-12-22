import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { type App, type C, fail, uuid, day, verifyHuman } from "./env";

const session = (c: C) =>
  c.env.APP_ORIGIN.startsWith("https:") ? "__Host-session" : "local-session";
export async function owner(c: C) {
  const key = getCookie(c, session(c));
  return key
    ? await c.env.PRIVATE.prepare("SELECT owner FROM sessions WHERE id=? AND expires>?")
        .bind(key, Date.now())
        .first<string>("owner")
    : null;
}
const api = new Hono<App>();
api.get("/config", (c) => c.json({ site: c.env.TURNSTILE_SITE ?? "" }));
api.post("/options", async (c) => {
  const { action, token } = await c.req.json<{
    action: string;
    token: string;
  }>();
  if (!["register", "login", "add"].includes(action)) fail(400, "Unknown action");
  await verifyHuman(c, token, "auth");
  const db = c.env.PRIVATE;
  const account = action === "add" ? await owner(c) : action === "register" ? uuid() : null;
  if (action === "add" && !account) fail(401, "Sign in first");
  const rpID = new URL(c.env.APP_ORIGIN).hostname;
  const keys =
    action === "add"
      ? (await db.prepare("SELECT id FROM keys WHERE owner=?").bind(account).all<{ id: string }>())
          .results
      : [];
  if (keys.length >= 5) fail(409, "Passkey limit reached");
  const options = account
    ? await generateRegistrationOptions({
        rpName: "Hire Matt",
        rpID,
        userName: "Guest " + account.slice(0, 8),
        userID: new TextEncoder().encode(account),
        excludeCredentials: keys,
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
      })
    : await generateAuthenticationOptions({
        rpID,
        userVerification: "required",
      });
  const id = uuid();
  await db
    .prepare("INSERT INTO challenges VALUES(?,?,?,?,?)")
    .bind(id, options.challenge, action, account, Date.now() + 180000)
    .run();
  return c.json({ id, options });
});
api.post("/verify", async (c) => {
  const { id, response } = await c.req.json<{
    id: string;
    response: import("@simplewebauthn/server").RegistrationResponseJSON &
      import("@simplewebauthn/server").AuthenticationResponseJSON;
  }>();
  const db = c.env.PRIVATE;
  const challenge = await db
    .prepare("DELETE FROM challenges WHERE id=? AND expires>? RETURNING *")
    .bind(id, Date.now())
    .first<{ challenge: string; action: string; owner: string }>();
  if (!challenge) fail(401, "Expired challenge");
  const expected = {
    response,
    expectedChallenge: challenge.challenge,
    expectedOrigin: c.env.APP_ORIGIN,
    expectedRPID: new URL(c.env.APP_ORIGIN).hostname,
    requireUserVerification: true,
  };
  let account = challenge.owner;
  const statements: D1PreparedStatement[] = [];
  if (challenge.action === "login") {
    const key = await db.prepare("SELECT * FROM keys WHERE id=?").bind(response.id).first<{
      id: string;
      public_key: string;
      counter: number;
      owner: string;
    }>();
    if (!key) fail(401, "Unknown passkey");
    const result = await verifyAuthenticationResponse({
      ...expected,
      credential: {
        id: key.id,
        publicKey: isoBase64URL.toBuffer(key.public_key),
        counter: key.counter,
      },
    }).catch(() => fail(401, "Invalid passkey"));
    if (!result.verified) fail(401, "Invalid passkey");
    account = key.owner;
    statements.push(
      db
        .prepare("UPDATE keys SET counter=max(counter,?) WHERE id=?")
        .bind(result.authenticationInfo.newCounter, key.id),
    );
  } else {
    if (challenge.action === "add" && account !== (await owner(c))) fail(403, "Account changed");
    const result = await verifyRegistrationResponse(expected).catch(() =>
      fail(401, "Invalid registration"),
    );
    if (!result.verified) fail(401, "Invalid registration");
    const key = result.registrationInfo.credential;
    if (challenge.action === "register")
      statements.push(db.prepare("INSERT INTO accounts VALUES(?)").bind(account));
    statements.push(
      db
        .prepare("INSERT INTO keys VALUES(?,?,?,?)")
        .bind(key.id, account, isoBase64URL.fromBuffer(key.publicKey), key.counter),
    );
  }
  const sid = uuid();
  statements.push(
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").bind(sid, account, Date.now() + day),
  );
  await db.batch(statements);
  setCookie(c, session(c), sid, {
    secure: session(c).startsWith("__"),
    httpOnly: true,
    sameSite: "Strict",
    path: "/",
    maxAge: 86400,
  });
  return c.json({ id: account });
});
api.post("/logout", async (c) => {
  await c.env.PRIVATE.prepare("DELETE FROM sessions WHERE id=?")
    .bind(getCookie(c, session(c)) ?? "")
    .run();
  deleteCookie(c, session(c), {
    path: "/",
    secure: session(c).startsWith("__"),
  });
  return c.body(null, 204);
});
export default api;

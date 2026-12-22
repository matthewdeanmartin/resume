import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
export type Env = {
  PUBLIC: D1Database;
  PRIVATE: D1Database;
  LIMIT: RateLimit;
  APP_ORIGIN: string;
  ADMIN_ID?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_SITE?: string;
};
export type App = { Bindings: Env; Variables: { owner: string } };
export type C = Context<App>;
export function fail(status: 400 | 401 | 403 | 404 | 409 | 429 | 503 | 406, title: string): never {
  throw new HTTPException(status, { message: title });
}
export const uuid = () => crypto.randomUUID();
export const day = 86400000;
export async function verifyHuman(c: C, token: string, action: string) {
  if (c.env.APP_ORIGIN === "http://localhost:8787" && new URL(c.req.url).hostname === "localhost")
    return;
  if (!c.env.TURNSTILE_SECRET || typeof token !== "string" || !token)
    fail(403, "Human verification required");
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({
      secret: c.env.TURNSTILE_SECRET,
      response: token,
    }),
  });
  const result = (await response.json()) as {
    success: boolean;
    hostname: string;
    action: string;
  };
  if (
    !result.success ||
    result.hostname !== new URL(c.env.APP_ORIGIN).hostname ||
    result.action !== action
  )
    fail(403, "Verification failed");
}

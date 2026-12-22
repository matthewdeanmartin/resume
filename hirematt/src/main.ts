import { Component, signal, computed, ChangeDetectorRef, inject } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { FormsModule } from "@angular/forms";
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import {
  availability,
  keywords,
  contains,
  select,
  years,
  markdown,
  intents,
  statuses,
  relationships,
  interviews,
  type Details,
  type Ticket,
  type Intent,
  type Job,
} from "../shared/model";

async function api<T>(path: string, method = "GET", data?: unknown): Promise<T> {
  const r = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok)
    throw Error(
      (await r.json().catch(() => null))?.title ?? "I couldn’t reach the app. Please try again.",
    );
  return r.status === 204 ? (undefined as T) : r.json();
}
type Account = { id: string; admin: boolean };
type Widget = {
  render: (el: Element, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Widget;
  }
}
let script: Promise<void> | undefined;
async function token(action: string) {
  const { site } = await api<{ site: string }>("/auth/config");
  if (!site) return "";
  script ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = () => resolve();
    s.onerror = () => reject(Error("Could not load verification"));
    document.head.append(s);
  });
  await script;
  return new Promise<string>((resolve, reject) => {
    const t = window.turnstile!;
    const id = t.render(document.querySelector("#verify")!, {
      sitekey: site,
      action,
      callback: (value: string) => {
        t.remove(id);
        resolve(value);
      },
      "error-callback": () => {
        t.remove(id);
        reject(Error("Please retry verification."));
      },
    });
  });
}

@Component({
  selector: "app-root",
  imports: [FormsModule],
  templateUrl: "./app.html",
})
class App {
  cd = inject(ChangeDetectorRef);
  intents = intents;
  kinds = Object.keys(intents) as Intent[];
  relationships = relationships;
  interviews = interviews;
  statuses = statuses.slice(1, -1);
  availability = availability;
  page = "home";
  message = "";
  busy = false;
  pending = "";
  login = false;
  account: Account | null = null;
  requests: Ticket[] = [];
  admin = false;
  draft: Details = this.empty("interview");
  edit = "";
  empty(kind: Intent): Details {
    return { kind, posting: "", profile: "", relationship: "", interview: "" };
  }
  today = new Date().getFullYear();
  all = signal<Job[]>([]);
  term = signal("");
  asOf = signal(this.today);
  from = signal(1998);
  posting = signal("");
  count = signal(0);
  compare = signal(false);
  generic = signal<Job[]>([]);
  extras = computed(() => {
    const original = new Set(this.generic().flatMap((j) => j.bullets.map((b) => b.text)));
    return this.all()
      .flatMap((j) => j.bullets)
      .filter((b) => !original.has(b.text));
  });
  async versions() {
    if (!this.generic().length)
      await this.run(async () =>
        this.generic.set(
          (await api<{ employment: Job[] }>("/v1/matt/resumes/generic-techie")).employment,
        ),
      );
    if (this.generic().length) this.compare.update((v) => !v);
  }
  shortlist = signal<string[]>([]);
  onlySaved = signal(false);
  keywords = keywords;
  found = computed(() => keywords.filter((k) => contains(this.posting(), k)));
  gaps = computed(() => this.found().filter((k) => !select(this.all(), k).length));
  results = computed(() => {
    let rows = select(this.all(), this.term().trim(), this.asOf(), this.from());
    const terms = this.found(),
      saved = this.shortlist();
    let remaining = this.count() || Infinity;
    return rows
      .map((j) => {
        const score = (b: { text: string }) => terms.filter((k) => contains(b.text, k)).length;
        const bullets = j.bullets
          .filter((b) => !this.onlySaved() || saved.includes(b.id))
          .sort((a, b) => score(b) - score(a))
          .slice(0, remaining);
        const showTools = !j.bullets.length && !this.onlySaved() && remaining > 0;
        remaining -= bullets.length;
        return { ...j, bullets, showTools };
      })
      .filter((j) => j.bullets.length || j.showTools);
  });
  calendar = computed(() =>
    years(
      select(this.all(), this.term().trim(), this.asOf(), this.from()),
      this.asOf(),
      this.from(),
    ),
  );
  protocol = "REST";
  query = "/v1/matt/employment?technology=Python";
  output = "";
  constructor() {
    this.navigate();
    window.addEventListener("popstate", () => {
      this.navigate();
      this.cd.markForCheck();
    });
  }
  navigate() {
    const next = new URLSearchParams(location.search).get("intent") ?? "home";
    this.login = false;
    this.message = "";
    this.edit = "";
    this.pending = "";
    this.admin = false;
    this.requests = [];
    if (this.kinds.includes(next as Intent)) {
      this.draft = this.empty(next as Intent);
      this.page = "request";
    } else this.page = ["explore", "developers", "requests", "home"].includes(next) ? next : "home";
    if (this.page === "explore" && !this.all().length)
      void this.run(async () =>
        this.all.set((await api<{ items: Job[] }>("/v1/matt/employment")).items),
      );
    if (this.page === "requests") void this.run(() => this.require("list"));
  }
  go(next: string) {
    if (this.busy) return;
    history.pushState({}, "", "/?intent=" + next);
    this.navigate();
    window.scrollTo(0, 0);
  }
  async run(work: () => Promise<unknown>) {
    if (this.busy) return;
    this.message = "";
    this.busy = true;
    try {
      await work();
    } catch (e) {
      this.message = e instanceof Error ? e.message : "Please try again.";
    } finally {
      this.busy = false;
      this.cd.markForCheck();
    }
  }
  save() {
    return this.run(() => this.require("submit"));
  }
  async require(intent: string) {
    const r = await fetch("/v1/me");
    if (r.status === 401) {
      this.account = null;
      this.pending = intent;
      this.login = true;
      this.cd.detectChanges();
      document.querySelector<HTMLElement>(".login")?.focus();
      return;
    }
    if (!r.ok) throw Error("Account service unavailable");
    const previous = this.account?.id;
    this.account = (await r.json()) as Account;
    if (intent === "submit" && previous !== this.account.id) {
      this.message = "Signed in. Review your request before submitting.";
      return;
    }
    if (intent === "submit") {
      if (this.edit) await api("/v1/requests/" + this.edit, "PATCH", this.draft);
      else
        await api("/v1/requests", "POST", {
          ...this.draft,
          token: await token("submit"),
        });
      this.edit = "";
      this.draft = this.empty("interview");
      history.pushState({}, "", "/?intent=requests");
      this.page = "requests";
      this.message = "Your request is in my inbox.";
    }
    await this.refresh(false);
  }
  auth(action: string) {
    return this.run(async () => {
      const { options, id } = await api<{
        options: Parameters<typeof startAuthentication>[0]["optionsJSON"] &
          Parameters<typeof startRegistration>[0]["optionsJSON"];
        id: string;
      }>("/auth/options", "POST", { action, token: await token("auth") });
      const response =
        action === "login"
          ? await startAuthentication({ optionsJSON: options })
          : await startRegistration({ optionsJSON: options });
      await api("/auth/verify", "POST", { response, id });
      this.login = false;
      if (action === "add") {
        this.message = "Passkey added.";
        return;
      }
      this.account = await api<Account>("/v1/me");
      if (this.pending === "submit") {
        this.message = "Signed in. Review your request and submit when you’re ready.";
        this.pending = "";
        return;
      }
      await this.refresh(false);
    });
  }
  cancel() {
    this.login = false;
    if (this.page === "requests") this.go("home");
  }
  runRefresh() {
    return this.run(() => this.refresh(!this.admin));
  }
  async refresh(admin: boolean) {
    this.admin = admin;
    this.requests = await api<Ticket[]>(admin ? "/v1/admin/requests" : "/v1/requests");
  }
  update(id: string, status?: string) {
    return this.run(async () => {
      if (!status && !confirm("Delete this request?")) return;
      await api(
        (this.admin ? "/v1/admin/requests/" : "/v1/requests/") + id,
        status ? "PATCH" : "DELETE",
        status ? { status } : undefined,
      );
      await this.refresh(this.admin);
    });
  }
  change({ id, status, ...details }: Ticket) {
    this.go(details.kind);
    this.draft = details;
    this.edit = id;
  }
  logout(remove = false) {
    return this.run(async () => {
      if (remove && !confirm("Delete this account, all passkeys, simulations and requests?"))
        return;
      await api(remove ? "/v1/me" : "/auth/logout", remove ? "DELETE" : "POST");
      this.account = null;
      this.requests = [];
      history.pushState({}, "", "/");
      this.navigate();
    });
  }
  copy() {
    return this.run(async () => {
      const intro = {
        referral: "Could you refer me for this job at Booz Allen?",
        reference: "Would you be willing to be a reference for me?",
        interview: "Could we schedule an interview?",
        opportunity: "I found an opening you might like.",
      };
      await navigator.clipboard.writeText(
        ["Hi Matt,", intro[this.draft.kind], this.draft.posting].filter(Boolean).join("\n"),
      );
      this.message = "Copied. You can paste it into a private message on LinkedIn.";
    });
  }
  toggle(id: string) {
    this.shortlist.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }
  print() {
    window.print();
  }
  download(json: boolean) {
    const a = document.createElement("a");
    a.download = "Matthew_Martin." + (json ? "json" : "md");
    const rows = this.results();
    a.href = URL.createObjectURL(
      new Blob([json ? JSON.stringify(rows, null, 2) : markdown(rows)], {
        type: json ? "application/json" : "text/markdown",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  example(name: string) {
    this.protocol = name;
    this.output = "";
    this.query =
      name === "REST"
        ? "/v1/matt/employment?technology=Python"
        : name === "GraphQL"
          ? 'query { matt { employment(technology: "Python") { employer title } } }'
          : JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }, null, 2);
  }
  execute() {
    return this.run(async () => {
      let data: unknown;
      if (this.protocol === "REST") {
        if (!/^\/v1\/matt(?:\/|\?|$)/.test(this.query) || this.query.includes(".."))
          throw Error("Use a public /v1/matt path.");
        data = await api(this.query);
      } else if (this.protocol === "GraphQL")
        data = await api("/graphql", "POST", { query: this.query });
      else
        data = await (
          await fetch("/mcp", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json, text/event-stream",
            },
            body: this.query,
          })
        ).json();
      this.output = JSON.stringify(data, null, 2);
    });
  }
}
bootstrapApplication(App).catch(console.error);

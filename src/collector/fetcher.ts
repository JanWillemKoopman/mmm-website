import { lookup } from "node:dns/promises";
import { isAllowedHost, isPrivateIp } from "../core/url";
import { sleep } from "./log";

export const USER_AGENT = "WebsiteIntelligence/1.0 (websitemonitor; respecteert robots.txt)";
export interface Budget { max_pages_per_run: number; max_requests_per_domain: number; delay_ms: number; concurrency: number; timeout_ms: number; max_retries: number; max_runtime_minutes: number; max_screenshots: number; max_new_pages_per_run: number; rotating_sample: number }
export type FetchResult = { status: number | null; finalUrl: string; body: Buffer | null; headers: Headers | null; kind: "ok" | "not_modified" | "redirect_blocked" | "timeout" | "http" | "network" | "budget"; message?: string };
const MAX_BYTES = 30 * 1024 * 1024;
const PROXIED = !!(process.env.HTTPS_PROXY || process.env.https_proxy);

/** Controleert of een host naar een openbaar adres wijst. Achter een proxy gebeurt de naamresolutie daar. */
export async function assertPublicHost(url: string) {
  if (PROXIED) return;
  const found = await lookup(new URL(url).hostname, { all: true });
  if (!found.length || found.some((a) => isPrivateIp(a.address))) throw new Error("Bestemming wijst naar een intern adres");
}

export class DomainFetcher {
  requests = 0; consecutiveBlocks = 0;
  private active = 0; private nextAt = 0; private waiters: (() => void)[] = [];
  constructor(private domains: string[], private budget: Budget, private deadline: number) { this.budget = { ...budget, concurrency: Math.min(2, Math.max(1, budget.concurrency)), delay_ms: Math.max(500, budget.delay_ms) }; }
  slowDown(seconds: number) { this.budget.delay_ms = Math.min(20000, Math.max(this.budget.delay_ms, seconds * 1000)); }
  get blocked() { return this.consecutiveBlocks >= 3; }
  get exhausted() { return this.requests >= this.budget.max_requests_per_domain || Date.now() > this.deadline; }

  /** Bewaakt parallelle verzoeken en de vertraging ertussen, ook voor browserbezoeken. */
  async slot<T>(fn: () => Promise<T>): Promise<T> {
    while (this.active >= this.budget.concurrency) await new Promise<void>((r) => this.waiters.push(r));
    this.active++;
    try {
      const wait = this.nextAt - Date.now(); this.nextAt = Math.max(Date.now(), this.nextAt) + this.budget.delay_ms;
      if (wait > 0) await sleep(wait);
      this.requests++;
      return await fn();
    } finally { this.active--; this.waiters.shift()?.(); }
  }
  note(status: number | null) { if (status === 403 || status === 429) this.consecutiveBlocks++; else if (status && status < 400) this.consecutiveBlocks = 0; }

  async get(url: string, headers: Record<string, string> = {}): Promise<FetchResult> {
    let last: FetchResult = { status: null, finalUrl: url, body: null, headers: null, kind: "network" };
    for (let attempt = 0; attempt <= this.budget.max_retries; attempt++) {
      if (this.exhausted) return { ...last, kind: "budget", message: "Crawlbudget bereikt" };
      last = await this.slot(() => this.once(url, headers));
      this.note(last.status);
      const retryable = last.kind === "timeout" || last.kind === "network" || (last.status != null && (last.status === 429 || last.status >= 500));
      if (!retryable || attempt === this.budget.max_retries) return last;
      const ra = last.headers?.get("retry-after"), after = ra ? (Number(ra) > 0 ? Number(ra) * 1000 : Date.parse(ra) - Date.now()) : 0;
      if (after > 120_000) return { ...last, message: `Server vraagt ${Math.round(after / 1000)} seconden rust` };
      await sleep(Math.max(after || 0, 1500 * 2 ** attempt * (0.8 + Math.random() * 0.4)));
    }
    return last;
  }

  private async once(start: string, headers: Record<string, string>): Promise<FetchResult> {
    let url = start; const signal = AbortSignal.timeout(this.budget.timeout_ms);
    try {
      for (let hop = 0; hop < 6; hop++) {
        // Iedere stap in een omleiding wordt opnieuw gecontroleerd.
        if (!isAllowedHost(url, this.domains)) return { status: null, finalUrl: url, body: null, headers: null, kind: "redirect_blocked", message: `Omleiding naar niet-toegestane bestemming ${new URL(url).hostname}` };
        await assertPublicHost(url);
        const r = await fetch(url, { redirect: "manual", signal, headers: { "user-agent": USER_AGENT, "accept-language": "nl-NL,nl;q=0.9", accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5", ...headers } });
        if (r.status >= 300 && r.status < 400 && r.status !== 304 && r.headers.get("location")) { await r.body?.cancel(); url = new URL(r.headers.get("location")!, url).toString(); continue; }
        if (r.status === 304) return { status: 304, finalUrl: url, body: null, headers: r.headers, kind: "not_modified" };
        const chunks: Uint8Array[] = []; let size = 0;
        if (r.body) for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) { size += c.length; if (size > MAX_BYTES) throw new Error("Antwoord is te groot"); chunks.push(c); }
        return { status: r.status, finalUrl: url, body: Buffer.concat(chunks), headers: r.headers, kind: r.ok ? "ok" : "http" };
      }
      return { status: null, finalUrl: url, body: null, headers: null, kind: "http", message: "Te veel omleidingen" };
    } catch (e) {
      const t = (e as Error).name === "TimeoutError"; const cause = (e as { cause?: { code?: string } }).cause?.code;
      return { status: null, finalUrl: url, body: null, headers: null, kind: t ? "timeout" : "network", message: t ? "Geen antwoord binnen de tijdslimiet" : `${(e as Error).message}${cause ? ` (${cause})` : ""}` };
    }
  }
}

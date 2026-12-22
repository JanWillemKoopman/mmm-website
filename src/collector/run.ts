import { randomUUID } from "node:crypto";
import type { Db } from "../lib/token-client";
import { date as dag } from "../lib/format";
import { classifyPage, pagePriority } from "../core/classify";
import { contentProblem, extract, EXTRACTION_VERSION, type Extracted, type ExtractionRules, type Section } from "../core/extract";
import { diffSnapshots, groupChanges, nextRemovalState, type Change, type CheckOutcome, type Comparable, type Relevance } from "../core/diff";
import { detectCandidates, isExtension, matchCampaign, offerType, statusAfterMiss, type Candidate, type KnownCampaign } from "../core/campaigns";
import { parseRobots, type Robots } from "../core/robots";
import { collectSitemaps, sitemapLooksBroken } from "../core/sitemap";
import { isAllowedHost, isCrawlTrap, matchesPattern, normalizeUrl, trustedCanonical, urlKey } from "../core/url";
import { isPromotion } from "../core/promo";
import { BrowserPool, type BrowserRules, type Capture } from "./browser";
import { DomainFetcher, type Budget, type FetchResult } from "./fetcher";
import { log } from "./log";
import { allRows, inChunks, must, saveScreenshot } from "./store";

export type RunType = "full" | "morning" | "evening" | "discovery" | "homepage_only" | "campaigns_only" | "retry_failed";
export interface RunOptions { type: RunType; trigger: "schedule" | "manual" | "dashboard" | "local"; runKey: string; competitorId?: string; pageId?: string; dryRun?: boolean; forceScreenshot?: boolean; maxPages?: number; githubUrl?: string; scheduledFor?: string }

interface Competitor { id: string; slug: string; name: string; website: string; baseline_status: string; active: boolean; domains: string[]; settings: any; monitored: { url: string; priority: number }[] }
interface PageRow { id: string; normalized_url: string; domain: string; path: string; title: string | null; page_type: string; page_group: string; classification_source: string; classification_confidence: number; priority: number; monitoring_status: string; status: string; is_homepage: boolean; in_baseline: boolean; in_sitemap: boolean; sitemap_lastmod: string | null; recheck: boolean; etag: string | null; last_modified: string | null; current_snapshot_id: string | null; snapshot_count: number; gone_count: number; gone_since: string | null; error_count: number; last_checked_at: string | null; last_success_at: string | null; last_changed_at: string | null; redirect_target: string | null; first_seen_at: string }
const PAGE_COLS = "id,normalized_url,domain,path,title,page_type,page_group,classification_source,classification_confidence,priority,monitoring_status,status,is_homepage,in_baseline,in_sitemap,sitemap_lastmod,recheck,etag,last_modified,current_snapshot_id,snapshot_count,gone_count,gone_since,error_count,last_checked_at,last_success_at,last_changed_at,redirect_target,first_seen_at";
interface Counters { checked: number; ok: number; failed: number; fresh: number; changes: number; shots: number; errors: number; skipped: number; bytes: number }
const HOUR = 3600e3;

/** Netwerk en browser zijn vervangbaar, zodat de keten te testen is zonder echte websites te belasten. */
export interface Deps { net?: (domains: string[], budget: Budget, deadline: number) => DomainFetcher; pool?: Pick<BrowserPool, "capture" | "close"> }

export async function run(db: Db, o: RunOptions, deps: Deps = {}) {
  const settings = Object.fromEntries(((await must(db.from("wi_application_settings").select("key,value"), "Instellingen")) as { key: string; value: any }[]).map((s) => [s.key, s.value]));
  const comps = (await must(db.from("wi_competitors").select("*,wi_competitor_domains(domain),wi_competitor_settings(*),wi_monitored_urls(url,priority)").eq("active", true).order("priority"), "Concurrenten")) as any[];
  const list: Competitor[] = comps.filter((c) => !o.competitorId || c.id === o.competitorId || c.slug === o.competitorId).map((c) => ({ ...c, domains: c.wi_competitor_domains.map((d: any) => d.domain), settings: Array.isArray(c.wi_competitor_settings) ? c.wi_competitor_settings[0] : c.wi_competitor_settings, monitored: c.wi_monitored_urls }));
  if (!list.length) throw new Error("Geen actieve concurrent gevonden voor deze run");
  // De meetfrequentie per concurrent geldt alleen voor geplande metingen.
  if (o.trigger === "schedule") {
    const monday = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Amsterdam", weekday: "short" }).format(new Date()) === "Mon", due = (c: Competitor) => c.settings.frequency === "twice_daily" || (o.type === "morning" && (c.settings.frequency === "daily" || monday));
    list.splice(0, list.length, ...list.filter(due)); if (!list.length) { log("info", "niets_gepland", {}); return { runId: null, status: "completed" }; }
  }

  let runId: string = randomUUID(), resumed = false;
  if (!o.dryRun) {
    const old = (await must(db.from("wi_crawl_runs").select("id,status").eq("run_key", o.runKey), "Run zoeken")) as { id: string; status: string }[];
    if (old[0]?.status === "completed") { log("info", "run_al_afgerond", { runKey: o.runKey }); return { runId: old[0].id, status: "completed" }; }
    if (old[0]) { runId = old[0].id; resumed = true; await must(db.from("wi_crawl_runs").update({ status: "running", github_run_url: o.githubUrl }).eq("id", runId), "Run hervatten"); }
    else await must(db.from("wi_crawl_runs").insert({ id: runId, run_key: o.runKey, run_type: o.type, trigger: o.trigger, github_run_url: o.githubUrl, scheduled_for: o.scheduledFor, collector_version: `v${EXTRACTION_VERSION}` }), "Run aanmaken");
  }
  const deadline = Date.now() + settings.crawl_defaults.max_runtime_minutes * 60e3, pool = deps.pool ?? new BrowserPool(45000);
  log("info", "run_gestart", { runId, type: o.type, resumed, concurrenten: list.map((c) => c.slug), dryRun: !!o.dryRun });
  const results = await Promise.all(list.map(async (c) => {
    try { return await new CompetitorRun(db, c, runId, o, settings, pool, deadline, deps.net).execute(); }
    catch (e) {
      log("error", "concurrent_mislukt", { concurrent: c.slug, fout: (e as Error).message });
      if (!o.dryRun) {
        await db.from("wi_crawl_jobs").update({ status: "failed", message: (e as Error).message.slice(0, 500), finished_at: new Date().toISOString() }).eq("run_id", runId).eq("competitor_id", c.id);
        await db.from("wi_crawl_errors").insert({ run_id: runId, competitor_id: c.id, kind: "run", message: (e as Error).message.slice(0, 500) });
      }
      return { status: "failed", n: { checked: 0, ok: 0, failed: 0, fresh: 0, changes: 0, shots: 0, errors: 1, skipped: 0, bytes: 0 } as Counters };
    }
  }));
  await pool.close();
  const n = results.reduce((a, r) => { for (const k of Object.keys(a) as (keyof Counters)[]) a[k] += r.n[k]; return a; }, { checked: 0, ok: 0, failed: 0, fresh: 0, changes: 0, shots: 0, errors: 0, skipped: 0, bytes: 0 } as Counters);
  const good = results.filter((r) => r.status === "completed").length, status = good === results.length ? "completed" : results.every((r) => ["failed", "blocked"].includes(r.status)) ? "failed" : "partial";
  if (!o.dryRun) {
    const today = new Date(), d = (x: number) => new Date(+today + x * 86400e3).toISOString().slice(0, 10);
    await must(db.rpc("wi_refresh_daily_metrics", { p_from: d(-3), p_to: d(1) }), "Dagcijfers");
    await must(db.from("wi_crawl_runs").update({ status, finished_at: new Date().toISOString(), pages_checked: n.checked, pages_new: n.fresh, changes_count: n.changes, screenshots_count: n.shots, errors_count: n.errors, pages_skipped: n.skipped, bytes_stored: n.bytes }).eq("id", runId), "Run afsluiten");
  }
  log("info", "run_klaar", { runId, status, ...n, perConcurrent: list.map((c, i) => `${c.slug}: ${results[i]!.status}`) });
  return { runId, status, ...n };
}

class CompetitorRun {
  n: Counters = { checked: 0, ok: 0, failed: 0, fresh: 0, changes: 0, shots: 0, errors: 0, skipped: 0, bytes: 0 };
  budget: Budget; net: DomainFetcher; robots!: Robots; pages = new Map<string, PageRow>(); baseline: boolean; done = new Set<string>();
  rules: ExtractionRules & BrowserRules & { render_js?: boolean }; dry: boolean; now = new Date(); jobId = randomUUID(); newBaseline = false;
  known: (KnownCampaign & { row: any })[] = []; seen = new Set<string>(); homeValid = false; checkedPages = new Set<string>(); shotBudget: number; captured: { page: PageRow; e: Extracted; snapshotId: string; first: boolean }[] = [];

  constructor(private db: Db, private c: Competitor, private runId: string, private o: RunOptions, private s: any, private pool: Pick<BrowserPool, "capture" | "close">, deadline: number, net?: Deps["net"]) {
    this.budget = { ...s.crawl_defaults, ...c.settings.crawl, ...(o.maxPages ? { max_pages_per_run: o.maxPages } : {}) };
    this.net = net ? net(c.domains, this.budget, deadline) : new DomainFetcher(c.domains, this.budget, deadline); this.baseline = c.baseline_status !== "complete"; this.rules = c.settings.extraction_rules ?? {}; this.dry = !!o.dryRun; this.shotBudget = this.budget.max_screenshots;
  }
  private w<T>(q: () => PromiseLike<any>, what: string): Promise<T | null> { return this.dry ? Promise.resolve(null) : must<T>(q(), what); }

  async execute() {
    const { db, c, o } = this;
    if (!this.dry) {
      const j = (await must(db.from("wi_crawl_jobs").select("*").eq("run_id", this.runId).eq("competitor_id", c.id), "Taak")) as any[];
      if (j[0]?.status === "completed") return { status: "completed", n: this.n };
      if (j[0]) { this.jobId = j[0].id; this.done = new Set(j[0].checkpoint?.done ?? []); }
      await must(db.from("wi_crawl_jobs").upsert({ id: this.jobId, run_id: this.runId, competitor_id: c.id, status: "running", started_at: j[0]?.started_at ?? this.now.toISOString() }), "Taak starten");
    }
    await this.loadPages();
    const rb = await this.net.get(new URL("/robots.txt", c.settings.homepage_url).toString());
    if (rb.status === 403 || rb.status === 429 || rb.status === 401) return this.stop("blocked", `De website weigert geautomatiseerd bezoek (HTTP ${rb.status} op robots.txt). De meting is gestopt en er wordt niets omzeild.`);
    if (rb.kind !== "ok" && !(rb.status && rb.status >= 400 && rb.status < 500)) return this.stop("failed", `robots.txt is niet op te halen (${rb.message ?? `HTTP ${rb.status}`}). Zonder die regels wordt niet gecrawld.`);
    this.robots = parseRobots(rb.kind === "ok" ? rb.body!.toString("utf8") : "");
    if (this.robots.crawlDelay) this.net.slowDown(this.robots.crawlDelay);

    if (["full", "morning", "discovery"].includes(o.type) && !o.pageId) await this.sitemaps();
    const home = await this.ensureHomepage();
    const extra = o.type !== "discovery" || this.baseline;
    for (const m of c.monitored) await this.discover(m.url, "ingesteld", { baseline: true, priority: m.priority });
    await this.loadCampaigns();
    if (!o.pageId || o.pageId === home.id) await this.process(home);
    if (this.net.blocked) return this.stop("blocked", "De website gaf drie keer achter elkaar een weigering. De meting is gestopt.");
    if (this.homeValid && this.baseline) {
      await this.w(() => db.from("wi_competitors").update({ baseline_status: "complete", baseline_completed_at: new Date().toISOString() }).eq("id", c.id), "Baseline"); this.newBaseline = true;
    }
    const plan = o.pageId ? [...this.pages.values()].filter((p) => p.id === o.pageId && !p.is_homepage) : o.type === "homepage_only" || !extra ? [] : this.select();
    const planned = plan.length + 1; await this.w(() => db.from("wi_crawl_jobs").update({ planned_pages: planned }).eq("id", this.jobId), "Planning");
    log("info", "planning", { concurrent: c.slug, paginas: plan.length, bekend: this.pages.size });
    const queue = [...plan]; let i = 0;
    await Promise.all(Array.from({ length: Math.min(2, this.budget.concurrency) }, async () => {
      while (queue.length && !this.net.blocked && !this.net.exhausted) {
        const p = queue.shift()!; if (this.done.has(p.id)) continue;
        try { await this.process(p); } catch (e) { this.n.failed++; await this.error(p, "verwerking", (e as Error).message); }
        this.done.add(p.id);
        if (++i % 10 === 0) await this.w(() => db.from("wi_crawl_jobs").update({ checkpoint: { done: [...this.done] }, checked_pages: this.n.checked, succeeded_pages: this.n.ok, failed_pages: this.n.failed }).eq("id", this.jobId), "Tussenstand");
      }
    }));
    this.n.skipped += queue.length;
    await this.finishCampaigns(); await this.fillQueue();
    if (this.net.blocked) return this.stop("blocked", "De website gaf drie keer achter elkaar een weigering. De meting is gestopt.");
    const status = !this.homeValid && !o.pageId ? "failed" : queue.length || this.n.failed > planned * 0.3 ? "partial" : "completed";
    await this.w(() => db.from("wi_crawl_jobs").update({ status, planned_pages: planned, checked_pages: this.n.checked, succeeded_pages: this.n.ok, failed_pages: this.n.failed, checkpoint: { done: [...this.done] }, finished_at: new Date().toISOString(), message: queue.length ? `${queue.length} pagina's overgeslagen door het crawlbudget` : null }).eq("id", this.jobId), "Taak afsluiten");
    await this.w(() => db.from("wi_competitors").update({ ...(this.homeValid ? { last_success_at: new Date().toISOString() } : {}), source_status: status === "completed" ? "ok" : status === "failed" ? "error" : "degraded", source_status_reason: status === "completed" ? null : "Niet alle controles zijn gelukt" }).eq("id", c.id), "Bronstatus");
    if (this.homeValid) await this.resolve("blocked");
    return { status, n: this.n };
  }

  private async stop(status: "blocked" | "failed", message: string) {
    log("warn", "bron_gestopt", { concurrent: this.c.slug, status, message }); this.n.errors++;
    await this.w(() => this.db.from("wi_crawl_jobs").update({ status, message, planned_pages: Math.max(1, this.n.checked), checked_pages: this.n.checked, succeeded_pages: this.n.ok, failed_pages: Math.max(1, this.n.failed), finished_at: new Date().toISOString() }).eq("id", this.jobId), "Taak stoppen");
    await this.w(() => this.db.from("wi_competitors").update({ source_status: status === "blocked" ? "blocked" : "error", source_status_reason: message }).eq("id", this.c.id), "Bronstatus");
    await this.error(null, status, message); await this.signal(status === "blocked" ? "blocked" : "unreachable", "critical", message);
    return { status, n: this.n };
  }
  private async error(p: PageRow | null, kind: string, message: string) { this.n.errors++; log("warn", "fout", { concurrent: this.c.slug, url: p?.normalized_url, kind, message }); await this.w(() => this.db.from("wi_crawl_errors").insert({ run_id: this.runId, competitor_id: this.c.id, page_id: p?.id, url: p?.normalized_url, kind, message: message.slice(0, 500) }), "Fout vastleggen"); }
  private async signal(signal: string, severity: "info" | "warning" | "critical", message: string) {
    if (this.dry) return;
    const open = (await must(this.db.from("wi_source_health").select("id").eq("competitor_id", this.c.id).eq("signal", signal).is("resolved_at", null), "Signaal")) as { id: string }[];
    await must(open[0] ? this.db.from("wi_source_health").update({ message, severity, run_id: this.runId }).eq("id", open[0].id) : this.db.from("wi_source_health").insert({ competitor_id: this.c.id, run_id: this.runId, signal, severity, message }), "Signaal opslaan");
  }
  private async resolve(signal: string) { await this.w(() => this.db.from("wi_source_health").update({ resolved_at: new Date().toISOString() }).eq("competitor_id", this.c.id).eq("signal", signal).is("resolved_at", null), "Signaal sluiten"); }

  // ---------------------------------------------------------------- ontdekking
  private async loadPages() {
    const rows = (await allRows((a, b) => this.db.from("wi_pages").select(PAGE_COLS).eq("competitor_id", this.c.id).order("id").range(a, b) as any, "Pagina's")) as PageRow[];
    for (const p of rows) this.pages.set(urlKey(p.normalized_url), p);
  }
  private acceptable(url: string) {
    return isAllowedHost(url, this.c.domains) && !isCrawlTrap(url) && !this.c.settings.exclude_patterns.some((x: string) => matchesPattern(url, x)) && this.robots.allowed(url) &&
      (!this.c.settings.include_path_prefixes.length || this.c.settings.include_path_prefixes.some((x: string) => { const p = new URL(url).pathname; return p === x || p.startsWith(x.replace(/\/$/, "") + "/"); }));
  }
  private row(raw: string, url: string, source: string, x: { baseline: boolean; lastmod?: string | null; priority?: number; home?: boolean; sitemap?: boolean }) {
    const u = new URL(url), cl = classifyPage({ url, isHomepage: x.home });
    return { id: randomUUID(), competitor_id: this.c.id, original_url: raw, normalized_url: url, domain: u.hostname, path: u.pathname, query: u.search || null, discovery_source: source, in_baseline: x.baseline, is_homepage: !!x.home, page_group: cl.group, page_type: cl.type, classification_confidence: cl.confidence, product_category: cl.category, commercial_intent: cl.intent,
      priority: x.priority ?? pagePriority(cl, { isHomepage: x.home }), in_sitemap: !!x.sitemap, sitemap_lastmod: x.lastmod ?? null, recheck: !x.baseline, first_seen_at: this.now.toISOString(), last_seen_at: this.now.toISOString() };
  }
  /** Onderwerpen die al uit het adres blijken. Na het lezen van de pagina komen de onderwerpen uit de inhoud erbij. */
  private async urlTopics(rows: { id: string; normalized_url: string; is_homepage: boolean }[]) {
    const t = rows.flatMap((r) => (r.is_homepage ? [] : classifyPage({ url: r.normalized_url }).topics.map((topic) => ({ page_id: r.id, topic, confidence: 0.6, source: "rules", first_seen_at: this.now.toISOString() }))));
    await inChunks(t, 400, (x) => this.w(() => this.db.from("wi_page_topics").upsert(x, { onConflict: "page_id,topic", ignoreDuplicates: true }), "Onderwerpen"));
  }
  private remember(r: any): PageRow { const p = { title: null, classification_source: "rules", monitoring_status: "active", status: "discovered", etag: null, last_modified: null, current_snapshot_id: null, snapshot_count: 0, gone_count: 0, gone_since: null, error_count: 0, last_checked_at: null, last_success_at: null, last_changed_at: null, redirect_target: null, ...r } as PageRow; this.pages.set(urlKey(p.normalized_url), p); return p; }

  private async discover(raw: string, source: string, x: { baseline: boolean; priority?: number; home?: boolean }) {
    const url = normalizeUrl(raw, this.c.website); if (!url) return null;
    const old = this.pages.get(urlKey(url));
    if (old) { if (x.priority && x.priority < old.priority) { old.priority = x.priority; await this.w(() => this.db.from("wi_pages").update({ priority: x.priority }).eq("id", old.id), "Prioriteit"); } return old; }
    if (!x.home && !this.acceptable(url)) return null;
    const r = this.row(raw, url, source, x); await this.w(() => this.db.from("wi_pages").insert(r), "Pagina toevoegen"); await this.urlTopics([r]);
    const p = this.remember(r); if (!x.baseline) { this.n.fresh++; await this.announce([p]); } return p;
  }
  private async ensureHomepage() {
    const url = normalizeUrl(this.c.settings.homepage_url)!, old = this.pages.get(urlKey(url));
    if (old) { if (!old.is_homepage || old.priority !== 1) { Object.assign(old, { is_homepage: true, priority: 1, page_type: "homepage", page_group: "OTHER" }); await this.w(() => this.db.from("wi_pages").update({ is_homepage: true, priority: 1, page_type: "homepage", page_group: "OTHER", classification_confidence: 1 }).eq("id", old.id), "Homepage"); } return old; }
    return (await this.discover(url, "homepage", { baseline: true, home: true }))!;
  }
  /** Meldt nieuw waargenomen pagina's. Dit is ontdekking en geen bewijs van publicatie. */
  private async announce(ps: PageRow[]) {
    if (!ps.length) return;
    const groups = ps.map((p) => {
      const rel: Relevance = p.page_group === "COMMERCIAL" ? "high" : ["CONTENT", "CONVERSION"].includes(p.page_group) || p.page_type === "product_category" ? "medium" : "low";
      return { id: randomUUID(), competitor_id: this.c.id, page_id: p.id, run_id: this.runId, dedupe_key: `discovered:${p.id}`, main_event: "page_discovered", event_types: ["page_discovered"], summary: `Nieuwe pagina ontdekt: ${p.path}`, relevance: rel, confidence: "high", analysis_status: rel === "low" ? "none" : "pending" };
    });
    this.n.changes += groups.length;
    await inChunks(groups, 300, (g) => this.w(() => this.db.from("wi_change_groups").upsert(g, { onConflict: "dedupe_key", ignoreDuplicates: true }), "Ontdekking melden"));
    await inChunks(groups, 300, (g) => this.w(() => this.db.from("wi_changes").insert(g.map((x) => ({ group_id: x.id, event_type: "page_discovered", new_value: ps.find((p) => p.id === x.page_id)!.normalized_url, summary: x.summary, relevance: x.relevance }))), "Ontdekking vastleggen"));
  }

  private async sitemaps() {
    const { db, c } = this, roots = c.settings.sitemap_urls.length ? c.settings.sitemap_urls : this.robots.sitemaps.slice(0, 10);
    if (!roots.length) { await this.signal("sitemap", "warning", "Er is geen sitemap gevonden. Nieuwe pagina's worden alleen via links ontdekt."); return; }
    const r = await collectSitemaps(roots, async (u) => { const f = await this.net.get(u); return { ok: f.kind === "ok", status: f.status, body: f.body ?? undefined, message: f.message }; }, (u) => isAllowedHost(u, c.domains));
    const entries = new Map<string, { raw: string; url: string; lastmod: string | null }>();
    for (const e of r.entries) { const u = normalizeUrl(e.loc); if (u && this.acceptable(u) && !entries.has(urlKey(u))) entries.set(urlKey(u), { raw: e.loc, url: u, lastmod: e.lastmod }); }
    const prev = this.dry ? [] : ((await must(db.from("wi_sitemap_snapshots").select("url_count").eq("competitor_id", c.id).eq("sitemap_url", "(totaal)").eq("ok", true).order("captured_at", { ascending: false }).limit(1), "Vorige sitemap")) as { url_count: number }[]);
    const broken = !r.complete || sitemapLooksBroken(entries.size, prev[0]?.url_count ?? null);
    const fresh = [...entries].filter(([k]) => !this.pages.has(k)).map(([, v]) => v), knownCount = [...this.pages.values()].filter((p) => p.in_sitemap).length;
    // Een plotselinge massa onbekende adressen is vrijwel altijd een nieuwe sitemap en geen golf aan nieuwe pagina's.
    const asBaseline = this.baseline || !prev.length || (fresh.length > 50 && fresh.length > knownCount * 0.3);
    const rows = fresh.map((e) => this.row(e.raw, e.url, "sitemap", { baseline: asBaseline, lastmod: e.lastmod, sitemap: true }));
    await inChunks(rows, 400, (x) => this.w(() => db.from("wi_pages").insert(x), "Sitemappagina's"));
    await this.urlTopics(rows); const added = rows.map((x) => this.remember(x)); if (!asBaseline) { this.n.fresh += added.length; await this.announce(added); }
    let changed = 0; const updates: PageRow[] = [];
    for (const [k, e] of entries) { const p = this.pages.get(k)!; if (added.includes(p)) continue; const newer = !!e.lastmod && (!p.sitemap_lastmod || Date.parse(e.lastmod) > Date.parse(p.sitemap_lastmod)); if (newer || !p.in_sitemap) { if (newer) changed++; Object.assign(p, { in_sitemap: true, sitemap_lastmod: e.lastmod ?? p.sitemap_lastmod, recheck: p.recheck || newer }); updates.push(p); } }
    const missing = broken ? [] : [...this.pages.values()].filter((p) => p.in_sitemap && !entries.has(urlKey(p.normalized_url)));
    for (const p of missing) Object.assign(p, { in_sitemap: false, recheck: true });
    await inChunks(updates, 25, (x) => Promise.all(x.map((p) => this.w(() => db.from("wi_pages").update({ in_sitemap: true, sitemap_missing_since: null, sitemap_lastmod: p.sitemap_lastmod, recheck: p.recheck, last_seen_at: this.now.toISOString() }).eq("id", p.id), "Sitemapdatum"))));
    if (missing.length) await inChunks(missing.map((p) => p.id), 100, (ids) => this.w(() => db.from("wi_pages").update({ in_sitemap: false, sitemap_missing_since: this.now.toISOString(), recheck: true }).in("id", ids), "Ontbrekend in sitemap"));
    await this.w(() => db.from("wi_sitemap_snapshots").insert([...r.results.map((x) => ({ run_id: this.runId, competitor_id: c.id, sitemap_url: x.url, ok: x.ok, http_status: x.status, url_count: x.count, message: x.message })), { run_id: this.runId, competitor_id: c.id, sitemap_url: "(totaal)", ok: !broken, url_count: entries.size, new_count: fresh.length, missing_count: missing.length, changed_count: changed, message: asBaseline && fresh.length ? "Opgenomen als bestaande pagina's" : null }], { defaultToNull: false }), "Sitemapmeting");
    if (broken) await this.signal("sitemap", "warning", `De sitemap is niet volledig of plots veel kleiner (${entries.size} adressen, eerder ${prev[0]?.url_count ?? "onbekend"}). Ontbrekende pagina's worden daarom niet als verdwenen gezien.`); else await this.resolve("sitemap");
    log("info", "sitemap", { concurrent: c.slug, adressen: entries.size, nieuw: fresh.length, ontbrekend: missing.length, gewijzigd: changed, defect: broken });
  }

  private select(): PageRow[] {
    const t = +this.now, age = (p: PageRow) => (p.last_checked_at ? t - Date.parse(p.last_checked_at) : Infinity), max = Math.max(0, this.budget.max_pages_per_run - 1);
    const pool = [...this.pages.values()].filter((p) => !p.is_homepage && p.monitoring_status === "active" && p.status !== "removed" && !this.done.has(p.id) && this.acceptable(p.normalized_url));
    const old = (a: PageRow, b: PageRow) => age(b) - age(a) || a.id.localeCompare(b.id);
    if (this.o.type === "retry_failed") return pool.filter((p) => p.error_count > 0 || p.gone_count > 0).sort(old).slice(0, max);
    const p1 = pool.filter((p) => p.priority === 1 && age(p) > 5 * HOUR).sort(old);
    if (this.o.type === "evening" || this.o.type === "campaigns_only") return p1.slice(0, max);
    const gone = pool.filter((p) => p.gone_count > 0 && p.gone_since && t - Date.parse(p.gone_since) > 6 * HOUR), fresh = pool.filter((p) => p.recheck && !p.last_checked_at).sort((a, b) => a.priority - b.priority).slice(0, this.budget.max_new_pages_per_run);
    const p2 = pool.filter((p) => p.priority === 2 && age(p) > 20 * HOUR).sort(old), p3 = pool.filter((p) => p.priority === 3 && (age(p) > 156 * HOUR || (p.recheck && age(p) > 20 * HOUR))).sort((a, b) => +b.recheck - +a.recheck || old(a, b));
    const sig = pool.filter((p) => p.priority === 4 && p.recheck && age(p) > 20 * HOUR).sort(old).slice(0, this.budget.max_new_pages_per_run), sample = pool.filter((p) => p.priority === 4).sort(old).slice(0, this.budget.rotating_sample);
    // Prioriteit 3 en de steekproef houden altijd ruimte, zodat een grote voorraad ze niet verdringt.
    const picked = new Set<PageRow>(), take = (xs: PageRow[], n: number) => { for (const x of xs) { if (n <= 0 || picked.size >= max) break; if (!picked.has(x)) { picked.add(x); n--; } } };
    take(p1, max); take(gone, 10); take(fresh, max); take(p2, Math.ceil(max * 0.5)); take(p3, Math.ceil(max * 0.3)); take(sample, this.budget.rotating_sample); take(sig, max); take(p3, max); take(p2, max);
    return [...picked].sort((a, b) => a.priority - b.priority);
  }

  // ---------------------------------------------------------------- pagina verwerken
  private async process(p: PageRow) {
    const started = Date.now(); this.n.checked++;
    if (!this.robots.allowed(p.normalized_url)) { this.n.skipped++; await this.check(p, "robots_disallowed", false, { ms: 0, method: "http", message: "robots.txt staat dit niet toe" }); return; }
    const shoot = (p.is_homepage || p.priority === 1) && this.shotBudget > 0, useBrowser = shoot || p.is_homepage || !!this.rules.render_js;
    const sc = this.c.settings.screenshots ?? {}, full = sc.full_page !== false;
    let html = "", status: number | null, finalUrl: string, cap: Capture | null = null, res: FetchResult | null = null, fail: string | null = null, message: string | undefined;
    if (useBrowser) {
      cap = await this.net.slot(() => this.pool.capture(this.c.slug, p.normalized_url, "desktop", this.c.domains, this.rules, { fold: shoot && sc.desktop !== false, full: shoot && full && sc.desktop !== false }));
      this.net.note(cap.status); ({ html, status, finalUrl, message } = cap); fail = cap.error ?? null;
    } else {
      const cond: Record<string, string> = {}; if (p.current_snapshot_id && p.priority > 1) { if (p.etag) cond["if-none-match"] = p.etag; if (p.last_modified) cond["if-modified-since"] = p.last_modified; }
      res = await this.net.get(p.normalized_url, cond); ({ status, finalUrl, message } = res); html = res.body?.toString("utf8") ?? "";
      if (res.kind === "budget") { this.n.checked--; this.n.skipped++; return; }
      if (res.kind === "not_modified") { this.n.ok++; await this.check(p, "not_modified", true, { ms: Date.now() - started, method: "http", status, snapshot: p.current_snapshot_id }); await this.touch(p, { recheck: false, error_count: 0, gone_count: 0, gone_since: null, status: "ok", http_status: 200 }); return; }
      if (res.kind === "redirect_blocked") { this.n.failed++; await this.check(p, "redirect", false, { ms: Date.now() - started, method: "http", status, message }); await this.touch(p, { error_count: p.error_count + 1, status: "redirected", redirect_target: finalUrl }, false); return; }
      if (res.kind === "timeout" || res.kind === "network") fail = res.kind;
    }
    const meta = { ms: Date.now() - started, method: useBrowser ? "browser" : "http", status, message, etag: res?.headers?.get("etag") ?? null, lastModified: res?.headers?.get("last-modified") ?? null };
    if (fail || (status != null && status >= 400)) return this.failed(p, fail, status, meta);

    const target = normalizeUrl(finalUrl)!;
    if (urlKey(target) !== urlKey(p.normalized_url) && !p.is_homepage) return this.redirected(p, target, meta);
    const e = extract(html, p.normalized_url, this.rules, p.is_homepage), problem = contentProblem(e, p.is_homepage);
    if (problem) {
      this.n.failed++; await this.check(p, problem, false, { ...meta, message: problem === "blocked" ? "De website toonde een blokkadepagina" : "De pagina had geen bruikbare inhoud" });
      if (problem === "blocked") this.net.consecutiveBlocks++; if (p.is_homepage) await this.signal("homepage", "critical", problem === "blocked" ? "De homepage toont een blokkade." : "De homepage had geen bruikbare inhoud. De vorige versie blijft staan."); await this.touch(p, { error_count: p.error_count + 1 }, false); return;
    }
    if (p.is_homepage) { this.homeValid = true; await this.resolve("homepage"); }
    await this.store(p, e, meta, cap, shoot);
  }

  private async failed(p: PageRow, fail: string | null, status: number | null, meta: any) {
    const outcome = fail === "timeout" ? "timeout" : status === 403 ? "http_403" : status === 404 ? "http_404" : status === 410 ? "http_410" : status === 429 ? "http_429" : status && status >= 500 ? "server_error" : "error";
    const st = nextRemovalState({ goneCount: p.gone_count, goneSince: p.gone_since }, (outcome === "http_404" || outcome === "http_410" ? outcome : "other") as CheckOutcome, new Date());
    // Een duidelijk antwoord dat de pagina er niet is, is een geslaagde controle. Alleen onduidelijke fouten tellen als mislukt.
    const conclusive = outcome === "http_404" || outcome === "http_410"; if (conclusive) this.n.ok++; else this.n.failed++;
    await this.check(p, outcome, conclusive, meta);
    await this.touch(p, { gone_count: st.goneCount, gone_since: st.goneSince, http_status: status, recheck: st.goneCount > 0 && !st.removed, error_count: p.error_count + 1, status: st.removed ? "removed" : st.goneCount ? "possibly_removed" : status === 403 ? "blocked" : "error" }, false);
    // Een kapotte link die nooit een pagina is geweest, is geen verwijdering.
    if (st.removed && p.last_success_at) await this.group(p, [{ type: "page_removed", before: p.normalized_url, after: null, summary: `Pagina verwijderd: ${p.title ?? p.path} (twee controles met HTTP ${status})`, relevance: p.page_group === "COMMERCIAL" ? "medium" : "low" }], { key: `removed:${p.id}:${st.goneSince}`, confidence: "high" });
    if (!st.goneCount) await this.error(p, outcome, meta.message ?? `HTTP ${status}`);
  }
  private async redirected(p: PageRow, target: string, meta: any) {
    this.n.ok++; await this.check(p, "redirect", true, { ...meta, message: `Omgeleid naar ${target}` });
    const known = p.redirect_target === target;
    await this.touch(p, { status: "redirected", redirect_target: target, recheck: false, error_count: 0, gone_count: 0, gone_since: null, http_status: 301 });
    await this.discover(target, "omleiding", { baseline: !p.current_snapshot_id });
    if (!known && p.current_snapshot_id) await this.group(p, [{ type: "page_redirected", before: p.normalized_url, after: target, summary: `Pagina leidt nu door naar ${new URL(target).pathname}`, relevance: p.page_group === "COMMERCIAL" ? "medium" : "low" }], { key: `redirect:${p.id}:${target}`, confidence: "high" });
  }

  private async store(p: PageRow, e: Extracted, meta: any, cap: Capture | null, shoot: boolean) {
    const { db, c } = this; this.n.ok++; const at = new Date().toISOString();
    let prev: any = null, variant = false, snapshotId = p.current_snapshot_id, outcome = "unchanged", changes: Change[] = [];
    if (!this.dry && p.current_snapshot_id) prev = (await must(db.from("wi_page_snapshots").select("*").eq("id", p.current_snapshot_id).single(), "Vorige versie")) as any;
    const first = !prev, upgraded = !!prev && prev.extraction_version !== EXTRACTION_VERSION;
    if (prev && !upgraded && prev.content_hash !== e.hash && prev.extraction_quality - e.quality > 0.35) {
      this.n.ok--; this.n.failed++; await this.check(p, "invalid_content", false, { ...meta, message: "De pagina leverde veel minder inhoud op dan eerder" }); await this.signal("extraction", "warning", `De extractie van ${p.path} levert plots veel minder op. Mogelijk is de opbouw van de website gewijzigd.`); return;
    }
    if (first || prev.content_hash !== e.hash) {
      const old = this.dry || first ? [] : ((await must(db.from("wi_page_snapshots").select("id").eq("page_id", p.id).eq("content_hash", e.hash), "Eerdere versie")) as { id: string }[]);
      if (old[0]) { variant = true; snapshotId = old[0].id; outcome = "known_variant"; }
      else {
        snapshotId = randomUUID(); outcome = first ? "first_capture" : "changed"; const canonical = trustedCanonical(e.canonical, p.normalized_url, c.domains);
        await this.w(() => db.from("wi_page_snapshots").insert({ id: snapshotId, competitor_id: c.id, page_id: p.id, previous_snapshot_id: p.current_snapshot_id, captured_at: at, url: p.normalized_url, canonical_url: canonical, http_status: meta.status, title: e.title, meta_description: e.description, h1: e.h1, h2: e.h2, h3: e.h3, content_lines: e.lines, structured_data: e.structured, navigation: p.is_homepage ? e.navigation : [], links: e.links.filter((l) => l.context === "content").slice(0, 200), ctas: e.ctas, images: e.images, claims: e.claims, messages: e.messages, product_category: e.category, has_promotion: e.hasPromotion, max_discount_percentage: e.maxPercentage, max_discount_amount: e.maxAmount, content_hash: e.hash, extraction_version: EXTRACTION_VERSION, extraction_quality: e.quality, rendered: !!cap }), "Versie opslaan");
        if (e.sections.length) await this.w(() => db.from("wi_page_sections").insert(e.sections.map((s) => ({ snapshot_id: snapshotId, page_id: p.id, section_key: s.key, section_type: s.type, section_order: s.order, top_px: s.top, height_px: s.height, heading: s.heading, subheading: s.subheading, body_text: s.body, cta_text: s.ctaText, cta_url: s.ctaUrl, image_urls: s.images, image_alts: s.alts, product_category: s.category, commercial_message: s.message, claims: s.claims, campaign_name: s.campaign, content_hash: s.hash }))), "Secties opslaan");
      }
      if (prev && !upgraded) changes = diffSnapshots(await this.comparable(prev, p), e, { isHomepage: p.is_homepage, pageGroup: p.page_group, pageType: p.page_type, minTextChange: this.s.relevance?.min_text_change });
    }
    // ------------------------------------------------ schermafbeeldingen
    const shots: string[] = []; let before: string | null = null, after: string | null = null, visual = 0;
    if (cap && shoot && !this.dry) {
      this.shotBudget--;
      const save = async (png: Buffer | undefined, device: "desktop" | "mobile", kind: "fold" | "full") => {
        if (!png) return; const r = await saveScreenshot(db, { competitorId: c.id, pageId: p.id, device, kind, png, dedupe: this.s.visual?.dedupe_threshold ?? 0.004, force: this.o.forceScreenshot });
        if (r.blank) { await this.signal("screenshot", "warning", `Een schermafbeelding van ${p.path} was leeg en is niet bewaard.`); return; }
        shots.push(r.id); if (r.created) { this.n.shots++; this.n.bytes += r.bytes; } if (device === "desktop" && kind === "fold") { after = r.id; before = r.previousId; visual = r.score ?? 0; }
      };
      await save(cap.fold, "desktop", "fold"); await save(cap.full, "desktop", "full");
      const sc = c.settings.screenshots ?? {};
      if (sc.mobile !== false && (p.is_homepage || outcome !== "unchanged" || this.o.forceScreenshot)) {
        const m = await this.net.slot(() => this.pool.capture(c.slug, p.normalized_url, "mobile", c.domains, this.rules, { fold: true, full: sc.full_page !== false && p.is_homepage }));
        if (!m.error && m.status && m.status < 400) { await save(m.fold, "mobile", "fold"); await save(m.full, "mobile", "full"); } else await this.error(p, "mobiel", m.message ?? `HTTP ${m.status}`);
      }
      if (p.is_homepage && prev && !changes.length && !variant && visual > (this.s.visual?.relevant_threshold ?? 0.03)) changes = [{ type: "image_changed", before: null, after: null, summary: `Beeld boven de vouw is zichtbaar anders (${Math.round(visual * 100)}% van het oppervlak) zonder tekstwijziging`, relevance: "medium", evidence: { visual_score: visual } }];
    }
    await this.check(p, outcome, true, { ...meta, snapshot: snapshotId, shots, overlay: cap?.overlay });
    // ------------------------------------------------ classificatie en links
    const cl = classifyPage({ url: p.normalized_url, title: e.title, h1: e.h1, text: e.lines.slice(0, 40).join(" "), schemaTypes: e.schemaTypes, isHomepage: p.is_homepage, claims: e.claims.filter(isPromotion).length });
    const auto = p.classification_source === "rules", mon = c.monitored.find((m) => urlKey(normalizeUrl(m.url) ?? "") === urlKey(p.normalized_url)), changed = outcome === "changed";
    await this.touch(p, { title: e.title, current_snapshot_id: snapshotId, snapshot_count: p.snapshot_count + (snapshotId !== p.current_snapshot_id && !variant ? 1 : 0), canonical_url: trustedCanonical(e.canonical, p.normalized_url, c.domains), published_at: e.publishedAt, modified_at: e.modifiedAt, http_status: 200, status: "ok", gone_count: 0, gone_since: null, error_count: 0, recheck: false, redirect_target: null,
      etag: meta.etag, last_modified: meta.lastModified, ...(changed ? { last_changed_at: at } : {}),
      ...(auto ? { page_type: cl.type, page_group: cl.group, classification_confidence: cl.confidence, product_category: cl.category ?? e.category, commercial_intent: cl.intent, primary_message: (e.messages.primary as string) ?? null, priority: Math.min(mon?.priority ?? 4, p.priority === 1 ? 1 : pagePriority(cl, { isHomepage: p.is_homepage })) } : {}) });
    if (auto && cl.topics.length) await this.w(() => db.from("wi_page_topics").upsert(cl.topics.map((topic) => ({ page_id: p.id, topic })), { onConflict: "page_id,topic", ignoreDuplicates: true }), "Onderwerpen");
    if (first || changed) await this.links(p, e, first);
    if (changes.length) {
      if (variant) await this.group(p, changes.map((x) => ({ ...x, relevance: "low" as const })), { key: `variant:${p.id}:${snapshotId}:${at.slice(0, 10)}`, confidence: "low", variant: true, prev: prev.id, next: snapshotId, before, after });
      else await this.group(p, changes, { key: `change:${p.id}:${prev.id}:${snapshotId}:${changes[0]!.type === "image_changed" ? after : ""}`, confidence: p.is_homepage && changes.length === 1 && changes[0]!.type === "image_changed" ? "medium" : "high", prev: prev.id, next: snapshotId, before, after });
    }
    this.checkedPages.add(p.id); this.captured.push({ page: p, e, snapshotId: snapshotId!, first });
    await this.campaigns(p, e, snapshotId!, first);
  }
  private async comparable(s: any, p: PageRow): Promise<Comparable> {
    const rows = p.is_homepage ? ((await must(this.db.from("wi_page_sections").select("*").eq("snapshot_id", s.id).order("section_order"), "Vorige secties")) as any[]) : [];
    const sections: Section[] = rows.map((r) => ({ key: r.section_key, type: r.section_type, order: r.section_order, top: r.top_px, height: r.height_px, heading: r.heading, subheading: r.subheading, body: r.body_text ?? "", ctaText: r.cta_text, ctaUrl: r.cta_url, images: r.image_urls, alts: r.image_alts, category: r.product_category, message: r.commercial_message, claims: r.claims, campaign: r.campaign_name, hash: r.content_hash }));
    return { title: s.title, description: s.meta_description, h1: s.h1, h2: s.h2, lines: s.content_lines, claims: s.claims, sections, navigation: s.navigation, ctas: s.ctas, images: s.images, messages: s.messages };
  }
  private async links(p: PageRow, e: Extracted, first: boolean) {
    const seen = new Set<string>(), rows = e.links.filter((l) => isAllowedHost(l.url, this.c.domains) && !seen.has(l.url) && seen.add(l.url)).slice(0, 400);
    await this.w(() => this.db.from("wi_page_links").upsert(rows.map((l) => ({ source_page_id: p.id, target_url: l.url, link_text: l.text || null, context: l.context, last_seen_at: this.now.toISOString() })), { onConflict: "source_page_id,target_url" }), "Links");
    // Links op een pagina die voor het eerst wordt gelezen zeggen niets over de leeftijd van het doel.
    const baseline = first || this.baseline; let n = 0;
    const promoted = p.is_homepage ? new Set(e.sections.filter((s) => ["hero", "hero_carousel", "announcement_bar", "promotional_banner"].includes(s.type)).map((s) => s.ctaUrl).filter(Boolean).map((u) => urlKey(u!))) : new Set<string>();
    for (const l of rows) {
      const old = this.pages.get(urlKey(l.url));
      if (!old && n++ < 150) await this.discover(l.url, p.is_homepage ? (l.context === "navigation" ? "navigatie" : "homepage") : "interne link", { baseline });
      const t = this.pages.get(urlKey(l.url));
      if (p.is_homepage && t && !t.is_homepage) { const want = promoted.has(urlKey(l.url)) && (t.page_group === "COMMERCIAL" || t.page_type === "unknown") ? 1 : t.page_type === "product_category" || t.page_group === "COMMERCIAL" ? 2 : t.priority; if (want < t.priority) { t.priority = want; await this.w(() => this.db.from("wi_pages").update({ priority: want }).eq("id", t.id), "Prioriteit"); } }
    }
  }
  private async check(p: PageRow, outcome: string, valid: boolean, m: { ms: number; method: string; status?: number | null; message?: string; snapshot?: string | null; shots?: string[]; overlay?: string | null }) {
    await this.w(() => this.db.from("wi_page_checks").insert({ run_id: this.runId, competitor_id: this.c.id, page_id: p.id, outcome, valid, http_status: m.status, method: m.method, duration_ms: m.ms, snapshot_id: m.snapshot, screenshot_ids: m.shots ?? [], overlay: m.overlay, message: m.message?.slice(0, 500) }), "Controle vastleggen");
  }
  private async touch(p: PageRow, patch: Record<string, unknown>, ok = true) {
    const at = new Date().toISOString(), full = { ...patch, last_checked_at: at, last_seen_at: ok ? at : undefined, ...(ok ? { last_success_at: at } : {}) }; if (!ok) delete (full as any).last_seen_at;
    Object.assign(p, full); await this.w(() => this.db.from("wi_pages").update(full).eq("id", p.id), "Pagina bijwerken");
  }
  private async group(p: PageRow | null, changes: Change[], x: { key: string; confidence: "low" | "medium" | "high"; prev?: string | null; next?: string | null; before?: string | null; after?: string | null; variant?: boolean; campaign?: string }) {
    const g = groupChanges(changes), id = randomUUID(); this.n.changes++;
    log("info", "wijziging", { concurrent: this.c.slug, url: p?.normalized_url, gebeurtenis: g.main, relevantie: g.relevance });
    const analyse = g.relevance !== "low" && !x.variant;
    const ins = await this.w<{ id: string }[]>(() => this.db.from("wi_change_groups").upsert({ id, competitor_id: this.c.id, page_id: p?.id, run_id: this.runId, campaign_id: x.campaign, dedupe_key: x.key, main_event: g.main, event_types: g.types, summary: g.summary.slice(0, 500), relevance: g.relevance, confidence: x.confidence, topic: p ? classifyPage({ url: p.normalized_url, title: p.title }).topics[0] ?? null : null, is_variant: !!x.variant, previous_snapshot_id: x.prev, new_snapshot_id: x.next, before_screenshot_id: x.before, after_screenshot_id: x.after, analysis_status: analyse ? "pending" : "none" }, { onConflict: "dedupe_key", ignoreDuplicates: true }).select("id"), "Wijziging opslaan");
    if (ins?.length) await this.w(() => this.db.from("wi_changes").insert(g.changes.slice(0, 40).map((ch) => ({ group_id: id, event_type: ch.type, previous_value: ch.before?.slice(0, 8000), new_value: ch.after?.slice(0, 8000), summary: ch.summary.slice(0, 500), relevance: ch.relevance, evidence: ch.evidence ?? {} }))), "Details van wijziging");
  }

  // ---------------------------------------------------------------- campagnes
  private async loadCampaigns() {
    const rows = (await must(this.db.from("wi_campaigns").select("*,wi_campaign_concepts(concept_key),wi_campaign_pages(wi_pages(id,normalized_url))").eq("competitor_id", this.c.id).not("status", "in", "(merged,rejected)"), "Campagnes")) as any[];
    this.known = rows.map((r) => this.toKnown(r));
  }
  private toKnown(r: any): KnownCampaign & { row: any } { return { id: r.id, name: r.name, conceptKey: r.wi_campaign_concepts?.concept_key ?? null, landingUrl: r.landing_url, percentage: r.max_discount_percentage == null ? null : Number(r.max_discount_percentage), amount: r.discount_amount == null ? null : Number(r.discount_amount), category: r.primary_category, message: r.primary_message, status: r.status, lastSeenAt: r.last_seen_at, end: r.communicated_end, missed: r.missed_checks, pageUrls: (r.wi_campaign_pages ?? []).map((x: any) => x.wi_pages?.normalized_url).filter(Boolean), row: r }; }

  private async campaigns(p: PageRow, e: Extracted, snapshotId: string, first: boolean) {
    const { db } = this, conf = this.s.campaigns ?? {}, now = new Date();
    for (const c of detectCandidates(e, { url: p.normalized_url, isHomepage: p.is_homepage, type: p.page_type }, now)) {
      const m = matchCampaign(c, this.known, now, { link: conf.link_threshold ?? 0.6, review: conf.review_threshold ?? 0.4, recurringGapDays: conf.recurring_gap_days ?? 30 });
      if (m.kind === "existing") { await this.updateCampaign(m.campaign as KnownCampaign & { row: any }, m.linkOnly ? { ...c, percentage: null, amount: null, start: null, end: null, claims: [], message: p.title } : c, p, snapshotId, m.score); continue; }
      // Een losse actiepagina start alleen een campagne als die nieuw is of vanaf de homepage wordt gepromoot.
      if (!p.is_homepage && (!c.named || (p.in_baseline && p.priority !== 1))) continue;
      const inBaseline = first && p.in_baseline, id = randomUUID();
      const concept = this.dry ? null : ((await must(db.from("wi_campaign_concepts").upsert({ competitor_id: this.c.id, concept_key: c.conceptKey, name: c.name.slice(0, 120) }, { onConflict: "competitor_id,concept_key" }).select("id").single(), "Concept")) as { id: string });
      const row = { id, competitor_id: this.c.id, concept_id: concept?.id, name: c.name.slice(0, 120), campaign_type: c.named ? "seasonal_promotion" : "product_promotion", in_baseline: inBaseline, primary_category: c.category, categories: c.category ? [c.category] : [], primary_message: c.message, offer_type: offerType(c.claims, c.name), original_claim: c.claims[0]?.raw ?? c.message, max_discount_percentage: c.percentage, min_discount_percentage: c.claims.filter((x) => x.percentage != null && x.kind !== "second_product_discount").reduce<number | null>((a, x) => Math.min(a ?? 100, x.percentage!), null), discount_amount: c.amount, urgency: c.urgency, homepage_prominence: c.prominence, landing_url: c.landingUrl, communicated_start: c.start, communicated_end: c.end, confidence: c.named ? "medium" : "low", first_seen_at: now.toISOString(), last_seen_at: now.toISOString() };
      await this.w(() => db.from("wi_campaigns").insert(row), "Campagne aanmaken");
      const k = this.toKnown({ ...row, status: "active", missed_checks: 0, wi_campaign_concepts: { concept_key: c.conceptKey } }); this.known.push(k); this.seen.add(id); await this.evidence(id, c, p, snapshotId, m.score);
      if (!inBaseline) await this.group(p, [{ type: "campaign_detected", before: m.kind === "recurring" ? `Eerdere periode tot ${dag(m.campaign.lastSeenAt)}` : null, after: c.name, summary: `${m.kind === "recurring" ? "Terugkerende campagne" : "Nieuwe campagne"}: ${c.name}${c.percentage ? ` met kortingen tot ${c.percentage}%` : c.amount ? ` met ${c.amount} euro voordeel` : ""}`, relevance: "high" }], { key: `campaign:${id}:start`, confidence: c.named ? "high" : "medium", next: snapshotId, campaign: id });
      await this.w(() => db.from("wi_analysis_queue").upsert({ entity_type: "campaign", entity_id: id, competitor_id: this.c.id, content_version: snapshotId, analysis_type: "detect_campaign", analysis_version: this.s.analysis?.version ?? 1, priority: 1, reason: m.kind === "review" ? `Mogelijk dezelfde als ${m.campaign.name} (score ${m.score})` : "Nieuwe campagne beoordelen" }, { onConflict: "entity_type,entity_id,analysis_type,content_version,analysis_version", ignoreDuplicates: true }), "Campagne in wachtrij");
      log("info", "campagne", { concurrent: this.c.slug, naam: c.name, soort: m.kind, baseline: inBaseline });
    }
  }
  private async updateCampaign(k: KnownCampaign & { row: any }, c: Candidate, p: PageRow, snapshotId: string, score: number) {
    const patch: Record<string, unknown> = { last_seen_at: new Date().toISOString(), missed_checks: 0, status: "active" }, r = k.row, ch: Change[] = [];
    if (k.status !== "active") k.status = "active";
    if (c.percentage != null && (k.percentage == null || c.percentage > k.percentage)) { patch.max_discount_percentage = c.percentage; k.percentage = c.percentage; }
    if (c.amount != null && (k.amount == null || c.amount > k.amount)) { patch.discount_amount = c.amount; k.amount = c.amount; }
    if (c.claims[0] && (!r.original_claim || r.original_claim === r.primary_message)) patch.original_claim = r.original_claim = c.claims[0].raw;
    if (p.is_homepage && c.prominence !== r.homepage_prominence) patch.homepage_prominence = r.homepage_prominence = c.prominence;
    if (!k.landingUrl && c.landingUrl) patch.landing_url = k.landingUrl = c.landingUrl;
    if (c.start && !r.communicated_start) patch.communicated_start = r.communicated_start = c.start;
    if (c.end && c.end !== k.end) {
      if (isExtension(k.end, c.end)) { patch.extension_count = r.extension_count = (r.extension_count ?? 0) + 1; ch.push({ type: "campaign_extended", before: k.end, after: c.end, summary: `${k.name} is verlengd van ${dag(k.end!)} naar ${dag(c.end!)}`, relevance: "high" }); }
      else if (k.end) ch.push({ type: "campaign_conditions_changed", before: k.end, after: c.end, summary: `Einddatum van ${k.name} gewijzigd naar ${dag(c.end)}`, relevance: "medium" });
      patch.communicated_end = k.end = c.end;
    }
    await this.w(() => this.db.from("wi_campaigns").update(patch).eq("id", k.id), "Campagne bijwerken"); this.seen.add(k.id); await this.evidence(k.id, c, p, snapshotId, score);
    if (ch.length) await this.group(p, ch, { key: `campaign:${k.id}:end:${c.end}`, confidence: "high", next: snapshotId, campaign: k.id });
  }
  private async evidence(id: string, c: Candidate, p: PageRow, snapshotId: string, score: number) {
    const { db } = this;
    await this.w(() => db.from("wi_campaign_pages").upsert({ campaign_id: id, page_id: p.id }, { onConflict: "campaign_id,page_id", ignoreDuplicates: true }), "Campagnepagina");
    const land = c.landingUrl ? this.pages.get(urlKey(c.landingUrl)) : null; if (land && land.id !== p.id && c.named) await this.w(() => db.from("wi_campaign_pages").upsert({ campaign_id: id, page_id: land.id }, { onConflict: "campaign_id,page_id", ignoreDuplicates: true }), "Landingspagina");
    await this.w(() => db.from("wi_campaign_observations").upsert({ campaign_id: id, page_id: p.id, snapshot_id: snapshotId, section_type: c.sectionType, claim: c.claims[0]?.raw ?? c.message, match_score: score, last_seen_at: new Date().toISOString() }, { onConflict: "campaign_id,snapshot_id,section_type" }), "Campagnewaarneming");
    const seen = new Set<string>(), ben = c.claims.filter((x) => !seen.has(x.raw) && seen.add(x.raw)).slice(0, 15);
    if (ben.length) await this.w(() => db.from("wi_campaign_benefits").upsert(ben.map((x) => ({ campaign_id: id, kind: x.kind, raw_claim: x.raw, percentage: x.percentage, amount: x.amount, qualifier: x.qualifier, scope: x.scope })), { onConflict: "campaign_id,raw_claim", ignoreDuplicates: true }), "Campagnevoordelen");
  }
  private async finishCampaigns() {
    if (this.o.pageId || !this.homeValid) return;
    const conf = this.s.campaigns ?? {};
    for (const k of this.known) {
      if (this.seen.has(k.id) || k.status === "ended") continue;
      const own = [...this.pages.values()].filter((p) => (k.pageUrls ?? []).includes(p.normalized_url) && !p.is_homepage && p.monitoring_status === "active" && p.priority === 1);
      if (k.row.homepage_prominence === "none" && !own.some((p) => this.checkedPages.has(p.id))) continue;
      const s = statusAfterMiss({ missed: k.missed, end: k.end }, new Date(), { possibly: conf.possibly_ended_after ?? 2, ended: conf.ended_after ?? 4 });
      await this.w(() => this.db.from("wi_campaigns").update({ missed_checks: s.missed, status: s.status }).eq("id", k.id), "Campagnestatus");
      if (s.status === "ended") await this.group(null, [{ type: "campaign_ended", before: k.name, after: null, summary: `Campagne beëindigd: ${k.name}. Laatst gezien op ${dag(k.lastSeenAt)}`, relevance: "high" }], { key: `campaign:${k.id}:ended:${k.lastSeenAt.slice(0, 10)}`, confidence: "medium", campaign: k.id });
    }
  }

  private async fillQueue() {
    if (this.dry) return;
    const { db } = this, v = this.s.analysis?.version ?? 1, max = this.s.analysis?.max_queue_per_run ?? 40;
    const rows: any[] = this.captured.filter((x) => !x.page.is_homepage && x.page.classification_source === "rules" && x.page.classification_confidence < 0.5).map((x) => ({ entity_type: "page", entity_id: x.page.id, competitor_id: this.c.id, content_version: x.e.hash, analysis_type: "classify_page", analysis_version: v, priority: 4, reason: `Onzekere classificatie: ${x.page.page_type}` }));
    const gs = (await must(db.from("wi_change_groups").select("id,relevance").eq("run_id", this.runId).eq("competitor_id", this.c.id).eq("analysis_status", "pending"), "Te beoordelen wijzigingen")) as { id: string; relevance: string }[];
    rows.unshift(...gs.map((g) => ({ entity_type: "change_group", entity_id: g.id, competitor_id: this.c.id, content_version: "1", analysis_type: "assess_change", analysis_version: v, priority: g.relevance === "high" ? 1 : 3, reason: "Commerciële relevantie beoordelen" })));
    if (rows.length) await must(db.from("wi_analysis_queue").upsert(rows.slice(0, max), { onConflict: "entity_type,entity_id,analysis_type,content_version,analysis_version", ignoreDuplicates: true }), "Wachtrij vullen");
  }
}

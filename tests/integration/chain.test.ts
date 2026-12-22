import { beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { DomainFetcher, type FetchResult } from "../../src/collector/fetcher";
import { run } from "../../src/collector/run";
import { tokenClient, type Db } from "../../src/lib/token-client";
import { home, page } from "../fixtures/pages";

/** Volledige keten op de lokale teststapel met een nagespeelde website: ophalen, extractie, wijzigingsdetectie en opslag. */
const slug = `test-${Date.now().toString(36)}`, base = "https://www.testbed.nl", DAY = 86400e3;
/** Datums ten opzichte van vandaag, zodat de test elk seizoen blijft kloppen. */
const plus = (n: number) => new Date(Date.now() + n * DAY), iso = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam" }).format(d), nl = (d: Date) => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", day: "numeric", month: "long", year: "numeric" }).format(d);
const END = [plus(5), plus(12)] as const, promo = (pct: number, end: Date) => page({ body: `<p>Tot ${pct}% korting op geselecteerde boxsprings. Deze actie is geldig tot en met ${nl(end)}.</p><p>Niet in combinatie met andere acties en alleen op nieuwe orders in onze winkels.</p><p>Vraag naar de voorwaarden bij een van onze medewerkers.</p>` });
let db: Db, admin: ReturnType<typeof createClient<any>>, id: string, png: Buffer, png2: Buffer;
const site = { home: home({ timer: "Nog 03:10:09" }), pages: {} as Record<string, { status: number; html: string }>, sitemap: true as boolean, sitemapUrls: [] as string[], limited: false, image: 1 };

class FakeNet extends DomainFetcher {
  override async get(url: string): Promise<FetchResult> {
    this.requests++; const path = new URL(url).pathname, make = (status: number, body: string): FetchResult => ({ status, finalUrl: url, body: Buffer.from(body), headers: new Headers(), kind: status < 400 ? "ok" : "http" });
    if (path === "/robots.txt") return make(200, `User-agent: *\nDisallow: /geheim\nSitemap: ${base}/sitemap.xml`);
    if (path === "/sitemap.xml") return site.sitemap ? make(200, `<urlset>${site.sitemapUrls.map((u) => `<url><loc>${base}${u}</loc></url>`).join("")}</urlset>`) : make(503, "");
    if (site.limited) { this.note(429); return make(429, ""); }
    const p = site.pages[path]; this.note(p ? p.status : 404); return p ? make(p.status, p.html) : make(404, "weg");
  }
  override async slot<T>(fn: () => Promise<T>) { return fn(); }
}
const pool = {
  async capture(_k: string, url: string) {
    const path = new URL(url).pathname, p = path === "/" ? { status: site.limited ? 429 : 200, html: site.home } : site.pages[path] ?? { status: 404, html: "" }, img = site.image === 1 ? png : png2;
    return { status: p.status, finalUrl: url, html: p.html, overlay: null, fold: p.status < 400 ? img : undefined, full: p.status < 400 ? img : undefined };
  }, async close() {},
};
let n = 0;
const go = async (type: "morning" | "evening" = "morning") => {
  const r = await run(db, { type, trigger: "local", runKey: `${slug}-${++n}`, competitorId: slug }, { net: (d, b, t) => new FakeNet(d, b, t), pool });
  // De klok een dag terugzetten, zodat de volgende run alle pagina's opnieuw aan de beurt vindt.
  const ps = (await db.from("wi_pages").select("id,last_checked_at,gone_since").eq("competitor_id", id).not("last_checked_at", "is", null)).data!;
  for (const p of ps) await db.from("wi_pages").update({ last_checked_at: new Date(Date.parse(p.last_checked_at) - DAY).toISOString(), gone_since: p.gone_since && new Date(Date.parse(p.gone_since) - DAY).toISOString() }).eq("id", p.id);
  return r;
};
const events = async () => (await db.from("wi_change_groups").select("main_event,event_types,summary,relevance,is_variant,run_id").eq("competitor_id", id).order("occurred_at")).data!;

describe("de keten van website tot database", () => {
  beforeAll(async () => {
    png = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ddd" } }).composite([{ input: { create: { width: 200, height: 100, channels: 3, background: "#224" } }, left: 20, top: 20 }]).png().toBuffer();
    png2 = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ddd" } }).composite([{ input: { create: { width: 300, height: 200, channels: 3, background: "#b22" } }, left: 20, top: 20 }]).png().toBuffer();
    db = tokenClient(process.env.WI_COLLECTOR_TOKEN, "WI_COLLECTOR_TOKEN");
    admin = createClient<any>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const login = await admin.auth.signInWithPassword({ email: "beheer@example.test", password: process.env.E2E_PASSWORD! }); expect(login.error).toBeNull();
    // Scenario 14: een nieuwe concurrent toevoegen zonder code.
    const c = await admin.from("wi_competitors").insert({ slug, name: "Testbed", website: `${base}/`, primary_domain: "testbed.nl" }).select("id").single(); expect(c.error).toBeNull(); id = c.data!.id;
    expect((await admin.from("wi_competitor_domains").insert({ competitor_id: id, domain: "www.testbed.nl" })).error).toBeNull();
    expect((await admin.from("wi_competitor_settings").insert({ competitor_id: id, homepage_url: `${base}/`, crawl: { delay_ms: 500, max_retries: 0 } })).error).toBeNull();
    site.sitemapUrls = ["/acties/wintersale", "/boxsprings", "/matrassen", "/advies/goed-slapen", "/blog/beter-slapen", "/geheim/x"];
    site.pages = { "/acties/wintersale": { status: 200, html: promo(30, END[0]) }, ...Object.fromEntries(["/boxsprings", "/matrassen", "/advies/goed-slapen", "/blog/beter-slapen"].map((u) => [u, { status: 200, html: page({ title: u, h1: u.split("/").pop()!, body: `<p>Dit is een uitgebreide pagina over ${u} met voldoende tekst om bruikbaar te zijn.</p><p>We leggen hier rustig uit wat je kunt verwachten van ons aanbod.</p><p>Kom gerust langs in een van onze winkels.</p>` }) }])) };
  });

  it("maakt een baseline zonder nieuwe meldingen en respecteert robots.txt", async () => {
    expect((await go()).status).toBe("completed"); expect(await events()).toEqual([]);
    const pages = (await db.from("wi_pages").select("path,in_baseline").eq("competitor_id", id)).data!;
    expect(pages.every((p) => p.in_baseline)).toBe(true); expect(pages.some((p) => p.path.includes("geheim"))).toBe(false);
    const c = (await db.from("wi_campaigns").select("*").eq("competitor_id", id)).data!; expect(c).toHaveLength(1); expect(c[0]).toMatchObject({ in_baseline: true, max_discount_percentage: 30, communicated_end: iso(END[0]), status: "active" });
  });
  it("meldt niets als er niets verandert, ook niet bij een aftelklok", async () => { site.home = home({ timer: "Nog 02:11:09" }); await go(); site.home = home({ timer: "Nog 01:00:44" }); await go(); expect((await events()).filter((e) => e.main_event !== "countdown")).toEqual([]); });
  it("herkent 30 naar 40 procent, een verlenging en een nieuwe pagina", async () => {
    site.home = home({ hero: "Wintersale: tot 40% korting op boxsprings", timer: "Nog 00:30:00" }); site.image = 2;
    site.pages["/acties/wintersale"]!.html = promo(40, END[1]);
    site.sitemapUrls.push("/acties/droomdagen"); site.pages["/acties/droomdagen"] = { status: 200, html: page({ title: "Droomdagen", h1: "Droomdagen", body: "<p>Tijdens de Droomdagen krijg je een gratis topper bij iedere boxspring.</p><p>Kom langs in een van onze winkels en vraag naar de voorwaarden van deze actie.</p><p>Deze actie is geldig op alle collecties.</p>" }) };
    const r = await go(); const ev = await events(), types = ev.flatMap((e) => e.event_types);
    expect(types).toContain("discount_increased"); expect(types).toContain("campaign_extended"); expect(types).toContain("page_discovered");
    expect(ev.find((e) => e.event_types.includes("discount_increased"))!.relevance).toBe("high");
    const c = (await db.from("wi_campaigns").select("*").eq("competitor_id", id).eq("in_baseline", true)).data!; expect(c).toHaveLength(1); expect(c[0]).toMatchObject({ max_discount_percentage: 40, communicated_end: iso(END[1]), extension_count: 1 });
    const v = (await db.from("wi_visual_comparisons").select("score,wi_pages!inner(competitor_id)").eq("wi_pages.competitor_id", id)).data!; expect(v.some((x) => x.score > 0.1)).toBe(true);
    const q = (await db.from("wi_analysis_queue").select("analysis_type").eq("competitor_id", id)).data!; expect(q.map((x) => x.analysis_type)).toContain("assess_change"); expect(r.status).toBe("completed");
  });
  it("herkent een eerdere homepagevariant als bekende variant", async () => { site.home = home({ hero: "Wintersale: tot 30% korting op boxsprings", timer: "Nog 00:30:00" }); const k = (await events()).length; await go("evening"); const nw = (await events()).slice(k); expect(nw.length).toBeGreaterThan(0); expect(nw.every((e) => e.is_variant && e.relevance === "low")).toBe(true); site.home = home({ hero: "Wintersale: tot 40% korting op boxsprings", timer: "Nog 00:30:00" }); await go("evening"); });
  it("bevestigt een verwijdering pas na twee geldige controles", async () => {
    site.sitemapUrls = site.sitemapUrls.filter((u) => u !== "/boxsprings"); delete site.pages["/boxsprings"]; await go(); let p = (await db.from("wi_pages").select("status").eq("competitor_id", id).eq("path", "/boxsprings").single()).data!; expect(p.status).toBe("possibly_removed");
    await go(); p = (await db.from("wi_pages").select("status").eq("competitor_id", id).eq("path", "/boxsprings").single()).data!; expect(p.status).toBe("removed"); expect((await events()).filter((e) => e.main_event === "page_removed")).toHaveLength(1);
  });
  it("ziet een defecte sitemap niet als massale verwijdering", async () => { site.sitemap = false; const k = (await events()).length; await go(); expect((await events()).length).toBe(k); site.sitemap = true; expect((await db.from("wi_pages").select("id").eq("competitor_id", id).eq("in_sitemap", true)).data!.length).toBeGreaterThan(3); });
  it("behoudt de laatste versie en pauzeert bij HTTP 429", async () => { site.limited = true; const before = (await db.from("wi_pages").select("current_snapshot_id").eq("competitor_id", id).eq("is_homepage", true).single()).data!; const r = await go("evening"); expect(r.status).toBe("failed"); const after = (await db.from("wi_pages").select("current_snapshot_id").eq("competitor_id", id).eq("is_homepage", true).single()).data!; expect(after).toEqual(before); site.limited = false; });
  it("sluit een verdwenen campagne af na meerdere geldige controles", async () => { site.home = home({ promo: false }); site.pages["/acties/wintersale"] = { status: 404, html: "" }; site.sitemapUrls = site.sitemapUrls.filter((u) => u !== "/acties/wintersale"); for (let i = 0; i < 4; i++) await go("evening"); const c = (await db.from("wi_campaigns").select("status").eq("competitor_id", id).eq("in_baseline", true).single()).data!; expect(c.status).toBe("ended"); expect((await events()).flatMap((e) => e.event_types)).toContain("campaign_ended"); });
  it("slaat onbekende dagcijfers als leeg op en bekende als getal", async () => { const m = (await db.from("wi_competitor_daily_metrics").select("*").eq("competitor_id", id)).data!; expect(m).toHaveLength(1); expect(m[0]).toMatchObject({ valid_observation: true, homepage_promotion_active: true }); expect(Number(m[0].maximum_discount_percentage)).toBe(40); });
  it("laat de collector geen instellingen, sleutels of verwijderingen doen", async () => { expect((await db.from("wi_competitor_settings").update({ frequency: "weekly" }).eq("competitor_id", id).select()).data).toEqual([]); expect((await db.from("wi_pages").delete().eq("competitor_id", id).select()).data).toEqual([]); expect((await db.from("wi_access_tokens").select("*")).error).not.toBeNull(); });
});

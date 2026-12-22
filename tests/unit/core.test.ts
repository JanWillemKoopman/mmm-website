import { describe, expect, it } from "vitest";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { isAllowedHost, isCrawlTrap, isPrivateIp, isPublicUrl, matchesPattern, normalizeUrl, trustedCanonical } from "@/core/url";
import { parseRobots } from "@/core/robots";
import { collectSitemaps, sitemapLooksBroken } from "@/core/sitemap";
import { stabilize, wordDiff } from "@/core/text";
import { campaignName, conceptKey, extractClaims, extractPeriod, isPromotion, parseDutchPrice } from "@/core/promo";
import { classifyPage, pagePriority } from "@/core/classify";
import { contentProblem, extract, type Extracted } from "@/core/extract";
import { diffSnapshots, groupChanges, nextRemovalState } from "@/core/diff";
import { detectCandidates, isExtension, matchCampaign, statusAfterMiss, type KnownCampaign } from "@/core/campaigns";
import { compareImages } from "@/core/visual";
import { toCsv } from "@/core/csv";
import { home, page } from "../fixtures/pages";

const U = "https://www.testbed.nl/", NOW = new Date("2026-12-10T08:00:00Z");
const H = (o = {}) => extract(home(o), U, {}, true), P = (o = {}) => extract(page(o), U + "acties/wintersale");
const HC = { isHomepage: true, pageGroup: "OTHER", pageType: "homepage" }, PC = { isHomepage: false, pageGroup: "COMMERCIAL", pageType: "promotion" };
const types = (a: Extracted, b: Extracted, c = HC) => diffSnapshots(a, b, c).map((x) => x.type);

describe("URL's", () => {
  it("normaliseert en behoudt inhoudelijke parameters", () => {
    expect(normalizeUrl("http://WWW.testbed.nl/Bedden//?utm_source=x&gclid=1&maat=160#kop")).toBe("https://www.testbed.nl/Bedden?maat=160");
    expect(normalizeUrl("/a/", U)).toBe("https://www.testbed.nl/a"); expect(normalizeUrl("javascript:alert(1)")).toBeNull();
  });
  it("herkent dezelfde pagina via meerdere adressen (scenario 10)", () => {
    expect(new Set(["https://www.testbed.nl/a", "https://www.testbed.nl/a/", "https://www.testbed.nl/a?utm_campaign=z", "https://www.testbed.nl/a#x"].map((u) => normalizeUrl(u))).size).toBe(1);
  });
  it("voorkomt crawlvallen", () => {
    for (const u of ["?sort=prijs", "?filter[kleur]=blauw", "?page=4", "zoeken?q=a", "folder.pdf"]) expect(isCrawlTrap(U + u)).toBe(true);
    expect(isCrawlTrap(U + "bedden?maat=160")).toBe(false);
  });
  it("past jokerpatronen toe", () => { expect(matchesPattern(U + "checkout/stap", "*/checkout*")).toBe(true); expect(matchesPattern(U + "bedden", "*/checkout*")).toBe(false); });
  it("blokkeert interne bestemmingen", () => {
    for (const u of ["http://localhost/", "https://127.0.0.1/", "https://169.254.169.254/latest", "file:///etc/passwd", "https://db.internal/", "https://x.nl:5432/", "https://[::1]/", "https://2130706433/"]) expect(isPublicUrl(u)).toBe(false);
    for (const ip of ["10.0.0.1", "172.20.1.1", "192.168.1.1", "100.64.0.1", "::ffff:127.0.0.1", "fd00::1", "fe80::1"]) expect(isPrivateIp(ip)).toBe(true);
    expect(isPrivateIp("104.18.2.3")).toBe(false); expect(isAllowedHost("https://testbed.nl.kwaad.com/", ["testbed.nl"])).toBe(false);
  });
  it("vertrouwt een canonical alleen als die klopt", () => {
    expect(trustedCanonical("/a", U + "a?x=1", ["www.testbed.nl"])).toBe(U + "a"); expect(trustedCanonical(U, U + "a", ["www.testbed.nl"])).toBeNull(); expect(trustedCanonical("https://ander.nl/a", U + "a", ["www.testbed.nl"])).toBeNull();
  });
});

describe("robots en sitemaps", () => {
  it("volgt de meest specifieke regel", () => {
    const r = parseRobots("User-agent: *\nDisallow: /*?SortBy=\nDisallow: /winkel\nAllow: /winkel/open$\nCrawl-delay: 3\n\nUser-agent: AndereBot\nDisallow: /\nSitemap: https://a.nl/s.xml");
    expect([r.allowed("https://a.nl/x?SortBy=1"), r.allowed("https://a.nl/winkel/x"), r.allowed("https://a.nl/winkel/open"), r.allowed("https://a.nl/b")]).toEqual([false, false, true, true]);
    expect(r.crawlDelay).toBe(3); expect(r.sitemaps).toEqual(["https://a.nl/s.xml"]);
  });
  it("verwerkt indexen, gzip en dubbele adressen", async () => {
    const f: Record<string, Buffer> = {
      "https://a.nl/i.xml": Buffer.from("<sitemapindex><sitemap><loc>https://a.nl/1.xml.gz</loc></sitemap><sitemap><loc>https://a.nl/2.xml</loc></sitemap><sitemap><loc>https://a.nl/i.xml</loc></sitemap></sitemapindex>"),
      "https://a.nl/1.xml.gz": gzipSync('<urlset xmlns="x"><url><loc>https://a.nl/p?a=1&amp;b=2</loc><lastmod>2026-01-02</lastmod></url></urlset>'), "https://a.nl/2.xml": Buffer.from("<urlset><url><loc>https://a.nl/p?a=1&amp;b=2</loc></url><url><loc>https://a.nl/q</loc></url></urlset>") };
    const r = await collectSitemaps(["https://a.nl/i.xml"], async (u) => ({ ok: !!f[u], status: f[u] ? 200 : 404, body: f[u] }), () => true);
    expect(r.entries.map((e) => e.loc)).toEqual(["https://a.nl/p?a=1&b=2", "https://a.nl/q"]); expect(r.entries[0]!.lastmod).toContain("2026-01-02"); expect(r.complete).toBe(true);
  });
  it("meldt een onbereikbare of gekrompen sitemap (scenario 6)", async () => {
    const r = await collectSitemaps(["https://a.nl/s.xml"], async () => ({ ok: false, status: 503 }), () => true);
    expect(r.complete).toBe(false); expect(sitemapLooksBroken(0, 900)).toBe(true); expect(sitemapLooksBroken(300, 900)).toBe(true); expect(sitemapLooksBroken(880, 900)).toBe(false);
  });
});

describe("kortingen, prijzen en datums", () => {
  it.each([["€ 1.299,95", 1299.95], ["€400,-", 400], ["600.-", 600], ["1.000 euro", 1000]])("leest %s", (s, n) => expect(parseDutchPrice(s)).toBe(n));
  it.each([
    ["Tot 40% korting", "percentage_discount", 40, "up_to"], ["Tot wel 40% korting", "percentage_discount", 40, "up_to"], ["40% korting op alle producten", "percentage_discount", 40, "exact"], ["Vanaf 40% korting", "percentage_discount", 40, "from"],
    ["Tweede product 40% korting", "second_product_discount", 40, "second_item"], ["40% korting op geselecteerde producten", "percentage_discount", 40, "exact"], ["-50% sale", "percentage_discount", 50, "exact"], ["Korting 50 procent", "percentage_discount", 50, "exact"],
  ])("onderscheidt %s", (s, kind, pct, q) => expect(extractClaims(s)[0]).toMatchObject({ kind, percentage: pct, qualifier: q, raw: s }));
  it("bepaalt het bereik van de actie", () => { expect(extractClaims("40% korting op alle boxsprings")[0]!.scope).toBe("all"); expect(extractClaims("40% korting op geselecteerde bedden")[0]!.scope).toBe("selected"); });
  it("leest vaste bedragen en gratis producten", () => {
    expect(extractClaims("€400 korting")[0]).toMatchObject({ kind: "fixed_discount", amount: 400 }); expect(extractClaims("DroomDeals: €750 setvoordeel")[0]).toMatchObject({ kind: "bundle_discount", amount: 750 });
    expect(extractClaims("Nu met gratis topper")[0]!.kind).toBe("free_topper"); expect(extractClaims("Gratis hoofdbord bij je boxspring")[0]!.kind).toBe("free_headboard"); expect(extractClaims("€100 inruilkorting voor je oude matras")[0]!.kind).toBe("trade_in");
  });
  it("ziet materiaal en beloftes niet als korting", () => { for (const s of ["100% katoen", "85% dons en 15% veren", "90% van de klanten beveelt ons aan", "0% rente", "Gratis lichaamsscan", "Vanaf 600.-"]) expect(extractClaims(s).filter(isPromotion)).toEqual([]); });
  it("herkent periodes", () => {
    expect(extractPeriod("Geldig van 1 t/m 24 december 2026", NOW)).toEqual({ start: "2026-12-01", end: "2026-12-24" }); expect(extractPeriod("Actie loopt van 28 december t/m 11 januari 2027", NOW)).toEqual({ start: "2026-12-28", end: "2027-01-11" });
    expect(extractPeriod("t/m zondag 3 januari", NOW).end).toBe("2027-01-03"); expect(extractPeriod("geldig t/m 31-12-2026", NOW).end).toBe("2026-12-31"); expect(extractPeriod("31 februari", NOW).end).toBeNull();
  });
  it("herkent campagnenamen en concepten", () => {
    expect(campaignName("tijdens de Winter Sale Madness!")).toBe("Winter Sale Madness"); expect(campaignName("DroomDeals: nu")).toBe("DroomDeals"); expect(campaignName("Welkom bij onze winkel")).toBeNull();
    expect(conceptKey("Winter Sale Madness")).toBe(conceptKey("Wintersale 2027"));
  });
});

describe("classificatie", () => {
  it.each([["boxsprings", "Boxsprings", "product_category"], ["Winkels/utrecht/Utrecht", "Beter Bed Utrecht", "store_page"], ["acties/moederdag", "Moederdag", "seasonal_campaign"], ["advies/rugklachten", "Slapen met rugklachten", "sleep_advice"], ["Klantenservice/bezorging", "Bezorging", "delivery"], ["matrassen/aanbiedingen", "Matrassen in de aanbieding", "promotion"], ["privacy", "Privacy", "legal"], ["iets", "Iets", "unknown"]])("%s is %s", (p, t, type) => expect(classifyPage({ url: U + p, title: t }).type).toBe(type));
  it("gebruikt productgegevens en onderwerpen", () => {
    expect(classifyPage({ url: U + "x/y-90x200", schemaTypes: ["Product"] }).type).toBe("product_detail"); const c = classifyPage({ url: U + "advies/rugklachten-matras", title: "Welk matras bij rugklachten" });
    expect(c.topics).toEqual(expect.arrayContaining(["Matrassen", "Rugklachten"])); expect(pagePriority({ type: "promotion", group: "COMMERCIAL" }, { linkedFromHome: true })).toBe(1); expect(pagePriority(c)).toBe(3);
  });
});

describe("extractie", () => {
  it("deelt de homepage op in secties", () => { const e = H({ bar: "Nu €100 korting op matrassen" }); expect(e.sections.map((s) => s.type)).toEqual(["announcement_bar", "hero", expect.any(String), "usp_section", "inspiration_section", "advice_section", "reviews"]); expect(e.sections[1]).toMatchObject({ ctaText: "Bekijk de actie", campaign: "Wintersale", category: "Boxsprings" }); expect(e.maxPercentage).toBe(30); });
  it("negeert een cookiebanner (scenario 7)", () => { const e = H({ cookie: true }); expect(e.hash).toBe(H().hash); expect(e.maxPercentage).toBe(30); });
  it("negeert een lopende aftelklok (scenario 11)", () => { expect(H({ timer: "02:14:33" }).hash).toBe(H({ timer: "01:59:10" }).hash); expect(H({ sub: "Nog 3 dagen" }).hash).toBe(H({ sub: "Nog 2 dagen" }).hash); expect(stabilize("Nog 3 dagen")).toContain("aftelklok"); expect(H({ sub: "Geldig t/m 24 december" }).hash).not.toBe(H({ sub: "Geldig t/m 31 december" }).hash); });
  it("haalt interne links op", () => { expect(H().links.map((l) => l.url)).toEqual(expect.arrayContaining([U + "boxsprings", U + "acties/wintersale", U + "contact"])); });
  it("herkent blokkades en foutpagina's", () => { expect(contentProblem(extract("<title>Attention Required! | Cloudflare</title><h1>Sorry, you have been blocked</h1>", U))).toBe("blocked"); expect(contentProblem(extract("<title>Pagina niet gevonden</title><p>a</p>", U))).toBe("invalid_content"); expect(contentProblem(H(), true)).toBeNull(); });
});

describe("wijzigingsdetectie", () => {
  it("ziet 30% naar 40% korting (scenario 1)", () => { const c = diffSnapshots(H(), H({ hero: "Wintersale: tot 40% korting op boxsprings" }), HC); expect(c.map((x) => x.type)).toEqual(expect.arrayContaining(["discount_increased", "hero_changed"])); const g = groupChanges(c); expect(g).toMatchObject({ main: "discount_increased", relevance: "high" }); expect(g.summary).toContain("van 30% naar 40%"); });
  it("ziet nieuwe inhoud op een campagnepagina (scenario 3)", () => expect(types(P(), P({ body: "<p>Tot 30% korting op alle matrassen en toppers in de winkel.</p><p>Extra: gratis kussen bij je matras.</p><p>Kom snel langs in de winkel.</p>" }), PC)).toEqual(expect.arrayContaining(["promotion_updated"])));
  it("ziet dat een kortingsbanner verdwijnt (scenario 5)", () => expect(types(H(), H({ promo: false }))).toEqual(expect.arrayContaining(["promotion_ended", "section_removed"])));
  it("ziet een nieuwe productcategorie (scenario 9)", () => expect(types(H(), H({ nav: ["Boxsprings", "Matrassen", "Bedden", "Winkels", "Bedbodems"] }))).toEqual(expect.arrayContaining(["navigation_changed", "new_product_category"])));
  it("ziet alleen een ander beeld (scenario 13)", () => { const c = diffSnapshots(H(), H({ heroImg: "/img/z.jpg" }), HC); expect(c).toHaveLength(1); expect(c[0]).toMatchObject({ type: "hero_changed", relevance: "high" }); });
  it("ziet een verplaatst adviesblok", () => { const c = diffSnapshots(H(), H({ advicePos: "top" }), HC); expect(c.map((x) => x.type)).toContain("section_reordered"); expect(c.every((x) => x.type === "section_reordered")).toBe(true); });
  it("noemt invoegen geen verplaatsing", () => { const t = types(H(), H({ extra: "<section class='x'><h2>Nieuwe collectie Noord</h2><p>Ontdek onze nieuwe lijn met zachte stoffen en hout.</p></section>" })); expect(t).toContain("section_added"); expect(t).not.toContain("section_reordered"); });
  it("geeft niets bij gelijke inhoud en herkent een bekende variant aan de hash (scenario 12)", () => { expect(diffSnapshots(H(), H(), HC)).toEqual([]); const a = H().hash, b = H({ hero: "Variant B: tot 30% korting" }).hash; expect(a).not.toBe(b); expect(H().hash).toBe(a); });
  it("bevestigt een verwijdering pas bij de tweede controle", () => {
    const a = nextRemovalState({ goneCount: 0, goneSince: null }, "http_404", NOW); expect(a.removed).toBe(false); expect(nextRemovalState(a, "http_404", new Date(+NOW + 3600e3)).removed).toBe(false); expect(nextRemovalState(a, "http_404", new Date(+NOW + 8 * 3600e3)).removed).toBe(true);
    expect(nextRemovalState(a, "other", new Date(+NOW + 86400e3)).removed).toBe(false); expect(nextRemovalState(a, "ok", NOW).goneCount).toBe(0);
  });
  it("markeert toegevoegde en verwijderde woorden", () => expect(wordDiff("tot 30% korting", "tot 40% korting").filter((p) => p.type !== "same")).toEqual([{ type: "del", text: "30%" }, { type: "add", text: "40%" }]));
});

describe("campagnes", () => {
  const known = (o: Partial<KnownCampaign> = {}): KnownCampaign => ({ id: "1", name: "Wintersale", conceptKey: conceptKey("Wintersale"), landingUrl: U + "acties/wintersale", percentage: 30, amount: null, category: "Boxsprings", message: null, status: "active", lastSeenAt: "2026-12-09T08:00:00Z", end: "2026-12-24", missed: 0, ...o });
  const hc = () => detectCandidates(H(), { url: U, isHomepage: true, type: "homepage" }, NOW)[0]!, pc = (e = P()) => detectCandidates(e, { url: U + "acties/wintersale", isHomepage: false, type: "promotion" }, NOW)[0]!;
  it("herkent een campagne en koppelt homepage en landingspagina (scenario 2)", () => { expect(hc()).toMatchObject({ name: "Wintersale", percentage: 30, prominence: "hero", landingUrl: U + "acties/wintersale" }); expect(matchCampaign(hc(), [], NOW).kind).toBe("new"); expect(matchCampaign(pc(), [known()], NOW).kind).toBe("existing"); });
  it("herkent een verlenging (scenario 4)", () => { const n = pc(P({ body: "<p>Tot 30% korting op geselecteerde boxsprings.</p><p>Verlengd! Geldig van 1 t/m 31 december 2026.</p><p>Kom langs in de winkel.</p>" })); expect(n.end).toBe("2026-12-31"); expect(isExtension(pc().end, n.end)).toBe(true); expect(isExtension(null, n.end)).toBe(false); });
  it("maakt van een Wintersale in een nieuw jaar een nieuwe periode", () => expect(matchCampaign(hc(), [known({ status: "ended", lastSeenAt: "2026-01-20T08:00:00Z" })], NOW).kind).toBe("recurring"));
  it("houdt verschillende acties op dezelfde aanbiedingenpagina uit elkaar", () => expect(matchCampaign(hc(), [known({ name: "Black Friday", conceptKey: "black-friday" })], NOW).kind).not.toBe("existing"));
  it("beeindigt een campagne stapsgewijs", () => { expect(statusAfterMiss({ missed: 0, end: null }, NOW).status).toBe("active"); expect(statusAfterMiss({ missed: 1, end: null }, NOW).status).toBe("possibly_ended"); expect(statusAfterMiss({ missed: 3, end: null }, NOW).status).toBe("ended"); expect(statusAfterMiss({ missed: 1, end: "2026-12-01" }, NOW).status).toBe("ended"); });
});

describe("beeldvergelijking en export", () => {
  const img = async (blocks: { y: number; h: number; c: string }[], H = 1200) => sharp({ create: { width: 720, height: H, channels: 3, background: "#fff" } }).composite(await Promise.all(blocks.map(async (b) => ({ input: await sharp({ create: { width: 500, height: b.h, channels: 3, background: b.c } }).png().toBuffer(), left: 100, top: b.y })))).png().toBuffer();
  it("vindt gewijzigde gebieden en negeert gelijke beelden", async () => {
    const a = await img([{ y: 100, h: 200, c: "#224488" }, { y: 700, h: 200, c: "#888" }]), b = await img([{ y: 100, h: 200, c: "#cc2244" }, { y: 700, h: 200, c: "#888" }]);
    expect((await compareImages(a, a)).score).toBe(0); const r = await compareImages(a, b); expect(r.score).toBeGreaterThan(0.05); expect(r.regions).toHaveLength(1); expect(r.regions[0]!.top).toBeCloseTo(100 / 1200, 1);
  });
  it("corrigeert voor verschoven inhoud", async () => { const a = await img([{ y: 100, h: 200, c: "#224488" }, { y: 700, h: 200, c: "#888" }]), b = await img([{ y: 160, h: 200, c: "#224488" }, { y: 760, h: 200, c: "#888" }], 1260); expect((await compareImages(a, b)).score).toBeLessThan(0.05); });
  it("maakt een veilige Nederlandse CSV", () => { const c = toCsv([{ a: 1.5, b: "=SUM(A1)", c: 'x;"y"', d: null }], [["a", "Getal"], ["b", "Tekst"], ["c", "C"], ["d", "Leeg"]]); expect(c).toBe('\uFEFFGetal;Tekst;C;Leeg\r\n1,5;\'=SUM(A1);"x;""y""";'); });
});

describe("Overzichtspagina met losse acties", () => {
  it("koppelt de pagina zonder cijfers van losse acties over te nemen", () => {
    const k = { id: "k", name: "Winter Sale Madness", conceptKey: "winter-sale", landingUrl: "https://www.testbed.nl/aanbiedingen", percentage: null, amount: null, category: null, message: null, status: "active", lastSeenAt: new Date().toISOString(), end: null, missed: 0 };
    const c = { name: "Aanbiedingen", conceptKey: "aanbiedingen", named: false, claims: [], percentage: 50, amount: 800, category: null, landingUrl: k.landingUrl, message: null, start: null, end: "2027-02-28", prominence: "none" as const, sectionType: "page", urgency: null };
    expect(matchCampaign(c, [k], new Date())).toMatchObject({ kind: "existing", linkOnly: true });
  });
});

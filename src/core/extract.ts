import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { clean, isCountdownOnly, sha256, slugKey, stabilize } from "./text";
import { campaignName, extractClaims, isPromotion, maxAmount, maxPercentage, type Claim } from "./promo";
import { normalizeUrl } from "./url";
import { productCategory } from "./classify";

/** Verhoog dit nummer als de extractie andere uitvoer geeft. Een eerste meting met een nieuwe versie levert dan geen wijzigingen op. */
export const EXTRACTION_VERSION = 1;

export type SectionType = "announcement_bar" | "hero" | "hero_carousel" | "promotional_banner" | "category_navigation" | "product_carousel" | "featured_collection" | "usp_section" | "advice_section" | "inspiration_section" | "store_locator" | "appointment_section" | "reviews" | "financing_section" | "footer" | "other";
export interface Section {
  key: string; type: SectionType; order: number; top: number | null; height: number | null; heading: string | null; subheading: string | null; body: string;
  ctaText: string | null; ctaUrl: string | null; images: string[]; alts: string[]; category: string | null; message: string | null; claims: Claim[]; campaign: string | null; hash: string;
}
export interface Link { url: string; text: string; context: "navigation" | "footer" | "content" | "cta" }
export interface Extracted {
  title: string | null; description: string | null; h1: string | null; h2: string[]; h3: string[]; lines: string[]; canonical: string | null;
  schemaTypes: string[]; structured: Record<string, unknown>[]; publishedAt: string | null; modifiedAt: string | null; navigation: { text: string; url: string }[]; links: Link[]; ctas: { text: string; url: string }[];
  images: { url: string; alt: string }[]; claims: Claim[]; hasPromotion: boolean; maxPercentage: number | null; maxAmount: number | null; category: string | null;
  messages: Record<string, boolean | string | null>; sections: Section[]; hash: string; quality: number; rawText: string;
}
export interface ExtractionRules { content_selector?: string; ignore_selectors?: string[]; announcement_selector?: string; section_selector?: string }

const BLOCK = new Set("address article aside blockquote body dd details div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol option p pre section summary table tbody td tfoot th thead tr ul br button a label".split(" "));
const JUNK = 'script,style,noscript,template,svg,iframe,link,meta,[data-wi-hidden],[aria-hidden="true"][class*="clone"],.slick-cloned,.swiper-slide-duplicate,[id*="cookie" i],[class*="cookie" i],[id*="consent" i],[class*="consent" i],[id^="Cybot"],[id^="onetrust"],[id^="usercentrics"],[class*="skip-link"],[class*="chat-widget"],[class*="recaptcha" i],[class*="rc-anchor" i]';
const NAV = 'header,nav,[role="navigation"],[role="banner"],[class*="navigation" i],[class*="main-menu" i],[class*="mega-menu" i],[class*="util-nav" i],[class*="cart-popup" i],[class*="search-form" i],[class*="overlay" i]';

type $ = cheerio.CheerioAPI;
function lines($: $, root: cheerio.Cheerio<AnyNode>): string[] {
  const out: string[] = []; let buf = "";
  const flush = () => { const t = clean(buf); if (t) out.push(t); buf = ""; };
  const walk = (n: AnyNode) => {
    if (n.type === "text") { buf += (n as any).data; return; }
    if (n.type !== "tag") return;
    const b = BLOCK.has((n as Element).name); if (b) flush();
    for (const c of (n as Element).children) walk(c);
    if (b) flush();
  };
  root.each((_, n) => walk(n)); flush();
  return out;
}

export function imageUrl(src: string | undefined, base: string): string | null {
  if (!src || src.startsWith("data:")) return null;
  try {
    let u = new URL(src, base); const inner = u.pathname.includes("/_next/image") ? u.searchParams.get("url") : null;
    if (inner) u = new URL(inner, base);
    u.search = ""; u.hash = ""; return u.toString();
  } catch { return null; }
}

function typeOf(s: { cls: string; text: string; heading: string; index: number; top: number | null; hasH1: boolean; links: number; imgs: number; claims: Claim[]; body: string }): SectionType {
  const c = s.cls, t = `${s.heading} ${s.text}`.slice(0, 700);
  const early = s.index === 0 || (s.top != null && s.top < 420);
  if (early && (s.imgs > 0 || s.hasH1) && s.links > 0 && s.links <= 8) return /slider|carousel|swiper|slick/i.test(c) && s.links > 1 ? "hero_carousel" : "hero";
  if (/entrance|categor|tiles?\b/i.test(c) && s.links >= 4 && s.body.length < s.links * 45) return "category_navigation";
  if (/review|beoordeling|trustpilot|kiyoh/i.test(c) || /klanten (geven|beoordelen)|beoordelingen/i.test(s.heading)) return "reviews";
  if (/usp/i.test(c)) return "usp_section";
  if (/product/i.test(c) && /slider|carousel|list|grid/i.test(c) && s.links >= 3) return "product_carousel";
  if (/afspraak|appointment/i.test(t.slice(0, 250))) return "appointment_section";
  if (/store|winkel/i.test(c) || /\b(vind|bezoek|kom langs)\b.{0,50}\b(winkel|store|experience)/i.test(t)) return "store_locator";
  if (/gespreid betalen|financier/i.test(t.slice(0, 250))) return "financing_section";
  if (s.claims.some(isPromotion) || /promo|campaign|sale|deal/i.test(c)) return "promotional_banner";
  if (/advies|slaapexpert|sleep scan|lichaamsscan|hoe kies|tips/i.test(t.slice(0, 300))) return "advice_section";
  if (/inspiratie|blog|stijl|verhalen/i.test(t.slice(0, 250))) return "inspiration_section";
  if (/collectie/i.test(t.slice(0, 200))) return "featured_collection";
  if (s.links >= 4 && s.imgs >= 3 && s.body.length < s.links * 40) return "category_navigation";
  if (/\b(garantie|gratis bezorg|proefslapen|dagen bedenktijd)\b/i.test(t) && s.links < 4) return "usp_section";
  return "other";
}

export function extract(html: string, url: string, rules: ExtractionRules = {}, isHomepage = false): Extracted {
  const $ = cheerio.load(html);
  const meta = (n: string) => clean($(`meta[name="${n}"],meta[property="${n}"]`).first().attr("content")) || null;
  const title = clean($("head title").first().text()) || null, description = meta("description"), canonical = $('link[rel="canonical"]').attr("href") ?? null;

  const structured: Record<string, unknown>[] = []; const types = new Set<string>(); let publishedAt = meta("article:published_time"), modifiedAt = meta("article:modified_time");
  $('script[type="application/ld+json"]').each((_, e) => {
    try {
      const visit = (o: any, depth: number) => {
        if (Array.isArray(o)) return o.forEach((x) => visit(x, depth));
        if (!o || typeof o !== "object" || depth > 2) return;
        for (const t of [o["@type"]].flat()) if (typeof t === "string") types.add(t);
        publishedAt ??= typeof o.datePublished === "string" ? o.datePublished : null; modifiedAt ??= typeof o.dateModified === "string" ? o.dateModified : null;
        if (o["@type"] && structured.length < 10 && depth === 0) structured.push(Object.fromEntries(Object.entries({ type: [o["@type"]].flat()[0], name: o.name ?? o.headline, price: o.offers?.price ?? o.offers?.lowPrice }).filter(([, v]) => v != null && typeof v !== "object")));
        if (o["@graph"]) visit(o["@graph"], depth);
      };
      visit(JSON.parse($(e).text()), 0);
    } catch { /* ongeldige JSON-LD wordt genegeerd */ }
  });
  const date = (s: string | null) => { const t = s ? Date.parse(s) : NaN; return Number.isNaN(t) ? null : new Date(t).toISOString(); };

  $(JUNK).each((_, e) => { if (!/^(html|body|main)$/.test((e as Element).name)) $(e).remove(); });
  for (const s of rules.ignore_selectors ?? []) try { $(s).remove(); } catch { /* ongeldige selector uit instellingen */ }
  const abs = (h?: string) => (h && !/^(#|javascript:|mailto:|tel:)/i.test(h) ? normalizeUrl(h, url) : null);
  const linkOf = (e: AnyNode, context: Link["context"]): Link | null => { const u = abs($(e).attr("href")); return u ? { url: u, text: clean($(e).text() || $(e).attr("aria-label") || $(e).find("img").attr("alt")).slice(0, 120), context } : null; };
  const isLink = (l: Link | null): l is Link => !!l;

  const footer = $('footer,[role="contentinfo"],body > [class*="footer" i]').last();
  const footerLinks = footer.find("a[href]").toArray().map((e) => linkOf(e, "footer")).filter(isLink); footer.remove();

  let root = rules.content_selector ? $(rules.content_selector).first() : $("main,[role='main']").first();
  const hasMain = root.length > 0 && clean(root.text()).length > 80;
  const navArea = hasMain ? $("body").clone() : $(NAV);
  if (hasMain) navArea.find("main,[role='main']").remove();
  const navigation = dedupe(navArea.find("a[href]").addBack("a[href]").toArray().map((e) => linkOf(e, "navigation")).filter(isLink).filter((l) => l.text && l.text.length < 60), (l) => l.url + l.text);

  // Een actiebalk staat boven of in de kop en bevat een korte commerciele tekst.
  let bar: { text: string; url: string | null } | null = null;
  const barRoot = rules.announcement_selector ? $(rules.announcement_selector) : navArea;
  barRoot.find("a,div,p,span").addBack().each((_, e) => {
    const t = clean($(e).text());
    if (bar && t.length <= bar.text.length) return;
    if (t.length < 8 || t.length > 170 || $(e).find("a").length > 2 || $(e).closest("li,[class*='menu' i],[class*='dropdown' i]").length) return;
    if ((t.length >= 20 && /announce|topbar|top-bar|notification|promo|banner/i.test(`${$(e).attr("class") ?? ""} ${$(e).parent().attr("class") ?? ""}`)) || extractClaims(t).some(isPromotion) || (campaignName(t) && t.length > 20)) {
      bar = { text: t, url: abs($(e).attr("href") ?? $(e).find("a").attr("href") ?? $(e).closest("a").attr("href")) };
    }
  });
  if (!hasMain) { $(NAV).each((_, e) => { if (!/^(html|body)$/.test((e as Element).name) && !$(e).find("h1").length) $(e).remove(); }); root = $("body"); }

  const contentLinks = root.find("a[href]").toArray().map((e) => linkOf(e, "content")).filter(isLink);
  const ctaEls = root.find('a[class*="btn" i],a[class*="button" i],a[class*="cta" i],a[role="button"],button').toArray();
  const ctas = dedupe(ctaEls.map((e) => ({ text: clean($(e).text()).slice(0, 80), url: abs($(e).attr("href")) ?? "" })).filter((c) => c.text.length > 2), (c) => c.text + c.url).slice(0, 40);
  const headings = (t: string) => dedupe(root.find(t).toArray().map((e) => clean($(e).text())).filter(Boolean), (x) => x).slice(0, 60);
  const h1 = headings("h1")[0] ?? null;

  // ------------------------------------------------------------ secties
  const sections: Section[] = [];
  const add = (el: cheerio.Cheerio<AnyNode> | null, preset?: { type: SectionType; text: string; url: string | null }) => {
    const ls = el ? lines($, el) : [preset!.text]; const text = ls.join(" ");
    const hs = el ? el.find("h1,h2,h3").addBack("h1,h2,h3").toArray().map((e) => clean($(e).text())).filter(Boolean) : [];
    const imgs = el ? dedupe(el.find("img").addBack("img").toArray().map((e) => ({ url: imageUrl($(e).attr("src") ?? $(e).attr("data-src") ?? $(e).attr("srcset")?.split(/[ ,]/)[0], url), alt: clean($(e).attr("alt")) })).filter((i): i is { url: string; alt: string } => !!i.url), (i) => i.url) : [];
    if (!text && !imgs.length) return;
    if (el && !hs.length && !imgs.length && text.length < 45 && !extractClaims(text).length) return;
    const links = el ? el.find("a[href]").addBack("a[href]").toArray() : [];
    const claims = [...ls.flatMap((l) => extractClaims(l)), ...imgs.flatMap((i) => extractClaims(i.alt, "image_alt"))];
    const cls = el ? el.find("[class]").addBack("[class]").slice(0, 12).toArray().map((e) => $(e).attr("class")).join(" ") : "";
    const index = sections.filter((s) => s.type !== "announcement_bar").length;
    const pos = (n: string) => { const v = el?.attr(`data-wi-${n}`); return v == null ? null : Math.round(Number(v)); };
    const type = preset?.type ?? typeOf({ cls, text, heading: hs[0] ?? "", index, top: pos("top"), hasH1: !!el?.find("h1").length, links: links.length, imgs: imgs.length, claims, body: text });
    if (type === "hero" && sections.some((s) => s.type === "hero")) return pushSection("promotional_banner");
    return pushSection(type);
    function pushSection(type: SectionType) {
      const cta = links.find((e) => /btn|button|cta|knop/i.test($(e).attr("class") ?? "")) ?? links[0];
      const heading = hs[0] ?? (preset ? clean(preset.text).replace(/\s*[-–]\s*(shop nu|bekijk|lees meer|ontdek)[^-–]*$/i, "") : null), body = dedupe(ls.filter((l) => l !== heading && !isCountdownOnly(l)), (x) => x).join("\n").slice(0, 4000);
      const ctaUrl = preset ? preset.url : cta ? abs($(cta).attr("href")) : null, alts = imgs.map((i) => i.alt).filter(Boolean), all = `${heading ?? ""}\n${body}\n${alts.join("\n")}`;
      const stable = type === "product_carousel" ? stabilize(heading ?? "") : stabilize(`${heading ?? ""} ${body}`) + "|" + (ctaUrl ?? "") + "|" + imgs.map((i) => i.url).sort().join(",");
      const base = `${type}:${slugKey(heading ?? "").slice(0, 50) || (ctaUrl ? new URL(ctaUrl).pathname : "") || slugKey(alts[0] ?? "").slice(0, 40)}`;
      sections.push({ key: base, type, order: sections.length + 1, top: pos("top"), height: pos("height"), heading, subheading: hs[1] ?? (type.startsWith("hero") ? body.split("\n")[0] || null : null), body,
        ctaText: preset ? null : cta ? clean($(cta).text()).slice(0, 80) || null : null, ctaUrl, images: imgs.map((i) => i.url).slice(0, 12), alts: alts.slice(0, 12), category: productCategory(all.slice(0, 400)),
        message: [heading ?? alts[0], hs[1] ?? body.split("\n")[0]].filter(Boolean).join(". ").slice(0, 300) || null, claims, campaign: campaignName(all), hash: sha256(stable).slice(0, 24) });
    }
  };
  if (bar) add(null, { type: "announcement_bar", text: (bar as { text: string }).text, url: (bar as { url: string | null }).url });
  if (rules.section_selector) root.find(rules.section_selector).each((_, e) => add($(e)));
  else {
    const significant = (e: cheerio.Cheerio<AnyNode>) => clean(e.text()).length > 2 || e.find("img").addBack("img").length > 0;
    const isWhole = (e: cheerio.Cheerio<Element>) => /slider|carousel|swiper|promo|hero|banner|teaser|usp|review/i.test(e.attr("class") ?? "") || e.is("section,article,h1,h2,h3,p,a,ul,form");
    const split = (e: cheerio.Cheerio<Element>, depth: number): void => {
      const kids = e.children().toArray().map((k) => $(k)).filter(significant);
      const headingsIn = e.find("h1,h2,h3").length;
      // Een raster van twee tot vier uitgelichte blokken met elk een eigen beeld en link telt als losse secties.
      if (kids.length >= 2 && kids.length <= 4 && kids.every((k) => !k.is("a") && k.find("img").length > 0 && k.find("a[href]").length > 0 && k.find("a[href]").length <= 2 && clean(k.text()).length < 400)) return kids.forEach((k) => add(k));
      // Een blok met een eigen kop als direct kind hoort bij elkaar. Een kolomrij met meerdere koppen niet.
      if (depth > 0 && (isWhole(e) || depth > 9 || kids.length === 0 || (headingsIn <= 1 && depth > 3 && kids.length > 1 && clean(e.text()).length < 1500))) return add(e);
      if (kids.length === 1) return kids[0]!.is("p,h1,h2,h3,a,span,img") ? add(e) : split(kids[0]!, depth + 1);
      let loose: cheerio.Cheerio<Element> | null = null;
      for (const k of kids) { if (k.is("h1,h2,h3,p,span")) { loose = loose ? loose.add(k) : k; continue; } if (loose && !isHomepage) add(loose); loose = null; split(k, depth + 1); }
      if (loose) add(loose);
    };
    if (isHomepage && root.length) split(root as cheerio.Cheerio<Element>, 0);
  }
  const seenKeys = new Map<string, number>();
  for (const s of sections) { const n = seenKeys.get(s.key) ?? 0; seenKeys.set(s.key, n + 1); if (n) s.key += `#${n + 1}`; }

  // ------------------------------------------------------------ inhoud
  const raw = lines($, root), volatile = new Set(sections.filter((s) => s.type === "product_carousel").flatMap((s) => s.body.split("\n")));
  const ls = dedupe(raw.filter((l) => !isCountdownOnly(l) && !volatile.has(l)).map(stabilize), (x) => x).slice(0, 1500);
  const images = dedupe(root.find("img").toArray().map((e) => ({ url: imageUrl($(e).attr("src") ?? $(e).attr("data-src"), url), alt: clean($(e).attr("alt")) })).filter((i): i is { url: string; alt: string } => !!i.url), (i) => i.url).slice(0, 60);
  const claims = dedupe([...(bar ? extractClaims((bar as { text: string }).text) : []), ...dedupe(raw, (x) => x).flatMap((l) => extractClaims(l)), ...images.flatMap((i) => extractClaims(i.alt, "image_alt"))], (c) => `${c.kind}|${c.percentage}|${c.amount}|${c.qualifier}|${slugKey(c.raw)}`).slice(0, 60);
  const promos = claims.filter(isPromotion), top = sections.length ? sections.map((s) => `${s.heading ?? ""} ${s.type === "product_carousel" ? "" : s.body}`).join("\n") : raw.join("\n"), hero = sections.find((s) => s.type.startsWith("hero"));
  const ctaText = ctas.map((c) => `${c.text} ${c.url}`).join("\n") + contentLinks.map((l) => `${l.text} ${l.url}`).join("\n");
  const has = (re: RegExp) => re.test(top);
  const named = sections.some((s) => s.campaign && ["announcement_bar", "hero", "hero_carousel", "promotional_banner"].includes(s.type));
  const messages = {
    primary: hero?.message ?? h1, price: promos.length > 0 || has(/korting|voordelig|laagste prijs|scherpe prijs|scherpste/i), comfort: has(/comfort|heerlijk slapen|lekker slapen|beste slaap/i), sustainability: has(/duurza|circulair|recycl/i),
    advice: has(/persoonlijk advies|slaapexpert|slaapadvies|sleep scan|lichaamsscan|gratis advies/i), luxury: has(/\bluxe\b|luxueu|exclusie/i), innovation: has(/innovati|nieuwste techn|slimme? (bed|matras)/i), financing: has(/gespreid betalen|0% rente|financier/i),
    appointment_cta: /afspraak/i.test(ctaText), configurator_cta: /configurator|stel je (eigen )?|samenstellen|ontwerp je/i.test(ctaText),
  };
  const content = [title, description, h1, ...ls].map((x) => stabilize(x ?? "")).sort();
  const hash = sha256(JSON.stringify([content, sections.map((s) => s.hash).sort(), sections.map((s) => s.key), isHomepage ? navigation.map((n) => n.text).sort() : [], isHomepage ? [] : images.slice(0, 3).map((i) => i.url)]));
  const quality = Math.round((0.2 * +!!title + 0.2 * +!!h1 + 0.3 * Math.min(1, ls.length / 12) + 0.15 * +(navigation.length > 3) + 0.15 * +(isHomepage ? sections.length >= 3 : ls.join("").length > 300)) * 100) / 100;
  return {
    title, description, h1, h2: headings("h2"), h3: headings("h3"), lines: ls, canonical, schemaTypes: [...types], structured, publishedAt: date(publishedAt), modifiedAt: date(modifiedAt), navigation: navigation.map(({ text, url }) => ({ text, url })).slice(0, 400),
    links: dedupe([...navigation, ...contentLinks, ...footerLinks], (l) => l.url).slice(0, 600), ctas, images, claims, hasPromotion: promos.length > 0 || named, maxPercentage: maxPercentage(promos), maxAmount: maxAmount(promos),
    category: productCategory(isHomepage ? sections.filter((s) => s.order <= 3 && s.type !== "category_navigation").map((s) => `${s.message} ${s.alts.join(" ")}`).join(" ") : `${h1 ?? ""} ${title ?? ""} ${new URL(url).pathname}`), messages, sections, hash, quality, rawText: raw.join("\n"),
  };
}
export function dedupe<T>(xs: T[], key: (x: T) => string): T[] { const s = new Set<string>(); return xs.filter((x) => { const k = key(x); return s.has(k) ? false : (s.add(k), true); }); }

const BLOCKED = /attention required|just a moment|access denied|you have been blocked|captcha|verify you are human|pardon our interruption|request unsuccessful/i;
const ERROR = /^(404|500|502|503)\b|pagina niet gevonden|page not found|service unavailable|onderhoud aan (de|onze) website|storing\b/i;
export function contentProblem(e: Pick<Extracted, "title" | "h1" | "lines">, isHomepage = false): "blocked" | "invalid_content" | null {
  const head = `${e.title ?? ""} ${e.h1 ?? ""}`;
  if (BLOCKED.test(head)) return "blocked";
  return ERROR.test(e.title ?? "") || ERROR.test(e.h1 ?? "") || e.lines.length < (isHomepage ? 10 : 3) ? "invalid_content" : null;
}

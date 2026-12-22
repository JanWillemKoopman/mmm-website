import type { Extracted, Section } from "./extract";
import { isPromotion, maxAmount, maxPercentage, type Claim } from "./promo";
import { similarity, stabilize } from "./text";
import { CATEGORIES } from "./classify";

export type Relevance = "low" | "medium" | "high";
export interface Change { type: string; before: string | null; after: string | null; summary: string; relevance: Relevance; evidence?: Record<string, unknown> }
export type Comparable = Pick<Extracted, "title" | "description" | "h1" | "h2" | "lines" | "claims" | "sections" | "navigation" | "ctas" | "images" | "messages">;
export interface DiffContext { isHomepage: boolean; pageGroup: string; pageType: string; minTextChange?: number }

const LABEL: Record<string, string> = { announcement_bar: "actiebalk", hero: "hero", hero_carousel: "herocarrousel", promotional_banner: "promotieblok", category_navigation: "categorieblok", product_carousel: "productcarrousel", featured_collection: "collectieblok", usp_section: "USP-blok", advice_section: "adviesblok", inspiration_section: "inspiratieblok", store_locator: "winkelblok", appointment_section: "afspraakblok", reviews: "reviewblok", financing_section: "financieringsblok", footer: "footer", other: "blok" };
export const sectionLabel = (t: string) => LABEL[t] ?? t;
const PROMINENT = new Set(["announcement_bar", "hero", "hero_carousel", "promotional_banner"]);
const same = (a?: string | null, b?: string | null) => stabilize(a ?? "") === stabilize(b ?? "");
const q = (s: string | null | undefined, n = 90) => { const t = (s ?? "").replace(/\s+/g, " ").trim(); return t ? `“${t.length > n ? t.slice(0, n - 1) + "…" : t}”` : "zonder tekst"; };
const sectionText = (s: Section) => [s.heading, s.body].filter(Boolean).join("\n");
const name = (s: Section) => q(s.heading ?? s.alts[0] ?? s.body.split("\n")[0] ?? s.ctaText, 70);

/** Koppelt secties uit twee versies, eerst op sleutel, dan op type en overeenkomst. */
export function matchSections(prev: Section[], next: Section[]): { pairs: [Section, Section][]; added: Section[]; removed: Section[] } {
  const pairs: [Section, Section][] = [], left = new Set(prev), right = new Set(next);
  const take = (a: Section, b: Section) => { pairs.push([a, b]); left.delete(a); right.delete(b); };
  for (const b of next) { const a = [...left].find((x) => x.key === b.key); if (a) take(a, b); }
  for (const b of [...right]) { const a = [...left].find((x) => x.hash === b.hash); if (a) take(a, b); }
  for (const t of ["hero", "announcement_bar"]) { const b = [...right].find((x) => x.type.startsWith(t)), a = [...left].find((x) => x.type.startsWith(t)); if (a && b) take(a, b); }
  for (const b of [...right]) {
    const best = [...left].filter((a) => a.type === b.type).map((a) => ({ a, s: Math.max(similarity(sectionText(a), sectionText(b)), a.ctaUrl && a.ctaUrl === b.ctaUrl ? 0.55 : 0, a.images[0] && a.images[0] === b.images[0] ? 0.6 : 0) })).sort((x, y) => y.s - x.s)[0];
    if (best && best.s >= 0.5) take(best.a, b);
  }
  return { pairs, added: [...right], removed: [...left] };
}

const claimKey = (c: Claim) => `${c.kind}|${c.percentage}|${c.amount}|${c.qualifier}`;

export function diffPromotions(prev: Claim[], next: Claim[], rel: Relevance): Change[] {
  const a = prev.filter(isPromotion), b = next.filter(isPromotion), out: Change[] = [];
  const top = (cs: Claim[], f: "percentage" | "amount") => [...cs].filter((c) => c[f] != null).sort((x, y) => y[f]! - x[f]!)[0]?.raw ?? null;
  if (!a.length && b.length) out.push({ type: "promotion_detected", before: null, after: b[0]!.raw, summary: `Nieuwe promotie: ${q(b[0]!.raw)}`, relevance: rel });
  if (a.length && !b.length) out.push({ type: "promotion_ended", before: a[0]!.raw, after: null, summary: `Promotie niet meer zichtbaar: ${q(a[0]!.raw)}`, relevance: rel });
  for (const [f, unit, fn] of [["percentage", "%", maxPercentage], ["amount", " euro", maxAmount]] as const) {
    const x = fn(a), y = fn(b);
    if (x != null && y != null && x !== y) out.push({ type: y > x ? "discount_increased" : "discount_decreased", before: top(a, f), after: top(b, f), summary: `Hoogste kortingsclaim gaat van ${x}${unit} naar ${y}${unit}`, relevance: rel, evidence: { from: x, to: y, unit: f } });
  }
  if (a.length && b.length && !out.length) {
    const A = new Set(a.map(claimKey)), B = new Set(b.map(claimKey)), add = b.filter((c) => !A.has(claimKey(c))), del = a.filter((c) => !B.has(claimKey(c)));
    if (add.length || del.length) out.push({ type: "promotion_updated", before: del.map((c) => c.raw).slice(0, 5).join("\n") || null, after: add.map((c) => c.raw).slice(0, 5).join("\n") || null, summary: add[0] ? `Aangepaste promotie: ${q(add[0].raw)}` : `Promotieclaim verdwenen: ${q(del[0]!.raw)}`, relevance: rel === "high" ? "medium" : rel });
  }
  return out;
}

export function diffSnapshots(prev: Comparable, next: Comparable, ctx: DiffContext): Change[] {
  const out: Change[] = [], commercial = ctx.isHomepage || ctx.pageGroup === "COMMERCIAL", base: Relevance = commercial ? "medium" : "low";
  const push = (type: string, before: string | null, after: string | null, summary: string, relevance: Relevance, evidence?: Record<string, unknown>) => out.push({ type, before, after, summary, relevance, evidence });
  if (!same(prev.title, next.title)) push("title_changed", prev.title, next.title, `Paginatitel gewijzigd naar ${q(next.title)}`, "low");
  if (!same(prev.description, next.description)) push("meta_description_changed", prev.description, next.description, "Metabeschrijving gewijzigd", "low");
  if (!same(prev.h1, next.h1)) push("heading_changed", prev.h1, next.h1, `Hoofdkop gewijzigd naar ${q(next.h1)}`, base);
  out.push(...diffPromotions(prev.claims, next.claims, commercial ? "high" : "low"));

  if (ctx.isHomepage) {
    const { pairs, added, removed } = matchSections(prev.sections, next.sections);
    for (const [a, b] of pairs) {
      const L = sectionLabel(b.type), rel: Relevance = PROMINENT.has(b.type) ? "medium" : "low", ev = { section: b.type, order: b.order, top: b.top, height: b.height };
      if (a.hash === b.hash) continue;
      const text = !same(sectionText(a), sectionText(b)), img = a.images[0] !== b.images[0] && b.images.length > 0;
      if (b.type.startsWith("hero")) { if (text || img) push("hero_changed", sectionText(a) || a.alts[0] || null, sectionText(b) || b.alts[0] || null, text ? `Hero gewijzigd naar ${name(b)}` : "Hero toont een ander beeld met dezelfde tekst", "high", { ...ev, images: [a.images[0], b.images[0]] }); }
      else if (text) push(b.type === "announcement_bar" || b.type === "promotional_banner" ? "banner_changed" : "main_content_changed", sectionText(a), sectionText(b), `Tekst in ${L} gewijzigd: ${name(b)}`, rel, ev);
      else if (img) push("image_changed", a.images[0] ?? null, b.images[0] ?? null, `Ander beeld in ${L} ${name(b)}`, rel, ev);
      if (a.ctaText && b.ctaText && !same(a.ctaText, b.ctaText)) push("cta_changed", a.ctaText, b.ctaText, `Knoptekst in ${L} gaat van ${q(a.ctaText)} naar ${q(b.ctaText)}`, rel, ev);
      if (a.ctaUrl && b.ctaUrl && a.ctaUrl !== b.ctaUrl) push("cta_destination_changed", a.ctaUrl, b.ctaUrl, `Bestemming van de knop in ${L} ${name(b)} gewijzigd`, rel, ev);
    }
    for (const s of added) push("section_added", null, sectionText(s) || s.alts[0] || null, `Nieuw ${sectionLabel(s.type)} op positie ${s.order}: ${name(s)}`, PROMINENT.has(s.type) ? "high" : "medium", { section: s.type, order: s.order, top: s.top, height: s.height });
    for (const s of removed) push("section_removed", sectionText(s) || s.alts[0] || null, null, `${sectionLabel(s.type).replace(/^./, (c) => c.toUpperCase())} verdwenen van positie ${s.order}: ${name(s)}`, PROMINENT.has(s.type) ? "medium" : "low", { section: s.type, order: s.order });
    // Verplaatsing telt alleen ten opzichte van secties die in beide versies staan. Invoegen boven een blok is geen verplaatsing.
    const rankA = [...pairs].sort((x, y) => x[0].order - y[0].order), rankB = [...pairs].sort((x, y) => x[1].order - y[1].order);
    const moves = pairs.map((p) => ({ p, d: rankB.indexOf(p) - rankA.indexOf(p) })).filter((m) => Math.abs(m.d) >= 2).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 3);
    for (const { p: [a, b], d } of moves) push("section_reordered", String(a.order), String(b.order), `${sectionLabel(b.type).replace(/^./, (c) => c.toUpperCase())} ${name(b)} verplaatst van positie ${a.order} naar ${b.order}`, Math.abs(d) >= 3 && b.order <= 4 ? "medium" : "low", { section: b.type });

    const A = new Set(prev.navigation.map((n) => n.text.toLowerCase())), B = new Set(next.navigation.map((n) => n.text.toLowerCase()));
    const na = next.navigation.filter((n) => !A.has(n.text.toLowerCase())), nd = prev.navigation.filter((n) => !B.has(n.text.toLowerCase()));
    if (na.length || nd.length) {
      push("navigation_changed", nd.map((n) => n.text).join("\n") || null, na.map((n) => n.text).join("\n") || null, `Navigatie gewijzigd: ${[na.length ? `nieuw ${na.slice(0, 4).map((n) => q(n.text, 40)).join(", ")}` : "", nd.length ? `weg ${nd.slice(0, 4).map((n) => q(n.text, 40)).join(", ")}` : ""].filter(Boolean).join(" en ")}`, "medium");
      const cat = (xs: { text: string }[]) => new Set(CATEGORIES.filter(([, re]) => xs.some((x) => re.test(x.text))).map(([n]) => n));
      const before = cat(prev.navigation); for (const c of cat(na)) if (!before.has(c)) push("new_product_category", null, c, `Nieuwe productcategorie in de navigatie: ${c}`, "high");
    }
  } else {
    const A = new Set(prev.lines), B = new Set(next.lines), add = next.lines.filter((l) => !A.has(l)), del = prev.lines.filter((l) => !B.has(l));
    const len = (x: string[]) => x.reduce((n, l) => n + l.length, 0), ratio = (len(add) + len(del)) / Math.max(1, len(prev.lines) + len(next.lines));
    if (add.length || del.length) {
      const cond = /voorwaarde|geldig|t\/m|tot en met|actieperiode|niet in combinatie|uitgezonderd|minimaal|besteding/i, isCond = commercial && [...add, ...del].some((l) => cond.test(l));
      const service = ctx.pageGroup === "SERVICE" && [...add, ...del].some((l) => /\d/.test(l) && /bezorg|proefslapen|garantie|retour|montage|kosten/i.test(l));
      const type = isCond ? "campaign_conditions_changed" : service ? "service_changed" : "main_content_changed";
      const summary = isCond ? "Actievoorwaarden of geldigheid gewijzigd" : service ? "Servicevoorwaarden gewijzigd" : `Inhoud gewijzigd (${add.length} regels nieuw, ${del.length} regels weg)`;
      push(type, del.slice(0, 60).join("\n") || null, add.slice(0, 60).join("\n") || null, summary, isCond || service ? "medium" : ratio < (ctx.minTextChange ?? 0.02) ? "low" : ratio > 0.25 && (commercial || ctx.pageGroup === "CONTENT") ? "medium" : "low", { ratio: Math.round(ratio * 1000) / 1000 });
    }
    if (commercial && prev.images[0]?.url !== next.images[0]?.url && next.images[0]) push("image_changed", prev.images[0]?.url ?? null, next.images[0].url, "Ander hoofdbeeld op de pagina", "medium");
    const ca = new Set(prev.ctas.map((c) => c.text.toLowerCase())), cn = next.ctas.filter((c) => !ca.has(c.text.toLowerCase()));
    if (cn.length && commercial) push("cta_changed", null, cn.slice(0, 5).map((c) => c.text).join("\n"), `Nieuwe knoptekst: ${q(cn[0]!.text)}`, "low");
  }
  for (const [k, l] of [["appointment_cta", "afspraak maken"], ["configurator_cta", "zelf samenstellen"], ["financing", "gespreid betalen"]] as const)
    if (typeof prev.messages[k] === "boolean" && prev.messages[k] !== next.messages[k] && (ctx.isHomepage || ctx.pageGroup === "CONVERSION")) push("conversion_element_changed", prev.messages[k] ? l : null, next.messages[k] ? l : null, `Verwijzing naar ${l} ${next.messages[k] ? "toegevoegd" : "verdwenen"}`, "medium");
  return out;
}

const ORDER = ["discount_increased", "discount_decreased", "promotion_detected", "promotion_ended", "hero_changed", "new_product_category", "promotion_updated", "section_added", "banner_changed", "campaign_conditions_changed", "navigation_changed", "service_changed", "conversion_element_changed", "section_removed", "section_reordered", "heading_changed", "image_changed", "cta_destination_changed", "cta_changed", "main_content_changed", "title_changed", "meta_description_changed"];
const REL: Relevance[] = ["low", "medium", "high"];
/** Vat alle losse wijzigingen op een pagina samen tot een melding. */
export function groupChanges(changes: Change[]) {
  const sorted = [...changes].sort((a, b) => REL.indexOf(b.relevance) - REL.indexOf(a.relevance) || (ORDER.indexOf(a.type) + 100) % 100 - (ORDER.indexOf(b.type) + 100) % 100);
  const main = sorted[0]!, types = [...new Set(sorted.map((c) => c.type))], rest = changes.length - 1;
  return { main: main.type, types, relevance: main.relevance, summary: main.summary + (rest > 0 ? `. En ${rest} andere ${rest === 1 ? "wijziging" : "wijzigingen"}` : ""), changes: sorted };
}

export type CheckOutcome = "http_404" | "http_410" | "redirect" | "ok" | "other";
/** Een pagina geldt pas als verwijderd na twee geldige controles met minstens zes uur ertussen. */
export function nextRemovalState(s: { goneCount: number; goneSince: string | null }, outcome: CheckOutcome, now: Date) {
  if (outcome === "ok" || outcome === "redirect") return { goneCount: 0, goneSince: null, removed: false };
  if (outcome === "other") return { ...s, removed: false };
  if (!s.goneSince) return { goneCount: 1, goneSince: now.toISOString(), removed: false };
  if (+now - Date.parse(s.goneSince) < 6 * 3600e3) return { ...s, removed: false };
  return { goneCount: s.goneCount + 1, goneSince: s.goneSince, removed: true };
}

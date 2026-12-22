import type { Extracted } from "./extract";
import { campaignName, conceptKey, extractPeriod, isPromotion, maxAmount, maxPercentage, type Claim } from "./promo";
import { similarity, slugKey } from "./text";

export type Prominence = "hero" | "banner" | "announcement" | "section" | "navigation" | "none";
export interface Candidate {
  name: string; conceptKey: string; named: boolean; claims: Claim[]; percentage: number | null; amount: number | null; category: string | null; landingUrl: string | null; message: string | null;
  start: string | null; end: string | null; prominence: Prominence; sectionType: string; urgency: string | null;
}
export interface KnownCampaign {
  id: string; name: string; conceptKey: string | null; landingUrl: string | null; percentage: number | null; amount: number | null; category: string | null; message: string | null;
  status: string; lastSeenAt: string; end: string | null; missed: number; pageUrls?: string[];
}
const PROM: Record<string, Prominence> = { hero: "hero", hero_carousel: "hero", announcement_bar: "announcement", promotional_banner: "banner" };
const WEIGHT: Prominence[] = ["none", "navigation", "section", "banner", "announcement", "hero"];

/**
 * Leidt campagnes af van een homepage of actiepagina.
 * Een naamloze productdeal wordt geen eigen campagne wanneer er een genoemde campagne op dezelfde pagina staat.
 */
export function detectCandidates(e: Pick<Extracted, "sections" | "h1" | "title" | "claims" | "rawText" | "category">, page: { url: string; isHomepage: boolean; type: string }, now: Date): Candidate[] {
  const list: Candidate[] = [];
  const urgency = (t: string) => t.match(/(op=op|laatste (kans|dagen|week)|alleen (vandaag|deze week|dit weekend)|nog \[?aftelklok\]?|nog \d+ (dagen|uur)|zolang de voorraad strekt|eindigt (vandaag|morgen|over))/i)?.[0] ?? null;
  if (page.isHomepage) {
    for (const s of e.sections) {
      if (!PROM[s.type]) continue;
      const text = `${s.heading ?? ""} ${s.body} ${s.alts.join(" ")}`, name = s.campaign, promos = s.claims.filter(isPromotion);
      if (!name && !promos.length) continue;
      const p = extractPeriod(text, now), label = name ?? s.heading ?? promos[0]!.raw;
      list.push({ name: label, conceptKey: conceptKey(label), named: !!name, claims: promos, percentage: maxPercentage(promos), amount: maxAmount(promos), category: s.category, landingUrl: s.ctaUrl, message: s.message, ...p, prominence: PROM[s.type]!, sectionType: s.type, urgency: urgency(text) });
    }
  } else if (["campaign", "promotion", "sale", "seasonal_campaign", "outlet"].includes(page.type)) {
    const name = campaignName(`${e.h1 ?? ""} . ${e.title ?? ""}`) ?? campaignName(e.rawText.slice(0, 1200)), promos = e.claims.filter(isPromotion);
    if (name || promos.length) {
      const p = extractPeriod(e.rawText.slice(0, 20000), now), label = name ?? e.h1 ?? e.title ?? page.url;
      list.push({ name: label, conceptKey: conceptKey(label), named: !!name, claims: promos, percentage: maxPercentage(promos), amount: maxAmount(promos), category: e.category, landingUrl: page.url, message: e.h1, ...p, prominence: "none", sectionType: "page", urgency: urgency(e.rawText.slice(0, 3000)) });
    }
  }
  const merged: Candidate[] = [];
  for (const c of [...list].sort((a, b) => +b.named - +a.named)) {
    const hit = merged.find((m) => m.conceptKey === c.conceptKey || (m.landingUrl && m.landingUrl === c.landingUrl));
    if (hit) absorb(hit, c); else if (c.named || !merged.some((m) => m.named)) merged.push({ ...c });
  }
  return merged;
}
function absorb(a: Candidate, b: Candidate) {
  a.claims = [...a.claims, ...b.claims]; a.percentage = max(a.percentage, b.percentage); a.amount = max(a.amount, b.amount); a.start ??= b.start; a.end ??= b.end; a.category ??= b.category; a.urgency ??= b.urgency; a.landingUrl ??= b.landingUrl;
  if (WEIGHT.indexOf(b.prominence) > WEIGHT.indexOf(a.prominence)) a.prominence = b.prominence;
}
const max = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.max(a, b));

export function scoreMatch(c: Candidate, k: KnownCampaign): number {
  let s = 0;
  const nameSim = c.conceptKey === k.conceptKey ? 1 : similarity(c.name, k.name);
  s += 0.55 * nameSim;
  const url = !!c.landingUrl && (c.landingUrl === k.landingUrl || (k.pageUrls ?? []).includes(c.landingUrl)); if (url) s += 0.3;
  if (c.percentage != null && c.percentage === k.percentage) s += 0.1; if (c.amount != null && c.amount === k.amount) s += 0.1;
  if (c.category && c.category === k.category) s += 0.05;
  if (c.message && k.message) s += 0.1 * similarity(c.message, k.message);
  if (c.end && k.end && c.end === k.end) s += 0.1;
  // Een generieke aanbiedingenpagina is geen bewijs dat twee verschillend genoemde acties dezelfde zijn.
  if (c.named && k.conceptKey && c.conceptKey !== k.conceptKey && nameSim < 0.5) s = Math.min(s, 0.55);
  return Math.min(1, Math.round(s * 100) / 100);
}

export type MatchResult = { kind: "existing"; campaign: KnownCampaign; score: number; linkOnly?: boolean } | { kind: "recurring"; campaign: KnownCampaign; score: number } | { kind: "review"; campaign: KnownCampaign; score: number } | { kind: "new"; score: number };
export function matchCampaign(c: Candidate, known: KnownCampaign[], now: Date, o = { link: 0.6, review: 0.4, recurringGapDays: 30 }): MatchResult {
  const ranked = known.map((k) => ({ k, s: scoreMatch(c, k) })).sort((a, b) => b.s - a.s || Date.parse(b.k.lastSeenAt) - Date.parse(a.k.lastSeenAt)), best = ranked[0];
  // Een actiepagina zonder eigen campagnenaam hoort bij de lopende campagne die ernaar verwijst.
  const host = known.find((k) => k.status === "active" && !c.named && c.sectionType === "page" && k.landingUrl === c.landingUrl);
  if (host) return { kind: "existing", campaign: host, score: Math.max(o.link, scoreMatch(c, host)), linkOnly: true };
  if (!best || best.s < o.review) return { kind: "new", score: best?.s ?? 0 };
  const gap = (+now - Date.parse(best.k.lastSeenAt)) / 86400e3;
  if (best.k.status === "ended" && gap > o.recurringGapDays) return best.s >= o.link ? { kind: "recurring", campaign: best.k, score: best.s } : { kind: "new", score: best.s };
  return { kind: best.s >= o.link ? "existing" : "review", campaign: best.k, score: best.s };
}

/** Alleen een latere einddatum binnen dezelfde periode is een verlenging. */
export const isExtension = (prev: string | null, next: string | null) => !!prev && !!next && next > prev;

/** Status wanneer een campagne bij een geldige homepagecontrole niet is gezien. */
export function statusAfterMiss(k: { missed: number; end: string | null }, now: Date, o = { possibly: 2, ended: 4 }) {
  const missed = k.missed + 1, past = !!k.end && k.end < now.toISOString().slice(0, 10);
  return { missed, status: missed >= o.ended || (past && missed >= o.possibly) ? "ended" as const : missed >= o.possibly ? "possibly_ended" as const : "active" as const };
}
export function offerType(cs: Claim[], name: string): string {
  if (/black friday|sale|deals|voordeel|kerst|winter|zomer/i.test(name) && !cs.length) return "seasonal_promotion";
  return cs[0]?.kind ?? "seasonal_promotion";
}
export const campaignSlug = slugKey;

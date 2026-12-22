import { clean, slugKey } from "./text";

export type BenefitKind = "percentage_discount" | "fixed_discount" | "bundle_discount" | "second_product_discount" | "free_product" | "free_topper" | "free_headboard" | "free_installation" | "free_delivery" | "trade_in" | "financing" | "outlet" | "seasonal_promotion";
export type Qualifier = "up_to" | "from" | "exact" | "second_item";
export interface Claim { raw: string; kind: BenefitKind; percentage: number | null; amount: number | null; qualifier: Qualifier | null; scope: "all" | "selected" | "unknown"; source: "text" | "image_alt" }

/** €1.299,95 | € 400,- | 600.- | 1.000 euro */
export function parseDutchPrice(s: string): number | null {
  const m = clean(s).match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2})|,-|,--|\.-)?/);
  if (!m) return null;
  return Number(m[1]!.replace(/\./g, "")) + (m[2] ? Number(m[2]) / 100 : 0);
}

const PROMO = /korting|voordeel|sale|\boff\b|deal|goedkoper|bespaar|actie|aanbieding|afgeprijsd|uitverkoop/i;
/** Percentages die over materiaal of prestaties gaan, niet over prijs. */
const NOT_PROMO = /^\s*(%|procent)?\s*(biologisch|organic|katoen|cotton|polyester|dons|wol|linnen|bamboe|tencel|gerecycled|recyclebaar|recycled|circulair|natuur|tevreden|garantie|van (de|onze|alle) (klanten|mensen|nederlanders)|btw|rente|slaapgarantie|elasta|viscose|schapenwol|latex|kans|groene?)/i;
const PRICE = String.raw`(?:€|eur(?:o)?)\s*(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{2}|,-+)?|(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,-)?\s*euro`;

export function extractClaims(line: string, source: Claim["source"] = "text"): Claim[] {
  const raw = clean(line); if (!raw || raw.length > 600) return raw.length > 600 ? raw.split(/(?<=[.!?])\s+/).filter((s) => s.length <= 600).flatMap((s) => extractClaims(s, source)) : [];
  const out: Claim[] = [];
  const scope: Claim["scope"] = /geselecteerde|op heel veel|op héél veel|diverse|selectie|bepaalde/i.test(raw) ? "selected" : /\bop (alle|alles|het hele|de hele|onze hele)\b/i.test(raw) ? "all" : "unknown";
  const add = (c: Partial<Claim> & { kind: BenefitKind }) => out.push({ raw: raw.slice(0, 300), percentage: null, amount: null, qualifier: null, scope, source, ...c });

  for (const m of raw.matchAll(/(\d{1,3})(?:[.,]\d+)?\s*(%|procent\b)/gi)) {
    const pct = Number(m[1]), before = raw.slice(Math.max(0, m.index - 40), m.index), after = raw.slice(m.index + m[0].length, m.index + m[0].length + 45);
    if (pct < 3 || pct > 95 || NOT_PROMO.test(after) || /\b(0|0,0)\s*%\s*rente/i.test(m[0] + after)) continue;
    const minus = /[-–−]\s*$/.test(before);
    if (!minus && !PROMO.test(before) && !PROMO.test(after)) continue;
    const second = /(2e|tweede|2de)\s+(\w+\s+){0,3}(voor|met|aan|voor de|tegen|\w*)?\s*$/i.test(before) || /^\s*(korting)?\s*(op|bij)\s+(het|de|je)?\s*(tweede|2e|2de)/i.test(after);
    const bundle = /(set|bundel|combinatie|pakket)/i.test(before + after);
    add({ kind: second ? "second_product_discount" : bundle ? "bundle_discount" : "percentage_discount", percentage: pct,
      qualifier: second ? "second_item" : /\btot(\s+(wel|maar liefst))?\s*[-–−]?\s*$/i.test(before) ? "up_to" : /\bvanaf\s*[-–−]?\s*$/i.test(before) ? "from" : "exact" });
  }
  for (const m of raw.matchAll(new RegExp(PRICE, "gi"))) {
    const before = raw.slice(Math.max(0, m.index - 30), m.index), after = raw.slice(m.index + m[0].length, m.index + m[0].length + 30);
    if (!/^\s*(?:,-)?\s*(\w+\s+)?(korting|\w*voordeel|cashback|retour|inruil)/i.test(after) && !/(korting|voordeel|bespaar|cashback|inruil\w*)\s*(van|tot|tot wel|t\.w\.v\.)?\s*$/i.test(before)) continue;
    const amount = parseDutchPrice(m[0]); if (!amount) continue;
    add({ kind: /inruil/i.test(before + after) ? "trade_in" : /set|bundel|combinatie/i.test(before + after) ? "bundle_discount" : "fixed_discount", amount, qualifier: /\btot(\s+wel)?\s*$/i.test(before) ? "up_to" : /\bvanaf\s*$/i.test(before) ? "from" : "exact" });
  }
  if (/\b1\s*\+\s*1\b\s*(gratis|free)?|tweede (\w+ )?(gratis|halve prijs)|2e (\w+ )?(gratis|halve prijs)/i.test(raw)) add({ kind: "second_product_discount", percentage: /halve/i.test(raw) ? 50 : 100, qualifier: "second_item" });
  if (/\bgratis\b/i.test(raw)) {
    const g = raw.match(/\bgratis\s+((?:[\wéèëïöü-]+\s*){1,4})/i)?.[1] ?? raw.match(/((?:[\wéèëïöü-]+\s+){1,3})gratis\b/i)?.[1] ?? "";
    if (/topper|topmatras/i.test(g)) add({ kind: "free_topper" });
    else if (/hoofdbord/i.test(g)) add({ kind: "free_headboard" });
    else if (/montage|installatie/i.test(g)) add({ kind: "free_installation" });
    else if (/bezorg|verzend|levering|thuisbezorg|retour/i.test(g)) add({ kind: "free_delivery" });
    else if (/kussen|dekbed|matras|bed|boxspring|hoeslaken|molton|nachtkast|lamp|cadeau|product/i.test(g) && !/scan|advies|proefslapen|afspraak/i.test(g)) add({ kind: "free_product" });
  }
  if (/\b(oude|oud) (matras|bed|boxspring)\b.{0,40}\b(inruil|korting|retour)|inruil(actie|korting|premie|voordeel)/i.test(raw) && !out.some((c) => c.kind === "trade_in")) add({ kind: "trade_in" });
  if (/gespreid betalen|0\s*%\s*rente|renteloos|in termijnen betalen|achteraf betalen in/i.test(raw)) add({ kind: "financing" });
  if (/\boutlet\b/i.test(raw) && raw.length < 80) add({ kind: "outlet" });
  const seen = new Set<string>();
  return out.filter((c) => { const k = `${c.kind}|${c.percentage}|${c.amount}|${c.qualifier}`; return seen.has(k) ? false : (seen.add(k), true); });
}

/** Bezorging, financiering en outlet zijn vaste diensten. Alleen echte prijsacties tellen mee voor promotiedruk. */
export const isPromotion = (c: Claim) => !["free_delivery", "financing", "outlet"].includes(c.kind);
export const maxPercentage = (cs: Claim[]) => cs.filter((c) => c.percentage != null && c.kind !== "second_product_discount").reduce<number | null>((m, c) => Math.max(m ?? 0, c.percentage!), null);
export const maxAmount = (cs: Claim[]) => cs.filter((c) => c.amount != null).reduce<number | null>((m, c) => Math.max(m ?? 0, c.amount!), null);

const NAMES: RegExp[] = [
  /\b(winter|zomer|lente|voorjaars?|najaars?|herfst|paas|kerst|nieuwjaars|eindejaars|mid season|summer|spring|autumn|end of season)[\s-]?(sale|deals?|voordeel|korting(?:en|sdagen)?|acties?|uitverkoop|opruiming|weken|dagen)(\s+madness|\s+weken|\s+dagen)?\b/i,
  /\b(black friday|cyber monday|singles'? day|boxing (?:day|week)|super sale|mega sale|grote sale|warehouse sale|webshop sale)(\s+(?:sale|deals?|weken|week))?\b/i,
  /\b([A-Z][\wéèëï]{2,}(?:Deals|Dagen|Weken|Voordeel))\b/,
  /\b((?:slaap|bed(?:den)?|boxspring|matras(?:sen)?|droom|wissel|prijzen|btw)[\s-]?(?:deals|weken|dagen|festival|actie|sale|voordeelweken))\b/i,
  /\b(inruilactie|inruilweken|btw[\s-]actie|lancering(?:saanbieding)?|introductie(?:korting|aanbieding))\b/i,
];
export function campaignName(text: string): string | null {
  const t = clean(text);
  for (const re of NAMES) { const m = t.match(re); if (m) return clean(m[0]); }
  return null;
}
/** Sleutel van het concept, zonder jaartal, zodat dezelfde actie volgend jaar binnen hetzelfde concept valt. */
export const conceptKey = (name: string) => slugKey(name.replace(/\b20\d\d\b/g, "")).replace(/-?(madness|weken|dagen|week)$/, "").replace(/^(winter|zomer|lente|herfst|kerst)(sale|deals?|voordeel|korting)/, "$1-$2").replace(/^droom-deals?$/, "droomdeals") || slugKey(name);

const MONTHS: Record<string, number> = { jan: 1, feb: 2, maa: 3, mrt: 3, apr: 4, mei: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, nov: 11, dec: 12 };
const D = String.raw`(\d{1,2})\s*(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|jan|feb|mrt|apr|jun|jul|aug|sept?|okt|nov|dec)\.?(?:\s*(20\d\d))?`;
const N = String.raw`(\d{1,2})[-/](\d{1,2})[-/](20\d\d)`;
const iso = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};
/** Zoekt gecommuniceerde start- en einddatums. Zonder jaartal geldt de datum die het dichtst bij de waarneming ligt. */
export function extractPeriod(text: string, now: Date): { start: string | null; end: string | null } {
  const t = clean(text);
  const pick = (d: string, mon: string, y?: string) => {
    const m = MONTHS[mon.toLowerCase().slice(0, 3)]!; if (y) return iso(Number(y), m, Number(d));
    const cand = [-1, 0, 1].map((o) => iso(now.getUTCFullYear() + o, m, Number(d))).filter((x): x is string => !!x);
    return cand.sort((a, b) => Math.abs(Date.parse(a) - +now) - Math.abs(Date.parse(b) - +now))[0] ?? null;
  };
  let m = t.match(new RegExp(String.raw`(?:van(?:af)?\s+)?${D}\s*(?:t\/m|tot en met|tot|-|–)\s*${D}`, "i"));
  if (m) { const end = pick(m[4]!, m[5]!, m[6]); let start = pick(m[1]!, m[2]!, m[3] ?? m[6]); if (start && end && start > end) start = iso(Number(start.slice(0, 4)) - 1, Number(start.slice(5, 7)), Number(start.slice(8))); return { start, end }; }
  m = t.match(new RegExp(String.raw`(?:van(?:af)?\s+)?\b(\d{1,2})\s*(?:t\/m|tot en met|-|–)\s*${D}`, "i"));
  if (m) { const end = pick(m[2]!, m[3]!, m[4]); return { start: end ? end.slice(0, 8) + m[1]!.padStart(2, "0") : null, end }; }
  m = t.match(new RegExp(String.raw`(?:van(?:af)?\s+)?${N}\s*(?:t\/m|tot en met|tot|-|–)\s*${N}`, "i"));
  if (m) return { start: iso(+m[3]!, +m[2]!, +m[1]!), end: iso(+m[6]!, +m[5]!, +m[4]!) };
  m = t.match(new RegExp(String.raw`(?:t\/m|tot en met|geldig tot|loopt tot|eindigt op|uiterlijk|tot)\s+(?:(?:maan|dins|woens|donder|vrij|zater|zon)dag\s+)?${D}`, "i"));
  if (m) return { start: null, end: pick(m[1]!, m[2]!, m[3]) };
  m = t.match(new RegExp(String.raw`(?:t\/m|tot en met|geldig tot|loopt tot|uiterlijk|tot)\s+${N}`, "i"));
  if (m) return { start: null, end: iso(+m[3]!, +m[2]!, +m[1]!) };
  m = t.match(new RegExp(String.raw`(?:vanaf|start op|geldig vanaf)\s+${D}`, "i"));
  return { start: m ? pick(m[1]!, m[2]!, m[3]) : null, end: null };
}

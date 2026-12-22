import { clean } from "./text";

export const PAGE_TYPES = {
  COMMERCIAL: ["campaign", "promotion", "sale", "outlet", "seasonal_campaign", "new_collection"],
  PRODUCT: ["product_detail", "product_category", "product_comparison", "collection"],
  CONTENT: ["blog", "inspiration", "buying_guide", "sleep_advice", "faq", "informational"],
  CONVERSION: ["configurator", "product_selector", "appointment", "store_locator", "contact", "quote_request"],
  LOCAL: ["store_page", "local_landing"],
  SERVICE: ["delivery", "installation", "returns", "warranty", "trial_period", "financing"],
  BRAND: ["about", "sustainability", "brand_story", "innovation"],
  OTHER: ["homepage", "legal", "technical", "unknown"],
} as const;
export type PageGroup = keyof typeof PAGE_TYPES;
export const groupOf = (type: string): PageGroup => (Object.entries(PAGE_TYPES).find(([, v]) => (v as readonly string[]).includes(type))?.[0] as PageGroup) ?? "OTHER";

export const CATEGORIES: [string, RegExp][] = [
  ["Elektrische bedden", /elektrisch\w* (verstelbare? )?(bed|boxspring)|elektrisch-?(verstelbaar)?/i], ["Boxsprings", /boxspring/i], ["Toppers", /\btoppers?\b|topmatras/i], ["Matrassen", /matras/i],
  ["Bedbodems", /bedbodem|lattenbodem|spiraalbodem/i], ["Kinderbedden", /kinderbed|babybed|kinderkamer|babykamer|juniorbed|peuterbed/i],
  ["Beddengoed", /dekbed|kussen|hoeslaken|molton|beddengoed|bedtextiel|lakens?\b|overtrek|sloop\b|plaid|sprei/i], ["Bedden", /\bbed(den|frames?)?\b|ledikant/i], ["Slaapkamermeubelen", /nachtkast|kledingkast|slaapkamermeubel|\bkast(en)?\b/i],
];
export const TOPICS: [string, RegExp][] = [
  ...CATEGORIES.filter(([n]) => n !== "Bedbodems" && n !== "Slaapkamermeubelen"),
  ["Slaapcomfort", /slaapcomfort|ligcomfort|comfortabel slapen/i], ["Slaapgezondheid", /slaapprobleem|slapeloos|slaaptekort|melatonine|beter slapen|nachtrust|snurk|slaapritme|gezond slapen/i],
  ["Rugklachten", /rugklacht|rugpijn|nekklacht|hernia|nekpijn/i], ["Duurzaamheid", /duurza|circulair|recycl|gerecycled|co2|milieu/i], ["Luxe", /\bluxe\b|luxueu|exclusie/i], ["Innovatie", /innovati|nieuwste techn/i],
  ["Persoonlijk advies", /persoonlijk advies|slaapadvies|slaapexpert|sleep scan|lichaamsscan|adviseur|beter slapen id/i], ["Prijsvoordeel", /korting|sale\b|voordeel|aanbieding|scherpste/i], ["Financiering", /gespreid betalen|financier/i], ["Slaaptechnologie", /slaaptracker|smart ?bed|app-?gestuurd|sensor|slaapscan|sleep scan/i],
];
const firstMatch = (s: string, list: [string, RegExp][]) => list.find(([, re]) => re.test(s))?.[0] ?? null;

export interface ClassifyInput { url: string; title?: string | null; h1?: string | null; text?: string; schemaTypes?: string[]; isHomepage?: boolean; breadcrumbs?: string[]; claims?: number }
export interface Classification { type: string; group: PageGroup; confidence: number; category: string | null; topics: string[]; intent: "none" | "low" | "medium" | "high" }

const URL_RULES: [RegExp, string, number][] = [
  [/\/(privacy|cookie|voorwaarden|algemene-voorwaarden|disclaimer|legal|colofon)/i, "legal", 0.9], [/actievoorwaarden/i, "promotion", 0.85],
  [/\/(moederdag|vaderdag|valentijn\w*|sinterklaas|kerst\w*|pasen|black-?friday|cyber-?monday|winterspelen)\b/i, "seasonal_campaign", 0.85],
  [/outlet/i, "outlet", 0.8], [/(^|[\/-])(sale|webshop-sale|uitverkoop|opruiming)([\/-]|$)/i, "sale", 0.85],
  [/\/(acties?|promoties?|winacties?|campagne)(\/|$)|deals?(\/|$)/i, "promotion", 0.8], [/\/aanbiedingen?(\/|$)/i, "promotion", 0.85],
  [/configurator|samenstellen|stel-je/i, "configurator", 0.85], [/keuzehulp|matraskeuze|slaap-id|slapen-id|sleep-scan|slaaptest|quiz/i, "product_selector", 0.8], [/afspraak/i, "appointment", 0.9],
  [/\/(winkels|stores?|showrooms?|vestigingen|winkel)\/[^/]+/i, "store_page", 0.9], [/\/(winkels|stores?|showrooms?|vestigingen)\/?$/i, "store_locator", 0.95],
  [/veelgestelde-vragen|\/faq/i, "faq", 0.9], [/bezorg|levering|verzend/i, "delivery", 0.8], [/montage|installatie/i, "installation", 0.75], [/retour|ruilen/i, "returns", 0.85], [/garantie|warranty/i, "warranty", 0.85],
  [/proefslapen|proefperiode/i, "trial_period", 0.85], [/betalen|betaling|gespreid|financier/i, "financing", 0.6], [/\/contact/i, "contact", 0.9],
  [/duurza|sustainab|circulair|niaga/i, "sustainability", 0.8], [/\/(over-ons|over-\w+|about|werken-bij|pers|vacatures)(\/|$|-)/i, "about", 0.75], [/\/(fabriek|verhalen|designers?)/i, "brand_story", 0.7], [/innovati/i, "innovation", 0.7],
  [/koopgids|kooptips|welke?-(matras|boxspring|topper|kussen|dekbed)|koopadvies|hoe-kies/i, "buying_guide", 0.8], [/vergelijk/i, "product_comparison", 0.7], [/\/inspiratie|lookbook|\/stijlen/i, "inspiration", 0.85],
  [/\/(advies|slaapadvies|slaaptips|beter-slapen)(\/|$)/i, "sleep_advice", 0.75], [/\/(blog|nieuws|artikel(en)?|magazine)(\/|$)/i, "blog", 0.8], [/nieuwe-collectie|new-collection/i, "new_collection", 0.8], [/\/collecties?\//i, "collection", 0.7],
  [/\/klantenservice|\/service/i, "faq", 0.55],
];

export function classifyPage(p: ClassifyInput): Classification {
  const path = decodeURIComponent(new URL(p.url).pathname.replace(/%(?![0-9a-f]{2})/gi, "%25")), head = clean(`${p.title ?? ""} ${p.h1 ?? ""}`), short = `${path.replace(/[-/]/g, " ")} ${head}`;
  const schema = p.schemaTypes ?? [];
  let type = "unknown", confidence = 0.2;
  const set = (t: string, c: number) => { if (c > confidence) { type = t; confidence = c; } };
  if (p.isHomepage) set("homepage", 1);
  for (const [re, t, c] of URL_RULES) if (re.test(path)) set(t, c);
  if (schema.includes("Product") && !schema.includes("ItemList")) set("product_detail", 0.93);
  if (schema.some((s) => /^(Article|BlogPosting|NewsArticle)$/.test(s))) set("blog", 0.78);
  if (schema.some((s) => /Store$|^LocalBusiness$/.test(s)) && /winkel|store/i.test(path)) set("store_page", 0.92);
  if (schema.includes("FAQPage") && confidence < 0.5) set("faq", 0.55);
  const segs = path.split("/").filter((s) => s && !/^(nl|be|en|nl-nl|nl-be)$/i.test(s)), cat = firstMatch(short, CATEGORIES);
  if (confidence < 0.6 && cat && segs.length) {
    if (segs.length === 1) set("product_category", 0.75);
    else if (/\d|-(met|voor|in|zonder)-/.test(segs.at(-1)!) || segs.at(-1)!.split("-").length > 3) set("product_detail", 0.55);
    else set("product_category", 0.55);
  }
  if (/campagne|actie|sale/i.test(head) && (p.claims ?? 0) > 0) set("promotion", 0.65);
  const group = groupOf(type), body = `${short} ${(p.text ?? "").slice(0, 1500)}`;
  const topics = TOPICS.filter(([n, re]) => re.test(short) || (!CATEGORIES.some(([c]) => c === n) && !["PRODUCT", "OTHER"].includes(group) && re.test(body))).map(([n]) => n).slice(0, 6);
  const intent = group === "COMMERCIAL" ? "high" : group === "PRODUCT" || group === "CONVERSION" ? "medium" : ["buying_guide", "inspiration", "homepage"].includes(type) ? "low" : "none";
  return { type, group, confidence, category: cat, topics, intent };
}

export function pagePriority(c: Pick<Classification, "type" | "group">, opts: { isHomepage?: boolean; linkedFromHome?: boolean } = {}): 1 | 2 | 3 | 4 {
  if (opts.isHomepage) return 1;
  if (c.group === "COMMERCIAL") return opts.linkedFromHome ? 1 : 2;
  if (c.type === "product_category" && opts.linkedFromHome) return 2;
  if (c.group === "CONTENT" || c.group === "CONVERSION") return 3;
  return 4;
}
export const productCategory = (s: string) => firstMatch(s, CATEGORIES);

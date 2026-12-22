import { z } from "zod";
import { PAGE_TYPES, TOPICS } from "../core/classify";

const uuid = z.uuid(), text = (max: number, min = 1) => z.string().trim().min(min).max(max), level = z.enum(["low", "medium", "high"]);
const types = Object.values(PAGE_TYPES).flat() as string[], topics = TOPICS.map(([t]) => t);
const date = z.iso.date();

/** Onderwerpen waarover openbare websites geen uitsluitsel geven. Zulke uitspraken worden geweigerd, ook als ze goed klinken. */
const FORBIDDEN: [RegExp, string][] = [
  [/\b(marketing|advertentie|media)-?(budget|uitgaven|bestedingen)\b/i, "marketingbudget of advertentie-uitgaven"], [/\b(websiteverkeer|bezoekersaantal\w*|traffic)\b/i, "websiteverkeer"], [/\bmarktaandeel\b/i, "marktaandeel"],
  [/\b(omzet|winst|verkoopcijfers)(groei|stijging|daling)?\b/i, "omzet"], [/\bconversie(ratio|percentage|stijging|daling)\b/i, "conversiecijfers"], [/\b(leidt tot|zorgt voor|resulteert in) (meer|hogere|minder|lagere) (verkoop|verkopen|omzet|bezoek|conversie)/i, "causale effecten"],
];
const claimFree = (s: string, ctx: z.RefinementCtx, path: (string | number)[]) => { for (const [re, what] of FORBIDDEN) if (re.test(s)) ctx.addIssue({ code: "custom", path, message: `Bevat een uitspraak over ${what}. Dat is niet af te leiden uit openbare websites.` }); };

export const Classification = z.strictObject({ queue_id: uuid, page_id: uuid, page_group: z.enum(Object.keys(PAGE_TYPES) as [string, ...string[]]), page_type: z.enum(types as [string, ...string[]]), topics: z.array(z.enum(topics as [string, ...string[]])).max(6), product_category: text(60).nullable(), commercial_intent: z.enum(["none", "low", "medium", "high"]), primary_message: text(300).nullable(), secondary_message: text(300).nullable(), confidence: level })
  .refine((x) => (PAGE_TYPES as Record<string, readonly string[]>)[x.page_group]!.includes(x.page_type), { message: "page_type hoort niet bij page_group", path: ["page_type"] });

export const Assessment = z.strictObject({ queue_id: uuid, change_group_id: uuid, relevance: level, summary: text(300), interpretation: text(1200), campaign_id: uuid.nullable() }).superRefine((x, c) => claimFree(x.interpretation, c, ["interpretation"]));

const Benefit = z.strictObject({ kind: z.enum(["percentage_discount", "fixed_discount", "bundle_discount", "second_product_discount", "free_product", "free_topper", "free_headboard", "free_installation", "free_delivery", "trade_in", "financing", "outlet", "seasonal_promotion"]), raw_claim: text(300), percentage: z.number().min(0).max(100).nullable(), amount: z.number().min(0).nullable(), qualifier: z.enum(["up_to", "from", "exact", "second_item"]).nullable(), scope: z.enum(["all", "selected", "unknown"]) });
export const Campaign = z.strictObject({
  queue_id: uuid, action: z.enum(["update", "merge", "reject", "review"]), campaign_id: uuid, merge_into: uuid.optional(), concept_key: z.string().regex(/^[a-z0-9-]{2,60}$/).optional(), concept_name: text(80).optional(), page_ids: z.array(uuid).max(40).default([]), benefits: z.array(Benefit).max(20).default([]), evidence: text(600),
  fields: z.strictObject({ name: text(120), campaign_type: z.enum(["seasonal_promotion", "product_promotion", "brand_campaign", "new_collection", "service_campaign", "outlet"]), status: z.enum(["active", "possibly_ended", "ended"]), primary_category: text(60).nullable(), categories: z.array(text(60)).max(8), primary_message: text(300).nullable(), secondary_message: text(300).nullable(), selling_points: z.array(text(200)).max(8), audience: text(200).nullable(), offer_type: text(60).nullable(), original_claim: text(300).nullable(), max_discount_percentage: z.number().min(0).max(100).nullable(), min_discount_percentage: z.number().min(0).max(100).nullable(), discount_amount: z.number().min(0).nullable(), min_spend: z.number().min(0).nullable(), conditions: text(2000).nullable(), exclusions: text(1000).nullable(), urgency: text(200).nullable(), communicated_start: date.nullable(), communicated_end: date.nullable(), confidence: level, ai_summary: text(1500) }).partial().default({}),
}).superRefine((x, c) => {
  if (x.action === "merge" && (!x.merge_into || x.merge_into === x.campaign_id)) c.addIssue({ code: "custom", path: ["merge_into"], message: "Kies een andere campagne om mee samen te voegen" });
  if (x.fields.max_discount_percentage != null && !x.fields.original_claim && !x.benefits.some((b) => b.percentage === x.fields.max_discount_percentage)) c.addIssue({ code: "custom", path: ["fields", "max_discount_percentage"], message: "Geef de letterlijke claim waarin dit percentage staat" });
  if (x.fields.ai_summary) claimFree(x.fields.ai_summary, c, ["fields", "ai_summary"]);
});

export const Insight = z.strictObject({ dedupe_key: z.string().regex(/^[a-z0-9:_-]{6,120}$/), title: text(140), summary: text(700), category: z.enum(["campagnes", "kortingen", "homepage", "content", "positionering", "productfocus", "conversie", "navigatie", "datakwaliteit"]), competitor_ids: z.array(uuid).min(1), priority: z.enum(["low", "medium", "high", "critical"]), facts: z.array(text(500)).min(1).max(8), interpretation: text(1200, 0), hypotheses: z.array(text(400)).max(5), relevance_for_swiss_sense: text(800, 0), recommended_research: z.array(text(400)).max(5), evidence: z.array(z.strictObject({ type: z.enum(["change_group", "campaign", "page", "snapshot"]), id: uuid })).min(1).max(20), confidence: level, limitations: z.array(text(400)).max(5), observed_on: date.optional() })
  .superRefine((x, c) => { claimFree(x.summary, c, ["summary"]); claimFree(x.interpretation, c, ["interpretation"]); x.facts.forEach((f, i) => claimFree(f, c, ["facts", i])); x.hypotheses.forEach((f, i) => claimFree(f, c, ["hypotheses", i])); });

export const Report = z.strictObject({ kind: z.enum(["daily", "weekly", "monthly"]), period_start: date, period_end: date, title: text(160), summary: text(1500), coverage_note: text(800), sections: z.array(z.strictObject({ heading: text(120), body: text(4000), kind: z.enum(["feiten", "interpretatie", "hypothese", "aanbeveling", "vergelijking"]) })).min(1).max(12), insights: z.array(Insight).max(12), analysis_run_id: uuid.optional() })
  .refine((x) => x.period_start <= x.period_end, { message: "Begin ligt na einde", path: ["period_end"] }).superRefine((x, c) => { claimFree(x.summary, c, ["summary"]); x.sections.forEach((s, i) => claimFree(s.body, c, ["sections", i, "body"])); });

export const SCHEMAS = { classifications: z.array(Classification).min(1).max(50), assessments: z.array(Assessment).min(1).max(50), campaigns: z.array(Campaign).min(1).max(30), report: Report } as const;
export type SaveType = keyof typeof SCHEMAS;

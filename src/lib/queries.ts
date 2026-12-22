import "server-only";
import { dayStart, shiftDay } from "./format";
import { like, one, type Filters, type SP } from "./filters";
import { getDb } from "./supabase-server";

/** Query's zitten in een omhulsel { q }, omdat ze anders bij await direct worden uitgevoerd. */
const pick = (v: string | undefined, ok: string[], fallback: string) => (v && ok.includes(v) ? v : fallback);
export const PAGE_SIZE = 50;
export const pageNr = (sp: SP) => Math.max(1, Math.min(2000, Number(one(sp.pagina)) || 1));

export const ACTIVITY_SORT = ["occurred_at", "competitor_name", "main_event", "page_type", "relevance"];
export async function activityQuery(sp: SP, f: Filters, count = true) {
  const db = await getDb(), sort = pick(one(sp.sorteer), ACTIVITY_SORT, "occurred_at"); let q = db.from("wi_vw_activity_feed").select("*", count ? { count: "exact" } : {}).in("competitor_id", f.ids).gte("occurred_at", dayStart(f.from)).lt("occurred_at", dayStart(shiftDay(f.to, 1)));
  if (one(sp.alle) !== "1") q = q.neq("relevance", "low").eq("is_variant", false).or("user_mark.is.null,user_mark.not.in.(not_relevant,false_detection)");
  if (one(sp.type)) q = q.contains("event_types", [one(sp.type)!]); if (one(sp.pt)) q = q.eq("page_type", one(sp.pt)!); if (one(sp.cat)) q = q.eq("product_category", one(sp.cat)!); if (one(sp.onderwerp)) q = q.eq("topic", one(sp.onderwerp)!);
  if (one(sp.rel)) q = q.eq("relevance", one(sp.rel)!); if (/^[0-9a-f-]{36}$/.test(one(sp.campagne) ?? "")) q = q.eq("campaign_id", one(sp.campagne)!); if (one(sp.analyse) === "ja") q = q.eq("analysis_status", "completed"); if (one(sp.analyse) === "nee") q = q.neq("analysis_status", "completed"); if (one(sp.q)) q = q.ilike("search_text", like(one(sp.q)!));
  return { q: q.order(sort, { ascending: one(sp.richting) === "op" }).order("id") };
}
export const PAGES_SORT = ["url", "title", "competitor_name", "page_type", "product_category", "first_seen_at", "last_checked_at", "last_changed_at", "status", "snapshot_count"];
export async function pagesQuery(sp: SP, f: Filters, count = true) {
  const db = await getDb(), sort = pick(one(sp.sorteer), PAGES_SORT, "last_checked_at"); let q = db.from("wi_vw_pages").select("*", count ? { count: "exact" } : {}).in("competitor_id", f.ids);
  if (one(sp.groep)) q = q.eq("page_group", one(sp.groep)!); if (one(sp.pt)) q = q.eq("page_type", one(sp.pt)!); if (one(sp.cat)) q = q.eq("product_category", one(sp.cat)!); if (one(sp.onderwerp)) q = q.contains("topics", [one(sp.onderwerp)!]); if (one(sp.status)) q = q.eq("status", one(sp.status)!);
  if (one(sp.nieuw) === "1") q = q.eq("in_baseline", false).gte("first_seen_at", dayStart(f.from)).lt("first_seen_at", dayStart(shiftDay(f.to, 1))); if (one(sp.q)) { const l = like(one(sp.q)!); q = q.or(`url.ilike."${l}",title.ilike."${l}"`); }
  return { q: q.order(sort, { ascending: one(sp.richting) === "op", nullsFirst: false }).order("id") };
}
export async function campaignQuery(sp: SP, f: Filters) {
  const db = await getDb(); let q = db.from("wi_vw_campaign_calendar").select("*").in("competitor_id", f.ids).lt("first_seen_at", dayStart(shiftDay(f.to, 1))).gte("last_seen_at", dayStart(f.from));
  if (one(sp.status)) q = q.eq("status", one(sp.status)!); if (one(sp.q)) q = q.ilike("name", like(one(sp.q)!));
  const sort = pick(one(sp.sorteer), ["name", "competitor_name", "status", "max_discount_percentage", "first_seen_at", "last_seen_at", "observed_days", "page_count", "extension_count"], "last_seen_at"); return { q: q.order(sort, { ascending: one(sp.richting) === "op", nullsFirst: false }).order("id").limit(1000) };
}
export async function dailyQuery(f: Filters, from = f.from, to = f.to) { const db = await getDb(); return { q: db.from("wi_vw_competitor_daily").select("*").in("competitor_id", f.ids).gte("observation_date", from).lte("observation_date", to).order("observation_date").order("competitor_id") }; }
/** Links voor kolomsortering. Nogmaals klikken keert de richting om. */
export function sortState(sp: SP, keys: string[], fallback: string, link: (o: Record<string, string | null>) => string) { const key = pick(one(sp.sorteer), keys, fallback), desc = one(sp.richting) !== "op"; return { sort: { key, desc }, sortLinks: Object.fromEntries(keys.map((k) => [k, link({ sorteer: k, richting: k === key && desc ? "op" : null, pagina: null })])) }; }

import { daysBetween, isoDay, shiftDay } from "./format";
import { read, getDb } from "./supabase-server";
export type SP = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
const DAY = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export interface Comp { id: string; slug: string; name: string; is_own: boolean; active: boolean; logo_url: string | null; color: string; source_status: string; last_success_at: string | null; website: string }
/** Kleur hoort bij de concurrent en verandert niet door filters. Nieuwe concurrenten sluiten achteraan. */
export async function competitors(): Promise<Comp[]> { const db = await getDb(), r = await read(db.from("wi_competitors").select("id,slug,name,is_own,active,logo_url,source_status,last_success_at,website,created_at").order("created_at").order("slug")); return r.map((c, i) => ({ ...c, color: COLORS[i] ?? "#85857e" })); }
export async function getFilters(sp: SP) {
  const all = await competitors(), slugs = one(sp.c)?.split(",").filter(Boolean) ?? [], picked = all.filter((c) => slugs.includes(c.slug)), list = picked.length ? picked : all.filter((c) => c.active), today = isoDay(new Date());
  let to = DAY.test(one(sp.tot) ?? "") ? one(sp.tot)! : today, from = DAY.test(one(sp.van) ?? "") ? one(sp.van)! : shiftDay(to, -(Math.min(Math.max(Number(one(sp.p)) || 28, 1), 730) - 1)); if (to > today) to = today; if (from > to) from = to;
  const days = daysBetween(from, to) + 1; return { all, list, ids: list.map((c) => c.id), filtered: picked.length > 0, from, to, days, prevFrom: shiftDay(from, -days), prevTo: shiftDay(from, -1), today };
}
export type Filters = Awaited<ReturnType<typeof getFilters>>;
/** Bouwt een link die de filters van de gebruiker behoudt. */
export function href(path: string, sp: SP, over: Record<string, string | number | null | undefined> = {}, keep: string[] = ["c", "p", "van", "tot"]) {
  const q = new URLSearchParams(); for (const k of keep) { const v = one(sp[k]); if (v) q.set(k, v); }
  for (const [k, v] of Object.entries(over)) v == null || v === "" ? q.delete(k) : q.set(k, String(v)); const s = q.toString(); return s ? `${path}?${s}` : path;
}
/** Zoekterm veilig maken voor een ilike-filter. */
export const like = (s: string) => `%${s.replace(/[%_\\,()"]/g, " ").trim().slice(0, 80)}%`;

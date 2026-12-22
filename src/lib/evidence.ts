import "server-only";
import { getDb, read } from "./supabase-server";
import { dateTime } from "./format";
export interface Source { insight: string; label: string; href: string; detail: string }
/** Zet bewijsverwijzingen van inzichten om naar leesbare bronnen met een link. */
export async function sources(ids: string[]): Promise<Source[]> {
  if (!ids.length) return []; const db = await getDb(), ev = await read(db.from("wi_insight_evidence").select("*").in("insight_id", ids)), by = (t: string) => [...new Set(ev.filter((e) => e.evidence_type === t).map((e) => e.evidence_id as string))], none = Promise.resolve([] as any[]);
  const [g, k, p, s] = await Promise.all([by("change_group").length ? read(db.from("wi_change_groups").select("id,summary,occurred_at").in("id", by("change_group"))) : none, by("campaign").length ? read(db.from("wi_campaigns").select("id,name,last_seen_at").in("id", by("campaign"))) : none, by("page").length ? read(db.from("wi_pages").select("id,title,normalized_url,last_checked_at").in("id", by("page"))) : none, by("snapshot").length ? read(db.from("wi_page_snapshots").select("id,page_id,title,captured_at").in("id", by("snapshot"))) : none]);
  return ev.flatMap((e) => { const x = { change_group: g, campaign: k, page: p, snapshot: s }[e.evidence_type as "page"]?.find((y) => y.id === e.evidence_id); if (!x) return []; const base = { insight: e.insight_id };
    return [e.evidence_type === "change_group" ? { ...base, label: x.summary, href: `/activiteiten?p=365&alle=1&id=${x.id}`, detail: `Wijziging, ${dateTime(x.occurred_at)}` } : e.evidence_type === "campaign" ? { ...base, label: x.name, href: `/campagnes/${x.id}`, detail: `Campagne, laatst gezien ${dateTime(x.last_seen_at)}` } : e.evidence_type === "page" ? { ...base, label: x.title ?? x.normalized_url, href: `/websites/paginas/${x.id}`, detail: `Pagina, gecontroleerd ${dateTime(x.last_checked_at)}` } : { ...base, label: x.title ?? "Paginaversie", href: `/websites/paginas/${x.page_id}?versie=${x.id}`, detail: `Paginaversie van ${dateTime(x.captured_at)}` }]; });
}

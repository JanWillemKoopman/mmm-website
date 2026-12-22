import Link from "next/link";
import { X } from "lucide-react";
import { Compare } from "./compare";
import { Diff } from "./diff";
import { Ext, Facts, Level, Status } from "./ui";
import { markChange } from "@/lib/actions/data";
import { date, dateTime } from "@/lib/format";
import { MARKS, analysisStatus, event, relevance } from "@/lib/labels";
import { getDb, read } from "@/lib/supabase-server";
/** Detailpaneel van een wijziging, met oude en nieuwe tekst, beeld en bewijs. */
export async function ChangeDetail({ id, close, admin }: { id: string; close: string; admin: boolean }) {
  const db = await getDb(), [g] = await read(db.from("wi_vw_activity_feed").select("*").eq("id", id).limit(1)); if (!g) return <aside className="panel p-5"><p>Deze wijziging bestaat niet meer.</p><Link className="link" href={close}>Sluiten</Link></aside>;
  const [changes, vis] = await Promise.all([read(db.from("wi_changes").select("*").eq("group_id", id)), g.before_screenshot_id && g.after_screenshot_id && g.before_screenshot_id !== g.after_screenshot_id ? read(db.from("wi_visual_comparisons").select("regions,score").eq("before_id", g.before_screenshot_id).eq("after_id", g.after_screenshot_id).limit(1)) : Promise.resolve([])]);
  return <aside aria-label="Details van de wijziging" className="panel sticky top-[70px] max-h-[calc(100dvh-86px)] overflow-y-auto max-xl:fixed max-xl:inset-0 max-xl:top-0 max-xl:z-40 max-xl:max-h-none max-xl:rounded-none">
    <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface px-5 py-3.5"><div><p className="text-[12.5px] text-muted">{event(g.main_event)} bij {g.competitor_name}</p><h2 className="mt-0.5 text-[15px] font-semibold leading-snug">{g.summary}</h2></div><Link href={close} scroll={false} className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-hover" aria-label="Details sluiten"><X size={16} /></Link></header>
    <div className="grid gap-5 p-5">
      {g.is_variant && <p className="rounded-md bg-warn-soft px-3 py-2 text-warn">Mogelijke variant. Deze versie is eerder gezien, bijvoorbeeld door een A/B-test.</p>}
      <Facts items={[["Waargenomen", dateTime(g.occurred_at)], ["Pagina", g.url && <Ext url={g.url} />], ["Pagina voor het eerst gezien", g.page_first_seen_at && date(g.page_first_seen_at)], ["Relevantie", <Level key="r" value={g.relevance} label={relevance(g.relevance)} />], ["Betrouwbaarheid", relevance(g.confidence)], ["Analyse", <Status key="a" value={g.analysis_status} label={analysisStatus(g.analysis_status)} />], ["Campagne", g.campaign_id && <Link key="c" className="link" href={`/campagnes/${g.campaign_id}`}>{g.campaign_name}</Link>]]} />
      <section><h3 className="mb-1.5 font-semibold">Interpretatie door Claude</h3>{g.ai_interpretation ? <p className="whitespace-pre-line">{g.ai_interpretation}</p> : <p className="text-muted">{g.analysis_status === "pending" ? "Deze wijziging wacht nog op analyse." : "Voor deze wijziging is geen analyse uitgevoerd."}</p>}</section>
      {g.before_screenshot_id && g.after_screenshot_id && g.before_screenshot_id !== g.after_screenshot_id && <section><h3 className="mb-1.5 font-semibold">Beeld</h3><Compare before={`/api/shot/${g.before_screenshot_id}`} after={`/api/shot/${g.after_screenshot_id}`} beforeLabel="vorige versie" afterLabel={dateTime(g.occurred_at)} regions={vis[0]?.regions} height={360} /></section>}
      <section><h3 className="mb-1 font-semibold">Wat er precies veranderde</h3><ul>{changes.map((c) => <li key={c.id} className="border-b border-line py-3 last:border-0"><p className="font-medium">{event(c.event_type)}</p>{(c.previous_value || c.new_value) ? <div className="mt-1.5"><Diff before={c.previous_value} after={c.new_value} />{c.previous_value && c.new_value && <details className="mt-1.5 text-[12.5px]"><summary className="cursor-pointer text-muted">Oude en nieuwe situatie los bekijken</summary><div className="mt-1.5 grid gap-3 sm:grid-cols-2"><div><p className="text-muted">Oud</p><p className="whitespace-pre-wrap break-words">{c.previous_value}</p></div><div><p className="text-muted">Nieuw</p><p className="whitespace-pre-wrap break-words">{c.new_value}</p></div></div></details>}</div> : <p className="text-muted">{c.summary}</p>}</li>)}</ul></section>
      {g.page_id && <p><Link className="link" href={`/websites/paginas/${g.page_id}`}>Alle versies van deze pagina</Link></p>}
      {admin && <section><h3 className="mb-1.5 font-semibold">Markeren als</h3><form action={markChange} className="flex flex-wrap gap-1.5"><input type="hidden" name="id" value={g.id} />{Object.entries(MARKS).map(([k, l]) => <button key={k} name="mark" value={g.user_mark === k ? "none" : k} aria-pressed={g.user_mark === k} className={`btn ${g.user_mark === k ? "btn-primary" : ""}`}>{l}</button>)}</form></section>}
      {!admin && g.user_mark && <p className="text-muted">Gemarkeerd als {MARKS[g.user_mark]?.toLowerCase()}.</p>}
    </div></aside>;
}

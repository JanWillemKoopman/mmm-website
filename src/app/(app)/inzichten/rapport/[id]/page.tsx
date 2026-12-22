import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { InsightDetail } from "@/components/insight";
import { PrintButton } from "@/components/print-button";
import { sources } from "@/lib/evidence";
import { competitors } from "@/lib/filters";
import { date, dateTime } from "@/lib/format";
import { getDb, read } from "@/lib/supabase-server";
export const metadata = { title: "Rapport" };
const BACK: Record<string, [string, string]> = { daily: ["dagelijks", "Dagelijkse update"], weekly: ["weekrapportages", "Weekrapportage"], monthly: ["strategisch", "Strategische analyse"] }, KIND: Record<string, string> = { feiten: "Feitelijke waarneming", interpretatie: "Interpretatie", hypothese: "Hypothese, niet bevestigd", aanbeveling: "Aanbeveling", vergelijking: "Vergelijking" };
export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound(); const db = await getDb(), [r] = await read(db.from("wi_reports").select("*").eq("id", id)); if (!r) notFound(); const ins = await read(db.from("wi_insights").select("*").eq("report_id", id).order("created_at")), src = await sources(ins.map((i) => i.id)), all = await competitors(), order = ["critical", "high", "medium", "low"]; ins.sort((a, b) => order.indexOf(a.priority) - order.indexOf(b.priority)); const [slug, label] = BACK[r.kind]!;
  return <div className="mx-auto max-w-[860px]"><div className="no-print mb-4 flex items-center justify-between"><Link href={`/inzichten/${slug}`} className="inline-flex items-center gap-1 text-muted hover:text-ink"><ChevronLeft size={15} aria-hidden />Terug naar de lijst</Link><PrintButton /></div>
    <article className="panel px-6 py-8 sm:px-12 sm:py-11 print:border-0 print:p-0"><header className="border-b border-line pb-6"><p className="text-muted">{label}, {r.period_start === r.period_end ? date(r.period_end) : `${date(r.period_start)} tot en met ${date(r.period_end)}`}</p><h2 className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">{r.title}</h2><p className="mt-4 max-w-[68ch] text-[15.5px] leading-relaxed">{r.summary}</p></header>
      {r.sections.map((s: any, i: number) => <section key={i} className="mt-7"><p className="text-[12.5px] text-muted">{KIND[s.kind]}</p><h3 className="mb-2 text-[17px] font-semibold">{s.heading}</h3>{String(s.body).split(/\n+/).map((x: string, n: number) => <p key={n} className="mb-2 max-w-[72ch] leading-relaxed">{x}</p>)}</section>)}
      {ins.length > 0 && <div className="mt-9 grid gap-8 border-t border-line pt-7"><h3 className="text-[19px] font-semibold">Inzichten met onderbouwing</h3>{ins.map((i) => <InsightDetail key={i.id} i={i} sources={src.filter((s) => s.insight === i.id)} names={i.competitor_ids.map((x: string) => all.find((c) => c.id === x)?.name).filter(Boolean).join(", ")} />)}</div>}
      <footer className="mt-9 border-t border-line pt-4 text-[12.5px] text-muted">{r.coverage_note && <p>{r.coverage_note}</p>}<p>Opgesteld door Claude Code op {dateTime(r.created_at)}, uitsluitend op basis van openbare websites.</p></footer></article></div>;
}

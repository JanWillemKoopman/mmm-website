import { wordDiff } from "@/core/text";
/** Verschil tussen oude en nieuwe tekst. Toegevoegd is onderstreept, verwijderd is doorgestreept, dus ook zonder kleur leesbaar. */
export function Diff({ before, after }: { before: string | null; after: string | null }) {
  if (!before && !after) return null; const parts = wordDiff((before ?? "").slice(0, 6000), (after ?? "").slice(0, 6000));
  return <p className="whitespace-pre-wrap break-words leading-relaxed">{parts.map((p, i) => p.type === "same" ? <span key={i}>{p.text}</span> : p.type === "add" ? <ins key={i} className="rounded-[2px] bg-good-soft text-good decoration-1 underline-offset-2">{p.text}</ins> : <del key={i} className="rounded-[2px] bg-bad-soft text-bad">{p.text}</del>)}</p>;
}
const List = ({ title, rows, tone }: { title: string; rows: string[]; tone: string }) => <div className="min-w-0"><h4 className="mb-1.5 text-[12.5px] text-muted">{title} ({rows.length})</h4>{rows.length ? <ul className="max-h-[420px] overflow-y-auto">{rows.slice(0, 200).map((l, i) => <li key={i} className={`mb-1 break-words rounded-[3px] px-2 py-1 ${tone}`}>{l}</li>)}</ul> : <p className="text-muted">Niets</p>}</div>;
/** Regels die erbij kwamen of verdwenen, in de volgorde van de pagina. */
export function LineChanges({ before, after }: { before: string[]; after: string[] }) {
  const a = new Set(before), b = new Set(after), added = after.filter((l) => !a.has(l)), gone = before.filter((l) => !b.has(l)); if (!added.length && !gone.length) return <p className="text-muted">De tekst is gelijk gebleven.</p>;
  return <div className="grid gap-5 md:grid-cols-2"><List title="Verdwenen" rows={gone} tone="bg-bad-soft text-bad line-through decoration-1" /><List title="Toegevoegd" rows={added} tone="bg-good-soft text-good" /></div>;
}

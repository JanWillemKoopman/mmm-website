import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { clsx } from "clsx";
import { TONE } from "@/lib/labels";
import type { Comp } from "@/lib/filters";
export const cx = clsx;
const DOT = { good: "bg-good", warn: "bg-[#d38a12]", bad: "bg-bad", neutral: "bg-faint" };
export function Status({ value, label }: { value: string; label: string }) { return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden className={cx("size-1.5 rounded-full", DOT[TONE[value] ?? "neutral"])} />{label}</span>; }
const WEIGHT: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 };
/** Relevantie als balkjes met tekst, zodat betekenis niet alleen van kleur afhangt. */
export function Level({ value, label }: { value: string; label: string }) { return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span aria-hidden className="flex items-end gap-0.5">{[1, 2, 3].map((n) => <span key={n} className={cx("w-1 rounded-[1px]", n <= Math.min(3, WEIGHT[value] ?? 0) ? "bg-accent" : "bg-line-strong")} style={{ height: 4 + n * 2.5 }} />)}</span>{label}</span>; }
export function CompName({ c, name }: { c?: Comp | null; name?: string }) {
  return <span className="inline-flex min-w-0 items-center gap-2">{c?.logo_url ? <img src={c.logo_url} alt="" className="size-4 rounded-[3px] object-contain" /> : <span aria-hidden className="grid size-[18px] shrink-0 place-items-center rounded-[4px] text-[9.5px] font-semibold text-white" style={{ background: "#45536b" }}>{(c?.name ?? name ?? "?").split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>}<span className="truncate font-medium">{c?.name ?? name}</span></span>;
}
export function Section({ title, note, action, children, className, flush }: { title: string; note?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean }) {
  return <section className={cx("panel avoid-break min-w-0", className)}><header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 pt-4 pb-3"><div className="min-w-0"><h2 className="text-[14.5px] font-semibold">{title}</h2>{note && <p className="mt-0.5 text-[12.5px] text-muted">{note}</p>}</div>{action && <div className="no-print shrink-0 whitespace-nowrap text-[12.5px]">{action}</div>}</header><div className={flush ? "border-t border-line" : "px-5 pb-5"}>{children}</div></section>;
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) { return <div className="px-5 py-8"><p className="font-medium">{title}</p>{children && <div className="mt-1 max-w-[62ch] text-muted">{children}</div>}</div>; }
export function Tabs({ items, label }: { items: { href: string; label: string; active: boolean }[]; label: string }) { return <nav aria-label={label} className="no-print -mx-1 flex gap-1 overflow-x-auto border-b border-line">{items.map((t) => <Link key={t.label} href={t.href} aria-current={t.active ? "page" : undefined} className={cx("-mb-px whitespace-nowrap border-b-2 px-3 py-2", t.active ? "border-accent font-medium" : "border-transparent text-muted hover:text-ink")}>{t.label}</Link>)}</nav>; }
export function Pager({ page, size, total, link }: { page: number; size: number; total: number; link: (p: number) => string }) {
  const last = Math.max(1, Math.ceil(total / size)); if (!total) return null;
  return <div className="no-print flex items-center justify-between border-t border-line px-3 py-2 text-[12.5px] text-muted"><span>{((page - 1) * size + 1).toLocaleString("nl-NL")} tot {Math.min(page * size, total).toLocaleString("nl-NL")} van {total.toLocaleString("nl-NL")}</span><div className="flex gap-1">{page > 1 && <Link className="btn btn-quiet" href={link(page - 1)}><ChevronLeft size={15} aria-hidden />Vorige</Link>}{page < last && <Link className="btn btn-quiet" href={link(page + 1)}>Volgende<ChevronRight size={15} aria-hidden /></Link>}</div></div>;
}
export function Facts({ items }: { items: [string, React.ReactNode][] }) { return <dl className="grid grid-cols-[minmax(120px,auto)_1fr] gap-x-5 gap-y-2">{items.filter(([, v]) => v != null && v !== "").map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>; }
export function Select({ name, value, options, all, label }: { name: string; value?: string; options: [string, string][]; all?: string; label: string }) { return <select name={name} defaultValue={value ?? ""} aria-label={label} className="field max-w-[215px]">{all && <option value="">{all}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>; }
/** Externe links openen veilig en laten zien waar ze naartoe gaan. */
export function Ext({ url, children }: { url: string; children?: React.ReactNode }) { return /^https:\/\//.test(url) ? <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="link break-all">{children ?? url.replace(/^https:\/\/(www\.)?/, "")}</a> : <span className="break-all">{url}</span>; }

"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { columnVisibilityFeature, createColumnHelper, rowSortingFeature, tableFeatures, useTable, type ColumnVisibilityState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Columns3 } from "lucide-react";
import { clsx as cx } from "clsx";
export interface Col { key: string; label: string; sort?: string; num?: boolean; hidden?: boolean; className?: string }
export interface Row { id: string; href?: string; selected?: boolean; cells: Record<string, React.ReactNode> }
const features = tableFeatures({ columnVisibilityFeature, rowSortingFeature }), helper = createColumnHelper<typeof features, Row>();
/** Tabel met kolomkeuze. Sorteren en pagineren gebeuren op de server, zodat ook duizenden rijen snel blijven. */
export function DataTable({ id, cols, rows, sort, sortLinks, caption }: { id: string; cols: Col[]; rows: Row[]; sort?: { key: string; desc: boolean }; sortLinks?: Record<string, string>; caption: string }) {
  const router = useRouter(), [vis, setVis] = useState<ColumnVisibilityState>(() => Object.fromEntries(cols.map((c) => [c.key, !c.hidden])));
  useEffect(() => { const f = () => { try { const s = localStorage.getItem(`wi-cols-${id}`); if (s) setVis(JSON.parse(s)); } catch { /* voorkeur is niet leesbaar */ } }; f(); }, [id]);
  const columns = useMemo(() => cols.map((c) => helper.accessor((r): unknown => r.id, { id: c.key, header: c.label })), [cols]);
  const table = useTable({ features, columns, data: rows, getRowId: (r) => r.id, manualSorting: true, state: { columnVisibility: vis } });
  const meta = (k: string) => cols.find((c) => c.key === k)!, set = (k: string, v: boolean) => { const n = { ...vis, [k]: v }; setVis(n); localStorage.setItem(`wi-cols-${id}`, JSON.stringify(n)); };
  return <div className="relative pr-10"><span aria-hidden className="absolute inset-y-0 right-0 w-10 border-l border-line" /><details className="no-print absolute right-1.5 top-1 z-10"><summary className="grid size-7 cursor-pointer list-none place-items-center rounded-md bg-surface text-muted hover:bg-hover" aria-label="Kolommen kiezen"><Columns3 size={15} aria-hidden /></summary><div className="absolute right-0 mt-1 grid min-w-[190px] rounded-lg border border-line bg-surface p-1.5 shadow-md">{cols.map((c) => <label key={c.key} className="flex h-7 items-center gap-2 rounded-md px-2 hover:bg-hover"><input type="checkbox" className="accent-[#1d3a63]" checked={vis[c.key] !== false} onChange={(e) => set(c.key, e.target.checked)} />{c.label}</label>)}</div></details>
    <div className="overflow-x-auto"><table className="tbl"><caption className="sr-only">{caption}</caption><thead>{table.getHeaderGroups().map((g) => <tr key={g.id}>{g.headers.map((h) => { const c = meta(h.column.id), on = sort && c.sort === sort.key; return <th key={h.id} className={cx(c.num && "num", c.className)} aria-sort={on ? (sort.desc ? "descending" : "ascending") : undefined}>{c.sort && sortLinks?.[c.sort] ? <Link scroll={false} href={sortLinks[c.sort]!} className={cx("inline-flex items-center gap-1 hover:text-ink", on && "text-ink")}>{c.label}{on && (sort.desc ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />)}</Link> : c.label}</th>; })}</tr>)}</thead>
      <tbody>{table.getRowModel().rows.map((r) => { const o = r.original; return <tr key={r.id} className={cx(o.href && "row-link cursor-pointer", o.selected && "bg-accent-soft")} onClick={(e) => { if (o.href && !(e.target as HTMLElement).closest("a,button,input") && !window.getSelection()?.toString()) router.push(o.href, { scroll: false }); }}>{r.getVisibleCells().map((cell, i) => { const c = meta(cell.column.id), v = o.cells[c.key]; return <td key={cell.id} className={cx(c.num && "num", c.className)}>{i === 0 && o.href ? <Link scroll={false} href={o.href}>{v}</Link> : v}</td>; })}</tr>; })}</tbody></table></div></div>;
}

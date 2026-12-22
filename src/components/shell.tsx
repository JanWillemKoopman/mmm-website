"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Activity, CalendarRange, ChevronDown, Database, Globe, LayoutDashboard, Lightbulb, Menu, PanelLeft, Settings, UserRound } from "lucide-react";
import { clsx as cx } from "clsx";
import { logout } from "@/lib/actions/auth";
const NAV = [
  { href: "/", label: "Overzicht", icon: LayoutDashboard }, { href: "/activiteiten", label: "Activiteiten", icon: Activity }, { href: "/campagnes", label: "Campagnes", icon: CalendarRange },
  { href: "/websites", label: "Websites", icon: Globe, sub: [["/websites/homepages", "Homepages"], ["/websites/paginas", "Pagina's"], ["/websites/content", "Contentanalyse"]] },
  { href: "/inzichten", label: "Inzichten", icon: Lightbulb, sub: [["/inzichten/dagelijks", "Dagelijkse updates"], ["/inzichten/weekrapportages", "Weekrapportages"], ["/inzichten/strategisch", "Strategische analyses"], ["/inzichten/alle", "Losse inzichten"]] },
] as const;
const BOTTOM = [{ href: "/datakwaliteit", label: "Datakwaliteit", icon: Database }, { href: "/instellingen", label: "Instellingen", icon: Settings }] as const;
const TITLES: [string, string][] = [["/activiteiten", "Activiteiten"], ["/campagnes", "Campagnes"], ["/websites/homepages", "Homepages"], ["/websites/paginas", "Pagina's"], ["/websites/content", "Contentanalyse"], ["/inzichten", "Inzichten"], ["/datakwaliteit", "Datakwaliteit"], ["/instellingen", "Instellingen"]];
interface P { children: React.ReactNode; comps: { slug: string; name: string }[]; updated: string; email: string; role: string }

export function Shell(p: P) {
  const [slim, setSlim] = useState(false), [open, setOpen] = useState(false), path = usePathname();
  useEffect(() => { const f = () => setSlim(localStorage.getItem("wi-sidebar") === "1"); f(); }, []);
  const toggle = () => setSlim((s) => { localStorage.setItem("wi-sidebar", s ? "0" : "1"); return !s; });
  return <div className="flex min-h-dvh">
    <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:p-2">Naar inhoud</a>
    <aside className={cx("no-print sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-[#fbfbfa] lg:flex", slim ? "w-[56px]" : "w-[216px]")}><Side slim={slim} toggle={toggle} path={path} /></aside>
    <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-black/30" /><Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-[#fbfbfa] shadow-lg" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}><Dialog.Title className="sr-only">Menu</Dialog.Title><Side slim={false} path={path} /></Dialog.Content></Dialog.Portal></Dialog.Root>
    <div className="min-w-0 flex-1"><Header {...p} path={path} menu={() => setOpen(true)} /><main id="inhoud" className="mx-auto max-w-[1560px] px-4 py-5 sm:px-6 lg:px-8">{p.children}</main></div>
  </div>;
}
function Side({ slim, toggle, path }: { slim: boolean; toggle?: () => void; path: string }) {
  const sp = useSearchParams(), keep = new URLSearchParams([...sp].filter(([k]) => ["c", "p", "van", "tot"].includes(k))).toString(), to = (h: string) => (keep ? `${h}?${keep}` : h);
  const item = (n: { href: string; label: string; icon: typeof Activity; sub?: readonly (readonly [string, string])[] }) => { const on = n.href === "/" ? path === "/" : path.startsWith(n.href); return <li key={n.href}>
    <Link href={to(n.sub?.[0]?.[0] ?? n.href)} title={slim ? n.label : undefined} aria-current={on && !n.sub ? "page" : undefined} className={cx("flex h-8 items-center gap-2.5 rounded-md px-2.5", on ? "bg-[#edede9] font-medium" : "text-muted hover:bg-hover hover:text-ink")}><n.icon size={16} strokeWidth={1.75} aria-hidden className="shrink-0" />{slim ? <span className="sr-only">{n.label}</span> : n.label}</Link>
    {n.sub && !slim && on && <ul className="my-1 ml-[18px] border-l border-line pl-2">{n.sub.map(([h, l]) => <li key={h}><Link href={to(h)} aria-current={path.startsWith(h) ? "page" : undefined} className={cx("flex h-7 items-center rounded-md px-2.5", path.startsWith(h) ? "font-medium text-accent" : "text-muted hover:text-ink")}>{l}</Link></li>)}</ul>}</li>; };
  return <><div className="flex h-[54px] items-center justify-between px-3.5">{!slim && <span className="whitespace-nowrap font-semibold tracking-tight">Website Intelligence</span>}{toggle && <button onClick={toggle} className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover" aria-label={slim ? "Zijbalk uitklappen" : "Zijbalk inklappen"}><PanelLeft size={16} strokeWidth={1.75} /></button>}</div>
    <nav aria-label="Hoofdmenu" className="flex flex-1 flex-col justify-between overflow-y-auto px-2 pb-3"><ul className="grid gap-0.5">{NAV.map((n) => item(n as Parameters<typeof item>[0]))}</ul><ul className="grid gap-0.5">{BOTTOM.map((n) => item(n))}</ul></nav></>;
}
function Header({ comps, updated, email, role, path, menu }: P & { path: string; menu: () => void }) {
  const sp = useSearchParams(), router = useRouter(), [pending, start] = useTransition(), title = TITLES.find(([h]) => path.startsWith(h))?.[1] ?? "Overzicht", filters = !path.startsWith("/instellingen") && !path.startsWith("/datakwaliteit") && !path.includes("/rapport/");
  const set = (o: Record<string, string | null>) => { const q = new URLSearchParams(sp); q.delete("pagina"); for (const [k, v] of Object.entries(o)) v ? q.set(k, v) : q.delete(k); start(() => router.push(`${path}?${q}`)); };
  const picked = sp.get("c")?.split(",").filter(Boolean) ?? [], period = sp.get("van") ? "eigen" : sp.get("p") ?? "28";
  return <header className="no-print sticky top-0 z-30 flex min-h-[54px] flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-4 py-2 sm:px-6 lg:px-8" aria-busy={pending}>
    <button className="-ml-1 grid size-8 place-items-center rounded-md hover:bg-hover lg:hidden" onClick={menu} aria-label="Menu openen"><Menu size={18} /></button>
    <h1 className="mr-auto text-[15px] font-semibold">{title}</h1>
    <span className="hidden whitespace-nowrap text-[12px] text-muted xl:block">{updated}</span>
    {filters && <><select className="field" aria-label="Periode" value={period} onChange={(e) => e.target.value === "eigen" ? set({ van: new Date(Date.now() - 27 * 864e5).toISOString().slice(0, 10), tot: new Date().toISOString().slice(0, 10), p: null }) : set({ p: e.target.value, van: null, tot: null })}><option value="7">Laatste 7 dagen</option><option value="28">Laatste 28 dagen</option><option value="90">Laatste 90 dagen</option><option value="365">Laatste jaar</option><option value="eigen">Eigen periode</option></select>
      {period === "eigen" && <span className="flex items-center gap-1.5"><input type="date" className="field" aria-label="Van" defaultValue={sp.get("van") ?? ""} onChange={(e) => e.target.value && set({ van: e.target.value })} /><span className="text-muted">tot</span><input type="date" className="field" aria-label="Tot en met" defaultValue={sp.get("tot") ?? ""} onChange={(e) => e.target.value && set({ tot: e.target.value })} /></span>}
      <details className="group relative" name="kop"><summary className="btn list-none">{picked.length ? (picked.length === 1 ? comps.find((c) => c.slug === picked[0])?.name ?? "1 website" : `${picked.length} websites`) : "Alle websites"}<ChevronDown size={14} aria-hidden /></summary><div className="absolute right-0 z-40 mt-1 grid min-w-[190px] gap-0.5 rounded-lg border border-line bg-surface p-1.5 shadow-md">{comps.map((c) => <label key={c.slug} className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 hover:bg-hover"><input type="checkbox" className="accent-[#1d3a63]" checked={picked.includes(c.slug)} onChange={(e) => set({ c: (e.target.checked ? [...picked, c.slug] : picked.filter((x) => x !== c.slug)).join(",") || null })} />{c.name}</label>)}</div></details></>}
    <details className="relative" name="kop"><summary className="grid size-8 cursor-pointer list-none place-items-center rounded-md border border-line-strong hover:bg-hover" aria-label="Gebruikersmenu"><UserRound size={15} aria-hidden /></summary><div className="absolute right-0 z-40 mt-1 min-w-[220px] rounded-lg border border-line bg-surface p-3 shadow-md"><p className="break-all font-medium">{email}</p><p className="text-[12px] text-muted">{role === "admin" ? "Beheerder" : "Alleen lezen"}</p><p className="mt-2 text-[12px] text-muted xl:hidden">{updated}</p><form action={logout} className="mt-3"><button className="btn w-full">Uitloggen</button></form></div></details>
  </header>;
}

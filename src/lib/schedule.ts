import { dayStart, isoDay, shiftDay } from "./format";
/** Streeftijden van de metingen in Nederlandse tijd. Moet gelijk blijven aan .github/workflows/website-monitor.yml. */
export const TIMES = [["morning", 6, 7], ["evening", 18, 7]] as const;
export function slots(now: Date, days: number) { const out: { type: string; at: Date }[] = [], today = isoDay(now); for (let d = -days; d <= 1; d++) for (const [type, h, m] of TIMES) { const day = shiftDay(today, d), noon = new Date(`${day}T12:00:00Z`), off = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", hourCycle: "h23" }).format(noon)) - 12; out.push({ type, at: new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), h - off, m)) }); } return out; }
export const nextSlot = (now: Date) => slots(now, 0).find((s) => s.at > now)!;
/** Geplande tijden waarbij binnen drie uur geen meting is gestart. Tijden vóór de eerste geplande meting tellen niet mee. */
export function missedSlots(now: Date, runs: { trigger: string; run_type: string; started_at: string }[], days = 7) { const s = runs.filter((r) => r.trigger === "schedule").map((r) => ({ t: r.run_type, at: Date.parse(r.started_at) })); if (!s.length) return []; const first = Math.min(...s.map((x) => x.at)); return slots(now, days).filter((x) => x.at.getTime() > first && x.at.getTime() < now.getTime() - 3 * 3600e3 && !s.some((r) => r.t === x.type && r.at >= x.at.getTime() - 6e5 && r.at < x.at.getTime() + 10 * 3600e3)); }
export const since = (days: number) => dayStart(shiftDay(isoDay(new Date()), -days));

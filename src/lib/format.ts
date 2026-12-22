import { TZ } from "./config";
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("nl-NL", { timeZone: TZ, ...o });
const D = f({ day: "numeric", month: "short", year: "numeric" }), DT = f({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), L = f({ weekday: "long", day: "numeric", month: "long", year: "numeric" }), S = f({ day: "numeric", month: "short" });
type T = string | number | Date | null | undefined;
const to = (v: T) => (v == null || v === "" ? null : typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? new Date(`${v}T12:00:00Z`) : new Date(v));
const wrap = (x: Intl.DateTimeFormat) => (v: T) => { const d = to(v); return d ? x.format(d) : "onbekend"; };
export const date = wrap(D), dateTime = wrap(DT), longDate = wrap(L), shortDate = wrap(S);
export const isoDay = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(d);
export const num = (n: number | string | null | undefined, digits = 0) => (n == null ? "onbekend" : new Intl.NumberFormat("nl-NL", { maximumFractionDigits: digits }).format(Number(n)));
export const pct = (n: number | string | null | undefined, digits = 0) => (n == null ? "onbekend" : `${num(Number(n) * 100, digits)}%`);
export const euro = (n: number | string | null | undefined) => (n == null ? "onbekend" : new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: Number(n) % 1 ? 2 : 0 }).format(Number(n)));
export const bytes = (n: number | null | undefined) => (n == null ? "onbekend" : n > 1e9 ? `${num(n / 1e9, 2)} GB` : n > 1e6 ? `${num(n / 1e6, 1)} MB` : `${num(n / 1e3)} kB`);
export const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;
export function shiftDay(day: string, n: number) { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400e3);
/** Begin van een Nederlandse kalenderdag als UTC-tijdstip, ook rond de zomer- en wintertijdwissel. */
export function dayStart(day: string): string {
  const guess = Date.parse(`${day}T00:00:00Z`), parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess).map((p) => [p.type, p.value]));
  return new Date(guess - (Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`) - guess)).toISOString();
}

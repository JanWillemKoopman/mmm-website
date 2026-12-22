import { createHash } from "node:crypto";
export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const clean = (s: string | null | undefined) => (s ?? "").replace(/[\u00a0\u200b\u200c\u200d\ufeff\u00ad\u202f]/g, " ").replace(/\s+/g, " ").trim();
export const slugKey = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Haalt de vluchtige delen uit een regel zodat een tellende klok of een nieuw aantal reviews geen wijziging is.
 * Datums en kortingen blijven staan. Dat een aanbieding aftelt blijft ook herkenbaar.
 */
export function stabilize(line: string): string {
  return clean(line)
    .replace(/\b\d+\s*(dagen|dag|days?|d)\s*[:,]?\s*\d+\s*(uur|uren|u|h)\b[\s:,\d]*(minuten|minuut|min|m)?[\s:,\d]*(seconden|sec|s)?\b/gi, "[aftelklok]")
    .replace(/\b(nog|over|eindigt over|eindigt in)\s+\d+\s+(dagen|dag|uur|uren|minuten)\b/gi, "$1 [aftelklok]")
    .replace(/\b\d{1,3}:\d{2}:\d{2}(:\d{2})?\b/g, "[aftelklok]")
    .replace(/\b[\d.]+\s*(\+\s*)?(beoordelingen|reviews|klantbeoordelingen|ervaringen)\b/gi, "[aantal] $2")
    .replace(/\b\d([.,]\d+)?\s*(\/|van|uit)\s*(5|10)\b/gi, "[score]")
    .replace(/(©|copyright)\s*(\d{4})(\s*[-–]\s*\d{4})?/gi, "$1 [jaar]")
    .replace(/\bnog (maar )?\d+ (op voorraad|stuks|beschikbaar)\b/gi, "nog [aantal] $2")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]");
}
export const isCountdownOnly = (s: string) => /^[\d\s:]+$|^\d*\s*(dagen|dag|uur|uren|minuten|min|seconden|sec)$/i.test(clean(s));

export function similarity(a: string, b: string): number {
  const t = (s: string) => new Set(slugKey(s).split("-").filter((x) => x.length > 1));
  const A = t(a), B = t(b); if (!A.size || !B.size) return 0;
  let n = 0; for (const x of A) if (B.has(x)) n++;
  return (2 * n) / (A.size + B.size);
}

export type DiffPart = { type: "same" | "add" | "del"; text: string };
/** Woorddiff op basis van de langste gemeenschappelijke reeks. */
export function wordDiff(a: string, b: string): DiffPart[] {
  const A = a.split(/(\s+)/).slice(0, 1200), B = b.split(/(\s+)/).slice(0, 1200);
  const L = Array.from({ length: A.length + 1 }, () => new Uint16Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i]![j] = A[i] === B[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: DiffPart[] = []; const push = (type: DiffPart["type"], text: string) => { const l = out.at(-1); if (l?.type === type) l.text += text; else out.push({ type, text }); };
  let i = 0, j = 0;
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i] === B[j]) { push("same", A[i]!); i++; j++; }
    else if (i < A.length && (j >= B.length || L[i + 1]![j]! >= L[i]![j + 1]!)) push("del", A[i++]!);
    else push("add", B[j++]!);
  }
  return out;
}

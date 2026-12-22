import { XMLParser } from "fast-xml-parser";
import { gunzipSync } from "node:zlib";

export interface SitemapEntry { loc: string; lastmod: string | null }
export type ParsedSitemap = { kind: "index"; sitemaps: string[] } | { kind: "urlset"; entries: SitemapEntry[] };

const parser = new XMLParser({ ignoreAttributes: true, removeNSPrefix: true, processEntities: true, parseTagValue: false, isArray: (n) => n === "url" || n === "sitemap" });
const MAX = 80 * 1024 * 1024;

export function decodeSitemap(buf: Buffer): string {
  if (buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf, { maxOutputLength: MAX });
  return buf.toString("utf8").replace(/^\uFEFF/, "");
}

export function parseSitemap(xml: string): ParsedSitemap {
  if (/<!ENTITY/i.test(xml.slice(0, 5000))) throw new Error("Sitemap met eigen entiteiten wordt geweigerd");
  const d = parser.parse(xml);
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  if ("sitemapindex" in d) return { kind: "index", sitemaps: (d.sitemapindex?.sitemap ?? []).map((s: any) => text(s.loc)).filter(Boolean) };
  if ("urlset" in d) {
    return { kind: "urlset", entries: (d.urlset?.url ?? []).map((u: any) => {
      const lm = text(u.lastmod), t = lm ? Date.parse(lm) : NaN;
      return { loc: text(u.loc), lastmod: Number.isNaN(t) ? null : new Date(t).toISOString() };
    }).filter((e: SitemapEntry) => e.loc) };
  }
  throw new Error("Geen geldige sitemap");
}

export interface SitemapFetch { ok: boolean; status: number | null; body?: Buffer; message?: string }
export interface SitemapResult { url: string; ok: boolean; status: number | null; count: number | null; message?: string }

/** Loopt sitemap-indexen gecontroleerd af: maximaal drie niveaus en een vast aantal bestanden. */
export async function collectSitemaps(roots: string[], fetcher: (url: string) => Promise<SitemapFetch>, accept: (url: string) => boolean, maxFiles = 40) {
  const seen = new Set<string>(), entries = new Map<string, SitemapEntry>(), results: SitemapResult[] = [];
  let queue = roots.map((url) => ({ url, depth: 0 }));
  while (queue.length && seen.size < maxFiles) {
    const { url, depth } = queue.shift()!;
    if (seen.has(url) || !accept(url)) continue;
    seen.add(url);
    const r = await fetcher(url);
    if (!r.ok || !r.body) { results.push({ url, ok: false, status: r.status, count: null, message: r.message ?? `HTTP ${r.status}` }); continue; }
    try {
      const p = parseSitemap(decodeSitemap(r.body));
      if (p.kind === "index") {
        results.push({ url, ok: true, status: r.status, count: p.sitemaps.length, message: "sitemap-index" });
        if (depth < 3) queue = queue.concat(p.sitemaps.map((s) => ({ url: s, depth: depth + 1 })));
      } else {
        for (const e of p.entries) if (!entries.has(e.loc)) entries.set(e.loc, e);
        results.push({ url, ok: true, status: r.status, count: p.entries.length });
      }
    } catch (e) { results.push({ url, ok: false, status: r.status, count: null, message: (e as Error).message }); }
  }
  return { entries: [...entries.values()], results, complete: results.length > 0 && results.every((r) => r.ok) && queue.length === 0 };
}

/** Een sitemap die plots veel kleiner is, is waarschijnlijk defect. Dan mogen er geen pagina's als ontbrekend worden gezien. */
export const sitemapLooksBroken = (now: number, previous: number | null) => now === 0 || (previous != null && previous >= 20 && now < previous * 0.6);

import { isIP } from "node:net";

const TRACKING = /^(utm_\w+|gclid|gbraid|wbraid|gad_\w+|gclsrc|dclid|fbclid|msclkid|ttclid|li_fat_id|mc_cid|mc_eid|_ga|_gl|igshid|yclid|srsltid|cmpid|awc)$/i;
/** Parameters die alleen filteren, sorteren of een sessie bijhouden. Deze leiden tot eindeloze crawlpatronen. */
const CRAWL_TRAP = /^(sort\w*|order|orderby|dir|filter.*|selectedfacetids|facet.*|q|query|search|zoek|store|view|limit|per_page|date|month|year|sessionid|sid|phpsessid)$/i;

export function normalizeUrl(input: string, base?: string): string | null {
  let u: URL;
  try { u = new URL(input.trim(), base); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  u.protocol = "https:"; u.hash = ""; u.username = ""; u.password = "";
  if (u.port === "80" || u.port === "443") u.port = "";
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  u.pathname = u.pathname.replace(/\/{2,}/g, "/").replace(/(.)\/$/, "$1").replace(/%[0-9a-f]{2}/gi, (m) => m.toUpperCase());
  return u.toString().replace(/\?$/, "");
}

/** Sleutel voor ontdubbeling. Paden verschillen op deze websites niet inhoudelijk op hoofdletters. */
export const urlKey = (u: string) => u.toLowerCase();

export function isCrawlTrap(url: string): boolean {
  const u = new URL(url);
  const keys = [...u.searchParams.keys()];
  if (keys.some((k) => CRAWL_TRAP.test(k)) || keys.length > 2) return true;
  if (Number(u.searchParams.get("page") ?? u.searchParams.get("p") ?? 0) > 1) return true;
  const seg = u.pathname.split("/").filter(Boolean);
  if (seg.length > 9 || seg.some((s, i) => seg.indexOf(s) !== i && seg.filter((x) => x === s).length > 2)) return true;
  if (/\/(zoeken|search|zoekresultaten|kalender|calendar)(\/|$)/i.test(u.pathname)) return true;
  return /\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4|css|js|xml|ico|woff2?)$/i.test(u.pathname);
}

/** Eenvoudig jokerpatroon met alleen *. Bewust geen reguliere expressies uit instellingen. */
export function matchesPattern(url: string, pattern: string): boolean {
  const parts = pattern.toLowerCase().split("*"); const s = url.toLowerCase();
  let pos = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!; if (!p) continue;
    const at = s.indexOf(p, pos);
    if (at < 0 || (i === 0 && at !== 0)) return false;
    pos = at + p.length;
  }
  return parts.at(-1) === "" || s.endsWith(parts.at(-1)!);
}

export function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
  }
  const v = ip.toLowerCase().replace(/^\[|\]$/g, "");
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIp(mapped[1]!);
  return v === "::" || v === "::1" || v.startsWith("::ffff:") || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith("ff") || v.startsWith("64:ff9b");
}

/** Mag dit adres in principe op het openbare internet worden benaderd? DNS wordt apart gecontroleerd. */
export function isPublicUrl(input: string): boolean {
  let u: URL; try { u = new URL(input); } catch { return false; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.port && u.port !== "443" && u.port !== "80") return false;
  const h = u.hostname.toLowerCase().replace(/\.$/, "");
  if (isIP(h.replace(/^\[|\]$/g, ""))) return false;
  return h.includes(".") && !/(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain|arpa)$/.test(h);
}

export function isAllowedHost(url: string, domains: string[]): boolean {
  if (!isPublicUrl(url)) return false;
  const h = new URL(url).hostname.toLowerCase();
  return domains.some((d) => h === d.toLowerCase());
}

/** Een canonical is een signaal. Alleen binnen hetzelfde domein en niet als alles naar de homepage wijst. */
export function trustedCanonical(canonical: string | null | undefined, pageUrl: string, domains: string[]): string | null {
  if (!canonical) return null;
  const c = normalizeUrl(canonical, pageUrl), p = normalizeUrl(pageUrl);
  if (!c || !p || !isAllowedHost(c, domains)) return null;
  if (new URL(c).pathname === "/" && new URL(p).pathname !== "/") return null;
  return c;
}

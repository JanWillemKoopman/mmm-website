import type { Db } from "../lib/token-client";
import { BUCKET } from "../lib/config";
import { sha256 } from "../core/text";
import { compareImages, looksBlank, toWebp } from "../core/visual";

type Res<T> = { data: T | null; error: { message: string; code?: string } | null };
/** Fouten van de database worden nooit stil genegeerd. */
export async function must<T>(q: PromiseLike<Res<T>>, what: string): Promise<T> {
  const r = await q;
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data as T;
}
export async function allRows<T>(make: (from: number, to: number) => PromiseLike<Res<T[]>>, what: string): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ; i += 1000) { const r = await must(make(i, i + 999), what); out.push(...r); if (r.length < 1000) return out; }
}
export async function inChunks<T>(xs: T[], n: number, fn: (c: T[]) => Promise<unknown>) { for (let i = 0; i < xs.length; i += n) await fn(xs.slice(i, i + n)); }

export interface ShotRow { id: string; storage_path: string; sha256: string }
/**
 * Bewaart een schermafbeelding alleen als die zichtbaar afwijkt van de vorige.
 * Een geslaagde controle zonder verschil werkt alleen de datum van de bestaande afbeelding bij.
 */
export async function saveScreenshot(db: Db, a: { competitorId: string; pageId: string; device: "desktop" | "mobile"; kind: "fold" | "full"; png: Buffer; dedupe: number; force?: boolean }) {
  if (await looksBlank(a.png)) return { blank: true as const };
  const prev = (await must(db.from("wi_screenshots").select("id,storage_path,sha256").eq("page_id", a.pageId).eq("device", a.device).eq("kind", a.kind).order("last_confirmed_at", { ascending: false }).limit(1), "Vorige schermafbeelding")) as ShotRow[];
  const img = await toWebp(a.png), hash = sha256(img.data); let score: number | null = null, regions: unknown[] = [];
  const confirm = async (id: string) => { await must(db.from("wi_screenshots").update({ last_confirmed_at: new Date().toISOString() }).eq("id", id), "Schermafbeelding bevestigen"); return { blank: false as const, id, created: false, bytes: 0, score: 0, previousId: id }; };
  if (prev[0]) {
    if (prev[0].sha256 === hash) return confirm(prev[0].id);
    const old = await db.storage.from(BUCKET).download(prev[0].storage_path);
    if (old.data) { const v = await compareImages(Buffer.from(await old.data.arrayBuffer()), img.data); score = v.score; regions = v.regions; if (score < a.dedupe && !a.force) return confirm(prev[0].id); }
  }
  const same = (await must(db.from("wi_screenshots").select("id").eq("page_id", a.pageId).eq("device", a.device).eq("kind", a.kind).eq("sha256", hash), "Dubbele schermafbeelding")) as { id: string }[];
  if (same[0]) return { ...(await confirm(same[0].id)), score, previousId: prev[0]?.id ?? null };
  const path = `${a.competitorId}/${a.pageId}/${a.device}/${a.kind}-${hash.slice(0, 32)}.webp`;
  const up = await db.storage.from(BUCKET).upload(path, img.data, { contentType: "image/webp", cacheControl: "31536000" });
  if (up.error && !/exists|duplicate/i.test(up.error.message)) throw new Error(`Schermafbeelding opslaan: ${up.error.message}`);
  const row = (await must(db.from("wi_screenshots").insert({ competitor_id: a.competitorId, page_id: a.pageId, device: a.device, kind: a.kind, storage_path: path, sha256: hash, width: img.width, height: img.height, bytes: img.data.length }).select("id").single(), "Schermafbeelding registreren")) as { id: string };
  if (prev[0] && score != null) await must(db.from("wi_visual_comparisons").upsert({ page_id: a.pageId, before_id: prev[0].id, after_id: row.id, score, regions }, { onConflict: "before_id,after_id" }), "Beeldvergelijking");
  return { blank: false as const, id: row.id, created: true, bytes: img.data.length, score, previousId: prev[0]?.id ?? null };
}

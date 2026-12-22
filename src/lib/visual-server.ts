import "server-only";
import { compareImages, type Region } from "@/core/visual";
import { BUCKET } from "./config";
import { getDb } from "./supabase-server";
/** Gewijzigde gebieden tussen twee beelden. Gebruikt de opgeslagen vergelijking en rekent anders eenmalig zelf. */
export async function regionsBetween(beforeId: string, afterId: string): Promise<{ score: number; regions: Region[] } | null> {
  if (beforeId === afterId) return { score: 0, regions: [] };
  const db = await getDb(), { data } = await db.from("wi_visual_comparisons").select("score,regions").eq("before_id", beforeId).eq("after_id", afterId).maybeSingle(); if (data) return { score: Number(data.score), regions: data.regions };
  const { data: shots } = await db.from("wi_screenshots").select("id,storage_path").in("id", [beforeId, afterId]); if (shots?.length !== 2) return null;
  const load = async (id: string) => { const r = await db.storage.from(BUCKET).download(shots.find((s) => s.id === id)!.storage_path); if (r.error) throw r.error; return Buffer.from(await r.data.arrayBuffer()); };
  try { const [a, b] = await Promise.all([load(beforeId), load(afterId)]); return await compareImages(a, b); } catch { return null; }
}

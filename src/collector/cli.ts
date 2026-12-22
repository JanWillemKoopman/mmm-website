import { parseArgs } from "node:util";
import { z } from "zod";
import { tokenClient } from "../lib/token-client";
import { log } from "./log";
import { must } from "./store";
import { run, type RunType } from "./run";

const { values: v } = parseArgs({ options: { type: { type: "string", default: "homepage_only" }, competitor: { type: "string" }, page: { type: "string" }, "dry-run": { type: "string" }, "force-screenshot": { type: "string" }, "max-pages": { type: "string" }, trigger: { type: "string", default: "local" }, "run-key": { type: "string" }, request: { type: "string" } } });
const o = z.object({
  type: z.enum(["full", "morning", "evening", "discovery", "homepage_only", "campaigns_only", "retry_failed"]), competitor: z.string().regex(/^[a-z0-9-]{0,40}$/).optional(), page: z.string().regex(/^$|^[0-9a-f-]{36}$/).optional(),
  trigger: z.enum(["schedule", "manual", "dashboard", "local"]), "max-pages": z.string().regex(/^\d{0,3}$/).optional(), "run-key": z.string().max(120).optional(), request: z.string().regex(/^$|^[0-9a-f-]{36}$/).optional(),
}).parse(v);
const yes = (s?: string) => s === "true" || s === "1";
const gh = process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : undefined;
const db = tokenClient(process.env.WI_COLLECTOR_TOKEN, "WI_COLLECTOR_TOKEN");

async function main() {
  const base = { trigger: o.trigger, dryRun: yes(v["dry-run"]), forceScreenshot: yes(v["force-screenshot"]), maxPages: Number(o["max-pages"]) || undefined, githubUrl: gh };
  const key = o["run-key"] || (process.env.GITHUB_RUN_ID ? `gh-${process.env.GITHUB_RUN_ID}` : `local-${Date.now()}`);
  const done = async (id: string, status: string, extra: object = {}) => { if (!base.dryRun) await must(db.from("wi_crawl_requests").update({ status, updated_at: new Date().toISOString(), ...extra }).eq("id", id), "Aanvraag bijwerken"); };
  if (o.request) await done(o.request, "running");
  let r: Awaited<ReturnType<typeof run>>;
  try { r = await run(db, { ...base, type: o.type as RunType, runKey: key, competitorId: o.competitor || undefined, pageId: o.page || undefined }); }
  catch (e) { if (o.request) await done(o.request, "failed", { message: (e as Error).message.slice(0, 300) }); throw e; }
  if (o.request) await done(o.request, r.status === "failed" ? "failed" : "completed", { run_id: r.runId });

  // Aanvragen uit het dashboard die niet direct gestart konden worden, liften mee op de geplande run.
  if (o.trigger === "schedule") {
    // Aanvragen die nooit zijn begonnen of zijn blijven hangen, blokkeren anders nieuwe aanvragen.
    const stale = new Date(Date.now() - 2 * 3600e3).toISOString();
    await must(db.from("wi_crawl_requests").update({ status: "pending" }).eq("status", "dispatched").lt("updated_at", stale), "Aanvragen herstellen");
    await must(db.from("wi_crawl_requests").update({ status: "failed", message: "De meting is niet afgerond" }).eq("status", "running").lt("updated_at", stale), "Aanvragen herstellen");
    const open = (await must(db.from("wi_crawl_requests").select("*").eq("status", "pending").order("created_at").limit(5), "Openstaande aanvragen")) as any[];
    for (const q of open) {
      await done(q.id, "running");
      try { const x = await run(db, { ...base, trigger: "dashboard", type: q.run_type, runKey: `request-${q.id}`, competitorId: q.competitor_id ?? undefined, pageId: q.page_id ?? undefined }); await done(q.id, x.status === "failed" ? "failed" : "completed", { run_id: x.runId }); }
      catch (e) { await done(q.id, "failed", { message: (e as Error).message.slice(0, 300) }); }
    }
  }
  if (r.status === "failed") process.exitCode = 1;
}
main().then(() => process.exit(process.exitCode ?? 0), (e) => { log("error", "afgebroken", { fout: (e as Error).message }); process.exit(1); });

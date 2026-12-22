import { ActionForm, Submit } from "./form";
import { requestRun } from "@/lib/actions/data";
import { runType } from "@/lib/labels";
import { actionsUrl, dispatchReady } from "@/lib/github";
import type { Comp } from "@/lib/filters";
/** Een meting aanvragen. Werkt ook zonder GitHub-koppeling, dan voert de volgende geplande meting de aanvraag uit. */
export function RunRequest({ comps, fixed }: { comps: Comp[]; fixed?: string }) {
  const url = actionsUrl(); return <div className="grid gap-3"><ActionForm action={requestRun} className="flex flex-wrap items-end gap-2"><label className="grid gap-1"><span className="text-[12.5px] text-muted">Soort meting</span><select name="run_type" className="field" defaultValue="homepage_only">{["homepage_only", "campaigns_only", "full", "discovery", "retry_failed"].map((t) => <option key={t} value={t}>{runType(t)}</option>)}</select></label>{fixed ? <input type="hidden" name="competitor_id" value={fixed} /> : <label className="grid gap-1"><span className="text-[12.5px] text-muted">Website</span><select name="competitor_id" className="field"><option value="">Alle websites</option>{comps.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}<Submit primary>Meting aanvragen</Submit></ActionForm>
    {!dispatchReady() && <p className="max-w-[72ch] text-[12.5px] text-muted">Direct starten vanuit het dashboard is nog niet ingesteld. Een aanvraag wordt uitgevoerd bij de eerstvolgende geplande meting. Eerder meten kan in GitHub. Open {url ? <a className="link" href={url} target="_blank" rel="noreferrer">Actions</a> : "Actions"}, kies Websitemeting en klik op Run workflow.</p>}</div>;
}

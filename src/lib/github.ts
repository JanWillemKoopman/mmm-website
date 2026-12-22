import "server-only";
const REPO = process.env.GITHUB_REPOSITORY ?? "", REF = process.env.GITHUB_REF_NAME ?? "Concurrenten";
export const dispatchReady = () => !!process.env.GITHUB_DISPATCH_TOKEN && /^[\w.-]+\/[\w.-]+$/.test(REPO);
export const actionsUrl = () => (/^[\w.-]+\/[\w.-]+$/.test(REPO) ? `https://github.com/${REPO}/actions` : null);
/** Start een workflow bij GitHub. Het token blijft op de server. Zonder token wacht de aanvraag op de volgende geplande meting. */
export async function dispatchWorkflow(a: { request: string; type: string; competitor: string | null; page: string | null }): Promise<{ ok: boolean; message: string }> {
  if (!dispatchReady()) return { ok: false, message: "Direct starten is niet ingesteld. De eerstvolgende geplande meting voert de aanvraag uit, of start de workflow zelf in GitHub." };
  const disc = a.type === "discovery", inputs = { request_id: a.request, competitor_id: a.competitor ?? "", ...(disc ? {} : { run_type: a.type, page_id: a.page ?? "" }) };
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${disc ? "website-discovery" : "website-monitor"}.yml/dispatches`, { method: "POST", headers: { authorization: `Bearer ${process.env.GITHUB_DISPATCH_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "website-intelligence" }, body: JSON.stringify({ ref: REF, inputs }), signal: AbortSignal.timeout(10000) });
    return r.ok ? { ok: true, message: "Gestart bij GitHub Actions" } : { ok: false, message: `GitHub weigerde het verzoek (HTTP ${r.status}). De eerstvolgende geplande meting pakt de aanvraag op.` };
  } catch { return { ok: false, message: "GitHub was niet bereikbaar. De eerstvolgende geplande meting pakt de aanvraag op." }; }
}

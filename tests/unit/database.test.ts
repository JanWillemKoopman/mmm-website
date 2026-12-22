import { beforeAll, describe, expect, it } from "vitest";
import { createDb } from "../db";

const ADMIN = "00000000-0000-0000-0000-00000000000a", VIEWER = "00000000-0000-0000-0000-00000000000b", OUTSIDER = "00000000-0000-0000-0000-00000000000c";
let h: Awaited<ReturnType<typeof createDb>>, collector: string, analyst: string, cid: string;

beforeAll(async () => {
  h = await createDb();
  await h.db.exec(`insert into auth.users values ('${ADMIN}','a@test.nl'),('${VIEWER}','v@test.nl'),('${OUTSIDER}','o@test.nl');
    insert into wi_profiles (user_id, role) values ('${ADMIN}','admin'),('${VIEWER}','viewer');`);
  collector = await h.addToken("collector"); analyst = await h.addToken("analyst");
  cid = ((await h.db.query("select id from wi_competitors where slug='beter-bed'")).rows[0] as any).id;
});

describe("databasebeveiliging", () => {
  it("heeft RLS op elke wi_-tabel", async () => {
    const r = await h.db.query("select relname from pg_class where relkind='r' and relname like 'wi\\_%' and not relrowsecurity");
    expect(r.rows).toEqual([]);
  });
  it("toont niets aan anonieme bezoekers en aan accounts zonder profiel", async () => {
    expect(await h.as(null, "select * from wi_competitors")).toEqual([]);
    expect(await h.as({ user: OUTSIDER }, "select * from wi_competitors")).toEqual([]);
    expect(await h.as({ token: "x".repeat(60) }, "select * from wi_vw_competitor_daily union all select * from wi_vw_competitor_daily")).toEqual([]);
    expect(await h.as(null, "select * from storage.objects")).toEqual([]);
  });
  it("laat een kijker lezen maar niet schrijven", async () => {
    expect(await h.as({ user: VIEWER }, "select * from wi_competitors")).toHaveLength(3);
    expect(await h.as({ user: VIEWER }, "update wi_competitors set name='x' returning id")).toEqual([]);
    await expect(h.as({ user: VIEWER }, "insert into wi_competitor_domains (competitor_id, domain) values ($1,'x.nl')", [cid])).rejects.toThrow();
    await expect(h.as({ user: VIEWER }, "select wi_create_access_token('x','collector')")).rejects.toThrow(/toegang/);
  });
  it("verbergt sleutels voor iedereen en geeft een nieuwe sleutel eenmalig aan de beheerder", async () => {
    await expect(h.as({ user: ADMIN }, "select * from wi_access_tokens")).rejects.toThrow();
    const t = (await h.as({ user: ADMIN }, "select wi_create_access_token('ci','collector') t"))[0]!.t;
    expect((await h.as({ token: t }, "select wi_role() r"))[0]!.r).toBe("collector");
    const id = (await h.as({ user: ADMIN }, "select id from wi_list_access_tokens() where name='ci'"))[0]!.id;
    await h.as({ user: ADMIN }, "select wi_revoke_access_token($1)", [id]);
    expect((await h.as({ token: t }, "select wi_role() r"))[0]!.r).toBeNull();
  });
  it("beperkt collector en analist tot hun eigen taak", async () => {
    await expect(h.as({ token: collector }, "insert into wi_competitors (slug,name,website,primary_domain) values ('x-x','x','https://x.nl','x.nl')")).rejects.toThrow();
    expect(await h.as({ token: collector }, "delete from wi_pages returning id")).toEqual([]);
    await expect(h.as({ token: collector }, "select wi_save_report('{}')")).rejects.toThrow(/toegang/);
    await expect(h.as({ token: analyst }, "insert into wi_pages (competitor_id,original_url,normalized_url,domain,path,discovery_source) values ($1,'a','a','a','a','a')", [cid])).rejects.toThrow();
    await expect(h.as({ token: analyst }, "select wi_refresh_daily_metrics(current_date,current_date)")).rejects.toThrow(/toegang/);
  });
});

describe("dataverwerking in de database", () => {
  let page: string, snap: string, camp: string;
  it("berekent dagcijfers met null voor onbekend en nul voor waargenomen afwezigheid", async () => {
    const C = { token: collector };
    const run = (await h.as(C, "insert into wi_crawl_runs (run_key, run_type) values ('t1','morning') returning id"))[0]!.id;
    await h.as(C, "insert into wi_crawl_jobs (run_id, competitor_id, planned_pages, succeeded_pages, started_at) values ($1,$2,10,8,now())", [run, cid]);
    page = (await h.as(C, "insert into wi_pages (competitor_id,original_url,normalized_url,domain,path,discovery_source,is_homepage,priority,in_baseline) values ($1,'https://a','https://a','a','/','homepage',true,1,true) returning id", [cid]))[0]!.id;
    snap = (await h.as(C, `insert into wi_page_snapshots (competitor_id,page_id,url,content_hash,extraction_version,extraction_quality,has_promotion,max_discount_percentage,messages) values ($1,$2,'https://a','h',1,1,true,40,'{"price":true,"luxury":false}') returning id`, [cid, page]))[0]!.id;
    await h.as(C, "insert into wi_page_checks (run_id,competitor_id,page_id,outcome,valid,snapshot_id) values ($1,$2,$3,'first_capture',true,$4)", [run, cid, page, snap]);
    camp = (await h.as(C, "insert into wi_campaigns (competitor_id,name,in_baseline,max_discount_percentage) values ($1,'Wintersale',true,50) returning id", [cid]))[0]!.id;
    await h.as(C, "select wi_refresh_daily_metrics(current_date - 1, current_date + 1)");
    const m = (await h.as({ user: VIEWER }, "select * from wi_vw_competitor_daily"))[0]!;
    expect(m).toMatchObject({ valid_observation: true, homepage_promotion_active: true, active_campaign_count: 1, new_campaign_count: 0, luxury_message_present: false, comfort_message_present: null, new_pages_count: 0 });
    expect(Number(m.maximum_discount_percentage)).toBe(50); expect(Number(m.measurement_coverage)).toBe(0.8);
  });
  it("behoudt handmatige correcties en legt de historie vast", async () => {
    await h.as({ user: ADMIN }, "update wi_campaigns set name='Winter Sale', locked_fields='{name}' where id=$1", [camp]);
    await h.as({ token: collector }, "update wi_campaigns set name='fout', max_discount_percentage=60 where id=$1", [camp]);
    const c = (await h.as({ user: ADMIN }, "select * from wi_campaigns where id=$1", [camp]))[0]!;
    expect(c.name).toBe("Winter Sale"); expect(Number(c.max_discount_percentage)).toBe(60);
    const v = await h.as({ user: ADMIN }, "select source, action from wi_campaign_versions where campaign_id=$1 order by changed_at", [camp]);
    expect(v.map((x) => x.source)).toEqual(["collector", "manual", "collector"]);
    await h.as({ user: ADMIN }, "update wi_pages set page_type='sale', classification_source='manual' where id=$1", [page]);
    await h.as({ token: analyst }, "select wi_save_page_classification($1)", [JSON.stringify({ page_id: page, page_group: "OTHER", page_type: "unknown", confidence: "high", topics: ["Matrassen"] })]);
    expect((await h.as({ user: ADMIN }, "select page_type from wi_pages where id=$1", [page]))[0]!.page_type).toBe("sale");
  });
  it("geeft elk wachtrij-item maar een keer uit en voorkomt dubbele analyses", async () => {
    const q = `insert into wi_analysis_queue (entity_type,entity_id,content_version,analysis_type) values ('page',$1,'h','classify_page') on conflict do nothing`;
    await h.as({ token: collector }, q, [page]); await h.as({ token: collector }, q, [page]);
    const a = await h.as({ token: analyst }, "select * from wi_claim_queue(10)"), b = await h.as({ token: analyst }, "select * from wi_claim_queue(10)");
    expect([a.length, b.length]).toEqual([1, 0]);
    await h.as({ token: analyst }, "select wi_finish_queue($1,'completed')", [a[0]!.id]);
  });
  it("weigert inzichten zonder bestaand bewijs en slaat geldige op", async () => {
    const ins = (ev: unknown[]) => ({ dedupe_key: "k", title: "T", summary: "S", category: "campagne", competitor_ids: [cid], priority: "high", confidence: "medium", facts: ["f"], interpretation: "i", hypotheses: [], relevance_for_swiss_sense: "r", recommended_research: [], limitations: [], evidence: ev });
    const rep = (ev: unknown[]) => JSON.stringify({ kind: "daily", period_start: "2026-12-22", period_end: "2026-12-22", title: "Dag", summary: "s", sections: [], insights: [ins(ev)] });
    await expect(h.as({ token: analyst }, "select wi_save_report($1)", [rep([])])).rejects.toThrow(/zonder bewijs/);
    await expect(h.as({ token: analyst }, "select wi_save_report($1)", [rep([{ type: "campaign", id: ADMIN }])])).rejects.toThrow(/bestaat niet/);
    await h.as({ token: analyst }, "select wi_save_report($1)", [rep([{ type: "campaign", id: camp }])]);
    expect(await h.as({ user: VIEWER }, "select * from wi_insights")).toHaveLength(1);
  });
  it("voegt campagnes samen en splitst ze", async () => {
    const b = (await h.as({ token: collector }, "insert into wi_campaigns (competitor_id,name) values ($1,'Dubbel') returning id", [cid]))[0]!.id;
    await h.as({ token: collector }, "insert into wi_campaign_pages (campaign_id,page_id) values ($1,$2)", [b, page]);
    await h.as({ user: ADMIN }, "select wi_merge_campaigns($1,$2)", [b, camp]);
    expect(await h.as({ user: ADMIN }, "select id from wi_vw_campaign_calendar")).toEqual([{ id: camp }]);
    await h.as({ user: ADMIN }, "select wi_split_campaign($1,$2,'Los')", [camp, [page]]);
    expect(await h.as({ user: ADMIN }, "select id from wi_vw_campaign_calendar")).toHaveLength(2);
  });
});

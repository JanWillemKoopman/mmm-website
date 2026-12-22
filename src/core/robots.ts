export interface Robots { allowed(url: string): boolean; sitemaps: string[]; crawlDelay: number | null }

export function parseRobots(text: string, agent = "websiteintelligence"): Robots {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[]; delay: number | null }[] = [];
  const sitemaps: string[] = [];
  let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); const i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
    if (key === "sitemap") { sitemaps.push(val); continue; }
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [], delay: null }; groups.push(cur); }
      cur.agents.push(val.toLowerCase()); lastWasAgent = true; continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if ((key === "allow" || key === "disallow") && val) cur.rules.push({ allow: key === "allow", path: val });
    if (key === "crawl-delay" && Number(val) > 0) cur.delay = Number(val);
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.includes(a)));
  const use = own.length ? own : groups.filter((g) => g.agents.includes("*"));
  const rules = use.flatMap((g) => g.rules).map((r) => ({
    ...r, re: new RegExp("^" + r.path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\$(?!$)/g, "\\$")),
  }));
  return {
    sitemaps, crawlDelay: use.map((g) => g.delay).find((d) => d != null) ?? null,
    allowed(url) {
      const u = new URL(url), p = u.pathname + u.search;
      let best: { allow: boolean; len: number } | null = null;
      for (const r of rules) if (r.re.test(p) && (!best || r.path.length > best.len || (r.path.length === best.len && r.allow))) best = { allow: r.allow, len: r.path.length };
      return best?.allow ?? true;
    },
  };
}

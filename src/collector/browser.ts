import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { isAllowedHost, isPublicUrl } from "../core/url";
import { assertPublicHost } from "./fetcher";

export type Device = "desktop" | "mobile";
export interface BrowserRules { consent_selectors?: string[]; overlay_selectors?: string[]; wait_for?: string }
export interface Capture { status: number | null; finalUrl: string; html: string; overlay: string | null; fold?: Buffer; full?: Buffer; error?: "timeout" | "network"; message?: string }
const VIEW = { desktop: { width: 1440, height: 1000 }, mobile: { width: 390, height: 844 } };
const DECLINE = /^(alles |alle cookies )?(weigeren|afwijzen|weiger( alles| alle)?|wijs (alles )?af)\b|^(alleen |enkel )?(noodzakelijke?|functionele?)( cookies)?( accepteren| toestaan)?$|^(reject|decline)( all)?$|^doorgaan zonder/i;

export class BrowserPool {
  private browser: Browser | null = null; private contexts = new Map<string, Promise<BrowserContext>>(); private hostOk = new Map<string, Promise<boolean>>();
  constructor(private timeout: number) {}

  private async context(key: string, device: Device, domains: string[]) {
    this.browser ??= await chromium.launch();
    const id = `${key}:${device}`;
    if (!this.contexts.has(id)) this.contexts.set(id, (async () => {
      const version = this.browser!.version().split(".")[0];
      const c = await this.browser!.newContext({
        viewport: VIEW[device], locale: "nl-NL", timezoneId: "Europe/Amsterdam", colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, isMobile: device === "mobile", hasTouch: device === "mobile", serviceWorkers: "block", acceptDownloads: false,
        userAgent: `Mozilla/5.0 (${device === "mobile" ? "Linux; Android 14; Mobile" : "X11; Linux x86_64"}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version}.0.0.0 ${device === "mobile" ? "Mobile " : ""}Safari/537.36 WebsiteIntelligence/1.0`,
      });
      await c.route("**/*", async (route) => {
        const r = route.request(), u = r.url();
        if (u.startsWith("data:") || u.startsWith("blob:")) return route.continue();
        if (r.isNavigationRequest() && r.frame().parentFrame() === null && !isAllowedHost(u, domains)) return route.abort("blockedbyclient");
        if (!isPublicUrl(u) || r.resourceType() === "media") return route.abort("blockedbyclient");
        const h = new URL(u).hostname;
        if (!this.hostOk.has(h)) this.hostOk.set(h, assertPublicHost(u).then(() => true, () => false));
        return (await this.hostOk.get(h)) ? route.continue() : route.abort("blockedbyclient");
      });
      return c;
    })());
    return this.contexts.get(id)!;
  }

  async capture(key: string, url: string, device: Device, domains: string[], rules: BrowserRules, shots: { fold: boolean; full: boolean }): Promise<Capture> {
    const page = await (await this.context(key, device, domains)).newPage();
    page.on("dialog", (d) => void d.dismiss());
    try {
      const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: this.timeout }), status = res?.status() ?? null;
      if (!isAllowedHost(page.url(), domains)) return { status, finalUrl: page.url(), html: "", overlay: null, error: "network", message: "Omleiding naar niet-toegestane bestemming" };
      if (status && status >= 400) return { status, finalUrl: page.url(), html: await page.content(), overlay: null };
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      if (rules.wait_for) await page.waitForSelector(rules.wait_for, { timeout: 8000 }).catch(() => {});
      const overlay = await this.consent(page, rules);
      await page.addStyleTag({ content: "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}" }).catch(() => {});
      // Uitgestelde afbeeldingen laden door rustig te scrollen, met een vaste bovengrens.
      await page.evaluate(async () => {
        const step = innerHeight * 0.8, max = Math.min(document.documentElement.scrollHeight, 14000);
        for (let y = 0; y < max; y += step) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
        scrollTo(0, 0); await (document as any).fonts?.ready;
        await Promise.race([Promise.all([...document.images].filter((i) => !i.complete && i.getBoundingClientRect().height > 0).map((i) => new Promise((r) => { i.onload = i.onerror = r; }))), new Promise((r) => setTimeout(r, 4000))]);
      });
      await page.waitForTimeout(400);
      await page.evaluate(() => {
        for (const e of document.querySelectorAll<HTMLElement>("body section,body div,body article,body header")) {
          const r = e.getBoundingClientRect(); if (r.height > 30 && r.width > 80) { e.dataset.wiTop = String(Math.round(r.top + scrollY)); e.dataset.wiHeight = String(Math.round(r.height)); }
        }
      });
      const html = await page.content(), clipH = await page.evaluate(() => Math.min(document.documentElement.scrollHeight, 12000));
      return { status, finalUrl: page.url(), html, overlay, fold: shots.fold ? await page.screenshot({ type: "png" }) : undefined,
        full: shots.full ? await page.screenshot({ type: "png", fullPage: true, clip: { x: 0, y: 0, width: VIEW[device].width, height: Math.max(clipH, VIEW[device].height) } }) : undefined };
    } catch (e) {
      const t = (e as Error).name === "TimeoutError"; return { status: null, finalUrl: url, html: "", overlay: null, error: t ? "timeout" : "network", message: (e as Error).message.split("\n")[0] };
    } finally { await page.close().catch(() => {}); }
  }

  /** Kiest altijd voor weigeren. Lukt dat niet, dan wordt de banner alleen verborgen en wordt dat vastgelegd. */
  private async consent(page: Page, rules: BrowserRules): Promise<string | null> {
    for (const s of rules.consent_selectors ?? []) {
      const l = page.locator(s).first();
      if (await l.isVisible().catch(() => false)) { await l.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(700); if (!(await l.isVisible().catch(() => false))) return "geweigerd"; }
    }
    const btn = page.locator("button,a,[role=button]").filter({ hasText: DECLINE });
    for (let i = 0, n = Math.min(await btn.count().catch(() => 0), 5); i < n; i++) if (await btn.nth(i).isVisible().catch(() => false)) { await btn.nth(i).click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(700); return "geweigerd"; }
    return page.evaluate((extra) => {
      let hit = false;
      const list = [...extra, "[id*=cookie i]", "[class*=cookie i]", "[id*=consent i]", "[class*=consent i]"].flatMap((s) => { try { return [...document.querySelectorAll<HTMLElement>(s)]; } catch { return []; } });
      for (const e of list) { const p = getComputedStyle(e).position; if (e.offsetParent !== null || p === "fixed") if ((p === "fixed" || p === "sticky" || p === "absolute") && e.getBoundingClientRect().height > 60) { e.style.setProperty("display", "none", "important"); hit = true; } }
      if (hit) document.documentElement.style.overflow = document.body.style.overflow = "auto";
      return hit ? "verborgen" : null;
    }, rules.overlay_selectors ?? []);
  }
  async close() { await this.browser?.close(); }
}

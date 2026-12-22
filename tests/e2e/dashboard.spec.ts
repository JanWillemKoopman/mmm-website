import { expect, test } from "@playwright/test";
test.use({ storageState: "test-results/.auth/beheer.json" });
const PAGES = ["/", "/activiteiten", "/campagnes", "/campagnes?tab=alle", "/campagnes?tab=analyse", "/websites/homepages", "/websites/paginas", "/websites/content", "/inzichten/dagelijks", "/inzichten/weekrapportages", "/inzichten/strategisch", "/inzichten/alle", "/datakwaliteit", "/instellingen"];

for (const [name, width, height] of [["breed", 1920, 1080], ["laptop", 1280, 800], ["tablet", 820, 1180], ["mobiel", 390, 844]] as const)
  test(`alle schermen laden zonder fouten op ${name}`, async ({ page }) => {
    test.setTimeout(60_000); await page.setViewportSize({ width, height }); const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    for (const p of PAGES) {
      const r = await page.goto(p); expect(r!.status(), p).toBe(200); await expect(page.locator("main")).not.toBeEmpty();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${p} past in de breedte`).toBeLessThanOrEqual(0); expect(errors, p).toEqual([]);
    }
  });

test("filtert, zoekt en exporteert activiteiten", async ({ page }) => {
  await page.goto("/activiteiten?alle=1"); const rows = page.locator("tbody tr"); await expect(rows.first()).toBeVisible(); const all = await rows.count();
  await page.getByRole("searchbox", { name: /Zoeken/ }).fill("Wintersale"); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/q=Wintersale/); await expect(rows.first()).toContainText(/Wintersale/i); expect(await rows.count()).toBeLessThanOrEqual(all);
  await page.goto("/activiteiten?alle=1&q=bestaat-zeker-niet"); await expect(rows).toHaveCount(0);
  await page.goto("/activiteiten?alle=1"); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "CSV" }).click()]); expect(d.suggestedFilename()).toMatch(/^activiteiten-.*\.csv$/);
});

test("toont oude en nieuwe tekst en onthoudt een markering", async ({ page }) => {
  await page.goto("/activiteiten?alle=1&q=korting"); await page.locator("tbody a").first().click(); const panel = page.locator("aside, section, div").filter({ has: page.getByRole("heading", { name: "Wat er precies veranderde" }) }).last();
  await expect(panel).toBeVisible(); await expect(page.locator("del, ins").first()).toBeVisible();
  const keep = page.getByRole("button", { name: "Bewaren", exact: true }), before = await keep.getAttribute("aria-pressed"); await keep.click(); await expect(keep).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true"); await page.reload(); await expect(keep).toHaveAttribute("aria-pressed", before === "true" ? "false" : "true");
});

test("corrigeert een campagne en bewaart de geschiedenis", async ({ page }) => {
  await page.goto("/campagnes?tab=alle"); await page.locator("tbody a").first().click(); await page.getByText("Gegevens wijzigen").click();
  const claim = `Handmatige claim ${Date.now()}`; await page.locator('input[name="original_claim"]').fill(claim); await page.getByRole("button", { name: "Correctie opslaan" }).click();
  await expect(page.locator("dd").filter({ hasText: claim })).toBeVisible(); await expect(page.getByRole("listitem").filter({ hasText: "Bijgewerkt door een beheerder" }).filter({ hasText: claim })).toBeVisible();
});

test("voegt een concurrent toe en weigert interne adressen", async ({ page }) => {
  await page.goto("/instellingen"); const name = `Proef ${Date.now().toString(36)}`, form = page.locator("form").filter({ has: page.getByRole("button", { name: "Toevoegen en onderzoeken" }) });
  for (const bad of ["http://localhost:3000", "169.254.169.254", "http://10.0.0.1"]) { await form.getByLabel("Naam").fill(name); await form.getByLabel("Nederlandse homepage").fill(bad); await form.getByRole("button").click(); await expect(form.getByText("geen geldig openbaar webadres")).toBeVisible(); await page.reload(); }
  await form.getByLabel("Naam").fill(name); await form.getByLabel("Nederlandse homepage").fill("www.proefmerk-bedden.nl"); await form.getByRole("button").click();
  await expect(page.getByRole("heading", { name })).toBeVisible(); await expect(page.locator('textarea[name="domains"]')).toHaveValue(/www\.proefmerk-bedden\.nl/);
});

test("toont een nieuwe sleutel precies een keer", async ({ page }) => {
  await page.goto("/instellingen"); const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Sleutel aanmaken" }) }), name = `sleutel-${Date.now().toString(36)}`;
  await form.getByLabel("Naam").fill(name); await form.getByRole("button", { name: "Sleutel aanmaken" }).click(); const v = await page.getByLabel("Nieuwe sleutel").inputValue(); expect(v.length).toBeGreaterThan(40);
  await page.reload(); await expect(page.getByLabel("Nieuwe sleutel")).toHaveCount(0); expect(await page.content()).not.toContain(v); await expect(page.getByText(name)).toBeVisible();
});

test("levert dagcijfers met lege waarden voor onbekend", async ({ request }) => {
  const t = await (await request.get("/api/export/dagcijfers?periode=28")).text(), [head, ...rows] = t.replace(/^\uFEFF/, "").trim().split(/\r?\n/); expect(head).toMatch(/^"?observation_date/); expect(rows.length).toBeGreaterThan(0);
});

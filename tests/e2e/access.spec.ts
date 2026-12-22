import { expect, test } from "@playwright/test";
test.describe("zonder toegang", () => {
  test("schermen en downloads zijn afgeschermd", async ({ page, request }) => {
    for (const p of ["/", "/campagnes", "/instellingen"]) { await page.goto(p); await expect(page).toHaveURL(/\/login/); }
    for (const p of ["/api/export/paginas", "/api/shot/00000000-0000-4000-8000-000000000000"]) expect((await request.get(p)).status()).toBe(401);
  });
  test("een verkeerd wachtwoord en een account zonder toegang komen niet binnen", async ({ page }) => {
    const login = async (mail: string, pw: string) => { await page.getByLabel("E-mailadres").fill(mail); await page.getByLabel("Wachtwoord").fill(pw); await page.getByRole("button", { name: "Inloggen" }).click(); };
    await page.goto("/login"); await login("beheer@example.test", "fout-wachtwoord"); await expect(page.getByText("klopt niet")).toBeVisible();
    await login("buiten@example.test", process.env.E2E_PASSWORD!); await expect(page.getByText("geen toegang tot Website Intelligence")).toBeVisible(); await page.goto("/campagnes"); await expect(page).toHaveURL(/\/login/);
  });
});
test.describe("alleen lezen", () => {
  test.use({ storageState: "test-results/.auth/lezer.json" });
  test("ziet gegevens maar geen beheer", async ({ page }) => {
    await page.goto("/instellingen"); await expect(page.getByText("Je hebt leesrechten")).toBeVisible();
    await expect(page.getByRole("button", { name: "Toevoegen en onderzoeken" })).toHaveCount(0); await expect(page.getByRole("heading", { name: "Sleutels voor automatisering" })).toHaveCount(0);
    await page.goto("/campagnes?tab=alle"); await expect(page.getByText("Campagne handmatig toevoegen")).toHaveCount(0); await page.locator("tbody a").first().click();
    await expect(page.getByRole("heading", { name: "Gegevens" })).toBeVisible(); await expect(page.getByRole("heading", { name: "Corrigeren" })).toHaveCount(0);
  });
});

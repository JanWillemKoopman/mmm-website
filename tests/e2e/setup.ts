import { expect, test } from "@playwright/test";
if (!/127\.0\.0\.1|localhost/.test(process.env.SUPABASE_URL ?? "")) throw new Error("Schermtests draaien alleen tegen de lokale teststapel, nooit tegen echte waarnemingen.");
for (const who of ["beheer", "lezer"]) test(`inloggen als ${who}`, async ({ page }) => {
  await page.goto("/"); await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("E-mailadres").fill(`${who}@example.test`); await page.getByLabel("Wachtwoord").fill(process.env.E2E_PASSWORD!); await page.getByRole("button", { name: "Inloggen" }).click();
  await expect(page.getByRole("heading", { name: "Overzicht" })).toBeVisible(); await page.context().storageState({ path: `test-results/.auth/${who}.json` });
});

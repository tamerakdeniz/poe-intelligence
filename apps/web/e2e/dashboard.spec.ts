import { test, expect } from "@playwright/test";
import { sample, encode } from "../tests/sample";
import { existsSync } from "node:fs";
test("import → geçmiş → ekipman → kayıt", async ({ page }) => {
  const real = existsSync("../../fixtures/wynxus-pob-import.txt");
  page.on("pageerror", (e) => console.log(e.message));
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 15000 });
  await page.goto("/");
  await expect(page.getByText("Build içe aktar")).toBeVisible({
    timeout: 30000,
  });
  if (real) await click("WynxuS dosyasını yükle");
  else {
    await page.locator("textarea").fill(encode(sample));
    await click("İçe aktar");
  }
  await expect(page.getByText("Son aktarım", { exact: false })).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByRole("heading", { name: "Dirençler" })).toBeVisible();
  if (real) {
    await page.locator(".legion summary").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".support").first()).toContainText(
      "Meat Shield II",
    );
  }
  await page.screenshot({ path: "/tmp/poe-overview.png", fullPage: true });
  await click("Ekipman");
  await expect(page.locator(".relicName h2")).toContainText(
    real ? "Hypnotic Crack" : "Örnek",
  );
  if (real) {
    await page
      .getByRole("button", { name: /Jewel #29123 ·/ })
      .first()
      .click();
    await expect(page.locator(".relicName h2")).toHaveText("Cataclysm Shine");
    await click("Pasif ağacı");
    await page.getByLabel("Düğüm ara").fill("29123");
    await expect(page.locator(".nodes span")).toHaveCount(1);
  }
  await click("Demirhane");
  await page.locator("textarea").fill("+10 to maximum Life");
  await expect(page.getByText(/estimated/)).toBeVisible();
  await click("Build aktar");
  await page.locator("textarea").fill(encode(sample.replace("42", "44")));
  await click("İçe aktar");
  await expect(page.getByText(/Seviye 44/)).toBeVisible();
  await click("Kronikler");
  await click("Karşılaştır");
  await expect(page.getByText(/Δ/).first()).toBeVisible();
  await click("Demirhane");
  await click("Envanter");
  await page.getByPlaceholder("Ad", { exact: true }).fill("E2E Test");
  await click("Kaydet");
  await expect(page.getByText("E2E Test")).toBeVisible();
  await click("Pazar");
  await click("Takip listesi");
  await click("Kaydet");
  await expect(page.getByText("Soul Core of Tacati")).toBeVisible();
  await click("Sürgün");
  await page.route("**/api/workspace?view=history*", (r) => r.abort());
  await page.reload();
  await expect(page.getByText(/salt okunur/)).toBeVisible();
});
test("mobil görünüm ve erişim", async ({ page, request }) => {
  const r = await request.get("/api/v1/characters");
  expect(r.status()).toBe(401);
  expect(r.headers()["cache-control"]).toContain("no-store");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Build aktar" })).toBeVisible();
  await page.getByRole("button", { name: "Menü" }).click();
  await expect(page.getByRole("button", { name: "Karakterler" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Menü" })).toBeFocused();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("arşiv dizini, erişilebilirlik ve altı ekran genişliği", async ({
  page,
}) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Build aktar" })).toBeVisible();
  if (await page.getByText("Build içe aktar").isVisible()) {
    await page.locator("textarea").fill(encode(sample));
    await page.getByRole("button", { name: "İçe aktar", exact: true }).click();
  }
  await expect(page.locator(".vitals")).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations.map((x) => x.id)).toEqual([]);
  for (const width of [1920, 1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Menü" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Ekipman" })
    .click();
  await expect(page.locator(".inspector")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

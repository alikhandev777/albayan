import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home exposes both business lines, a visible Request a Quote and a skip link", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Browse Lab Products" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore Furniture" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Request a Quote" }).first()).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
});

test("search zero-results offers 'Send us your item code' (never a dead end)", async ({ page }) => {
  await page.goto("/en/products?q=zz-no-such-item-9999");
  await expect(page.getByRole("link", { name: "Send us your item code" })).toBeVisible();
  await page.getByRole("link", { name: "Send us your item code" }).click();
  await expect(page).toHaveURL(/\/en\/quote\?type=LAB_PRODUCTS&code=zz-no-such-item-9999/);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Full name").fill("Manual Item");
  await page.getByLabel("City").fill("Jeddah");
  await page.getByLabel(/Email/).fill("manual@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Product name or code")).toHaveValue("zz-no-such-item-9999"); // prefilled manual row
});

test("Arabic stays unavailable until the business approves it", async ({ page }) => {
  const res = await page.goto("/ar");
  expect(res?.status()).toBe(404);
  await page.goto("/en");
  await expect(page.getByRole("link", { name: /العربية/ })).toHaveCount(0); // no language switch is offered
});

test("no public prices, checkout or payment language anywhere on key pages", async ({ page }) => {
  for (const path of ["/en", "/en/lab-products", "/en/products/demo-beaker", "/en/quote"]) {
    await page.goto(path);
    const body = (await page.locator("body").innerText()).toLowerCase();
    for (const banned of ["buy now", "checkout", "add to cart", "pay now", "sar ", "$"]) expect(body, `${path} contains "${banned}"`).not.toContain(banned);
  }
});

for (const path of ["/en", "/en/lab-products", "/en/products/demo-beaker", "/en/brands/borosil", "/en/furniture/laboratory-furniture", "/en/quote", "/en/contact"]) {
  test(`accessibility (axe, WCAG A/AA): ${path}`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
  });
}

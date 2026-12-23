import { expect, test } from "@playwright/test";

const PDF = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(400, 0x20)]);

test("catalogue product -> quote list -> contact -> upload -> submit -> reference", async ({ page }) => {
  await page.goto("/en/products/demo-beaker");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("beaker");

  // A product with options cannot be added until one is chosen.
  await page.getByRole("button", { name: "Add to Quote" }).click();
  await expect(page.getByText("Choose an option before adding to your quote.")).toBeVisible();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Add to Quote" }).click();
  await expect(page.getByText("Added to your quote list")).toBeVisible();
  await expect(page.getByRole("link", { name: /Quote list, 1 items/ })).toBeVisible();

  await page.goto("/en/quote");
  await page.getByRole("button", { name: "Continue" }).click(); // type -> contact
  await expect(page.getByRole("heading", { name: /Your details/ })).toBeFocused();

  // Validation: nothing entered yet.
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("This field is required.").first()).toBeVisible();

  await page.getByLabel("Full name").fill("E2E Buyer");
  await page.getByLabel("City").fill("Jeddah");
  await page.getByLabel(/Phone or WhatsApp/).fill("0551234567");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("link", { name: "[DEMO] Griffin beaker" })).toBeVisible(); // catalogue line preserved with its variant
  await expect(page.getByText("[DEMO] Variant A")).toBeVisible();
  await page.getByRole("button", { name: "Add another item" }).click();
  await page.getByLabel("Product name or code").fill("Pipette tips 200 uL");

  await page.locator('input[type="file"]').setInputFiles({ name: "my list.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(page.getByText(/Uploaded/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // Consent is required.
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("You must accept to send your request.")).toBeVisible();
  await page.getByLabel(/I agree that Albayan may use/).check();
  await page.getByRole("button", { name: "Send request" }).click();

  await expect(page).toHaveURL(/\/en\/quote\/success\?ref=AB-RFQ-\d{4}-\d{6}/);
  await expect(page.getByText(/AB-RFQ-\d{4}-\d{6}/)).toBeVisible();
  await expect(page.getByText("Your enquiry has reached our sales team.")).toBeVisible();
  // The basket is cleared only after confirmed success.
  await page.goto("/en/quote");
  await expect(page.getByRole("link", { name: "Quote list" })).toBeVisible();
});

test("a failed submission keeps every entered value and a retry does not duplicate", async ({ page }) => {
  await page.goto("/en/quote?type=EQUIPMENT_SERVICE");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Full name").fill("Retry Person");
  await page.getByLabel("City").fill("Riyadh");
  await page.getByLabel(/Email/).fill("retry@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Equipment type").fill("Autoclave");
  await page.getByLabel("What is the issue?").fill("Does not reach temperature");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel(/I agree that Albayan may use/).check();

  let calls = 0;
  const keys = new Set<string>();
  await page.route("**/api/v1/rfqs", async (route) => {
    calls++;
    keys.add(route.request().headers()["idempotency-key"] ?? "");
    if (calls === 1) return route.abort("failed"); // simulated network failure on the first attempt
    return route.continue();
  });
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText(/Your details are kept/)).toBeVisible();
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page).toHaveURL(/quote\/success\?ref=AB-RFQ-/);
  expect(calls).toBe(2);
  expect(keys.size).toBe(1); // same payload => same Idempotency-Key on retry
});

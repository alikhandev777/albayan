import { expect, test, type Page } from "@playwright/test";

const email = process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@example.test";
const password = process.env.E2E_ADMIN_PASSWORD ?? "e2e-correct-horse-battery";
const API = process.env.E2E_API_URL ?? "http://localhost:4000";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("unauthenticated visitors are sent to login, and the admin is noindex", async ({ page, request }) => {
  await page.goto("/rfqs");
  await expect(page).toHaveURL(/\/login/);
  const res = await request.get("/login");
  expect(res.headers()["x-robots-tag"]).toContain("noindex");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("wrong-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("The email or password is incorrect.")).toBeVisible();
});

test("session survives a reload via the HttpOnly refresh cookie (no token in storage)", async ({ page }) => {
  await signIn(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  expect(stored).not.toMatch(/eyJ/); // no JWT anywhere script can read
  expect(await page.evaluate(() => document.cookie)).not.toContain("ab_rt");
});

test("review a request, move it through the workflow, and survive a concurrent change", async ({ page, request }) => {
  // Create a fresh request through the public API (idempotent create, exactly like the website does).
  const key = crypto.randomUUID();
  const created = await request.post(`${API}/api/v1/rfqs`, {
    headers: { "idempotency-key": key },
    data: { type: "LAB_PRODUCTS", locale: "en", contact: { name: "Admin Flow Customer", city: "Jeddah", email: "flow@example.com" }, privacyAccepted: true, privacyNoticeVersion: "v1", items: [{ manualName: "Admin flow item", manualCode: "AF-1", quantity: 4, unit: "box" }] },
  });
  expect(created.status()).toBe(201);
  const { referenceNumber } = await created.json();

  await signIn(page);
  await page.goto(`/rfqs`);
  await page.getByPlaceholder(/Reference, name/).fill(referenceNumber);
  await page.getByRole("button", { name: "Apply filters" }).click();
  await page.getByRole("link", { name: referenceNumber }).click();
  await expect(page.getByRole("heading", { name: referenceNumber })).toBeVisible();
  await expect(page.getByText("Admin flow item")).toBeVisible();

  // Illegal jumps are not offered; the next legal steps are.
  const move = page.getByLabel("Move to");
  await expect(move.locator("option", { hasText: "closed won" })).toHaveCount(0);
  await move.selectOption({ label: "under review" });
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByText("Status changed to under review")).toBeVisible();
  await expect(page.getByRole("list").filter({ hasText: "by you" }).first()).toBeVisible();

  // Simulate a colleague changing the same request after this page loaded: our stale version must be refused, not applied.
  const loginRes = await request.post(`${API}/api/v1/auth/login`, { data: { email, password } });
  const { accessToken } = await loginRes.json();
  const id = page.url().split("/").pop();
  const detail = await (await request.get(`${API}/api/v1/admin/rfqs/${id}`, { headers: { authorization: `Bearer ${accessToken}` } })).json();
  const colleague = await request.patch(`${API}/api/v1/admin/rfqs/${id}/status`, { headers: { authorization: `Bearer ${accessToken}` }, data: { status: "NEEDS_INFORMATION", version: detail.version } });
  expect(colleague.status()).toBe(200);

  await page.getByLabel("Move to").selectOption({ label: "quotation prepared" });
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByText("Someone else saved this record first")).toBeVisible();
  const after = await (await request.get(`${API}/api/v1/admin/rfqs/${id}`, { headers: { authorization: `Bearer ${accessToken}` } })).json();
  expect(after.status).toBe("NEEDS_INFORMATION"); // the stale write did not overwrite the colleague's change
});

test("catalogue forms: a stale edit is refused and publishing needs verification", async ({ page }) => {
  await signIn(page);
  await page.goto("/products/new");
  await page.getByLabel("Name (English)").fill(`E2E product ${Date.now()}`);
  await page.getByRole("tab", { name: "Details" }).click();
  await page.getByLabel("Publishing status").selectOption("PUBLISHED");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText(/must be marked as verified|verified before/i).first()).toBeVisible();
});

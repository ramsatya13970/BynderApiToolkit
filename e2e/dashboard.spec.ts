import { expect, test } from "@playwright/test";

test("navigates dashboard pages without exposing token inputs", async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/api/analytics/overview")) {
      return route.fulfill({ json: { metrics: {}, timeSeries: [], availableRange: { earliest: null, latest: null }, lastSuccessfulSync: null, partialDataWarnings: [] } });
    }
    if (url.endsWith("/api/capabilities")) return route.fulfill({ json: [] });
    if (url.endsWith("/api/connection")) return route.fulfill({ json: { domain: "https://tenant.bynder.com", tokenValid: true, scopesDetectionMethod: "Verified by GET probes" } });
    return route.fulfill({ json: [] });
  });
  await page.goto("/");
  await expect(page.getByText("Analytics Dashboard")).toBeVisible();
  await page.getByRole("link", { name: "Connection" }).click();
  await expect(page.getByRole("heading", { name: "Connection and capabilities" })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(page.getByText(/BYNDER_API_TOKEN/i)).toHaveCount(0);
});

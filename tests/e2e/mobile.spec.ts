import { expect, test } from "@playwright/test";

const PAGES = ["/", "/concepts/", "/concepts/chaos-theory/", "/concepts/complexity-theory/", "/domains/network-science/", "/researchers/", "/history/", "/originators/", "/graph/", "/simulations/game-of-life/", "/simulations/network-contagion/", "/simulations/cascading-failures/", "/simulations/minority-game/", "/simulations/percolation/", "/learning/network-science/", "/resources/", "/about/"];

test.describe("mobile layout", () => {
  for (const path of PAGES) {
    test(`${path} has no horizontal overflow`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test("navigation menu opens, navigates and closes", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Primary", exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const menu = page.getByRole("navigation", { name: "Primary mobile" });
    await expect(menu.getByRole("link")).toHaveCount(11);
    await menu.getByRole("link", { name: "Learning Paths" }).click();
    await expect(page).toHaveURL(/\/learning\/$/);
    await expect(menu).toBeHidden();
  });

  test("search opens from the header and domain filter works as a select", async ({ page }) => {
    await page.goto("/concepts/");
    await page.getByLabel("Filter by domain").selectOption("urban-complexity");
    await expect(page.getByTestId("atlas-count")).toContainText("of 20 concepts in Urban Complexity");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

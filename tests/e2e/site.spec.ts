import { expect, test, type Page } from "@playwright/test";

/** Fails the test if the page logs an error or a same-site request fails. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("localhost")) errors.push(`http ${r.status()}: ${r.url()}`);
  });
  return errors;
}

const ROUTES = [
  ["/", "Complexity Atlas"],
  ["/concepts/", "Concept Atlas"],
  ["/domains/", "Scientific Domains"],
  ["/researchers/", "Researchers"],
  ["/history/", "History"],
  ["/originators/", "Concept Originators"],
  ["/graph/", "Knowledge Graph"],
  ["/simulations/", "Simulation Laboratory"],
  ["/learning/", "Learning Paths"],
  ["/resources/", "Research Resources"],
  ["/about/", "About Complexity Atlas"],
  ["/search/", "Search"],
] as const;

test.describe("routes", () => {
  for (const [path, heading] of ROUTES) {
    test(`${path} renders without errors`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      await expect(page.locator("main")).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });
  }

  test("primary navigation reaches every section", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary", exact: true });
    await expect(nav.getByRole("link")).toHaveCount(11);
    await nav.getByRole("link", { name: "Researchers" }).click();
    await expect(page).toHaveURL(/\/researchers\/$/);
    await expect(nav.getByRole("link", { name: "Researchers" })).toHaveAttribute("aria-current", "page");
  });

  test("unknown routes show the 404 page", async ({ page }) => {
    const response = await page.goto("/concepts/not-a-real-concept/");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("not in the atlas");
  });
});

test.describe("homepage", () => {
  test("shows statistics computed from the dataset and only existing featured concepts", async ({ page }) => {
    await page.goto("/");
    const stats = page.getByTestId("home-stat");
    await expect(stats).toHaveCount(5);
    await expect(stats.nth(0)).toContainText("889");
    await expect(stats.nth(1)).toContainText("31");
    await expect(stats.nth(2)).toContainText("582");
    await expect(stats.nth(3)).toContainText("698");
    await expect(stats.nth(4)).toContainText("747");
    await expect(page.getByText("Illustrative network")).toBeVisible();
    const featured = page.locator("section", { has: page.getByRole("heading", { name: "Featured concepts" }) });
    await expect(featured.getByRole("link", { name: "Emergence", exact: true })).toBeVisible();
    await expect(featured.getByRole("link", { name: "Network Science", exact: true })).toHaveCount(0);
    await page.getByRole("link", { name: "Explore Concepts" }).click();
    await expect(page).toHaveURL(/\/concepts\/$/);
  });
});

test.describe("concept atlas", () => {
  test("paginates 24 per page, filters by domain, searches and sorts via the URL", async ({ page }) => {
    await page.goto("/concepts/");
    const cards = page.getByTestId("atlas-grid").locator("article");
    await expect(cards).toHaveCount(24);
    await expect(page.getByTestId("atlas-count")).toContainText("1–24 of 889");
    await expect(cards.first()).toContainText("Complexity Theory");

    await page.getByRole("button", { name: "Page 2" }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId("atlas-count")).toContainText("25–48 of 889");

    await page.getByTestId("atlas-sort").selectOption("za");
    await expect(page).toHaveURL(/sort=za/);
    await expect(cards.first()).toContainText("Zipf's Law");

    await page.getByRole("button", { name: /Network Science/ }).click();
    await expect(page).toHaveURL(/domain=network-science/);
    await expect(page.getByTestId("atlas-count")).toContainText("of 49 concepts in Network Science");

    await page.getByTestId("atlas-search").fill("small world");
    await expect(cards).toHaveCount(1);
    await expect(page).toHaveURL(/q=small\+world/);
  });

  test("restores state from a shared URL", async ({ page }) => {
    await page.goto("/concepts/?domain=resilience-science&sort=az");
    await expect(page.getByTestId("atlas-count")).toContainText("of 15 concepts in Resilience Science");
    await expect(page.getByTestId("atlas-grid").locator("article").first()).toContainText("Adaptability");
  });

  test("concept page groups repeated entries and shows provenance", async ({ page }) => {
    await page.goto("/concepts/coevolution/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Coevolution");
    await expect(page.getByRole("list", { name: "Scientific domains" }).first().getByRole("link")).toHaveCount(3);
    await expect(page.locator("#sources tbody tr")).toHaveCount(3);
    await expect(page.locator("#definition").getByTestId("editorial-summary")).toContainText("Editorial summary · unverified");
    await expect(page.locator("#origin")).toContainText("Paul Ehrlich & Peter Raven (1964)");
    await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/concepts\/coevolution\/$/);
  });

  test("concept page shows an editorial summary, an attributed Wikipedia excerpt, diagrams and originator links", async ({ page }) => {
    await page.goto("/concepts/complexity-theory/");
    const definition = page.locator("#definition");
    await expect(definition.getByTestId("editorial-summary")).toContainText("A complex system is made of many components");
    const excerpt = definition.getByTestId("wikipedia-excerpt");
    await expect(excerpt).toContainText("From Wikipedia — “Complex system”");
    await expect(excerpt.getByRole("link", { name: /CC BY-SA 4\.0/ })).toHaveAttribute("rel", "noopener noreferrer");
    await expect(definition.getByTestId("canonical-diagram").getByRole("img")).toBeVisible();
    await expect(page.getByTestId("concept-map")).toContainText("Warren Weaver");
    const people = page.getByTestId("originator-people");
    await expect(people.getByRole("link", { name: /Wikipedia: Herbert A\. Simon/ })).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Herbert_A._Simon");
    await people.getByRole("link", { name: "Herbert Simon", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Herbert Simon");
  });

  test("a corrected Wikipedia link keeps the recorded link visible", async ({ page }) => {
    await page.goto("/concepts/complexity-theory/");
    const correction = page.getByTestId("link-correction");
    await expect(correction.getByRole("link", { name: /Complex system/ })).toHaveAttribute("href", "https://en.wikipedia.org/wiki/Complex_system");
    await expect(correction).toContainText("disambiguation page");
    await expect(page.getByRole("link", { name: /wiki\/Complexity_theory/ })).toBeVisible();
  });

  test("a concept grounded in its originating work cites it without quoting it", async ({ page }) => {
    await page.goto("/concepts/threshold-models/");
    const definition = page.locator("#definition");
    await expect(definition.getByTestId("editorial-summary")).toContainText("originating work cited below");
    await expect(definition.getByTestId("wikipedia-excerpt")).toHaveCount(0);
    const citation = definition.getByTestId("source-citation");
    await expect(citation).toContainText("Mark Granovetter (1978)");
    await expect(citation).toContainText("American Journal of Sociology");
    await expect(citation).toContainText("not reproduced here");
    const link = citation.getByRole("link", { name: /Threshold Models of Collective Behavior/ });
    await expect(link).toHaveAttribute("href", "https://doi.org/10.1086/226707");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    await expect(page.getByTestId("originator-people").getByRole("link", { name: /Wikipedia: Mark Granovetter/ })).toBeVisible();
  });

  test("a source-based concept with no recorded link still offers a Wikipedia search", async ({ page }) => {
    await page.goto("/concepts/map-equation/");
    await expect(page.getByTestId("source-citation")).toContainText("Martin Rosvall");
    await expect(page.getByRole("link", { name: /search Wikipedia for “Map Equation”/ })).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("a concept without verified content still says so", async ({ page }) => {
    await page.goto("/concepts/weighted-graphs/");
    await expect(page.locator("#definition")).toContainText("Awaiting verified content");
    await expect(page.getByTestId("concept-map")).toBeVisible();
  });

  test("concept page links to researchers, history and simulations", async ({ page }) => {
    await page.goto("/concepts/chaos-theory/");
    await expect(page.locator("#researchers")).toContainText("Edward Lorenz");
    await expect(page.locator("#history").getByTestId("history-card")).toHaveCount(5);
    await expect(page.locator("#simulations").getByRole("link", { name: /Lorenz attractor/ })).toBeVisible();
    await page.locator("#researchers").getByRole("link", { name: "Edward Lorenz" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Edward Lorenz");
  });
});

test.describe("supplement", () => {
  test("atlas filters by source and labels supplement concepts", async ({ page }) => {
    await page.goto("/concepts/");
    await page.getByTestId("atlas-source").selectOption("supplement");
    await expect(page).toHaveURL(/source=supplement/);
    await expect(page.getByTestId("atlas-count")).toContainText("of 462 concepts from the supplement");
    const cards = page.getByTestId("atlas-grid").locator("article");
    await expect(cards.first()).toContainText("Synergetics");
    await expect(cards.first().getByTestId("supplement-badge")).toBeVisible();
    await page.getByTestId("atlas-source").selectOption("workbook");
    await expect(page.getByTestId("atlas-count")).toContainText("of 427 concepts from the workbook");
    await expect(page.getByTestId("atlas-grid").getByTestId("supplement-badge")).toHaveCount(0);
  });

  test("supplement concept page states its origin and shows supplement provenance", async ({ page }) => {
    await page.goto("/concepts/game-theory/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Game Theory");
    await expect(page.getByText("This concept is not in the source workbook")).toBeVisible();
    await expect(page.locator("#origin")).toContainText("John von Neumann (1928)");
    await expect(page.locator("#sources tbody tr").first()).toContainText("Supplement · concepts.csv · row");
    await expect(page.locator("#definition").getByTestId("editorial-summary")).toContainText("Editorial summary · unverified");
    await expect(page.locator("#definition").getByTestId("wikipedia-excerpt")).toContainText("Game theory");
    await expect(page.locator("#researchers")).toContainText("Oskar Morgenstern");
  });

  test("workbook concept pages carry no supplement label", async ({ page }) => {
    await page.goto("/concepts/coevolution/");
    await expect(page.getByText("This concept is not in the source workbook")).toHaveCount(0);
    await expect(page.locator("#sources")).not.toContainText("Supplement ·");
  });

  test("researcher pages distinguish workbook profiles, supplement profiles and supplement-only people", async ({ page }) => {
    await page.goto("/researchers/alan-turing/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Alan Turing");
    await expect(page.getByText("This person is not in the source workbook")).toBeVisible();
    await page.goto("/researchers/henri-poincare/");
    await expect(page.getByText("The workbook names this person only on its map")).toBeVisible();
    await expect(page.locator("#history").getByTestId("history-card")).toHaveCount(2);
    await page.goto("/researchers/george-cowan/");
    await expect(page.locator("#contribution")).toContainText("Founded the Santa Fe Institute in 1984");
    await expect(page.locator("#contribution")).not.toContainText("supplement");
  });
});

test.describe("domains", () => {
  test("lists all 31 domains, workbook domains first, and opens a domain page", async ({ page }) => {
    await page.goto("/domains/");
    const items = page.locator("main ol.grid > li");
    await expect(items).toHaveCount(31);
    await expect(items.first()).toContainText("Foundations of Complex Systems");
    await expect(items.nth(25)).toContainText("Advanced Networks and Information");
    await expect(items.nth(25).getByTestId("supplement-badge")).toHaveCount(0);
    await expect(items.last()).toContainText("Institutions and Landmark Works");
    await expect(items.last().getByTestId("supplement-badge")).toBeVisible();
    await items.nth(2).getByRole("link").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Network Science");
    await expect(page.locator("#concepts article")).toHaveCount(49);
    await page.getByLabel("Search concepts in this domain").fill("graph");
    await expect(page.locator("#concepts article").first()).toContainText("Graph");
  });
});

test.describe("researchers", () => {
  test("searches by name and filters by group", async ({ page }) => {
    await page.goto("/researchers/");
    await expect(page.getByTestId("researcher-count")).toContainText("of 680 people");
    await page.getByTestId("researcher-group").selectOption("Safety and socio-technical systems");
    await expect(page.getByTestId("researcher-count")).toContainText("of 23 people");
    await expect(page).toHaveURL(/group=Safety/);
    await page.getByTestId("researcher-search").fill("leveson");
    await expect(page.locator("main article")).toHaveCount(1);
    await page.getByRole("link", { name: "Nancy Leveson" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nancy Leveson");
    await expect(page.getByText("People · row")).toBeVisible();
  });

  test("similar names are flagged, not merged", async ({ page }) => {
    await page.goto("/researchers/charles-bennett/");
    await expect(page.getByText("kept separate and not assumed to be the same person")).toBeVisible();
    await expect(page.getByRole("link", { name: "Charles H. Bennett" })).toBeVisible();
  });
});

test.describe("history and originators", () => {
  test("history filters by track, era and search", async ({ page }) => {
    await page.goto("/history/");
    await expect(page.getByTestId("history-count")).toHaveText("698 of 698 historical contributions");
    await page.getByTestId("history-track").selectOption("1-mathematics");
    await expect(page.getByTestId("history-count")).toContainText("73 of 698");
    await page.getByTestId("history-era").selectOption("1980s");
    await expect(page).toHaveURL(/track=1-mathematics.*era=1980s/);
    await page.getByTestId("history-search").fill("butterfly");
    await expect(page.getByTestId("history-card")).toHaveCount(1);
    await expect(page.getByTestId("history-card")).toContainText("Edward Lorenz");
    await expect(page.getByTestId("history-card")).toContainText("Map era · 1980s");
  });

  test("a record link highlights that contribution", async ({ page }) => {
    await page.goto("/history/?record=hist-r14");
    await expect(page.locator("#hist-r14")).toBeInViewport();
    await expect(page.locator("#hist-r14")).toContainText("Lorenz Attractor / Butterfly Effect");
  });

  test("originators can be searched by concept and by originator", async ({ page }) => {
    await page.goto("/originators/");
    await expect(page.getByTestId("originator-count")).toContainText("of 747 originator records");
    await page.getByTestId("originator-person-search").fill("Poincaré");
    await expect(page.getByTestId("originator-card").first()).toContainText("Poincaré");
    await page.getByTestId("originator-concept-search").fill("Chaos Theory");
    await expect(page.getByTestId("originator-card")).toHaveCount(1);
    await expect(page.getByTestId("originator-card")).toContainText("Concept Originators · row 36");
  });
});

test.describe("global search", () => {
  test("opens with the keyboard shortcut, groups results and navigates with the keyboard", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("ControlOrMeta+k");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("combobox").fill("autopoiesis");
    await expect(dialog.getByRole("option").first()).toContainText("Autopoiesis");
    await expect(dialog.locator("mark").first()).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/concepts\/autopoiesis\/$/);
  });

  test("search page reads the query and type filter from the URL and tolerates typos", async ({ page }) => {
    await page.goto("/search/?q=cybernetcs&type=concept");
    await expect(page.getByTestId("search-result").first()).toContainText("Cybernetics");
    await expect(page.getByRole("button", { name: "Concepts" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Researchers" }).click();
    await expect(page).toHaveURL(/type=concept%2Cresearcher|type=concept,researcher/);
  });
});

test.describe("knowledge graph", () => {
  test("loads a local neighbourhood, expands with depth, resets and exports", async ({ page }) => {
    await page.goto("/graph/");
    const status = page.getByTestId("graph-status");
    await expect(status).toContainText(/\d+ nodes · \d+ links shown/);
    const canvas = page.getByTestId("graph-canvas");
    expect((await canvas.boundingBox())?.height ?? 0).toBeGreaterThan(300);
    await expect(canvas.locator("canvas").first()).toBeAttached();
    const before = Number((await status.textContent())?.match(/(\d+) nodes/)?.[1]);
    expect(before).toBeGreaterThan(1);
    expect(before).toBeLessThan(400);

    await page.getByTestId("graph-depth").fill("2");
    await expect.poll(async () => Number((await status.textContent())?.match(/(\d+) nodes/)?.[1])).toBeGreaterThan(before);
    await expect(page.getByTestId("graph-details")).toContainText("Emergence");
    await expect(page.getByTestId("graph-node-list").getByRole("button").first()).toBeVisible();

    const download = page.waitForEvent("download");
    await page.getByTestId("graph-export").click();
    expect((await download).suggestedFilename()).toMatch(/\.json$/);

    await page.getByTestId("graph-reset").click();
    await expect.poll(async () => Number((await status.textContent())?.match(/(\d+) nodes/)?.[1])).toBe(before);
  });

  test("focuses a node from the URL and shows provenance for its links", async ({ page }) => {
    await page.goto("/graph/?focus=person-edward-lorenz");
    const details = page.getByTestId("graph-details");
    await expect(details).toContainText("Edward Lorenz");
    await expect(details).toContainText("Direct from workbook");
    await expect(details).toContainText("Map Originators · row 14");
  });

  test("node search refocuses the graph", async ({ page }) => {
    await page.goto("/graph/");
    await expect(page.getByTestId("graph-status")).toContainText("nodes");
    await page.getByTestId("graph-search").fill("Cybernetics");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("graph-details")).toContainText("Cybernetics");
  });
});

test.describe("simulation laboratory", () => {
  test("lists all twenty implemented simulations and no planned section", async ({ page }) => {
    await page.goto("/simulations/");
    await expect(page.getByTestId("simulation-link")).toHaveCount(20);
    await expect(page.locator("#planned")).toHaveCount(0);
  });

  const counterValue = async (page: Page) => Number(((await page.getByTestId("sim-counter").first().textContent()) ?? "").match(/(\d+)\D*$/)?.[1]);

  for (const slug of [
    "game-of-life", "lorenz-attractor", "boids", "logistic-map", "network-contagion",
    "kuramoto-synchronization", "predator-prey", "schelling-segregation", "reaction-diffusion", "ising-model",
    "sandpile", "watts-strogatz", "barabasi-albert", "cascading-failures", "evolutionary-games",
    "nk-landscapes", "percolation", "innovation-diffusion", "artificial-life", "minority-game",
  ]) {
    test(`${slug} runs and advances`, async ({ page }) => {
      const errors = watchErrors(page);
      await page.goto(`/simulations/${slug}/`);
      await expect(page.getByTestId(`simulation-${slug}`)).toBeVisible();
      const box = await page.getByTestId("sim-canvas").first().boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(200);
      expect(box?.height ?? 0).toBeGreaterThan(100);
      const start = page.getByTestId("sim-start");
      if (slug === "game-of-life") await page.getByTestId("sim-random").click();
      if ((await start.textContent())?.includes("Start")) await start.click();
      await expect(start).toContainText("Pause");
      const first = await counterValue(page);
      await expect.poll(() => counterValue(page), { timeout: 10_000 }).toBeGreaterThan(first);
      await start.click();
      await expect(start).toContainText("Start");
      await expect(page.locator("#assumptions li").first()).toBeVisible();
      await expect(page.locator("#limitations li").first()).toBeVisible();
      await expect(page.locator("#parameters tbody tr").first()).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("Game of Life steps one generation at a time and can be edited", async ({ page }) => {
    await page.goto("/simulations/game-of-life/");
    const counter = page.getByTestId("sim-counter").first();
    await page.getByTestId("sim-reset").click();
    await expect(counter).toContainText("0");
    const canvas = page.getByTestId("sim-canvas").first();
    const box = (await canvas.boundingBox())!;
    for (const dx of [-1, 0, 1]) await page.mouse.click(box.x + box.width / 2 + dx * (box.width / 64), box.y + box.height / 2);
    await expect(page.getByTestId(`simulation-game-of-life`)).toContainText(/Population\s*3|3\s*live/i);
    await page.getByTestId("sim-step").click();
    await expect(counter).toContainText("1");
    await expect(page.getByTestId(`simulation-game-of-life`)).toContainText(/Population\s*3|3\s*live/i);
  });
});

test.describe("simulation behaviour", () => {
  const statNumber = async (page: Page, id: string) => Number(((await page.getByTestId(id).textContent()) ?? "").replace(/[^\d.-]/g, ""));

  test("Kuramoto: strong coupling raises the order parameter", async ({ page }) => {
    await page.goto("/simulations/kuramoto-synchronization/");
    const slider = page.getByRole("slider", { name: "Coupling strength K" });
    await slider.fill("6");
    const start = page.getByTestId("sim-start");
    if ((await start.textContent())?.includes("Start")) await start.click();
    await expect.poll(() => statNumber(page, "sim-order"), { timeout: 15_000 }).toBeGreaterThan(0.8);
  });

  test("Percolation: filling the lattice produces a spanning cluster", async ({ page }) => {
    await page.goto("/simulations/percolation/");
    await expect(page.getByTestId("sim-spans")).toHaveText("No");
    await page.getByRole("slider", { name: "Occupation probability p" }).fill("0.8");
    await expect(page.getByTestId("sim-spans")).toHaveText("Yes");
    await page.getByTestId("sim-reset").click();
    await expect(page.getByTestId("sim-counter")).toContainText("Sites 0");
  });

  test("Watts–Strogatz: rewiring every edge at p = 1 shortens paths", async ({ page }) => {
    await page.goto("/simulations/watts-strogatz/");
    await page.getByRole("slider", { name: "Rewiring probability p" }).fill("0");
    await page.getByRole("slider", { name: "Speed" }).fill("120");
    await page.getByTestId("sim-start").click();
    await expect(page.getByTestId("sim-start")).toBeDisabled({ timeout: 20_000 });
    expect(await statNumber(page, "sim-path-length")).toBeLessThan(0.6);
  });

  test("Cascading failures: a run ends and reports survivors", async ({ page }) => {
    await page.goto("/simulations/cascading-failures/");
    await page.getByRole("slider", { name: "Tolerance α" }).fill("0");
    await page.getByTestId("sim-start").click();
    await expect(page.getByTestId("sim-start")).toBeDisabled({ timeout: 30_000 });
    expect(await statNumber(page, "sim-survivors")).toBeLessThan(99);
  });
});

test.describe("learning paths and resources", () => {
  test("lists 11 paths, labels them editorial and saves progress locally", async ({ page }) => {
    await page.goto("/learning/");
    await expect(page.getByTestId("learning-path-link")).toHaveCount(11);
    await expect(page.getByText("editorial recommendations, not formal academic prerequisites")).toBeVisible();
    await page.getByTestId("learning-path-link").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Introduction to Complex Systems");
    const toggles = page.getByTestId("progress-toggle");
    await toggles.nth(0).click();
    await toggles.nth(1).click();
    await expect(page.getByTestId("progress-text")).toHaveText("2 / 15");
    await page.reload();
    await expect(page.getByTestId("progress-text")).toHaveText("2 / 15");
    await expect(toggles.nth(0)).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Reset progress" }).click();
    await expect(page.getByTestId("progress-text")).toHaveText("0 / 15");
  });

  test("a learning path links to its simulations", async ({ page }) => {
    await page.goto("/learning/network-science/");
    for (const name of [/Watts–Strogatz networks/, /Barabási–Albert networks/, /Percolation/]) await expect(page.getByRole("link", { name }).first()).toBeVisible();
    await page.getByRole("link", { name: /Watts–Strogatz networks/ }).first().click();
    await expect(page).toHaveURL(/\/simulations\/watts-strogatz\/$/);
  });

  test("resources are safe external links in six categories", async ({ page }) => {
    await page.goto("/resources/");
    await expect(page.locator("main section")).toHaveCount(6);
    const links = page.getByTestId("resource-link");
    expect(await links.count()).toBeGreaterThanOrEqual(11);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("href", /^https:\/\//);
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    await expect(page.getByRole("link", { name: /^Santa Fe Institute/ })).toBeVisible();
  });
});

test.describe("seo", () => {
  test("serves a sitemap, robots.txt and unique titles", async ({ page, request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/concepts/emergence/");
    expect(sitemap).toContain("/researchers/george-cowan/");
    expect(sitemap.match(/<url>/g)?.length ?? 0).toBeGreaterThan(800);
    expect(await (await request.get("/robots.txt")).text()).toContain("sitemap.xml");
    await page.goto("/concepts/emergence/");
    await expect(page).toHaveTitle("Emergence · Complexity Atlas");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Emergence/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Emergence/);
    await page.goto("/researchers/george-cowan/");
    await expect(page).toHaveTitle("George Cowan · Complexity Atlas");
  });
});

import { expect, test } from "@playwright/test";

const systems = "Dynamique des systèmes";

test("lists the courses and marks a failed split", async ({ page }) => {
  await page.goto("/");

  const courses = page.getByRole("listitem");
  // Each card ends with the numbers of its chapter strips
  await expect(courses).toHaveText([
    `${systems}12345`,
    "Finance d'entreprisedécoupage échoué1",
  ]);
});

test("shows the chapters of one course with the state of their notes", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: systems }).click();

  await expect(page).toHaveURL(/#\/systemes$/);
  // Each tile starts with its big number
  await expect(page.locator("ol > li")).toHaveText([
    "1IntroductionFiche : prêtSchémas : à générerQCM : prêtCartes : prêt",
    "2BouclesFiche : à générerSchémas : à générerQCM : à générerCartes : à générer",
    "3Stocks et fluxFiche : échouéSchémas : à générerQCM : à générerCartes : à générer",
    "4DélaisFiche : échec de la mise à jourSchémas : à générer",
    "5ArchétypesFiche : à régénérerSchémas : à générerQCM : à générerCartes : à générer",
  ]);
  await expect(page.getByText("Chapitre retiré")).toHaveCount(0);
  await expect(page.getByText("Bilan")).toHaveCount(0);

  await page.getByRole("link", { name: "Tous les cours" }).click();
  await expect(
    page.getByRole("link", { name: "Finance d'entreprise" }),
  ).toBeVisible();
});

test("requests nothing outside the local server", async ({ page, baseURL }) => {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));

  await page.goto("/#/systemes");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(systems);
  await page.waitForLoadState("networkidle");

  expect(requested.length).toBeGreaterThan(0);
  expect(requested.filter((url) => !url.startsWith(`${baseURL}/`))).toEqual([]);
});

test("explains how to add a course when there is none", async ({ page }) => {
  await page.route("**/content/index.json", (route) =>
    route.fulfill({ json: { courses: [] } }),
  );
  await page.goto("/");

  await expect(page.getByText("Aucun cours pour l'instant.")).toBeVisible();
});

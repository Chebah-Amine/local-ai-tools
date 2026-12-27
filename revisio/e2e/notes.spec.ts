import { expect, type Page, test } from "@playwright/test";

/** Opens the course list, then reports what happens from there on. */
async function openCourse(page: Page) {
  await page.goto("/#/systemes");
  // The list asks for files that are absent: the browser logs those itself
  await page.waitForLoadState("networkidle");
  const errors: string[] = [];
  const requested: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => requested.push(request.url()));
  return { errors, requested };
}

test("revises the sheet of a chapter with its sources", async ({
  page,
  baseURL,
}) => {
  const { errors, requested } = await openCourse(page);
  await page.getByRole("link", { name: "Introduction" }).click();

  await expect(page).toHaveURL(/#\/systemes\/introduction$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Introduction",
  );
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Notions");
  await expect(page.getByText("Document : Livre 1.pptx")).toBeVisible();
  await expect(page.locator(".sources")).toHaveText([
    "Source : diapo 1",
    "Source : notes de la diapo 1",
    "Source : notes de l'étudiant (introduction.md)",
    "Source : diapo 1",
    "Source : diapo 1",
    "Source : diapo 1",
    "Source : diapo 1",
  ]);
  await expect(page.locator("math")).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("complementary")).toContainText("Complément");
  await expect(page.getByRole("complementary")).toContainText(
    "<img src=x onerror=alert(1)>",
  );
  await expect(page.locator("img")).toHaveCount(0);
  await expect(page.locator(".correction")).toContainText(
    "Un stock change instantanément.",
  );
  await expect(page.locator(".correction")).toContainText("Raison : ");
  await expect(page.getByText("1 élément(s) retiré(s)")).toBeVisible();
  await page.waitForLoadState("networkidle");

  expect(errors).toEqual([]);
  expect(requested.length).toBeGreaterThan(0);
  expect(requested.filter((url) => !url.startsWith(`${baseURL}/`))).toEqual([]);

  await page.getByRole("link", { name: "Dynamique des systèmes" }).click();
  await expect(page).toHaveURL(/#\/systemes$/);
});

test("logs no error when a chapter address is opened", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    // The browser asks for an icon the app does not have
    const icon = message.location().url.endsWith("/favicon.ico");
    if (message.type() === "error" && !icon) errors.push(message.text());
  });
  await page.goto("/#/systemes/introduction");

  await expect(page.getByRole("table")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);

  await page.getByRole("link", { name: "Dynamique des systèmes" }).click();
  await expect(page.getByRole("link", { name: "Introduction" })).toBeVisible();
});

test("asks to regenerate a course of an unknown format", async ({ page }) => {
  await page.route("**/content/systemes/course.json", (route) =>
    route.fulfill({ json: { formatVersion: 999 } }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("listitem").filter({ hasText: "systemes" }),
  ).toContainText("à régénérer");

  await page.goto("/#/systemes/introduction");
  await expect(page.getByText("Ce cours est à régénérer.")).toBeVisible();
});

test("shows the last valid sheet of a failed update", async ({ page }) => {
  const { errors } = await openCourse(page);
  await page.getByRole("link", { name: "Délais" }).click();

  await expect(page.locator(".rail .update-failed")).toContainText(
    "échec de la mise à jour",
  );
  await expect(page.getByText("Texte synthétique.")).toBeVisible();
  await expect(
    page.getByText("Nombre d'éléments retirés inconnu."),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("says that a chapter does not exist", async ({ page }) => {
  await page.goto("/#/systemes/ancien");

  await expect(page.getByText("Ce chapitre n'existe pas.")).toBeVisible();
});

test("says that the server cannot be reached", async ({ page }) => {
  await page.route("**/content/systemes/course.json", (route) => route.abort());
  await page.goto("/#/systemes/introduction");

  await expect(page.getByRole("alert")).toContainText(
    "Impossible de lire les cours",
  );
});

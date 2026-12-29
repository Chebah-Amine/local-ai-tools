import { expect, type Page, test } from "@playwright/test";
import { serveLongSheet } from "./support.ts";

const address = "/#/systemes/introduction";

type Seen = {
  step?: string;
  /** What the new screen holds when it is captured. */
  waiting?: boolean;
  title?: string;
  scroll?: number;
  animations?: string[];
};

/** Records each view transition: its direction, new screen and animations. */
async function record(page: Page) {
  await page.addInitScript(() => {
    const seen: Seen[] = [];
    Object.assign(window, { seen });
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = ((update: () => unknown) => {
      const entry: Seen = { step: document.documentElement.dataset.step };
      seen.push(entry);
      const transition = start(async () => {
        await update();
        entry.waiting = document.querySelector(".wait") !== null;
        entry.title = document.querySelector("h1, h2")?.textContent ?? "";
        entry.scroll = window.scrollY;
      });
      transition.ready.then(
        () => {
          entry.animations = document.getAnimations().map((animation) => {
            const { pseudoElement } = animation.effect as KeyframeEffect;
            const name = (animation as CSSAnimation).animationName;
            return `${pseudoElement} ${name}`;
          });
        },
        () => {},
      );
      return transition;
    }) as typeof document.startViewTransition;
  });
}

const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: Seen[] }).seen);

/** The transition of the given rank, once it has started to animate. */
async function transition(page: Page, rank: number): Promise<Seen> {
  await expect
    .poll(async () => (await seen(page))[rank]?.animations?.length)
    .toBeGreaterThan(0);
  return (await seen(page))[rank] as Seen;
}

const go = (page: Page, hash: string) =>
  page.evaluate((to) => {
    window.location.hash = to;
  }, hash);

const count = (page: Page) => page.locator(".count");

test("slides the sections one way or the other", async ({ page }) => {
  await record(page);
  await serveLongSheet(page, false);
  await page.goto(address);
  await expect(count(page)).toHaveText("Section 1 sur 3");
  expect(await seen(page)).toEqual([]);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.getByRole("link", { name: "Section suivante" }).click();
  const forward = await transition(page, 0);
  expect(forward.step).toBe("next");
  expect(forward.scroll).toBe(0);
  expect(forward.animations).toEqual(
    expect.arrayContaining([
      "::view-transition-old(section-out) leave-left",
      "::view-transition-new(section-in) enter-right",
    ]),
  );
  // The steps do not travel from where the scroll left them
  expect(forward.animations?.join()).not.toContain("group(steps)");
  await expect(count(page)).toHaveText("Section 2 sur 3");

  await go(page, "#/systemes/introduction/1");
  const back = await transition(page, 1);
  expect(back.step).toBe("prev");
  expect(back.animations).toEqual(
    expect.arrayContaining([
      "::view-transition-old(section-out) leave-right",
      "::view-transition-new(section-in) enter-left",
    ]),
  );
});

test("changes screen, not section, towards the quiz", async ({ page }) => {
  await record(page);
  await serveLongSheet(page, false);
  await page.goto(`${address}/3`);
  await expect(count(page)).toHaveText("Section 3 sur 3");

  await go(page, "#/systemes/introduction/qcm");

  expect((await transition(page, 0)).step).toBe("screen");
});

test("turns a tile into the rail and back, once the data is there", async ({
  page,
}) => {
  await record(page);
  await page.route(
    "**/content/systemes/introduction/notes.json*",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.fallback();
    },
  );
  await page.goto("/#/systemes");

  await page.getByRole("link", { name: "Introduction" }).click();
  const opened = await transition(page, 0);
  expect(opened).toMatchObject({
    step: "screen",
    waiting: false,
    title: "Introduction",
  });
  expect(opened.animations).toEqual(
    expect.arrayContaining([
      expect.stringContaining("::view-transition-group(ch-0)"),
    ]),
  );

  await page.getByRole("link", { name: "Dynamique des systèmes" }).click();
  const closed = await transition(page, 1);
  expect(closed.title).toBe("Dynamique des systèmes");
  expect(closed.animations).toEqual(
    expect.arrayContaining([
      expect.stringContaining("::view-transition-group(ch-0)"),
    ]),
  );
});

test("waits for the list of a screen never visited", async ({ page }) => {
  await record(page);
  await page.goto(address);
  await expect(page.locator(".count")).toBeVisible();

  await page.getByRole("link", { name: "Dynamique des systèmes" }).click();
  expect(await transition(page, 0)).toMatchObject({
    waiting: false,
    title: "Dynamique des systèmes",
  });
});

test("ends on a screen that cannot be loaded", async ({ page }) => {
  await record(page);
  await page.goto("/#/systemes");
  await expect(page.locator(".tile")).toHaveCount(5);
  await page.route("**/content/**", (route) => route.abort());

  await go(page, "#/systemes/introduction");
  expect(await transition(page, 0)).toMatchObject({
    waiting: false,
    title: "Impossible de lire les cours",
  });
});

test("ends on the last address after quick changes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await serveLongSheet(page, false);
  await page.goto("/#/systemes");
  await expect(page.locator(".tile")).toHaveCount(5);

  await page.evaluate(async () => {
    for (const hash of ["introduction", "introduction/2", "introduction/3"]) {
      window.location.hash = `#/systemes/${hash}`;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  });
  await expect(count(page)).toHaveText("Section 3 sur 3");
  await expect(page.locator(".wait")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("moves nothing when motion is reduced", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await record(page);
  await serveLongSheet(page, false);
  await page.goto(address);

  await page.locator(".bar").getByLabel("Section suivante").click();
  await expect(count(page)).toHaveText("Section 2 sur 3");
  await page.locator(".count-button").click();
  const drawer = page.locator(".drawer");
  await expect(drawer).toHaveCSS("transition-property", "none");
  await expect(drawer).toHaveCSS("translate", /^0(px)?( 0(px|%))?$/);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await seen(page)).toEqual([]);
});

test("changes at once without view transitions", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Reflect.deleteProperty(Document.prototype, "startViewTransition");
  });
  await serveLongSheet(page, false);
  await page.goto(address);
  await expect(count(page)).toHaveText("Section 1 sur 3");

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.getByRole("link", { name: "Section suivante" }).click();
  await expect(count(page)).toHaveText("Section 2 sur 3");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // Hover transitions remain: none moves the screen
  const moving = await page.evaluate(() =>
    document
      .getAnimations()
      .map((animation) => (animation.effect as KeyframeEffect).pseudoElement)
      .filter((pseudo) => pseudo?.startsWith("::view-transition")),
  );
  expect(moving).toEqual([]);
  expect(errors).toEqual([]);
});

import type { Page } from "@playwright/test";
import { DESIGN } from "../src/format/design.ts";

/** A token as the browser reports a computed colour. */
function rgb(hex: string): string {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  return `rgb(${channel(1)}, ${channel(3)}, ${channel(5)})`;
}

export const color = (name: keyof typeof DESIGN.colors) =>
  rgb(DESIGN.colors[name]);

const source = {
  document: "Livre 1.pptx",
  location: "slide",
  slide: "a1",
  quote: "citation",
};

export const element = (id: string, block: object) => ({
  id,
  nature: "course",
  block,
  sources: [source],
});

/** A sheet of three sections, long enough to scroll. */
export const long = {
  formatVersion: 1,
  sections: [
    {
      title: "Première : les flux",
      elements: Array.from({ length: 12 }, (_, index) =>
        element(`p${index}`, {
          kind: "paragraph",
          text: `Texte ${index} : « un flux » !`,
        }),
      ),
    },
    {
      title: "Deuxième",
      elements: [
        element("t", {
          kind: "table",
          headers: ["Élément", "`a : b`"],
          rows: [["Stock", "Eau"]],
        }),
        element("l", { kind: "list", items: ["Un point"] }),
        element("x", { kind: "formula", latex: "\\frac{" }),
      ],
    },
    {
      title: "Troisième",
      elements: [element("z", { kind: "paragraph", text: "Fin." })],
    },
  ],
};

/**
 * The fixtures have one section per sheet: the introduction gets three, and
 * the second chapter, "Boucles", a sheet when `nextToo`.
 */
export async function serveLongSheet(page: Page, nextToo: boolean) {
  await page.route("**/content/systemes/introduction/notes.json*", (route) =>
    route.fulfill({ json: long }),
  );
  if (!nextToo) return;
  await page.route("**/content/systemes/boucles/notes*", (route) =>
    route.fulfill({
      json: route.request().url().includes(".status.")
        ? { formatVersion: 1, state: "ready", calls: [] }
        : long,
    }),
  );
}

export function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    // The browser asks for an icon the app does not have
    const icon = message.location().url.endsWith("/favicon.ico");
    if (message.type() === "error" && !icon) errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** How far the page scrolls sideways. */
export const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

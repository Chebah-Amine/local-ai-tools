import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DESIGN } from "../../src/format/design.ts";
import { applyDesign } from "../../src/ui/theme.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path: string) =>
  readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n");

const unquote = (text: string) => text.replace(/^(['"])(.*)\1$/, "$2");

const scalar = (text: string): string | number =>
  /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : unquote(text);

/** The YAML used by the front matter: two levels, with inline maps. */
function frontMatter(markdown: string) {
  const sections: Record<string, Record<string, unknown>> = {};
  let section: Record<string, unknown> = {};
  for (const line of markdown.split("---\n")[1]?.split("\n") ?? []) {
    const [, indent, key, value] =
      /^( *)('[^']*'|[\w-]+):\s*(.*)$/.exec(line) ?? [];
    if (key === undefined || value === undefined) continue;
    if (!indent) {
      section = {};
      sections[key] = section;
    } else if (value.startsWith("{ ")) {
      const pairs = value
        .slice(1, -1)
        .matchAll(/([\w-]+):\s*('[^']*'|"[^"]*"|[^,}]+)/g);
      section[unquote(key)] = Object.fromEntries(
        [...pairs].map(([, name, text = ""]) => [name, scalar(text.trim())]),
      );
    } else {
      section[unquote(key)] = scalar(value);
    }
  }
  return sections;
}

const sources = readdirSync(join(root, "src/ui"), { recursive: true })
  .map((file) => String(file).replaceAll("\\", "/"))
  .filter((file) => /\.(css|tsx?)$/.test(file));

/** The code without comments, nor the `@font-face` rules that name the font. */
const code = (file: string) =>
  read(`src/ui/${file}`)
    .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "")
    .replace(/@font-face\s*\{[^}]*\}/g, "");

const NAMED =
  "white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink|brown|cyan|magenta|lime|navy|teal|olive|maroon|silver|gold|crimson|coral|salmon|khaki|indigo|violet|beige|ivory|tomato|orchid|plum|tan";
/** A hex or function, a named colour after a `:` or in a JSX attribute. */
const COLOUR = new RegExp(
  [
    "#[0-9a-f]{3,8}\\b",
    "\\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\\(",
    `(?<=:[^;{}]*)(?<![-\\w.])(${NAMED})(?![-\\w])`,
    `\\b(fill|stroke|color)=\\{?["'](${NAMED})["']`,
  ].join("|"),
  "i",
);
const FONT = /(font-family|fontFamily|font)\s*:(?!\s*(var\(|inherit))/;
const DURATION = /(?<![\w.-])\d*\.?\d+m?s\b/;

describe("design values", () => {
  const documented = frontMatter(
    read("_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md"),
  );

  it("has every section of DESIGN.md", () => {
    const metadata = ["name", "description", "status", "updated", "sources"];

    expect(Object.keys(DESIGN)).toEqual(
      Object.keys(documented).filter((key) => !metadata.includes(key)),
    );
  });

  it.each(Object.keys(DESIGN) as (keyof typeof DESIGN)[])(
    "has the %s of DESIGN.md",
    (key) => {
      expect(DESIGN[key]).toEqual(documented[key]);
    },
  );

  it.each(sources)("writes no colour, font or duration in %s", (file) => {
    const text = code(file);

    expect(text).not.toMatch(COLOUR);
    expect(text).not.toMatch(FONT);
    expect(text).not.toMatch(DURATION);
  });

  it("finds the literals it looks for", () => {
    expect("a { color: #fff }").toMatch(COLOUR);
    expect("a { color: white }").toMatch(COLOUR);
    expect('<path stroke="white" />').toMatch(COLOUR);
    expect('<path fill={"red"} />').toMatch(COLOUR);
    expect('<path stroke="currentColor" fill="none" />').not.toMatch(COLOUR);
    expect("a { font-family: serif }").toMatch(FONT);
    expect("a { font-family: var(--type-body-font-family) }").not.toMatch(FONT);
    expect("a { transition: all .3s }").toMatch(DURATION);
  });

  const chapters = [1, 2, 3, 4, 5, 6];
  /** Every pair of text and ground the style sheet draws. */
  const pairs: [string, string][] = [
    ["ink", "bg"],
    ["ink", "soft"],
    ["mute", "bg"],
    ["mute", "soft"],
    ["bg", "bad"],
    ["white", "field-ink"],
    ["white", "bar-bg"],
    ["pitfall-ink", "pitfall-bg"],
    ...chapters.flatMap((n): [string, string][] => [
      ["field-ink", `chapter-${n}`],
      ["ink", `chapter-${n}-tint`],
      ["bad", `chapter-${n}-tint`],
      [`chapter-${n}`, "pitfall-bg"],
    ]),
  ];

  /** Relative luminance, as WCAG 2 defines it. */
  function luminance(name: string): number {
    const hex = (DESIGN.colors as Record<string, string>)[name] ?? "";
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
      const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  it.each(
    pairs.flatMap(([text, ground]) => [
      [text, ground],
      [`${text}-dark`, `${ground}-dark`],
    ]),
  )("reads %s on %s at 4.5:1 (E05-REQ-14)", (text, ground) => {
    const [low = 0, high = 0] = [luminance(text), luminance(ground)].sort(
      (a, b) => a - b,
    );

    expect((high + 0.05) / (low + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it("imports every screen style sheet, reduced motion last", () => {
    const imported = [
      ...read("src/ui/main.tsx").matchAll(
        /^import "\.\/(styles\/.+\.css)";$/gm,
      ),
    ].map(([, file]) => file);

    expect([...imported].sort()).toEqual(
      sources.filter((file) => file.startsWith("styles/")).sort(),
    );
    expect(imported.at(-1)).toBe("styles/reduced-motion.css");
  });

  it("uses the two breakpoints, and no other, in the media queries", () => {
    const widths = sources
      .filter((file) => file.endsWith(".css"))
      .flatMap((file) => [
        ...code(file).matchAll(/\(max-width:\s*([^)\s]+)\s*\)/g),
      ])
      .map(([, width]) => width);

    expect(new Set(widths)).toEqual(new Set(Object.values(DESIGN.breakpoints)));
  });

  it("exposes the values as CSS properties for both themes", () => {
    const set = new Map<string, string | null>();
    applyDesign({
      style: {
        setProperty: (name, value) => {
          set.set(name, value);
        },
      },
    });

    expect(set.get("--color-bg")).toBe("light-dark(#ffffff, #17161a)");
    expect(set.has("--color-bg-dark")).toBe(false);
    expect(set.get("--type-page-title-line-height")).toBe("1.08");
    expect(set.get("--space-page-max")).toBe("1180px");
    expect(set.get("--motion-wait")).toBe("700ms");
  });
});

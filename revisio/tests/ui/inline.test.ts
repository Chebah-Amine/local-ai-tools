import { describe, expect, it } from "vitest";
import { parseInline } from "../../src/ui/notes/inline.ts";

const plain = (text: string) => ({ kind: "plain", text });
const bold = (text: string) => ({ kind: "bold", text });
const code = (text: string) => ({ kind: "code", text });

describe("parseInline", () => {
  it.each([
    ["a **b** c `d`", [plain("a "), bold("b"), plain(" c "), code("d")]],
    ["`a ** b ** c`", [code("a ** b ** c")]],
    ["**a * b**", [bold("a * b")]],
    ["2 ** 3 ** 4", [plain("2 ** 3 ** 4")]],
    ["x**2 + y**2", [plain("x**2 + y**2")]],
    ["(1+r)**n + (1+s)**m", [plain("(1+r)**n + (1+s)**m")]],
    ["(1+r)**-n + (1+s)**-m", [plain("(1+r)**-n + (1+s)**-m")]],
    ["u[i]**(-n) + u[j]**(-m)", [plain("u[i]**(-n) + u[j]**(-m)")]],
    ["(**gras**)", [plain("("), bold("gras"), plain(")")]],
    ["**la syntaxe `x**2` compte**", [bold("la syntaxe `x**2` compte")]],
    ["l'**été**", [plain("l'"), bold("été")]],
    ["an **open marker", [plain("an **open marker")]],
    ["an `open backtick", [plain("an `open backtick")]],
    ["*italic* _no_ [a](b)", [plain("*italic* _no_ [a](b)")]],
    ["<b>x</b>", [plain("<b>x</b>")]],
  ])("cuts %j", (text, segments) => {
    expect(parseInline(text)).toEqual(segments);
  });
});

import { DESIGN } from "../format/design.ts";

type Styled = { style: Pick<CSSStyleDeclaration, "setProperty"> };

const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/**
 * Sets the design values as CSS custom properties. Writing through the CSSOM
 * is allowed by the Content Security Policy, a `style` element is not.
 */
export function applyDesign({ style }: Styled): void {
  const colors: Record<string, string> = DESIGN.colors;
  for (const [name, light] of Object.entries(colors)) {
    if (name.endsWith("-dark")) continue;
    style.setProperty(
      `--color-${name}`,
      `light-dark(${light}, ${colors[`${name}-dark`]})`,
    );
  }
  for (const [name, type] of Object.entries(DESIGN.typography)) {
    for (const [property, value] of Object.entries(type)) {
      style.setProperty(`--type-${name}-${kebab(property)}`, String(value));
    }
  }
  const scales = {
    space: DESIGN.spacing,
    round: DESIGN.rounded,
    motion: DESIGN.motion,
  };
  for (const [prefix, scale] of Object.entries(scales)) {
    for (const [name, value] of Object.entries(scale)) {
      style.setProperty(`--${prefix}-${name}`, value);
    }
  }
}

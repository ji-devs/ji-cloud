// The CSS classes of a drawn trace (components/src/traces/svg/styles.rs). Consumers: svg/svg-shape.tsx. Cases: svg.test.tsx.
import type { ShapeStyle, ShapeStyleKind } from "./state";
import styles from "./styles.module.css";

const KIND_SUFFIX: Readonly<Record<ShapeStyleKind, string>> = { general: "General", correct: "Correct", incorrect: "Incorrect" };

/** The names, in styles.module.css, of the classes of a style (ShapeStyle::classes). */
export function shapeClassNames({ mode, kind, interactive }: ShapeStyle): readonly string[] {
  const names: string[] = [];
  if (mode === "mask") names.push("mask");
  else names.push("emptyFill");
  if (mode === "playHint") names.push("playHint");
  else if (mode !== "mask" && mode !== "transparent") names.push(`${mode}${KIND_SUFFIX[kind]}`);
  if (interactive) names.push("interactive");
  return names;
}

export function shapeClasses(style: ShapeStyle): (string | undefined)[] {
  return shapeClassNames(style).map((name) => styles[name]);
}

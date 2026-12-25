// The theme categories against the table they copy, read from the Rust source: a theme that the Rust adds, moves to
// another category or renames fails here.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { THEME_CATEGORY_LABELS, themeOptions } from "./assess-review-themes";

const source = readFileSync(path.resolve(__dirname, "../../../shared/rust/src/domain/jig/assess_review/themes.rs"), "utf8");

const labels = new Map([...source.matchAll(/Self::(\w+) => "([^"]*)"/g)].map(([, category, label]) => [category, label]));
const themes = [...source.matchAll(/ThemeInfo \{ id: ThemeId::(\w+), category: ThemeCategory::(\w+), label_en: "([^"]*)", premium: (\w+) \}/g)].map(
  ([, themeId, category, label, premium]) => ({ themeId, category: labels.get(category), label, premium: premium === "true" }),
);

it("reads the whole Rust table", () => {
  expect(themes).toHaveLength(Number(/THEMES: \[ThemeInfo; (\d+)\]/.exec(source)?.[1]));
});

it("has every theme of the Rust table, in its order, with its category, label and plan", () => {
  expect(themeOptions().map(({ themeId, category, label, premium }) => ({ themeId, category, label, premium }))).toEqual(themes);
});

it("has the categories in tab order", () => {
  const order = /const ALL[^=]*= \[([^\]]*)\]/.exec(source)?.[1] ?? "";
  expect(THEME_CATEGORY_LABELS).toEqual([...order.matchAll(/Self::(\w+)/g)].map(([, category]) => labels.get(category)));
});

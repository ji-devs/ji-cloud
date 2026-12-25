// /static/head.css keeps its computed effect: the build emits tokens.css as that file, so tokens.css must hold
// exactly the rules that file always had (same selectors, same declarations, same order). They are recorded in
// recorded-head.css, a copy of the file as the old frontend served it. A deliberate change of a rule changes both files.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type Rule = { selector: string; declarations: string[] };

function rules(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: (m[1] ?? "").trim().replace(/\s+/g, " "),
    declarations: (m[2] ?? "")
      .split(";")
      .map((d) => d.trim().replace(/\s*:\s*/, ": ").replace(/\s+/g, " "))
      .filter((d) => d !== ""),
  }));
}

const tokens = fs.readFileSync(path.resolve(__dirname, "tokens.css"), "utf8");
const recorded = fs.readFileSync(path.resolve(__dirname, "recorded-head.css"), "utf8");

describe("tokens.css", () => {
  it("has the recorded rules of /static/head.css", () => {
    expect(rules(tokens)).toEqual(rules(recorded));
    expect(rules(tokens).length).toBeGreaterThan(0);
  });

  it("keeps the root font-size at 1px and the odd custom property names", () => {
    const root = rules(tokens).find((r) => r.selector === ":root");
    expect(root?.declarations).toContain("font-size: 1px");
    expect(root?.declarations).toContain("--fd-27-f-5-2: #fd27f5");
    expect(root?.declarations).toContain("---dfb: #447dfb");
  });

  it("applies in a document (custom properties resolve on :root)", () => {
    const style = document.createElement("style");
    style.textContent = tokens;
    document.head.appendChild(style);
    const root = getComputedStyle(document.documentElement);
    expect(root.getPropertyValue("--main-blue").trim()).toBe("#5590fc");
    expect(root.getPropertyValue("---dfb").trim()).toBe("#447dfb");
    style.remove();
  });
});

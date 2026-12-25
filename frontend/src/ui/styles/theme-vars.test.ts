// The theme properties land on the style target in setRootVars order, byte-equal to the legacy stack's
// (contract/wire/fixtures/theme-root-vars.json, captured from the legacy stack).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyThemeRootVars, type StyleTarget } from "./theme-vars";

const golden = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../contract/wire/fixtures/theme-root-vars.json"), "utf8"),
) as { vars: [string, string][] };

const recorder = (): StyleTarget & { calls: [string, string][] } => {
  const calls: [string, string][] = [];
  return { calls, setProperty: (name, value) => void calls.push([name, value]) };
};

describe("theme-vars", () => {
  it("applyThemeRootVars sets the legacy stack's properties in its order", () => {
    const style = recorder();
    applyThemeRootVars(style);
    expect(style.calls).toEqual(golden.vars);
  });

  it("on the real document root the inline style reads back as the legacy one", () => {
    applyThemeRootVars();
    const style = document.documentElement.style;
    const read: [string, string][] = [];
    for (let i = 0; i < style.length; i++) {
      const name = style.item(i);
      if (name.startsWith("--theme-")) read.push([name, style.getPropertyValue(name)]);
    }
    expect(read).toEqual(golden.vars);
    // jsdom reparses the whole style attribute for each property: seconds on a busy machine.
  }, 60_000);
});

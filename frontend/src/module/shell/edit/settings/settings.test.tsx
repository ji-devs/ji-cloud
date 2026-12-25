import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createSettingsButton } from "./button/state";
import { Settings } from "./settings";
import { moduleSettingsLine, moduleSettingsLineWithLabel } from "./state";

it("shows the lines with their texts and keeps an empty place", () => {
  const button = createSettingsButton({ kind: "order", active: () => true });
  const dispose = render(
    () => <Settings state={{ lines: [moduleSettingsLine("ordering", [button, undefined]), moduleSettingsLineWithLabel("Mine", [button])] }} />,
    document.body,
  );
  flush();
  const lines = [...document.querySelectorAll('[data-component="ModuleSettingsLine"]')];
  expect(lines.map((line) => line.firstElementChild?.textContent)).toEqual(["Would you like questions to be asked in order?", "Mine"]);
  expect(lines.map((line) => line.lastElementChild?.childElementCount)).toEqual([2, 1]);
  dispose();
});

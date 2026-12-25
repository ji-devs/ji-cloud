import { afterEach, beforeEach, expect, it } from "vitest";
import { flush } from "solid-js";
import { byText, click, component, stubBrowser, unmountAll } from "../overlay/testing";
import { confirm } from "./confirm";

beforeEach(() => {
  stubBrowser();
  document.body.innerHTML = '<div id="root"></div>';
});
afterEach(unmountAll);

it.each([
  ["Yes", true],
  ["Cancel", false],
])("%s resolves with %s and removes the dialog", async (label, answer) => {
  const result = confirm();
  flush();
  expect(document.querySelector("dialog")?.open).toBe(true);
  expect(document.querySelector("h3")?.textContent).toBe("Warning");
  click(byText(label));
  expect(await result).toBe(answer);
  expect(document.querySelector("#root")?.childElementCount).toBe(0);
});

it("takes its texts, and the X is a no", async () => {
  const result = confirm({ title: "T", message: "M", confirmText: "A", cancelText: "B" });
  flush();
  expect([byText("T"), byText("M"), byText("A"), byText("B")]).toHaveLength(4);
  click(component("FaButton"));
  expect(await result).toBe(false);
});

it.each([
  ["Escape", () => new Event("cancel")],
  ["a click beside the window", () => new MouseEvent("click", { bubbles: true })],
])("%s is a no and removes the window", async (_name, event) => {
  const result = confirm();
  flush();
  document.querySelector("dialog")?.dispatchEvent(event());
  expect(await result).toBe(false);
  expect(document.querySelector("dialog")).toBeNull();
});

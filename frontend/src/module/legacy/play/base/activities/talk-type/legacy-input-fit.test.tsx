import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { get, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import { fitFontSize, LegacyInputFit } from "./legacy-input-fit";

afterEach(unmountAll);

/** A field in which the text overflows from this size on. */
function overflowsFrom(input: HTMLInputElement, size: number): void {
  Object.defineProperties(input, {
    clientWidth: { value: 10 },
    clientHeight: { value: 10 },
    scrollWidth: { get: () => (Number.parseFloat(input.style.fontSize) >= size ? 11 : 10) },
    scrollHeight: { value: 10 },
  });
}

it.each([
  [40, "38px"],
  [500, "125px"],
  [1, "10px"],
])("a text that overflows from %d px gets %s", (size, chosen) => {
  const input = document.createElement("input");
  overflowsFrom(input, size);
  fitFontSize(input);
  expect(input.style.fontSize).toBe(chosen);
});

it("stands at its place, in whole px, with its colour and no help from the browser", () => {
  const [color, setColor] = createSignal<"red" | undefined>(undefined);
  mount(() => <LegacyInputFit x={10.4} y={20.6} width={100.4} height={30.6} value="ab" color={color()} host={{ "data-testid": "it" }} />);
  const input = get("input", HTMLInputElement);
  expect(input.value).toBe("ab");
  expect([input.style.left, input.style.top, input.style.width, input.style.height, input.style.lineHeight]).toEqual(["10.4px", "20.6px", "100px", "31px", "31px"]);
  expect(["autocomplete", "autocapitalize", "spellcheck"].map((name) => input.getAttribute(name))).toEqual(["off", "none", "false"]);
  const host = get('[data-testid="it"]', HTMLElement);
  expect(host.hasAttribute("data-color")).toBe(false);
  setColor("red");
  flush();
  expect(host.dataset["color"]).toBe("red");
});

it("tells every input and only Enter, whatever its case", () => {
  const onInput = vi.fn();
  const onEnter = vi.fn();
  mount(() => <LegacyInputFit x={0} y={0} width={1} height={1} value="" onInput={onInput} onEnter={onEnter} />);
  const input = get("input", HTMLInputElement);
  input.value = "cat";
  input.dispatchEvent(new InputEvent("input", { bubbles: true }));
  for (const key of ["a", "Enter", "ENTER"]) input.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
  expect(onInput.mock.calls).toEqual([["cat"]]);
  expect(onEnter).toHaveBeenCalledTimes(2);
});

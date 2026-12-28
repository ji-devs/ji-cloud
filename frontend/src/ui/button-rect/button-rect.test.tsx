import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { onCapture } from "../../lib/listen";
import { ButtonRect, type ButtonRectHandle } from "./button-rect";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(view: () => JSX.Element): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(view, container);
  flush();
  return container;
}
function get<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`no ${selector}`);
  return element;
}

it("reflects the element's attributes with their defaults", () => {
  mount(() => <ButtonRect testId="b">Go</ButtonRect>);
  const root = get('[data-component="ButtonRect"]', HTMLElement);
  expect(root.dataset).toMatchObject({ size: "regular", color: "red", kind: "filled" });
  expect(root.hasAttribute("data-disabled")).toBe(false);
  expect(get('[data-testid="b"]', HTMLButtonElement).type).toBe("button");
});

it.each(["small", "medium"] as const)("hands on the size %s, for which no rule stands in the style sheet", (size) => {
  mount(() => <ButtonRect size={size}>Go</ButtonRect>);
  expect(get('[data-component="ButtonRect"]', HTMLElement).dataset["size"]).toBe(size);
});

it("runs the caller's ref once and one click listener when an attribute changes", () => {
  const [color, setColor] = createSignal<"red" | "blue">("red");
  const ref = vi.fn();
  const click = vi.fn();
  mount(() => <ButtonRect color={color()} host={{ ref: (element) => ref(element), onClick: () => click() }} />);
  setColor("blue");
  flush();
  get("button", HTMLButtonElement).click();
  expect(ref).toHaveBeenCalledTimes(1);
  expect(click).toHaveBeenCalledTimes(1);
});

it("while disabled lets the caller's and outer capture listeners see a click inside, and no bubbling one", () => {
  const log: string[] = [];
  mount(() => (
    <div ref={onCapture("click", () => log.push("outer capture"))} onClick={() => log.push("outer bubble")}>
      <ButtonRect disabled href="#x" host={{ ref: onCapture("click", () => log.push("host capture")), onClick: () => log.push("host bubble") }}>
        <b>Go</b>
      </ButtonRect>
    </div>
  ));
  get("b", HTMLElement).click();
  expect(log).toEqual(["outer capture", "host capture"]);
});

it("stops a click anywhere inside while disabled before a bubbling listener on the host", () => {
  const [disabled, setDisabled] = createSignal(true);
  const click = vi.fn();
  mount(() => <ButtonRect disabled={disabled()} href="#x" host={{ onClick: click }}><b>Go</b></ButtonRect>);
  get("b", HTMLElement).click();
  expect(click).not.toHaveBeenCalled();
  setDisabled(false);
  flush();
  get("b", HTMLElement).click();
  expect(click).toHaveBeenCalledTimes(1);
});

it("a disabled link leads nowhere, also with the keyboard", () => {
  const [disabled, setDisabled] = createSignal(true);
  mount(() => <ButtonRect disabled={disabled()} href="#x">Go</ButtonRect>);
  expect(get("a", HTMLAnchorElement).hasAttribute("href")).toBe(false);
  setDisabled(false);
  flush();
  expect(get("a", HTMLAnchorElement).getAttribute("href")).toBe("#x");
});

it("is a link when it has an href, also an empty one, and opens in the top frame", () => {
  mount(() => <ButtonRect href="">Go</ButtonRect>);
  expect(get("a", HTMLAnchorElement).target).toBe("_top");
});

it("never submits a form around it, as a button in a shadow tree", () => {
  mount(() => <form><ButtonRect submit>Go</ButtonRect></form>);
  const button = get("button", HTMLButtonElement);
  expect(button.type).toBe("submit");
  expect(button.form).toBeNull();
});

it("hands out focus()", () => {
  let api: ButtonRectHandle | undefined;
  mount(() => <ButtonRect handle={(value) => { api = value; }}>Go</ButtonRect>);
  api?.focus();
  expect(document.activeElement).toBe(get("button", HTMLButtonElement));
});

import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { onCapture } from "../../lib/listen";
import { InputCheckbox } from "../input-checkbox/input-checkbox";
import { InputFile } from "../input-file/input-file";
import { InputPassword } from "../input-password/input-password";
import { InputSearch } from "../input-search/input-search";
import { InputSwitch } from "../input-switch/input-switch";
import { InputTextareaContent } from "../input-textarea-content/input-textarea-content";
import { InputWrapper } from "./input-wrapper";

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

it("names the field by its label, unless it has a name of its own", () => {
  const [label, setLabel] = createSignal("Name");
  mount(() => (
    <>
      <InputWrapper label={label()} tag="new"><span><textarea /></span></InputWrapper>
      <InputWrapper label="Search"><input aria-label="Search for JIGs" /></InputWrapper>
    </>
  ));
  const field = get("textarea", HTMLTextAreaElement);
  expect(document.getElementById(field.getAttribute("aria-labelledby") ?? "")?.textContent).toBe("Name");
  expect(get("input", HTMLInputElement).hasAttribute("aria-labelledby")).toBe(false);
  setLabel("");
  flush();
  expect(field.hasAttribute("aria-labelledby")).toBe(false);
});

it("focuses the field on a click in the frame", () => {
  mount(() => <InputWrapper label="Name"><input id="field" /></InputWrapper>);
  get("label", HTMLLabelElement).click();
  const field = get("#field", HTMLInputElement);
  expect(document.activeElement).toBe(field);
});

it("keeps the typed password when the value changes, and reports input and change", () => {
  const [value, setValue] = createSignal("");
  const log: string[] = [];
  const outside = vi.fn();
  mount(() => (
    <div ref={onCapture("change", outside)}>
      <InputPassword testId="p" value={value()} onInput={(detail) => log.push(`input ${detail.value}`)} onChange={(detail) => log.push(`change ${detail.value}`)} />
    </div>
  ));
  const input = get('[data-testid="p"]', HTMLInputElement);
  expect([input.type, input.autocomplete]).toEqual(["password", "current-password"]);
  input.value = "abc";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  setValue("other");
  flush();
  expect(input.value).toBe("abc");
  expect(log).toEqual(["input abc", "change abc"]);
  expect(outside).not.toHaveBeenCalled();
  get('[data-slot="icon"]', HTMLElement).click();
  flush();
  expect(input.type).toBe("text");
});

it("follows a new checked value after the user's own toggle, like the switch", () => {
  const [on, setOn] = createSignal(false);
  const log: string[] = [];
  mount(() => (
    <>
      <InputCheckbox testId="c" label="Agree" indeterminate checked={on()} onToggle={(detail) => log.push(`checkbox ${detail.value}`)} />
      <InputSwitch testId="s" enabled={on()} onToggle={(detail) => log.push(`switch ${detail.value}`)} />
    </>
  ));
  const checkbox = get('[data-testid="c"]', HTMLInputElement);
  const knob = get('[data-testid="s"]', HTMLInputElement);
  expect(checkbox.indeterminate).toBe(true);
  checkbox.click();
  knob.click();
  flush();
  expect(log).toEqual(["checkbox true", "switch true"]);
  setOn(true);
  flush();
  setOn(false);
  flush();
  expect([checkbox.checked, knob.checked]).toEqual([false, false]);
});

it("opens the file chooser also when a caller puts another control in the drop zone", () => {
  mount(() => <InputFile testId="f"><button type="button">Browse</button></InputFile>);
  expect(get("label", HTMLLabelElement).control).toBe(get('[data-testid="f"]', HTMLInputElement));
});

it("searches with the typed text and keeps the submit inside", () => {
  const onSearch = vi.fn();
  const outer = vi.fn();
  mount(() => <div ref={onCapture("submit", outer)}><InputSearch testId="q" onSearch={onSearch} /></div>);
  get('[data-testid="q"]', HTMLInputElement).value = "cat";
  get("button", HTMLButtonElement).click();
  expect(onSearch).toHaveBeenCalledWith({ query: "cat" });
  expect(outer).not.toHaveBeenCalled();
});

it("gives long text a smaller size, and its own size back when it is short again", () => {
  const [value, setValue] = createSignal("ab");
  mount(() => <InputTextareaContent testId="t" value={value()} fontSize="40px" constrainWidth={100} constrainHeight={100} />);
  const field = get('[data-testid="t"]', HTMLTextAreaElement);
  // As if each character added a quarter of the font size to the height.
  field.getBoundingClientRect = () => new DOMRect(0, 0, 98, (field.value.length * Number.parseFloat(field.style.fontSize)) / 4);
  setValue("abcdefghijklmnopqrst");
  flush();
  expect(field.style.fontSize).toBe("19px");
  setValue("ab");
  flush();
  expect(field.style.fontSize).toBe("40px");
});

it("cuts text that outgrows the card, reports every blur, and stays put for the Hebrew buttons", () => {
  const [fontSize, setFontSize] = createSignal("16px");
  const log: string[] = [];
  mount(() => (
    <>
      <InputTextareaContent
        testId="t"
        value="ab"
        fontSize={fontSize()}
        constrainWidth={50}
        constrainHeight={1000}
        onInput={(detail) => log.push(`input ${detail.value}`)}
        onChange={(detail) => log.push(`change ${detail.value}`)}
        onToggle={(detail) => log.push(`editing ${detail.value}`)}
      />
      <span data-component="HebrewButtons"><button id="hebrew" type="button" /></span>
      <button id="other" type="button" />
    </>
  ));
  const field = get('[data-testid="t"]', HTMLTextAreaElement);
  expect(field.value).toBe("ab");
  // 10 px per character: five characters reach the limit of 50.
  field.getBoundingClientRect = () => new DOMRect(0, 0, field.value.length * 10, 20);
  field.focus();
  field.value = "abcdefg";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  expect(log).toEqual(["editing true", "input abcd"]);
  setFontSize("20px");
  flush();
  expect(field.value).toBe("abcd");
  get("#hebrew", HTMLButtonElement).focus();
  expect(document.activeElement).toBe(field);
  get("#other", HTMLButtonElement).focus();
  // The focus that comes back from the buttons reports again.
  expect(log.slice(2)).toEqual(["editing true", "change abcd", "editing false"]);
});

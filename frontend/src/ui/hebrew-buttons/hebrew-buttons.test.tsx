import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { HebrewButtons, type HebrewButtonsProps } from "./hebrew-buttons";
import { registerKeyboardTarget } from "./keyboard-target";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(...rows: HebrewButtonsProps[]): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(() => [rows.map((row) => <HebrewButtons {...row} />), <OverlayContainer />], container);
  flush();
  return container;
}
function action(kind: string, at = 0): HTMLElement {
  const element = document.querySelectorAll<HTMLElement>(`[data-component="HebrewInputsAction"][data-kind="${kind}"]`)[at];
  if (element === undefined) throw new Error(`no ${kind}`);
  return element;
}
function click(element: Element | null | undefined): void {
  if (!(element instanceof HTMLElement)) throw new Error("nothing to click");
  element.click();
  flush();
}
const keyboard = () => document.querySelector('[data-component="HebrewKeyboard"]');
function key(text: string): HTMLButtonElement | undefined {
  return [...(keyboard()?.querySelectorAll("button") ?? [])].find((element) => element.textContent?.startsWith(text));
}

it("opens one popup in the page and says when it is open", () => {
  const onOpenToggle = vi.fn();
  mount({ onOpenToggle }, { kind: "reveal" });
  expect(onOpenToggle.mock.calls).toEqual([[false]]);
  click(action("sefaria"));
  expect(document.querySelector("iframe")?.src).toBe("https://www.sefaria.org/texts/Tanakh");
  expect(document.querySelector("iframe")?.style.width).toBe("700px");
  expect(onOpenToggle).toHaveBeenLastCalledWith(true);
  click(action("dicta", 1));
  expect([...document.querySelectorAll("iframe")].map((frame) => frame.src)).toEqual(["https://embed.dicta.org.il/"]);
  expect(onOpenToggle).toHaveBeenLastCalledWith(false);
});

it("is no Tab stop, so Tab in a card's text does not end up in the row", () => {
  mount({});
  const buttons = [...document.querySelectorAll<HTMLElement>('[data-component="HebrewButtons"] button')];
  expect(buttons.map((button) => button.tabIndex)).toEqual([-1, -1, -1]);
});

it("opens again on a click on the open helper, and closes with its button", () => {
  mount({});
  click(action("dicta"));
  const first = document.querySelector("iframe");
  click(action("dicta"));
  const second = document.querySelector("iframe");
  expect(second).not.toBeNull();
  expect(second).not.toBe(first);
  click(document.querySelector('[data-component="HebrewInputsClosablePopup"] > button'));
  expect(document.querySelector("iframe")).toBeNull();
});

it("shows only the keyboard helper when asked", () => {
  mount({ kind: "keyboard-only" });
  expect([...document.querySelectorAll<HTMLElement>('[data-component="HebrewInputsAction"]')].map((element) => element.dataset["kind"])).toEqual(["keyboard"]);
});

it("types into the focused field and erases from it", () => {
  const container = mount({});
  const field = document.createElement("textarea");
  container.prepend(field);
  const input = vi.fn();
  field.addEventListener("input", input);
  click(action("keyboard"));
  field.focus();
  field.value = "ab";
  field.setSelectionRange(1, 1);
  click(key("Alef"));
  expect(field.value).toBe("a\u05d0b");
  expect(field.selectionStart).toBe(2);
  click(key("Erase"));
  expect(field.value).toBe("ab");
  field.setSelectionRange(0, 2);
  click(key("Space"));
  expect(field.value).toBe(" ");
  field.setSelectionRange(0, 0);
  click(key("Erase"));
  expect(input).toHaveBeenCalledTimes(3);
  field.value = "a\u{1f600}\u05d1\u05b8";
  field.setSelectionRange(5, 5);
  click(key("Erase"));
  expect(field.value).toBe("a\u{1f600}\u05d1");
  field.setSelectionRange(3, 3);
  click(key("Erase"));
  expect(field.value).toBe("a\u05d1");
  const button = key("Alef");
  button?.focus();
  expect(document.activeElement).toBe(field);
});

it("types into the rich-text editor around the focus, which inserts and erases by itself", () => {
  const container = mount({});
  const editor = document.createElement("div");
  const field = document.createElement("textarea");
  editor.append(field);
  container.prepend(editor);
  const target = { setTextAtSelection: vi.fn(), triggerBackspace: vi.fn() };
  registerKeyboardTarget(editor, target);
  click(action("keyboard"));
  field.focus();
  click(key("Alef"));
  click(key("Erase"));
  expect(target.setTextAtSelection).toHaveBeenCalledExactlyOnceWith("\u05d0");
  expect(target.triggerBackspace).toHaveBeenCalledOnce();
  expect(field.value).toBe("");
});

it("opens the cantillation marks and closes them with a click elsewhere", () => {
  mount({});
  click(action("keyboard"));
  const marks = () => keyboard()?.querySelector('[data-component="AnchoredOverlayAbsolute"]')?.hasAttribute("data-open");
  expect(marks()).toBe(false);
  click(key("Taamai mikra"));
  expect(marks()).toBe(true);
  document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  flush();
  expect(marks()).toBe(false);
  click(key("Taamai mikra"));
  expect(marks()).toBe(true);
});

it("keeps the cantillation marks open on a mousedown that does not reach the window", () => {
  const container = mount({});
  click(action("keyboard"));
  click(key("Taamai mikra"));
  container.addEventListener("mousedown", (event) => event.stopPropagation(), { once: true });
  const marks = () => keyboard()?.querySelector('[data-component="AnchoredOverlayAbsolute"]')?.hasAttribute("data-open");
  container.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  flush();
  expect(marks()).toBe(true);
  container.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  flush();
  expect(marks()).toBe(false);
});

it("keeps to the field's maxlength, and a key that does not fit still removes the selected text", () => {
  const container = mount({});
  const field = document.createElement("input");
  field.maxLength = 3;
  container.prepend(field);
  click(action("keyboard"));
  field.focus();
  field.value = "abc";
  field.setSelectionRange(3, 3);
  click(key("Alef"));
  expect(field.value).toBe("abc");
  field.setSelectionRange(1, 2);
  click(key("Alef"));
  expect(field.value).toBe("a\u05d0c");
  field.value = "abcde";
  field.setSelectionRange(0, 1);
  click(key("Alef"));
  expect(field.value).toBe("bcde");
});

it("at a field the popup opens in the row, and a button and the close button give the field the focus", () => {
  const field = document.createElement("input");
  document.body.append(field);
  mount({ kind: "reveal", field: () => field });
  click(action("keyboard"));
  expect(document.activeElement).toBe(field);
  const popup = document.querySelector<HTMLElement>('[data-component="HebrewInputsClosablePopup"]');
  expect(popup?.closest('[data-component="HebrewButtons"]')).not.toBeNull();
  expect(popup?.style.width).toBe("max-content");
  // The open popup comes before the keyboard's button, for Tab too.
  expect((popup?.compareDocumentPosition(action("keyboard")) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  field.blur();
  click(popup?.querySelector(":scope > button"));
  expect(document.activeElement).toBe(field);
  expect(keyboard()).toBeNull();
  field.blur();
  click(action("dicta"));
  expect(document.activeElement).toBe(field);
  expect(document.querySelector("iframe")?.closest('[data-component="HebrewButtons"]')).not.toBeNull();
});

it("opens next to the row while there is no field yet, and leaves the focus alone without the field prop", () => {
  mount({ kind: "keyboard-only", field: () => null });
  click(action("keyboard"));
  expect(keyboard()).not.toBeNull();
  dispose?.();
  document.body.innerHTML = "";
  const field = document.createElement("input");
  document.body.append(field);
  mount({});
  click(action("keyboard"));
  expect(document.activeElement).toBe(document.body);
  expect(keyboard()?.closest('[data-component="HebrewButtons"]')).toBeNull();
});

it("a press on a helper leaves the focus in the text", () => {
  mount({});
  const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  action("keyboard").dispatchEvent(press);
  expect(press.defaultPrevented).toBe(true);
});

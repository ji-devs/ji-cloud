// The hover of a card of the picker, whose listeners also hear the pictures given to the card.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { editorWith } from "../../../testing";
import { createModuleSelection } from "../state";
import { ModuleSelectionItem } from "./module-selection-item";

let dispose = (): void => undefined;
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
});

function open(): { card: Element; find(selector: string): Element; send(type: string, target: Element): boolean } {
  const root = document.body.appendChild(document.createElement("div"));
  const state = createModuleSelection(editorWith([]));
  dispose = render(() => <ModuleSelectionItem kind="Memory" state={state} />, root);
  flush();
  const find = (selector: string): Element => {
    const element = root.querySelector(selector);
    if (element === null) throw new Error(`no ${selector}`);
    return element;
  };
  return {
    card: find('[data-module-kind="memory"]'),
    find,
    /** Sends the event and tells whether the card shows its hover picture. */
    send: (type, target) => {
      target.dispatchEvent(new PointerEvent(type));
      flush();
      return find('[data-slot="stationery"]').innerHTML.includes("memory-hover.svg");
    },
  };
}

it("ends when the pointer goes from the picture to the text of the card", () => {
  const { card, find, send } = open();
  const picture = find('[data-slot="stationery"]');
  expect(send("pointerenter", card)).toBe(true);
  expect(send("pointerleave", picture)).toBe(false);
  expect(send("pointerenter", picture)).toBe(true);
  expect(send("pointerleave", card)).toBe(false);
});

it("does not hear the card's own elements", () => {
  const { card, find, send } = open();
  expect(send("pointerenter", find("section"))).toBe(false);
  expect(send("pointerenter", card)).toBe(true);
  expect(send("pointerleave", find("section"))).toBe(true);
});

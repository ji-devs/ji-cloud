import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InputWrapper } from "../input-wrapper/input-wrapper";
import { get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { ModalDialog } from "./modal-dialog";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

function open(vendor: string, focusesField?: boolean) {
  vi.spyOn(navigator, "vendor", "get").mockReturnValue(vendor);
  mount(() => (
    <ModalDialog focusesField={focusesField}>
      <input type="file" />
      <InputWrapper label="Name">
        <input data-name="" />
      </InputWrapper>
      <textarea />
    </ModalDialog>
  ));
  return { field: get("[data-name]", HTMLElement), frame: get('[data-component="InputWrapper"]', HTMLElement) };
}

it("in Safari a dialog with its own fields opens in the first one, whose frame does not notice until the focus comes back", () => {
  const { field, frame } = open("Apple Computer, Inc.", true);
  expect(document.activeElement).toBe(field);
  expect(frame.hasAttribute("data-unseen-focus")).toBe(true);
  field.blur();
  field.focus();
  expect(frame.hasAttribute("data-unseen-focus")).toBe(false);
});

it.each([
  ["another browser", "Google Inc.", true],
  ["another dialog", "Apple Computer, Inc.", undefined],
])("no field has the focus: %s", (_, vendor, focusesField) => {
  const { field, frame } = open(vendor, focusesField);
  expect(document.activeElement).not.toBe(field);
  expect(frame.hasAttribute("data-unseen-focus")).toBe(false);
});

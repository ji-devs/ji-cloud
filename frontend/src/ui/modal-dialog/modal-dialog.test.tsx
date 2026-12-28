import { afterEach, beforeEach, expect, it } from "vitest";
import { InputWrapper } from "../input-wrapper/input-wrapper";
import { get, mount, stubBrowser, unmountAll } from "../overlay/testing";
import { ModalDialog } from "./modal-dialog";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
});

function open(focusesField?: boolean): HTMLElement {
  mount(() => (
    <ModalDialog focusesField={focusesField}>
      <input type="file" />
      <InputWrapper label="Name">
        <input data-name="" />
      </InputWrapper>
      <textarea />
    </ModalDialog>
  ));
  return get("[data-name]", HTMLElement);
}

it("opens in its first field where it is asked to", () => {
  const field = open(true);
  expect(document.activeElement).toBe(field);
});

it("gives no field the focus otherwise", () => {
  const field = open();
  expect(document.activeElement).not.toBe(field);
});

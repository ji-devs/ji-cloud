import { afterEach, expect, it, vi } from "vitest";
import { byText, click, component, mount, unmountAll } from "../overlay/testing";
import { ModalConfirm } from "./modal-confirm";

afterEach(unmountAll);

it("cancels from the layer, the X and the button, and confirms", () => {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  mount(() => <ModalConfirm title="Delete?" content="Sure" confirmTestId="yes" onCancel={onCancel} onConfirm={onConfirm} />);
  const layer = component("ModalConfirm").children[0];
  if (layer instanceof HTMLElement) click(layer);
  click(component("ButtonIcon"));
  click(byText("Cancel"));
  expect(onCancel).toHaveBeenCalledTimes(3);
  click(byText("Confirm"));
  expect(document.querySelector('button[data-testid="yes"]')?.textContent).toBe("Confirm");
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it("shows one red button and the slotted content", () => {
  mount(() => <ModalConfirm dangerous renderCancel={false} confirmText="Delete" content="text" contentSlot={<b>node</b>} />);
  expect(document.querySelectorAll('[data-component="ButtonRect"]')).toHaveLength(1);
  expect(component("ButtonRect").dataset).toMatchObject({ color: "red", kind: "filled" });
  expect(component("ModalConfirm").textContent).not.toContain("text");
  expect(component("ModalConfirm").textContent).toContain("node");
});

it.each([false, null, undefined])("shows the text when the slot is %s", (slot) => {
  mount(() => <ModalConfirm content="text" contentSlot={slot} />);
  expect(byText("text")).toBeInstanceOf(HTMLElement);
});

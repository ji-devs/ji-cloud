import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { createMutable } from "../../../lib/mutable";
import { get, mount, unmountAll } from "../../../ui/overlay/testing";
import { boundChecked, boundValue } from "./bound-field";

afterEach(unmountAll);

it("writes an equal value too, over what the user did meanwhile", () => {
  const text = createMutable("Oak");
  const on = createMutable(false);
  function Fields() {
    return (
      <>
        <input type="text" ref={boundValue(() => text.signal())} />
        <input type="checkbox" ref={boundChecked(() => on.signal())} />
      </>
    );
  }
  mount(() => <Fields />);
  const field = get('[type="text"]', HTMLInputElement);
  const box = get('[type="checkbox"]', HTMLInputElement);
  expect([field.value, box.checked]).toEqual(["Oak", false]);
  field.value = "Oak  ";
  box.checked = true;
  text.set("Oak");
  on.set(false);
  flush();
  expect([field.value, box.checked]).toEqual(["Oak", false]);
});

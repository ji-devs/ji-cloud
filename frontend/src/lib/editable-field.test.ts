import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createEditableField, createNullableEditableField } from "./editable-field";

it("is unchanged until it is set, also to the same value", () => {
  const field = createEditableField("a");
  expect([field.get(), field.changed(), field.update()]).toEqual(["a", false, undefined]);
  field.set("a");
  expect([field.get(), field.changed(), field.update()]).toEqual(["a", true, "a"]);
  flush();
  expect([field.signal(), field.changedSignal()]).toEqual(["a", true]);
});

it("nullable: null is a change that unsets", () => {
  const field = createNullableEditableField("a");
  field.set(null);
  expect([field.get(), field.changed(), field.update()]).toEqual([null, true, null]);
  expect(createNullableEditableField<string>().get()).toBeNull();
});

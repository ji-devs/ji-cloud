import { flush } from "solid-js";
import { expect, it } from "vitest";
import { createEditableField, createNullableEditableField } from "./editable-field";

it("is changed while it differs from what it was at first", () => {
  const field = createEditableField("a");
  expect([field.get(), field.update()]).toEqual(["a", undefined]);
  field.set("b");
  flush();
  expect([field.signal(), field.changedSignal(), field.update()]).toEqual(["b", true, "b"]);
  field.set("a");
  flush();
  expect([field.signal(), field.changedSignal(), field.update()]).toEqual(["a", false, undefined]);
});

it("nullable: null is a change that unsets", () => {
  const field = createNullableEditableField("a");
  field.set(null);
  flush();
  expect([field.get(), field.changedSignal(), field.update()]).toEqual([null, true, null]);
  expect(createNullableEditableField<string>().get()).toBeNull();
});

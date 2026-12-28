// A property of a former custom element that its caller sets and the element itself changes too (open, visible,
// checked, selected, value, direction).
//
// Owns: elementProperty. Consumers: the components whose Lit element assigned `this.<property>` itself.
// The caller's value applies when the component is created and each time the caller's expression runs again, as a
// property binding wrote the element's field on each emission; between those the component's own writes stand.
// Cases: element-property.test.tsx.
import { untrack } from "solid-js";
import { createMutable, type Mutable } from "../lib/mutable";
import { routedEffect } from "../lib/routed";

/**
 * Call in a component body.
 * @param read reads the prop with its default, e.g. `() => props.open ?? false`
 * @returns `get()` is the element's field now, `signal()` its rendered value
 */
export function elementProperty<T>(read: () => T): Mutable<T> {
  const property = createMutable(untrack(read));
  // Boxed, so a value of any type T is a plain result for the effect.
  routedEffect(() => ({ value: read() }), ({ value }) => property.setNeq(value), { defer: true });
  return property;
}

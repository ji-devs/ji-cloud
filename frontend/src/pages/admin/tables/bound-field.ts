// A field that shows a signal's value, written on every emission.
//
// Owns: boundValue and boundChecked: a dominator prop_signal set the property each time the signal emitted, also with an
// equal value (dominator 0.5.31 src/dom.rs:711), which undoes what the user typed or ticked meanwhile. A compiled JSX
// attribute is also written when another changing attribute of the same template changes, so it can undo that at the wrong time.
// Consumers: the ClassMate check box, the fields of a school. Cases: bound-field.test.tsx.
import { routedEffect } from "../../../lib/routed";

function bound<E, T>(read: () => T, write: (field: E, value: T) => void): (field: E) => void {
  let field: E | undefined;
  routedEffect(
    () => ({ value: read() }),
    ({ value }) => {
      if (field !== undefined) write(field, value);
    },
  );
  return (element) => {
    field = element;
  };
}

/** Call in a component body; the result is the field's ref. */
export function boundValue(read: () => string): (field: HTMLInputElement | HTMLTextAreaElement) => void {
  return bound(read, (field, value) => {
    field.value = value;
  });
}

/** Call in a component body; the result is the check box's ref. */
export function boundChecked(read: () => boolean): (field: HTMLInputElement) => void {
  return bound(read, (field, value) => {
    field.checked = value;
  });
}

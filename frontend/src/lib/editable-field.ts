// A form value that remembers whether it was changed.
//
// Owns: createEditableField and createNullableEditableField. `update` is the value of the PATCH request's field:
// undefined is Keep (leave the key out), null is Unset. Consumers: the admin school pages.
// Cases: editable-field.test.ts.
import { createMutable } from "./mutable";

export interface EditableField<T> {
  /** The tracked read of the value. */
  signal(): T;
  get(): T;
  set(value: T): void;
  /** The tracked read of whether it differs from what it was at first. */
  changedSignal(): boolean;
  /** What the request sends. */
  update(): T | undefined;
}

export function createEditableField<T>(initial: T): EditableField<T> {
  const value = createMutable(initial);
  return {
    signal: () => value.signal(),
    get: () => value.get(),
    set: (next) => value.set(next),
    changedSignal: () => value.signal() !== initial,
    update: () => (value.get() === initial ? undefined : value.get()),
  };
}

/** null is no value, and sends an explicit null. */
export function createNullableEditableField<T>(initial: T | null = null): EditableField<T | null> {
  return createEditableField<T | null>(initial);
}

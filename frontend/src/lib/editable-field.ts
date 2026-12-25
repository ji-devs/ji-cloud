// A form value that remembers whether it was changed (frontend/apps/crates/utils/src/editable_field.rs).
//
// Owns: createEditableField and createNullableEditableField. `update` is the value of the PATCH request's field:
// undefined is Keep (leave the key out), null is Unset. Consumers: the admin school pages.
// Cases: editable-field.test.ts.
import { createMutable } from "./mutable";

export interface EditableField<T, U> {
  /** The tracked read of the value. */
  signal(): T;
  get(): T;
  /** Setting the same value again also counts as a change. */
  set(value: T): void;
  changed(): boolean;
  /** The tracked read of changed. */
  changedSignal(): boolean;
  /** What the request sends (From<EditableField> for UpdateNonNullable / UpdateNullable). */
  update(): U | undefined;
}

/** EditableField<NonNullable<T>>. */
export function createEditableField<T>(initial: T): EditableField<T, T> {
  const value = createMutable(initial);
  // Boxed: the value itself may be undefined or null.
  const update = createMutable<{ readonly value: T } | null>(null);
  return {
    signal: () => value.signal(),
    get: () => value.get(),
    set: (next) => {
      value.set(next);
      update.set({ value: next });
    },
    changed: () => update.get() !== null,
    changedSignal: () => update.signal() !== null,
    update: () => update.get()?.value,
  };
}

/** EditableField<Nullable<T>>: null is None, and sends an explicit null. */
export function createNullableEditableField<T>(initial: T | null = null): EditableField<T | null, T | null> {
  return createEditableField<T | null>(initial);
}

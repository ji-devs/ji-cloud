// Helpers of the four editable asset records.
//
// Owns: filling and reading a group of Mutable fields by name. Consumers: the files of this directory only.
// Cases: editable-asset.test.ts.
import type { Mutable } from "../mutable";

/** One Mutable per value. */
export type Fields<V extends object> = { readonly [K in keyof V]: Mutable<V[K]> };

/** Sets every named field in turn; each one notifies, also for an equal value. */
export function fillFields<V extends object>(fields: Fields<V>, values: V): void {
  for (const key of Object.keys(values) as Array<keyof V>) fields[key].set(values[key]);
}

/** A copy that shares no array or Set with the record it came from. */
export function copyCollection<T>(value: Set<T>): Set<T>;
export function copyCollection<T>(value: T[]): T[];
export function copyCollection<T>(value: Set<T> | T[]): Set<T> | T[] {
  return Array.isArray(value) ? [...value] : new Set(value);
}

/** DateTime::<Utc>::default(), the created_at of a record made from an id alone. */
export const EPOCH = "1970-01-01T00:00:00Z";

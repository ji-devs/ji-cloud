// What serde-wasm-bindgen does with a JavaScript value, for the frontend-owned message shapes.
//
// Owns: a small schema language (`Schema<T>`) whose `encode` writes a value exactly as the old Rust sender's
// serde_wasm_bindgen::to_value did (field order, unit variants as strings, Option::None as a present `undefined`, or
// as an absent key when the field has skip_serializing_if = "Option::is_none",
// HashMap as Map, HashSet as Array) and whose `decode` accepts exactly what the old receiver accepted. Two receiver
// versions exist in the old build and they differ:
//   - "0.6.5": serde_wasm_bindgen::from_value, called directly (asset/play jig/dom.rs:151, audio/mixer/mixer.rs:37,
//     audio/mixer/mixer_iframe.rs:35, legacy GIF worker state.rs:179);
//   - "0.3.1": dominator_helpers 0.7.2 `Message::try_serde_data` (every other iframe receiver).
// Consumers: iframe.ts, audio-mixer.ts and gif-worker.ts; lib/iframe and lib/audio through them.
// The `as T` casts below build a value from the field or variant specs, whose types are tied to T by Fields<T>,
// TupleValue<S> and EnumValue<S>; they never pass an unchecked input through.
// Cases: none of its own; serde-wasm-bindgen.test.ts pins every decision below against fixtures/receivers.json.
//
// Receiver rules, as observed on the old build (fixtures/receivers.json):
//   - a struct needs an object (an Array or a Map counts, with no usable keys); unknown keys are ignored; a string,
//     number, null or undefined is rejected;
//   - "0.6.5" asks `key in object`: an absent key is missing (Option fields become None, #[serde(default)] fields
//     take their default, any other field is a "missing field" error), but a key that is present with the value
//     undefined is read as undefined, so only an Option field accepts it;
//   - "0.3.1" reads every field, absent or not, from its value, so an absent key is read as undefined: Option
//     becomes None but #[serde(default)] is NOT applied and the field fails;
//   - an enum is a string (unit variant; a newtype variant whose content accepts undefined, i.e. an Option, reads it
//     as None) or a plain object with exactly one own key; a unit variant's content must be null or undefined;
//   - a tuple, a sequence and a map are read from any iterable (Array, Set, Map) first; a string is refused;
//   - a tuple needs at least as many elements as the tuple has; extra elements are ignored;
//   - a sequence takes the iterable's elements (a Map's are its [key, value] entries);
//   - a HashMap<usize, _> takes each element of the iterable as a pair: element[0] is the key (a number) and
//     element[1] the value, so [[7, v]], a Set of such arrays, a Map, and even [{0: 7, 1: v}] all read; extra pair
//     elements are ignored, a short pair fails on its missing value; a non-iterable object is read by its own keys,
//     which are strings and fail, so only an empty one passes. Both versions behave the same here;
//   - integers must be safe integers in range (usize is 32 bits on wasm32; -0 reads as 0); "0.6.5" also takes a
//     bigint in range for usize (read through u64), never for u8, u16 or u32;
//   - bool, String and f64 take only their own JavaScript type; a Uuid takes the forms uuid 1.2 parses.

import { rethrowIfCrash } from "../crash.ts";

/** The serde-wasm-bindgen version of the receiving code. */
export type SwbVersion = "0.3.1" | "0.6.5";

/** A value the receiver would have rejected (its from_value / try_serde_data returned Err). */
export class SwbDecodeError extends Error {
  override readonly name = "SwbDecodeError";
}

/** Encoder (Rust sender) and decoder (Rust receiver) of one Rust type's serde-wasm-bindgen form. */
export interface Schema<T> {
  readonly decode: (value: unknown, version: SwbVersion) => T;
  readonly encode: (value: T) => unknown;
}

/** The TypeScript value a schema stands for. */
export type SchemaValue<S> = S extends Schema<infer T> ? T : never;

/** Any schema, for constraints over lists of schemas of different types. */
export interface AnySchema {
  readonly decode: (value: unknown, version: SwbVersion) => unknown;
  readonly encode: (value: never) => unknown;
}

function fail(message: string): never {
  throw new SwbDecodeError(message);
}

function describe(value: unknown): string {
  if (value === undefined || value === null) return "unit value";
  if (typeof value === "string") return `string ${JSON.stringify(value)}`;
  if (typeof value === "number") return `floating point \`${value}\``;
  if (typeof value === "boolean") return `boolean \`${value}\``;
  if (typeof value === "bigint") return `integer \`${value}\``;
  if (Array.isArray(value)) return "sequence";
  return "map";
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return isObject(value) && !Array.isArray(value) && !(value instanceof Map) && !(value instanceof Set);
}

/** bool */
export const bool: Schema<boolean> = {
  decode: (value) => (typeof value === "boolean" ? value : fail(`invalid type: ${describe(value)}, expected a boolean`)),
  encode: (value) => value,
};

/** String */
export const string: Schema<string> = {
  decode: (value) => (typeof value === "string" ? value : fail(`invalid type: ${describe(value)}, expected a string`)),
  encode: (value) => value,
};

/** f64 (and f32 read as f64) */
export const f64: Schema<number> = {
  decode: (value) => (typeof value === "number" ? value : fail(`invalid type: ${describe(value)}, expected f64`)),
  encode: (value) => value,
};

function unsigned(name: string, max: number, takesBigint: boolean): Schema<number> {
  return {
    decode: (value, version) => {
      if (typeof value === "bigint" && takesBigint && version === "0.6.5") {
        if (value >= 0n && value <= BigInt(max)) return Number(value);
        return fail(`invalid value: integer \`${value}\`, expected ${name}`);
      }
      if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
        return fail(`invalid type: ${describe(value)}, expected ${name}`);
      }
      return value <= max ? value + 0 : fail(`invalid value: integer \`${value}\`, expected ${name}`);
    },
    encode: (value) => value,
  };
}

/** u8 */
export const u8 = unsigned("u8", 0xff, false);
/** u16 */
export const u16 = unsigned("u16", 0xffff, false);
/** u32 */
export const u32 = unsigned("u32", 0xffffffff, false);
/** usize: 32 bits on wasm32, the old build's target; serde reads it through u64, so 0.6.5 also takes a bigint. */
export const usize = unsigned("usize", 0xffffffff, true);

const HEX32 = /^[0-9a-fA-F]{32}$/;
const HYPHENATED = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/**
 * The canonical (lowercase, hyphenated) form of a string uuid 1.2's `Uuid::parse_str` accepts: hyphenated, simple
 * (32 hex digits), braced and urn:uuid forms, hex digits in any letter case, the prefix in lower case only. Throws SwbDecodeError otherwise.
 */
export function parseUuid(text: string): string {
  let body = text;
  if (body.length === 45 && body.startsWith("urn:uuid:")) body = body.slice(9);
  else if (body.length === 38 && body.startsWith("{") && body.endsWith("}")) body = body.slice(1, -1);
  let hex: string;
  if (HYPHENATED.test(body)) hex = body.replaceAll("-", "");
  else if (HEX32.test(body)) hex = body;
  else return fail(`UUID parsing failed: ${JSON.stringify(text)}`);
  hex = hex.toLowerCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** uuid::Uuid and every newtype over it (ModuleId, StableModuleId, AudioId, ...): a string. */
export const uuid: Schema<string> = {
  decode: (value) => (typeof value === "string" ? parseUuid(value) : fail(`invalid type: ${describe(value)}, expected a UUID string`)),
  // Rust wrote every Uuid lowercase and hyphenated.
  encode: (value) => parseUuid(value),
};

/** Option<T>: None is undefined on the way out; undefined and null both read as None. */
export function option<T>(inner: Schema<T>): Schema<T | undefined> {
  return {
    decode: (value, version) => (value === undefined || value === null ? undefined : inner.decode(value, version)),
    encode: (value) => (value === undefined ? undefined : inner.encode(value)),
  };
}

/** One field of a struct. `missing` is what serde does when the key is absent (see the receiver rules above). */
export interface Field<V> {
  readonly schema: Schema<V>;
  readonly missing?: "none" | "leave-out" | { readonly default: () => V };
}

/** A required field (no Option, no #[serde(default)]). */
export function field<V>(schema: Schema<V>): Field<V> {
  return { schema };
}

/** An Option<T> field. */
export function optionField<V>(schema: Schema<V>): Field<V | undefined> {
  return { schema: option(schema), missing: "none" };
}

/**
 * An Option<T> field with #[serde(skip_serializing_if = "Option::is_none")]: None is an absent key, not a present
 * undefined. The reader takes an absent key, undefined and null as None, which is an absent key here too.
 */
export function skippedOptionField<V>(schema: Schema<V>): Field<V | undefined> {
  return { schema: option(schema), missing: "leave-out" };
}

/** A #[serde(default)] field. */
export function defaultField<V>(schema: Schema<V>, fallback: () => V): Field<V> {
  return { schema, missing: { default: fallback } };
}

/** The fields of a struct, in Rust declaration order (the order the sender writes them in). */
export type Fields<T> = { readonly [K in keyof T]-?: Field<T[K]> };

/** A struct with named fields. */
export function struct<T extends object>(name: string, fields: Fields<T>): Schema<T> {
  const entries = Object.entries(fields) as [string, Field<unknown>][];
  return {
    decode: (value, version) => {
      if (!isObject(value)) return fail(`invalid type: ${describe(value)}, expected struct ${name}`);
      const source = value as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [key, spec] of entries) {
        const raw = source[key];
        if (version === "0.6.5" && !(key in source)) {
          if (spec.missing === "leave-out") continue;
          if (spec.missing === "none") out[key] = undefined;
          else if (spec.missing !== undefined) out[key] = spec.missing.default();
          else fail(`missing field \`${key}\``);
          continue;
        }
        const decoded = spec.schema.decode(raw, version);
        if (decoded === undefined && spec.missing === "leave-out") continue;
        out[key] = decoded;
      }
      return out as T;
    },
    encode: (value) => {
      const source = value as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [key, spec] of entries) {
        const encoded = spec.schema.encode(source[key]);
        if (encoded === undefined && spec.missing === "leave-out") continue;
        out[key] = encoded;
      }
      return out;
    },
  };
}

type TupleValue<S extends readonly AnySchema[]> = { -readonly [I in keyof S]: SchemaValue<S[I]> };

/** A tuple (or the fields of a tuple variant). */
export function tuple<const S extends readonly AnySchema[]>(items: S): Schema<TupleValue<S>> {
  return {
    decode: (value, version) => {
      const list = iterated(value) ?? fail(`invalid type: ${describe(value)}, expected a tuple of size ${items.length}`);
      if (list.length < items.length) return fail(`invalid length ${list.length}, expected a tuple of size ${items.length}`);
      return items.map((item, i) => item.decode(list[i], version)) as TupleValue<S>;
    },
    encode: (value) => items.map((item, i) => item.encode((value as unknown[])[i] as never)),
  };
}

/** The elements of an Array, a Set or a Map (its [key, value] entries); undefined for anything else. */
function iterated(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (value instanceof Set || value instanceof Map) return [...value];
  return undefined;
}

/** One map entry read from an iterable element: element[0] and element[1], read as properties. */
function pairOf(element: unknown): [unknown, unknown] {
  if (!isObject(element)) return fail(`invalid type: ${describe(element)}, expected a map entry`);
  const entry = element as Record<string, unknown>;
  return [entry["0"], entry["1"]];
}

function elements(value: unknown, what: string): unknown[] {
  return iterated(value) ?? fail(`invalid type: ${describe(value)}, expected ${what}`);
}

/** Vec<T> */
export function vec<T>(item: Schema<T>): Schema<T[]> {
  return {
    decode: (value, version) => elements(value, "a sequence").map((x) => item.decode(x, version)),
    encode: (value) => value.map((x) => item.encode(x)),
  };
}

/**
 * HashSet<T>: written as an Array in HashSet iteration order, which is not stable in the old build; compare as sets.
 * Read from an Array or a Set.
 */
export function hashSet<T>(item: Schema<T>): Schema<T[]> {
  const inner = vec(item);
  // A Rust HashSet cannot hold a value twice.
  return { decode: inner.decode, encode: (value) => inner.encode([...new Set(value)]) };
}

/** HashMap<usize, V>: a Map with number keys, in HashMap iteration order (compare as a map, not by order). */
export function usizeMap<V>(item: Schema<V>): Schema<Map<number, V>> {
  return {
    decode: (value, version) => {
      const list = iterated(value);
      let entries: [unknown, unknown][];
      if (list !== undefined) entries = list.map(pairOf);
      else if (isObject(value)) entries = Object.entries(value);
      else return fail(`invalid type: ${describe(value)}, expected a map`);
      return new Map(entries.map(([k, v]) => [usize.decode(k, version), item.decode(v, version)]));
    },
    encode: (value) => new Map([...value].map(([k, v]) => [k, item.encode(v)])),
  };
}

const UNIT = { kind: "unit" } as const;

/** A unit enum variant (`Next`): written as its name. */
export function unit(): typeof UNIT {
  return UNIT;
}

/** A variant with content: newtype (`AddPoints(u32)`), tuple (`Start(A, B)`, give a tuple schema) or struct. */
export function content<T>(schema: Schema<T>): { readonly kind: "content"; readonly schema: Schema<T> } {
  return { kind: "content", schema };
}

type VariantSpec = typeof UNIT | { readonly kind: "content"; readonly schema: AnySchema };

/** The union of variant values of an externally tagged enum spec. */
export type EnumValue<S> = {
  [K in keyof S & string]: S[K] extends { readonly kind: "unit" }
    ? K
    : S[K] extends { readonly kind: "content"; readonly schema: Schema<infer C> }
      ? { [P in K]: C }
      : never;
}[keyof S & string];

/** An externally tagged enum (serde's default representation). */
export function externalEnum<const S extends Record<string, VariantSpec>>(name: string, variants: S): Schema<EnumValue<S>> {
  const lookup = (key: string): VariantSpec =>
    Object.hasOwn(variants, key) ? (variants[key] as VariantSpec) : fail(`unknown variant \`${key}\`, expected one of ${Object.keys(variants).join(", ")}`);
  const read = (key: string, inner: unknown, version: SwbVersion): unknown => {
    const spec = lookup(key);
    if (spec.kind === "unit") {
      if (inner === undefined || inner === null) return key;
      return fail(`invalid type: ${describe(inner)}, expected unit`);
    }
    return { [key]: spec.schema.decode(inner, version) };
  };
  return {
    decode: (value, version) => {
      if (typeof value === "string") return read(value, undefined, version) as EnumValue<S>;
      if (!isPlainObject(value)) return fail(`invalid type: ${describe(value)}, expected enum ${name}`);
      const keys = Object.keys(value);
      if (keys.length !== 1) return fail(`invalid length ${keys.length}, expected 1`);
      const key = keys[0] as string;
      return read(key, value[key], version) as EnumValue<S>;
    },
    encode: (value) => {
      if (typeof value === "string") return value;
      const [key, inner] = Object.entries(value as Record<string, unknown>)[0] as [string, unknown];
      const spec = lookup(key);
      return spec.kind === "unit" ? key : { [key]: spec.schema.encode(inner as never) };
    },
  };
}

/** The value of an adjacently tagged enum (`#[serde(tag = T, content = C)]`) whose variants all carry content. */
export type AdjacentValue<S, Tag extends string, Content extends string> = {
  [K in keyof S & string]: S[K] extends { readonly kind: "content"; readonly schema: Schema<infer C> } ? { [P in Tag]: K } & { [P in Content]: C } : never;
}[keyof S & string];

/** An adjacently tagged enum whose variants all carry content (`{ kind: "load", data: [...] }`). */
export function adjacentEnum<const S extends Record<string, { readonly kind: "content"; readonly schema: AnySchema }>, const Tag extends string, const Content extends string>(
  name: string,
  tag: Tag,
  contentKey: Content,
  variants: S,
): Schema<AdjacentValue<S, Tag, Content>> {
  const lookup = (key: unknown): AnySchema => {
    if (typeof key !== "string") return fail(`invalid type: ${describe(key)}, expected variant identifier of ${name}`);
    if (!Object.hasOwn(variants, key)) return fail(`unknown variant \`${key}\`, expected one of ${Object.keys(variants).join(", ")}`);
    return (variants[key] as { readonly schema: AnySchema }).schema;
  };
  return {
    decode: (value, version) => {
      if (!isObject(value)) return fail(`invalid type: ${describe(value)}, expected adjacently tagged enum ${name}`);
      const source = value as Record<string, unknown>;
      const schema = lookup(source[tag]);
      if (source[contentKey] === undefined) return fail(`missing field \`${contentKey}\``);
      return { [tag]: source[tag], [contentKey]: schema.decode(source[contentKey], version) } as AdjacentValue<S, Tag, Content>;
    },
    encode: (value) => {
      const source = value as Record<string, unknown>;
      return { [tag]: source[tag], [contentKey]: lookup(source[tag]).encode(source[contentKey] as never) };
    },
  };
}

/** Runs a decoder and reports acceptance the way the old receivers' `if let Ok(..)` did. */
export function tryDecode<T>(schema: Pick<Schema<T>, "decode">, value: unknown, version: SwbVersion): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: schema.decode(value, version) };
  } catch (e) {
    rethrowIfCrash(e);
    if (e instanceof SwbDecodeError) return { ok: false, error: e.message };
    throw e;
  }
}

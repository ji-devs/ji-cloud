// The answer to a preview frame that waits for its module data: the data as the wasm build wrote it.
//
// Owns: IframeInit<RawData> of components/src/module/_common/edit/entry/base/dom/preview.rs:235-243, as
// serde_wasm_bindgen 0.6.5 writes it, from the API's form the editor keeps:
//   - None (null) is a present key with undefined;
//   - ModuleAssist gains `always_show`, which only the wasm build writes (shared/rust/src/domain/module/body.rs:503-505);
//   - a field with skip_serializing_if is left out when it is empty (the kind's RawFields.leftOut);
//   - an f32 is written as the nearest double of its single precision (RawFields.singlePrecision).
// It goes by field names, which mean one thing in all of a module body.
// External contract: the player frame reads it (module/shell/play/raw-data.ts), old builds of it included.
// Consumers: preview.tsx. Cases: raw-data-message.test.ts (the iframe-init-raw goldens).
import type { RawFields } from "../strategy";

/** The fields of type ModuleAssist. */
const MODULE_ASSIST_FIELDS: ReadonlySet<string> = new Set(["instructions", "feedback"]);

function isLeftOut(key: string, value: unknown, { leftOut = {} }: RawFields): boolean {
  if (!Object.hasOwn(leftOut, key)) return false;
  return leftOut[key] === "none" ? value === null || value === undefined : Array.isArray(value) && value.length === 0;
}

function toWasmField(key: string, value: unknown, fields: RawFields): unknown {
  if (typeof value === "number" && fields.singlePrecision?.includes(key) === true) return Math.fround(value);
  const written = toWasmForm(value, fields);
  return MODULE_ASSIST_FIELDS.has(key) && typeof written === "object" && written !== null && !("always_show" in written) ? { ...written, always_show: false } : written;
}

function toWasmForm(value: unknown, fields: RawFields): unknown {
  if (value === null) return undefined;
  if (Array.isArray(value)) return value.map((item: unknown) => toWasmForm(item, fields));
  if (typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key, content]) => !isLeftOut(key, content, fields))
      .map(([key, content]) => [key, toWasmField(key, content, fields)]),
  );
}

/** IframeInit::new(raw_data), ready to post; `fields` are the kind's (ModuleEditStrategy.rawFields). */
export function rawDataMessage(rawData: unknown, fields: RawFields = {}): { readonly data: unknown } {
  return { data: toWasmForm(rawData, fields) };
}

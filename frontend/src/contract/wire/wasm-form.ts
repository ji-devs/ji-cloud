// The serde-wasm-bindgen form of a generated (backend JSON) type.
//
// Owns: the type-level mapping from a type in generated/types.ts, which describes the JSON the API writes, to the
// JavaScript value the old wasm build produced from the same Rust type with serde_wasm_bindgen 0.6.5 (the form every
// frame message and the editor-preview raw module data carry):
//   - Option::None is a present key holding undefined, never null; a field with skip_serializing_if = "Option::is_none"
//     is an absent key instead;
//   - HashMap is a Map (keys as their Rust type: numbers for usize);
//   - ModuleAssist gains `always_show`, which the wasm build writes and the backend build skips
//     (`#[cfg_attr(feature = "backend", serde(skip))]`, shared/rust/src/domain/module/body.rs:506-508).
// Consumers: iframe.ts and the module editor/player shells that post or read raw module data. It is a type only:
// the runtime adapter from API JSON to this form does not exist yet.
// Cases: none of its own; the raw-data goldens in fixtures/iframe-messages.json are typed with it.
import type { Audio, ModuleAssist } from "../generated/types";

/** ModuleAssist as the wasm build writes it (field order text, audio, always_show). */
export type WasmModuleAssist = { text: string | undefined; audio: Audio | undefined; always_show: boolean };

type WasmObject<T> = string extends keyof T
  ? Map<string, WasmForm<T[string & keyof T]>>
  : number extends keyof T
    ? Map<number, WasmForm<T[number & keyof T]>>
    : { [K in keyof T]: WasmForm<T[K]> };

/** The serde-wasm-bindgen 0.6.5 value of a generated type. */
export type WasmForm<T> = T extends null
  ? undefined
  : T extends string | number | boolean | undefined
    ? T
    : T extends readonly unknown[]
      ? { [K in keyof T]: WasmForm<T[K]> }
      : T extends object
        ? [T] extends [ModuleAssist]
          ? [ModuleAssist] extends [T]
            ? WasmModuleAssist
            : WasmObject<T>
          : WasmObject<T>
        : T;

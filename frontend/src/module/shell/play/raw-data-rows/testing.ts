// The recorded answers of the old players to raw data, for the tests of the decodeRaw of every kind.
//
// Owns: test helpers only: the rows "module-player-raw:<kind>" of contract/wire/fixtures/receivers.json, each with the
// message that was sent, rebuilt from its golden with the transformation the capture applied to it.
// Consumers: ../raw-data.test.ts and the raw data tests of the kinds and groups. Cases: none of its own.
import { readFileSync } from "node:fs";
import { fromWireJson, type Result, type WireJson } from "../../../../contract/index";

const FIXTURES = "src/contract/wire/fixtures";
const RECEIVER = "module-player-raw:";

interface Row {
  readonly receiver: string;
  /** `<group>/<name>` of the golden. */
  readonly message: string;
  readonly variant: string;
  readonly accepted: boolean;
}

export interface RawDataRow {
  readonly variant: string;
  readonly message: unknown;
  readonly accepted: boolean;
}

const readFixture = (name: string): unknown => JSON.parse(readFileSync(`${FIXTURES}/${name}`, "utf8"));
const rows = (readFixture("receivers.json") as { goldens: Row[] }).goldens.filter(({ receiver }) => receiver.startsWith(RECEIVER));
const goldens = (readFixture("iframe-messages.json") as { messages: { group: string; name: string; value: WireJson }[] }).messages;

/** Every kind that has rows, in kebab case. */
export const RAW_DATA_KINDS: readonly string[] = [...new Set(rows.map(({ receiver }) => receiver.slice(RECEIVER.length)))];
export const RAW_DATA_ROW_COUNT = rows.length;

/** The value with `change` applied to it and then to everything in it. */
function walk(value: unknown, change: (value: unknown) => unknown): unknown {
  const changed = change(value);
  if (changed instanceof Map) return new Map([...changed].map(([key, item]) => [key, walk(item, change)]));
  if (Array.isArray(changed)) return changed.map((item: unknown) => walk(item, change));
  if (typeof changed !== "object" || changed === null || changed instanceof Set) return changed;
  return Object.fromEntries(Object.entries(changed).map(([key, item]) => [key, walk(item, change)]));
}
const withoutMaps = (value: unknown): unknown => walk(value, (item) => (item instanceof Map ? Object.fromEntries(item) : item));
const withoutUndefinedKeys = (item: unknown): unknown =>
  typeof item === "object" && item !== null && !Array.isArray(item) && !(item instanceof Map) && !(item instanceof Set)
    ? Object.fromEntries(Object.entries(item).filter(([, content]) => content !== undefined))
    : item;

/** The capture's transformations; the same rules as variantInput of contract/wire/serde-wasm-bindgen.test.ts. */
function variantOf(golden: { readonly data: Record<string, unknown> }, variant: string): unknown {
  const { data } = golden;
  /** The variants "variant-…" are recorded for data of one field: `content`. */
  const only = (): readonly [string, unknown] => {
    const [entry, ...others] = Object.entries(data);
    if (entry === undefined || others.length > 0) throw new Error(`${variant} needs data of one field`);
    return entry;
  };
  switch (variant) {
    case "golden":
      return golden;
    case "maps-as-plain-objects":
      return withoutMaps(golden);
    case "undefined-keys-dropped":
      return walk(golden, withoutUndefinedKeys);
    case "undefined-as-null":
      return walk(golden, (item) => (item === undefined ? null : item));
    case "json-roundtrip":
      return JSON.parse(JSON.stringify(withoutMaps(golden)));
    case "json-string":
      return JSON.stringify(withoutMaps(golden));
    case "envelope-extra-key":
      return { ...golden, extra: 1 };
    case "envelope-without-data":
      return {};
    case "data-null":
      return { data: null };
    case "data-undefined":
      return { data: undefined };
    case "struct-extra-key":
      return { data: { ...data, extra: 1 } };
    case "unknown-variant":
      return { data: "NoSuchVariant" };
    case "variant-lowercase":
      return { data: { [only()[0].toLowerCase()]: only()[1] } };
    case "variant-two-keys":
      return { data: { [only()[0]]: only()[1], Other: 1 } };
    case "variant-as-string":
      return { data: only()[0] };
    case "variant-content-extra-key":
      return { data: { [only()[0]]: { ...(only()[1] as object), extra: 1 } } };
    default:
      throw new Error(`unknown variant ${variant}`);
  }
}

/** The rows of one kind. Throws for a kind without rows, so a misspelt kind cannot pass. */
export function rawDataRows(kind: string): readonly RawDataRow[] {
  const found = rows.filter(({ receiver }) => receiver === `${RECEIVER}${kind}`);
  if (found.length === 0) throw new Error(`no rows for ${kind}`);
  return found.map(({ message, variant, accepted }) => {
    const golden = goldens.find(({ group, name }) => `${group}/${name}` === message);
    if (golden === undefined) throw new Error(`no golden ${message}`);
    return { variant, message: variantOf(fromWireJson(golden.value) as { data: Record<string, unknown> }, variant), accepted };
  });
}

/** What the player's frame does with a message (../entry/entry.tsx IframeWaitRaw): only an object is read, and of it `data`. */
export function receives(decodeRaw: (value: unknown) => Result<unknown, string>, message: unknown): boolean {
  return typeof message === "object" && message !== null && decodeRaw(Reflect.get(message, "data")).ok;
}

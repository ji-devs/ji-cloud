// The query-string encoder of the typed client: serde_qs 0.8.5 as the Rust client calls it
// (frontend/apps/crates/utils/src/fetch.rs:479, serde_qs::to_string).
//
// Owns: byte-for-byte reproduction of the old query strings, including the forms the backend decodes
// differently (bracketed sequences it ignores: privacyLevel[0]=public, see the contract guide's "Query
// strings"); those are preserved defects of the wire, not fixed here. Consumers: client.ts (every GET with a
// request) and the route URLs that the old code built with serde_qs. Cases: client.test.ts replays all query
// goldens of src/contract/generated/query-fixtures.ts.
import type { QueryField } from "./client-meta";

/** Bytes serde_qs leaves as they are: ASCII alphanumerics and ` * - . _` (space then becomes `+`). */
function isQsUnreserved(byte: number): boolean {
  return (
    (byte >= 0x30 && byte <= 0x39) ||
    (byte >= 0x41 && byte <= 0x5a) ||
    (byte >= 0x61 && byte <= 0x7a) ||
    byte === 0x20 ||
    byte === 0x2a ||
    byte === 0x2d ||
    byte === 0x2e ||
    byte === 0x5f
  );
}

const utf8 = new TextEncoder();

/** percent_encode(value, QS_ENCODE_SET) then replace_space (serde_qs-0.8.5 src/ser.rs:13-18, 107-120). */
export function qsEncode(text: string): string {
  let out = "";
  for (const byte of utf8.encode(text)) {
    if (byte === 0x20) out += "+";
    else if (isQsUnreserved(byte)) out += String.fromCharCode(byte);
    else out += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`;
  }
  return out;
}

/**
 * Rust's Display for an f64 (and for the integers of the query types, which JavaScript holds as doubles): the
 * shortest digits that read back as the same double, never in exponent notation (1e21 prints as
 * 1000000000000000000000, 1e-7 as 0.0000001), negative zero as -0, infinities as inf and -inf.
 * JavaScript's String() gives the same shortest digits, so only its exponent form is rewritten.
 */
export function rustNumberDisplay(value: number): string {
  if (Object.is(value, -0)) return "-0";
  if (value === Infinity) return "inf";
  if (value === -Infinity) return "-inf";
  const js = String(value);
  const match = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(js);
  if (match === null) return js;
  const [, sign = "", lead = "", frac = "", exp = "0"] = match;
  const digits = lead + frac;
  const point = 1 + Number(exp);
  if (point <= 0) return `${sign}0.${"0".repeat(-point)}${digits}`;
  if (point >= digits.length) return `${sign}${digits}${"0".repeat(point - digits.length)}`;
  return `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}

export function field(value: object, name: string): unknown {
  return Object.prototype.hasOwnProperty.call(value, name) ? (value as Record<string, unknown>)[name] : undefined;
}

function write(parts: string[], key: string, value: unknown, nested: readonly QueryField[] | null): void {
  // None is not written at all (serialize_none); a skipped field is absent from the value.
  if (value === null || value === undefined) return;
  if (Array.isArray(value)) {
    value.forEach((item: unknown, index) => write(parts, `${key}[${index}]`, item, nested));
    return;
  }
  if (typeof value === "object") {
    if (nested === null) throw new Error(`query: ${key} is an object but the contract says it is a value`);
    for (const [name, inner] of nested) write(parts, `${key}[${qsEncode(name)}]`, field(value, name), inner);
    return;
  }
  if (typeof value === "string") parts.push(`${key}=${qsEncode(value)}`);
  else if (typeof value === "number") parts.push(`${key}=${qsEncode(rustNumberDisplay(value))}`);
  else if (typeof value === "boolean") parts.push(`${key}=${value ? "true" : "false"}`);
  else throw new Error(`query: ${key} has a ${typeof value}, which serde_qs never writes`);
}

/** serde_qs::to_string of a request whose fields, in Rust order, are `fields`. */
export function encodeQuery(fields: readonly QueryField[], value: object): string {
  const parts: string[] = [];
  for (const [name, nested] of fields) write(parts, qsEncode(name), field(value, name), nested);
  return parts.join("&");
}

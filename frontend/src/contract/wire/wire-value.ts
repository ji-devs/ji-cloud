// Lossless JSON form of a structured-clone value ("wire-value" encoding, version 1).
//
// Owns: how the wire fixtures store values that postMessage carries but JSON cannot: undefined, Map, Set, bigint,
// NaN, the infinities, -0 and null-prototype objects. Every message golden under fixtures/ is written in this form,
// by the same algorithm the capture used on the old build, so the fixture bytes are
// compared with JSON.stringify(toWireJson(value)).
// Consumers: the wire fixture tests; any later case that records frame messages for a differential comparison.
// Cases: none of its own; it is the storage form of the wire goldens.

/** A JSON value. */
export type WireJson = null | boolean | number | string | WireJson[] | { [key: string]: WireJson };

/** Thrown for a value the encoding cannot represent (functions, symbols, class instances, array holes, `$` keys). */
export class WireValueError extends Error {
  override readonly name = "WireValueError";
}

function encode(value: unknown, path: string): WireJson {
  if (value === undefined) return { $undefined: true };
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") {
    if (Number.isNaN(value)) return { $number: "NaN" };
    if (value === Infinity) return { $number: "Infinity" };
    if (value === -Infinity) return { $number: "-Infinity" };
    if (Object.is(value, -0)) return { $number: "-0" };
    return value;
  }
  if (typeof value === "bigint") return { $bigint: value.toString() };
  if (Array.isArray(value)) {
    const out: WireJson[] = [];
    for (let i = 0; i < value.length; i++) {
      if (!(i in value)) throw new WireValueError(`array hole at ${path}[${i}]`);
      out.push(encode(value[i], `${path}[${i}]`));
    }
    return out;
  }
  if (value instanceof Map) {
    return { $map: Array.from(value.entries(), ([k, v], i) => [encode(k, `${path}.key${i}`), encode(v, `${path}.value${i}`)]) };
  }
  if (value instanceof Set) return { $set: Array.from(value.values(), (v, i) => encode(v, `${path}.item${i}`)) };
  if (typeof value === "object") {
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new WireValueError(`non-plain object at ${path}`);
    const out: { [key: string]: WireJson } = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("$")) throw new WireValueError(`key starting with $ at ${path}`);
      out[k] = encode(v, `${path}.${k}`);
    }
    return proto === null ? { $nullProto: out } : out;
  }
  throw new WireValueError(`unsupported ${typeof value} at ${path}`);
}

/** The JSON form of a structured-clone value. */
export function toWireJson(value: unknown): WireJson {
  return encode(value, "$");
}

const SPECIAL_NUMBERS: Readonly<Record<string, number>> = { NaN: NaN, Infinity: Infinity, "-Infinity": -Infinity, "-0": -0 };

function isTagged(json: { [key: string]: WireJson }, tag: string): boolean {
  const keys = Object.keys(json);
  return keys.length === 1 && keys[0] === tag;
}

/** The structured-clone value a JSON form stands for (inverse of toWireJson). */
export function fromWireJson(json: WireJson): unknown {
  if (json === null || typeof json !== "object") return json;
  if (Array.isArray(json)) return json.map(fromWireJson);
  if (isTagged(json, "$undefined")) return undefined;
  const number = json["$number"];
  if (isTagged(json, "$number") && typeof number === "string" && number in SPECIAL_NUMBERS) return SPECIAL_NUMBERS[number];
  const bigint = json["$bigint"];
  if (isTagged(json, "$bigint") && typeof bigint === "string") return BigInt(bigint);
  const map = json["$map"];
  if (isTagged(json, "$map") && Array.isArray(map)) {
    return new Map(
      map.map((entry) => {
        if (!Array.isArray(entry) || entry.length !== 2) throw new WireValueError("a $map entry is not a [key, value] pair");
        return [fromWireJson(entry[0] ?? null), fromWireJson(entry[1] ?? null)];
      }),
    );
  }
  const set = json["$set"];
  if (isTagged(json, "$set") && Array.isArray(set)) return new Set(set.map(fromWireJson));
  const nullProto = json["$nullProto"];
  if (isTagged(json, "$nullProto") && nullProto !== null && typeof nullProto === "object" && !Array.isArray(nullProto)) {
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [k, v] of Object.entries(nullProto)) out[k] = fromWireJson(v);
    return out;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(json)) {
    if (k.startsWith("$")) throw new WireValueError(`unknown tag ${k}`);
    out[k] = fromWireJson(v);
  }
  return out;
}

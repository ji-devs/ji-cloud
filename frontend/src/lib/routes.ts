// Routes: a Route value printed as its URL (routeToString, `From<&Route> for String`) and a URL read back as a
// Route (routeFromUrl, `Route::from_url`), plus get_param / is_param_bool / get_param_index and
// AdminRoute::allowed_user_scope, all of frontend/apps/crates/utils/src/routes.rs.
//
// Owns: every page URL and its query spelling, and the serde_qs 0.8.5 reading (strict mode, depth 5) of the query
// structs routes.rs parses, including the inputs that crash. External contract: the paths, path segments and query
// names (/admin/features-jigs, draft_or_live, play_token, players_name, is_student, quota, direction, scoring,
// drag_assist, draft=true, page, promo, code, isRated, ...) are in bookmarks, shared links, emails, the Stripe and
// OAuth return URLs and the pages server; none may change.
// Also the router URL (dominator::routing::url) and the navigation helpers: redirect, push_state, go_to,
// on_click_go_to_url! and link! (also dominator's own link!, urlLinkProps).
// Consumers: lib/api (the /user/no-auth redirect), the page routers and every link.
// Cases: routes.test.ts replays every row of contract/wire/fixtures/routes.json (to_string, from_url, the forms
// that do not round-trip and the crash rows in both crash modes) and of fixtures/route-queries.json (the query
// structs and path segments run through the real serde_qs / uuid / csv crates, values and debug_log error texts);
// the _shared-chrome page cases.
import {
  qsEncode,
  rustNumberDisplay,
  type AdminRoute,
  type AiCreatorRoute,
  type AssetEditRoute,
  type AssetPlayRoute,
  type AssetRoute,
  type ClassroomRoute,
  type CommunityRoute,
  type CommunitySearchQuery,
  type CoursePlayerOptions,
  type DevRoute,
  type HomeRoute,
  type JigPlayerOptions,
  type KidsRoute,
  type ConnectedAppRequest,
  type LoginQuery,
  type ModuleRoute,
  type PlaylistPlayerOptions,
  type RegisterQuery,
  type Result,
  type Route,
  type RouteAssetId,
  type RouteDraftOrLive,
  type RouteImageSearchQuery,
  type RouteImageSize,
  type RouteModuleKind,
  type RouteOAuthUserProfile,
  type RoutePlanType,
  type RouteTextDirection,
  type SearchQueryParams,
  type SetupIntentStatus,
  type StripeRedirectParams,
  type UserRoute,
  type UserScope,
  type WelcomeParams,
} from "../contract/index";
import { createSignal, type Accessor, type Setter } from "solid-js";
import { expectOkJi, panic, rethrowIfCrash, unwrapOkJi, type UnwrapJi } from "./crash";
import { REMOTE_TARGET, type RemoteTarget } from "./env";

/** What routeFromUrl reads and does besides parsing. */
export interface RouteEnv {
  /** location.set_pathname (routes.rs:858). */
  setPathname(pathname: string): void;
  /** The unwrap_ji / expect_ji family of this build (lib/crash). */
  crash: Pick<UnwrapJi, "unwrapOkJi" | "expectOkJi">;
}

/** The page's environment: the current location and this build's crash family. */
export const BROWSER_ROUTE_ENV: RouteEnv = {
  setPathname: (pathname) => {
    window.location.pathname = pathname;
  },
  crash: { unwrapOkJi, expectOkJi },
};

/** The Route lib/api redirects to when the API answers 401 (frontend/apps/crates/utils/src/fetch.rs:498). */
export const NO_AUTH_ROUTE: Route = { User: "NoAuth" };

// ---------- names the URLs spell ----------

/** PlanType::as_str / TryFrom<&str> (shared/rust/src/domain/billing.rs:817, 1212). */
const PLAN_SLUGS: Record<RoutePlanType, string> = {
  IndividualBasicMonthly: "individual-basic-monthly",
  IndividualBasicAnnually: "individual-basic-annually",
  IndividualProMonthly: "individual-pro-monthly",
  IndividualProAnnually: "individual-pro-annually",
  SchoolLevel1Monthly: "school-level-1-monthly",
  SchoolLevel2Monthly: "school-level-2-monthly",
  SchoolLevel3Monthly: "school-level-3-monthly",
  SchoolLevel4Monthly: "school-level-4-monthly",
  SchoolUnlimitedMonthly: "school-unlimited-monthly",
  SchoolLevel1Annually: "school-level-1-annually",
  SchoolLevel2Annually: "school-level-2-annually",
  SchoolLevel3Annually: "school-level-3-annually",
  SchoolLevel4Annually: "school-level-4-annually",
  SchoolUnlimitedAnnually: "school-unlimited-annually",
};

/** ModuleKind::as_str / FromStr (shared/rust/src/domain/module.rs:142). */
const MODULE_KIND_SLUGS: Record<RouteModuleKind, string> = {
  Cover: "cover",
  Flashcards: "flashcards",
  Matching: "matching",
  Memory: "memory",
  Poster: "poster",
  TappingBoard: "tapping-board",
  Tracing: "tracing",
  Video: "video",
  CardQuiz: "card-quiz",
  DragDrop: "drag-drop",
  Legacy: "legacy",
  ResourceCover: "resource-cover",
  FindAnswer: "find-answer",
  WordPuzzles: "word-puzzles",
  Embed: "embed",
  HtmlPackage: "html-package",
  AlefBetWheel: "alef-bet-wheel",
  ShoreshWheel: "shoresh-wheel",
  DigSite: "dig-site",
  SayIt: "say-it",
};

type AssetIdKind = "JigId" | "PlaylistId" | "ResourceId" | "CourseId";

/** AssetType's Display / TryFrom<&str> (shared/rust/src/domain/asset.rs:76, 137), by AssetId variant. */
const ASSET_TYPE_SLUGS: Record<AssetIdKind, string> = {
  JigId: "jig",
  PlaylistId: "playlist",
  ResourceId: "resource",
  CourseId: "course",
};

/** Uuid::from_u128(0), the id of the /debug routes. */
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

function slugLookup<K extends string>(slugs: Record<K, string>, slug: string): K | undefined {
  for (const [name, value] of Object.entries<string>(slugs)) {
    if (value === slug) return name as K;
  }
  return undefined;
}

function assetIdParts(assetId: RouteAssetId): [AssetIdKind, string] {
  if ("JigId" in assetId) return ["JigId", assetId.JigId];
  if ("PlaylistId" in assetId) return ["PlaylistId", assetId.PlaylistId];
  if ("ResourceId" in assetId) return ["ResourceId", assetId.ResourceId];
  return ["CourseId", assetId.CourseId];
}

function toAssetId(kind: AssetIdKind, uuid: string): RouteAssetId {
  switch (kind) {
    case "JigId":
      return { JigId: uuid };
    case "PlaylistId":
      return { PlaylistId: uuid };
    case "ResourceId":
      return { ResourceId: uuid };
    case "CourseId":
      return { CourseId: uuid };
  }
}

// ---------- Rust error texts ----------
// A Result's error is an Error whose message is the Rust Debug text, so the debug_log panic message
// ("`unwrap_ji` failed: <Debug>", lib/crash) reads as the old console line.

function rustErr<T>(debug: string): Result<T, Error> {
  return { ok: false, error: new Error(debug) };
}

const ok = <T>(value: T): Result<T, Error> => ({ ok: true, value });

function rustEscape(ch: string, quote: "'" | '"'): string {
  if (ch === "\\") return "\\\\";
  if (ch === quote) return `\\${quote}`;
  if (ch === "\n") return "\\n";
  if (ch === "\r") return "\\r";
  if (ch === "\t") return "\\t";
  if (ch === "\0") return "\\0";
  // char::escape_debug_ext: what core::unicode::printable calls non-printable (the categories below, the space
  // excepted) and, for Debug, every Grapheme_Extend char become \u{hex}.
  if (NOT_PRINTABLE.test(ch)) return `\\u{${(ch.codePointAt(0) ?? 0).toString(16)}}`;
  return ch;
}

const NOT_PRINTABLE = /^(?:[\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Grapheme_Extend}]|(?! )\p{Zs})$/u;

/** `{:?}` of a str. */
function rustDebugStr(text: string): string {
  return `"${Array.from(text, (ch) => rustEscape(ch, '"')).join("")}"`;
}

/** `{:?}` of a char. */
function rustDebugChar(ch: string): string {
  return `'${rustEscape(ch, "'")}'`;
}

type IntErrorKind = "Empty" | "InvalidDigit" | "PosOverflow" | "NegOverflow";

const INT_ERROR_DISPLAY: Record<IntErrorKind, string> = {
  Empty: "cannot parse integer from empty string",
  InvalidDigit: "invalid digit found in string",
  PosOverflow: "number too large to fit in target type",
  NegOverflow: "number too small to fit in target type",
};

/** `<int>::from_str` (or from_str_radix) for an integer type in [min, max]: an optional sign, then digits of `radix`. */
function parseRustInt(text: string, min: number, max: number, radix = 10): { ok: true; value: number } | { ok: false; kind: IntErrorKind } {
  if (text === "") return { ok: false, kind: "Empty" };
  const signed = min < 0;
  let digits = text;
  let negative = false;
  const first = text[0];
  if ((first === "+" || first === "-") && text.length === 1) return { ok: false, kind: "InvalidDigit" };
  if (first === "+") digits = text.slice(1);
  else if (first === "-" && signed) {
    digits = text.slice(1);
    negative = true;
  }
  let value = 0n;
  for (const ch of digits) {
    const digit = Number.parseInt(ch, radix);
    if (!/^[0-9a-zA-Z]$/.test(ch) || Number.isNaN(digit)) return { ok: false, kind: "InvalidDigit" };
    value = value * BigInt(radix) + BigInt(digit);
    if (!negative && value > BigInt(max)) return { ok: false, kind: "PosOverflow" };
    if (negative && -value < BigInt(min)) return { ok: false, kind: "NegOverflow" };
  }
  return { ok: true, value: Number(negative ? -value : value) };
}

const I16: [number, number] = [-32768, 32767];
const I32: [number, number] = [-2147483648, 2147483647];
const U32: [number, number] = [0, 4294967295];
/** usize on wasm32, the old build's target. */
const USIZE: [number, number] = [0, 4294967295];

/** `<i32>::from_str` as a Result with the ParseIntError Debug text. */
function i32FromStr(text: string): Result<number, Error> {
  const parsed = parseRustInt(text, ...I32);
  return parsed.ok ? ok(parsed.value) : rustErr(`ParseIntError { kind: ${parsed.kind} }`);
}

/** `bool::from_str`. */
function boolFromStr(text: string): Result<boolean, Error> {
  if (text === "true") return ok(true);
  if (text === "false") return ok(false);
  return rustErr("ParseBoolError");
}

type UuidErrorKind =
  | { kind: "Char"; character: string; index: number }
  | { kind: "SimpleLength"; len: number }
  | { kind: "GroupCount"; count: number }
  | { kind: "GroupLength"; group: number; len: number; index: number };

const utf8 = new TextEncoder();
const HEX = /^[0-9a-fA-F]$/;
const HYPHENATED = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
const SIMPLE = /^[0-9a-fA-F]{32}$/;
const URN_PREFIX = "urn:uuid:";

/** uuid 1.2.1 try_parse: simple, hyphenated, {braced} and urn:uuid: (prefix in lowercase only) forms. */
export function uuidTryParse(input: string): string | undefined {
  const byteLength = utf8.encode(input).length;
  let hyphenated: string | undefined;
  if (byteLength === 32 && SIMPLE.test(input)) return canonicalUuid(input);
  if (byteLength === 36) hyphenated = input;
  else if (byteLength === 38 && input.startsWith("{") && input.endsWith("}")) hyphenated = input.slice(1, -1);
  else if (byteLength === 45 && input.startsWith(URN_PREFIX)) hyphenated = input.slice(URN_PREFIX.length);
  if (hyphenated !== undefined && HYPHENATED.test(hyphenated)) return canonicalUuid(hyphenated.replaceAll("-", ""));
  return undefined;
}

function canonicalUuid(hex32: string): string {
  const hex = hex32.toLowerCase();
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** InvalidUuid::into_err (uuid-1.2.1 src/error.rs). */
function uuidError(input: string): UuidErrorKind {
  let body = input;
  let offset = 0;
  let simple = true;
  if (input.length >= 2 && input.startsWith("{") && input.endsWith("}")) {
    body = input.slice(1, -1);
    offset = 1;
    simple = false;
  } else if (input.startsWith(URN_PREFIX)) {
    body = input.slice(URN_PREFIX.length);
    offset = URN_PREFIX.length;
    simple = false;
  }
  let hyphenCount = 0;
  const groupBounds = [0, 0, 0, 0];
  let byteIndex = 0;
  for (const character of body) {
    if (character === "-") {
      if (hyphenCount < 4) groupBounds[hyphenCount] = byteIndex;
      hyphenCount += 1;
    } else if (!HEX.test(character)) {
      return { kind: "Char", character, index: byteIndex + offset + 1 };
    }
    byteIndex += utf8.encode(character).length;
  }
  const inputLength = utf8.encode(input).length;
  if (hyphenCount === 0 && simple) return { kind: "SimpleLength", len: inputLength };
  if (hyphenCount !== 4) return { kind: "GroupCount", count: hyphenCount + 1 };
  const blockStarts = [0, 9, 14, 19, 24] as const;
  for (let i = 0; i < 4; i++) {
    const bound = groupBounds[i] ?? 0;
    const start = blockStarts[i] ?? 0;
    if (bound !== (blockStarts[i + 1] ?? 0) - 1) return { kind: "GroupLength", group: i, len: bound - start, index: offset + start + 1 };
  }
  return { kind: "GroupLength", group: 4, len: inputLength - 24, index: offset + 25 };
}

function uuidErrorDebug(error: UuidErrorKind): string {
  switch (error.kind) {
    case "Char":
      return `Error(Char { character: ${rustDebugChar(error.character)}, index: ${error.index} })`;
    case "SimpleLength":
      return `Error(SimpleLength { len: ${error.len} })`;
    case "GroupCount":
      return `Error(GroupCount { count: ${error.count} })`;
    case "GroupLength":
      return `Error(GroupLength { group: ${error.group}, len: ${error.len}, index: ${error.index} })`;
  }
}

function uuidErrorDisplay(error: UuidErrorKind): string {
  switch (error.kind) {
    case "Char":
      return `invalid character: expected an optional prefix of \`urn:uuid:\` followed by [0-9a-zA-Z], found \`${error.character}\` at ${error.index}`;
    case "SimpleLength":
      return `invalid length: expected length 32 for simple format, found ${error.len}`;
    case "GroupCount":
      return `invalid group count: expected 5, found ${error.count}`;
    case "GroupLength":
      return `invalid group length in group ${error.group}: expected ${[8, 4, 4, 4, 12][error.group] ?? 0}, found ${error.len}`;
  }
}

/** `<Id>::from_str` of every id newtype over Uuid (shared/rust/src/domain.rs:62): the canonical id or uuid::Error. */
function uuidFromStr(text: string): Result<string, Error> {
  const uuid = uuidTryParse(text);
  return uuid === undefined ? rustErr(uuidErrorDebug(uuidError(text))) : ok(uuid);
}

// ---------- serde_qs 0.8.5 (strict, max depth 5): from_str ----------

/** serde_qs::Error, carried with its Debug text. */
class QsError extends Error {}

const custom = (message: string): QsError => new QsError(`Custom(${rustDebugStr(message)})`);
const parseErr = (message: string, index: number): QsError => new QsError(`Parse(${rustDebugStr(message)}, ${index})`);

interface Slot {
  level: Level;
}
type Level =
  | { kind: "nested"; map: Map<string, Slot> }
  | { kind: "ordSeq"; map: Map<number, Slot> }
  | { kind: "seq"; items: Slot[] }
  | { kind: "flat"; value: string }
  | { kind: "invalid"; message: string }
  | { kind: "uninit" };

const MULTIPLE_VALUES = "Multiple values for one key";
const NOT_A_MAP = "Attempted to insert map value into non-map structure";
const NOT_A_SEQ = "Attempted to insert seq value into non-seq structure";
const UNINITIALISED = "attempted to deserialize unitialised value";

function insertMapValue(slot: Slot, key: string, value: string): void {
  const level = slot.level;
  if (level.kind === "nested") {
    level.map.set(key, { level: level.map.has(key) ? { kind: "invalid", message: MULTIPLE_VALUES } : { kind: "flat", value } });
  } else if (level.kind === "uninit") {
    slot.level = { kind: "nested", map: new Map([[key, { level: { kind: "flat", value } }]]) };
  } else {
    slot.level = { kind: "invalid", message: NOT_A_MAP };
  }
}

function insertOrdSeqValue(slot: Slot, key: number, value: string): void {
  const level = slot.level;
  if (level.kind === "ordSeq") {
    level.map.set(key, { level: level.map.has(key) ? { kind: "invalid", message: MULTIPLE_VALUES } : { kind: "flat", value } });
  } else if (level.kind === "uninit") {
    slot.level = { kind: "ordSeq", map: new Map([[key, { level: { kind: "flat", value } }]]) };
  } else {
    slot.level = { kind: "invalid", message: NOT_A_SEQ };
  }
}

function insertSeqValue(slot: Slot, value: string): void {
  const level = slot.level;
  if (level.kind === "seq") level.items.push({ level: { kind: "flat", value } });
  else if (level.kind === "uninit") slot.level = { kind: "seq", items: [{ level: { kind: "flat", value } }] };
  else slot.level = { kind: "invalid", message: NOT_A_SEQ };
}

/** `{:?}` of a Level, for the error texts that print one. */
function levelDebug(level: Level): string {
  switch (level.kind) {
    case "nested":
      return `Nested({${[...level.map].map(([k, v]) => `${rustDebugStr(k)}: ${levelDebug(v.level)}`).join(", ")}})`;
    case "ordSeq":
      return `OrderedSeq({${[...level.map].map(([k, v]) => `${k}: ${levelDebug(v.level)}`).join(", ")}})`;
    case "seq":
      return `Sequence([${level.items.map((v) => levelDebug(v.level)).join(", ")}])`;
    case "flat":
      return `Flat(${rustDebugStr(level.value)})`;
    case "invalid":
      return `Invalid(${rustDebugStr(level.message)})`;
    case "uninit":
      return "Uninitialised";
  }
}

const B_AMP = 0x26;
const B_PLUS = 0x2b;
const B_EQ = 0x3d;
const B_OPEN = 0x5b;
const B_CLOSE = 0x5d;
const B_PERCENT = 0x25;

// ignoreBOM keeps a leading U+FEFF in the text, as str::from_utf8 does (the default decoder would drop it).
const utf8Decoder = new TextDecoder("utf-8", { ignoreBOM: true });

/**
 * core::str::from_utf8's Utf8Error (run_utf8_validation): the length of the valid prefix and the length of the
 * invalid sequence, or null when the input ends inside a sequence. null when the bytes are valid UTF-8.
 */
function utf8Error(bytes: Uint8Array): { validUpTo: number; errorLen: number | null } | null {
  const at = (i: number): number | undefined => bytes[i];
  const cont = (byte: number | undefined): boolean => byte !== undefined && byte >= 0x80 && byte <= 0xbf;
  let i = 0;
  while (i < bytes.length) {
    const first = at(i) ?? 0;
    if (first < 0x80) {
      i += 1;
      continue;
    }
    const width = first >= 0xc2 && first <= 0xdf ? 2 : first >= 0xe0 && first <= 0xef ? 3 : first >= 0xf0 && first <= 0xf4 ? 4 : 0;
    if (width === 0) return { validUpTo: i, errorLen: 1 };
    const second = at(i + 1);
    if (second === undefined) return { validUpTo: i, errorLen: null };
    let secondOk = cont(second);
    if (width === 3) {
      if (first === 0xe0) secondOk = second >= 0xa0 && second <= 0xbf;
      else if (first === 0xed) secondOk = second >= 0x80 && second <= 0x9f;
    } else if (width === 4) {
      if (first === 0xf0) secondOk = second >= 0x90 && second <= 0xbf;
      else if (first === 0xf4) secondOk = second >= 0x80 && second <= 0x8f;
    }
    if (!secondOk) return { validUpTo: i, errorLen: 1 };
    for (let k = 2; k < width; k++) {
      const next = at(i + k);
      if (next === undefined) return { validUpTo: i, errorLen: null };
      if (!cont(next)) return { validUpTo: i, errorLen: k };
    }
    i += width;
  }
  return null;
}

function hexValue(byte: number): number {
  if (byte >= 0x30 && byte <= 0x39) return byte - 0x30;
  if (byte >= 0x41 && byte <= 0x46) return byte - 0x37;
  if (byte >= 0x61 && byte <= 0x66) return byte - 0x57;
  return -1;
}

/** percent_encoding::percent_decode: `%` and two hex digits is a byte; any other `%` stays. */
function percentDecode(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0;
    const high = byte === B_PERCENT ? hexValue(bytes[i + 1] ?? -1) : -1;
    const low = high >= 0 ? hexValue(bytes[i + 2] ?? -1) : -1;
    if (low >= 0) {
      out.push(high * 16 + low);
      i += 2;
    } else {
      out.push(byte);
    }
  }
  return Uint8Array.from(out);
}

/** The bytes are in [0x20, 0x7e] minus the digits, `[` and `]`: a map key inside brackets (parse.rs, Parser::parse). */
function isBracketKeyByte(byte: number): boolean {
  return (byte >= 0x20 && byte <= 0x2f) || (byte >= 0x3a && byte <= 0x5a) || byte === 0x5c || (byte >= 0x5e && byte <= 0x7e);
}

/**
 * serde_qs-0.8.5 src/de/parse.rs Parser in strict mode, step for step (index and accumulator included, so the
 * keys, values and error positions are the old ones).
 */
class QsParser {
  private pos = 0;
  private index = 0;
  private acc0 = 0;
  private acc1 = 0;
  private peeked: number | undefined;
  private depth = 5;

  constructor(private readonly inner: Uint8Array) {}

  parseAll(): Map<string, Slot> {
    const root: Slot = { level: { kind: "nested", map: new Map() } };
    while (this.parse(root)) {
      // Each call reads one key and its value.
    }
    return root.level.kind === "nested" ? root.level.map : new Map();
  }

  private next(): number | undefined {
    if (this.peeked !== undefined) {
      const value = this.peeked;
      this.peeked = undefined;
      return value;
    }
    this.index += 1;
    this.acc1 += 1;
    const value = this.inner[this.pos];
    if (value !== undefined) this.pos += 1;
    return value;
  }

  private peek(): number | undefined {
    if (this.peeked !== undefined) return this.peeked;
    const value = this.next();
    if (value !== undefined) this.peeked = value;
    return value;
  }

  private clearAcc(): void {
    this.acc0 = this.index;
    this.acc1 = this.index;
  }

  private skipValue(): void {
    for (;;) {
      const byte = this.next();
      if (byte === undefined || byte === B_AMP) return;
    }
  }

  private collectStr(): string {
    const raw = this.inner.slice(this.acc0, Math.max(this.acc0, this.acc1 - 1)).map((b) => (b === B_PLUS ? 0x20 : b));
    this.clearAcc();
    const bytes = percentDecode(raw);
    const invalid = utf8Error(bytes);
    if (invalid !== null) {
      const errorLen = invalid.errorLen === null ? "None" : `Some(${invalid.errorLen})`;
      throw new QsError(`Utf8(Utf8Error { valid_up_to: ${invalid.validUpTo}, error_len: ${errorLen} })`);
    }
    return utf8Decoder.decode(bytes);
  }

  private parse(slot: Slot): boolean {
    if (this.depth === 0) {
      const key = this.parseKey(B_EQ, false);
      this.parseMapValue(key, slot);
      return true;
    }
    const byte = this.next();
    if (byte === undefined) return false;
    if (byte === B_OPEN) {
      for (;;) {
        this.clearAcc();
        const peek = this.peek();
        if (peek === undefined) throw custom("query string ended before expected");
        if (peek === B_OPEN) throw parseErr("found another opening bracket before the closed bracket", this.index);
        if (peek === B_CLOSE) {
          this.next();
          this.clearAcc();
          this.parseSeqValue(slot);
          return true;
        }
        if (peek >= 0x30 && peek <= 0x39) {
          const key = this.parseKey(B_CLOSE, true);
          const index = parseRustInt(key, ...USIZE);
          if (!index.ok) throw new QsError(`ParseInt(ParseIntError { kind: ${index.kind} })`);
          this.parseOrdSeqValue(index.value, slot);
          return true;
        }
        if (isBracketKeyByte(peek)) {
          const key = this.parseKey(B_CLOSE, true);
          this.parseMapValue(key, slot);
          return true;
        }
        throw parseErr(`unexpected character: ${String.fromCharCode(peek)}`, this.index);
      }
    }
    if (byte === B_AMP) {
      this.clearAcc();
      return true;
    }
    const key = this.parseKey(B_OPEN, false);
    this.parseMapValue(key, slot);
    return true;
  }

  private parseKey(endOn: number, consume: boolean): string {
    for (;;) {
      const byte = this.next();
      if (byte === undefined) return this.collectStr();
      if (byte === endOn) {
        if (!consume) this.peeked = byte;
        return this.collectStr();
      }
      if (byte === B_EQ && endOn !== B_CLOSE) {
        this.peeked = byte;
        return this.collectStr();
      }
      if (byte === B_AMP) {
        this.peeked = B_AMP;
        return this.collectStr();
      }
    }
  }

  private parseMapValue(key: string, slot: Slot): void {
    const peek = this.peek();
    if (peek === B_EQ) {
      this.clearAcc();
      this.skipValue();
      insertMapValue(slot, key, this.collectStr());
    } else if (peek === B_AMP || peek === undefined) {
      insertMapValue(slot, key, "");
    } else if (peek === B_OPEN) {
      if (slot.level.kind === "uninit") slot.level = { kind: "nested", map: new Map() };
      const level = slot.level;
      if (level.kind !== "nested") throw parseErr(`tried to insert a new key into ${levelDebug(level)}`, this.index);
      this.depth -= 1;
      let child = level.map.get(key);
      if (child === undefined) {
        child = { level: { kind: "uninit" } };
        level.map.set(key, child);
      }
      this.parse(child);
    } else {
      throw parseErr(`Unexpected character: '${String.fromCharCode(peek)}' found when parsing`, this.index);
    }
    this.depth += 1;
  }

  private parseOrdSeqValue(key: number, slot: Slot): void {
    const peek = this.peek();
    if (peek === B_EQ) {
      this.clearAcc();
      this.skipValue();
      insertOrdSeqValue(slot, key, this.collectStr());
    } else if (peek === B_AMP || peek === undefined) {
      insertOrdSeqValue(slot, key, "");
    } else if (peek === B_OPEN) {
      if (slot.level.kind === "uninit") slot.level = { kind: "ordSeq", map: new Map() };
      const level = slot.level;
      if (level.kind !== "ordSeq") throw parseErr(`tried to insert a new key into ${levelDebug(level)}`, this.index);
      this.depth -= 1;
      let child = level.map.get(key);
      if (child === undefined) {
        child = { level: { kind: "uninit" } };
        level.map.set(key, child);
      }
      this.parse(child);
    } else {
      throw parseErr(`Unexpected character: ${peek} found when parsing`, this.index);
    }
    this.depth += 1;
  }

  private parseSeqValue(slot: Slot): void {
    const peek = this.peek();
    if (peek === B_EQ) {
      this.clearAcc();
      this.skipValue();
      insertSeqValue(slot, this.collectStr());
    } else if (peek === B_AMP || peek === undefined) {
      insertSeqValue(slot, "");
    } else {
      throw parseErr("non-indexed sequence of structs not supported", this.index);
    }
    this.depth += 1;
  }
}

/** BTreeMap<Cow<str>, _> order: by UTF-8 bytes. */
function compareUtf8(a: string, b: string): number {
  const x = utf8.encode(a);
  const y = utf8.encode(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return x.length - y.length;
}

/** deserialize_ignored_any of a Level: an unknown field passes unless it holds an invalid value. */
function ignore(level: Level): void {
  switch (level.kind) {
    case "invalid":
      throw custom(level.message);
    case "uninit":
      throw custom(UNINITIALISED);
    case "nested":
    case "ordSeq":
      for (const slot of level.map.values()) ignore(slot.level);
      return;
    case "seq":
      for (const slot of level.items) ignore(slot.level);
      return;
    case "flat":
      return;
  }
}

type Decode<T> = (level: Level) => T;

/** Flat values; the other shapes fail as serde's visitors do for `expected`. */
function flat(level: Level, expected: string): string {
  switch (level.kind) {
    case "flat":
      return level.value;
    case "nested":
      throw custom(`invalid type: map, expected ${expected}`);
    case "ordSeq":
    case "seq":
      throw custom(`invalid type: sequence, expected ${expected}`);
    case "invalid":
      throw custom(level.message);
    case "uninit":
      throw custom(UNINITIALISED);
  }
}

/** deserialize_primitive! (serde_qs de/mod.rs): the shape errors of bool and the integers. */
function primitive(level: Level, rustType: string): string {
  switch (level.kind) {
    case "flat":
      return level.value;
    case "nested":
      throw custom(`Expected: ${rustDebugStr(rustType)}, got a Map`);
    case "ordSeq":
      throw custom(`Expected: ${rustDebugStr(rustType)}, got an OrderedSequence`);
    case "seq":
      throw custom(`Expected: ${rustDebugStr(rustType)}, got a Sequence`);
    case "invalid":
      throw custom(level.message);
    case "uninit":
      throw custom(UNINITIALISED);
  }
}

const qsString: Decode<string> = (level) => flat(level, "a string");

const qsBool: Decode<boolean> = (level) => {
  const text = primitive(level, "bool");
  if (text === "true") return true;
  if (text === "false") return false;
  throw custom("provided string was not `true` or `false`");
};

const qsU32: Decode<number> = (level) => {
  const parsed = parseRustInt(primitive(level, "u32"), ...U32);
  if (!parsed.ok) throw custom(INT_ERROR_DISPLAY[parsed.kind]);
  return parsed.value;
};

const qsUuid: Decode<string> = (level) => {
  const text = flat(level, "a UUID string");
  const uuid = uuidTryParse(text);
  if (uuid === undefined) throw custom(`UUID parsing failed: ${uuidErrorDisplay(uuidError(text))}`);
  return uuid;
};

/** Option<T>: an empty value is None (LevelDeserializer::deserialize_option). */
function qsOption<T>(inner: Decode<T>): Decode<T | null> {
  return (level) => (level.kind === "flat" && level.value === "" ? null : inner(level));
}

/** serde's "expected one of" list of variant names. */
function oneOf(names: readonly string[]): string {
  const quoted = names.map((n) => `\`${n}\``);
  if (quoted.length === 1) return `expected ${quoted[0] ?? ""}`;
  if (quoted.length === 2) return `expected ${quoted[0] ?? ""} or ${quoted[1] ?? ""}`;
  return `expected one of ${quoted.join(", ")}`;
}

/** A unit-variant enum by its serde names; a map takes its first key as the variant (deserialize_enum). */
function qsEnum<T extends string>(serdeNames: Record<string, T>): Decode<T> {
  const names = Object.keys(serdeNames);
  const variant = (name: string): T => {
    const value = serdeNames[name];
    if (value === undefined) throw custom(`unknown variant \`${name}\`, ${oneOf(names)}`);
    return value;
  };
  return (level) => {
    if (level.kind === "flat") return variant(level.value);
    if (level.kind === "nested") {
      const first = [...level.map.keys()].sort(compareUtf8)[0];
      if (first === undefined) throw custom("No more values");
      return variant(first);
    }
    throw custom(`${levelDebug(level)} does not appear to be an enum`);
  };
}

/** What a CSV field failed with: the csv DeserializeError's `field` and `kind`, in Debug form. */
type CsvFieldError = { field: string; kind: string };

/**
 * shared::domain::ser::from_csv (shared/rust/src/domain/ser.rs:94-123): the first record of the value read by
 * csv 1.3.0 into a Vec, each field read with `field`; no record is an empty Vec. An error is the csv::Error Debug
 * wrapped as from_csv wraps it. The position is always the first record's (byte 0, line 1, record 0): leading empty
 * lines are skipped before the record starts counting.
 */
function qsCsv<T>(field: (text: string, index: number) => { ok: true; value: T } | { ok: false; error: CsvFieldError }): Decode<T[]> {
  return (level) => {
    const record = firstCsvRecord(flat(level, "a str"));
    if (record === null) return [];
    return record.map((text, index) => {
      const parsed = field(text, index);
      if (parsed.ok) return parsed.value;
      const { field: at, kind } = parsed.error;
      const csvDebug = `Error(Deserialize { pos: Some(Position { byte: 0, line: 1, record: 0 }), err: DeserializeError { field: ${at}, kind: ${kind} } })`;
      throw custom(`could not deserialize sequence value: ${csvDebug}`);
    });
  };
}

/**
 * csv-core 0.1.11 Reader with the csv::ReaderBuilder defaults (`,`, `"` with doubling, terminator CRLF = any of
 * \r and \n, no comments) and has_headers(false): the fields of the first record, or null when there is none.
 * A UTF-8 BOM at the very start is dropped (strip_utf8_bom); empty lines before the record are skipped; `"` opens a
 * quoted field only as the first byte of a field and is a plain byte anywhere else; after a closing quote, `""` is
 * a quote and any other byte continues the field unquoted; the end of input closes an open quoted field.
 */
function firstCsvRecord(input: string): string[] | null {
  const text = input.startsWith("\uFEFF") ? input.slice(1) : input;
  const isTerm = (ch: string): boolean => ch === "\r" || ch === "\n";
  let i = 0;
  while (i < text.length && isTerm(text.charAt(i))) i += 1;
  if (i === text.length) return null;
  const fields: string[] = [];
  let field = "";
  let state: "start" | "plain" | "quoted" | "afterQuote" = "start";
  for (; i < text.length; i++) {
    const ch = text.charAt(i);
    if (state === "quoted") {
      if (ch === '"') state = "afterQuote";
      else field += ch;
      continue;
    }
    if (state === "afterQuote" && ch === '"') {
      field += '"';
      state = "quoted";
      continue;
    }
    if (state === "start" && ch === '"') {
      state = "quoted";
      continue;
    }
    if (ch === ",") {
      fields.push(field);
      field = "";
      state = "start";
      continue;
    }
    if (isTerm(ch)) break;
    field += ch;
    state = "plain";
  }
  fields.push(field);
  return fields;
}

/** A Uuid field: uuid's serde visitor fails with a custom message, which csv records without a field index. */
const csvUuids = qsCsv((text) => {
  const uuid = uuidTryParse(text);
  if (uuid !== undefined) return { ok: true, value: uuid };
  const message = `UUID parsing failed: ${uuidErrorDisplay(uuidError(text))}`;
  return { ok: false, error: { field: "None", kind: `Message(${rustDebugStr(message)})` } };
});

/** An i16 field (ImageTagIndex): csv's deserialize_int reads `0x` + hex with from_str_radix, else `str::parse`. */
const csvI16 = qsCsv((text, index) => {
  const parsed = text.startsWith("0x") ? parseRustInt(text.slice(2), ...I16, 16) : parseRustInt(text, ...I16);
  if (parsed.ok) return { ok: true, value: parsed.value };
  return { ok: false, error: { field: `Some(${index})`, kind: `ParseInt(ParseIntError { kind: ${parsed.kind} })` } };
});

type Decoders<T> = { [K in keyof T]: Decode<T[K]> };

/**
 * serde_qs::from_str of a struct with derive(Deserialize): the fields in key order, unknown keys ignored. Returns
 * the fields present; the caller applies the defaults and the required fields.
 */
function qsStruct<T extends object>(query: string, decoders: Decoders<T>): Partial<T> {
  const map = new QsParser(utf8.encode(query)).parseAll();
  const out: Partial<T> = {};
  for (const key of [...map.keys()].sort(compareUtf8)) {
    const level = map.get(key)?.level ?? { kind: "uninit" };
    if (Object.prototype.hasOwnProperty.call(decoders, key)) {
      const name = key as keyof T;
      out[name] = decoders[name](level);
    } else {
      ignore(level);
    }
  }
  return out;
}

/** serde_qs::from_str as a Result, so the caller crashes with unwrap_ji at the same point as the Rust caller. */
function fromQs<T>(read: () => T): Result<T, Error> {
  try {
    return ok(read());
  } catch (error) {
    rethrowIfCrash(error);
    if (error instanceof QsError) return rustErr(error.message);
    throw error;
  }
}

const draftOrLive = qsEnum<RouteDraftOrLive>({ draft: "Draft", live: "Live" });

/** SearchQueryParams (routes.rs:70-104, rename_all camelCase). */
const EMPTY_SEARCH: SearchQueryParams = { q: "", language: null, is_rated: null, user_id: null, age_ranges: [], affiliations: [], categories: [] };

function searchQueryParamsFromQs(query: string): Result<SearchQueryParams, Error> {
  return fromQs(() => {
    const v = qsStruct<{ q: string; language: string | null; isRated: boolean | null; userId: string | null; ageRanges: string[]; affiliations: string[]; categories: string[] }>(query, {
      q: qsString,
      language: qsOption(qsString),
      isRated: qsOption(qsBool),
      userId: qsOption(qsUuid),
      ageRanges: csvUuids,
      affiliations: csvUuids,
      categories: csvUuids,
    });
    return {
      q: v.q ?? "",
      language: v.language ?? null,
      is_rated: v.isRated ?? null,
      user_id: v.userId ?? null,
      age_ranges: v.ageRanges ?? [],
      affiliations: v.affiliations ?? [],
      categories: v.categories ?? [],
    };
  });
}

/** CommunitySearchQuery (routes.rs:166-171). */
function communitySearchQueryFromQs(query: string): Result<CommunitySearchQuery, Error> {
  return fromQs(() => ({ q: qsStruct<CommunitySearchQuery>(query, { q: qsString }).q ?? "" }));
}

/** LoginQuery (routes.rs:247-257). */
function loginQueryFromQs(query: string): Result<LoginQuery, Error> {
  return fromQs(() => {
    const v = qsStruct<LoginQuery>(query, { redirect: qsString, basic_tried_oauth: qsBool });
    return { redirect: v.redirect ?? "", basic_tried_oauth: v.basic_tried_oauth ?? false };
  });
}

/** The names are OAuth's (RFC 6749, 4.1.1; 7636 and 8707), because the app makes this address. */
const CONNECT_APP_PARAMS = [
  ["clientId", "client_id"],
  ["redirectUri", "redirect_uri"],
  ["responseType", "response_type"],
  ["codeChallenge", "code_challenge"],
  ["codeChallengeMethod", "code_challenge_method"],
  ["resource", "resource"],
  ["state", "state"],
] as const;

function connectAppToQs(request: ConnectedAppRequest): string {
  const params = new URLSearchParams();
  for (const [key, name] of CONNECT_APP_PARAMS) {
    const value = request[key];
    if (value !== undefined) params.set(name, value);
  }
  return params.toString();
}

function connectAppFromParams(params: URLSearchParams): ConnectedAppRequest {
  const read = (name: string): string => params.get(name) ?? "";
  const state = params.get("state");
  return {
    clientId: read("client_id"),
    redirectUri: read("redirect_uri"),
    responseType: read("response_type"),
    codeChallenge: read("code_challenge"),
    codeChallengeMethod: read("code_challenge_method"),
    resource: read("resource"),
    ...(state === null ? {} : { state }),
  };
}

/** RegisterQuery (routes.rs:232-237). */
function registerQueryFromQs(query: string): Result<RegisterQuery, Error> {
  return fromQs(() => ({ login_before_register: qsStruct<RegisterQuery>(query, { login_before_register: qsBool }).login_before_register ?? false }));
}

/** WelcomeParams (routes.rs:106-111). */
function welcomeParamsFromQs(query: string): Result<WelcomeParams, Error> {
  return fromQs(() => ({ subscribed: qsStruct<WelcomeParams>(query, { subscribed: qsBool }).subscribed ?? false }));
}

/** StripeRedirectParams (routes.rs:113-129): Options without a default still read a missing key as None. */
function stripeRedirectParamsFromQs(query: string): Result<StripeRedirectParams, Error> {
  return fromQs(() => {
    const v = qsStruct<StripeRedirectParams>(query, {
      setup_intent: qsOption(qsString),
      setup_intent_client_secret: qsOption(qsString),
      // "failed" is what the address says after a declined bank check; the way on is the same as without a payment method.
      redirect_status: qsOption(
        qsEnum<SetupIntentStatus>({ succeeded: "Succeeded", processing: "Processing", requires_payment_method: "RequiresPaymentMethod", failed: "RequiresPaymentMethod" }),
      ),
    });
    return {
      setup_intent: v.setup_intent ?? null,
      setup_intent_client_secret: v.setup_intent_client_secret ?? null,
      redirect_status: v.redirect_status ?? null,
    };
  });
}

/** OAuthUserProfile (shared/rust/src/domain/session.rs:101-127): `email` is required. */
function oauthUserProfileFromQs(query: string): Result<RouteOAuthUserProfile, Error> {
  return fromQs(() => {
    const v = qsStruct<{ email: string; name: string | null; profilePicture: string | null; givenName: string | null; familyName: string | null; locale: string | null }>(query, {
      email: qsString,
      name: qsOption(qsString),
      profilePicture: qsOption(qsString),
      givenName: qsOption(qsString),
      familyName: qsOption(qsString),
      locale: qsOption(qsString),
    });
    if (v.email === undefined) throw custom("missing field `email`");
    return {
      email: v.email,
      name: v.name ?? null,
      profile_picture: v.profilePicture ?? null,
      given_name: v.givenName ?? null,
      family_name: v.familyName ?? null,
      locale: v.locale ?? null,
    };
  });
}

/** ImageSearchQuery (shared/rust/src/domain/image.rs:201-322, rename_all camelCase). */
function imageSearchQueryFromQs(query: string): Result<RouteImageSearchQuery, Error> {
  return fromQs(() => {
    const v = qsStruct<{
      q: string;
      size: RouteImageSize | null;
      page: number | null;
      styles: string[];
      ageRanges: string[];
      affiliations: string[];
      categories: string[];
      tags: number[];
      tagsPriority: number[];
      isPremium: boolean | null;
      isPublished: boolean | null;
      pageLimit: number | null;
    }>(query, {
      q: qsString,
      size: qsOption(qsEnum<RouteImageSize>({ Canvas: "Canvas", Sticker: "Sticker", UserProfile: "UserProfile" })),
      page: qsOption(qsU32),
      styles: csvUuids,
      ageRanges: csvUuids,
      affiliations: csvUuids,
      categories: csvUuids,
      tags: csvI16,
      tagsPriority: csvI16,
      isPremium: qsOption(qsBool),
      isPublished: qsOption(qsBool),
      pageLimit: qsOption(qsU32),
    });
    return {
      q: v.q ?? "",
      size: v.size ?? null,
      page: v.page ?? null,
      styles: v.styles ?? [],
      age_ranges: v.ageRanges ?? [],
      affiliations: v.affiliations ?? [],
      categories: v.categories ?? [],
      tags: v.tags ?? [],
      tags_priority: v.tagsPriority ?? [],
      is_premium: v.isPremium ?? null,
      is_published: v.isPublished ?? null,
      page_limit: v.pageLimit ?? null,
    };
  });
}

/** JigPlayerOptions (frontend/apps/crates/utils/src/asset.rs:182-224). */
function jigPlayerOptionsFromQs(query: string): Result<JigPlayerOptions, Error> {
  return fromQs(() => {
    const v = qsStruct<JigPlayerOptions>(query, {
      draft_or_live: draftOrLive,
      play_token: qsOption(qsString),
      players_name: qsOption(qsString),
      is_student: qsBool,
      quota: qsBool,
      direction: qsOption(qsEnum<RouteTextDirection>({ ltr: "LeftToRight", rtl: "RightToLeft" })),
      scoring: qsOption(qsBool),
      drag_assist: qsOption(qsBool),
    });
    return {
      draft_or_live: v.draft_or_live ?? "Live",
      play_token: v.play_token ?? null,
      players_name: v.players_name ?? null,
      is_student: v.is_student ?? false,
      quota: v.quota ?? false,
      direction: v.direction ?? null,
      scoring: v.scoring ?? null,
      drag_assist: v.drag_assist ?? null,
    };
  });
}

/** PlaylistPlayerOptions and CoursePlayerOptions (asset.rs:226-242): the same two fields. */
function assetPlayerOptionsFromQs(query: string): Result<PlaylistPlayerOptions & CoursePlayerOptions, Error> {
  return fromQs(() => {
    const v = qsStruct<PlaylistPlayerOptions>(query, { draft_or_live: draftOrLive, is_student: qsBool });
    return { draft_or_live: v.draft_or_live ?? "Live", is_student: v.is_student ?? false };
  });
}

// ---------- serde_qs 0.8.5: to_string ----------

/** serde_qs::to_string of a flat struct: the fields in Rust order; None (null) is not written. */
function toQs(fields: ReadonlyArray<readonly [string, string | number | boolean | null]>): string {
  const parts: string[] = [];
  for (const [key, value] of fields) {
    if (value === null) continue;
    const text = typeof value === "number" ? rustNumberDisplay(value) : typeof value === "boolean" ? (value ? "true" : "false") : value;
    parts.push(`${qsEncode(key)}=${qsEncode(text)}`);
  }
  return parts.join("&");
}

const withQuery = (path: string, query: string): string => (query === "" ? path : `${path}?${query}`);

/** csv_encode_uuids / csv_encode_i16_indices with skip_serializing_if = Vec::is_empty. */
const csv = (values: readonly (string | number)[]): string | null => (values.length === 0 ? null : values.join(","));
/** skip_serializing_if = String::is_empty. */
const nonEmpty = (text: string): string | null => (text === "" ? null : text);

const DRAFT_OR_LIVE_SERDE: Record<RouteDraftOrLive, string> = { Draft: "draft", Live: "live" };
const TEXT_DIRECTION_SERDE: Record<RouteTextDirection, string> = { LeftToRight: "ltr", RightToLeft: "rtl" };

function searchQueryParamsToQs(v: SearchQueryParams): string {
  return toQs([
    ["q", nonEmpty(v.q)],
    ["language", v.language],
    ["isRated", v.is_rated],
    ["userId", v.user_id],
    ["ageRanges", csv(v.age_ranges)],
    ["affiliations", csv(v.affiliations)],
    ["categories", csv(v.categories)],
  ]);
}

function imageSearchQueryToQs(v: RouteImageSearchQuery): string {
  return toQs([
    ["q", v.q],
    ["size", v.size],
    ["page", v.page],
    ["styles", csv(v.styles)],
    ["ageRanges", csv(v.age_ranges)],
    ["affiliations", csv(v.affiliations)],
    ["categories", csv(v.categories)],
    ["tags", csv(v.tags)],
    ["tagsPriority", csv(v.tags_priority)],
    ["isPremium", v.is_premium],
    ["isPublished", v.is_published],
    ["pageLimit", v.page_limit],
  ]);
}

function oauthUserProfileToQs(v: RouteOAuthUserProfile): string {
  return toQs([
    ["email", v.email],
    ["name", v.name],
    ["profilePicture", v.profile_picture],
    ["givenName", v.given_name],
    ["familyName", v.family_name],
    ["locale", v.locale],
  ]);
}

function jigPlayerOptionsToQs(v: JigPlayerOptions): string {
  return toQs([
    ["draft_or_live", DRAFT_OR_LIVE_SERDE[v.draft_or_live]],
    ["play_token", v.play_token],
    ["players_name", v.players_name],
    ["is_student", v.is_student],
    ["quota", v.quota],
    ["direction", v.direction === null ? null : TEXT_DIRECTION_SERDE[v.direction]],
    ["scoring", v.scoring],
    ["drag_assist", v.drag_assist],
  ]);
}

function assetPlayerOptionsToQs(v: PlaylistPlayerOptions | CoursePlayerOptions): string {
  return toQs([
    ["draft_or_live", DRAFT_OR_LIVE_SERDE[v.draft_or_live]],
    ["is_student", v.is_student],
  ]);
}

// ---------- to_string ----------

/** `String::from(&Route)` (routes.rs:917-1214). */
export function routeToString(route: Route): string {
  if (route === "NotFound") return "/404";
  if ("Home" in route) return homeToString(route.Home);
  if ("Kids" in route) return kidsToString(route.Kids);
  if ("Classroom" in route) return classroomToString(route.Classroom);
  if ("Community" in route) return communityToString(route.Community);
  if ("Dev" in route) return devToString(route.Dev);
  if ("User" in route) return userToString(route.User);
  if ("Admin" in route) return adminToString(route.Admin);
  if ("Asset" in route) return assetToString(route.Asset);
  return moduleToString(route.Module);
}

function homeToString(route: HomeRoute): string {
  if (route === "Home") return "/";
  if (route === "Help") return "/home/help";
  if ("Search" in route) {
    const search = route.Search === null ? "" : searchQueryParamsToQs(route.Search);
    return search === "" ? "/home/search" : `/home/search?${search}`;
  }
  if ("Pricing" in route) return route.Pricing === "Individual" ? "/home/pricing" : "/home/pricing/school";
  const plans = { Basic: "/home/plan/basic", Pro: "/home/plan/pro", School: "/home/plan/school" } as const;
  return plans[route.Plan];
}

function kidsToString(route: KidsRoute): string {
  if (route === "Family") return "/kids/family";
  return route.StudentCode === null ? "/kids" : `/kids/${encodePart(route.StudentCode)}`;
}

function classroomToString(route: ClassroomRoute): string {
  if (route === "Home") return "/classroom";
  if (route === "Classes") return "/classroom/kidzones";
  if ("Class" in route) return `/classroom/kidzones/${route.Class}`;
  const codes = route.Codes;
  if (codes === "Jigs") return "/classroom/codes";
  if ("JigCodes" in codes) return `/classroom/codes/${codes.JigCodes}`;
  const [jigId, code] = codes.JigCodeSession;
  return `/classroom/codes/${jigId}/${jigCodeToString(code)}/sessions`;
}

/**
 * JigCode::to_string, `format!("{:06}", i32)` (shared/rust/src/domain/jig/codes.rs:20-24): zero-padded to six
 * characters after the sign, so a code read from "000123" prints back as "000123".
 */
export function jigCodeToString(code: number): string {
  const digits = String(Math.abs(code)).padStart(code < 0 ? 5 : 6, "0");
  return code < 0 ? `-${digits}` : digits;
}

function communityToString(route: CommunityRoute): string {
  if (route === "Landing") return "/community";
  if (route === "Courses") return "/community/courses";
  if ("Search" in route) return `/community/search?${toQs([["q", nonEmpty(route.Search.q)]])}`;
  if ("Members" in route) return route.Members === "List" ? "/community/members" : `/community/members/${route.Members.Member}`;
  return route.Circles === "List" ? "/community/circles" : `/community/circles/${route.Circles.Circle}`;
}

function devToString(route: DevRoute): string {
  if ("Showcase" in route) return `/dev/showcase/${route.Showcase[0]}?page=${route.Showcase[1]}`;
  return `/dev/scratch/${route.Scratch[0]}?page=${route.Scratch[1]}`;
}

function promoSuffix(promo: string | null): string {
  return promo === null ? "" : `?promo=${encodeURIComponent(promo)}`;
}

function userToString(route: UserRoute): string {
  switch (route) {
    case "NoAuth":
      return "/user/no-auth";
    case "Settings":
      return "/user/settings";
    case "Likes":
      return "/user/likes";
    case "Pictures":
      return "/user/pictures";
    case "SchoolEnd":
      return "/user/school-end";
  }
  if ("ConnectApp" in route) return `/user/connect-app?${connectAppToQs(route.ConnectApp)}`;
  if ("ContinueRegistration" in route) {
    const profile = route.ContinueRegistration;
    return profile === null ? "/user/continue-registration" : `/user/continue-registration?${oauthUserProfileToQs(profile)}`;
  }
  if ("Login" in route) {
    const v = route.Login;
    return withQuery("/user/login", toQs([["redirect", nonEmpty(v.redirect)], ["basic_tried_oauth", v.basic_tried_oauth ? true : null]]));
  }
  if ("Register" in route) return withQuery("/user/register", toQs([["login_before_register", route.Register.login_before_register ? true : null]]));
  // The one-time code is not written.
  if ("RegisterOauth" in route) return "/user/register-oauth";
  if ("LoginOauth" in route) return "/user/login-oauth";
  // Only what ends the path part of an address, or starts an escape, is written differently.
  if ("SendEmailConfirmation" in route) return `/user/send-email-confirmation/${encodePart(route.SendEmailConfirmation)}`;
  if ("VerifyEmail" in route) return `/user/verify-email/${encodePart(route.VerifyEmail)}`;
  if ("PasswordReset" in route) return `/user/password-reset/${encodePart(route.PasswordReset)}`;
  if ("Welcome" in route) return withQuery("/user/welcome", toQs([["subscribed", route.Welcome.subscribed ? true : null]]));
  if ("SchoolStart" in route) return `/user/school-start/${PLAN_SLUGS[route.SchoolStart[0]]}${promoSuffix(route.SchoolStart[1])}`;
  if ("Subscribe1" in route) return `/user/subscribe-1/${PLAN_SLUGS[route.Subscribe1[0]]}${promoSuffix(route.Subscribe1[1])}`;
  // Legacy behavior: the Stripe parameters are not written (frontend/apps/crates/utils/src/routes.rs:1034-1039,
  // PB-Q-_shared-chrome-08).
  return `/user/subscribe-2/${PLAN_SLUGS[route.Subscribe2[0]]}${promoSuffix(route.Subscribe2[2])}`;
}

function adminToString(route: AdminRoute): string {
  switch (route) {
    case "Landing":
      return "/admin";
    case "FeaturedJigs":
      return "/admin/featured-jigs";
    case "FeaturedPlaylists":
      return "/admin/featured-playlists";
    case "Images":
      return "/admin/images";
    case "Locale":
      return "/admin/locale";
    case "Categories":
      return "/admin/categories";
    case "ImageAdd":
      return "/admin/image-add";
    case "ImageTags":
      return "/admin/image-tags";
    case "Export":
      return "/admin/export";
    case "SearchSettings":
      return "/admin/search-settings";
    case "ImageGeneration":
      return "/admin/image-generation";
    case "CustomActivities":
      return "/admin/custom-activities";
    case "Visibility":
      return "/admin/visibility";
    case "Limits":
      return "/admin/limits";
  }
  if ("JigCuration" in route) return route.JigCuration === "Table" ? "/admin/jig-curation" : `/admin/jig-curation/${route.JigCuration.Jig}`;
  if ("ResourceCuration" in route) {
    return route.ResourceCuration === "Table" ? "/admin/resource-curation" : `/admin/resource-curation/${route.ResourceCuration.Resource}`;
  }
  if ("CourseCuration" in route) {
    return route.CourseCuration === "Table" ? "/admin/course-curation" : `/admin/course-curation/${route.CourseCuration.Course}`;
  }
  if ("PlaylistCuration" in route) {
    return route.PlaylistCuration === "Table" ? "/admin/playlist-curation" : `/admin/playlist-curation/${route.PlaylistCuration.Playlist}`;
  }
  if ("Schools" in route) return route.Schools === "Table" ? "/admin/schools" : `/admin/schools/${route.Schools.School}`;
  if ("Users" in route) return route.Users === "Table" ? "/admin/users" : `/admin/users/${route.Users.User}`;
  if ("ImageSearch" in route) return route.ImageSearch === null ? "/admin/image-search" : `/admin/image-search?${imageSearchQueryToQs(route.ImageSearch)}`;
  return `/admin/image-meta/${route.ImageMeta[0]}/${route.ImageMeta[1] ? "true" : "false"}`;
}

function assetEditToString(route: AssetEditRoute): string {
  if ("Jig" in route) {
    const [id, sub] = route.Jig;
    if (sub === "Landing") return `/asset/edit/jig/${id}`;
    if (sub === "Publish") return `/asset/edit/jig/${id}/publish`;
    if (sub === "AiCreator") return `/asset/edit/jig/${id}/ai-creator`;
    if (sub === "QuestionBank") return `/asset/edit/jig/${id}/question-bank`;
    if (sub === "AssessReview") return `/asset/edit/jig/${id}/assess-review`;
    return `/asset/edit/jig/${id}/${sub.Module}`;
  }
  if ("Resource" in route) {
    const [id, sub] = route.Resource;
    return sub === "Landing" ? `/asset/edit/resource/${id}` : `/asset/edit/resource/${id}/cover/${sub.Cover}`;
  }
  if ("Playlist" in route) {
    const [id, sub] = route.Playlist;
    if (sub === "Landing") return `/asset/edit/playlist/${id}`;
    if (sub === "Publish") return `/asset/edit/playlist/${id}/publish`;
    return `/asset/edit/playlist/${id}/cover/${sub.Cover}`;
  }
  const [id, sub] = route.Course;
  if (sub === "Landing") return `/asset/edit/course/${id}`;
  if (sub === "Publish") return `/asset/edit/course/${id}/publish`;
  if ("Cover" in sub) return `/asset/edit/course/${id}/cover/${sub.Cover}`;
  return sub.Unit === null ? `/asset/edit/course/${id}/unit` : `/asset/edit/course/${id}/unit/${sub.Unit}`;
}

function assetPlayToString(route: AssetPlayRoute): string {
  if ("Jig" in route) {
    const [id, moduleId, options] = route.Jig;
    const query = jigPlayerOptionsToQs(options);
    return moduleId === null ? `/asset/play/jig/${id}?${query}` : `/asset/play/jig/${id}/${moduleId}?${query}`;
  }
  if ("Playlist" in route) return `/asset/play/playlist/${route.Playlist[0]}?${assetPlayerOptionsToQs(route.Playlist[1])}`;
  const [id, unitId, options] = route.Course;
  return unitId === null
    ? `/asset/play/course/${id}?${assetPlayerOptionsToQs(options)}`
    : `/asset/play/course/${id}/unit/${unitId}?${assetPlayerOptionsToQs(options)}`;
}

function aiCreatorToString(route: AiCreatorRoute): string {
  if (route === "Landing") return "/asset/edit/ai-creator";
  if (route === "Debug") return "/asset/edit/ai-creator/debug";
  return `/asset/edit/ai-creator/job/${route.Job}`;
}

function assetToString(route: AssetRoute): string {
  switch (route) {
    case "Studio":
      return "/asset/edit/studio";
    case "JigGallery":
      return "/asset/edit/jig-gallery";
    case "AiGallery":
      return "/asset/edit/ai-gallery";
    case "PlaylistGallery":
      return "/asset/edit/playlist-gallery";
    case "ResourceGallery":
      return "/asset/edit/resource-gallery";
    case "CourseGallery":
      return "/asset/edit/course-gallery";
  }
  if ("AiCreator" in route) return aiCreatorToString(route.AiCreator);
  return "Edit" in route ? assetEditToString(route.Edit) : assetPlayToString(route.Play);
}

function moduleToString(route: ModuleRoute): string {
  const [side, [kind, assetId, moduleId]] = "Edit" in route ? (["edit", route.Edit] as const) : (["play", route.Play] as const);
  const [assetKind, uuid] = assetIdParts(assetId);
  return `/module/${MODULE_KIND_SLUGS[kind]}/${side}/${ASSET_TYPE_SLUGS[assetKind]}/${uuid}/${moduleId}`;
}

// ---------- from_url ----------

function urlNew(href: string): Result<URL, Error> {
  try {
    return ok(new URL(href));
  } catch (error) {
    rethrowIfCrash(error);
    return rustErr(`JsValue(${String(error)})`);
  }
}

const orElse = <T>(result: Result<T, Error>, fallback: T): T => (result.ok ? result.value : fallback);

/** Text as one part of a path. Only what would end the part or read as an escape is written as one. */
const encodePart = (text: string): string => text.replace(/[%/?#]/g, encodeURIComponent);

/** A part of the path without its escapes; as it is when they are damaged. */
function decodePart(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch (error) {
    rethrowIfCrash(error);
    return part;
  }
}

/** Something in the address cannot be read: an id, a code, a plan, a flag or an option. */
class UnreadableAddress extends Error {}

function readable<T>(result: Result<T, Error>): T {
  if (result.ok) return result.value;
  throw new UnreadableAddress(result.error.message);
}

/** The page of an address; "NotFound" for one that is no page or cannot be read. A slash at the end changes nothing. */
export function routeFromUrl(href: string, env: RouteEnv = BROWSER_ROUTE_ENV): Route {
  const url = env.crash.unwrapOkJi(urlNew(href));
  try {
    return readRoute(url, env);
  } catch (error) {
    rethrowIfCrash(error);
    if (error instanceof UnreadableAddress) return "NotFound";
    throw error;
  }
}

/** `Route::from_url` (routes.rs:454-908): the arms in the old order. */
function readRoute(url: URL, env: RouteEnv): Route {
  const paths = url.pathname.split("/").slice(1);
  if (paths.length > 1 && paths.at(-1) === "") paths.pop();
  const params = url.searchParams;
  const search = url.search;
  const query = search.length > 1 ? search.slice(1) : search;

  const at = (i: number): string => paths[i] ?? "";
  const is = (...pattern: (string | null)[]): boolean =>
    pattern.length === paths.length && pattern.every((part, i) => part === null || part === paths[i]);
  const id = (i: number): string => readable(uuidFromStr(at(i)));
  const plan = (i: number): RoutePlanType => {
    const found = slugLookup(PLAN_SLUGS, at(i));
    return readable(found === undefined ? rustErr<RoutePlanType>("()") : ok(found));
  };
  const _ = null;

  if (is("")) return { Home: "Home" };
  if (is("home", "search")) {
    // Of a damaged search the words are kept.
    const parsed = searchQueryParamsFromQs(query);
    return { Home: { Search: parsed.ok ? parsed.value : { ...EMPTY_SEARCH, q: params.get("q") ?? "" } } };
  }
  if (is("home", "help")) return { Home: "Help" };
  if (is("home", "pricing")) return { Home: { Pricing: "Individual" } };
  if (is("home", "pricing", "school")) return { Home: { Pricing: "Schools" } };
  if (is("home", "plan", "basic")) return { Home: { Plan: "Basic" } };
  if (is("home", "plan", "pro")) return { Home: { Plan: "Pro" } };
  if (is("home", "plan", "school")) return { Home: { Plan: "School" } };
  if (is("kids")) return { Kids: { StudentCode: null } };
  if (is("kids", "family")) return { Kids: "Family" };
  if (is("kids", _)) return { Kids: { StudentCode: decodePart(at(1)) } };
  if (is("classroom")) return { Classroom: "Home" };
  if (is("classroom", "kidzones")) return { Classroom: "Classes" };
  if (is("classroom", "kidzones", _)) {
    // A malformed class id is the list, not a crash (utils/src/routes.rs:486-489).
    const classId = uuidFromStr(at(2));
    return { Classroom: classId.ok ? { Class: classId.value } : "Classes" };
  }
  if (is("classroom", "codes")) return { Classroom: { Codes: "Jigs" } };
  if (is("classroom", "codes", _)) return { Classroom: { Codes: { JigCodes: id(2) } } };
  if (is("classroom", "codes", _, _, "sessions")) {
    if (!/^\d+$/.test(at(3))) return "NotFound";
    return { Classroom: { Codes: { JigCodeSession: [id(2), readable(i32FromStr(at(3)))] } } };
  }
  if (is("dev", "showcase", _)) return { Dev: { Showcase: [at(2), params.get("page") ?? ""] } };
  if (is("dev", "scratch", _)) return { Dev: { Scratch: [at(2), params.get("page") ?? ""] } };
  if (is("community")) return { Community: "Landing" };
  if (is("community", "search")) return { Community: { Search: readable(communitySearchQueryFromQs(query)) } };
  if (is("community", "members")) return { Community: { Members: "List" } };
  if (is("community", "members", _)) return { Community: { Members: { Member: id(2) } } };
  if (is("community", "circles")) return { Community: { Circles: "List" } };
  if (is("community", "circles", _)) return { Community: { Circles: { Circle: id(2) } } };
  if (is("community", "courses")) return { Community: "Courses" };
  if (is("user", "settings")) return { User: "Settings" };
  if (is("user", "likes")) return { User: "Likes" };
  if (is("user", "pictures")) return { User: "Pictures" };
  if (is("user", "connect-app")) return { User: { ConnectApp: connectAppFromParams(params) } };
  // Of a damaged address under /user the page opens without what the address says.
  if (is("user", "login")) return { User: { Login: orElse(loginQueryFromQs(query), { redirect: "", basic_tried_oauth: false }) } };
  if (is("user", "register")) return { User: { Register: orElse(registerQueryFromQs(query), { login_before_register: false }) } };
  // Without a code, as after refusing at Google, it is empty: the page then says that it did not work.
  if (is("user", "register-oauth")) {
    return { User: { RegisterOauth: { Google: params.get("code") ?? "" } } };
  }
  if (is("user", "login-oauth")) {
    return { User: { LoginOauth: { Google: params.get("code") ?? "" } } };
  }
  if (is("user", "continue-registration")) {
    return { User: { ContinueRegistration: query === "" ? null : orElse<RouteOAuthUserProfile | null>(oauthUserProfileFromQs(query), null) } };
  }
  if (is("user", "send-email-confirmation", _)) return { User: { SendEmailConfirmation: decodePart(at(2)) } };
  if (is("user", "verify-email", _)) return { User: { VerifyEmail: decodePart(at(2)) } };
  if (is("user", "password-reset", _)) return { User: { PasswordReset: decodePart(at(2)) } };
  if (is("user", "no-auth")) return { User: "NoAuth" };
  if (is("user", "school-start", _)) {
    const promo = params.get("promo");
    return { User: { SchoolStart: [plan(2), promo] } };
  }
  if (is("user", "school-end")) return { User: "SchoolEnd" };
  if (is("user", "subscribe-1", _)) {
    const promo = params.get("promo");
    return { User: { Subscribe1: [plan(2), promo] } };
  }
  if (is("user", "subscribe-2", _)) {
    const promo = params.get("promo");
    const planType = plan(2);
    // Legacy behavior: any query (a promo alone too) reads as Some(params) (frontend/apps/crates/utils/src/routes.rs:598-602,
    // PB-Q-_shared-chrome-08).
    const stripe = query === "" ? null : readable(stripeRedirectParamsFromQs(query));
    return { User: { Subscribe2: [planType, stripe, promo] } };
  }
  if (is("user", "welcome")) return { User: { Welcome: orElse(welcomeParamsFromQs(query), { subscribed: false }) } };
  // The second is how the address was spelt before.
  if (is("admin", "featured-jigs") || is("admin", "features-jigs")) return { Admin: "FeaturedJigs" };
  if (is("admin", "featured-playlists")) return { Admin: "FeaturedPlaylists" };
  if (is("admin", "jig-curation")) return { Admin: { JigCuration: "Table" } };
  if (is("admin", "jig-curation", _)) return { Admin: { JigCuration: { Jig: id(2) } } };
  if (is("admin", "resource-curation")) return { Admin: { ResourceCuration: "Table" } };
  if (is("admin", "resource-curation", _)) return { Admin: { ResourceCuration: { Resource: id(2) } } };
  if (is("admin", "course-curation")) return { Admin: { CourseCuration: "Table" } };
  if (is("admin", "course-curation", _)) return { Admin: { CourseCuration: { Course: id(2) } } };
  if (is("admin", "playlist-curation")) return { Admin: { PlaylistCuration: "Table" } };
  if (is("admin", "playlist-curation", _)) return { Admin: { PlaylistCuration: { Playlist: id(2) } } };
  if (is("admin", "schools")) return { Admin: { Schools: "Table" } };
  if (is("admin", "schools", _)) return { Admin: { Schools: { School: id(2) } } };
  if (is("admin", "images")) return { Admin: "Images" };
  if (is("admin", "users")) return { Admin: { Users: "Table" } };
  if (is("admin", "users", _)) return { Admin: { Users: { User: id(2) } } };
  if (is("admin", "locale")) return { Admin: "Locale" };
  if (is("admin", "categories")) return { Admin: "Categories" };
  if (is("admin", "image-search")) return { Admin: { ImageSearch: query === "" ? null : readable(imageSearchQueryFromQs(query)) } };
  if (is("admin", "image-add")) return { Admin: "ImageAdd" };
  if (is("admin", "image-tags")) return { Admin: "ImageTags" };
  if (is("admin", "image-meta", _, _)) {
    const imageId = id(2);
    return { Admin: { ImageMeta: [imageId, readable(boolFromStr(at(3)))] } };
  }
  if (is("admin", "export")) return { Admin: "Export" };
  if (is("admin", "search-settings")) return { Admin: "SearchSettings" };
  if (is("admin", "image-generation")) return { Admin: "ImageGeneration" };
  if (is("admin", "custom-activities")) return { Admin: "CustomActivities" };
  if (is("admin", "visibility")) return { Admin: "Visibility" };
  if (is("admin", "limits")) return { Admin: "Limits" };
  if (is("admin")) return { Admin: "Landing" };
  if (is("asset", "edit", "studio")) return { Asset: "Studio" };
  if (is("asset", "edit", "ai-creator")) return { Asset: { AiCreator: "Landing" } };
  if (is("asset", "edit", "ai-creator", "debug")) return { Asset: { AiCreator: "Debug" } };
  if (is("asset", "edit", "ai-creator", "job", _)) {
    // Unlike the other ids, a malformed job id is NotFound (routes.rs, the ["asset", "edit", "ai-creator", "job", _] arm).
    const jobId = uuidFromStr(at(4));
    return jobId.ok ? { Asset: { AiCreator: { Job: jobId.value } } } : "NotFound";
  }
  if (is("asset", "edit", "jig-gallery")) return { Asset: "JigGallery" };
  if (is("asset", "edit", "ai-gallery")) return { Asset: "AiGallery" };
  if (is("asset", "edit", "playlist-gallery")) return { Asset: "PlaylistGallery" };
  if (is("asset", "edit", "resource-gallery")) return { Asset: "ResourceGallery" };
  if (is("asset", "edit", "course-gallery")) return { Asset: "CourseGallery" };
  if (is("asset", "edit", "jig", _, "publish")) return { Asset: { Edit: { Jig: [id(3), "Publish"] } } };
  if (is("asset", "edit", "jig", _, "question-bank")) return { Asset: { Edit: { Jig: [id(3), "QuestionBank"] } } };
  if (is("asset", "edit", "jig", _, "ai-creator")) return { Asset: { Edit: { Jig: [id(3), "AiCreator"] } } };
  if (is("asset", "edit", "jig", _, "assess-review")) return { Asset: { Edit: { Jig: [id(3), "AssessReview"] } } };
  if (is("asset", "edit", "jig", "debug")) return { Asset: { Edit: { Jig: [NIL_UUID, "Landing"] } } };
  if (is("asset", "edit", "jig", _)) return { Asset: { Edit: { Jig: [id(3), "Landing"] } } };
  if (is("asset", "edit", "jig", _, _)) {
    const jigId = id(3);
    return { Asset: { Edit: { Jig: [jigId, { Module: id(4) }] } } };
  }
  if (is("asset", "edit", "resource", "debug")) return { Asset: { Edit: { Resource: [NIL_UUID, "Landing"] } } };
  if (is("asset", "edit", "resource", _)) return { Asset: { Edit: { Resource: [id(3), "Landing"] } } };
  if (is("asset", "edit", "resource", _, "cover", _)) {
    const resourceId = id(3);
    return { Asset: { Edit: { Resource: [resourceId, { Cover: id(5) }] } } };
  }
  if (is("asset", "edit", "playlist", _, "publish")) return { Asset: { Edit: { Playlist: [id(3), "Publish"] } } };
  if (is("asset", "edit", "playlist", "debug")) return { Asset: { Edit: { Playlist: [NIL_UUID, "Landing"] } } };
  if (is("asset", "edit", "playlist", _)) return { Asset: { Edit: { Playlist: [id(3), "Landing"] } } };
  if (is("asset", "edit", "playlist", _, "cover", _)) {
    const playlistId = id(3);
    return { Asset: { Edit: { Playlist: [playlistId, { Cover: id(5) }] } } };
  }
  if (is("asset", "edit", "course", _)) return { Asset: { Edit: { Course: [id(3), "Landing"] } } };
  if (is("asset", "edit", "course", _, "unit")) return { Asset: { Edit: { Course: [id(3), { Unit: null }] } } };
  if (is("asset", "edit", "course", _, "unit", _)) {
    const courseId = id(3);
    return { Asset: { Edit: { Course: [courseId, { Unit: id(5) }] } } };
  }
  if (is("asset", "edit", "course", _, "cover", _)) {
    const courseId = id(3);
    return { Asset: { Edit: { Course: [courseId, { Cover: id(5) }] } } };
  }
  if (is("asset", "edit", "course", _, "publish")) return { Asset: { Edit: { Course: [id(3), "Publish"] } } };
  if (is("asset", "play", "jig", "debug")) {
    return { Asset: { Play: { Jig: [NIL_UUID, NIL_UUID, readable(jigPlayerOptionsFromQs(query))] } } };
  }
  if (is("asset", "play", "jig", _)) {
    const options = readable(jigPlayerOptionsFromQs(query));
    return { Asset: { Play: { Jig: [id(3), null, withOldDraft(options, params)] } } };
  }
  if (is("asset", "play", "jig", _, _)) {
    const options = readable(jigPlayerOptionsFromQs(query));
    const jigId = id(3);
    return { Asset: { Play: { Jig: [jigId, id(4), withOldDraft(options, params)] } } };
  }
  if (is("asset", "play", "playlist", _)) {
    const options = readable(assetPlayerOptionsFromQs(query));
    return { Asset: { Play: { Playlist: [id(3), options] } } };
  }
  if (is("asset", "play", "course", _)) {
    const options = readable(assetPlayerOptionsFromQs(query));
    return { Asset: { Play: { Course: [id(3), null, options] } } };
  }
  if (is("asset", "play", "course", _, "unit", _)) {
    const options = readable(assetPlayerOptionsFromQs(query));
    const courseId = id(3);
    return { Asset: { Play: { Course: [courseId, id(5), options] } } };
  }
  if (paths[0] === "jig" && paths.length >= 2 && paths.length <= 4) {
    // Legacy behavior: the old /jig/... links are moved to /asset/... and then unreachable!() panics, so the panic
    // overlay shows until the browser navigates; the second segment is not checked
    // (frontend/apps/crates/utils/src/routes.rs:850-861, PB-Q-_shared-chrome-03, PB-Q-asset-play-40).
    const rest = url.pathname.split("/").slice(3).join("/");
    env.setPathname(`/asset/${at(1)}/jig/${rest}`);
    return panic("internal error: entered unreachable code");
  }
  if (is("module", _, "edit", _, "debug") || is("module", _, "edit", _, "debug", "debug")) {
    return { Module: { Edit: debugModuleRoute(at(1), at(3)) } };
  }
  if (is("module", _, "edit", _, _, _)) return { Module: { Edit: moduleRouteParts(at(1), at(3), at(4), at(5)) } };
  if (is("module", _, "play", _, "debug") || is("module", _, "play", _, "debug", "debug")) {
    return { Module: { Play: debugModuleRoute(at(1), at(3)) } };
  }
  if (is("module", _, "play", _, _, _)) return { Module: { Play: moduleRouteParts(at(1), at(3), at(4), at(5)) } };
  return "NotFound";
}

type ModuleRouteParts = [RouteModuleKind, RouteAssetId, string];

function assetTypeFromStr(text: string): Result<AssetIdKind, Error> {
  const kind = slugLookup(ASSET_TYPE_SLUGS, text);
  return kind === undefined ? rustErr("()") : ok(kind);
}

function moduleKindFromStr(text: string): Result<RouteModuleKind, Error> {
  const kind = slugLookup(MODULE_KIND_SLUGS, text);
  return kind === undefined ? rustErr(`Invalid ModuleKind: ${text}`) : ok(kind);
}

/** Old links ask for the draft with "draft=true". */
function withOldDraft(options: JigPlayerOptions, params: URLSearchParams): JigPlayerOptions {
  return params.get("draft") === "true" ? { ...options, draft_or_live: "Draft" } : options;
}

/** routes.rs:863-873 and 884-894: asset type, then kind; the ids are nil. */
function debugModuleRoute(kind: string, assetType: string): ModuleRouteParts {
  const assetId = toAssetId(readable(assetTypeFromStr(assetType)), NIL_UUID);
  return [readable(moduleKindFromStr(kind)), assetId, NIL_UUID];
}

/** routes.rs:874-883 and 895-904: asset type, asset id, kind, module id, in that order. */
function moduleRouteParts(kind: string, assetType: string, assetUuid: string, moduleId: string): ModuleRouteParts {
  const type = readable(assetTypeFromStr(assetType));
  const assetId = toAssetId(type, readable(uuidFromStr(assetUuid)));
  const moduleKind = readable(moduleKindFromStr(kind));
  return [moduleKind, assetId, readable(uuidFromStr(moduleId))];
}

// ---------- the router URL ----------

interface RouterUrlState {
  current: string;
  /** pushState has changed the address since: "Back" to `current` then is a change too. */
  isBehind: boolean;
  /** The last move was the browser's Back or Forward. */
  isStep: boolean;
  read: Accessor<string>;
  write: Setter<string>;
  readonly readRepeats: Accessor<number>;
  readonly repeat: () => void;
}

let routerUrlState: RouterUrlState | null = null;

/**
 * Created on first use from location.href. From then on it changes only on popstate and in goToUrl, not in pushState: the
 * page that calls that shows the new address itself. A pushState before the first read is seen.
 */
function routerUrlOf(): RouterUrlState {
  if (routerUrlState !== null) return routerUrlState;
  const initial = window.location.href;
  // Two halves: dominator's Mutable is read synchronously right after go_to_url (get_param in the same click
  // handler), and a Solid signal read returns the new value only after the flush. ownedWrite: dominator let
  // go_to_url run anywhere, also while a component or computation runs, where Solid dev otherwise throws.
  const [read, write] = createSignal(initial, { ownedWrite: true, equals: false });
  const [readRepeats, writeRepeats] = createSignal(0, { ownedWrite: true });
  const state: RouterUrlState = { current: initial, isBehind: false, isStep: false, read, write, readRepeats, repeat: () => writeRepeats((count) => count + 1) };
  routerUrlState = state;
  window.addEventListener("popstate", () => {
    state.isStep = true;
    changeUrl(state);
  });
  return state;
}

/** Takes over location.href, when it differs or the page has left it by pushState. */
function changeUrl(state: RouterUrlState): void {
  const next = window.location.href;
  if (state.current === next && !state.isBehind) return;
  state.isBehind = false;
  state.current = next;
  state.write(next);
}

/** `dominator::routing::url().get_cloned()`: the router URL now (routing.rs:57-60). */
export function routerUrl(): string {
  return routerUrlOf().current;
}

/** `dominator::routing::url().signal_cloned()`: the router URL for page routers; updates after the flush. */
export function routerUrlSignal(): Accessor<string> {
  return routerUrlOf().read;
}

/** Whether the visitor came to the router URL by the browser's Back or Forward, and not by goToUrl. */
export function cameByBrowserStep(): boolean {
  return routerUrlOf().isStep;
}

/** Counts how often goToUrl was asked for the page that is shown, for a page router that then opens it anew. */
export function routerRepeatSignal(): Accessor<number> {
  return routerUrlOf().readRepeats;
}

// ---------- current-URL parameters and navigation ----------

/** `get_param` (routes.rs:1228-1234): the first value of `param` in `href` (the router URL by default). */
export function getParam(param: string, href: string = routerUrl(), crash: RouteEnv["crash"] = BROWSER_ROUTE_ENV.crash): string | null {
  return crash.unwrapOkJi(urlNew(href)).searchParams.get(param);
}

/** `is_param_bool` (routes.rs:1218-1223): the parameter is exactly "true". */
export function isParamBool(param: string, href: string = routerUrl(), crash: RouteEnv["crash"] = BROWSER_ROUTE_ENV.crash): boolean {
  return getParam(param, href, crash) === "true";
}

/** `get_param_index` (routes.rs:1224-1226): the parameter as a usize, or null when absent or not a number. */
export function getParamIndex(param: string, href: string = routerUrl(), crash: RouteEnv["crash"] = BROWSER_ROUTE_ENV.crash): number | null {
  const value = getParam(param, href, crash);
  if (value === null) return null;
  const parsed = parseRustInt(value, ...USIZE);
  return parsed.ok ? parsed.value : null;
}

/** `Route::redirect` (routes.rs:437-441): a full page load of the route's URL. */
export function redirect(route: Route, setHref: (href: string) => void = (href) => window.location.assign(href)): void {
  setHref(routeToString(route));
}

/**
 * `Route::push_state` (routes.rs:443-447): a history entry for the route without a page load.
 * The page that calls it shows the new address itself: page routers and getParam keep the previous URL until the next
 * go_to or popstate. A failing pushState is ignored.
 */
export function pushState(route: Route): void {
  const url = routeToString(route);
  try {
    window.history.pushState(null, "", url);
    if (routerUrlState !== null) routerUrlState.isBehind = true;
  } catch (error) {
    rethrowIfCrash(error);
  }
}

/** The route's address in place of the current one, for a page that already shows it: the router does not notice. */
export function replaceAddress(route: Route): void {
  try {
    window.history.replaceState(null, "", routeToString(route));
  } catch (error) {
    rethrowIfCrash(error);
  }
}

/**
 * `Route::replace_with` (routes.rs:453-461): the route in place of the current history entry, so "Back" skips the current
 * page. The popstate event makes the router read the URL. A failing replaceState is ignored.
 */
export function replaceWith(route: Route): void {
  const url = routeToString(route);
  try {
    window.history.replaceState(null, "", url);
  } catch (error) {
    rethrowIfCrash(error);
  }
  window.dispatchEvent(new Event("popstate"));
}

/** wasm-bindgen's debugString for the primitives (`{:?}` of a JsValue that is not an Error). */
function jsValueDebug(value: unknown): string {
  if (typeof value === "string") return `JsValue(${JSON.stringify(value)})`;
  if (value === null) return "JsValue(null)";
  return `JsValue(${String(value)})`;
}

/**
 * `dominator::routing::go_to_url` (dominator 0.5.31 routing.rs:63-71, bindings.rs:36-40): pushState, then the
 * router URL. The URL that is shown already makes no step in the history: only routerRepeatSignal tells of it.
 * A failing pushState (a cross-origin URL) goes through unwrap_js (utils.rs:135-165): with debug_assertions (the
 * local profile, frontend/apps/rollup.local.mjs:66-68) a panic with the error's message (`{:?}` for a non-Error),
 * otherwise the JS error itself is rethrown; the router URL is not touched.
 */
export function goToUrl(url: string, target: RemoteTarget = REMOTE_TARGET): void {
  const state = routerUrlOf();
  const before = window.location.href;
  try {
    if (new URL(url, before).href === before) {
      changeUrl(state);
      state.repeat();
      return;
    }
    window.history.pushState(null, "", url);
    state.isStep = false;
  } catch (error) {
    rethrowIfCrash(error);
    // dyn_ref::<js_sys::Error> is `instanceof Error`; a DOMException is one in every browser (WebIDL), but not
    // across the realms of a jsdom test, hence the second check.
    if (target === "local") panic(error instanceof Error || error instanceof DOMException ? error.message : jsValueDebug(error));
    throw error;
  }
  changeUrl(state);
}

/**
 * `Route::go_to` (routes.rs:449-452): go_to_url with the route's URL, then scroll the window to the top; a failed
 * go_to_url ends it before the scroll.
 */
export function goTo(route: Route, target: RemoteTarget = REMOTE_TARGET): void {
  goToUrl(routeToString(route), target);
  window.scrollTo(0, 0);
}

/**
 * The listener options of `EventOptions::preventable()` (dominator 0.5.31 dom.rs:506-522): capture phase, not
 * passive. So the navigation runs before any click handler on a descendant or a bubble handler on the element
 * itself, and a descendant's stopPropagation cannot cancel it.
 */
const PREVENTABLE: AddEventListenerOptions = { capture: true, passive: false };

/** A ref callback that adds a native click listener with `PREVENTABLE` (Solid's onClick is delegated, bubble). */
function clickRef(handler: (event: MouseEvent) => void): (element: HTMLElement) => void {
  return (element) =>
    element.addEventListener(
      "click",
      (event) => {
        if (isForThisLink(event, element)) handler(event);
      },
      PREVENTABLE,
    );
}

/** Not one that opens a new tab or window, and not one on a link inside this one, such as the author's on a card. */
function isForThisLink(event: MouseEvent, element: HTMLElement): boolean {
  if (element instanceof HTMLAnchorElement && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return false;
  const link = event.target instanceof Element ? event.target.closest("a") : null;
  return link === null || link === element || !element.contains(link);
}

/**
 * `on_click_go_to_url!` (routes.rs:1236-1253) as a ref callback: on click, cancel the browser's navigation and go
 * to the route.
 */
export function onClickGoTo(route: Route): (element: HTMLElement) => void {
  return clickRef((event) => {
    event.preventDefault();
    goTo(route);
  });
}

/** What `link!` (routes.rs:1255-1266) puts on its `<a>`: the route's URL, target _top, onClickGoTo as the ref. */
export interface LinkProps {
  href: string;
  target: "_top";
  ref: (element: HTMLElement) => void;
}

export function linkProps(route: Route): LinkProps {
  return { href: routeToString(route), target: "_top", ref: onClickGoTo(route) };
}

/**
 * dominator's own `link!` and `on_click_go_to_url!` (dominator 0.5.31 routing.rs:109-134), used by the asset
 * gallery's back link (frontend/apps/crates/entry/asset/edit/src/gallery/dom.rs:9, 111): the URL as given, no
 * target, go_to_url without the scroll; the same capture-phase listener.
 */
export interface UrlLinkProps {
  href: string;
  ref: (element: HTMLElement) => void;
}

export function urlLinkProps(url: string): UrlLinkProps {
  return {
    href: url,
    ref: clickRef((event) => {
      event.preventDefault();
      goToUrl(url);
    }),
  };
}

// ---------- admin scopes ----------

/** `AdminRoute::allowed_user_scope` (routes.rs:275-300). */
export function adminRouteAllowed(route: AdminRoute, scopes: readonly UserScope[]): boolean {
  if (scopes.includes("Admin")) return true;
  switch (route) {
    case "Landing":
      return true;
    case "FeaturedJigs":
    case "FeaturedPlaylists":
    case "Export":
    case "SearchSettings":
    case "ImageGeneration":
    case "CustomActivities":
    case "Visibility":
    case "Limits":
      return false;
    case "Categories":
      return scopes.includes("ManageCategory");
    case "Locale":
      return false;
    case "Images":
      return scopes.includes("AdminAsset");
    case "ImageAdd":
    case "ImageTags":
      return scopes.includes("ManageImage");
  }
  if ("JigCuration" in route || "ResourceCuration" in route || "CourseCuration" in route || "PlaylistCuration" in route) {
    return scopes.includes("AdminAsset");
  }
  if ("Users" in route || "Schools" in route) return false;
  return scopes.includes("ManageImage");
}

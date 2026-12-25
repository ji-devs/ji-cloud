// Values the old frontend keeps in localStorage, sessionStorage and the URL hash.
//
// Owns: every key name and value format the old build reads or writes, with writers that produce the old strings
// and readers that accept, return or fail exactly as the Rust readers do (fixtures/storage.json). The frontend writes
// no cookie: the auth cookie is set by the API, and the only cookie write in the old code is commented out
// (frontend/apps/crates/utils/src/init/settings.rs:39-61).
// External contract: browsers keep these values across the cutover, so the new build must read what the old one
// wrote and the other way round; consumers are lib/storage, lib/api (X-CSRF), lib/analytics (unauthenticated-token),
// the asset player (play counters, #players_name), the kids page, the asset editor (COPY_MODULE, onboarding), the AI
// Creator (ai-creator-*), the page header (beta-tooltip) and jigzi help (tooltip-*).
// Cases: none of its own (the consuming slices add them); storage.test.ts checks the goldens.
//
// A reader that fails here is a crash in the old build: `unwrap_ji` for the integer, uuid and URI-decoding readers,
// a plain `unwrap()` panic for PLAYED_TODAY_FREE, an index panic for a COPY_MODULE value without a comma. The caller
// reproduces the crash with lib/crash; the readers throw StorageValueError and name the crash kind. Each reader
// has its own note with the preserved-bug ID.
import type { AiCreatorJobId, AssessReviewBrief, Difficulty, SourceSummary, ThemeId } from "../generated/types";
import { rethrowIfCrash } from "../crash.ts";
import { moduleKind } from "./iframe.ts";
import {
  bool,
  defaultField,
  externalEnum,
  field,
  parseUuid,
  string,
  struct,
  SwbDecodeError,
  tryDecode,
  u32,
  u8,
  unit,
  uuid,
  vec,
  type Field,
  type Schema,
} from "./serde-wasm-bindgen.ts";

/** Which crash helper the failing Rust reader ends in. */
export type StorageCrash = "unwrap_ji" | "unwrap" | "index";

/** A stored value the Rust reader cannot read; `crash` names the helper it fails in. */
export class StorageValueError extends Error {
  override readonly name = "StorageValueError";
  readonly crash: StorageCrash;
  constructor(message: string, crash: StorageCrash) {
    super(message);
    this.crash = crash;
  }
}

/** localStorage: the CSRF token from the login and register responses, sent as the X-CSRF header (utils/src/storage.rs:5). */
export const STORAGE_KEY_CSRF = "X-CSRF";
/** localStorage: plays without login, a u32 in decimal (entry/asset/play/src/jig/restrictions.rs:12). */
export const STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT = "PLAYED_WITHOUT_LOGIN_COUNT";
/** localStorage: free plays today, JSON {"day":"YYYY-MM-DD","count":n} (restrictions.rs:13). */
export const STORAGE_KEY_PLAYED_TODAY_FREE = "PLAYED_TODAY_FREE";
/** localStorage: the copied module, "<asset uuid>,<module uuid>" (entry/asset/edit/src/edit/sidebar/jig/copy_paste_module.rs:11). */
export const STORAGE_KEY_COPY_MODULE = "COPY_MODULE";
/** localStorage: asset editor onboarding dismissed; only presence counts (entry/asset/edit/src/edit/state.rs:31-35). */
export const STORAGE_KEY_ONBOARDING = "onboarding";
/** localStorage: page header beta tooltip shown once; only presence counts (components/src/page_header/state.rs:27-45). */
export const STORAGE_KEY_BETA_TOOLTIP = "beta-tooltip";
/** localStorage: the page to come back to after logging in or signing up, JSON {"page":"/path?query","at":ms} (lib/return-page). */
export const STORAGE_KEY_RETURN_PAGE = "return-page";
/** sessionStorage: the Algolia Insights token of a signed-out visitor (utils/src/algolia_events.rs:15). */
export const STORAGE_KEY_UNAUTHENTICATED_TOKEN = "unauthenticated-token";
/** The only value the UI flags are written with (edit/actions/mod.rs:62, page_header/state.rs:36, jigzi_help/actions.rs:29). */
export const STORAGE_VALUE_HIDDEN = "hidden";
/** The jigzi help id that is never stored (components/src/jigzi_help/actions.rs:24). */
export const JIGZI_HELP_ID_NOT_STORED = "debug";
/** The URL hash prefix the kids page writes and the asset player reads (kids student_code/dom.rs:145-150, jig/state.rs:142-146). */
export const PLAYERS_NAME_HASH_PREFIX = "#players_name=";

/** localStorage key of one jigzi help bubble's "do not show again" flag (components/src/jigzi_help/state.rs:18). */
export function tooltipStorageKey(showId: string): string {
  return `tooltip-${showId}`;
}

/** sessionStorage key of one AI Creator build's AiCreatorJobSummary (ai_creator/building.rs:50-52). */
export function aiCreatorJobStorageKey(jobId: AiCreatorJobId): string {
  return `ai-creator-job-${jobId}`;
}

/** JobSummary (ai_creator/building.rs:34-48), stored as JSON; a value serde cannot read counts as none (building.rs:82-88). */
export type AiCreatorJobSummary = {
  topic: string;
  age: string;
  count: number;
  from_lesson: boolean;
  activities: number;
  brief: AssessReviewBrief | null;
};

// The serde_json form of the AI Creator values, on the schemas of serde-wasm-bindgen.ts: with the 0.6.5 rules an absent
// key takes #[serde(default)], as in serde_json, and JSON.parse gives no value on which the two differ otherwise.
const nullable = <T>(inner: Schema<T>): Schema<T | null> => ({
  decode: (value, version) => (value === undefined || value === null ? null : inner.decode(value, version)),
  encode: (value) => (value === null ? null : inner.encode(value)),
});
/** An Option<T> field in JSON: None is written as null; an absent key reads as None. */
const nullableField = <T>(inner: Schema<T>): Field<T | null> => defaultField(nullable(inner), () => null);

const difficulty: Schema<Difficulty> = externalEnum("Difficulty", { Easy: unit(), Medium: unit(), Hard: unit() });
const sourceKind = externalEnum("SourceKind", { Pdf: unit(), Text: unit(), Link: unit() });
const sourceSummary: Schema<SourceSummary> = struct<SourceSummary>("SourceSummary", {
  name: field(string),
  kind: field(sourceKind),
  pages: nullableField(u32),
});
const themeId = externalEnum("ThemeId", {
  Blank: unit(), Jigzi: unit(), JigziGreen: unit(), JigziBlue: unit(), JigziRed: unit(), Chalkboard: unit(),
  Iml: unit(), HebrewReading: unit(), MyNotebook: unit(), BackToSchool: unit(), BackToSchoolYouth: unit(),
  MyWorkspace: unit(), Comix: unit(), Surreal: unit(), Abstract: unit(), Denim: unit(), HappyBrush: unit(),
  Graffiti: unit(), JewishText: unit(), NumberGames: unit(), WonderLab: unit(), ShabbatShalom: unit(),
  RoshHashana: unit(), RoshHashanah: unit(), AppleWithHoney: unit(), Pomegranate: unit(), YomKippur: unit(),
  HappySukkot: unit(), Sukkot: unit(), TuBishvat: unit(), IlluminatingHanukkah: unit(), Chanukah: unit(),
  ChanukahLights: unit(), Purim: unit(), PurimFeast: unit(), PurimSweets: unit(), HappyPassover: unit(),
  PassoveMatza: unit(), PassoverSeder: unit(), LagBaOmer: unit(), HappyShavuot: unit(), ShavuotDishes: unit(),
  ShavuotFields: unit(), OurIsrael: unit(), Israel: unit(), JerusalemCity: unit(), JerusalemWall: unit(),
  NoahsArk: unit(), GardenOfEden: unit(), JewishStories: unit(), LovelySpring: unit(), Spring: unit(),
  Flowers: unit(), Nature: unit(), SillyMonsters: unit(), DinoGames: unit(), WatermelonSummer: unit(),
  SummerPool: unit(), ExcitingFall: unit(), Autumn: unit(), WinterSnow: unit(), IceAge: unit(), LostInSpace: unit(),
  Space: unit(), Camping: unit(), HappyBirthday: unit(), Valentine: unit(), Jungle: unit(), OurPlanet: unit(),
  Theater: unit(), Sport: unit(), Travel: unit(),
}) satisfies Schema<ThemeId>;

/** AssessReviewBrief (shared/rust/src/domain/jig/assess_review.rs:264-293); #[serde(default)] on the struct. */
const assessReviewBrief: Schema<AssessReviewBrief> = struct<AssessReviewBrief>("AssessReviewBrief", {
  jig_type: nullableField(string),
  topic: nullableField(string),
  age_ranges: defaultField(vec(uuid), () => []),
  sources: defaultField(vec(sourceSummary), () => []),
  source_ids: defaultField(vec(uuid), () => []),
  question_count: nullableField(u8),
  activities: defaultField(vec(moduleKind), () => []),
  difficulty: nullableField(difficulty),
  language: defaultField(string, () => "en"),
  age_band: nullableField(string),
  sources_done: defaultField(bool, () => false),
  source_capacity: nullableField(u8),
  allow_general_knowledge: defaultField(bool, () => false),
  theme: nullableField(themeId),
});

const aiCreatorJobSummary: Schema<AiCreatorJobSummary> = struct<AiCreatorJobSummary>("JobSummary", {
  topic: field(string),
  age: field(string),
  count: field(u32),
  from_lesson: field(bool),
  activities: field(u32),
  brief: nullableField(assessReviewBrief),
});

/** `serde_json::from_str(..).ok()`. Not reproduced: a number written as 3.0, a repeated key, a struct as an array with elements;
 * and `-0` and an escaped lone surrogate ("\ud800"), which JSON.parse accepts and serde_json rejects. */
function readJson<T>(schema: Schema<T>, stored: string | null): T | undefined {
  if (stored === null) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch (e) {
    rethrowIfCrash(e);
    return undefined;
  }
  const result = tryDecode(schema, parsed, "0.6.5");
  return result.ok ? result.value : undefined;
}

/** Writes ai-creator-job-<id> (JobSummary::save, ai_creator/building.rs:72-79). */
export function encodeAiCreatorJobSummary(summary: AiCreatorJobSummary): string {
  return JSON.stringify(aiCreatorJobSummary.encode(summary));
}

/** Reads ai-creator-job-<id> (JobSummary::load, ai_creator/building.rs:82-88): absent or unreadable is none. */
export function decodeAiCreatorJobSummary(stored: string | null): AiCreatorJobSummary | undefined {
  return readJson(aiCreatorJobSummary, stored);
}

/** Reads X-CSRF (utils/src/storage.rs:7-18): the stored string as is ("" included); absent is no token. */
export function decodeCsrfToken(stored: string | null): string | undefined {
  return stored ?? undefined;
}

/** Whether closing a jigzi help bubble for good writes its flag: never for the "debug" id (jigzi_help/actions.rs:24). */
export function isTooltipCloseStored(showId: string): boolean {
  return showId !== JIGZI_HELP_ID_NOT_STORED;
}

/** Whether a jigzi help bubble is closed for good: the stored value must be exactly "hidden" (jigzi_help/state.rs:16-20). */
export function isTooltipPermanentlyClosed(stored: string | null): boolean {
  return stored === STORAGE_VALUE_HIDDEN;
}

/** Whether the asset editor shows onboarding: only when the key is absent, whatever its value (edit/state.rs:31-35). */
export function shouldShowOnboarding(stored: string | null): boolean {
  return stored === null;
}

/** Whether the page header shows the beta tooltip; when true the caller then writes "hidden" (page_header/state.rs:30-37). */
export function shouldShowBetaTooltip(stored: string | null): boolean {
  return stored === null;
}

/** Rust's `str::parse::<u32>()`: optional "+", decimal digits, no whitespace, at most u32::MAX. */
function parseU32(text: string): number | undefined {
  const match = /^\+?([0-9]+)$/.exec(text);
  if (match === null) return undefined;
  const value = Number(match[1]);
  return value <= 0xffffffff ? value : undefined;
}

/** Writes PLAYED_WITHOUT_LOGIN_COUNT (restrictions.rs:94-98: `count.to_string()`). */
export function encodePlayedWithoutLoginCount(count: number): string {
  return String(count);
}

// Legacy behavior: frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs:90 (PB-Q-asset-play-34): a stored
// value u32 cannot parse crashes the player through unwrap_ji.
/** Reads PLAYED_WITHOUT_LOGIN_COUNT (restrictions.rs:85-92): absent is 0. */
export function decodePlayedWithoutLoginCount(stored: string | null): number {
  if (stored === null) return 0;
  const value = parseU32(stored);
  if (value === undefined) throw new StorageValueError(`not a u32: ${JSON.stringify(stored)}`, "unwrap_ji");
  return value;
}

/** PlayedDay (restrictions.rs:100-104). */
export type PlayedDay = { day: string; count: number };

/**
 * The day string of PLAYED_TODAY_FREE: `Date.toLocaleDateString("sv-SE", { year: "numeric", month: "2-digit",
 * day: "2-digit" })` in the browser's time zone (restrictions.rs:133-144), e.g. "2026-12-18".
 */
export function playedDayToday(now: Date): string {
  return now.toLocaleDateString("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" });
}

/** Writes PLAYED_TODAY_FREE (restrictions.rs:122-131: serde_json, compact, day then count). */
export function encodePlayedDay(value: PlayedDay): string {
  return JSON.stringify({ day: value.day, count: value.count });
}

// Legacy behavior: frontend/apps/crates/entry/asset/play/src/jig/restrictions.rs:112 (PB-Q-asset-play-34): a stored
// value serde_json cannot read as PlayedDay panics the player through unwrap().
/**
 * Reads PLAYED_TODAY_FREE as serde_json did: an object with a string `day` and a u32 `count`; other keys ignored.
 * Not reproduced (JSON.parse hides the difference): serde_json also failed on a count written as 3.0 or 3e0 and on
 * a repeated key. No writer in frontend/apps writes either.
 */
export function decodePlayedDay(stored: string): PlayedDay {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch (e) {
    rethrowIfCrash(e);
    throw new StorageValueError(`not JSON: ${JSON.stringify(stored)}`, "unwrap");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new StorageValueError("PlayedDay is not an object", "unwrap");
  }
  const day: unknown = Reflect.get(parsed, "day");
  const count: unknown = Reflect.get(parsed, "count");
  if (typeof day !== "string") throw new StorageValueError("PlayedDay.day is missing or not a string", "unwrap");
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || count > 0xffffffff) {
    throw new StorageValueError("PlayedDay.count is missing or not a u32", "unwrap");
  }
  return { day, count };
}

/** Today's free plays (restrictions.rs:106-119): absent or another day is 0. */
export function freePlaysToday(stored: string | null, today: string): number {
  if (stored === null) return 0;
  const value = decodePlayedDay(stored);
  return value.day === today ? value.count : 0;
}

/** Writes COPY_MODULE (copy_paste_module.rs:12-22): the asset's uuid, a comma, the module's uuid. */
export function encodeCopyModule(assetUuid: string, moduleId: string): string {
  return `${assetUuid},${moduleId}`;
}

// Legacy behavior: frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/copy_paste_module.rs:32-34
// (PB-T032-002): a value without a comma panics on the index, a second part that is not a uuid crashes through
// unwrap_ji.
/**
 * Reads COPY_MODULE (copy_paste_module.rs:23-41): the part after the first comma, up to the next one, must parse as
 * a uuid (any form uuid 1.2 takes); the asset part is ignored. Returns the canonical module id, or undefined when
 * the key is absent.
 */
export function decodeCopyModule(stored: string | null): string | undefined {
  if (stored === null) return undefined;
  const parts = stored.split(",");
  const module = parts[1];
  if (module === undefined) throw new StorageValueError("COPY_MODULE has no comma", "index");
  try {
    return parseUuid(module);
  } catch (e) {
    rethrowIfCrash(e);
    if (e instanceof SwbDecodeError) throw new StorageValueError(e.message, "unwrap_ji");
    throw e;
  }
}

/**
 * The unauthenticated-token value (algolia_events.rs:46-53): Rust's f64 Display of Math.random() with every "."
 * removed, e.g. "09815309910087449". Written once per session and reused.
 */
export function unauthenticatedToken(randomDisplay: string): string {
  return randomDisplay.replaceAll(".", "");
}

/** The hash the kids page appends to the share URL (kids student_code/dom.rs:145-150). */
export function encodePlayersNameHash(name: string): string {
  return `${PLAYERS_NAME_HASH_PREFIX}${encodeURIComponent(name)}`;
}

// Legacy behavior: frontend/apps/crates/entry/asset/play/src/jig/state.rs:142-146 (PB-T032-003): a malformed escape
// in the hash crashes the player through unwrap_ji.
/**
 * Reads the player's name from location.hash (asset/play jig/state.rs:142-146): only a hash that starts with
 * "#players_name="; the rest is decodeURIComponent'ed whole ("+" stays, "&x=1" stays); malformed escapes crash.
 */
export function decodePlayersNameHash(hash: string): string | undefined {
  if (!hash.startsWith(PLAYERS_NAME_HASH_PREFIX)) return undefined;
  try {
    return decodeURIComponent(hash.slice(PLAYERS_NAME_HASH_PREFIX.length));
  } catch (e) {
    rethrowIfCrash(e);
    throw new StorageValueError("malformed URI escape in #players_name", "unwrap_ji");
  }
}

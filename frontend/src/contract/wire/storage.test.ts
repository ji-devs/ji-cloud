// Two-way fixture tests of the storage and URL-hash values: the writers produce the strings the old writers left in
// storage, and the readers return (or crash) as the Rust readers do. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import {
  aiCreatorJobStorageKey,
  decodeAiCreatorJobSummary,
  decodeCopyModule,
  decodeCsrfToken,
  decodePlayedDay,
  decodePlayedWithoutLoginCount,
  decodePlayersNameHash,
  encodeAiCreatorJobSummary,
  encodeCopyModule,
  encodePlayedDay,
  encodePlayedWithoutLoginCount,
  encodePlayersNameHash,
  freePlaysToday,
  isTooltipCloseStored,
  isTooltipPermanentlyClosed,
  shouldShowBetaTooltip,
  shouldShowOnboarding,
  STORAGE_KEY_BETA_TOOLTIP,
  STORAGE_KEY_COPY_MODULE,
  STORAGE_KEY_CSRF,
  STORAGE_KEY_ONBOARDING,
  STORAGE_KEY_PLAYED_TODAY_FREE,
  STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT,
  STORAGE_VALUE_HIDDEN,
  StorageValueError,
  tooltipStorageKey,
  unauthenticatedToken,
  type AiCreatorJobSummary,
  type StorageCrash,
} from "./storage.ts";
import type { AssessReviewBrief } from "../generated/types";
import { readFixture, scrambled, test } from "./testing.ts";

type Outcome = { value: unknown } | { crash: StorageCrash };
type Storage = Record<string, string>;
type Fixture = {
  today: string;
  writes: { key: string; argument: string; localStorage: Storage }[];
  reads: ({ key: string; stored: string | null } & Outcome)[];
  uiFlags: { op: string; argument: string | null; before: Storage; result: unknown; after: Storage }[];
  unauthenticatedToken: {
    firstRead: string;
    storedAfterFirstRead: string;
    secondRead: string;
    readWithPresetValue: { stored: string; result: string };
    withPinnedRandom: { random: number; token: string }[];
  };
  aiCreator: {
    writes: { op: string; jobId: string; brief: Partial<AssessReviewBrief>; sessionStorage: Storage }[];
    reads: { op: string; jobId: string; stored: string | null; result: unknown; after: Storage }[];
  };
  playersNameHash: { reads: ({ hash: string } & Outcome)[]; writes: { name: string | null; shareUrl: string; signedUrl: string }[] };
  randomIds: { rows: { input: number; rust: string }[] };
};
const fx = readFixture("storage.json") as Fixture;

function outcome(read: () => unknown): Outcome {
  try {
    return { value: read() ?? null };
  } catch (e) {
    if (e instanceof StorageValueError) return { crash: e.crash };
    throw e;
  }
}
const expected = (row: Outcome): Outcome => ("crash" in row ? { crash: row.crash } : { value: row.value });

test("the key names are the old ones", () => {
  assert.deepStrictEqual(
    [STORAGE_KEY_CSRF, STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT, STORAGE_KEY_PLAYED_TODAY_FREE, STORAGE_KEY_COPY_MODULE].sort(),
    [...new Set(fx.writes.map((w) => w.key))].sort(),
  );
});

for (const w of fx.writes) {
  test(`writer ${w.key}(${w.argument}) leaves the golden value`, () => {
    let value: string;
    if (w.key === STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT) value = encodePlayedWithoutLoginCount(Number(w.argument));
    else if (w.key === STORAGE_KEY_PLAYED_TODAY_FREE) value = encodePlayedDay({ day: fx.today, count: Number(w.argument) });
    else if (w.key === STORAGE_KEY_COPY_MODULE) {
      const [asset = "", module = ""] = w.argument.split(" ");
      value = encodeCopyModule(asset, module);
    } else value = w.argument;
    assert.deepStrictEqual({ [w.key]: value }, w.localStorage);
  });
}

for (const r of fx.reads) {
  test(`reader ${r.key} on ${JSON.stringify(r.stored)}`, () => {
    let got: Outcome;
    if (r.key === STORAGE_KEY_PLAYED_WITHOUT_LOGIN_COUNT) got = outcome(() => decodePlayedWithoutLoginCount(r.stored));
    else if (r.key === STORAGE_KEY_PLAYED_TODAY_FREE) got = outcome(() => freePlaysToday(r.stored, fx.today));
    else if (r.key === STORAGE_KEY_COPY_MODULE) got = outcome(() => decodeCopyModule(r.stored));
    else got = outcome(() => decodeCsrfToken(r.stored));
    assert.deepStrictEqual(got, expected(r));
  });
}

test("PlayedDay round-trips byte for byte", () => {
  const stored = `{"day":"${fx.today}","count":4}`;
  assert.equal(encodePlayedDay(decodePlayedDay(stored)), stored);
});

for (const u of fx.uiFlags) {
  test(`ui flag ${u.op}${u.argument === null ? "" : `(${u.argument})`} with ${JSON.stringify(u.before)}`, () => {
    const after: Storage = { ...u.before };
    let result: unknown = null;
    const arg = u.argument ?? "";
    switch (u.op) {
      case "onboarding-read":
        result = shouldShowOnboarding(u.before[STORAGE_KEY_ONBOARDING] ?? null);
        break;
      case "onboarding-close":
        after[STORAGE_KEY_ONBOARDING] = STORAGE_VALUE_HIDDEN;
        break;
      case "beta-tooltip":
        result = shouldShowBetaTooltip(u.before[STORAGE_KEY_BETA_TOOLTIP] ?? null);
        if (result === true) after[STORAGE_KEY_BETA_TOOLTIP] = STORAGE_VALUE_HIDDEN;
        break;
      case "tooltip-read":
        result = isTooltipPermanentlyClosed(u.before[tooltipStorageKey(arg)] ?? null);
        break;
      case "tooltip-close":
        result = isTooltipCloseStored(arg);
        if (result === true) after[tooltipStorageKey(arg)] = STORAGE_VALUE_HIDDEN;
        break;
      case "X-CSRF-delete":
        delete after[STORAGE_KEY_CSRF];
        result = true;
        break;
      default:
        assert.fail(`unknown op ${u.op}`);
    }
    assert.deepStrictEqual({ result, after }, { result: u.result, after: u.after });
  });
}

test("unauthenticated-token: digits of a random number, stored once and reused, a preset value is used as is", () => {
  const t = fx.unauthenticatedToken;
  assert.match(t.firstRead, /^[0-9]+$/);
  assert.equal(t.storedAfterFirstRead, t.firstRead);
  assert.equal(t.secondRead, t.firstRead);
  assert.equal(t.readWithPresetValue.result, t.readWithPresetValue.stored);
  // The old writer with Math.random pinned, against the old build's own f64 Display of the same number.
  assert.ok(t.withPinnedRandom.length > 0);
  for (const pinned of t.withPinnedRandom) {
    const display = fx.randomIds.rows.find((row) => row.input === pinned.random);
    assert.ok(display, `no f64 Display golden for ${pinned.random}`);
    assert.equal(unauthenticatedToken(display.rust), pinned.token, String(pinned.random));
  }
});

for (const r of fx.playersNameHash.reads) {
  test(`#players_name reader on ${JSON.stringify(r.hash)}`, () => {
    assert.deepStrictEqual(outcome(() => decodePlayersNameHash(r.hash)), expected(r));
  });
}

for (const w of fx.playersNameHash.writes) {
  test(`#players_name writer for ${JSON.stringify(w.name)}`, () => {
    assert.equal(w.name === null ? w.shareUrl : w.shareUrl + encodePlayersNameHash(w.name), w.signedUrl);
    if (w.name !== null) assert.equal(decodePlayersNameHash(encodePlayersNameHash(w.name)), w.name);
  });
}

for (const w of fx.aiCreator.writes) {
  const full = w.brief.topic !== undefined;
  test(`AI Creator ${w.op} (${full ? "a full brief" : "an empty brief"}) leaves the golden value, and it reads back`, () => {
    const key = aiCreatorJobStorageKey(w.jobId);
    const stored = w.sessionStorage[key];
    assert.deepStrictEqual(Object.keys(w.sessionStorage), [key]);
    assert.ok(stored !== undefined);
    const value = JSON.parse(stored) as unknown;
    const summary = decodeAiCreatorJobSummary(stored);
    assert.deepStrictEqual(summary, value);
    assert.deepStrictEqual({ ...summary?.brief, ...w.brief }, summary?.brief);
    assert.equal(encodeAiCreatorJobSummary(scrambled(value) as AiCreatorJobSummary), stored);
  });
}

for (const r of fx.aiCreator.reads) {
  test(`AI Creator ${r.op} on ${JSON.stringify(r.stored)}`, () => {
    const got = decodeAiCreatorJobSummary(r.stored);
    assert.deepStrictEqual(got ?? null, r.result);
    assert.deepStrictEqual(r.after, r.stored === null ? {} : { [aiCreatorJobStorageKey(r.jobId)]: r.stored });
  });
}

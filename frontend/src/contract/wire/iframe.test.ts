// Two-way fixture tests of the frame messages: TS value -> sender bytes equal the golden, golden -> receiver ->
// the same TS value; every enum variant has a golden. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import * as typed from "./fixtures/iframe-messages.ts";
import {
  ASSESS_REVIEW_DEAL_PARAM,
  ASSESS_REVIEW_SEED_PARAM,
  assessReviewDealFromParams,
  assessReviewDealToParams,
  assessReviewSeedU32,
  assetPlayerToPlayerPopup,
  emptyMessage,
  envelope,
  iframeReceivers,
  jigToModulePlayerMessage,
  moduleToAssetEditorMessage,
  moduleToJigEditorMessage,
  moduleToJigPlayerMessage,
} from "./iframe.ts";
import type { AnySchema, SwbVersion } from "./serde-wasm-bindgen.ts";
import { readFixture, scrambled, test } from "./testing.ts";
import { fromWireJson, toWireJson, type WireJson } from "./wire-value.ts";

type Golden = { group: string; name: string; type: string; variant: string | null; value: WireJson };
const goldens = (readFixture("iframe-messages.json") as { messages: Golden[] }).messages;

const ID = "00000000-0000-4000-8000-00000000005f";
const bytes = (value: unknown): string => JSON.stringify(toWireJson(value));

// group -> [sender schema, the receiver's serde-wasm-bindgen version, typed mirror]
const groups: Record<string, [AnySchema, SwbVersion, Record<string, unknown>]> = {
  "iframe-init": [envelope("IframeInit", emptyMessage), iframeReceivers["editor-preview-ready"].version, typed.iframeInit],
  "module-to-jig-player": [envelope("IframeAction", moduleToJigPlayerMessage), iframeReceivers["jig-player"].version, typed.moduleToJigPlayer],
  "jig-to-module-player": [envelope("IframeAction", jigToModulePlayerMessage), iframeReceivers["module-player-action"].version, typed.jigToModulePlayer],
  "module-to-jig-editor": [envelope("IframeAction", moduleToJigEditorMessage), iframeReceivers["jig-editor-sidebar"].version, typed.moduleToJigEditor],
  "module-to-asset-editor": [envelope("IframeAction", moduleToAssetEditorMessage), iframeReceivers["asset-editor"].version, typed.moduleToAssetEditor],
  "asset-player-to-player-popup": [envelope("IframeAction", assetPlayerToPlayerPopup), iframeReceivers["player-popup"].version, typed.assetPlayerToPlayerPopup],
};

for (const golden of goldens) {
  const id = `${golden.group}/${golden.name}`;
  if (golden.group === "iframe-init-raw") {
    const mirror = (typed.iframeInitRaw as Record<string, unknown>)[golden.name];
    test(`${id}: the typed raw data is the golden, both ways`, () => {
      assert.equal(bytes(mirror), JSON.stringify(golden.value));
      assert.deepStrictEqual(fromWireJson(golden.value), mirror);
    });
    continue;
  }
  const entry = groups[golden.group];
  assert.ok(entry, `no schema for ${golden.group}`);
  const [schema, version, mirrors] = entry;
  const mirror = mirrors[golden.name];
  test(`${id}: TS value -> sender bytes equal the golden`, () => {
    assert.ok(mirror !== undefined, `no typed mirror for ${id}`);
    assert.equal(bytes(schema.encode(mirror as never)), JSON.stringify(golden.value));
  });
  test(`${id}: a scrambled value (keys reordered, extra keys, None left out) encodes to the golden`, () => {
    const input = scrambled(mirror);
    const encoded = JSON.stringify(toWireJson(schema.encode(input as never)));
    assert.equal(encoded, JSON.stringify(golden.value));
  });
  test(`${id}: golden -> receiver (serde-wasm-bindgen ${version}) -> the TS value`, () => {
    assert.deepStrictEqual(schema.decode(fromWireJson(golden.value), version), mirror);
  });
}

test("every variant of every frame message enum has a golden", () => {
  // Variant lists of frontend/apps/crates/utils/src/iframe.rs:234-293.
  const expected: Record<string, string[]> = {
    "module-to-jig-player": ["VideoPlaybackChanged", "AddPoints", "Start", "Previous", "AddCodeSessionInfo", "Next", "ResetTimer", "PauseTimer", "UnpauseTimer", "JumpToIndex", "JumpToId", "KeyEvent", "ModuleAssist"],
    "jig-to-module-player": ["TimerDone", "Play", "Pause", "Previous", "Next", "ModuleAssistDone"],
    "module-to-jig-editor": ["AppendModule", "Next", "Complete"],
    "module-to-asset-editor": ["Publish", "OpenQuestionBank"],
    "asset-player-to-player-popup": ["Close", "CloseButtonShown"],
  };
  for (const [group, variants] of Object.entries(expected)) {
    const seen = new Set(goldens.filter((g) => g.group === group).map((g) => g.variant));
    assert.deepStrictEqual([...seen].sort(), [...variants].sort(), group);
  }
  const kinds = goldens.filter((g) => g.group === "iframe-init-raw").map((g) => g.name);
  assert.equal(kinds.length, 15, "raw data of every module kind");
  const sessions = goldens.flatMap((g) => (g.variant === "AddCodeSessionInfo" ? Object.keys((g.value as { data: { AddCodeSessionInfo: object } }).data.AddCodeSessionInfo) : []));
  assert.deepStrictEqual([...new Set(sessions)].sort(), ["CardQuiz", "DragDrop", "FindAnswer", "Matching", "Tracing", "WordPuzzles"]);
});

test("every Key variant is carried by a KeyEvent golden", () => {
  const keys = goldens
    .filter((g) => g.variant === "KeyEvent")
    .map((g) => {
      const key = (fromWireJson(g.value) as { data: { KeyEvent: { key: unknown } } }).data.KeyEvent.key;
      return typeof key === "string" ? key : "Other";
    });
  assert.deepStrictEqual(keys.sort(), ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", "Backspace", "Delete", "Other"]);
});

test("Option::None is a present undefined, never null and never an absent key", () => {
  const encoded = envelope("IframeAction", moduleToJigPlayerMessage).encode({ data: { ModuleAssist: undefined } }) as { data: Record<string, unknown> };
  assert.ok(Object.hasOwn(encoded.data, "ModuleAssist"));
  assert.equal(encoded.data["ModuleAssist"], undefined);
  const start = moduleToJigPlayerMessage.encode({ Start: [{ navigation_handler: "Player", timer: undefined }, "00000000-0000-4000-8000-00000000005a"] }) as {
    Start: [Record<string, unknown>, string];
  };
  assert.deepStrictEqual(Object.keys(start.Start[0]), ["navigation_handler", "timer"]);
});

test("values built in code: a Uuid is written lowercase and hyphenated, as Rust wrote it", () => {
  const golden = goldens.find((g) => g.name === "jump-to-id");
  assert.ok(golden);
  const built = { data: { JumpToId: "{00000000-0000-4000-8000-00000000000D}" } };
  assert.equal(bytes(envelope("IframeAction", moduleToJigPlayerMessage).encode(built)), JSON.stringify(golden.value));
});

test("FollowLink arrives as it was sent, to an activity and to the end, and with nowhere to go it does not", () => {
  const message = envelope("IframeAction", moduleToJigPlayerMessage);
  const { version } = iframeReceivers["jig-player"];
  for (const to of [{ Module: "00000000-0000-4000-8000-00000000000d" }, "Finish"] as const) {
    const sent = { data: { FollowLink: { to, returns: true } } };
    assert.deepStrictEqual(message.decode(structuredClone(message.encode(sent)), version), sent);
  }
  assert.throws(() => message.decode({ data: { FollowLink: { to: "Away", returns: true } } }, version));
});

test("a dig's report arrives as it was sent", () => {
  const message = envelope("IframeAction", moduleToJigPlayerMessage);
  const find = { artifact_id: "00000000-0000-4000-8000-0000000000d1", name: "Scarab", uncovered: true, collected: false };
  const finds = [{ ...find, heard_to_end: false }, { ...find, heard_to_end: undefined }];
  const sent = { data: { AddCodeSessionInfo: { DigSite: { stable_module_id: "00000000-0000-4000-8000-00000000000d", finds, empty_squares: 2 } } } };
  assert.deepStrictEqual(message.decode(message.encode(sent), iframeReceivers["jig-player"].version), sent);
});

test("a Say It report arrives as it was sent", () => {
  const message = envelope("IframeAction", moduleToJigPlayerMessage);
  const item = { item_id: "00000000-0000-4000-8000-0000000005a1", text: "שָׁלוֹם", best_score: 82, tries: 2, skipped: false };
  const items = [item, { ...item, best_score: undefined, tries: 0, skipped: true }];
  const sent = { data: { AddCodeSessionInfo: { SayIt: { stable_module_id: "00000000-0000-4000-8000-00000000000d", counts_in_score: true, items } } } };
  assert.deepStrictEqual(message.decode(message.encode(sent), iframeReceivers["jig-player"].version), sent);
});

test("a wheel's report arrives as it was sent", () => {
  const message = envelope("IframeAction", moduleToJigPlayerMessage);
  const items = [{ label: "\u05d1\u05bc\u05b8 · ba", points: 1, max_points: 2, mistakes: 1 }];
  const sent = { data: { AddCodeSessionInfo: { Wheel: { stable_module_id: "00000000-0000-4000-8000-00000000000d", items } } } };
  assert.deepStrictEqual(message.decode(message.encode(sent), iframeReceivers["jig-player"].version), sent);
});

// The reads the message goldens cannot show: a skipped Option given as undefined or null, and keys left out. The inputs
// are probes of receivers.json (serde-wasm-bindgen.test.ts checks which are accepted); here, what they decode to.
type Probe = { receiver: string; name: string; input: WireJson; accepted: boolean };
const probes = (readFixture("receivers.json") as { probes: Probe[] }).probes;
const PROBED: Record<string, unknown> = {
  "card-quiz-question-id-undefined": { CardQuiz: { stable_module_id: ID, rounds: [{ card_index: 4, failed_tries: 0 }] } },
  "card-quiz-question-id-null": { CardQuiz: { stable_module_id: ID, rounds: [{ card_index: 4, failed_tries: 0 }] } },
  "matching-question-id-null": { Matching: { stable_module_id: ID, rounds: [new Map([[2, { failed_tries: 1 }]])] } },
  "tracing-best-score-missing": { Tracing: { stable_module_id: ID, items: [{ item_id: ID, best_score: undefined, tries: 0 }] } },
  "tracing-best-score-null": { Tracing: { stable_module_id: ID, items: [{ item_id: ID, best_score: undefined, tries: 0 }] } },
  "word-puzzles-best-words-missing": {
    WordPuzzles: { stable_module_id: ID, best_score: undefined, words_total: 6, best_words_found: 0, hints_used_on_best: 0, best_words: [] },
  },
};
for (const [name, session] of Object.entries(PROBED)) {
  test(`play session read: ${name}`, () => {
    const probe = probes.find((p) => p.receiver === "jig-player" && p.name === name);
    assert.ok(probe?.accepted, `no accepted probe ${name}`);
    const decoded = envelope("IframeAction", moduleToJigPlayerMessage).decode(fromWireJson(probe.input), iframeReceivers["jig-player"].version);
    assert.deepStrictEqual(decoded, { data: { AddCodeSessionInfo: session } });
  });
}

type DealFixture = {
  writes: { url: string; question_ids: string[]; seed: string; result: string }[];
  reads: { url: string; result: { question_ids: string[]; seed: string; seedU32: number } | null }[];
};
const deals = readFixture("assess-review-url.json") as DealFixture;
const ORIGIN = "http://localhost:4211";

for (const row of deals.writes) {
  test(`ar_deal / ar_seed: ${row.question_ids.length} ids, seed ${row.seed} -> the JIG player's URL`, () => {
    const url = new URL(ORIGIN + row.url);
    const params = assessReviewDealToParams({ question_ids: row.question_ids.map((id) => id.toUpperCase()), seed: BigInt(row.seed) });
    for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
    assert.equal(url.href, ORIGIN + row.result);
  });
}

for (const row of deals.reads) {
  test(`AssessReviewDeal::from_url on ${new URL(ORIGIN + row.url).search || "no parameters"}`, () => {
    const { searchParams } = new URL(ORIGIN + row.url);
    const deal = assessReviewDealFromParams(searchParams.get(ASSESS_REVIEW_DEAL_PARAM), searchParams.get(ASSESS_REVIEW_SEED_PARAM));
    const got = deal === undefined ? null : { question_ids: deal.question_ids, seed: deal.seed.toString(), seedU32: assessReviewSeedU32(deal) };
    assert.deepStrictEqual(got, row.result);
  });
}

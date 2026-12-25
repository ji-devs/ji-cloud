// Frame messages between the asset player, the asset editor, the player popup and module iframes.
//
// Owns: the envelope ({ data }) and every variant of the message enums of frontend/apps/crates/utils/src/iframe.rs,
// the key event they carry (utils/src/keyboard.rs), the editor-preview raw module data, and the {kind:"scrollHeight"}
// message the home and help-centre iframes receive. Each shape has a Schema whose encode writes the old sender's
// bytes and whose decode accepts what the old receiver accepted (see serde-wasm-bindgen.ts).
// External contract: every postMessage between these windows (listed in documentation/docs/frontend/contract.md);
// consumers are lib/iframe and the module shells, and the external pages embedded by home and help centre, which
// post the scrollHeight message.
// Also here: the ar_deal / ar_seed parameters of a module iframe's URL (fixtures/assess-review-url.json).
// Cases: none of its own (the consuming slices add them); iframe.test.ts and serde-wasm-bindgen.test.ts check the goldens.
import type {
  JigPlaySessionModule,
  LiteModule,
  ModuleAssistType,
  ModuleConfig,
  ModuleId,
  ModuleKind,
  PlayerNavigationHandler,
  QuestionId,
  Seconds,
  StableModuleId,
} from "../generated/types";
import {
  bool,
  content,
  defaultField,
  externalEnum,
  field,
  optionField,
  skippedOptionField,
  option,
  string,
  struct,
  tuple,
  u16,
  u8,
  u32,
  unit,
  usize,
  usizeMap,
  uuid,
  vec,
  parseUuid,
  SwbDecodeError,
  type Schema,
} from "./serde-wasm-bindgen.ts";
import { rethrowIfCrash } from "../crash.ts";
import type { WasmForm, WasmModuleAssist } from "./wasm-form.ts";

/** Runtime messages (utils/src/iframe.rs:200-204). */
export type IframeAction<T> = { data: T };

/** Bootstrapping messages and initial data (utils/src/iframe.rs:153-157). Same bytes as IframeAction. */
export type IframeInit<T> = { data: T };

/**
 * `struct EmptyMessage {}` (utils/src/iframe.rs:173-176): written as {}.
 * Legacy behavior: frontend/apps/crates/utils/src/iframe.rs:173-176 (PB-Q-base-09): it reads from any object, so
 * IframeInit<EmptyMessage> matches every message whose data is an object.
 */
export type EmptyMessage = { readonly [key: string]: never };

/** The envelope shared by IframeAction and IframeInit. */
export function envelope<T>(name: string, data: Schema<T>): Schema<IframeAction<T>> {
  return struct<IframeAction<T>>(name, { data: field(data) });
}

export const emptyMessage: Schema<EmptyMessage> = struct<EmptyMessage>("EmptyMessage", {});

/** Key (utils/src/keyboard.rs:12-20); `#[non_exhaustive]` does not change the wire. */
export type Key = "ArrowLeft" | "ArrowUp" | "ArrowRight" | "ArrowDown" | "Delete" | "Backspace" | { Other: string };

/** KeyEvent (utils/src/keyboard.rs:22-29). */
export type KeyEvent = { is_osx: boolean; shift: boolean; alt: boolean; ctrl_cmd: boolean; key: Key };

/** VideoPlaybackId (utils/src/iframe.rs:295-296): Rust's f64 Display of Math.random() (iframe.rs:307). */
export type VideoPlaybackId = string;

/** JigToModulePlayerMessage (utils/src/iframe.rs:234-247). */
export type JigToModulePlayerMessage = "TimerDone" | "Play" | "Pause" | "Previous" | "Next" | { ModuleAssistDone: ModuleAssistType };

/** ModuleToJigPlayerMessage (utils/src/iframe.rs:249-271). */
export type ModuleToJigPlayerMessage =
  | { VideoPlaybackChanged: { session: string; video: VideoPlaybackId; playing: boolean } }
  | { AddPoints: number }
  | { Start: [WasmForm<ModuleConfig>, StableModuleId] }
  | "Previous"
  | { AddCodeSessionInfo: WasmForm<JigPlaySessionModule> }
  | "Next"
  | { ResetTimer: Seconds }
  | "PauseTimer"
  | "UnpauseTimer"
  | { JumpToIndex: number }
  | { JumpToId: ModuleId }
  | { KeyEvent: KeyEvent }
  | { ModuleAssist: [WasmModuleAssist, ModuleAssistType] | undefined };

/** ModuleToJigEditorMessage (utils/src/iframe.rs:273-279). */
export type ModuleToJigEditorMessage = { AppendModule: WasmForm<LiteModule> } | "Next" | { Complete: [ModuleId, boolean] };

/** ModuleToAssetEditorMessage (utils/src/iframe.rs:281-286). */
export type ModuleToAssetEditorMessage = "Publish" | "OpenQuestionBank";

/** AssetPlayerToPlayerPopup (utils/src/iframe.rs:288-293). Sent as IframeAction and read as IframeInit. */
export type AssetPlayerToPlayerPopup = "Close" | { CloseButtonShown: boolean };

/** What the home and help-centre iframes read (entry/home/src/home/dom/iframe.rs:14-18, help_center/dom.rs:12-16). */
export type ScrollHeightMessage = { kind: string; height: number };

const moduleAssistType = externalEnum("ModuleAssistType", { Instructions: unit(), Feedback: unit(), InActivity: unit() });
/** ModuleKind (shared/rust/src/domain/module.rs), by variant name. */
export const moduleKind = externalEnum("ModuleKind", {
  Cover: unit(),
  Flashcards: unit(),
  Matching: unit(),
  Memory: unit(),
  Poster: unit(),
  TappingBoard: unit(),
  Tracing: unit(),
  Video: unit(),
  CardQuiz: unit(),
  DragDrop: unit(),
  Legacy: unit(),
  ResourceCover: unit(),
  FindAnswer: unit(),
  WordPuzzles: unit(),
  Embed: unit(),
}) satisfies Schema<ModuleKind>;
const mediaLibrary = externalEnum("MediaLibrary", { Global: unit(), User: unit(), Web: unit() });
const navigationHandler: Schema<PlayerNavigationHandler> = externalEnum("PlayerNavigationHandler", { Player: unit(), Module: unit() });

const moduleConfig: Schema<WasmForm<ModuleConfig>> = struct<WasmForm<ModuleConfig>>("ModuleConfig", {
  navigation_handler: field(navigationHandler),
  timer: optionField(u32),
});

/** ModuleAssist in its wasm form (shared/rust/src/domain/module/body.rs:494-509). */
export const moduleAssist: Schema<WasmModuleAssist> = struct<WasmModuleAssist>("ModuleAssist", {
  text: optionField(string),
  audio: optionField(struct("Audio", { id: field(uuid), lib: field(mediaLibrary) })),
  // #[serde(default)] (shared/rust/src/domain/module/body.rs:506)
  always_show: defaultField(bool, () => false),
});

// question_id (Assess & Review JIGs) is skipped when None (shared/rust/src/domain/jig/codes.rs:313, 366).
const matchingCard = struct<{ failed_tries: number; question_id?: QuestionId }>("JigPlaySessionMatchingCard", {
  failed_tries: field(u16),
  question_id: skippedOptionField(uuid),
});
const cardQuizRound = struct<{ card_index: number; failed_tries: number; question_id?: QuestionId }>("JigPlaySessionCardQuizRound", {
  card_index: field(usize),
  failed_tries: field(u16),
  question_id: skippedOptionField(uuid),
});
const failedTries = struct<{ failed_tries: number }>("JigPlaySessionItem", { failed_tries: field(u16) });

const jigPlaySessionModule: Schema<WasmForm<JigPlaySessionModule>> = externalEnum("JigPlaySessionModule", {
  Matching: content(struct("JigPlaySessionMatching", { stable_module_id: field(uuid), rounds: field(vec(usizeMap(matchingCard))) })),
  CardQuiz: content(
    struct("JigPlaySessionCardQuiz", {
      stable_module_id: field(uuid),
      rounds: field(vec(cardQuizRound)),
    }),
  ),
  DragDrop: content(struct("JigPlaySessionDragDrop", { stable_module_id: field(uuid), items: field(usizeMap(failedTries)) })),
  FindAnswer: content(struct("JigPlaySessionFindAnswer", { stable_module_id: field(uuid), items: field(vec(failedTries)) })),
  Tracing: content(
    struct("JigPlaySessionTracing", {
      stable_module_id: field(uuid),
      items: field(vec(struct("JigPlaySessionTracingItem", { item_id: field(uuid), best_score: optionField(u8), tries: field(u16) }))),
    }),
  ),
  WordPuzzles: content(
    struct("JigPlaySessionWordPuzzles", {
      stable_module_id: field(uuid),
      best_score: optionField(u8),
      words_total: field(u8),
      best_words_found: field(u8),
      hints_used_on_best: field(u8),
      // #[serde(default)] (shared/rust/src/domain/jig/codes.rs:529)
      best_words: defaultField(vec(struct("JigPlaySessionWordResult", { word_id: field(uuid), found: field(bool), hinted: field(bool) })), () => []),
    }),
  ),
});

const key: Schema<Key> = externalEnum("Key", {
  ArrowLeft: unit(),
  ArrowUp: unit(),
  ArrowRight: unit(),
  ArrowDown: unit(),
  Delete: unit(),
  Backspace: unit(),
  Other: content(string),
});

export const keyEvent: Schema<KeyEvent> = struct<KeyEvent>("KeyEvent", {
  is_osx: field(bool),
  shift: field(bool),
  alt: field(bool),
  ctrl_cmd: field(bool),
  key: field(key),
});

export const jigToModulePlayerMessage: Schema<JigToModulePlayerMessage> = externalEnum("JigToModulePlayerMessage", {
  TimerDone: unit(),
  Play: unit(),
  Pause: unit(),
  Previous: unit(),
  Next: unit(),
  ModuleAssistDone: content(moduleAssistType),
});

export const moduleToJigPlayerMessage: Schema<ModuleToJigPlayerMessage> = externalEnum("ModuleToJigPlayerMessage", {
  VideoPlaybackChanged: content(struct("VideoPlaybackChanged", { session: field(string), video: field(string), playing: field(bool) })),
  AddPoints: content(u32),
  Start: content(tuple([moduleConfig, uuid])),
  Previous: unit(),
  AddCodeSessionInfo: content(jigPlaySessionModule),
  Next: unit(),
  ResetTimer: content(u32),
  PauseTimer: unit(),
  UnpauseTimer: unit(),
  JumpToIndex: content(usize),
  JumpToId: content(uuid),
  KeyEvent: content(keyEvent),
  ModuleAssist: content(option(tuple([moduleAssist, moduleAssistType]))),
});

export const moduleToJigEditorMessage: Schema<ModuleToJigEditorMessage> = externalEnum("ModuleToJigEditorMessage", {
  AppendModule: content(
    struct<WasmForm<LiteModule>>("LiteModule", {
      id: field(uuid),
      stable_id: field(uuid),
      kind: field(moduleKind),
      // #[serde(default)] (shared/rust/src/domain/module.rs:227)
      is_complete: defaultField(bool, () => false),
    }),
  ),
  Next: unit(),
  Complete: content(tuple([uuid, bool])),
});

export const moduleToAssetEditorMessage: Schema<ModuleToAssetEditorMessage> = externalEnum("ModuleToAssetEditorMessage", { Publish: unit(), OpenQuestionBank: unit() });

export const assetPlayerToPlayerPopup: Schema<AssetPlayerToPlayerPopup> = externalEnum("AssetPlayerToPlayerPopup", {
  Close: unit(),
  CloseButtonShown: content(bool),
});

export const scrollHeightMessage: Schema<ScrollHeightMessage> = struct<ScrollHeightMessage>("IframeMessageData", {
  kind: field(string),
  height: field(usize),
});

/**
 * Every iframe receiver of the old build (decoded shape, serde-wasm-bindgen version, location), keyed as in
 * fixtures/receivers.json. The editor-preview raw-data receiver (components/src/module/_common/play/entry/dom.rs:114)
 * is recorded in receivers.json but has no schema here: it needs a runtime schema of every ModuleData.
 */
export const iframeReceivers = {
  "jig-player": {
    schema: envelope("IframeAction", moduleToJigPlayerMessage),
    version: "0.6.5",
    source: "frontend/apps/crates/entry/asset/play/src/jig/dom.rs:151",
  },
  "module-player-action": {
    schema: envelope("IframeAction", jigToModulePlayerMessage),
    version: "0.3.1",
    source: "frontend/apps/crates/components/src/module/_common/play/entry/dom.rs:160",
  },
  "editor-preview-ready": {
    schema: envelope("IframeInit", emptyMessage),
    version: "0.3.1",
    source: "frontend/apps/crates/components/src/module/_common/edit/entry/base/dom/preview.rs:239",
  },
  "asset-editor": {
    schema: envelope("IframeAction", moduleToAssetEditorMessage),
    version: "0.3.1",
    source: "frontend/apps/crates/entry/asset/edit/src/edit/dom.rs:139",
  },
  "jig-editor-sidebar": {
    schema: envelope("IframeAction", moduleToJigEditorMessage),
    version: "0.3.1",
    source: "frontend/apps/crates/entry/asset/edit/src/edit/sidebar/dom.rs:38",
  },
  "player-popup": {
    schema: envelope("IframeInit", assetPlayerToPlayerPopup),
    version: "0.3.1",
    source: "frontend/apps/crates/components/src/player_popup/dom.rs:54",
  },
  // Legacy behavior: frontend/apps/crates/entry/home/src/home/dom/iframe.rs:47-53 (PB-Q-home-24): any kind from any
  // origin decodes; both pages then act only when kind is "scrollHeight" (help_center/dom.rs:40-42 too).
  "home-iframe": {
    schema: scrollHeightMessage,
    version: "0.3.1",
    source: "frontend/apps/crates/entry/home/src/home/dom/iframe.rs:48; frontend/apps/crates/entry/home/src/help_center/dom.rs:40",
  },
} as const;

/** The dealt question ids in a module iframe's URL, comma-separated (ASSESS_REVIEW_DEAL_PARAM, utils/src/iframe.rs:19). */
export const ASSESS_REVIEW_DEAL_PARAM = "ar_deal";
/** The seed of the deal in a module iframe's URL (ASSESS_REVIEW_SEED_PARAM, utils/src/iframe.rs:22). */
export const ASSESS_REVIEW_SEED_PARAM = "ar_seed";

/** AssessReviewDeal (utils/src/iframe.rs:26-31). The seed is a Rust u64, hence a bigint. */
export type AssessReviewDeal = { question_ids: QuestionId[]; seed: bigint };

/** The two parameters the JIG player sets on the module iframe's URL (asset/play jig/dom.rs:264-267, jig/assess_review.rs:109-120). */
export function assessReviewDealToParams(deal: AssessReviewDeal): { [ASSESS_REVIEW_DEAL_PARAM]: string; [ASSESS_REVIEW_SEED_PARAM]: string } {
  return { [ASSESS_REVIEW_DEAL_PARAM]: deal.question_ids.map(parseUuid).join(","), [ASSESS_REVIEW_SEED_PARAM]: deal.seed.toString() };
}

/**
 * AssessReviewDeal::from_url (utils/src/iframe.rs:35-49) on the values of the two parameters (null when absent): ids
 * that do not parse are dropped, no id left is no deal, and a seed that is absent or not a u64 is 1.
 */
export function assessReviewDealFromParams(deal: string | null, seed: string | null): AssessReviewDeal | undefined {
  if (deal === null) return undefined;
  const question_ids = deal.split(",").flatMap((part) => {
    try {
      return [parseUuid(part.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, ""))];
    } catch (e) {
      rethrowIfCrash(e);
      if (e instanceof SwbDecodeError) return [];
      throw e;
    }
  });
  if (question_ids.length === 0) return undefined;
  const parsed = seed !== null && /^\+?[0-9]+$/.test(seed) ? BigInt(seed.replace("+", "")) : undefined;
  return { question_ids, seed: parsed !== undefined && parsed < 2n ** 64n ? parsed : 1n };
}

/** AssessReviewDeal::seed_u32 (utils/src/iframe.rs:52-54): the low 32 bits. */
export function assessReviewSeedU32(deal: AssessReviewDeal): number {
  return Number(BigInt.asUintN(32, deal.seed));
}

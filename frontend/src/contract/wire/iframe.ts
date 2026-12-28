// Frame messages between the asset player, the asset editor, the player popup and module iframes.
//
// Owns: the envelope ({ data }) and every variant of the message enums of frontend/apps/crates/utils/src/iframe.rs,
// the key event they carry (utils/src/keyboard.rs), the editor-preview raw module data, and the {kind:"scrollHeight"}
// message the home and help-centre iframes receive. Each shape has a Schema whose encode writes the old sender's
// bytes and whose decode accepts what the old receiver accepted (see serde-wasm-bindgen.ts).
// External contract: every postMessage between these windows (its comments are the published reference,
// documentation/typescript; the overview is documentation/docs/frontend/messages.md);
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
  StickerLink,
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

// utils/src/iframe.rs:200-204
/**
 * The object around a message: `{ data: message }`. Every message between our windows is sent in it, except
 * {@link ScrollHeightMessage} and a Custom Activity's `jiMessage` (`contract/wire/ji-message`).
 *
 * @example
 * ```ts
 * { data: "Next" }                   // a message without a value
 * { data: { AddPoints: 2 } }         // a message with a value
 * { data: { Complete: [id, true] } } // a message with several values
 * ```
 * @typeParam T The message, such as {@link ModuleToJigPlayerMessage}.
 */
export type IframeAction<T> = {
  /** The message itself. */
  data: T;
};

// utils/src/iframe.rs:153-157
/**
 * The same object as {@link IframeAction}, for what a window sends while it starts: that it's ready
 * ({@link EmptyMessage}), or the content of a module for the preview in its editor.
 *
 * @typeParam T What is sent.
 */
export type IframeInit<T> = {
  /** What is sent. */
  data: T;
};

// `struct EmptyMessage {}` (utils/src/iframe.rs:173-176)
/**
 * "I'm ready", sent by a module player as `{ data: {} }` once it listens.
 *
 * - The preview in a module editor (a player with `?iframe_data=true` in its address) waits for it, then answers
 *   once with `{ data: <the module's content> }`, so that the preview shows what isn't saved yet.
 * - The JIG player ignores it.
 *
 * It reads from any object, so an `IframeInit<EmptyMessage>` matches every message whose data is an object.
 */
export type EmptyMessage = { readonly [key: string]: never };

/**
 * Puts the `{ data }` object around a message's schema.
 *
 * @param name The type's name, for error messages.
 * @param data The schema of the message inside.
 */
export function envelope<T>(name: string, data: Schema<T>): Schema<IframeAction<T>> {
  return struct<IframeAction<T>>(name, { data: field(data) });
}

/** Reads and writes {@link EmptyMessage}. */
export const emptyMessage: Schema<EmptyMessage> = struct<EmptyMessage>("EmptyMessage", {});

// utils/src/keyboard.rs:12-20; `#[non_exhaustive]` does not change the wire.
/** A key of the keyboard. Any key without a name of its own is `{ Other: key }`, with the browser's name for it. */
export type Key = "ArrowLeft" | "ArrowUp" | "ArrowRight" | "ArrowDown" | "Delete" | "Backspace" | { Other: string };

// utils/src/keyboard.rs:22-29
/** A key that was pressed, and what was held down with it. */
export type KeyEvent = {
  /** Whether the browser says it runs on macOS. An iPad says so too. */
  is_osx: boolean;
  /** Whether Shift was down. */
  shift: boolean;
  /** Whether Alt (Option) was down. */
  alt: boolean;
  /** Whether Ctrl or Command was down. */
  ctrl_cmd: boolean;
  /** The key itself. */
  key: Key;
};

// utils/src/iframe.rs:295-296: Rust's f64 Display of Math.random() (iframe.rs:307)
/** Tells one video of a module from the others. Random, and made anew each time the module loads. */
export type VideoPlaybackId = string;

// utils/src/iframe.rs:234-247
/**
 * What the JIG player tells the module it shows.
 *
 * - **From:** the JIG player (`pages/asset/play/jig/actions.ts`), with `postToModulePlayer`.
 * - **To:** the module player in its iframe, which reads it as the receiver `module-player-action`.
 */
export type JigToModulePlayerMessage =
  /** The time is up. The JIG player shows and counts the timer that {@link ModuleToJigPlayerMessage} `Start` asked for. */
  | "TimerDone"
  /** The JIG goes on after `Pause`. */
  | "Play"
  /** The pause button was pressed. Also sent right after `Start`, when the JIG was paused while the module loaded. */
  | "Pause"
  /** The back button was pressed. Sent only when the module takes the steps itself (`navigation_handler: "Module"`). */
  | "Previous"
  /** The next button was pressed. Sent only when the module takes the steps itself (`navigation_handler: "Module"`). */
  | "Next"
  /** The instructions or the feedback of this type were closed, or their sound ended. After `"Instructions"` the activity begins. */
  | { ModuleAssistDone: ModuleAssistType }
  /**
   * The answer to `SetKey` or `GetKey`, with the `request` that it had. `value` is the kept value as JSON, and
   * `undefined` when there is none. `error` says why a value wasn't kept.
   */
  | { KeyAnswer: { request: string; value: string | undefined; error: string | undefined } };

// utils/src/iframe.rs:249-271
/**
 * What a module tells the JIG player around it.
 *
 * - **From:** a module player, with `postToJigPlayer`.
 * - **To:** the JIG player, its parent window, which reads it as the receiver `jig-player` and acts on it in
 *   `onModuleMessage` (`pages/asset/play/jig/actions.ts`).
 *
 * A module opened on its own has no JIG player, and then nothing comes of these messages.
 */
export type ModuleToJigPlayerMessage =
  /**
   * A video started or stopped, so that the background music stops or goes on. Send it with `VideoPlaybackReporter`.
   * `session` is the `video_playback_session` of the module's address: a message with another one is late, from a module that is gone.
   */
  | { VideoPlaybackChanged: { session: string; video: VideoPlaybackId; playing: boolean } }
  /** Adds this many points to the score. */
  | { AddPoints: number }
  /**
   * The module has begun. The value is a pair: its settings, and its stable id.
   *
   * - `navigation_handler`: `"Player"`, or `"Module"` when the back and next buttons should first go through steps
   *   of the module's own, such as the questions of Find the Answer.
   * - `timer`: the seconds it may take, or `undefined` for no timer.
   *
   * The first one also starts the background music and counts the play.
   */
  | { Start: [WasmForm<ModuleConfig>, StableModuleId] }
  /** Goes to the module before this one. */
  | "Previous"
  /** How the student did, for the teacher's report of a JIG that is played with a code. Each kind of game has a report of its own. */
  | { AddCodeSessionInfo: WasmForm<JigPlaySessionModule> }
  /** Goes to the next module, or to the end of the JIG after the last one. */
  | "Next"
  /** Starts the timer again, with this many seconds. */
  | { ResetTimer: Seconds }
  /** Stops the timer for a while. */
  | "PauseTimer"
  /** Lets the timer go on after `"PauseTimer"`. */
  | "UnpauseTimer"
  /** Goes to the module at this place in the JIG, counted from 0. A place that the JIG doesn't have is ignored. Sent by Legacy modules. */
  | { JumpToIndex: number }
  /** Goes to the module with this id. An id that the JIG doesn't have is ignored. The JIG player understands it, but no module sends it. */
  | { JumpToId: ModuleId }
  /**
   * The student clicked a link of a menu. `to` is where it goes: a module, by its stable id, or the end of the JIG. A
   * module that the JIG doesn't have is ignored. With `returns`, the module that opens leads back here when it's over.
   */
  | { FollowLink: { to: StickerLink; returns: boolean } }
  /** An arrow key was pressed that the module had no use for, so that it moves the JIG player. */
  | { KeyEvent: KeyEvent }
  /**
   * Shows instructions or feedback, as a text, a sound or both. `undefined` takes them away. The JIG player answers
   * with `ModuleAssistDone` when they are over.
   */
  | { ModuleAssist: [WasmModuleAssist, ModuleAssistType] | undefined }
  /** The most points that the open module can give, for a module whose saved content doesn't tell. Custom Activities, the wheels, the Dig Site and Say It send it. */
  | { SetMaxPoints: number }
  /** Who takes the steps of the back and next buttons from now on, for a module that couldn't say it in `Start`. Only Custom Activities send it. */
  | { SetNavigationHandler: PlayerNavigationHandler }
  /** Keeps `value`, as JSON, for the modules of this play. `undefined` removes it. The JIG player answers with `KeyAnswer`. Only Custom Activities send it. */
  | { SetKey: { request: string; key: string; value: string | undefined } }
  /** Asks for what was kept with `SetKey`. The JIG player answers with `KeyAnswer`. Only Custom Activities send it. */
  | { GetKey: { request: string; key: string } };

// utils/src/iframe.rs:273-279
/**
 * What a module editor tells the JIG editor's sidebar.
 *
 * - **From:** a module editor, with `postToJigEditor`.
 * - **To:** the top window, which reads it as the receiver `jig-editor-sidebar` (`pages/asset/edit/edit/sidebar`).
 */
export type ModuleToJigEditorMessage =
  /** A module was made from this one, such as a game from the same cards. It's saved already; the sidebar adds it to the list. */
  | { AppendModule: WasmForm<LiteModule> }
  /** The teacher is done with this module: goes back to the overview of the JIG. */
  | "Next"
  /** Whether the module with this id has everything it needs. The sidebar marks the ones that don't. */
  | { Complete: [ModuleId, boolean] };

// utils/src/iframe.rs:281-286
/**
 * What a module editor tells the editor around it, of a JIG or any other asset.
 *
 * - **From:** a module editor, with `postToAssetEditor`.
 * - **To:** the top window, which reads it as the receiver `asset-editor` (`pages/asset/edit/edit`).
 */
export type ModuleToAssetEditorMessage =
  /** Opens the publish page. */
  | "Publish"
  /** Opens the question bank. Ignored unless the asset is an Assess & Review JIG. */
  | "OpenQuestionBank";

// utils/src/iframe.rs:288-293
/**
 * What a player tells the popup it is shown in.
 *
 * - **From:** the player of a JIG, playlist or course, with `postToPlayerPopup`.
 * - **To:** the popup, its parent window, which reads it as the receiver `player-popup` (`ui/player-popup`).
 */
export type AssetPlayerToPlayerPopup =
  /** Closes the popup. */
  | "Close"
  /** Shows (`true`) or hides (`false`) the popup's own close button. */
  | { CloseButtonShown: boolean };

// entry/home/src/home/dom/iframe.rs:14-18, help_center/dom.rs:12-16
/**
 * How tall a page of the marketing site is, so that its iframe on the home page or in the help center can be as tall.
 * It's sent as it is, without the `{ data }` of the other messages.
 */
export type ScrollHeightMessage = {
  /** `"scrollHeight"`. A message of any other kind is ignored. */
  kind: string;
  /** The height of the page, in pixels. */
  height: number;
};

const moduleAssistType = externalEnum("ModuleAssistType", { Instructions: unit(), Feedback: unit(), InActivity: unit() });
// shared/rust/src/domain/module.rs, by variant name
/** Reads and writes a `ModuleKind`. */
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
  HtmlPackage: unit(),
  AlefBetWheel: unit(),
  ShoreshWheel: unit(),
  DigSite: unit(),
  SayIt: unit(),
}) satisfies Schema<ModuleKind>;
const mediaLibrary = externalEnum("MediaLibrary", { Global: unit(), User: unit(), Web: unit() });
/** Reads and writes a `PlayerNavigationHandler`. */
export const navigationHandler: Schema<PlayerNavigationHandler> = externalEnum("PlayerNavigationHandler", { Player: unit(), Module: unit() });

const moduleConfig: Schema<WasmForm<ModuleConfig>> = struct<WasmForm<ModuleConfig>>("ModuleConfig", {
  navigation_handler: field(navigationHandler),
  timer: optionField(u32),
});

// shared/rust/src/domain/module/body.rs:494-509
/** Reads and writes the instructions or feedback of a `ModuleAssist` message. */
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
  Wheel: content(
    struct("JigPlaySessionWheel", {
      stable_module_id: field(uuid),
      items: field(vec(struct("JigPlaySessionWheelItem", { label: field(string), points: field(u16), max_points: field(u16), mistakes: field(u16) }))),
    }),
  ),
  DigSite: content(
    struct("JigPlaySessionDigSite", {
      stable_module_id: field(uuid),
      finds: field(
        vec(struct("JigPlaySessionDigSiteFind", { artifact_id: field(uuid), name: field(string), uncovered: field(bool), collected: field(bool), heard_to_end: optionField(bool) })),
      ),
      empty_squares: field(u16),
    }),
  ),
  SayIt: content(
    struct("JigPlaySessionSayIt", {
      stable_module_id: field(uuid),
      counts_in_score: field(bool),
      items: field(vec(struct("JigPlaySessionSayItItem", { item_id: field(uuid), text: field(string), best_score: optionField(u8), tries: field(u8), skipped: field(bool) }))),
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

/** Reads and writes {@link KeyEvent}. */
export const keyEvent: Schema<KeyEvent> = struct<KeyEvent>("KeyEvent", {
  is_osx: field(bool),
  shift: field(bool),
  alt: field(bool),
  ctrl_cmd: field(bool),
  key: field(key),
});

/** Reads and writes {@link JigToModulePlayerMessage}. */
export const jigToModulePlayerMessage: Schema<JigToModulePlayerMessage> = externalEnum("JigToModulePlayerMessage", {
  TimerDone: unit(),
  Play: unit(),
  Pause: unit(),
  Previous: unit(),
  Next: unit(),
  ModuleAssistDone: content(moduleAssistType),
  KeyAnswer: content(struct("KeyAnswer", { request: field(string), value: optionField(string), error: optionField(string) })),
});

/** Reads and writes {@link ModuleToJigPlayerMessage}. */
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
  FollowLink: content(struct("FollowLink", { to: field(externalEnum("StickerLink", { Module: content(uuid), Finish: unit() })), returns: field(bool) })),
  KeyEvent: content(keyEvent),
  ModuleAssist: content(option(tuple([moduleAssist, moduleAssistType]))),
  SetMaxPoints: content(u32),
  SetNavigationHandler: content(navigationHandler),
  SetKey: content(struct("SetKey", { request: field(string), key: field(string), value: optionField(string) })),
  GetKey: content(struct("GetKey", { request: field(string), key: field(string) })),
});

/** Reads and writes {@link ModuleToJigEditorMessage}. */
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

/** Reads and writes {@link ModuleToAssetEditorMessage}. */
export const moduleToAssetEditorMessage: Schema<ModuleToAssetEditorMessage> = externalEnum("ModuleToAssetEditorMessage", { Publish: unit(), OpenQuestionBank: unit() });

/** Reads and writes {@link AssetPlayerToPlayerPopup}. */
export const assetPlayerToPlayerPopup: Schema<AssetPlayerToPlayerPopup> = externalEnum("AssetPlayerToPlayerPopup", {
  Close: unit(),
  CloseButtonShown: content(bool),
});

/** Reads and writes {@link ScrollHeightMessage}. */
export const scrollHeightMessage: Schema<ScrollHeightMessage> = struct<ScrollHeightMessage>("IframeMessageData", {
  kind: field(string),
  height: field(usize),
});

// `version` and `source` are those of the old build's receiver, and the keys are those of fixtures/receivers.json.
/**
 * Every place that listens for these messages, by name, with the schema it reads them with. Use it through
 * `useIframeListener` or `readIframeMessage`.
 *
 * | Name | Window that listens | Message |
 * |---|---|---|
 * | `jig-player` | the JIG player | {@link ModuleToJigPlayerMessage} |
 * | `module-player-action` | a module player | {@link JigToModulePlayerMessage} |
 * | `editor-preview-ready` | a module editor, for its preview | {@link EmptyMessage} |
 * | `asset-editor` | the editor of any asset | {@link ModuleToAssetEditorMessage} |
 * | `jig-editor-sidebar` | the sidebar of the JIG editor | {@link ModuleToJigEditorMessage} |
 * | `player-popup` | the popup around a player | {@link AssetPlayerToPlayerPopup} |
 * | `home-iframe` | the home page and the help center | {@link ScrollHeightMessage} |
 *
 * The editor-preview raw-data receiver (components/src/module/_common/play/entry/dom.rs:114)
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
  // frontend/apps/crates/entry/home/src/home/dom/iframe.rs:47-53: any kind decodes; both pages then act only when kind is "scrollHeight" (help_center/dom.rs:40-42 too).
  "home-iframe": {
    schema: scrollHeightMessage,
    version: "0.3.1",
    source: "frontend/apps/crates/entry/home/src/home/dom/iframe.rs:48; frontend/apps/crates/entry/home/src/help_center/dom.rs:40",
  },
} as const;

// utils/src/iframe.rs:19
/** Parameter of a module player's address: the ids of the questions dealt to it, with commas between them. */
export const ASSESS_REVIEW_DEAL_PARAM = "ar_deal";
// utils/src/iframe.rs:22
/** Parameter of a module player's address: the seed of the deal, which gives the same order each time. */
export const ASSESS_REVIEW_SEED_PARAM = "ar_seed";

// utils/src/iframe.rs:26-31
/** The questions of an Assess & Review JIG that one module shows in this play. */
export type AssessReviewDeal = {
  /** The questions, in the order they were dealt. */
  question_ids: QuestionId[];
  /** Decides what is left to chance, so that a reload shows the same. A Rust u64, hence a bigint. */
  seed: bigint;
};

// asset/play jig/dom.rs:264-267, jig/assess_review.rs:109-120
/** The two parameters that the JIG player puts in the module player's address for a deal. */
export function assessReviewDealToParams(deal: AssessReviewDeal): { [ASSESS_REVIEW_DEAL_PARAM]: string; [ASSESS_REVIEW_SEED_PARAM]: string } {
  return { [ASSESS_REVIEW_DEAL_PARAM]: deal.question_ids.map(parseUuid).join(","), [ASSESS_REVIEW_SEED_PARAM]: deal.seed.toString() };
}

// AssessReviewDeal::from_url (utils/src/iframe.rs:35-49)
/**
 * Reads the deal back from the two parameters. Ids that aren't valid are left out, and a seed that is missing or not
 * a u64 is 1.
 *
 * @param deal The value of `ar_deal`, or null when it isn't there.
 * @param seed The value of `ar_seed`, or null when it isn't there.
 * @returns The deal, or `undefined` when no valid id is left.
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

// AssessReviewDeal::seed_u32 (utils/src/iframe.rs:52-54)
/** The seed for a 32-bit random number generator: its low 32 bits. */
export function assessReviewSeedU32(deal: AssessReviewDeal): number {
  return Number(BigInt.asUintN(32, deal.seed));
}

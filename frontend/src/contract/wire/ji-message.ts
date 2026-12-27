// The messages between a Custom Activity and the module player around it: the only messages that code which isn't ours
// sends and receives.
//
// Owns: the form of a `jiMessage` and the schema of each message an activity can send. What becomes of them is
// module/kinds/html-package/play/base/relay. Approved activities never change, so a name or a value here can only be
// added to, never renamed or removed.
// External contract: every approved Custom Activity. Told to people and AIs in documentation/docs/frontend/messages.md
// and module/kinds/html-package/edit/base/sidebar/rules-for-ai.ts; backend/html-packages/player.js answers the same names.
// Cases: module/kinds/html-package/play/base/relay.test.ts.
import type { PlayerNavigationHandler } from "../generated/types";
import { navigationHandler, type ModuleToJigPlayerMessage } from "./iframe.ts";
import { bool, content, externalEnum, field, option, string, struct, tryDecode, u32, unit, usize, type Schema } from "./serde-wasm-bindgen.ts";

/** The `type` of every message to and from a Custom Activity. */
export const JI_MESSAGE = "jiMessage";

/** Which popup a text is shown in: instructions can be opened again with a button, and feedback is gone once it's closed. */
export type JiAssistType = "Instructions" | "Feedback";

/**
 * What a Custom Activity can ask of the player, as `{ type: "jiMessage", id, message, data }`. A plain word here is a
 * message without `data`; in an object, the field is the `message` and its value the `data`.
 *
 * The names are those of {@link ModuleToJigPlayerMessage} where our own modules have the same message.
 */
export type JiMessage =
  /** The student has finished: goes to the next activity, or to the end of the JIG after the last one. */
  | "Next"
  /** Goes to the activity before this one. */
  | "Previous"
  /** Goes to the activity at this place in the JIG. The cover is 0. */
  | { JumpToIndex: number }
  /** The most points that the activity can give. Say it once, at the start: no points count without it. */
  | { SetMaxPoints: number }
  /** Adds this many points to the score. */
  | { AddPoints: number }
  /** Shows a timer and starts it, with this many seconds. `TimerDone` comes when they are over. */
  | { ResetTimer: number }
  /** Stops the timer for a while. */
  | "PauseTimer"
  /** Lets the timer go on. */
  | "UnpauseTimer"
  /** Who takes the student's steps with the back and next buttons: `"Player"` (as it starts), or `"Module"`, and then the activity gets `Next` and `Previous`, and has to send them itself when it has no step left. */
  | { SetNavigationHandler: PlayerNavigationHandler }
  /** Shows a text in a popup. `ModuleAssistDone` comes when the student has closed it. `null` takes it away. */
  | { ModuleAssist: { text: string; type: JiAssistType } | undefined }
  /** Whether the activity plays sound that the JIG's background music has to stop for. */
  | { VideoPlaybackChanged: { playing: boolean } }
  /** A key that the activity has no use for. The arrow keys then move the JIG, as they do in other activities. */
  | { KeyEvent: { key: string } }
  /** Keeps a value for the other activities of the JIG, until it is closed or played again. `null` removes it. */
  | { SetKey: { key: string; value: unknown } }
  /** Asks for a value that this activity or another one kept. The answer is `null` when there is none. */
  | { GetKey: { key: string } }
  /** It isn't ready to be seen yet, and will send `Ready`. Its picture waits for that, for this many seconds at most. Without `data`, as long as Jigzi waits for any. */
  | { Loading: number | undefined }
  /** It can be seen now. */
  | "Ready";

/** The answer to a {@link JiMessage}, with the `id` that it had. A message without an `id` gets no answer. */
export type JiAnswer =
  | { readonly type: typeof JI_MESSAGE; readonly id: string | number; readonly ok: true; readonly data?: unknown }
  | { readonly type: typeof JI_MESSAGE; readonly id: string | number; readonly ok: false; readonly error: string };

/** What the player tells an activity without being asked: `{ type: "jiMessage", message, data }`. */
export interface JiEvent {
  readonly type: typeof JI_MESSAGE;
  /** `Pause`, `Play`, `TimerDone`, `Next`, `Previous` or `ModuleAssistDone`. */
  readonly message: string;
  /** Only for `ModuleAssistDone`: the type of the popup that was closed. */
  readonly data?: string;
}

const anything: Schema<unknown> = { decode: (value) => value, encode: (value) => value };

const jiMessage: Schema<JiMessage> = externalEnum("jiMessage", {
  Next: unit(),
  Previous: unit(),
  JumpToIndex: content(usize),
  SetMaxPoints: content(u32),
  AddPoints: content(u32),
  ResetTimer: content(u32),
  PauseTimer: unit(),
  UnpauseTimer: unit(),
  SetNavigationHandler: content(navigationHandler),
  ModuleAssist: content(option(struct("data", { text: field(string), type: field(externalEnum("type", { Instructions: unit(), Feedback: unit() })) }))),
  VideoPlaybackChanged: content(struct("data", { playing: field(bool) })),
  KeyEvent: content(struct("data", { key: field(string) })),
  SetKey: content(struct("data", { key: field(string), value: field(anything) })),
  GetKey: content(struct("data", { key: field(string) })),
  Loading: content(option(u32)),
  Ready: unit(),
});

interface JiRequest {
  readonly id: string | number | undefined;
  /** The message, or what is wrong with it. */
  readonly message: ReturnType<typeof tryDecode<JiMessage>>;
}

/** Reads what the window of an activity sent. `undefined` for anything that isn't a `jiMessage`, such as a library's own. */
export function readJiMessage(value: unknown): JiRequest | undefined {
  if (typeof value !== "object" || value === null || Reflect.get(value, "type") !== JI_MESSAGE) return undefined;
  const id: unknown = Reflect.get(value, "id");
  const name: unknown = Reflect.get(value, "message");
  const data: unknown = Reflect.get(value, "data");
  // Only a name is a message: the whole variant in its place would work too, and then have to work forever.
  const isBare = data === undefined && name !== "Loading";
  const message = typeof name !== "string" ? undefined : isBare ? name : { [name]: data };
  return {
    id: typeof id === "string" || typeof id === "number" ? id : undefined,
    message: tryDecode(jiMessage, message, "0.6.5"),
  };
}

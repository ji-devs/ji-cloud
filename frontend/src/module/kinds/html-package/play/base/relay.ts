// What becomes of the messages of a package: they are checked, completed with what a package can't know, and passed on
// to the JIG player. The JIG player's own messages go the other way.
//
// Without a JIG player (the editor's preview) the same messages get the same answers, and nothing moves on.
// Consumers: ./state.ts, ./view.tsx. Cases: ./relay.test.ts.
// Told to creators in documentation/docs/frontend/messages.md.
import { JI_MESSAGE, readJiMessage, type JiAnswer, type JiEvent, type JiMessage, type JigToModulePlayerMessage, type ModuleToJigPlayerMessage, type PlayerNavigationHandler } from "../../../../../contract/index";
import { rethrowIfCrash } from "../../../../../lib/crash";
import { postToJigPlayer, VideoPlaybackReporter } from "../../../../../lib/iframe";
import { createJigMemory } from "../../../../../lib/jig-memory";
import { isMoveKey, keyEventFromDom } from "../../../../../lib/keyboard";
import type { Mutable } from "../../../../../lib/mutable";
import { random } from "../../../../../lib/random";
import { isTimeUp, setPlayPhase, type ModulePlayPhase } from "../../../../shell/play/entry/state";

/** Other activities give 2 for each question, so more would make the rest of the JIG count for nothing. */
const MAX_POINTS = 100;
const MAX_SECONDS = 60 * 60;
const MAX_ASSIST_CHARS = 1000;
/** A JIG player from before this message existed never answers. */
const ANSWER_MS = 3000;

const STR_NO_ANSWER = "The player didn't answer";
const STR_TIME_UP = "The time is up, so the student chooses what to do. Send SetNavigationHandler \"Module\" before that to go on yourself";

/** What a message comes to: what is wrong with it, or the data of the answer. */
type Outcome = { readonly error: string } | { readonly data?: unknown };
const DONE: Outcome = {};
const wrong = (error: string): Outcome => ({ error });
const withinOr = (value: number, min: number, max: number, run: () => Outcome): Outcome =>
  value >= min && value <= max ? run() : wrong(`Expected a number from ${min} to ${max}`);

export interface Relay {
  /** Who takes the steps of the back and next buttons. */
  readonly navigationHandler: () => PlayerNavigationHandler;
  /** Something that the package's window sent. */
  onPackageMessage(value: unknown): void;
  /** Something that the JIG player sent. */
  onPlayerMessage(message: JigToModulePlayerMessage): void;
  /** The package's page has loaded, so it can hear what came before. */
  onPackageLoad(): void;
}

/** Whether the package can be seen: the seconds that it asked to be waited for, or as long as may be. */
export type Readiness = "Ready" | { readonly loading: number | undefined };

export interface RelayOptions {
  readonly playPhase: Mutable<ModulePlayPhase>;
  readonly hasJigPlayer: boolean;
  /** What the package says about it, for whoever takes a picture. */
  readonly onReadiness: (readiness: Readiness) => void;
  /** Sends to the package's window. */
  readonly tell: (message: JiAnswer | JiEvent) => void;
}

export function createRelay({ playPhase, hasJigPlayer, onReadiness, tell }: RelayOptions): Relay {
  const post = (message: ModuleToJigPlayerMessage): Outcome => {
    if (hasJigPlayer) postToJigPlayer(message);
    return DONE;
  };
  const tellEvent = (message: string, data?: string): void => tell({ type: JI_MESSAGE, message, ...(data === undefined ? {} : { data }) });
  const video = new VideoPlaybackReporter();
  const ownMemory = createJigMemory();
  const waiting = new Map<string, (value: string | undefined, error: string | undefined) => void>();
  let handler: PlayerNavigationHandler = "Player";
  let isPaused = false;
  let points = 0;
  let maxPoints: number | undefined;

  const parsed = (value: string | undefined): Outcome => ({ data: value === undefined ? null : JSON.parse(value) });

  /** Asks the JIG player, and waits for its answer or gives up. */
  const ask = (message: (request: string) => ModuleToJigPlayerMessage, read: (value: string | undefined) => Outcome): Promise<Outcome> =>
    new Promise((resolve) => {
      const request = random.idString();
      const settle = (answer: Outcome): void => {
        clearTimeout(timer);
        waiting.delete(request);
        resolve(answer);
      };
      const timer = setTimeout(() => settle(wrong(STR_NO_ANSWER)), ANSWER_MS);
      waiting.set(request, (value, error) => settle(error === undefined ? read(value) : wrong(error)));
      post(message(request));
    });

  const setKey = (key: string, value: unknown): Outcome | Promise<Outcome> => {
    const json = value === undefined || value === null ? { ok: true as const, value: undefined } : toJson(value);
    if (!json.ok) return wrong("The value can't be written as JSON");
    if (hasJigPlayer) return ask((request) => ({ SetKey: { request, key, value: json.value } }), () => DONE);
    const error = ownMemory.set(key, json.value);
    return error === undefined ? DONE : wrong(error);
  };

  /** Once the time is up the JIG player's dialog is the only way on, so nothing may take it away or cover it. */
  const unlessTimeUp = (run: () => Outcome): Outcome => (isTimeUp(playPhase) ? wrong(STR_TIME_UP) : run());

  const act = (message: JiMessage): Outcome | Promise<Outcome> => {
    if (message === "Next") {
      return unlessTimeUp(() => {
        setPlayPhase(playPhase, { Ending: "Next" });
        return DONE;
      });
    }
    if (message === "Ready") {
      onReadiness(message);
      return DONE;
    }
    if (message === "Previous") return unlessTimeUp(() => post(message));
    if (typeof message === "string") return post(message);
    if ("JumpToIndex" in message) return unlessTimeUp(() => post(message));
    if ("Loading" in message) {
      const seconds = message.Loading;
      const wait = (): Outcome => {
        onReadiness({ loading: seconds });
        return DONE;
      };
      return seconds === undefined ? wait() : withinOr(seconds, 1, MAX_SECONDS, wait);
    }
    if ("SetMaxPoints" in message) {
      return withinOr(message.SetMaxPoints, Math.max(points, 1), MAX_POINTS, () => {
        maxPoints = message.SetMaxPoints;
        return post(message);
      });
    }
    if ("AddPoints" in message) {
      if (maxPoints === undefined) return wrong("Send SetMaxPoints first");
      if (points + message.AddPoints > maxPoints) return wrong(`That would be more than the ${maxPoints} points of SetMaxPoints`);
      points += message.AddPoints;
      return post(message);
    }
    if ("ResetTimer" in message) return unlessTimeUp(() => withinOr(message.ResetTimer, 1, MAX_SECONDS, () => post(message)));
    if ("SetNavigationHandler" in message) {
      return unlessTimeUp(() => {
        handler = message.SetNavigationHandler;
        return post(message);
      });
    }
    if ("ModuleAssist" in message) {
      const assist = message.ModuleAssist;
      if (assist === undefined) return post({ ModuleAssist: undefined });
      if (assist.text.trim() === "" || assist.text.length > MAX_ASSIST_CHARS) return wrong(`A text has 1 to ${MAX_ASSIST_CHARS} characters`);
      return unlessTimeUp(() => {
        // Nobody shows it, so it is over at once.
        if (!hasJigPlayer) queueMicrotask(() => tellEvent("ModuleAssistDone", assist.type));
        return post({ ModuleAssist: [{ text: assist.text, audio: undefined, always_show: true }, assist.type] });
      });
    }
    if ("VideoPlaybackChanged" in message) {
      if (hasJigPlayer) video.setPlaying(message.VideoPlaybackChanged.playing);
      return DONE;
    }
    if ("KeyEvent" in message) {
      const event = keyEventFromDom({ key: message.KeyEvent.key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false });
      return isMoveKey(event.key) ? post({ KeyEvent: event }) : DONE;
    }
    if ("SetKey" in message) return setKey(message.SetKey.key, message.SetKey.value);
    const { key } = message.GetKey;
    return hasJigPlayer ? ask((request) => ({ GetKey: { request, key } }), parsed) : parsed(ownMemory.get(key));
  };

  return {
    navigationHandler: () => handler,
    onPackageMessage: (value) => {
      const request = readJiMessage(value);
      if (request === undefined) return;
      const { id, message } = request;
      const answer = (outcome: Outcome): void => {
        if (id === undefined) return;
        if ("error" in outcome) tell({ type: JI_MESSAGE, id, ok: false, error: outcome.error });
        else tell({ type: JI_MESSAGE, id, ok: true, ...("data" in outcome ? { data: outcome.data } : {}) });
      };
      const outcome = message.ok ? act(message.value) : wrong(message.error);
      if (outcome instanceof Promise) void outcome.then(answer);
      else answer(outcome);
    },
    onPlayerMessage: (message) => {
      if (typeof message === "string") {
        if (message === "Pause" || message === "Play") isPaused = message === "Pause";
        tellEvent(message);
      } else if ("ModuleAssistDone" in message) {
        tellEvent("ModuleAssistDone", message.ModuleAssistDone);
      } else {
        const { request, value, error } = message.KeyAnswer;
        waiting.get(request)?.(value, error);
      }
    },
    onPackageLoad: () => {
      if (isPaused) tellEvent("Pause");
    },
  };
}

function toJson(value: unknown): { ok: true; value: string } | { ok: false } {
  try {
    const json: unknown = JSON.stringify(value);
    return typeof json === "string" ? { ok: true, value: json } : { ok: false };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false };
  }
}

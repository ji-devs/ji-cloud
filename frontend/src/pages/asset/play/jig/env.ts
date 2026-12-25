// What the JIG player's logic uses of the page, so that its tests can supply doubles (browser-env.ts has the page's own).
//
// Consumers: jig/state, jig/actions, sidebar. Cases: actions.test.ts drives every call.
import type { Client, JigId } from "../../../../contract/index";
import type { AnalyticsProperties } from "../../../../lib/analytics";
import type { audioMixer } from "../../../../lib/audio/index";

/** Awaits a promise; never resumes once the task it belongs to is cancelled. */
export type Run = <T>(promise: PromiseLike<T>) => Promise<T>;

/** One task at a time: a new one cancels the task before it and aborts its requests. */
export interface Loader {
  /** The task starts in the next microtask; `client` makes the requests that are aborted with it. */
  load(task: (run: Run, client: Client) => Promise<void>): void;
  cancel(): void;
}

export interface JigPlayerEnv {
  /** For the requests that no loader may cancel. */
  readonly api: Client;
  createLoader(): Loader;
  readonly mixer: Pick<typeof audioMixer, "play" | "playOnEnded" | "initSilently" | "pauseAllExcept" | "playAllExcept">;
  viewedJig(jigId: JigId): void;
  finishedJig(jigId: JigId): void;
  trackEvent(name: string, properties?: AnalyticsProperties): void;
  dialogPlay(message: string): void;
  dialogPremium(message: string): void;
}

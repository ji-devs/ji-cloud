// The workspace of one AI copy: its session, the message being answered, and the dialogs
// (admin/src/images/meta/sections/ai_edit/state.rs). Consumers: actions.ts, ai-edit.tsx and its parts.
import type { ImageAiRunId, ImageAiSession, ImageAiSessionId, ImageAiVariation, ImageAiVariationId, ImageId } from "../../../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { EditableImage, MetaState } from "../../state";

const STR_ASKING = "Asking the assistant…";

/** A message that is being answered. */
export interface Pending {
  readonly text: string;
  /** The runs of the copy before it was sent. */
  readonly knownRuns: ReadonlySet<ImageAiRunId>;
  readonly statusText: Mutable<string | null>;
  runId: ImageAiRunId | null;
  /** Cancel was clicked, maybe before the run's id was known. */
  isCancelAsked: boolean;
  /** The message request returned. */
  isDone: boolean;
}

/** A message, and the version it builds on. */
export interface Sent {
  readonly text: string;
  readonly base: ImageAiVariationId | null;
}

interface VariationUrls {
  readonly url: string;
  readonly downloadUrl: string;
}

export interface AiEditState {
  readonly meta: MetaState;
  readonly image: EditableImage;
  readonly id: ImageId;
  readonly sessionId: ImageAiSessionId;
  readonly session: Mutable<ImageAiSession | null>;
  /**
   * The addresses of each version. That of its picture is the first one seen, and replaced only after it failed to load, so
   * that polling does not make pictures flicker.
   */
  readonly urls: Mutable<ReadonlyMap<ImageAiVariationId, VariationUrls>>;
  /** When the server last gave addresses: they are valid for about an hour. */
  urlsAt: number;
  /** When a broken picture of each version last asked for new addresses. */
  readonly refreshedAt: Map<ImageAiVariationId, number>;
  readonly text: Mutable<string>;
  readonly pending: Mutable<Pending | null>;
  readonly confirmRemove: Mutable<ImageAiVariationId | null>;
  readonly confirmDiscard: Mutable<boolean>;
  readonly saveOpen: Mutable<boolean>;
  /** A problem, as the last bubble of the chat; set by `tell`. */
  readonly notice: Mutable<string | null>;
  readonly loader: AsyncLoader;
  /** Each change scrolls the chat to its end. */
  readonly scrollKey: Mutable<number>;
  /** A run this page did not start (a reload, another tab) is being watched until it ends. */
  isWatching: boolean;
  /** The runs whose details are open. */
  readonly shownDetails: Mutable<ReadonlySet<ImageAiRunId>>;
}

export function createAiEditState(meta: MetaState, image: EditableImage, sessionId: ImageAiSessionId): AiEditState {
  return {
    meta,
    image,
    id: meta.id,
    sessionId,
    session: createMutable<ImageAiSession | null>(null),
    urls: createMutable<ReadonlyMap<ImageAiVariationId, VariationUrls>>(new Map()),
    urlsAt: 0,
    refreshedAt: new Map(),
    text: createMutable(""),
    pending: createMutable<Pending | null>(null),
    confirmRemove: createMutable<ImageAiVariationId | null>(null),
    confirmDiscard: createMutable(false),
    saveOpen: createMutable(false),
    notice: createMutable<string | null>(null),
    loader: createAsyncLoader(),
    scrollKey: createMutable(0),
    isWatching: false,
    shownDetails: createMutable<ReadonlySet<ImageAiRunId>>(new Set()),
  };
}

export const createPending = (text: string, session: ImageAiSession | null): Pending => ({ text, knownRuns: new Set(session?.runs.map(({ id }) => id)), statusText: createMutable<string | null>(STR_ASKING), runId: null, isCancelAsked: false, isDone: false });

/** Takes the addresses of an answer; those of the pictures only where there are none yet, or when `areNew`. */
export function takeUrls(state: AiEditState, { variations }: ImageAiSession, areNew = false): void {
  state.urlsAt = Date.now();
  state.urls.update((before) => new Map(variations.map(({ id, url, download_url }) => [id, { url: areNew ? url : before.get(id)?.url ?? url, downloadUrl: download_url }])));
}

export function tell(state: AiEditState, problem: string): void {
  state.notice.set(problem);
  state.scrollKey.update((key) => key + 1);
}

/** Takes a session of the API, keeping the pictures already shown. */
export function setSession(state: AiEditState, session: ImageAiSession): void {
  takeUrls(state, session);
  state.session.set(session);
  state.scrollKey.update((key) => key + 1);
}

/** Tracked reads. */
export const urlOf = (state: AiEditState, variation: ImageAiVariation): string => state.urls.signal().get(variation.id)?.url ?? variation.url;
export const downloadUrlOf = (state: AiEditState, variation: ImageAiVariation): string => state.urls.signal().get(variation.id)?.downloadUrl ?? variation.download_url;

export function currentOf(session: ImageAiSession | null): ImageAiVariation | undefined {
  return session === null || session.current_variation_id === null ? undefined : session.variations.find(({ id }) => id === session.current_variation_id);
}

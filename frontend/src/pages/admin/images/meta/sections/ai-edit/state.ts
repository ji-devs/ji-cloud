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
  readonly statusText: Mutable<string | null>;
  runId: ImageAiRunId | null;
  /** Cancel was clicked, maybe before the run's id was known. */
  isCancelAsked: boolean;
  /** The message request returned. */
  isDone: boolean;
}

/** What was last sent, for "Try again". */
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
   * The first addresses seen of each version. They are replaced only after a picture failed to load, so polling does not
   * make pictures flicker. Legacy behavior: a "Download PNG" link expires with them (state.rs:41-43, PB-Q-admin-media-49).
   */
  readonly urls: Map<ImageAiVariationId, VariationUrls>;
  readonly text: Mutable<string>;
  readonly pending: Mutable<Pending | null>;
  lastSent: Sent | null;
  readonly confirmRemove: Mutable<ImageAiVariationId | null>;
  readonly confirmDiscard: Mutable<boolean>;
  readonly saveOpen: Mutable<boolean>;
  /**
   * A problem, as the last bubble of the chat. Legacy behavior: the chat does not scroll to it (dom.rs:548-550,
   * PB-Q-admin-media-55).
   */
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
    urls: new Map(),
    text: createMutable(""),
    pending: createMutable<Pending | null>(null),
    lastSent: null,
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

export const createPending = (text: string): Pending => ({ text, statusText: createMutable<string | null>(STR_ASKING), runId: null, isCancelAsked: false, isDone: false });

export const urlsOf = ({ url, download_url }: ImageAiVariation): VariationUrls => ({ url, downloadUrl: download_url });

/** Takes a session of the API, keeping the addresses already shown. */
export function setSession(state: AiEditState, session: ImageAiSession): void {
  for (const variation of session.variations) {
    if (!state.urls.has(variation.id)) state.urls.set(variation.id, urlsOf(variation));
  }
  state.session.set(session);
  state.scrollKey.update((key) => key + 1);
}

export const urlOf = (state: AiEditState, variation: ImageAiVariation): string => state.urls.get(variation.id)?.url ?? variation.url;
export const downloadUrlOf = (state: AiEditState, variation: ImageAiVariation): string => state.urls.get(variation.id)?.downloadUrl ?? variation.download_url;

export function currentOf(session: ImageAiSession | null): ImageAiVariation | undefined {
  return session === null || session.current_variation_id === null ? undefined : session.variations.find(({ id }) => id === session.current_variation_id);
}

// The chat of the AI Creator: what it knows and shows, and the changes that everything else is made of
// (frontend/apps/crates/entry/asset/edit/src/ai_creator/mod.rs and actions.rs:141-191,461-499).
//
// The server keeps nothing: each turn sends the brief and the history, and its answer has the next step (turns.ts).
// The chat of the JIG last worked on is kept in memory, so closing its panel does not lose it.
// Legacy behavior: a reload starts a new chat (ai_creator/mod.rs:189-216, PB-Q-ai-creator-21).
// Consumers: every file of this directory. Cases: chat.test.ts.
import type {
  AiCreatorJobId,
  AssessReviewBrief,
  BriefField,
  ChatMessage,
  ChatStep,
  JigId,
  ModuleKind,
  SourceKind,
  SuggestionsResponse,
  ThemeId,
} from "../../../../contract/index";
import { getUser } from "../../../../lib/auth";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { EMPTY_BRIEF, missingFields, type Age } from "./brief";

/** Why a source could not be used. */
export type SourceProblem = "TooLarge" | "Unreadable" | "UnreadableLink" | "Unsupported";

/** What a message of the AI shows under its text. */
export type Widget =
  | { readonly kind: "TypeCards" | "Suggestions" | "AgeChips" | "Upload" | "CountChips" | "Activities" | "Plan" | "ReadyChips" | "Retry" }
  | { readonly kind: "ShortLesson"; readonly recommended: number }
  | { readonly kind: "SourceProblem"; readonly problem: SourceProblem }
  /** Quick replies in the AI's own words: each is sent as if it were typed. */
  | { readonly kind: "ModelChips"; readonly labels: readonly string[] };

/** A file in a message of the teacher; `error` is empty when it was accepted. */
export interface FileChip {
  readonly name: string;
  readonly error: string;
}

export type EntryContent =
  | { readonly kind: "Divider"; readonly label: string }
  | { readonly kind: "Ai"; readonly text: string; readonly widget: Widget | undefined }
  | { readonly kind: "User"; readonly text: string; readonly file: FileChip | undefined };

export type Entry = EntryContent & { readonly id: number };

export interface SourceView {
  /** The type, the number of pages or the host. */
  readonly meta: string;
  readonly status: "reading" | "read" | "error";
  readonly error: string;
}

/** A source that the teacher added. */
export interface Source {
  readonly name: string;
  readonly kind: SourceKind;
  /** The size of a PDF; 0 for the others, which have no limit together. */
  readonly pdfBytes: number;
  readonly view: Mutable<SourceView>;
  /** Known once it is read. */
  id: string | undefined;
  pages: number | null;
}

/** The rows of the brief panel. */
export type RowField = BriefField | "sources" | "difficulty" | "language";
/** Where a value of the brief came from. */
export type Tag = "chosen" | "suggested" | "from chat" | "uploaded" | "default";

export interface AiCreatorState {
  /** The debug page: every answer is made here, without a request (debug.ts). */
  readonly debug: boolean;
  /** The JIG to build in; null until the first answer of the teacher creates it (turns.ts). */
  jigId: JigId | null;
  /** The build that started, and its JIG. */
  readonly started: Mutable<{ readonly jigId: JigId; readonly jobId: AiCreatorJobId } | null>;
  /** The chat has begun; it may be shown more than once. */
  hasGreeted: boolean;
  readonly givenName: string;
  readonly brief: Mutable<AssessReviewBrief>;
  readonly tags: Mutable<Readonly<Partial<Record<RowField, Tag>>>>;
  readonly entries: Mutable<readonly Entry[]>;
  /** The message whose widget can be used: the last one of the AI. */
  readonly active: Mutable<number>;
  /** What was said, for the server. */
  readonly history: ChatMessage[];
  readonly step: Mutable<ChatStep>;
  /** A turn is out. */
  readonly pending: Mutable<boolean>;
  /**
   * Legacy behavior: this and `step` only change with an answer, so after a failed turn the panel shows the new value
   * and still lists it as missing (ai_creator/actions.rs:178-193,278, PB-Q-ai-creator-08).
   */
  readonly missing: Mutable<readonly BriefField[]>;
  /** The theme of the plan. */
  readonly themePreview: Mutable<ThemeId | null>;
  readonly suggestions: Mutable<SuggestionsResponse | null>;
  readonly ages: Mutable<readonly Age[]>;
  readonly sources: Mutable<readonly Source[]>;
  /** The ticked activities, in the order they were ticked. */
  readonly tiles: Mutable<readonly ModuleKind[]>;
  /** A build is starting. */
  readonly building: Mutable<boolean>;
  /** A file is dragged over the upload card. */
  readonly dragging: Mutable<boolean>;
  readonly lastTurn: LastTurn;
}

/** The last turn, for "Try again", with the borrow of its RefCell (turns.ts). */
export interface LastTurn {
  sent: { readonly text: string; readonly typed: boolean } | undefined;
  isBorrowed: boolean;
}

export function createAiCreator(debug: boolean, jigId: JigId | null): AiCreatorState {
  return {
    debug,
    jigId,
    started: createMutable<{ readonly jigId: JigId; readonly jobId: AiCreatorJobId } | null>(null),
    hasGreeted: false,
    givenName: getUser()?.given_name ?? "",
    brief: createMutable(EMPTY_BRIEF),
    tags: createMutable<Readonly<Partial<Record<RowField, Tag>>>>({}),
    entries: createMutable<readonly Entry[]>([]),
    active: createMutable(-1),
    history: [],
    step: createMutable<ChatStep>("Type"),
    pending: createMutable(false),
    missing: createMutable<readonly BriefField[]>(missingFields(EMPTY_BRIEF)),
    themePreview: createMutable<ThemeId | null>(null),
    suggestions: createMutable<SuggestionsResponse | null>(null),
    ages: createMutable<readonly Age[]>([]),
    sources: createMutable<readonly Source[]>([]),
    tiles: createMutable<readonly ModuleKind[]>([]),
    building: createMutable(false),
    dragging: createMutable(false),
    lastTurn: { sent: undefined, isBorrowed: false },
  };
}

/** KEPT: the chat of the JIG last worked on. */
let kept: AiCreatorState | undefined;

/** keep: closing the chat's panel, or moving to the editor of its JIG, does not lose it. */
export function keepChat(state: AiCreatorState): void {
  kept = state;
}

/** The chat that the teacher left in this JIG. */
export function keptChat(jigId: JigId): AiCreatorState | undefined {
  return kept?.jigId === jigId ? kept : undefined;
}

/** forget: its build started, or it starts over. The next chat is a new one. */
export function forgetChat(): void {
  kept = undefined;
}

/** for_jig: a new chat for an empty JIG. */
export function createChatForJig(jigId: JigId): AiCreatorState {
  const chat = createAiCreator(false, jigId);
  keepChat(chat);
  return chat;
}

function push(state: AiCreatorState, content: EntryContent): number {
  const id = state.entries.get().length;
  state.entries.update((entries) => [...entries, { ...content, id }]);
  return id;
}

export function pushDivider(state: AiCreatorState, label: string): void {
  push(state, { kind: "Divider", label });
}

/** push_ai: its widget becomes the one that can be used. A message without a text is not part of the history. */
export function pushAi(state: AiCreatorState, text: string, widget?: Widget): void {
  if (text !== "") state.history.push({ role: "Assistant", text });
  state.active.set(push(state, { kind: "Ai", text, widget }));
}

export function pushUser(state: AiCreatorState, text: string, file?: FileChip): void {
  if (text !== "") state.history.push({ role: "User", text });
  push(state, { kind: "User", text, file });
}

export function setTag(state: AiCreatorState, field: RowField, tag: Tag): void {
  state.tags.update((tags) => ({ ...tags, [field]: tag }));
}

/** update_brief: a change made on the page. Another topic drops the theme that was picked for the old one. */
export function updateBrief(state: AiCreatorState, field: RowField, tag: Tag, change: Partial<AssessReviewBrief>): void {
  state.brief.update((brief) => {
    const changed = { ...brief, ...change };
    return changed.topic === brief.topic ? changed : { ...changed, theme: null };
  });
  setTag(state, field, tag);
}

/** sources_changed: the brief gets the sources that were read. Other sources than before need a new estimate. */
export function syncSources(state: AiCreatorState): void {
  const read = readSources(state);
  const ids = read.flatMap(({ id }) => id ?? []);
  state.brief.update((brief) => ({
    ...brief,
    source_capacity: ids.length === brief.source_ids.length && ids.every((id, at) => id === brief.source_ids[at]) ? brief.source_capacity : null,
    source_ids: ids,
    sources: read.map(({ name, kind, pages }) => ({ name, kind, pages })),
  }));
  if (read.length > 0) setTag(state, "sources", "uploaded");
}

export function readSources(state: AiCreatorState): readonly Source[] {
  return state.sources.get().filter(({ view }) => view.get().status === "read");
}

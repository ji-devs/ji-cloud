// Adapters for wire shapes the generated types describe too loosely or that differ between the backend and
// the old wasm client. Each is named after the Rust attribute or form it mirrors.
//
// Owns: building and reading module Body values (one constructor per kind, so a value never carries two
// variant keys, which the generated union would accept), and the UI-only ModuleAssist.always_show.
// Consumers: module editors and players (shell/edit save, shell/play load) and the asset editor.
// Cases: adapters.test.ts replays every body-* and stored-* fixture through these functions.
import { r2Fields } from "./client-meta";
import type {
  Body,
  CardsBaseContent,
  DragDropContent,
  JigPlaySession,
  ModuleAssist,
  ModuleKind,
  MemoryModuleData,
  MatchingModuleData,
  FlashcardsModuleData,
  CardQuizModuleData,
  PosterModuleData,
  VideoModuleData,
  EmbedModuleData,
  HtmlPackageModuleData,
  TappingBoardModuleData,
  DragDropModuleData,
  CoverModuleData,
  ResourceCoverModuleData,
  FindAnswerModuleData,
  LegacyModuleData,
  TracingModuleData,
  WordPuzzlesModuleData,
  AlefBetWheelModuleData,
  ShoreshWheelModuleData,
  DigSiteModuleData,
  SayItModuleData,
} from "./generated/types";

/**
 * A Body read into its kind. Body is `#[serde(rename_all = "camelCase")]` and externally tagged
 * (shared/rust/src/domain/module/body.rs), so the JSON is an object with exactly one variant key.
 */
export type BodyByKind =
  | { kind: "Memory"; data: MemoryModuleData }
  | { kind: "Matching"; data: MatchingModuleData }
  | { kind: "Flashcards"; data: FlashcardsModuleData }
  | { kind: "CardQuiz"; data: CardQuizModuleData }
  | { kind: "Poster"; data: PosterModuleData }
  | { kind: "Video"; data: VideoModuleData }
  | { kind: "Embed"; data: EmbedModuleData }
  | { kind: "TappingBoard"; data: TappingBoardModuleData }
  | { kind: "DragDrop"; data: DragDropModuleData }
  | { kind: "Cover"; data: CoverModuleData }
  | { kind: "ResourceCover"; data: ResourceCoverModuleData }
  | { kind: "FindAnswer"; data: FindAnswerModuleData }
  | { kind: "Legacy"; data: LegacyModuleData }
  | { kind: "Tracing"; data: TracingModuleData }
  | { kind: "WordPuzzles"; data: WordPuzzlesModuleData }
  | { kind: "HtmlPackage"; data: HtmlPackageModuleData }
  | { kind: "AlefBetWheel"; data: AlefBetWheelModuleData }
  | { kind: "ShoreshWheel"; data: ShoreshWheelModuleData }
  | { kind: "DigSite"; data: DigSiteModuleData }
  | { kind: "SayIt"; data: SayItModuleData };

export function memoryBody(data: MemoryModuleData): Body {
  return { memoryGame: data };
}

export function matchingBody(data: MatchingModuleData): Body {
  return { matching: data };
}

export function flashcardsBody(data: FlashcardsModuleData): Body {
  return { flashcards: data };
}

export function cardQuizBody(data: CardQuizModuleData): Body {
  return { cardQuiz: data };
}

export function posterBody(data: PosterModuleData): Body {
  return { poster: data };
}

export function videoBody(data: VideoModuleData): Body {
  return { video: data };
}

export function embedBody(data: EmbedModuleData): Body {
  return { embed: data };
}

export function tappingBoardBody(data: TappingBoardModuleData): Body {
  return { tappingBoard: data };
}

export function dragDropBody(data: DragDropModuleData): Body {
  return { dragDrop: data };
}

export function coverBody(data: CoverModuleData): Body {
  return { cover: data };
}

export function resourceCoverBody(data: ResourceCoverModuleData): Body {
  return { resourceCover: data };
}

export function findAnswerBody(data: FindAnswerModuleData): Body {
  return { findAnswer: data };
}

export function legacyBody(data: LegacyModuleData): Body {
  return { legacy: data };
}

export function tracingBody(data: TracingModuleData): Body {
  return { tracing: data };
}

export function wordPuzzlesBody(data: WordPuzzlesModuleData): Body {
  return { wordPuzzles: data };
}

export function htmlPackageBody(data: HtmlPackageModuleData): Body {
  return { htmlPackage: data };
}

export function alefBetWheelBody(data: AlefBetWheelModuleData): Body {
  return { alefBetWheel: data };
}

export function shoreshWheelBody(data: ShoreshWheelModuleData): Body {
  return { shoreshWheel: data };
}

export function digSiteBody(data: DigSiteModuleData): Body {
  return { digSite: data };
}

export function sayItBody(data: SayItModuleData): Body {
  return { sayIt: data };
}

/** The variant key of each kind. */
const TAG_OF_KIND = {
  Memory: "memoryGame",
  Matching: "matching",
  Flashcards: "flashcards",
  CardQuiz: "cardQuiz",
  Poster: "poster",
  Video: "video",
  Embed: "embed",
  TappingBoard: "tappingBoard",
  DragDrop: "dragDrop",
  Cover: "cover",
  ResourceCover: "resourceCover",
  FindAnswer: "findAnswer",
  Legacy: "legacy",
  Tracing: "tracing",
  WordPuzzles: "wordPuzzles",
  HtmlPackage: "htmlPackage",
  AlefBetWheel: "alefBetWheel",
  ShoreshWheel: "shoreshWheel",
  DigSite: "digSite",
  SayIt: "sayIt",
} as const satisfies Record<ModuleKind, string>;

type BodyKind = keyof typeof TAG_OF_KIND;

const KIND_OF_TAG: ReadonlyMap<string, BodyKind> = new Map(
  (Object.keys(TAG_OF_KIND) as BodyKind[]).map((kind) => [TAG_OF_KIND[kind], kind]),
);

/** Reads a Body; anything but exactly one known variant key is refused, as serde refuses it. */
export function bodyToBodyByKind(body: Body): BodyByKind {
  const keys = Object.keys(body);
  const tag = keys[0];
  const kind = tag === undefined ? undefined : KIND_OF_TAG.get(tag);
  if (keys.length !== 1 || tag === undefined || kind === undefined) {
    throw new Error(`Body: expected exactly one module variant, got ${JSON.stringify(keys)}`);
  }
  // TAG_OF_KIND pairs each key with its kind, so the data under `tag` is that kind's ModuleData.
  return { kind, data: (body as Record<string, unknown>)[tag] } as BodyByKind;
}

export function bodyByKindToBody(value: BodyByKind): Body {
  switch (value.kind) {
    case "Memory":
      return memoryBody(value.data);
    case "Matching":
      return matchingBody(value.data);
    case "Flashcards":
      return flashcardsBody(value.data);
    case "CardQuiz":
      return cardQuizBody(value.data);
    case "Poster":
      return posterBody(value.data);
    case "Video":
      return videoBody(value.data);
    case "Embed":
      return embedBody(value.data);
    case "TappingBoard":
      return tappingBoardBody(value.data);
    case "DragDrop":
      return dragDropBody(value.data);
    case "Cover":
      return coverBody(value.data);
    case "ResourceCover":
      return resourceCoverBody(value.data);
    case "FindAnswer":
      return findAnswerBody(value.data);
    case "Legacy":
      return legacyBody(value.data);
    case "Tracing":
      return tracingBody(value.data);
    case "WordPuzzles":
      return wordPuzzlesBody(value.data);
    case "HtmlPackage":
      return htmlPackageBody(value.data);
    case "AlefBetWheel":
      return alefBetWheelBody(value.data);
    case "ShoreshWheel":
      return shoreshWheelBody(value.data);
    case "DigSite":
      return digSiteBody(value.data);
    case "SayIt":
      return sayItBody(value.data);
  }
}

/**
 * ModuleAssist as the editor holds it. `always_show` is `#[serde(skip)]` under the backend feature
 * (shared/rust/src/domain/module/body.rs ModuleAssist): the backend never stores or returns it. An API value
 * reads with it false, and it is stripped from API request bodies only.
 * External contract: frame messages keep it. The old serializer wrote it as a boolean on every ModuleAssist,
 * find-answer play sets it (frontend/apps/crates/entry/module/find-answer/play/src/base/state.rs:96) and the
 * JIG player reads it (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:62, 302; actions.rs:238), with a
 * missing key read as false. Messages use the wire/ shapes, never this strip.
 */
export type ModuleAssistUi = ModuleAssist & { always_show: boolean };

export function moduleAssistToModuleAssistUi(assist: ModuleAssist): ModuleAssistUi {
  return { ...assist, always_show: false };
}

export function moduleAssistUiToModuleAssist(assist: ModuleAssistUi): ModuleAssist {
  const { always_show: _uiOnly, ...wire } = assist;
  return wire;
}

function isDefault(value: unknown, fallback: unknown): boolean {
  if (Array.isArray(fallback)) return Array.isArray(value) && value.length === 0;
  if (typeof fallback === "object" && fallback !== null) {
    return typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length === 0;
  }
  return value === fallback;
}

/**
 * Leaves out of a request value the R2 fields of `typeName` that hold their serde default, as
 * `skip_serializing_if` did in the old client (`default` plus a matching predicate, listed in
 * client-meta.ts r2Fields with inRequests). A missing key on read already means the default, so a body read
 * without the key and sent back unchanged stays without it.
 * External contract: the request comparison of the parity gate tolerates no extra key, so an empty list must
 * not be sent where the old serializer omitted it.
 */
export function omitWireDefaults<T extends object>(typeName: string, value: T): T {
  let out: Record<string, unknown> | undefined;
  for (const f of Object.values(r2Fields)) {
    if (f.type !== typeName || !f.inRequests || !Object.prototype.hasOwnProperty.call(value, f.field)) continue;
    if (!isDefault((value as Record<string, unknown>)[f.field], f.default)) continue;
    const copy: Record<string, unknown> = out ?? { ...(value as Record<string, unknown>) };
    delete copy[f.field];
    out = copy;
  }
  // Only keys of R2 fields, which the generated type marks optional, were removed.
  return (out ?? value) as T;
}

/** drag_drop::Content on its way to the API: an empty item_targets is left out (drag_drop.rs, Vec::is_empty). */
export function dragDropContentToWire(content: DragDropContent): DragDropContent {
  return omitWireDefaults("DragDropContent", content);
}

/** cards::BaseContent on its way to the API: an empty question_ids is left out (_groups/cards.rs, Vec::is_empty). */
export function cardsBaseContentToWire(content: CardsBaseContent): CardsBaseContent {
  return omitWireDefaults("CardsBaseContent", content);
}

/** codes::JigPlaySession on its way to the API: an empty deal is left out (jig/codes.rs, Vec::is_empty). */
export function jigPlaySessionToWire(session: JigPlaySession): JigPlaySession {
  return omitWireDefaults("JigPlaySession", session);
}

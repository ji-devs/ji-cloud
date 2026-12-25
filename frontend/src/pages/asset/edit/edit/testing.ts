// Support of this folder's tests: a stubbed server behind the real client and the real loaders, so a test pins the
// requests as they go out, their order, and what the page does between them.
import { flush } from "solid-js";
import { expect, vi } from "vitest";
import type {
  AssetEditRoute,
  AssetId,
  Body,
  CourseResponse,
  CourseUnit,
  CourseUnitValue,
  JigData,
  JigEditRoute,
  JigResponse,
  LiteModule,
  ModuleKind,
  ModuleResponse,
  PlaylistResponse,
  QuestionBankResponse,
  ResourceResponse,
} from "../../../../contract/index";
import { api } from "../../../../lib/api";
import type { AsyncLoader, LoaderTask } from "../../../../lib/async-loader";
import { goToUrl } from "../../../../lib/routes";
import { createAssetEditState, createItemSpot, createSpot, EDIT_DEPS, type AssetEditState, type EditDeps, type SpotItem } from "./state";

export const JIG = "00000000-0000-4000-8000-000000000001";
const TIME = "2024-05-01T12:30:00Z";

/** Id number `n`: modules, stable ids and questions of the tests. */
export function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;
}

export function module(n: number, kind: ModuleKind, isComplete = true): LiteModule {
  return { id: uuid(n), stable_id: uuid(n + 100), kind, is_complete: isComplete };
}

export function jigResponse(modules: LiteModule[], data: Partial<JigData> = {}): JigResponse {
  return {
    id: JIG,
    publishedAt: null,
    creatorId: null,
    authorId: null,
    authorName: "Teacher",
    likes: 0,
    plays: 0,
    liveUpToDate: true,
    isLiked: false,
    maxScore: 0,
    shareUrl: "",
    studentShareUrl: "",
    adminData: { rating: null, blocked: false, curated: false, premium: false, requiresSignature: false },
    jigData: {
      createdAt: TIME,
      lastEdited: null,
      draftOrLive: "draft",
      displayName: "Aleph Bet",
      modules,
      ageRanges: [],
      affiliations: [],
      language: "en",
      categories: [],
      additionalResources: [],
      description: "",
      defaultPlayerSettings: { direction: "ltr", scoring: true, dragAssist: false },
      theme: "Chalkboard",
      audioBackground: null,
      audioEffects: { feedbackPositive: [], feedbackNegative: [] },
      privacyLevel: "public",
      locked: false,
      otherKeywords: "",
      translatedKeywords: "",
      translatedDescription: {},
      ...data,
    },
  };
}

const PUBLISHED = { publishedAt: null, creatorId: null, authorId: null, authorName: "Teacher", likes: 0, liveUpToDate: true } as const;
const TEXTS = {
  draftOrLive: "draft",
  displayName: "Aleph Bet",
  language: "en",
  description: "",
  lastEdited: null,
  privacyLevel: "public",
  otherKeywords: "",
  translatedKeywords: "",
  translatedDescription: {},
  categories: [],
  additionalResources: [],
} as const;
const ADMIN = { rating: null, blocked: false, curated: false, premium: false } as const;
const COVER = module(1, "ResourceCover");

/** A playlist with id JIG, cover module 1 and these JIGs. */
export function playlistResponse(items: string[]): PlaylistResponse {
  return {
    ...PUBLISHED,
    id: JIG,
    plays: 0,
    isLiked: false,
    playlistData: { ...TEXTS, categories: [], additionalResources: [], cover: COVER, ageRanges: [], affiliations: [], items },
    adminData: { ...ADMIN, requiresSignature: false },
    shareUrl: "",
    studentShareUrl: "",
  };
}

/** A course with id JIG, cover module 1 and these units. */
export function courseResponse(units: CourseUnit[]): CourseResponse {
  return {
    ...PUBLISHED,
    id: JIG,
    plays: 0,
    courseData: { ...TEXTS, categories: [], additionalResources: [], cover: COVER, duration: null, units },
    adminData: { ...ADMIN, requiresSignature: false },
    shareUrl: "",
    studentShareUrl: "",
  };
}

export function resourceResponse(): ResourceResponse {
  return {
    ...PUBLISHED,
    id: JIG,
    views: 0,
    isLiked: false,
    resourceData: { ...TEXTS, categories: [], additionalResources: [], cover: COVER, ageRanges: [], affiliations: [], createdAt: TIME, locked: false },
    adminData: ADMIN,
  };
}

export function unit(n: number, value: CourseUnitValue = { link: `https://example.org/${n}` }): CourseUnit {
  return { id: uuid(n), displayName: `Unit ${n}`, description: `About ${n}`, ...value };
}

/** JIG number `n` of a playlist. */
export function playlistJig(n: number): JigResponse {
  return { ...jigResponse([module(n + 200, "Cover")], { displayName: `Jig ${n}`, draftOrLive: "live" }), id: uuid(n) };
}

/** A Memory module's content. */
export const MEMORY_BODY: Body = {
  memoryGame: {
    content: {
      player_settings: { time_limit: null, pairs_to_display: null },
      base: {
        theme: "Chalkboard",
        background: null,
        editor_state: { step: "One", steps_completed: ["One"] },
        feedback: { audio: null, text: null },
        instructions: { audio: null, text: "Find the pairs" },
        mode: "Duplicate",
        pairs: [[{ audio: null, card_content: { Text: "shalom" } }, { audio: null, card_content: { Text: "shalom" } }]],
      },
    },
  },
};

/** The draft of module `n` with that content. */
export function moduleDraft(n: number, isComplete = true): ModuleResponse {
  return { module: { id: uuid(n), stable_id: uuid(n + 100), body: MEMORY_BODY, is_complete: isComplete, is_updated: false, created_at: TIME, updated_at: TIME } };
}

export const Q1 = uuid(901);
export const Q2 = uuid(902);

/** Two questions, the second of which does not fit Word Puzzles, in a JIG with these activities. */
export function questionBank(activities: readonly ModuleKind[], asked: readonly ModuleKind[] = activities): QuestionBankResponse {
  return {
    bank: {
      questions: [
        { id: Q1, question: "How many nights is Chanukah?", answer: "Eight", fits: [], source_ref: "Lesson p.2", audio: null },
        { id: Q2, question: "What do we spin?", answer: "A dreidel with four sides", fits: [], source_ref: null, audio: { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } },
      ],
      sources: [{ kind: "Pdf", name: "Lesson.pdf", pages: 4 }],
      brief: {
        jig_type: "assess_review", topic: "Chanukah", age_ranges: [], sources: [], source_ids: [], question_count: 20, activities: [...asked],
        difficulty: null, language: "en", age_band: null, sources_done: true, source_capacity: null, allow_general_knowledge: true, theme: null,
      },
    },
    settings: { reshuffle_every_play: true, topic: "Chanukah" },
    activities: activities.map((kind, at) => ({ stable_module_id: uuid(at + 500), kind, questions_per_play: 4 })),
    unfinished_job: null,
  };
}

type Answer = { readonly status?: number; readonly body?: unknown };

export interface Server {
  /** "METHOD /path", in the order sent. The screenshot function is "SCREENSHOT <module id>". */
  readonly sent: string[];
  /** The JSON bodies, in the same order; undefined for none. */
  readonly bodies: unknown[];
  /** Requests whose sender gave them up before the answer. */
  readonly aborted: string[];
  /** Answers every request "METHOD /path" that starts so; the latest rule wins. Without a rule the status is 500. */
  on(start: string, answer: Answer | (() => Answer | Promise<Answer>)): void;
  /** As `on`, but the answer waits for the call of the returned function. */
  hold(start: string, answer: Answer): () => void;
}

export function stubServer(): Server {
  const sent: string[] = [];
  const bodies: unknown[] = [];
  const aborted: string[] = [];
  const rules: { start: string; answer: () => Answer | Promise<Answer> }[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const name = url.pathname.includes("queueScreenshot") ? `SCREENSHOT ${url.searchParams.get("module") ?? ""}` : `${request.method} ${url.pathname}`;
    init?.signal?.addEventListener("abort", () => aborted.push(name));
    sent.push(name);
    const text = await request.text();
    bodies.push(text === "" ? undefined : JSON.parse(text));
    const { status = 200, body } = (await rules.findLast(({ start }) => name.startsWith(start))?.answer()) ?? { status: 500 };
    return new Response(status === 204 ? null : body === undefined ? "null" : JSON.stringify(body), { status });
  });
  const on: Server["on"] = (start, answer) => void rules.push({ start, answer: typeof answer === "function" ? answer : () => answer });
  on("SCREENSHOT", { body: { jpg: "a", taskName: "b", taskUrl: "c" } });
  return {
    sent,
    bodies,
    aborted,
    on,
    hold: (start, answer) => {
      let release = (_answer: Answer): void => undefined;
      const promise = new Promise<Answer>((resolve) => { release = resolve; });
      on(start, () => promise);
      return () => release(answer);
    },
  };
}

/** Lets every request that has its answer come through. */
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 12; turn += 1) await new Promise((resolve) => setTimeout(resolve));
  flush();
}

/** The editor of JIG with these modules loaded; no request is made for it. */
export function editorWith(modules: readonly (LiteModule | null)[], page: JigEditRoute = "Landing", deps: EditDeps = EDIT_DEPS): AssetEditState {
  goToUrl("/start");
  const editor = createAssetEditState({ jigId: JIG }, { Jig: [JIG, page] }, deps);
  editor.spots.set(modules.map((item) => createSpot(item)));
  return editor;
}

/** The editor of an asset of any type with these items loaded; null is an empty spot. No request is made for it. */
export function editorOf(assetId: AssetId, route: AssetEditRoute, items: readonly (SpotItem | null)[], deps: EditDeps = EDIT_DEPS): AssetEditState {
  goToUrl("/start");
  const editor = createAssetEditState(assetId, route, deps);
  editor.spots.set(items.map((item) => (item === null ? createSpot(null) : "module" in item ? createSpot(item.module) : createItemSpot(item))));
  return editor;
}

/** The ids of the spots' modules; null for an empty one. */
export function spotIds(editor: AssetEditState): (string | null)[] {
  return editor.spots.get().map(({ module: item }) => item?.id ?? null);
}

/** A loader that keeps its task's promise, for the tasks that end in a crash. */
export function crashingDeps(): { deps: EditDeps; lastTask(): Promise<void> } {
  let last: Promise<void> | undefined;
  const loader: AsyncLoader = {
    load: (task: LoaderTask) => {
      last = task((promise) => Promise.resolve(promise), api, new AbortController().signal);
      last.catch(() => undefined);
    },
    cancel: () => undefined,
    isLoading: () => false,
  };
  return {
    deps: { client: api, createLoader: () => loader },
    lastTask: () => {
      expect(last).toBeDefined();
      return last ?? Promise.resolve();
    },
  };
}

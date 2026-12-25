// A Word Puzzles module that is edited, over a real history, for the tests of the editor.
//
// Owns: test helpers only. Consumers: the tests of module/kinds/word-puzzles/edit/base. Cases: none of its own.
import { vi } from "vitest";
import type { WordPuzzlesContent, WordPuzzlesMode } from "../../../../../contract/index";
import { createMutable } from "../../../../../lib/mutable";
import { createHistoryState } from "../../../../shell/edit/history/state";
import { JIG_ASSET, JIG_ID, MODULE } from "../../../../shell/edit/testing";
import type { RawData, Step } from "../../body";
import { sampleContent } from "../../common/debug";
import { createBase } from "./state";

interface TestOptions {
  readonly mode?: WordPuzzlesMode;
  readonly step?: Step;
  /** Changes the sample before it is opened. */
  readonly change?: (content: WordPuzzlesContent) => WordPuzzlesContent;
}

/** The Hanukkah sample: seed 7, eight suggested words. */
export function createTestBase({ mode = "WordSearch", step = "One", change = (content) => content }: TestOptions = {}) {
  const raw: RawData = { content: change(sampleContent(mode, "English")) };
  /** What was saved, in order. */
  const saves: WordPuzzlesContent[] = [];
  const history = createHistoryState(
    raw,
    ({ content }) => {
      if (content !== null) saves.push(structuredClone(content));
    },
    () => undefined,
  );
  const base = createBase({
    step: createMutable<Step>(step),
    stepsCompleted: createMutable<ReadonlySet<Step>>(new Set()),
    themeId: createMutable(raw.content?.base.theme ?? "Blank"),
    assetId: JIG_ID,
    moduleId: MODULE,
    asset: JIG_ASSET,
    raw,
    source: "Load",
    history,
    moduleKind: "WordPuzzles",
  });
  return { base, history, saves, last: () => saves.at(-1) };
}

/** Without words, topic and instructions. */
export const EMPTY = (content: WordPuzzlesContent): WordPuzzlesContent => ({
  ...content,
  words: [],
  word_search: null,
  crossword: null,
  topic: { ...content.topic, text: "" },
  base: { ...content.base, instructions: { ...content.base.instructions, text: null } },
});

interface Asked {
  readonly route: string;
  readonly body: Record<string, unknown>;
  answer(status: number, body?: unknown): Promise<void>;
}

/** The suggestion routes, each request answered by the test. */
export function fakeSuggestions(): Asked[] {
  const asked: Asked[] = [];
  vi.stubGlobal("fetch", async (input: Request | string, init?: RequestInit) => {
    const request = typeof input === "string" ? new Request(new URL(input, "http://localhost"), init) : input;
    const body = JSON.parse(await request.clone().text()) as Record<string, unknown>;
    return new Promise<Response>((resolve) => {
      asked.push({
        route: new URL(request.url).pathname,
        body,
        answer: async (status, value = {}) => {
          resolve(new Response(JSON.stringify(value), { status }));
          await settle();
        },
      });
    });
  });
  return asked;
}

export async function settle(): Promise<void> {
  for (let i = 0; i < 3; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

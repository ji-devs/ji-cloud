import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { coverBody, findAnswerBody, wordPuzzlesBody, type QuestionBankResponse } from "../../../contract/index";
import { cellsOf as excelCellsOf } from "../../../lib/excel-file/testing";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { CODE, FAILED, JIG_ID, makeCode, makeJig, makeModuleResponse, makeSession, moduleId, settle, stableId, textOf, type FakeClient } from "../testing";
import { CodeSessions } from "./code-sessions";

const fake = vi.hoisted((): FakeClient => ({ calls: [], answers: {} }));
const mock = vi.hoisted(() => ({ download: vi.fn(), write: vi.fn(), toast: vi.fn() }));
vi.mock("../../../lib/async-loader", async () => (await import("../testing")).loaderOf(fake));
vi.mock("../../../lib/download-url", () => ({ downloadUrl: mock.download }));
vi.mock("../../../ui/toasts/copy", () => ({ copyWithToast: mock.write }));
vi.mock("../../../ui/toasts/toasts", () => ({
  toastOnErr: (answer: { ok: boolean }) => {
    if (!answer.ok) mock.toast();
    return answer;
  },
}));
vi.mock("../../../ui/module-thumbnail/module-thumbnail", () => ({ ModuleThumbnail: () => <i /> }));
vi.mock("../../../ui/player-popup/player-popup", () => ({
  PlayerPopup: (props: { assetId: { jigId: string }; onClose: () => void }) => <b onClick={() => props.onClose()}>{props.assetId.jigId}</b>,
}));

const BODIES = [coverBody({ content: null }), findAnswerBody({ content: null }), wordPuzzlesBody({ content: null })];
const moduleAt = (path: unknown): object => {
  const at = [0, 1, 2].find((index) => moduleId(index) === (path as { module_id: string }).module_id) ?? 0;
  return { ok: true, value: makeModuleResponse(at, BODIES[at] ?? coverBody({ content: null })) };
};
const slot = (name: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)];
const cellsOf = (row: HTMLElement | undefined): (string | undefined)[] => [...(row?.children ?? [])].map(textOf);
const blobs: Blob[] = [];

beforeEach(() => {
  stubBrowser();
  vi.clearAllMocks();
  fake.calls.length = 0;
  blobs.length = 0;
  fake.answers = {
    "jig.codes.GetJigCode": makeCode(),
    "jig.GetLive": makeJig(),
    "module.GetLive": moduleAt,
    "jig.codes.JigCodeSessions": { sessions: [makeSession()] },
  };
  URL.createObjectURL = (blob) => `blob:${blobs.push(blob as Blob)}`;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

async function open(): Promise<void> {
  mount(() => <CodeSessions jigId={JIG_ID} code={CODE} />);
  await settle();
}

it("asks for the code, the JIG and the sessions at once, then for each module", async () => {
  mount(() => <CodeSessions jigId={JIG_ID} code={CODE} />);
  expect(document.querySelector("progress")).not.toBeNull();
  await settle();
  expect(fake.calls).toEqual([
    ["jig.codes.GetJigCode", { jig_code: CODE }],
    ["jig.GetLive", { jig_id: JIG_ID }],
    ["jig.codes.JigCodeSessions", { jig_code: CODE }],
    ...[0, 1, 2].map((at) => ["module.GetLive", { asset_type: "jig", module_id: moduleId(at) }]),
  ]);
  expect(document.querySelector("progress")).toBeNull();
  expect(textOf(document.querySelector("h2"))).toBe("000123");
  expect(textOf(document.querySelector("h3"))).toBe("My JIG");
});

it("shows a visited activity as a check mark and a played one by its points", async () => {
  await open();
  expect(cellsOf(slot("table-header")[0])).toEqual(["", "Student Name", "Started", "Ended", "Cover", "Answer This", "Word Puzzles", "Total"]);
  const cells = cellsOf(slot("session")[0]);
  expect([cells[1], ...cells.slice(4)]).toEqual(["Dana", "", "1.5|3", "0.55|1", "51%2.05|4"]);
  expect(slot("session")[0]?.children[4]?.getAttribute("title")).toBe("Visited");
  expect(slot("session")[0]?.children[5]?.hasAttribute("title")).toBe(false);
  expect(get("[data-slot=table]", HTMLElement).style.getPropertyValue("--module-columns")).toBe("repeat(3, 1fr)");
});

it("opens and closes the results of a row, with a note when the JIG was published after the session", async () => {
  const wordPuzzlesOnly = makeSession({ info: { visited: [], modules: [{ WordPuzzles: { stable_module_id: stableId(2), best_score: 55, words_total: 6, best_words_found: 4, hints_used_on_best: 1, best_words: [] } }] } });
  fake.answers["jig.codes.JigCodeSessions"] = { sessions: [wordPuzzlesOnly] };
  fake.answers["jig.GetLive"] = { ...makeJig(), publishedAt: "2024-02-04T10:05:00.000001Z" };
  await open();
  const row = get("[data-slot=session]", HTMLElement);
  const toggle = row.children[0] as HTMLElement;
  expect(slot("wrapper")).toHaveLength(0);
  click(toggle);
  expect(row.dataset["open"]).toBe("");
  expect(textOf(slot("wrapper")[0])).toBe("Best 55%Words 4 / 6Hints 1");
  expect(textOf(slot("updated-since")[0])).toBe("Updated since");
  click(toggle);
  expect(row.dataset["open"]).toBeUndefined();
  expect(slot("wrapper")).toHaveLength(0);
});

it("shows the reports without the names of what could not be loaded, with one toast", async () => {
  fake.answers["module.GetLive"] = () => FAILED;
  await open();
  expect(document.querySelector("progress")).toBeNull();
  expect(textOf(document.querySelector("h3"))).toBe("My JIG");
  expect(mock.toast).toHaveBeenCalledTimes(1);
  click(get("[data-slot=session]", HTMLElement).children[0] as HTMLElement);
  expect(slot("wrapper").map(textOf)).toEqual(["?Tries 1", "?Tries 2", "?Tries 5", "Best 55%Words 4 / 6Hints 1"]);
});

it("says that the reports could not be loaded, and tries again", async () => {
  delete fake.answers["jig.codes.JigCodeSessions"];
  await open();
  expect(document.querySelector("progress")).toBeNull();
  fake.answers["jig.codes.JigCodeSessions"] = { sessions: [makeSession()] };
  click(get("[role=alert] button", HTMLElement));
  await settle();
  expect(slot("session")).toHaveLength(1);
});

it("is no page when the code belongs to another JIG", async () => {
  fake.answers["jig.codes.GetJigCode"] = makeCode({ jig_id: moduleId(9) });
  await open();
  expect(document.querySelector("[role=alert]")).not.toBeNull();
  expect(slot("session")).toHaveLength(0);
});

it("shows the questions of an Assess & Review JIG only when it has a bank", async () => {
  const assessReview = { mode: "Review" } as never;
  fake.answers["jig.GetLive"] = makeJig(undefined, { assessReview });
  await open();
  expect(fake.calls.at(-1)).toEqual(["ai_creator.QuestionBankGetLive", { jig_id: JIG_ID }]);
  expect(slot("questions")).toHaveLength(0);
  expect(mock.toast).not.toHaveBeenCalled();
  unmountAll();

  const word = { word_id: "q1", found: true, hinted: false };
  const played = { WordPuzzles: { stable_module_id: stableId(2), best_score: 9, words_total: 1, best_words_found: 1, hints_used_on_best: 0, best_words: [word] } };
  fake.answers["jig.codes.JigCodeSessions"] = { sessions: [makeSession({ info: { visited: [], modules: [played] } })] };
  const question = (id: string) => ({ id, question: `Q ${id}`, answer: `A ${id}`, fits: [], source_ref: null, audio: null });
  fake.answers["ai_creator.QuestionBankGetLive"] = { bank: { questions: [question("q1"), question("q2")] } } as Partial<Record<keyof QuestionBankResponse, object>>;
  await open();
  expect(slot("question").map(cellsOf)).toEqual([["Q q1", "A q1", "1", "100%"], ["Q q2", "A q2", "0", "—"]]);
});

it("copies the code and the student's link of this environment", async () => {
  await open();
  click(get("[data-slot=copy-code]", HTMLElement));
  click(get("[data-slot=copy-link]", HTMLElement));
  expect(textOf(document.querySelector("header p"))).toMatch(/^localhost:\d+\/kids\/000123$/);
  expect(mock.write.mock.calls).toEqual([["000123", "Code copied"], [expect.stringMatching(/^http:\/\/localhost:\d+\/kids\/000123$/), "Link copied"]]);
});

it("saves the sessions as an Excel file", async () => {
  await open();
  click(byText("Export to Excel"));
  expect(mock.download).toHaveBeenCalledWith("Class-A_000123_My-JIG.xlsx", "blob:1");
  const file = blobs[0];
  if (file === undefined) throw new Error("no file");
  expect((await excelCellsOf(file)).map(([name]) => name)).toEqual(["Student Name", "Dana"]);
});

it("opens the preview and the QR code, and has the QR code and the export off until everything has loaded", async () => {
  fake.answers["jig.codes.GetJigCode"] = () => new Promise(() => undefined);
  await open();
  const isOff = (label: string): string | undefined => byText(label).closest<HTMLElement>("[data-disabled]")?.dataset["disabled"];
  expect([isOff("Show QR code"), isOff("Export to Excel")]).toEqual(["", ""]);
  click(byText("Show QR code"));
  expect(document.querySelector("dialog")).toBeNull();
  unmountAll();

  fake.answers["jig.codes.GetJigCode"] = makeCode();
  await open();
  click(byText("Show QR code"));
  expect(document.querySelector("dialog")).not.toBeNull();
  click(get("dialog", HTMLElement).querySelector<HTMLElement>('[data-component="FaButton"]') ?? document.body);
  expect(document.querySelector("dialog")).toBeNull();
  click(byText("Preview JIG"));
  click(get("b", HTMLElement));
  expect(document.querySelector("b")).toBeNull();
});

it("scrolls the table sideways while the mouse pulls its head, and not from its rows", async () => {
  await open();
  const table = get("[data-slot=table]", HTMLElement);
  const move = (movementX: number): void => {
    window.dispatchEvent(Object.assign(new Event("pointermove"), { movementX }));
  };
  table.scrollLeft = 50;
  get("[data-slot=session] div", HTMLElement).dispatchEvent(new Event("pointerdown", { bubbles: true }));
  move(5);
  expect(table.scrollLeft).toBe(50);
  get("[data-slot=table-header] div", HTMLElement).dispatchEvent(new Event("pointerdown", { bubbles: true }));
  move(10);
  expect(table.scrollLeft).toBe(40);
  window.dispatchEvent(new Event("pointerup"));
  move(10);
  expect(table.scrollLeft).toBe(40);
});

it("shows a play without a record with empty cells, beside the others", async () => {
  fake.answers["jig.codes.JigCodeSessions"] = { sessions: [makeSession({ info: null }), makeSession()] };
  await open();
  expect(slot("session").map((row) => cellsOf(row).slice(4))).toEqual([["", "", "", "—"], ["", "1.5|3", "0.55|1", "51%2.05|4"]]);
});

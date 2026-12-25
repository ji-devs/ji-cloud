import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ImageAiSession } from "../../../../../../contract/index";
import { get, mount, stubBrowser } from "../../../../../../ui/overlay/testing";
import { Answer, buttonOf, cleanUp, startServer, takeSent, type FakeServer } from "../../../../users/testing";
import { bodyOf, makeImage, makeRun, makeSession, makeVariation, named, partOf, textOf, textsOf, tick, type, uuid } from "../../../testing";
import { createEditableImage, createMetaState, type MetaState } from "../../state";
import { MAX_POLLS, POLL_MS } from "./actions";
import { ImageMetaSectionAiEdit } from "./ai-edit";

const SESSION = `/v1/image/${uuid(1)}/ai-edit/session/${uuid(600)}`;
const [GET, SEND] = [`GET ${SESSION}`, `POST ${SESSION}/message`];
const V1 = makeVariation(1);
const EDITED = makeSession({ variations: [makeVariation(0), V1], current_variation_id: V1.id, runs: [makeRun(1, { result_variation_ids: [V1.id] })], spend_micro_usd: 35_000 });

let server: FakeServer;
let meta: MetaState;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  stubBrowser();
  server = startServer();
  window.history.replaceState(null, "", "/admin/image-meta");
  for (const kind of ["error", "warn"] as const) vi.spyOn(console, kind).mockImplementation(() => undefined);
});
afterEach(() => {
  cleanUp();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Lets `ms` pass, with the answers that come meanwhile. */
async function pass(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  for (let turn = 0; turn < 4; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
    await vi.advanceTimersByTimeAsync(0);
    flush();
  }
}
async function press(element: Element): Promise<void> {
  if (!(element instanceof HTMLElement)) throw new Error("nothing to click");
  element.click();
  await pass();
}
async function open(session: unknown, size: "Sticker" | "Canvas" = "Sticker"): Promise<void> {
  server.answers = { ...server.answers, [GET]: session };
  meta = createMetaState(uuid(1), false);
  meta.section.set("ai-edit");
  mount(() => <ImageMetaSectionAiEdit meta={meta} image={createEditableImage(makeImage(1, { size }))} sessionId={uuid(600)} />);
  await pass();
}
const bubbles = (): string[] => textsOf('[data-component="ImageAiEditBubble"]').slice(1);
const field = (): HTMLTextAreaElement => get('[data-testid="aiBoundary.workspaceInput"]', HTMLTextAreaElement);
async function say(text: string): Promise<void> {
  type(field(), text);
  await press(buttonOf("Send"));
}
const tiles = (): string[] => textsOf('[data-testid="aiBoundary.version"]');
const tile = (at: number): HTMLElement => {
  const found = document.querySelectorAll<HTMLElement>('[data-testid="aiBoundary.version"]')[at];
  if (found === undefined) throw new Error(`no version ${at}`);
  return found;
};
const canvas = (): string => textOf(partOf("ImageAiEditCanvas"));
const isDisabled = (text: string, root?: HTMLElement): boolean => get("button", HTMLButtonElement, named("ButtonRect", text, root)).disabled;
/** An answer that waits until it is let go. */
function held(status: number, body: unknown): { answer: Answer; release: () => void } {
  let release = (): void => undefined;
  const after = new Promise<void>((resolve) => { release = resolve; });
  return { answer: new Answer(status, body, after), release };
}

it("a fresh copy greets, offers examples and cannot be saved", async () => {
  await open(makeSession());
  expect([textsOf('[data-testid="aiBoundary.workspaceStatus"]'), canvas(), tiles()]).toEqual([["Showing Source · 0 versions"], "Source", ["🔒 Source"]]);
  expect(textOf(partOf("ImageMetaSectionAiEdit"))).toContain("You're editing a copy of 'Image 1'. The original image, and any jig that uses it, is never changed.");
  expect([isDisabled("Send"), isDisabled("Save as new image…")]).toEqual([true, true]);
  await press(buttonOf("Make the colors brighter"));
  expect([field().value, isDisabled("Send")]).toEqual(["Make the colors brighter", false]);
});

it("an answer that is no session goes back to the summary", async () => {
  await open({});
  expect([meta.sessionId.get(), meta.section.get()]).toEqual([null, "summary"]);
});

it("a session that does not load goes back to the summary", async () => {
  await open(new Answer(404, {}));
  expect(meta.section.get()).toBe("summary");
});

it("a message: its run is polled, the canvas is busy, then the answer and the new version show", async () => {
  await open(makeSession());
  const answer = held(200, { run: EDITED.runs[0], session: EDITED });
  server.answers[SEND] = answer.answer;
  takeSent(server);
  await say(" make it green ");
  expect([takeSent(server), bubbles(), field().value, canvas(), isDisabled("Send")]).toEqual([
    [`${SEND} {"text":"make it green","base_variation_id":"${uuid(400)}"}`],
    ["make it green", "ThinkingCancel"],
    "",
    "Working out the changeSource",
    true,
  ]);
  server.answers[GET] = makeSession({ runs: [makeRun(1, { status: "Running", status_text: "Generating the new image…" })] });
  await pass(POLL_MS - 100);
  expect(takeSent(server)).toEqual([]);
  await pass(100);
  expect([takeSent(server), bubbles(), canvas()]).toEqual([[GET], ["make it green", "Generating the new imageCancel"], "Generating the new imageSource"]);
  answer.release();
  await pass();
  expect([bubbles(), tiles(), canvas(), textOf(partOf("ImageAiEditChat"))]).toEqual([["message 1", "answer 1"], ["🔒 Source", "Version 1 Continue from this versionDownload PNGRemove version…"], "Version 1", expect.stringContaining("This session: $0.035")]);
  expect(textsOf('[data-slot="chips"]')).toEqual(["Your next change builds on Version 1"]);
  takeSent(server);
  await pass(POLL_MS * 3);
  expect(takeSent(server)).toEqual([]);
});

it("Enter sends, shift+Enter does not, and nothing goes while an answer is awaited", async () => {
  await open(makeSession());
  server.answers[SEND] = held(200, {}).answer;
  takeSent(server);
  const press = (shiftKey: boolean): boolean => field().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", shiftKey, bubbles: true, cancelable: true }));
  type(field(), "bluer");
  expect(press(true)).toBe(true);
  await pass();
  expect(takeSent(server)).toEqual([]);
  expect(press(false)).toBe(false);
  await pass();
  type(field(), "again");
  press(false);
  await pass();
  expect(takeSent(server).length).toBe(1);
});

it("Cancel before the run is known is sent once it is", async () => {
  await open(makeSession());
  server.answers[SEND] = held(200, {}).answer;
  await say("bluer");
  await press(buttonOf("Cancel"));
  expect(bubbles()[1]).toBe("CancellingCancel");
  takeSent(server);
  server.answers[GET] = makeSession({ runs: [makeRun(1, { status: "Running", status_text: "Reading" })] });
  await pass(POLL_MS);
  expect([takeSent(server), bubbles()[1]]).toEqual([[GET, `POST ${SESSION}/run/${uuid(501)}/cancel`], "CancellingCancel"]);
});

it.each([
  [409, "The assistant is still working on another message in this copy. Wait for it, then send again."],
  [400, "That message couldn't be sent: check the text, then try again."],
  [502, "The message couldn't be sent (error 502). Try again."],
])("a message refused with %i comes back into the field with the reason", async (status, reason) => {
  await open(makeSession());
  server.answers[SEND] = new Answer(status, {});
  takeSent(server);
  await say("bluer");
  expect([field().value, bubbles(), takeSent(server).at(-1)]).toEqual(["bluer", [reason], GET]);
});

it("a lost connection waits for the run's end, and gives up after the last poll", async () => {
  await open(makeSession());
  server.answers[GET] = makeSession({ runs: [makeRun(1, { status: "Running" })] });
  await say("bluer");
  await pass(POLL_MS * 2);
  expect(isDisabled("Send")).toBe(true);
  server.answers[GET] = EDITED;
  await pass(POLL_MS);
  expect(bubbles()).toEqual(["message 1", "answer 1"]);

  server.answers[GET] = makeSession({ runs: [makeRun(1, { status: "Running" })] });
  await say("redder");
  for (let poll = 0; poll < MAX_POLLS - 1; poll += 1) await pass(POLL_MS);
  expect(bubbles().at(-1)).toBe("ThinkingCancel");
  await pass(POLL_MS);
  expect(bubbles().at(-1)).toBe("Lost touch with the assistant. Reload the page to see how the turn ended.");
});

it("a run that was already running is watched to its end, and can be cancelled", async () => {
  await open(makeSession({ runs: [makeRun(1, { status: "Running", status_text: "Reading…" })] }));
  expect(bubbles()).toEqual(["message 1", "ReadingCancel"]);
  server.answers[`POST ${SESSION}/run/${uuid(501)}/cancel`] = null;
  takeSent(server);
  await press(buttonOf("Cancel"));
  server.answers[GET] = makeSession({ runs: [makeRun(1, { status: "Cancelled", cost_micro_usd: 130_000 })] });
  await pass(POLL_MS);
  expect([bubbles(), takeSent(server)[0]]).toEqual([["message 1", "Cancelled. This turn cost $0.13."], `POST ${SESSION}/run/${uuid(501)}/cancel`]);
  takeSent(server);
  await pass(POLL_MS * 2);
  expect(takeSent(server)).toEqual([]);
});

it("draws what is new in a polled answer, also when it cost nothing", async () => {
  const running = (status_text: string) => makeRun(1, { status: "Running", status_text });
  await open(makeSession({ runs: [running("Reading…")] }));
  server.answers[GET] = makeSession({ runs: [running("Drawing…")] });
  await pass(POLL_MS);
  expect(bubbles()).toEqual(["message 1", "DrawingCancel"]);
});

it("a message that never arrived comes back into the field", async () => {
  await open(EDITED);
  await say("bluer");
  await pass(POLL_MS);
  expect([field().value, bubbles().at(-1), isDisabled("Send")]).toEqual(["bluer", "The message didn’t reach the assistant. Check your connection, then send it again.", false]);
});

it("a 200 that is no answer to the message is an error like any other", async () => {
  await open(makeSession());
  server.answers[SEND] = {};
  await say("make it green");
  expect([bubbles(), field().value]).toEqual([["The message couldn't be sent (error 200). Try again."], "make it green"]);
});

it("a failed run says what it cost; only the last one offers Try again; its details open", async () => {
  const call = { service: "gemini", operation: "edit", summary: "Edited", cost_micro_usd: 1, prompt: "greener" };
  await open({ ...EDITED, runs: [makeRun(1, { status: "Failed", error: "No luck." }), makeRun(2, { status: "Failed", service_calls: [call], base_variation_id: uuid(400) })] });
  expect(bubbles()).toEqual(["message 1", "No luck. Nothing was charged.", "message 2", "Something went wrong. Nothing was charged.See detailsTry again"]);
  const link = [...document.querySelectorAll('[data-slot="lines"] span')][0];
  if (link === undefined) throw new Error("no details");
  await press(link);
  expect(textsOf('[data-slot="lines"]')).toEqual(["Hide detailsEdited Instruction: greener"]);
  server.answers[SEND] = held(200, {}).answer;
  takeSent(server);
  type(field(), "a draft");
  await press(buttonOf("Try again"));
  // On the version it built on, not on the current one.
  expect([takeSent(server), field().value]).toEqual([[`${SEND} {"text":"message 2","base_variation_id":"${uuid(400)}"}`], "a draft"]);
});

it("a version: made current by a click, removed after a question", async () => {
  await open(EDITED);
  takeSent(server);
  await press(tile(1));
  expect(takeSent(server)).toEqual([]);
  server.answers[`PATCH ${SESSION}/current`] = null;
  server.answers[`DELETE ${SESSION}/variation/${V1.id}`] = null;
  await press(tile(0));
  expect(takeSent(server)).toEqual([`PATCH ${SESSION}/current {"variation_id":"${uuid(400)}"}`, GET]);
  await press(named("MenuLine", "Remove version…"));
  expect([takeSent(server), textOf(partOf("ModalConfirm"))]).toEqual([[], expect.stringContaining("This version is removed from the copy")]);
  server.answers[GET] = makeSession();
  await press(buttonOf("Yes, remove"));
  expect([takeSent(server), tiles()]).toEqual([[`DELETE ${SESSION}/variation/${V1.id}`, GET], ["🔒 Source"]]);
});

it("pictures keep their first address until one fails to load; the download has the newest", async () => {
  await open(EDITED);
  const download = (): string => get("a", HTMLAnchorElement, tile(1)).href;
  const picture = (): string => get("img", HTMLImageElement, partOf("ImageAiEditCanvas")).src;
  const renewed: ImageAiSession = { ...EDITED, variations: EDITED.variations.map((each) => ({ ...each, url: `${each.url}?new`, download_url: `${each.url}?fresh` })) };
  server.answers[GET] = renewed;
  server.answers[`PATCH ${SESSION}/current`] = null;
  await press(tile(0));
  expect([picture(), download()]).toEqual(["https://pictures.test/1.png", "https://pictures.test/1.png?fresh"]);
  get("img", HTMLImageElement, partOf("ImageAiEditCanvas")).dispatchEvent(new Event("error"));
  await pass();
  expect(picture()).toBe("https://pictures.test/1.png?new");
});

it("a picture that stays broken asks once, and does not move the chat", async () => {
  await open(EDITED);
  takeSent(server);
  const bubble = document.querySelector('[data-component="ImageAiEditBubble"]');
  for (let turn = 0; turn < 3; turn += 1) {
    get("img", HTMLImageElement, tile(1)).dispatchEvent(new Event("error"));
    await pass();
  }
  expect([takeSent(server), bubble?.isConnected]).toEqual([[GET], true]);
});

it("the open menu of a version stays when something new is drawn", async () => {
  await open({ ...EDITED, runs: [makeRun(1, { status: "Running" })] });
  const menu = tile(1).querySelector('[data-component="MenuKebab"]');
  server.answers[GET] = { ...EDITED, runs: [makeRun(1)] };
  await pass(POLL_MS);
  expect([bubbles().at(-1), menu?.isConnected]).toEqual(["answer 1", true]);
});

it("a version that cannot be made current or removed is told", async () => {
  await open(EDITED);
  await press(tile(0));
  expect(bubbles().at(-1)).toBe("Couldn’t switch to that version. Try again.");
  await press(named("MenuLine", "Remove version…"));
  await press(buttonOf("Yes, remove"));
  expect([bubbles().at(-1), tiles().length]).toEqual(["The version couldn’t be removed. Try again.", 2]);
});

it("discards after a question; a failure stays with a notice", async () => {
  await open(EDITED);
  await press(buttonOf("Discard copy…"));
  await press(buttonOf("Keep it"));
  await press(buttonOf("Discard copy…"));
  await press(buttonOf("Yes, discard"));
  expect([bubbles().at(-1), meta.section.get()]).toEqual(["The copy couldn't be discarded. Try again.", "ai-edit"]);
  server.answers[`DELETE ${SESSION}`] = null;
  await press(buttonOf("Discard copy…"));
  await press(buttonOf("Yes, discard"));
  expect(meta.section.get()).toBe("summary");
});

it("saves the version as a new image with what is ticked, and warns of a sticker without transparency", async () => {
  await open({ ...EDITED, variations: [makeVariation(0), { ...V1, has_alpha: false }] });
  await press(buttonOf("Save as new image…"));
  const dialog = (): HTMLElement => partOf("ImageAiEditSave");
  const name = (): HTMLInputElement => get('[data-testid="aiBoundary.saveName"]', HTMLInputElement);
  expect([name().value, textOf(dialog()).includes("This is a sticker"), textsOf('[data-testid="aiBoundary.saveCheck"]')]).toEqual([
    "Image 1 – AI copy",
    true,
    ["Description", "Styles & age ranges", "Categories", "Tags (internal)", "Premium"],
  ]);
  type(name(), "  ");
  expect(isDisabled("Save as new image", dialog())).toBe(true);
  type(name(), " Green ");
  tick("Categories");
  takeSent(server);
  const refused = held(500, {});
  server.answers[`POST ${SESSION}/save`] = refused.answer;
  await press(buttonOf("Save as new image", dialog()));
  expect([isDisabled("Cancel", dialog()), isDisabled("Saving…", dialog())]).toEqual([true, true]);
  refused.release();
  await pass();
  const sent = takeSent(server);
  expect([sent.length, bodyOf(sent[0])]).toEqual([
    1,
    { variation_id: V1.id, name: "Green", copy_description: true, copy_styles_age_ranges: true, copy_categories: false, copy_tags: true, copy_premium: true },
  ]);
  expect([document.querySelector('[data-component="ImageAiEditSave"]'), bubbles().at(-1)]).toEqual([null, "The new image couldn't be saved. Try again."]);
  server.answers[`POST ${SESSION}/save`] = {};
  await press(buttonOf("Save as new image…"));
  await press(buttonOf("Save as new image", dialog()));
  expect([window.location.pathname, bubbles().at(-1)]).toEqual(["/admin/image-meta", "The new image couldn't be saved. Try again."]);
  server.answers[`POST ${SESSION}/save`] = { id: uuid(9) };
  await press(buttonOf("Save as new image…"));
  await press(buttonOf("Save as new image", dialog()));
  expect(window.location.pathname).toBe(`/admin/image-meta/${uuid(9)}/true`);
});

// When a card opens a student's JIG, with which pass, and what is there instead.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fixtures } from "../../contract/index";
import { mount, stubBrowser, unmountAll } from "../overlay/testing";
import { FirstScreen } from "./first-screen";
import { stubNearness, type Watched } from "./testing";

const { jigResponse } = fixtures;
const ID = jigResponse.id;
const ACTIVITY = jigResponse.jigData.modules[0];
const PLAY_URL = `https://sandbox.jigzi.org/asset/play/jig/${ID}?is_student=true&sig=abc#pass=P1`;

let cards: Watched[];
let sent: Request[];
let answer: Response | Error;
const playUrl = vi.fn<() => Promise<string | undefined>>();

beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
  cards = stubNearness();
  sent = [];
  answer = new Response(JSON.stringify(jigResponse));
  playUrl.mockReset();
  playUrl.mockResolvedValue(PLAY_URL);
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push(new Request(input, init));
    return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
  });
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

const frame = (): HTMLIFrameElement | null => document.querySelector("iframe");
async function pass(ms = 0): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}
/** The card comes near the screen, or leaves it, and what it asks for is answered. */
async function move(isNear: boolean): Promise<void> {
  for (const card of cards) card.move(isNear);
  await pass();
}
function open(): void {
  mount(() => (
    <div id="card">
      <FirstScreen id={ID} kind="Memory" playUrl={playUrl} />
    </div>
  ));
}

it("opens the JIG's activity with its pass once the card is near the screen", async () => {
  open();
  expect([cards.length, cards[0]?.element.id, cards[0]?.options?.rootMargin]).toEqual([1, "card", "200px"]);
  await move(false);
  expect([playUrl.mock.calls.length, sent.length, frame()]).toEqual([0, 0, null]);
  await move(true);
  expect(sent).toHaveLength(1);
  const [request] = sent;
  expect([request?.method, request?.headers.get("x-jig-pass"), request?.credentials]).toEqual(["GET", "P1", "same-origin"]);
  expect(request?.url).toMatch(new RegExp(`/v1/jig/${ID}/draft$`));
  const url = new URL(frame()?.src ?? "");
  expect(url.pathname).toBe(`/module/memory/play/jig/${ID}/${ACTIVITY?.id ?? ""}`);
  expect(Object.fromEntries(url.searchParams)).toEqual({ draft_or_live: "draft", screenshot: "true", is_student: "true" });
  expect(url.hash).toBe("#pass=P1");
  expect([frame()?.getAttribute("aria-hidden"), frame()?.tabIndex, document.querySelector("#card img")?.getAttribute("src")]).toEqual(["true", -1, expect.stringContaining("/memory.svg") as unknown]);
});

it("is there only while the card is near, and asks only once", async () => {
  open();
  await move(true);
  const src = frame()?.src;
  await move(false);
  expect(frame()).toBeNull();
  await move(true);
  expect([frame()?.src, playUrl.mock.calls.length, sent.length]).toEqual([src, 1, 1]);
});

it("is shown one second after its own activity says that it is drawn", async () => {
  open();
  await move(true);
  const say = (source: MessageEventSource | null | undefined): void => void window.dispatchEvent(new MessageEvent("message", { source: source ?? null }));
  say(window);
  say(null);
  await pass(2_000);
  expect(frame()?.style.opacity).toBe("0");
  say(frame()?.contentWindow);
  await pass(999);
  expect(frame()?.style.opacity).toBe("0");
  await pass(1);
  expect(frame()?.style.opacity).toBe("1");
});

it.each([
  ["the player's address is refused", () => { playUrl.mockResolvedValue(undefined); }, 0],
  ["the address has no pass", () => { playUrl.mockResolvedValue(PLAY_URL.replace(/#.*/, "")); }, 0],
  ["the pass is refused", () => { answer = new Response("{}", { status: 403 }); }, 1],
  ["there is no connection", () => { answer = new TypeError("offline"); }, 1],
  ["the JIG has no activity", () => { answer = new Response(JSON.stringify({ ...jigResponse, jigData: { ...jigResponse.jigData, modules: [] } })); }, 1],
] satisfies [string, () => void, number][])("keeps the picture of the activity when %s", async (_name, make, requests) => {
  make();
  open();
  await move(true);
  await move(false);
  await move(true);
  expect([sent.length, frame(), playUrl.mock.calls.length, document.querySelectorAll("#card img").length]).toEqual([requests, null, 1, 1]);
});

it("stops when the card goes away", async () => {
  let give: (url: string) => void = () => undefined;
  playUrl.mockReturnValue(new Promise((resolve) => (give = resolve)));
  open();
  await move(true);
  unmountAll();
  expect(cards[0]?.isStopped).toBe(true);
  give(PLAY_URL);
  await pass();
  expect(sent).toHaveLength(0);
});

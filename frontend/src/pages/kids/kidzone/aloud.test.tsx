// Reading aloud, listening to a recording, and a browser that cannot speak.
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../lib/mutable";
import { mount, unmountAll } from "../../../ui/overlay/testing";
import { find, id, press, queryAll, stubKidsBrowser } from "../testing";
import { ListenButton } from "./listen-button";
import { Said } from "./said";
import { Swap } from "./swap";

const ENGLISH = { lang: "en-US", localService: true };
const HEBREW = { lang: "he-IL", localService: true };
const REMOTE = { lang: "en-GB", localService: false };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  unmountAll();
  vi.unstubAllGlobals();
});
async function forward(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  flush();
}
const isShown = (): boolean => find('[aria-label="Read this aloud"]').style.display !== "none";
const say = (words: string): void => {
  mount(() => (
    <Swap value={{}}>
      {() => (
        <Said words={() => words}>
          <h2>Title</h2>
        </Said>
      )}
    </Swap>
  ));
};

it("reads a sentence at a time, each with a voice of its own language", async () => {
  const { spoken, cancel } = stubKidsBrowser([REMOTE, ENGLISH, HEBREW]);
  say("Play the JIG. שחקו במשחק! Good luck\n");
  // Still there when a window around it opens, so that it takes the focus; gone before anything is painted.
  expect(isShown()).toBe(true);
  await Promise.resolve();
  flush();
  expect(isShown()).toBe(false);
  await forward(0);
  expect(isShown()).toBe(true);
  press("Read this aloud");
  expect([spoken, cancel.mock.calls.length]).toEqual([["en-US: Play the jig.", "he-IL: שחקו במשחק!", "en-US: Good luck"], 1]);
  unmountAll();
  expect(cancel).toHaveBeenCalledTimes(2);
});

it("leaves out what it has no voice for", async () => {
  const { spoken } = stubKidsBrowser([ENGLISH]);
  say("Play. שחקו! Good luck");
  await forward(0);
  press("Read this aloud");
  expect(spoken).toEqual(["en-US: Play.", "en-US: Good luck"]);
});

it("never uses a voice of another company", async () => {
  stubKidsBrowser([REMOTE]);
  say("Play.");
  await forward(10_000);
  expect(isShown()).toBe(false);
});

it("waits five seconds for the voices", async () => {
  const voices: (typeof ENGLISH)[] = [];
  stubKidsBrowser(voices);
  say("Play.");
  await forward(1999);
  voices.push(ENGLISH);
  expect(isShown()).toBe(false);
  await forward(1);
  expect(isShown()).toBe(true);
  unmountAll();
  voices.pop();
  say("Play.");
  await forward(5000);
  voices.push(ENGLISH);
  await forward(60_000);
  expect(isShown()).toBe(false);
});

it("plays a recording, stops it, and says when it cannot", () => {
  const { cancel } = stubKidsBrowser();
  mount(() => <ListenButton audio={{ id: id(40), lib: "User" }} />);
  const audios = (): (string | null)[] => queryAll("audio").map((audio) => audio.getAttribute("src"));
  expect(audios()).toEqual([]);
  press("Listen");
  expect(audios()).toEqual([expect.stringMatching(new RegExp(`/media/user/${id(40)}/audio\\.mp3$`))]);
  expect([find("audio").hasAttribute("autoplay"), cancel.mock.calls.length]).toEqual([true, 1]);
  press("Stop");
  expect(audios()).toEqual([]);
  press("Listen");
  find("audio").dispatchEvent(new Event("ended"));
  flush();
  expect([audios(), find('[role="status"]').textContent]).toEqual([[], ""]);
  press("Listen");
  find("audio").dispatchEvent(new Event("error"));
  flush();
  expect([audios(), find('[role="status"]').textContent]).toEqual([[], "It can’t play right now. Try again soon."]);
  press("Listen");
  expect(find('[role="status"]').textContent).toBe("");
});

it("goes on in a browser that cannot speak", () => {
  stubKidsBrowser();
  vi.stubGlobal("speechSynthesis", undefined);
  const shown = createMutable({ at: 1 });
  mount(() => <Swap value={shown.signal()}>{({ at }) => (at === 1 ? <Said words={() => "x"}>one</Said> : <i>two</i>)}</Swap>);
  shown.set({ at: 2 });
  flush();
  expect(document.body.textContent.trim()).toBe("two");
});

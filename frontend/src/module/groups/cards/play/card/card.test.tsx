import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import type { CardsCard } from "../../../../../contract/index";
import { audioMixer, type AudioHandle } from "../../../../../lib/audio";
import { onCapture } from "../../../../../lib/listen";
import { getCardFontSize } from "../../lookup";
import { PlayCard, type PlayCardProps } from "./card";
import { SIZE_ID } from "./common";
import { EmptyCard } from "./empty";

vi.mock(import("../../../../../lib/audio"), { spy: true });

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

const text = (value: string, audio: CardsCard["audio"] = null): CardsCard => ({ audio, card_content: { Text: value } });
const image = (id: string | null): CardsCard => ({ audio: null, card_content: { Image: id === null ? null : { id, lib: "User", kind: "png" } } });
const AUDIO = { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" } as const;

function mount(view: () => JSX.Element): HTMLElement {
  dispose = render(view, document.body);
  flush();
  const root = document.body.firstElementChild;
  if (!(root instanceof HTMLElement)) throw new Error("no root");
  return root;
}
const card = (props: Partial<PlayCardProps> = {}): JSX.Element => <PlayCard card={text("hello")} themeId="Chalkboard" mode="Lettering" side="left" size="Memory" {...props} />;

it("shows its text at the size for its length, or for the given longest text", () => {
  const span = (root: HTMLElement): HTMLElement | null => root.querySelector('[data-testid="cards.cardText"] > span');
  const own = span(mount(() => card()));
  expect(own?.textContent).toBe("hello");
  const rem = (size: string | undefined): number => Number.parseFloat(size ?? "");
  expect(rem(own?.style.fontSize)).toBe(rem(getCardFontSize(5, "Memory")));
  dispose?.();
  expect(rem(span(mount(() => card({ cardTextLen: 20 })))?.style.fontSize)).toBe(rem(getCardFontSize(20, "Memory")));
});

it("shows its image, or the empty image", () => {
  const picture = (root: HTMLElement): HTMLElement | null => root.querySelector('[data-testid="cards.cardImage"]');
  expect(picture(mount(() => card({ card: image(AUDIO.id) })))?.dataset["imageId"]).toBe(AUDIO.id);
  dispose?.();
  expect(picture(mount(() => card({ card: image(null) })))?.dataset["path"]).toBe("core/_common/image-empty.svg");
});

it("reflects side, size, flipped and transform; the caller's style wins", () => {
  const [flipped, setFlipped] = createSignal(false);
  const root = mount(() => card({ side: "right", flipped: flipped(), host: { style: { visibility: "hidden" } } }));
  expect([root.dataset["side"], root.dataset["size"], root.hasAttribute("data-flipped"), root.hasAttribute("data-has-transform")]).toEqual(["right", "memory", false, false]);
  expect([root.style.visibility, root.style.display]).toEqual(["hidden", "block"]);
  dispose?.();
  const live = mount(() => (
    <PlayCard card={text("a")} themeId="Blank" mode="Lettering" side="left" size="Flashcards" flipped={flipped()} transparent hidden hasTransform />
  ));
  setFlipped(true);
  flush();
  expect(live.hasAttribute("data-flipped")).toBe(true);
  expect(live.hasAttribute("data-has-transform")).toBe(true);
  expect([live.style.visibility, live.style.display]).toEqual(["hidden", "none"]);
});

it("flipOnHover turns the card over while the pointer is on it", () => {
  const root = mount(() => card({ flipOnHover: true }));
  root.dispatchEvent(new MouseEvent("mouseenter"));
  flush();
  expect(root.hasAttribute("data-flipped")).toBe(true);
  root.dispatchEvent(new MouseEvent("mouseleave"));
  flush();
  expect(root.hasAttribute("data-flipped")).toBe(false);
});

it("a click plays the card's audio into the slot; a card without audio empties it", () => {
  const handle: AudioHandle = { id: "1", play: vi.fn(), pause: vi.fn(), drop: vi.fn() };
  vi.mocked(audioMixer.play).mockReturnValue(handle);
  const set = vi.fn();
  mount(() => card({ card: text("a", AUDIO), playAudioOnClick: { set } })).click();
  expect(set).toHaveBeenLastCalledWith(handle);
  expect(vi.mocked(audioMixer.play).mock.calls[0]?.[0].url).toContain(AUDIO.id);
  dispose?.();
  mount(() => card({ playAudioOnClick: { set } })).click();
  expect(set).toHaveBeenLastCalledWith(undefined);
  expect(audioMixer.play).toHaveBeenCalledTimes(1);
});

it("runs the caller's click before the audio, and the caller's hover listeners beside its own", () => {
  const log: string[] = [];
  const add = (name: string) => () => {
    log.push(name);
  };
  const root = mount(() =>
    card({ flipOnHover: true, playAudioOnClick: { set: add("audio") }, host: { ref: onCapture("click", add("click")), onMouseEnter: add("enter"), onMouseLeave: [(data: string) => log.push(data), "leave"] } }),
  );
  root.click();
  root.dispatchEvent(new MouseEvent("mouseenter"));
  flush();
  expect(root.hasAttribute("data-flipped")).toBe(true);
  root.dispatchEvent(new MouseEvent("mouseleave"));
  flush();
  expect(root.hasAttribute("data-flipped")).toBe(false);
  expect(log).toEqual(["click", "audio", "enter", "leave"]);
});

it("the back is the theme's picture, or the back card", () => {
  expect(mount(() => card()).querySelectorAll('[data-testid="cards.cardText"]')).toHaveLength(1);
  dispose?.();
  const texts = [...mount(() => card({ backCard: text("back") })).querySelectorAll('[data-testid="cards.cardText"]')];
  expect(texts.map((element) => [element.textContent, element.getAttribute("data-slot")])).toEqual([["hello", null], ["back", "backSideContent"]]);
});

it("the size ids are the ones the styles select on", () => {
  expect(SIZE_ID).toEqual({ Memory: "memory", Flashcards: "flashcards", QuizOption: "quiz-option", QuizTarget: "quiz-target", Matching: "matching" });
});

it("an empty card is a question mark or a translucent box", () => {
  const question = mount(() => <EmptyCard kind="question" themeId="Blank" size="Matching" active />);
  expect([question.dataset["kind"], question.hasAttribute("data-active"), question.querySelectorAll("svg")]).toMatchObject(["question", true, { length: 1 }]);
  dispose?.();
  const box = mount(() => <EmptyCard kind="translucent" themeId="Blank" size="Matching" />);
  expect([box.textContent, box.querySelector("svg")]).toEqual(["\u00a0", null]);
});

// Test support of the studio: opening it over a page that only counts its exits, and going through its steps.
import { createComponent, render } from "@solidjs/web";
import { flush } from "solid-js";
import { vi, type Mock } from "vitest";
import type { Body, ClassAgeRange, Image, ModuleKind, StudentJig } from "../../../contract/index";
import { button, id, press, queryAll, settle, type FakeApi } from "../testing";
import { createNewStudio, openStudio } from "./open-studio";
import type { Studio } from "./state";
import { StudioPage } from "./studio";

export const PICTURE_1: Image = { id: id(41), lib: "Global", kind: "png" };
export const PICTURE_2: Image = { id: id(42), lib: "User", kind: "png" };
export const RECORDING = { id: id(51), lib: "User" } as const;
export const JIG = id(61);

export const EVERY_ACTIVITY: readonly ModuleKind[] = ["Flashcards", "Matching", "Memory", "CardQuiz", "Poster", "TappingBoard", "FindAnswer", "DragDrop", "WordPuzzles", "Tracing"];

export interface Opened {
  readonly studio: Studio;
  readonly resume: Mock<() => void>;
  readonly resumeAfterShowing: Mock<() => void>;
  readonly leave: () => void;
}

const leaves: (() => void)[] = [];

/** For afterEach: takes away every studio that is still open. */
export function closeStudios(): void {
  for (const leave of leaves.splice(0)) leave();
  document.body.innerHTML = "";
}

function show(make: (exits: { resume: () => void; resumeAfterShowing: () => void }) => Studio): Opened {
  const exits = { resume: vi.fn<() => void>(), resumeAfterShowing: vi.fn<() => void>() };
  const studio = make(exits);
  const container = document.createElement("div");
  document.body.append(container);
  let isOpen = true;
  const dispose = render(() => createComponent(StudioPage, { studio }), container);
  flush();
  const leave = (): void => {
    if (!isOpen) return;
    isOpen = false;
    dispose();
    flush();
    container.remove();
  };
  leaves.push(leave);
  return { studio, ...exits, leave };
}

export function openNew(age: ClassAgeRange = "sevenToNine", titles: readonly string[] = [], modules: readonly ModuleKind[] = EVERY_ACTIVITY): Opened {
  const jigs = titles.map((title, at): StudentJigSummaryOf => ({
    id: id(70 + at),
    title,
    kind: "Memory",
    state: "draft",
    complete: true,
    updatedAt: "2026-01-01T00:00:00Z",
    feedback: [],
    familyToken: null,
  }));
  return show((exits) => createNewStudio(exits, age, { jigs, modules: [...modules], canCreate: true }));
}

type StudentJigSummaryOf = Parameters<typeof createNewStudio>[2]["jigs"][number];

export function openSaved(body: Body, jig: Partial<StudentJig> & Pick<StudentJig, "kind">, age: ClassAgeRange = "sevenToNine"): Opened {
  return show((exits) => openStudio(exits, age, { id: JIG, title: "Zoo", state: "draft", complete: true, updatedAt: "2026-01-01T00:00:00Z", feedback: [], familyToken: null, body, ...jig }));
}

/** Chooses the activity by the picture's button, whose text is its name and what it is. */
export function chooseActivity(name: string): void {
  const found = queryAll("ul button").find((element) => element.querySelector("strong")?.textContent === name);
  if (found === undefined) throw new Error(`no activity ${name}`);
  found.click();
  flush();
}

/** The title and body of the last request that saved a JIG. */
export function lastSaved(api: FakeApi): { title: string; body: Body } {
  const sent = api.sent.filter(({ to }) => to === "POST /v1/kids/jigs" || to.startsWith("PUT /v1/kids/jigs/")).at(-1);
  if (sent === undefined) throw new Error(`nothing saved: ${api.sent.map(({ to }) => to).join(" | ")}`);
  return sent.body as { title: string; body: Body };
}

/** What the server says to every request that goes well. */
export function answers(): FakeApi["replies"] {
  return {
    "POST /v1/kids/jigs": [201, { id: JIG }],
    [`PUT /v1/kids/jigs/${JIG}`]: [204],
    [`POST /v1/kids/jigs/${JIG}/submit`]: [204],
    [`POST /v1/kids/jigs/${JIG}/play`]: [200, { url: `http://localhost/asset/play/jig/${JIG}#pass=abc` }],
    "GET /v1/kids/pictures/library?q=&page=0": [200, { pictures: [PICTURE_1, PICTURE_2], pages: 1 }],
    "POST /v1/kids/recordings": [201, RECORDING],
  };
}

export function goToSay(): void {
  press("Next");
}

export const canGoOn = (): boolean => !button("Next").disabled;
export const headings = (): string => queryAll("h1, h2").map(({ textContent }) => textContent).join(" | ");
export const alertText = (): string => queryAll('main > section > [role="alert"]').map(({ textContent }) => textContent).join(" | ");

/** Every element is a box of 1000 by 500 at 100,50, for tests that point at the picture. */
export function stubSizes(): void {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 50, 1000, 500));
  Element.prototype.setPointerCapture = () => undefined;
}

export function point(target: Element, type: string, clientX: number, clientY: number): void {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX, clientY, pointerId: 1 }));
  flush();
}

/** Opens the picture window by a button and takes the picture with this number. */
export async function takePictureBy(name: string, number = 1): Promise<void> {
  press(name);
  await settle();
  press(`Picture ${number}`);
}

export const positions = (slot: "spot" | "thing"): string[] => queryAll(`[data-slot="${slot}"]`).map(({ style }) => `${style.left} ${style.top}`);

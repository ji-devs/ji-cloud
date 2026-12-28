// Test support of the KidZone pages: an API answered from a table, a class and a student, and finding things on the page.
import { flush } from "solid-js";
import { vi } from "vitest";
import type { ClassDoor, StudentGivenJig, StudentJigSummary, StudentMe } from "../../contract/index";
import { stubNearness, type Watched } from "../../ui/kidzone/testing";
import { stubBrowser } from "../../ui/overlay/testing";

export const id = (at: number): string => `00000000-0000-4000-8000-${String(at).padStart(12, "0")}`;

export interface Sent {
  /** "POST /v1/kids/code". */
  readonly to: string;
  readonly body: unknown;
  readonly credentials: string;
  readonly csrf: string | null;
}

/** The status and body of an answer, or the error of a request that is never sent. */
export type Reply = readonly [status: number, body?: unknown] | Error | Promise<readonly [status: number, body?: unknown]>;

export interface FakeApi {
  readonly sent: Sent[];
  /** By "METHOD path"; a list gives one reply after the other and stays at the last. Without one the answer is 404. */
  replies: Record<string, Reply | Reply[]>;
}

/** Answers fetch from a table until the test ends (unstubGlobals). */
export function fakeApi(): FakeApi {
  const fake: FakeApi = { sent: [], replies: {} };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { pathname, search } = new URL(request.url);
    const to = `${request.method} ${pathname}${search}`;
    const text = await request.text();
    fake.sent.push({ to, body: text === "" ? undefined : (JSON.parse(text) as unknown), credentials: request.credentials, csrf: request.headers.get("X-CSRF") });
    const found = fake.replies[to];
    const reply = Array.isArray(found) && !(typeof found[0] === "number") ? ((found.length > 1 ? found.shift() : found[0]) as Reply) : (found as Reply | undefined);
    if (reply instanceof Error) throw reply;
    const [status, body] = reply === undefined ? [404, {}] : await reply;
    const hasNoBody = status === 204 || body === undefined;
    return new Response(hasNoBody ? null : typeof body === "string" ? body : JSON.stringify(body), { status });
  });
  return fake;
}

// Never starts again: the page keeps its object URLs from test to test.
let urls = 0;

/** What jsdom has not: dialogs, object URLs and a voice. */
export function stubKidsBrowser(voices: readonly Pick<SpeechSynthesisVoice, "lang" | "localService">[] = []): { spoken: string[]; cancel: ReturnType<typeof vi.fn>; near: Watched[] } {
  stubBrowser();
  const near = stubNearness();
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
  URL.createObjectURL = () => `blob:${(urls += 1)}`;
  const spoken: string[] = [];
  const cancel = vi.fn();
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    lang = "";
    voice: unknown = null;
    constructor(readonly text: string) {}
  });
  vi.stubGlobal("speechSynthesis", { getVoices: () => voices, cancel, speak: ({ text, lang }: { text: string; lang: string }) => spoken.push(`${lang}: ${text}`) });
  return { spoken, cancel, near };
}

export async function settle(ms = 5): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  flush();
}

export const queryAll = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];

export function find<T extends Element = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

/** The name of a button as the tests look for it: its label, or its text without the white space of its icon. */
const nameOf = (button: HTMLElement): string => button.getAttribute("aria-label") ?? button.textContent.trim();

export function button(name: string): HTMLButtonElement {
  const found = queryAll("button").find((element) => nameOf(element) === name);
  if (!(found instanceof HTMLButtonElement)) throw new Error(`no button ${name}: ${queryAll("button").map(nameOf).join(" | ")}`);
  return found;
}

export const hasButton = (name: string): boolean => queryAll("button").some((element) => nameOf(element) === name);

export function press(name: string): void {
  button(name).click();
  flush();
}

export function type(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

/** Keys on the keyboard, one after the other. */
export function keys(...names: string[]): void {
  for (const key of names) window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  flush();
}

export function paste(text: string): void {
  const event = new Event("paste");
  Object.defineProperty(event, "clipboardData", { value: { getData: () => text } });
  window.dispatchEvent(event);
  flush();
}

export const boxes = (): string => queryAll('[role="status"] > span').map((box) => (box.textContent === "" ? "_" : box.textContent)).join("");
export const padError = (): string => find('p[role="alert"]').textContent;
export const textOf = (selector: string): string => find(selector).textContent.replace(/\s+/g, " ").trim();

export const NOA: StudentMe = { id: id(1), name: "Noa", character: 0, className: "Kita Gimel", ageRange: "sevenToNine" };

export function makeClass(names: readonly string[]): ClassDoor {
  return { name: "Kita Gimel", students: names.map((name, at) => ({ id: id(at + 1), name, character: at })) };
}

export function makeGiven(jig: Partial<StudentGivenJig> = {}): StudentGivenJig {
  return {
    id: id(20),
    title: "Colors",
    jig: { id: id(21), module: null },
    code: null,
    instructions: "",
    instructionsAudio: null,
    played: false,
    ...jig,
  };
}

export function makeMine(jig: Partial<StudentJigSummary> = {}): StudentJigSummary {
  return { id: id(30), title: "My animals", kind: "Memory", state: "draft", complete: true, updatedAt: "2026-01-01T00:00:00Z", feedback: [], familyToken: null, ...jig };
}

export const PLAY = { jigId: id(21), settings: { direction: "rtl", scoring: true, dragAssist: false }, token: "tok", shareUrl: `https://sandbox.jigzi.org/asset/play/jig/${id(21)}?is_student=true&sig=abc` } as const;

/** Signs Noa in, with these JIGs. */
export function signedIn(given: readonly StudentGivenJig[] = [], mine: readonly StudentJigSummary[] = [], canCreate = true): FakeApi["replies"] {
  return {
    "GET /v1/kids/session": [200, { student: NOA }],
    "GET /v1/kids/given": [200, { jigs: given }],
    "GET /v1/kids/jigs": [200, { jigs: mine, modules: ["Memory"], canCreate }],
  };
}

// Test support of the users and schools pages: a server that answers from a table, below the real client and loader.
import { flush } from "solid-js";
import { vi } from "vitest";
import type { UserResponse } from "../../../contract/index";
import { unmountAll } from "../../../ui/overlay/testing";

export interface FakeServer {
  /** "METHOD /path?query" with the body, if any, of every request, in order. */
  readonly sent: string[];
  /** By "METHOD /path": the body of the answer, an Answer, or nothing for a lost connection. */
  answers: Record<string, unknown>;
}

/** An answer other than 200 with JSON; `after` holds it back. */
export class Answer {
  constructor(
    readonly status: number,
    readonly body: unknown,
    readonly after: Promise<void> = Promise.resolve(),
  ) {}
}

export function startServer(): FakeServer {
  const server: FakeServer = { sent: [], answers: {} };
  vi.stubGlobal("fetch", async (request: Request, init?: RequestInit): Promise<Response> => {
    const { pathname, search } = new URL(request.url);
    const body = await request.clone().text();
    server.sent.push([request.method, `${pathname}${search}`, body].filter((part) => part !== "").join(" "));
    const key = `${request.method} ${pathname}`;
    if (!(key in server.answers)) throw new TypeError("no connection");
    const value = server.answers[key];
    const answer = value instanceof Answer ? value : new Answer(200, value);
    await answer.after;
    init?.signal?.throwIfAborted();
    return new Response(JSON.stringify(answer.body), { status: answer.status });
  });
  return server;
}

export async function settle(): Promise<void> {
  for (let turn = 0; turn < 6; turn += 1) {
    await new Promise((resolve) => setTimeout(resolve));
    flush();
  }
}

/** Ends the wait for the answers sent so far. */
export function takeSent(server: FakeServer): string[] {
  return server.sent.splice(0);
}

/** A choice made by the user in a select. */
export async function choose(select: HTMLSelectElement, value: string): Promise<void> {
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

export async function press(element: Element | null | undefined): Promise<void> {
  if (!(element instanceof HTMLElement)) throw new Error("nothing to click");
  element.click();
  await settle();
}

export function buttonOf(text: string, root: ParentNode = document): HTMLElement {
  const button = [...root.querySelectorAll("button")].find((element) => element.textContent.trim() === text);
  if (button === undefined) throw new Error(`no button ${text}`);
  return button;
}

const toastItems = (): Element[] => [...document.querySelectorAll('[data-testid="toast.item"]')];

/** The toasts on the screen; they stay there from one test to the next, so each test looks at the last ones. */
export const toastTexts = (): string[] => toastItems().map((toast) => toast.textContent.trim());

let toastList: HTMLElement | undefined;

/** Empties the body but for the list of toasts, which the page puts there only once (a crash takes it away too). */
export function cleanUp(): void {
  toastList ??= toastItems()[0]?.parentElement ?? undefined;
  unmountAll();
  if (toastList !== undefined) document.body.appendChild(toastList);
}

export function makeUser(at: number, user: Partial<UserResponse> = {}): UserResponse {
  return {
    id: `00000000-0000-4000-8000-0000000000a${at}`,
    username: `user${at}`,
    givenName: "Dana",
    familyName: "Levi",
    email: `user${at}@example.test`,
    country: null,
    state: null,
    city: null,
    organization: null,
    createdAt: "2024-02-03",
    language: "en",
    badge: null,
    planType: null,
    subscriptionStatus: null,
    isTrial: null,
    currentPeriodEnd: null,
    amountDueInCents: null,
    isAdmin: null,
    schoolId: null,
    schoolName: null,
    accountId: null,
    tierOverride: null,
    classMate: false,
    loginType: "Email",
    blocked: false,
    flagged: false,
    lastLogin: null,
    ...user,
  };
}

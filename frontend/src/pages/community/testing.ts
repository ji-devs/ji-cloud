// Test support of the community pages: made-up members, circles and assets, and a client that answers from a table.
import { flush } from "solid-js";
import { vi } from "vitest";
import { fixtures, type Circle, type CourseResponse, type JigResponse, type PublicUser, type ResourceResponse, type UserProfile } from "../../contract/index";
import { initUser, setUser } from "../../lib/auth";
import { handleCrash } from "../../lib/crash";
import { createMutable } from "../../lib/mutable";

const FAILED = { ok: false, error: { kind: "Connection" } } as const;

export const uuid = (at: number): string => `00000000-0000-4000-8000-${String(at).padStart(12, "0")}`;
export const ME = uuid(1);
export const MIRA = uuid(2);
export const CIRCLE = uuid(30);

export function makeProfile(profile: Partial<UserProfile> = {}): UserProfile {
  const { organization: _organization, location: _location, ...rest } = fixtures.r2UserProfileListsFull;
  return { ...rest, id: ME, given_name: "Uma", family_name: "One", badge: null, persona: [], circles: [], bio: "my bio", ...profile };
}

/** The page's user; null signs out. */
export async function signIn(user: UserProfile | null): Promise<void> {
  const noAnswer = { result: FAILED, status: 0 };
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve(noAnswer) } });
  setUser(user);
}

export function makeMember(member: Partial<PublicUser> = {}): PublicUser {
  return {
    id: MIRA,
    username: "mira",
    givenName: "Mira",
    familyName: "Master",
    profileImage: null,
    following: false,
    badge: null,
    circles: [],
    jigCount: 0,
    resourceCount: 0,
    courseCount: 0,
    playlistCount: 0,
    totalAssetCount: 0,
    ...member,
  };
}

export function makeCircle(circle: Partial<Circle> = {}): Circle {
  return {
    id: CIRCLE,
    displayName: "Readers",
    createdBy: MIRA,
    description: "We read",
    memberCount: 2,
    image: uuid(90),
    createdAt: "2024-01-01T00:00:00Z",
    lastEdited: null,
    joined: false,
    ...circle,
  };
}

export const makeJig = (): JigResponse => ({ ...fixtures.jigResponse, id: uuid(40) });

const ASSET = { publishedAt: null, creatorId: MIRA, authorId: MIRA, authorName: "Mira Master", likes: 0, liveUpToDate: true } as const;
const ASSET_DATA = {
  draftOrLive: "live",
  displayName: "An asset",
  language: "en",
  description: "",
  lastEdited: null,
  privacyLevel: "public",
  otherKeywords: "",
  translatedKeywords: "",
  translatedDescription: {},
  cover: null,
} as const;
const ADMIN_DATA = { rating: null, blocked: false, curated: false, premium: false } as const;

export function makeResource(links: readonly string[]): ResourceResponse {
  const additionalResources = links.map((link, at) => ({ id: uuid(60 + at), displayName: "", resourceTypeId: uuid(70), link }));
  const resourceData = { ...ASSET_DATA, ageRanges: [], affiliations: [], categories: [], createdAt: "2024-01-01T00:00:00Z", locked: false, additionalResources };
  return { ...ASSET, id: uuid(41), views: 0, isLiked: false, resourceData, adminData: ADMIN_DATA };
}

export function makeCourse(): CourseResponse {
  const courseData = { ...ASSET_DATA, duration: null, categories: [], additionalResources: [], units: [] };
  return { ...ASSET, id: uuid(42), plays: 0, courseData, adminData: { ...ADMIN_DATA, requiresSignature: false }, shareUrl: "", studentShareUrl: "" };
}

export interface FakeClient {
  /** [endpoint, path, request] of every request, in order. */
  readonly calls: unknown[][];
  /** The answers by endpoint; one without an entry fails. A function gets the path and the request. */
  answers: Record<string, unknown>;
}

export async function answerOf(fake: FakeClient, key: string, ...rest: unknown[]): Promise<unknown> {
  fake.calls.push([key, ...rest]);
  if (!(key in fake.answers)) return FAILED;
  const value = fake.answers[key];
  return { ok: true, value: await (typeof value === "function" ? (value as (...args: unknown[]) => unknown)(...rest) : value) };
}

/** The mock of lib/async-loader whose client is `fake`. */
export function loaderOf(fake: FakeClient): object {
  const withAuth = (key: string, ...rest: unknown[]): Promise<unknown> => answerOf(fake, key, ...rest);
  const createAsyncLoader = (): object => {
    const loading = createMutable(false);
    // A task that crashed stays loading.
    const load = (task: (run: <T>(wait: T) => T, client: object) => Promise<void>): void => {
      loading.set(true);
      void task((wait) => wait, { withAuth }).then(() => loading.set(false), handleCrash);
    };
    return { load, cancel: vi.fn(), isLoading: () => loading.signal() };
  };
  return { createAsyncLoader };
}

export async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  flush();
}

/** The text of an element with its white space made one. */
export const textOf = (element: Element | null | undefined): string => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
export const textsOf = (selector: string): string[] => [...document.querySelectorAll(selector)].map(textOf);

/** The button component with this text. */
export function button(text: string, root: ParentNode = document): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>('[data-component="ButtonRect"]')].find((each) => textOf(each) === text);
  if (found === undefined) throw new Error(`no button ${text}`);
  return found;
}

export function type(element: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  element.value = text;
  element.dispatchEvent(new InputEvent("input", { bubbles: true }));
  flush();
}

/** Whether the page has crashed. */
export const hasCrashed = (): boolean => document.querySelector("panic-message") !== null;

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ConnectedAppRequestResponse } from "../../../contract/index";
import { routeFromUrl, routeToString } from "../../../lib/routes";
import { byText, click, get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { makeProfile, requests, settle, signIn, stubApi, type Answers } from "../testing";
import { ConnectAppPage } from "./connect-app";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>(), redirects: new Array<number>() }));
vi.mock("../../../lib/return-page", async (original) => ({ ...(await original<object>()), redirectToNoAuth: (status: number) => mocks.redirects.push(status) }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));

const LOOK = "POST /v1/connected-app/request";
const APPROVE = "POST /v1/connected-app/approve";
const REQUEST = {
  clientId: "a",
  redirectUri: "https://claude.ai/cb?x=1",
  responseType: "code",
  codeChallenge: "c",
  codeChallengeMethod: "S256",
  resource: "https://mcp.jigzi.org/mcp",
  state: "s&t",
};
const CLAUDE: ConnectedAppRequestResponse = { name: "Claude", site: "claude.ai", denyUrl: "https://claude.ai/cb?error=access_denied" };

let answers: Answers;
let sent: ReturnType<typeof stubApi>;
const assign = vi.fn();

beforeEach(async () => {
  stubBrowser();
  mocks.toasts.length = 0;
  mocks.redirects.length = 0;
  assign.mockReset();
  answers = { [LOOK]: [200, CLAUDE], [APPROVE]: [200, { url: "https://claude.ai/cb?code=1" }] };
  sent = stubApi(answers);
  await signIn(makeProfile());
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(): Promise<void> {
  mount(() => <ConnectAppPage request={REQUEST} goTo={assign} />);
  await settle();
}
const title = (): string => document.querySelector("h1")?.textContent ?? "none";
const connect = async (): Promise<void> => {
  click(get('[data-testid="connectApp.connect"]', HTMLElement));
  await settle();
};

it("its address is what OAuth says, and what an app leaves out is empty", () => {
  const url = routeToString({ User: { ConnectApp: REQUEST } });
  expect(url).toBe(
    "/user/connect-app?client_id=a&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb%3Fx%3D1&response_type=code&code_challenge=c&code_challenge_method=S256&resource=https%3A%2F%2Fmcp.jigzi.org%2Fmcp&state=s%26t",
  );
  expect(routeFromUrl(`https://jigzi.org${url}&scope=jigs`)).toEqual({ User: { ConnectApp: REQUEST } });
  const { state: _state, ...empty } = Object.fromEntries(Object.keys(REQUEST).map((key) => [key, ""]));
  expect(routeFromUrl("https://jigzi.org/user/connect-app")).toEqual({ User: { ConnectApp: empty } });
});

it("says who gets the access, and goes back to the app with a yes", async () => {
  await open();
  expect(title()).toBe("Connect Claude to Jigzi?");
  expect(get('[data-testid="connectApp.site"]', HTMLElement).textContent).toBe("claude.ai");
  expect(document.body.textContent).toContain("uma@example.org");
  expect(get('a[data-testid="connectApp.deny"]', HTMLAnchorElement).href).toBe(CLAUDE.denyUrl);
  expect(requests(sent)).toEqual([LOOK]);
  await connect();
  expect(requests(sent)).toEqual([LOOK, APPROVE]);
  expect(JSON.parse(sent[1]?.body ?? "")).toEqual(REQUEST);
  expect(assign.mock.calls).toEqual([["https://claude.ai/cb?code=1"]]);
  expect(title()).toBe("Claude is connected");
});

it("an app on the computer has no site", async () => {
  answers[LOOK] = [200, { ...CLAUDE, site: null }];
  await open();
  expect(get('[data-testid="connectApp.site"]', HTMLElement).textContent).toBe("An app on this computer");
});

it("a request that is not in order shows why, and no button to go on", async () => {
  answers[LOOK] = [400, { message: "Nothing was shared." }];
  await open();
  expect(title()).toBe("This app can’t be connected");
  expect(document.body.textContent).toContain("Nothing was shared.");
  expect(document.querySelector('[data-testid="connectApp.connect"]')).toBeNull();
});

it("without an answer it can be tried again", async () => {
  answers[LOOK] = [500, {}];
  await open();
  answers[LOOK] = [200, CLAUDE];
  click(byText("Try again"));
  await settle();
  expect(title()).toBe("Connect Claude to Jigzi?");
  answers[APPROVE] = [500, {}];
  await connect();
  expect([title(), mocks.toasts.length, assign.mock.calls.length]).toEqual(["Connect Claude to Jigzi?", 1, 0]);
});

it("signed out, it asks nothing and goes to the sign-in page", async () => {
  await signIn(null);
  await open();
  expect([requests(sent), mocks.redirects]).toEqual([[], [401]]);
});

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ALGOLIA_EVENTS_URL, finishedJig, viewedJig } from "./algolia-events";
import { PANIC_MESSAGE_HTML, PanicError } from "./crash";
import { isStudentsPage } from "./init";
import { random } from "./random";
import { getUserId } from "./user";

vi.mock("./init", () => ({ isStudentsPage: vi.fn(() => false) }));
vi.mock("./user", () => ({ getUserId: vi.fn(() => null) }));

let fetch: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetch = vi.fn(() => Promise.resolve(new Response()));
  vi.stubGlobal("fetch", fetch);
});
afterEach(() => sessionStorage.clear());

const body = (call: number): string => (fetch.mock.calls[call]?.[1] as { body: string }).body;

it("a signed-in user's click event, in the old bytes", () => {
  vi.mocked(getUserId).mockReturnValue("u1");
  viewedJig("j1");
  expect(fetch).toHaveBeenCalledWith(ALGOLIA_EVENTS_URL, expect.objectContaining({ method: "POST" }));
  expect(ALGOLIA_EVENTS_URL).toBe("https://insights.algolia.io/1/events");
  expect(body(0)).toBe('{"events":[{"authenticatedUserToken":"u1","eventName":"JIG opened","eventType":"click","index":"sandbox_jig","objectIDs":["j1"],"userToken":"u1"}]}');
});

it("a signed-out visitor keeps one token for the session: the random number without its dot", () => {
  vi.mocked(getUserId).mockReturnValue(null);
  vi.spyOn(random, "idString").mockReturnValue("0.25");
  viewedJig("j1");
  vi.spyOn(random, "idString").mockReturnValue("0.75");
  finishedJig("j1");
  expect(sessionStorage.getItem("unauthenticated-token")).toBe("025");
  expect(body(0)).toBe('{"events":[{"eventName":"JIG opened","eventType":"click","index":"sandbox_jig","objectIDs":["j1"],"userToken":"025"}]}');
  expect(body(1)).toBe('{"events":[{"eventName":"JIG finished","eventType":"conversion","index":"sandbox_jig","objectIDs":["j1"],"userToken":"025"}]}');
});

it("a page for students sends nothing, and still keeps the visitor's token", () => {
  vi.mocked(isStudentsPage).mockReturnValueOnce(true).mockReturnValueOnce(true);
  vi.spyOn(random, "idString").mockReturnValue("0.25");
  viewedJig("j1");
  finishedJig("j1");
  expect(fetch).not.toHaveBeenCalled();
  expect(sessionStorage.getItem("unauthenticated-token")).toBe("025");
});

it("a failed event is dropped", async () => {
  fetch.mockImplementation(() => Promise.reject(new TypeError("offline")));
  viewedJig("j1");
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("a session storage that refuses is a crash of the caller", () => {
  vi.mocked(getUserId).mockReturnValue(null);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  expect(() => viewedJig("j1")).toThrow(PanicError);
  expect(document.body.innerHTML).toBe(PANIC_MESSAGE_HTML);
  expect(fetch).not.toHaveBeenCalled();
  document.body.innerHTML = "";
});

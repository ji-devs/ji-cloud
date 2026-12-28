import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const NIL = "00000000-0000-0000-0000-000000000000";
const JIG = "00000000-0000-4000-8000-0000000000b0";
const GAME = { data: { structure: { slides: [{ filePath: "json/slides/a.json" }, { filePath: "/b/" }] } } };
const request = vi.fn<(url: string) => Promise<Response>>();

const open = (path: string): void => {
  window.history.replaceState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
};

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  request.mockReset().mockResolvedValue(new Response(JSON.stringify(GAME)));
  vi.stubGlobal("fetch", request);
});

it("takes the slide of the URL from the game's own index", async () => {
  open("/module/legacy/play/jig/debug?game_id=kl&slide_index=1");
  const { init, loadDebugGame, settings } = await import("./debug");
  await loadDebugGame();
  expect(request.mock.calls.map(([url]) => url)).toEqual([expect.stringMatching(/\/transcode\/games\/kl\/json\/game\.json$/)]);
  init({ jigId: NIL });
  expect(settings()).toEqual({ data: { game_id: "kl", slide_id: "b" }, skipLoadJig: true });
});

it("takes the first slide without an index, and the examples when the URL asks for them", async () => {
  open("/module/legacy/play/jig/debug?game_id=kl&example=true");
  const { init, loadDebugGame, settings } = await import("./debug");
  await loadDebugGame();
  expect(request.mock.calls[0]?.[0]).toMatch(/\/legacy\/examples\/kl\/json\/game\.json$/);
  init({ jigId: NIL });
  expect(settings().data?.slide_id).toBe("json/slides/a.json");
});

it("asks for the slide of an empty game without a game", async () => {
  open("/module/legacy/play/jig/debug");
  const { init, loadDebugGame, settings } = await import("./debug");
  await loadDebugGame();
  expect(request).not.toHaveBeenCalled();
  init({ jigId: NIL });
  expect(settings()).toEqual({ data: { game_id: "", slide_id: "" }, skipLoadJig: true });
});

it.each([
  ["no such slide", JSON.stringify(GAME), 9],
  ["an answer that is no index", "{}", 0],
  ["an answer that is no JSON", "<html>", 0],
])("%s is a crash", async (_name, body, at) => {
  request.mockResolvedValue(new Response(body));
  open(`/module/legacy/play/jig/debug?game_id=kl&slide_index=${at}`);
  const { init, loadDebugGame } = await import("./debug");
  await loadDebugGame();
  expect(() => init({ jigId: NIL })).toThrow();
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  open(`/module/legacy/play/jig/${JIG}/${JIG}?game_id=kl`);
  const { init, loadDebugGame, settings } = await import("./debug");
  await loadDebugGame();
  expect(request).not.toHaveBeenCalled();
  expect(() => settings()).toThrow();
  init({ jigId: JIG });
  expect(settings()).toEqual({ skipLoadJig: false });
  expect(() => init({ jigId: NIL })).toThrow();
});

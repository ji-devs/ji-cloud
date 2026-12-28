import { flush } from "solid-js";
import { beforeEach, expect, it, vi } from "vitest";
import { LIMIT_DEFAULTS } from "../contract/index";

const mock = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("./api", () => ({ api: { noAuthStatus: mock.ask } }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

it("asks once, and has the defaults until the API answers", async () => {
  mock.ask.mockResolvedValue({ result: { ok: true, value: { limits: { pictureMb: 12, aNewerOne: 1 } } }, status: 200 });
  const limits = await import("./limits");
  expect([limits.limit("pictureMb"), limits.limit("soundMb")]).toEqual([LIMIT_DEFAULTS.pictureMb, LIMIT_DEFAULTS.soundMb]);
  expect(await limits.askLimit("pictureMb")).toBe(12);
  flush();
  // An API that doesn't know a limit yet leaves it out.
  expect([limits.limit("pictureMb"), limits.limit("soundMb")]).toEqual([12, LIMIT_DEFAULTS.soundMb]);
  expect(mock.ask.mock.calls).toEqual([["limits.Get", {}]]);
});

it("keeps the defaults where the API can't say", async () => {
  mock.ask.mockResolvedValue({ result: { ok: false, error: { kind: "Connection" } }, status: 404 });
  const { askLimit } = await import("./limits");
  expect(await askLimit("jigsWithoutPro")).toBe(LIMIT_DEFAULTS.jigsWithoutPro);
});

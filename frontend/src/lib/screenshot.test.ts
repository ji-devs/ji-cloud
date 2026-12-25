import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { goToUrl } from "./routes";
import { callScreenshotService, isScreenshotUrl } from "./screenshot";

const JIG = "00000000-0000-4000-8000-0000000000b1";
const MODULE = "00000000-0000-4000-8000-0000000000b2";

let logged: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => goToUrl("/"));

const call = (signal?: AbortSignal): Promise<boolean> => callScreenshotService({ jigId: JIG }, MODULE, "CardQuiz", "draft", signal);
const answer = (body: string, status = 200): ReturnType<typeof vi.fn> => {
  const fetch = vi.fn(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

describe("callScreenshotService", () => {
  it("asks the screenshot function with the old query", async () => {
    const fetch = answer('{"jpg":"a","taskName":"b","taskUrl":"c"}');
    await call();
    expect(fetch).toHaveBeenCalledWith(
      `https://europe-west1-ji-cloud-developer-sandbox.cloudfunctions.net/queueScreenshotSandbox?asset=${JIG}&asset_type=jig&module=${MODULE}&kind=card-quiz&draft_or_live=draft`,
      {},
    );
    expect(logged).not.toHaveBeenCalled();
  });

  it("only logs a failed request, and an answer that is not a screenshot, whatever its status", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    await call();
    expect(logged.mock.calls).toEqual([["Couldn't save screenshot!"]]);
    for (const [body, status] of [["<html>", 500], ["{}", 200], ["null", 200]] as const) {
      logged.mockClear();
      answer(body, status);
      await call();
      expect(logged.mock.calls).toEqual([["Couldn't deserialize screenshot response!"]]);
    }
  });

  it("an aborted call says nothing", async () => {
    const controller = new AbortController();
    vi.stubGlobal("fetch", () => {
      controller.abort();
      return Promise.reject(new DOMException("aborted", "AbortError"));
    });
    await call(controller.signal);
    expect(logged).not.toHaveBeenCalled();
  });

  it("?screenshot=true marks the page the function photographs", () => {
    expect(isScreenshotUrl()).toBe(false);
    goToUrl("/?screenshot=true");
    expect(isScreenshotUrl()).toBe(true);
  });
});

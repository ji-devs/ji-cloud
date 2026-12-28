import { afterEach, describe, expect, it, vi } from "vitest";
import { listenForScreenshotUpdates, setScreenshotSource, type ScreenshotSource } from "./firebase";

afterEach(() => setScreenshotSource(undefined));

describe("listenForScreenshotUpdates", () => {
  it("without a source nothing happens", () => {
    listenForScreenshotUpdates({ jigId: "j" }, "m", () => undefined)();
  });

  it("listens to the module's document until it is stopped", () => {
    const documents: Array<(data: unknown) => void> = [];
    const source = vi.fn<ScreenshotSource>((_path, onDocument) => void documents.push(onDocument));
    setScreenshotSource(source);
    const onUpdate = vi.fn();
    const stop = listenForScreenshotUpdates({ playlistId: "p" }, "m", onUpdate);
    expect(source.mock.calls[0]?.[0]).toEqual(["screenshot", "p", "modules", "m"]);
    documents[0]?.(undefined);
    expect(onUpdate).not.toHaveBeenCalled();
    documents[0]?.({ lastUpdated: 1 });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    stop();
    documents[0]?.({ lastUpdated: 2 });
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });
});

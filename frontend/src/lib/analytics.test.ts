import { afterEach, describe, expect, it, vi } from "vitest";
import { event, init, setAnalyticsProvider } from "./analytics";

afterEach(() => setAnalyticsProvider(undefined));

const ENV = { MIXPANEL_PROJECT_TOKEN: "token" };

describe("analytics", () => {
  it("drops events before init, without a token and without the library", () => {
    const provider = { init: vi.fn(), track: vi.fn() };
    init(ENV);
    event("a");
    setAnalyticsProvider(provider);
    event("b");
    init({});
    event("c");
    expect(provider.init).not.toHaveBeenCalled();
    expect(provider.track).not.toHaveBeenCalled();
  });

  it("starts once and passes the events on; debug in the local build", () => {
    const provider = { init: vi.fn(), track: vi.fn() };
    setAnalyticsProvider(provider);
    init(ENV);
    init(ENV);
    expect(provider.init.mock.calls).toEqual([["token", { debug: true }]]);
    event("Jig Play", { "Jig ID": "1" });
    event("Plain");
    expect(provider.track.mock.calls).toEqual([
      ["Jig Play", { "Jig ID": "1" }],
      ["Plain", undefined],
    ]);
  });
});

import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { get, mount, unmountAll } from "../../ui/overlay/testing";
import { HeightIframe } from "./height-iframe";

afterEach(unmountAll);

it("is as tall as the page in it says, and 30 pixels more", () => {
  mount(() => <HeightIframe src="about:blank" />);
  const frame = get("iframe", HTMLIFrameElement);
  const say = (data: unknown, source: Window | null = frame.contentWindow): string => {
    window.dispatchEvent(new MessageEvent("message", { data, source }));
    flush();
    return frame.style.height;
  };
  expect(frame.style.height).toBe("3000px");
  expect(say({ kind: "scrollHeight", height: 1200 })).toBe("1230px");
  expect(say({ kind: "other", height: 1 })).toBe("1230px");
  expect(say("scrollHeight")).toBe("1230px");
  expect(say({ kind: "scrollHeight", height: 5 }, window), "another window").toBe("1230px");
});

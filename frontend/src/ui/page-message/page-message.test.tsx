import { afterEach, expect, it, vi } from "vitest";
import { click, component, mount, unmountAll } from "../overlay/testing";
import { PageFailed, PageNotFound } from "./page-message";

afterEach(unmountAll);

it("a page that is not there leads home", () => {
  mount(() => <PageNotFound />);
  expect(document.querySelector("h1")?.textContent).toBe("We can’t find this page");
  expect(document.querySelector("a")?.getAttribute("href")).toBe("/");
});

it("a page that could not load can be asked for again", () => {
  const onRetry = vi.fn();
  mount(() => <PageFailed onRetry={onRetry} />);
  click(component("ButtonRect"));
  expect(onRetry).toHaveBeenCalledTimes(1);
});

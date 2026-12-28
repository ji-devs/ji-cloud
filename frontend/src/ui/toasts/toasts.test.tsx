import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { error, fetchErrorMessage, notice, success, toastOnErr, TOAST_MS } from "./toasts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.runAllTimers();
  flush();
  vi.useRealTimers();
});

const shown = () => [...(document.body.children[0]?.children ?? [])].map((toast) => toast.textContent.trim());

// First: only the first toast of a page mounts the list.
it("a toast shown while a page is drawn stays when that page goes", () => {
  const page = document.createElement("div");
  const dispose = render(() => {
    error("a");
    return <p />;
  }, page);
  dispose();
  flush();
  expect(shown()).toEqual(["a"]);
});

it("shows toasts below each other, each for six seconds", () => {
  success("a");
  vi.advanceTimersByTime(1000);
  notice("b");
  flush();
  expect(shown()).toEqual(["a", "b"]);
  vi.advanceTimersByTime(TOAST_MS - 1001);
  flush();
  expect(shown()).toEqual(["a", "b"]);
  vi.advanceTimersByTime(1);
  flush();
  expect(shown()).toEqual(["b"]);
});

it("shows the same message once, for six seconds from its last time", () => {
  error("a");
  notice("b");
  vi.advanceTimersByTime(1000);
  error("a");
  flush();
  expect(shown()).toEqual(["b", "a"]);
  vi.advanceTimersByTime(TOAST_MS - 1);
  flush();
  expect(shown()).toEqual(["a"]);
});

it("toasts a failed answer and returns it", () => {
  const failed = { ok: false, error: { kind: "Connection" } } as const;
  expect(toastOnErr(failed)).toBe(failed);
  flush();
  expect(shown()).toEqual([fetchErrorMessage(failed.error)]);
  expect(toastOnErr({ ok: true, value: 1 })).toEqual({ ok: true, value: 1 });
  flush();
  expect(shown()).toHaveLength(1);
});

it("names each toast and its kind for the browser suite", () => {
  success("a");
  notice("b");
  flush();
  const hooks = [...document.querySelectorAll<HTMLElement>('[data-testid="toast.item"]')].map((toast) => [toast.dataset["kind"], toast.textContent.trim()]);
  expect(hooks).toEqual([["success", "a"], ["notice", "b"]]);
});

it("shows a toast also after the content of the body was replaced", () => {
  success("a");
  flush();
  document.body.innerHTML = "";
  error("b");
  flush();
  expect(shown()).toContain("b");
});

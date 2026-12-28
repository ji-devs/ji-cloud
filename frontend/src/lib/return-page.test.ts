import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { STORAGE_KEY_RETURN_PAGE } from "../contract/index";
import { forgetPage, loginRoute, redirectToNoAuth, rememberedPage, rememberPage, setSignedIn, takeReturnPage } from "./return-page";

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});

it("gives a page back once", () => {
  rememberPage("/asset/play/jig/a?b=1");
  expect(loginRoute(true)).toEqual({ User: { Login: { redirect: "/asset/play/jig/a?b=1", basic_tried_oauth: true } } });
  expect([takeReturnPage(), takeReturnPage()]).toEqual(["/asset/play/jig/a?b=1", undefined]);
});

it("prefers the page of the address, and ignores one of another site", () => {
  rememberPage("/a");
  expect(takeReturnPage("/b")).toBe("/b");
  rememberPage("/a");
  expect(takeReturnPage("//evil.example")).toBe("/a");
  localStorage.setItem(STORAGE_KEY_RETURN_PAGE, JSON.stringify({ page: "//evil.example", at: Date.now() }));
  expect(rememberedPage()).toBeUndefined();
});

it.each(["/", "/user/login?redirect=%2Fa", "/user/continue-registration", "//x", "/\t/x"])("does not keep %s, and drops the page before it", (page) => {
  rememberPage("/a");
  rememberPage(page);
  expect(rememberedPage()).toBeUndefined();
});

it("goes on with an AI app that waits for an answer", () => {
  const page = "/user/connect-app?client_id=a&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb";
  rememberPage(page);
  expect(takeReturnPage()).toBe(page);
});

it("forgets after an hour, and reads nothing from a broken value", () => {
  vi.useFakeTimers();
  rememberPage("/user/settings");
  vi.advanceTimersByTime(59 * 60 * 1000);
  expect(rememberedPage()).toBe("/user/settings");
  vi.advanceTimersByTime(60 * 1000);
  expect(rememberedPage()).toBeUndefined();
  localStorage.setItem(STORAGE_KEY_RETURN_PAGE, "{");
  expect(rememberedPage()).toBeUndefined();
});

it("a page that needs a login is kept; one that is not allowed is not", () => {
  window.history.replaceState(null, "", "/asset/edit/jig-gallery?x=1");
  const navigate = vi.fn();
  rememberPage("/a");
  setSignedIn(true);
  redirectToNoAuth(403, navigate);
  expect(rememberedPage()).toBeUndefined();
  redirectToNoAuth(401, navigate);
  expect(rememberedPage()).toBe("/asset/edit/jig-gallery?x=1");
  // The galleries answer 403 to a visitor who is not signed in.
  forgetPage();
  setSignedIn(false);
  redirectToNoAuth(403, navigate);
  expect(rememberedPage()).toBe("/asset/edit/jig-gallery?x=1");
  expect(navigate.mock.calls).toEqual([["/user/no-auth"], ["/user/no-auth"], ["/user/no-auth"]]);
});

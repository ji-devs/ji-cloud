import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goToUrl } from "../../lib/routes";
import { mount, stubBrowser } from "../../ui/overlay/testing";
import { askBeforeLosing, createGuardedUrl, forgetUnsaved, hasUnsaved } from "./unsaved";
import { buttonOf, cleanUp, press, settle } from "./users/testing";

let isUnsaved = false;
let shown = (): string => "";

function Page() {
  askBeforeLosing(() => isUnsaved);
  const url = createGuardedUrl();
  shown = () => new URL(url()).pathname;
  return <p>page</p>;
}

const question = (): string | undefined => document.querySelector("dialog h3")?.textContent;
const address = (): string => window.location.pathname;
/** The browser's Back; jsdom needs a moment for it. */
const back = async (): Promise<void> => {
  window.history.back();
  await new Promise((resolve) => setTimeout(resolve, 20));
  await settle();
};
const go = async (url: string): Promise<void> => {
  goToUrl(url);
  await settle();
};
const reload = (): boolean => window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

beforeEach(async () => {
  stubBrowser();
  isUnsaved = false;
  goToUrl("/admin/export");
  goToUrl("/admin/limits");
  mount(() => (
    <div id="root">
      <Page />
    </div>
  ));
  await settle();
});
afterEach(() => {
  cleanUp();
  vi.unstubAllGlobals();
});

it("goes on at once when nothing is unsaved", () => {
  goToUrl("/admin/users");
  flush();
  expect([shown(), question(), reload()]).toEqual(["/admin/users", undefined, true]);
});

it("asks before a link loses something, and leaves when the admin says so", async () => {
  isUnsaved = true;
  await go("/admin/users");
  expect([shown(), question(), reload()]).toEqual(["/admin/limits", "Leave without saving?", false]);
  await press(buttonOf("Leave"));
  expect([shown(), address(), question()]).toEqual(["/admin/users", "/admin/users", undefined]);
});

it("stays after a link, and the history is as before it", async () => {
  isUnsaved = true;
  await go("/admin/users");
  await press(buttonOf("Keep editing"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  await settle();
  expect([shown(), address(), question()]).toEqual(["/admin/limits", "/admin/limits", undefined]);
  isUnsaved = false;
  await back();
  expect([shown(), address()]).toEqual(["/admin/export", "/admin/export"]);
});

it("stays after the browser's Back, which asks again the next time", async () => {
  isUnsaved = true;
  await back();
  expect([shown(), address(), question()]).toEqual(["/admin/limits", "/admin/export", "Leave without saving?"]);
  await press(buttonOf("Keep editing"));
  expect([shown(), address(), question()]).toEqual(["/admin/limits", "/admin/limits", undefined]);
  await back();
  await press(buttonOf("Leave"));
  expect([shown(), address()]).toEqual(["/admin/export", "/admin/export"]);
});

it("a step that changes no address does not count for the link after it", async () => {
  window.dispatchEvent(new PopStateEvent("popstate"));
  await new Promise((resolve) => setTimeout(resolve, 5));
  isUnsaved = true;
  await go("/admin/users");
  await press(buttonOf("Keep editing"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  await settle();
  isUnsaved = false;
  await back();
  expect([shown(), address()]).toEqual(["/admin/export", "/admin/export"]);
});

it("asks once, whatever the browser does meanwhile", async () => {
  isUnsaved = true;
  await go("/admin/users");
  await back();
  expect([address(), document.querySelectorAll("dialog")]).toEqual(["/admin/limits", expect.objectContaining({ length: 1 })]);
  await press(buttonOf("Keep editing"));
  expect([shown(), address()]).toEqual(["/admin/limits", "/admin/limits"]);
});

it("does not ask for what is given up, nor for a page that is gone", async () => {
  isUnsaved = true;
  forgetUnsaved();
  await go("/admin/users");
  expect([shown(), question()]).toEqual(["/admin/users", undefined]);
  cleanUp();
  expect(hasUnsaved()).toBe(false);
});

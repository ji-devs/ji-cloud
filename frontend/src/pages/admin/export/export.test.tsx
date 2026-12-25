import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { ExportPage } from "./export";

const link = (): string => get("a", HTMLAnchorElement).href.replace(/^https?:\/\/[^/]+/, "");
const choose = (name: string): void => {
  const option = [...document.querySelectorAll<HTMLElement>('[data-component="InputSelectOption"]')].find((each) => each.textContent.trim() === name);
  if (option === undefined) throw new Error(`no option ${name}`);
  get('[role="option"]', HTMLElement, option).click();
  flush();
};
const setDateInput = (at: number, value: string): void => {
  const input = document.querySelectorAll<HTMLInputElement>('input[type="date"]')[at];
  if (input === undefined) throw new Error("no date");
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
};

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

it("links to the file of the JIGs or playlists", () => {
  mount(() => <ExportPage />);
  expect(document.querySelector("a")).toBeNull();
  choose("JIGs");
  expect(link()).toBe("/v1/admin/export/jigs");
  choose("Playlists");
  expect(link()).toBe("/v1/admin/export/playlists");
});

it("puts the filters of the users into the link, with the whole of the last day", () => {
  mount(() => <ExportPage />);
  choose("Users");
  expect(link()).toBe("/v1/admin/export/users?date_filter_type=onlynew");
  choose("New or updated records");
  choose("Blocked only");
  setDateInput(1, "2024-03-02");
  setDateInput(0, "2024-01-31");
  expect(link()).toBe("/v1/admin/export/users?date_filter_type=either&from_date=2024-01-31T00:00:00Z&to_date=2024-03-03T00:00:00Z&blocked=true");
  choose("Active only");
  expect(link()).toContain("&blocked=false");
  choose("All users");
  expect(link()).not.toContain("blocked");
});

it("shows the dates again when the controls are made again, and takes one away", () => {
  mount(() => <ExportPage />);
  choose("Users");
  setDateInput(0, "2024-01-31");
  choose("JIGs");
  choose("Users");
  expect(get('input[type="date"]', HTMLInputElement).value).toBe("2024-01-31");
  expect(link()).toContain("from_date=2024-01-31T00:00:00Z");
  setDateInput(0, "");
  expect(link()).not.toContain("from_date");
});

it("has no file for dates in the wrong order", () => {
  mount(() => <ExportPage />);
  choose("Users");
  setDateInput(0, "2024-02-01");
  setDateInput(1, "2024-01-01");
  expect(get("a", HTMLAnchorElement).hasAttribute("href")).toBe(false);
  expect(document.querySelector('[role="alert"]')?.textContent.trim()).toBe("The first date is later than the second one.");
});
